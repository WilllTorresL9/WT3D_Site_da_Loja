/* =====================================================================
   WT3D - PAGINA INICIAL (v09)
   ---------------------------------------------------------------------
   Monta: foto e colecao do topo, cartoes de categoria e a vitrine de
   destaques. Tudo vem do catalogo do Sistema da Loja.
   ===================================================================== */

/* ---------- 1. Links antigos continuam funcionando ----------
   Antes, produto e categoria abriam na propria pagina inicial:
   ?produto=P001 e ?categoria=natal. Agora vao para as paginas novas. */
(function redirecionarLinksAntigos() {
  const q = new URLSearchParams(window.location.search);
  if (q.get("produto")) window.location.replace(urlProduto(q.get("produto")));
  else if (q.get("categoria")) window.location.replace(urlProdutos({ categoria: q.get("categoria") }));
})();

/* ---------- 2. Topo: titulo, foto grande e cartao "Colecao" ----------
   A foto do topo mostra SOMENTE produtos marcados como Destaque no
   Sistema da Loja. Se houver mais de um, eles alternam a cada 4 s.
   Sem nenhum destaque (ou sem a planilha), a foto fica escondida e o
   texto ocupa a largura toda. */
const TROCA_TOPO = 4000;

function preencherTopo() {
  const pg = WT3D.pagina;
  // Titulo e texto da aba pagina_site ("/" no titulo quebra a linha)
  if (pg.titulo) $("heroTitulo").innerHTML = pg.titulo.split("/").map((t) => esc(t.trim())).join("<br>");
  if (pg.subtitulo) $("heroTexto").textContent = pg.subtitulo;

  // So produtos do sistema (nunca a lista reserva), em destaque e com foto
  const destaques = WT3D.origem === "sistema"
    ? WT3D.catalogo.filter((p) => p.destaque && p.imagem)
    : [];
  // O produto_topo da aba pagina_site vem primeiro, se for um destaque
  const iTopo = destaques.findIndex((p) => normalizar(p.codigo) === normalizar(pg.produto_topo));
  if (iTopo > 0) destaques.unshift(destaques.splice(iTopo, 1)[0]);

  const conteudo = document.querySelector(".hero__conteudo");
  if (!destaques.length) {
    $("heroBloco").hidden = true;
    conteudo.classList.add("hero__conteudo--so-texto");
    return;
  }
  conteudo.classList.remove("hero__conteudo--so-texto");
  $("heroBloco").hidden = false;

  const img = $("heroImagem");
  const mostrar = (p) => {
    img.dataset.falhou = "";
    img.src = p.imagem;
    img.alt = p.nome;
    img.dataset.nome = p.nome;
    $("heroImagemLink").href = urlProduto(p.codigo);
    $("heroImagemLink").setAttribute("aria-label", "Ver " + p.nome);
    // Cartao "Colecao": a da aba pagina_site ou a 1a categoria do produto
    const idColecao = pg.colecao_destaque ? idDe(pg.colecao_destaque) : p.categorias[0];
    const colecao = WT3D.categorias.find((c) => c.id === idColecao);
    $("heroCartao").hidden = !colecao;
    if (colecao) {
      $("heroColecao").textContent = "Coleção " + colecao.nome;
      $("heroLink").href = urlProdutos({ categoria: colecao.id });
    }
  };
  mostrar(destaques[0]);

  if (destaques.length > 1) {
    destaques.slice(1).forEach((p) => { const i = new Image(); i.src = p.imagem; });  // pre-carrega
    let atual = 0;
    setInterval(() => {
      atual = (atual + 1) % destaques.length;
      img.classList.add("trocando");                       // apaga suavemente
      setTimeout(() => { mostrar(destaques[atual]); img.classList.remove("trocando"); }, 450);
    }, TROCA_TOPO);
  }
}

/* ---------- 3. Cartoes de categoria (foto do primeiro produto da categoria) ---------- */
function preencherCategorias() {
  const caixas = WT3D.categorias.map((c) => {
    const produtos = WT3D.catalogo.filter((p) => p.categorias.includes(c.id));
    const capa = produtos.find((p) => p.imagem) || produtos[0];
    return `
      <a class="categoria" href="${urlProdutos({ categoria: c.id })}">
        <span class="categoria__foto"><img src="${esc(fotoDo(capa))}" alt="" data-nome="${esc(c.nome)}" loading="lazy"></span>
        <span class="categoria__nome">${esc(c.nome)}</span>
        <span class="categoria__qtd">${produtos.length} ${produtos.length === 1 ? "produto" : "produtos"}</span>
      </a>`;
  });
  $("listaCategorias").innerHTML = caixas.join("");
  $("categorias").hidden = caixas.length === 0;
}

