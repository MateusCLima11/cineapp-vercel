const IDIOMA_PADRAO = typeof LANGUAGE === 'string' && LANGUAGE ? LANGUAGE : 'pt-BR';

async function chamarTmdb(path, extraParams = {}) {
    const paramsEncoded = encodeURIComponent(JSON.stringify(extraParams));
    const endpoint = `/api/tmdb?path=${encodeURIComponent(path)}&language=${encodeURIComponent(IDIOMA_PADRAO)}&params=${paramsEncoded}`;

    const resposta = await fetch(endpoint);
    if (!resposta.ok) {
        throw new Error(`Erro na requisição (${resposta.status})`);
    }
    return resposta.json();
}

async function buscarPopulares(tipo = 'movie') {
    try {
        const dados = await chamarTmdb(`${tipo}/popular`, { page: 1 });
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
        });
        return dados.results || [];
    } catch (erro) {
        console.error('Erro ao buscar por nome:', erro);
        return [];
    }
}

async function buscarGeneros(tipo = 'movie') {
    try {
        const dados = await chamarTmdb(`genre/${tipo}/list`);
        return dados.genres || [];
    } catch (erro) {
        console.error('Erro ao buscar géneros:', erro);
        return [];
    }
}

async function buscarPorGenero(generoId, tipo = 'movie', pagina = 1) {
    try {
        const dados = await chamarTmdb(`discover/${tipo}`, {
            with_genres: generoId,
            sort_by: 'popularity.desc',
            page: pagina
        });
        return dados.results || [];
    } catch (erro) {
        console.error('Erro ao buscar por género:', erro);
        return [];
    }
}

async function buscarDetalhes(id, tipo = 'movie') {
    const dados = await chamarTmdb(`${tipo}/${id}`, {
        append_to_response: 'credits,videos,recommendations,watch/providers'
    });
    return dados;
}