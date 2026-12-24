/* ==========================================================
1. SELEÇÃO DE ELEMENTOS DO DOM E VARIÁVEIS
========================================================== */
const formBusca = document.getElementById('form-busca');
const inputBusca = document.getElementById('input-busca');
const tipoBusca = document.getElementById('tipo-busca');
const filtroGenero = document.getElementById('filtro-genero');
const gridFilmes = document.getElementById('grid-filmes');
const tituloSecao = document.getElementById('titulo-secao');
const btnFavoritos = document.getElementById('nav-favoritos');
const btnHome = document.getElementById('nav-home');

const modal = document.getElementById('modal-detalhes');
const modalCorpo = document.getElementById('modal-corpo');
const btnFecharModal = document.getElementById('fechar-modal');

let paginaAtual = 1;
let carregando = false;
let temMaisResultados = true;
let termoAtual = '';
let generoAtual = '';
let modoAtual = 'home';

window.filmesCache = {};

function temChaveConfigurada() {
    return true;
}

function atualizarEstadoNavegacao(ativo) {
    const isHome = ativo === 'home';
    const isFavoritos = ativo === 'favoritos';

    btnHome.classList.toggle('active', isHome);
    btnHome.setAttribute('aria-current', isHome ? 'page' : 'false');

    btnFavoritos.classList.toggle('active', isFavoritos);
    btnFavoritos.setAttribute('aria-current', isFavoritos ? 'page' : 'false');
}

function exibirErroCarregamento(container, mensagem = 'Não foi possível carregar os conteúdos no momento.') {
    const alvo = container || gridFilmes;
    alvo.style.display = 'block';
    alvo.className = '';
    alvo.innerHTML = `
        <div style="max-width: 520px; margin: 24px auto; padding: 20px; border-radius: 10px; background: rgba(255,255,255,0.05); text-align: center;">
            <p style="font-size: 14px; color: #b5b5b5;">${mensagem}</p>
        </div>
    `;
}

// Função para preencher dinamicamente a caixa de gêneros
async function carregarGeneros() {
    const tipo = tipoBusca.value;
    const generos = await buscarGeneros(tipo);

    filtroGenero.innerHTML = '<option value="">Todos os gêneros</option>';
    generos.forEach(g => {
        filtroGenero.innerHTML += `<option value="${g.id}">${g.name}</option>`;
    });
}

/* ==========================================================
2. SISTEMA DE PESQUISA (COM SUPORTE A GÊNEROS)
========================================================== */
formBusca.addEventListener('submit', async (e) => {
    e.preventDefault();

    termoAtual = inputBusca.value.trim();
    generoAtual = filtroGenero.value;

    if (!termoAtual && !generoAtual) {
        carregarHome();
        return;
    }

    modoAtual = 'busca';
    atualizarEstadoNavegacao('busca');
    paginaAtual = 1;
    temMaisResultados = true;
    const tipo = tipoBusca.value;

    if (termoAtual) {
        tituloSecao.textContent = `Resultados para: "${termoAtual}"`;
    } else {
        const nomeGenero = filtroGenero.options[filtroGenero.selectedIndex].text;
        tituloSecao.textContent = `A Explorar: ${nomeGenero} (${tipo === 'movie' ? 'Filmes' : 'Séries'})`;
    }

    gridFilmes.style.display = 'grid';
    gridFilmes.className = 'movie-grid';
    gridFilmes.innerHTML = '<p style="padding: 20px;">A carregar os resultados...</p>';

    let resultados = [];

    try {
        if (termoAtual) {
            resultados = await buscarPorNome(termoAtual, tipo, paginaAtual);
            if (generoAtual) {
                const generoIdNum = Number(generoAtual);
                resultados = resultados.filter(
                    f => Array.isArray(f.genre_ids) && f.genre_ids.includes(generoIdNum)
                );
            }
        } else {
            resultados = await buscarPorGenero(generoAtual, tipo, paginaAtual);
        }
    } catch (erro) {
        console.error('Erro ao realizar pesquisa:', erro);
        exibirErroCarregamento(gridFilmes, 'Erro ao buscar títulos no momento. Tente novamente.');
        return;
    }

    if (resultados && resultados.length > 0) {
        resultados.sort((a, b) => (b.popularity - a.popularity) || (b.vote_average - a.vote_average));
        resultados.forEach(f => {
            window.filmesCache[f.id] = f;
        });
        renderizarGrid(resultados, false, tipo);
    } else {
        temMaisResultados = false;
        renderizarGrid([], false, tipo);
    }
});

