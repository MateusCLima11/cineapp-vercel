const ROTAS_PERMITIDAS = [
    /^(movie|tv)\/popular$/,
    /^(movie|tv)\/\d+$/,
    /^search\/(movie|tv)$/,
    /^genre\/(movie|tv)\/list$/,
    /^discover\/(movie|tv)$/
];

const PARAMS_PERMITIDOS = new Set([
    'page',
    'query',
    'with_genres',
    'sort_by',
    'append_to_response'
]);

function validarIdioma(lang) {
    if (typeof lang !== 'string') return 'pt-BR';
    const limpo = lang.trim();
    return /^[a-z]{2}(-[A-Z]{2})?$/.test(limpo) ? limpo : 'pt-BR';
}

function obterCacheControl(cleanPath) {
    if (/^search\//.test(cleanPath)) {
        return 'no-store';
    }
    if (/^(movie|tv)\/\d+$/.test(cleanPath)) {
        return 'public, s-maxage=300, stale-while-revalidate=600';
    }
    return 'public, s-maxage=600, stale-while-revalidate=1800';
}

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).json({ error: 'Método não permitido.' });
    }

    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: 'TMDB_API_KEY não configurada no servidor.' });
    }

    const rawPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';
    const cleanPath = rawPath.replace(/^\/+/, '');
    if (!cleanPath || cleanPath.includes('..') || !ROTAS_PERMITIDAS.some((rx) => rx.test(cleanPath))) {
        return res.status(403).json({ error: 'Rota não permitida.' });
    }

    const url = new URL(`https://api.themoviedb.org/3/${cleanPath}`);
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('language', validarIdioma(req.query.language));

    if (typeof req.query.params === 'string' && req.query.params.trim()) {
        try {
            const extraParams = JSON.parse(req.query.params);
            if (extraParams && typeof extraParams === 'object' && !Array.isArray(extraParams)) {
                for (const [chave, valor] of Object.entries(extraParams)) {
                    if (!PARAMS_PERMITIDOS.has(chave)) continue;
                    if (valor !== undefined && valor !== null && valor !== '') {
                        url.searchParams.set(chave, String(valor));
                    }
                }
            }
        } catch {
            return res.status(400).json({ error: 'Parâmetros extras inválidos.' });
        }
    }

    try {
        const resposta = await fetch(url.toString());
        const texto = await resposta.text();
        let dados = null;
        if (texto) {
            try {
                dados = JSON.parse(texto);
            } catch {
                dados = { error: 'Resposta inválida do TMDb.' };
            }
        }

        res.setHeader('Cache-Control', obterCacheControl(cleanPath));
        return res.status(resposta.status).json(dados ?? {});
    } catch (erro) {
        console.error('Erro no proxy TMDb:', erro);
        return res.status(502).json({ error: 'Falha ao consultar o TMDb.' });
    }
}