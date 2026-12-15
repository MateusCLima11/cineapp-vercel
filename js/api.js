function montarUrlTmdb(endpoint, queryParams = {}) {
    const apiKey = typeof obterApiKey === 'function' ? obterApiKey() : '';
    if (!apiKey) {
        throw new Error('CHAVE_NAO_CONFIGURADA');
    }

    const base = typeof BASE_URL === 'string' && BASE_URL ? BASE_URL : 'https://api.themoviedb.org/3';
    const idioma = typeof LANGUAGE === 'string' && LANGUAGE ? LANGUAGE : 'pt-BR';
    const caminhoLimpo = String(endpoint).replace(/^\/+/, '');

    const url = new URL(`${base}/${caminhoLimpo}`);
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('language', idioma);

    Object.entries(queryParams).forEach(([chave, valor]) => {
        if (valor !== undefined && valor !== null && valor !== '') {
            url.searchParams.set(chave, String(valor));
        }
    });

    return url.toString();
}

async function requisitarTmdb(endpoint, queryParams = {}, fallbackValue) {
    try {
        const url = montarUrlTmdb(endpoint, queryParams);
        const resposta = await fetch(url);
        if (!resposta.ok) {
            throw new Error(`HTTP_${resposta.status}`);
        }
        return await resposta.json();
    } catch (erro) {
        if (erro.message === 'CHAVE_NAO_CONFIGURADA') {
            throw erro;
        }
        console.error(`Erro na requisição TMDB (${endpoint}):`, erro);
        return fallbackValue;
    }
}

// Busca por pesquisa de texto
async function buscarPorNome(termo, tipo, pagina = 1) {
    const dados = await requisitarTmdb(
        `search/${tipo}`,
        { query: termo, page: pagina },
        { results: [] }
    );
    return dados.results || [];
}

// Busca os populares
async function buscarPopulares(tipo) {
    const dados = await requisitarTmdb(
        `${tipo}/popular`,
        { page: 1 },
        { results: [] }
    );
    return dados.results || [];
}

// Busca detalhes completos
async function buscarDetalhes(id, tipo) {
    return await requisitarTmdb(
        `${tipo}/${id}`,
        { append_to_response: 'videos,credits,recommendations,watch/providers' },
        null
    );
}

// Busca gêneros
async function buscarGeneros(tipo) {
    const dados = await requisitarTmdb(
        `genre/${tipo}/list`,
        {},
        { genres: [] }
    );
    return dados.genres || [];
}

// Busca por gênero
async function buscarPorGenero(generoId, tipo, pagina = 1) {
    const dados = await requisitarTmdb(
        `discover/${tipo}`,
        { with_genres: generoId, page: pagina, sort_by: 'popularity.desc' },
        { results: [] }
    );
    return dados.results || [];
}