/* ==========================================================
3. SENSOR DE SCROLL INFINITO (COM SUPORTE A GÊNEROS)
========================================================== */
window.addEventListener('scroll', () => {
    if (modoAtual !== 'busca' || carregando || !temMaisResultados) return;

    if ((window.innerHeight + window.scrollY) >= document.documentElement.scrollHeight - 150) {
        carregarMaisResultados();
    }
});

async function carregarMaisResultados() {
    carregando = true;
    paginaAtual++;
    const tipo = tipoBusca.value;

    const indicador = document.createElement('p');
    indicador.id = 'loading-infinito';
    indicador.textContent = 'A carregar mais resultados...';
    gridFilmes.appendChild(indicador);

    let novosResultados = [];

    try {
        if (termoAtual) {
            novosResultados = await buscarPorNome(termoAtual, tipo, paginaAtual);
            if (generoAtual) {
                const generoIdNum = Number(generoAtual);
                novosResultados = novosResultados.filter(
                    f => Array.isArray(f.genre_ids) && f.genre_ids.includes(generoIdNum)
                );
            }
        } else {
            novosResultados = await buscarPorGenero(generoAtual, tipo, paginaAtual);
        }
    } catch (erro) {
        console.error('Erro ao carregar mais resultados:', erro);
        novosResultados = [];
    }

    const indElement = document.getElementById('loading-infinito');
    if (indElement) indElement.remove();

    if (!novosResultados || novosResultados.length === 0) {
        temMaisResultados = false;
        carregando = false;
        return;
    }

    novosResultados.sort((a, b) => (b.popularity - a.popularity) || (b.vote_average - a.vote_average));
    novosResultados.forEach(f => {
        window.filmesCache[f.id] = f;
    });

    renderizarGrid(novosResultados, true, tipo);
    carregando = false;
}

/* ==========================================================
4. CARREGAR HOME PAGE (CARROSÉIS PROTEGIDOS E MODERNOS)
========================================================== */
async function carregarHome() {
    modoAtual = 'home';
    atualizarEstadoNavegacao('home');
    tituloSecao.textContent = "Destaques do Momento";
    inputBusca.value = '';

    gridFilmes.style.display = 'block';
    gridFilmes.className = '';

    gridFilmes.innerHTML = `
        <div class="secao-carrossel">
            <h3>🎬 Filmes Populares</h3>
            <div class="carrossel-wrapper">
                <button class="btn-carrossel btn-prev hidden" aria-label="Voltar filmes">◀</button>
                <div class="carrossel" id="carrossel-filmes"><p style="padding:20px;">Carregando filmes...</p></div>
                <button class="btn-carrossel btn-next hidden" aria-label="Avançar filmes">▶</button>
            </div>
        </div>
        <div class="secao-carrossel">
            <h3>📺 Séries Populares</h3>
            <div class="carrossel-wrapper">
                <button class="btn-carrossel btn-prev hidden" aria-label="Voltar séries">◀</button>
                <div class="carrossel" id="carrossel-series"><p style="padding:20px;">Carregando séries...</p></div>
                <button class="btn-carrossel btn-next hidden" aria-label="Avançar séries">▶</button>
            </div>
        </div>
    `;

    const [filmes, series] = await Promise.all([
        buscarPopulares('movie'),
        buscarPopulares('tv')
    ]);

    try {
        const containerFilmes = document.getElementById('carrossel-filmes');
        if (filmes && filmes.length > 0) {
            filmes.forEach(f => {
                window.filmesCache[f.id] = f;
            });
            containerFilmes.innerHTML = '';
            filmes.forEach(f => {
                containerFilmes.innerHTML += criarCardHTML(f, 'movie');
            });
            configurarBotoesCarrossel(containerFilmes);
        } else {
            containerFilmes.innerHTML = '<p style="padding:10px; color:#888;">Nenhum filme encontrado.</p>';
        }
    } catch (erro) {
        console.error("Erro ao renderizar filmes:", erro);
    }

    try {
        const containerSeries = document.getElementById('carrossel-series');
        if (series && series.length > 0) {
            series.forEach(s => {
                window.filmesCache[s.id] = s;
            });
            containerSeries.innerHTML = '';
            series.forEach(s => {
                containerSeries.innerHTML += criarCardHTML(s, 'tv');
            });
            configurarBotoesCarrossel(containerSeries);
        } else {
            containerSeries.innerHTML = '<p style="padding:10px; color:#888;">Nenhuma série encontrada.</p>';
        }
    } catch (erro) {
        console.error("Erro ao renderizar séries:", erro);
    }
}

