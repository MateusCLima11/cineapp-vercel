const CHAVE_FAVORITOS = 'cineapp_favoritos';

// Recupera os favoritos salvos no navegador
function obterFavoritos() {
    try {
        const dados = JSON.parse(localStorage.getItem(CHAVE_FAVORITOS));
        return Array.isArray(dados) ? dados : [];
    } catch (erro) {
        console.error('Erro ao ler LocalStorage, reiniciando favoritos...', erro);
        return [];
    }
}

// Verifica se um ID específico já está nos favoritos
function eFavorito(id) {
    const favoritos = obterFavoritos();
    return favoritos.some(f => String(f.id) === String(id));
}

// Normaliza o item para salvar apenas o essencial no LocalStorage
function normalizarFavorito(filme) {
    return {
        id: filme.id,
        title: filme.title || '',
        name: filme.name || '',
        poster_path: filme.poster_path || null,
        vote_average: filme.vote_average ?? null,
        release_date: filme.release_date || '',
        first_air_date: filme.first_air_date || '',
        media_type: filme.media_type || (filme.title ? 'movie' : 'tv')
    };
}

// Adiciona se não existir, remove se já existir
function alternarFavorito(filme) {
    if (!filme || filme.id === undefined || filme.id === null) return false;

    const favoritos = obterFavoritos();
    const idAlvo = String(filme.id);
    const jaExiste = favoritos.some(f => String(f.id) === idAlvo);

    const atualizados = jaExiste
        ? favoritos.filter(f => String(f.id) !== idAlvo)
        : [...favoritos, normalizarFavorito(filme)];

    try {
        localStorage.setItem(CHAVE_FAVORITOS, JSON.stringify(atualizados));
        return !jaExiste;
    } catch (erro) {
        console.error('Erro ao salvar favoritos no LocalStorage:', erro);
        return jaExiste;
    }
}