/* ---------- 4. Vitrine em carrossel: ate 8 produtos (destaques primeiro) ----------
   A cada 2 segundos o carrossel anda um produto para o lado. Quando chega
   no fim, continua do comeco (o primeiro cartao vai para o final da fila).
   Para enquanto o mouse esta em cima e quando a aba do navegador esta
   escondida. As setas avancam/voltam na hora. */
const TROCA_VITRINE = 2000;

function preencherDestaques() {
  const ordenados = [...WT3D.catalogo].sort((a, b) => Number(b.destaque) - Number(a.destaque) || a.posicao - b.posicao);
  const vitrine = ordenados.slice(0, 8);
  $("destaquesTitulo").textContent = WT3D.catalogo.some((p) => p.destaque) ? "Destaques da loja" : "Produtos da loja";
  $("gradeDestaques").innerHTML = vitrine.map(cartaoProduto).join("");
  $("vazioDestaques").hidden = vitrine.length > 0;
  ativarCartoes($("gradeDestaques"));   // fotos trocam ao passar o mouse, como na pagina Produtos
  ligarCarrossel();
}

function ligarCarrossel() {
  const caixa = $("carrossel");
  const trilho = $("gradeDestaques");
  const janela = trilho.parentElement;
  let ocupado = false, parado = false;

  // Distancia de um passo = largura de um cartao + espaco entre eles
  const passo = () => {
    const c = trilho.firstElementChild;
    return c ? c.getBoundingClientRect().width + parseFloat(getComputedStyle(trilho).columnGap || 0) : 0;
  };
  // So anda se houver mais produtos do que cabem na tela
  const precisa = () => {
    const p = passo();
    return p > 0 && trilho.children.length > Math.round((janela.clientWidth + 1) / p);
  };
  const atualizarSetas = () => {
    const mostrar = precisa();
    $("carrosselAnt").hidden = !mostrar;
    $("carrosselProx").hidden = !mostrar;
  };

  function avancar() {
    if (ocupado || !precisa()) return;
    ocupado = true;
    trilho.style.transition = "transform .6s ease";
    trilho.style.transform = `translateX(-${passo()}px)`;
    trilho.addEventListener("transitionend", function fim() {
      trilho.removeEventListener("transitionend", fim);
      trilho.style.transition = "none";
      trilho.appendChild(trilho.firstElementChild);  // 1o cartao vai para o fim
      trilho.style.transform = "translateX(0)";
      ocupado = false;
    });
  }

  function voltar() {
    if (ocupado || !precisa()) return;
    ocupado = true;
    trilho.style.transition = "none";
    trilho.prepend(trilho.lastElementChild);         // ultimo cartao vem para o comeco
    trilho.style.transform = `translateX(-${passo()}px)`;
    void trilho.offsetWidth;                          // aplica a posicao antes de animar
    trilho.style.transition = "transform .6s ease";
    trilho.style.transform = "translateX(0)";
    trilho.addEventListener("transitionend", function fim() {
      trilho.removeEventListener("transitionend", fim);
      ocupado = false;
    });
  }

  $("carrosselProx").addEventListener("click", () => { avancar(); reiniciar(); });
  $("carrosselAnt").addEventListener("click", () => { voltar(); reiniciar(); });
  caixa.addEventListener("mouseenter", () => { parado = true; });
  caixa.addEventListener("mouseleave", () => { parado = false; });

  let relogio = null;
  function reiniciar() {
    clearInterval(relogio);
    relogio = setInterval(() => { if (!parado && !document.hidden) avancar(); }, TROCA_VITRINE);
  }
  window.addEventListener("resize", atualizarSetas);
  atualizarSetas();
  reiniciar();
}

/* ---------- 5. Inicio ---------- */
carregarDados().then(() => {
  preencherTopo();
  preencherCategorias();
  preencherDestaques();
});