/* ==========================================================
   LÓGICA INTELIGENTE DOS BOTÕES DO CARROSSEL
========================================================== */
function configurarBotoesCarrossel(carrossel) {
    const wrapper = carrossel.parentElement;
    const btnPrev = wrapper.querySelector('.btn-prev');
    const btnNext = wrapper.querySelector('.btn-next');

    if (!btnPrev || !btnNext) return;

    const atualizarBotoes = () => {
        const scrollLeft = carrossel.scrollLeft;
        const maxScroll = carrossel.scrollWidth - carrossel.clientWidth;

        if (scrollLeft <= 5) {
            btnPrev.classList.add('hidden');
        } else {
            btnPrev.classList.remove('hidden');
        }

        if (scrollLeft >= maxScroll - 5) {
            btnNext.classList.add('hidden');
        } else {
            btnNext.classList.remove('hidden');
        }
    };

    carrossel.addEventListener('scroll', atualizarBotoes);
    window.addEventListener('resize', atualizarBotoes);

    setTimeout(atualizarBotoes, 100);

    btnPrev.addEventListener('click', () => {
        const scrollAmount = carrossel.clientWidth * 0.8;
        carrossel.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    });

    btnNext.addEventListener('click', () => {
        const scrollAmount = carrossel.clientWidth * 0.8;
        carrossel.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    });
}

/* ==========================================================
5. AUXILIARES DE RENDERIZAÇÃO
========================================================== */
function criarCardHTML(filme, tipo) {
    const titulo = filme.title || filme.name || "Sem título";
    const poster = filme.poster_path
        ? `https://image.tmdb.org/t/p/w500${filme.poster_path}`
        : 'https://via.placeholder.com/500x750?text=Sem+Imagem';

    let favoritado = false;
    if (typeof eFavorito === 'function') {
        favoritado = eFavorito(filme.id);
    }

    const textoBotao = favoritado ? 'Remover' : '⭐ Favoritar';
    const nota = filme.vote_average ? filme.vote_average.toFixed(1) : 'N/A';
    const classeExtra = favoritado ? 'btn-remover' : '';

    return `
        <div class="card" onclick="window.abrirModal('${filme.id}', '${tipo}')">
            <img src="${poster}" alt="${titulo}" loading="lazy">
            <h3>${titulo}</h3>
            <p>⭐ ${nota}/10</p>
            <button class="${classeExtra}" onclick="event.stopPropagation(); window.lidarComFavoritoNoId('${filme.id}', '${tipo}', this)">
                ${textoBotao}
            </button>
        </div>
    `;
}

function renderizarGrid(filmes, append = false, tipoPadrao = 'movie') {
    if (!append) gridFilmes.innerHTML = '';

    if (!filmes || (filmes.length === 0 && !append)) {
        gridFilmes.innerHTML = `
            <div style="text-align: center; grid-column: 1 / -1; padding: 20px;">
                <p>😕 Nenhum resultado encontrado.</p>
            </div>
        `;
        return;
    }

    filmes.forEach(filme => {
        const tipoDinamico = filme.title ? 'movie' : (filme.name ? 'tv' : tipoPadrao);
        gridFilmes.innerHTML += criarCardHTML(filme, tipoDinamico);
    });
}

