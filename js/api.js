const IDIOMA_PADRAO = typeof LANGUAGE === 'string' && LANGUAGE ? LANGUAGE : 'pt-BR';

const TTL_GENEROS_MS = 30 * 60 * 1000;   // 30 minutos
const TTL_POPULARES_MS = 10 * 60 * 1000; // 10 minutos
const TTL_DETALHES_MS = 5 * 60 * 1000;   // 5 minutos
const TTL_BUSCA_MS = 60 * 1000;        // 1 minuto

const cacheStore = new Map();
const requisicoesEmAndamento = new Map();

function normalizarParams(params = {}) {
    const ordenado = {};
    for (const chave of Object.keys(params).sort()) {
        const valor = params[chave];
        if (valor !== undefined && valor !== null && valor !== '') {
            ordenado[chave] = valor;
        }
    }
    return ordenado;
}

async function chamarTmdb(path, extraParams = {}, ttlMs = 0) {
    const paramsLimpos = normalizarParams(extraParams);
    const paramsEncoded = encodeURIComponent(JSON.stringify(paramsLimpos));
    const chaveCache = `${IDIOMA_PADRAO}:${path}:${paramsEncoded}`;

    if (ttlMs > 0) {
        const entrada = cacheStore.get(chaveCache);
        if (entrada && Date.now() < entrada.expiraEm) {
            return entrada.valor;
        }
    }

    if (requisicoesEmAndamento.has(chaveCache)) {
        return requisicoesEmAndamento.get(chaveCache);
    }

    const promessa = (async () => {
        try {
            const endpoint = `/api/tmdb?path=${encodeURIComponent(path)}&language=${encodeURIComponent(IDIOMA_PADRAO)}&params=${paramsEncoded}`;
            const resposta = await fetch(endpoint);

            const texto = await resposta.text();
            let dados = null;
            if (texto) {
                try {
                    dados = JSON.parse(texto);
                } catch {
                    dados = null;
                }
            }

            if (!resposta.ok) {
                const detalhe = dados?.status_message || dados?.error || `Erro na requisição (${resposta.status})`;
                throw new Error(detalhe);
            }

            const payload = dados ?? {};
            if (ttlMs > 0) {
                cacheStore.set(chaveCache, {
                    valor: payload,
                    expiraEm: Date.now() + ttlMs
                });
            }
            return payload;
        } finally {
            requisicoesEmAndamento.delete(chaveCache);
        }
    })();

    requisicoesEmAndamento.set(chaveCache, promessa);
    return promessa;
}

async function buscarPopulares(tipo = 'movie') {
    try {
        const dados = await chamarTmdb(`${tipo}/popular`, { page: 1 }, TTL_POPULARES_MS);
        return dados.results || [];
    } catch (erro) {
        console.error('Erro ao buscar populares:', erro);
        return [];
    }
}

async function buscarPorNome(termo, tipo = 'movie', pagina = 1) {
    try {
        const dados = await chamarTmdb(`search/${tipo}`, {
            query: termo,
            page: pagina
        }, TTL_BUSCA_MS);
        return dados.results || [];
    } catch (erro) {
        console.error('Erro ao buscar por nome:', erro);
        return [];
    }
}

async function buscarGeneros(tipo = 'movie') {
    try {
        const dados = await chamarTmdb(`genre/${tipo}/list`, {}, TTL_GENEROS_MS);
        return dados.genres || [];
    } catch (erro) {
        console.error('Erro ao buscar gêneros:', erro);
        return [];
    }
}

async function buscarPorGenero(generoId, tipo = 'movie', pagina = 1) {
    try {
        const dados = await chamarTmdb(`discover/${tipo}`, {
            with_genres: generoId,
            sort_by: 'popularity.desc',
            page: pagina
        }, TTL_BUSCA_MS);
        return dados.results || [];
    } catch (erro) {
        console.error('Erro ao buscar por gênero:', erro);
        return [];
    }
}

async function buscarDetalhes(id, tipo = 'movie') {
    return chamarTmdb(`${tipo}/${id}`, {
        append_to_response: 'credits,videos,recommendations,watch/providers'
    }, TTL_DETALHES_MS);
}