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
    // Permite apenas caminhos relativos seguros da API v3 (ex.: movie/popular, search/tv, genre/movie/list)
    const cleanPath = rawPath.replace(/^\/+/, '');
    if (!cleanPath || cleanPath.includes('..') || !/^[a-zA-Z0-9/_-]+$/.test(cleanPath)) {
        return res.status(400).json({ error: 'Caminho da API inválido.' });
    }

    const url = new URL(`https://api.themoviedb.org/3/${cleanPath}`);
    url.searchParams.set('api_key', apiKey);

    if (typeof req.query.language === 'string' && req.query.language.trim()) {
        url.searchParams.set('language', req.query.language.trim());
    } else {
        url.searchParams.set('language', 'pt-BR');
    }

    if (typeof req.query.params === 'string' && req.query.params.trim()) {
        try {
            const extraParams = JSON.parse(req.query.params);
            if (extraParams && typeof extraParams === 'object') {
                for (const [chave, valor] of Object.entries(extraParams)) {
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
        const dados = await resposta.json();
        return res.status(resposta.status).json(dados);
    } catch (erro) {
        console.error('Erro no proxy TMDb:', erro);
        return res.status(502).json({ error: 'Falha ao consultar o TMDb.' });
    }
}