/* ==========================================================
6. MODAL INTELIGENTE
========================================================== */
window.abrirModal = async function(id, tipo) {
    modalCorpo.innerHTML = '<p style="text-align:center; padding:50px; color:#b5b5b5;">Carregando dados...</p>';
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');

    const filmeBase = window.filmesCache[id] || {};
    let dados = null;

    try {
        dados = await buscarDetalhes(id, tipo);
    } catch (erro) {
        console.warn("Falha ao obter dados detalhados da API.", erro);
    }

    const titulo = dados?.title || dados?.name || filmeBase.title || filmeBase.name || "Sem título";
    const sinopse = dados?.overview || filmeBase.overview || "Nenhuma sinopse disponível.";
    const notaNum = dados?.vote_average ?? filmeBase.vote_average;
    const nota = (notaNum && typeof notaNum === 'number') ? notaNum.toFixed(1) : 'N/A';
    const dataRaw = dados?.release_date || dados?.first_air_date || filmeBase.release_date || filmeBase.first_air_date || '----';
    const ano = dataRaw.split('-')[0];

    const posterPath = dados?.poster_path || filmeBase.poster_path;
    const poster = posterPath ? `https://image.tmdb.org/t/p/w500${posterPath}` : 'https://via.placeholder.com/500x750?text=Sem+Imagem';

    let duracao = 'N/D';
    let infoTv = '';
    if (tipo === 'movie') {
        if (dados?.runtime) duracao = `${dados.runtime} min`;
    } else if (tipo === 'tv') {
        if (dados?.episode_run_time?.length > 0) duracao = `${dados.episode_run_time[0]} min por ep`;
        if (dados?.number_of_seasons || dados?.number_of_episodes) {
            infoTv = `<span>📺 ${dados.number_of_seasons || '?'} Temp. (${dados.number_of_episodes || '?'} Eps)</span>`;
        }
    }

    const generos = dados?.genres?.length > 0 ? dados.genres.map(g => g.name).join(', ') : 'Gêneros n/d';

    let htmlStreaming = '<p style="font-size:13px; color:#888;">Não disponível por assinatura no momento.</p>';

    if (dados && dados['watch/providers'] && dados['watch/providers'].results) {
        const provedoresRegiao = dados['watch/providers'].results.BR || dados['watch/providers'].results.PT;

        if (provedoresRegiao && provedoresRegiao.flatrate && provedoresRegiao.flatrate.length > 0) {
            const linkPlataforma = provedoresRegiao.link;

            htmlStreaming = '<div class="streaming-container">';
            provedoresRegiao.flatrate.forEach(p => {
                htmlStreaming += `
                    <a href="${linkPlataforma}" target="_blank" rel="noopener noreferrer" class="streaming-provider" title="Assistir no ${p.provider_name}">
                        <img src="https://image.tmdb.org/t/p/w92${p.logo_path}" alt="${p.provider_name}">
                    </a>
                `;
            });
            htmlStreaming += '</div>';
            htmlStreaming += '<p style="font-size:11px; color:#888; margin-top:8px;">👆 Clique no ícone para assistir</p>';
        }
    }

    let htmlElenco = '';
    const elenco = dados?.credits?.cast?.slice(0, 5) || [];
    if (elenco.length > 0) {
        htmlElenco += '<h3 class="modal-section-title">Elenco Principal</h3><div class="cast-container">';
        elenco.forEach(ator => {
            const fotoAtor = ator.profile_path ? `https://image.tmdb.org/t/p/w185${ator.profile_path}` : 'https://via.placeholder.com/185x278?text=Sem+Foto';
            htmlElenco += `<div class="cast-card"><img src="${fotoAtor}" alt="${ator.name}"><p>${ator.name}</p><span>${ator.character}</span></div>`;
        });
        htmlElenco += '</div>';
    }

    let htmlTrailer = '';
    const videos = dados?.videos?.results || [];
    const trailerOficial = videos.find(v => v.type === 'Trailer' && v.site === 'YouTube') || videos.find(v => v.site === 'YouTube');
    if (trailerOficial) {
        htmlTrailer = `<h3 class="modal-section-title">Trailer Oficial</h3><div class="video-container"><iframe src="https://www.youtube.com/embed/${trailerOficial.key}" allowfullscreen></iframe></div>`;
    }

    let htmlRecs = '';
    const recomendados = dados?.recommendations?.results?.slice(0, 4) || [];
    if (recomendados.length > 0) {
        htmlRecs += '<h3 class="modal-section-title">Títulos Semelhantes</h3><div class="recs-container">';
        recomendados.forEach(rec => {
            window.filmesCache[rec.id] = rec;
            const capaRec = rec.poster_path ? `https://image.tmdb.org/t/p/w342${rec.poster_path}` : 'https://via.placeholder.com/342x513?text=Sem+Capa';
            const tituloRec = rec.title || rec.name;
            const tipoRec = rec.media_type || (rec.title ? 'movie' : 'tv') || tipo;
            htmlRecs += `<div class="rec-card" onclick="window.abrirModal('${rec.id}', '${tipoRec}')"><img src="${capaRec}" alt="${tituloRec}"><p title="${tituloRec}">${tituloRec}</p></div>`;
        });
        htmlRecs += '</div>';
    }

    modalCorpo.innerHTML = `
        <div class="modal-layout">
            <div class="modal-esquerda">
                <div class="modal-imagem"><img src="${poster}" alt="Capa"></div>
                <h4 style="font-size:14px; margin-top:15px; margin-bottom:8px; color:#fff;">Onde Assistir:</h4>
                ${htmlStreaming}
            </div>
            <div class="modal-info">
                <h2>${titulo}</h2>
                <div class="meta-dados">
                    <span class="nota-destaque">⭐ ${nota}/10</span>
                    <span>📅 ${ano}</span>
                    <span>⏱️ ${duracao}</span>
                    ${infoTv}
                </div>
                <p style="font-size:13px; color:#b5b5b5; margin-bottom:15px;"><strong>Gêneros:</strong> ${generos}</p>
                <p class="sinopse">${sinopse}</p>
            </div>
        </div>
        ${htmlElenco}
        ${htmlTrailer}
        ${htmlRecs}
    `;
};

function fecharModal() {
    const iframe = modalCorpo.querySelector('iframe');
    if (iframe) iframe.src = '';
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
}
btnFecharModal.addEventListener('click', fecharModal);
window.addEventListener('click', (e) => { if (e.target === modal) fecharModal(); });
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('show')) {
        fecharModal();
    }
});

/* ==========================================================
7. GESTÃO DE FAVORITOS (MELHORADA COM UPDATE EM TEMPO REAL)
========================================================== */
window.lidarComFavoritoNoId = function(id, tipo, botao) {
    const filme = window.filmesCache[id];
    if (!filme) return;

    alternarFavorito(filme);

    if (modoAtual === 'favoritos') {
        mostrarFavoritos();
    } else if (botao) {
        const favoritado = eFavorito(id);
        botao.textContent = favoritado ? 'Remover' : '⭐ Favoritar';

        botao.classList.remove('animar-favorito');
        void botao.offsetWidth;
        botao.classList.add('animar-favorito');

        if (favoritado) {
            botao.classList.add('btn-remover');
        } else {
            botao.classList.remove('btn-remover');
        }
    }
};

function mostrarFavoritos() {
    modoAtual = 'favoritos';
    atualizarEstadoNavegacao('favoritos');
    tituloSecao.textContent = "Meus Favoritos";
    gridFilmes.style.display = 'grid';
    gridFilmes.className = 'movie-grid';

    if (typeof obterFavoritos === 'function') {
        const favoritos = obterFavoritos();
        favoritos.forEach(f => {
            window.filmesCache[f.id] = f;
        });
        renderizarGrid(favoritos, false);
    } else {
        gridFilmes.innerHTML = '<p style="padding:20px;">Sistema de favoritos temporariamente indisponível.</p>';
    }
}

/* ==========================================================
8. EVENTOS INICIAIS
========================================================== */
window.addEventListener('DOMContentLoaded', () => {
    atualizarEstadoNavegacao('home');
    carregarGeneros();
    carregarHome();
});

btnHome.addEventListener('click', () => {
    filtroGenero.value = '';
    carregarHome();
});
btnFavoritos.addEventListener('click', mostrarFavoritos);

tipoBusca.addEventListener('change', () => {
    filtroGenero.value = '';
    generoAtual = '';
    carregarGeneros();
    if (inputBusca.value.trim() === '' && modoAtual !== 'favoritos') {
        carregarHome();
    }
});

filtroGenero.addEventListener('change', () => {
    if (inputBusca.value.trim() === '') {
        formBusca.dispatchEvent(new Event('submit'));
    }
});