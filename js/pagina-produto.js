/* =====================================================================
   WT3D - PAGINA DO PRODUTO (v11)
   ---------------------------------------------------------------------
   Endereco: produto.html?codigo=P001
   Mostra galeria de fotos (miniaturas, setas, deslizar no celular e foto
   em tela cheia), compra no site (v10: botao Comprar -> Finalizar compra,
   pagamento pelo Mercado Pago) ou pelo WhatsApp (personalizados) com tamanho (o preco muda conforme
   o tamanho)/cor/quantidade/observacao,
   descricao, caracteristicas e "Veja tambem" (mesma categoria).
   ===================================================================== */

let produto = null;     // produto aberto
let fotos = [];         // fotos do produto (capa primeiro)
let fotoAtual = 0;

/* ---------- 1. Galeria ---------- */
function mostrarFoto(i) {
  fotoAtual = (i + fotos.length) % fotos.length;
  $("fotoPrincipal").dataset.falhou = "";
  $("fotoPrincipal").src = fotos[fotoAtual];
  $("contadorFotos").textContent = `${fotoAtual + 1} / ${fotos.length}`;
  $("miniaturas").querySelectorAll("button").forEach((b, n) => b.classList.toggle("ativa", n === fotoAtual));
}

function montarGaleria() {
  fotos = fotosDo(produto);
  const varias = fotos.length > 1;
  $("fotoPrincipal").alt = produto.nome;
  $("fotoPrincipal").dataset.nome = produto.nome;
  $("miniaturas").hidden = !varias;
  $("miniaturas").innerHTML = varias ? fotos.map((f, i) =>
    `<button type="button" data-foto="${i}" aria-label="Foto ${i + 1} de ${fotos.length}">
       <img src="${esc(f)}" alt="" data-nome="${esc(produto.nome)}" loading="lazy"></button>`).join("") : "";
  ["fotoAnterior", "fotoProxima", "contadorFotos"].forEach((id) => { $(id).hidden = !varias; });
  mostrarFoto(0);
}

/* ---------- 2. Compra pelo WhatsApp ---------- */
// Tamanho escolhido (ou null quando o produto nao tem tamanhos)
function tamanhoEscolhido() {
  return produto.tamanhos.length ? produto.tamanhos[Number($("tamanhoProduto").value) || 0] : null;
}

// Preco grande da pagina: o do tamanho escolhido (ou o do produto)
function atualizarPreco() {
  const t = tamanhoEscolhido();
  const valor = t ? t.preco : produto.preco;
  $("precoProduto").textContent = formatarPreco(valor);
  $("precoProduto").classList.toggle("produto__preco--consulta", !valor);
}

function atualizarBotao() {
  const cor = produto.cores.length ? $("corProduto").value : "";
  const qtd = Math.max(1, parseInt($("qtdProduto").value, 10) || 1);
  const obs = $("obsProduto").value.trim();
  const tamanho = tamanhoEscolhido();
  $("comprarProduto").href = linkWhatsApp(mensagemProduto(produto, cor, qtd, obs, tamanho));

  // Compra no site: produto com preco e dados de envio, e que nao e personalizado
  const noSite = podeComprarNoSite(produto, tamanho);
  $("comprarSite").hidden = !noSite;
  $("comprarProduto").hidden = noSite;
  if (noSite) {
    const q = new URLSearchParams({ codigo: produto.codigo, qtd: String(qtd) });
    if (tamanho) q.set("tamanho", tamanho.nome);
    if (cor) q.set("cor", cor);
    if (obs) q.set("obs", obs.slice(0, 300));
    $("comprarSite").href = "finalizar.html?" + q.toString();
    $("avisoCompra").textContent = "Pagamento seguro pelo Mercado Pago: Pix, cartão ou boleto. O frete é calculado na próxima etapa.";
  } else {
    $("textoWhatsProduto").textContent = produto.personalizavel ? "Pedir orçamento pelo WhatsApp" : "Pedir pelo WhatsApp";
    $("avisoCompra").textContent = produto.personalizavel
      ? "Produto personalizado: valores, prazo e detalhes são combinados pelo WhatsApp."
      : "Valores, prazos e entrega são confirmados no atendimento.";
  }
}

/* ---------- 3. Preencher a pagina ---------- */
function preencherProduto() {
  const p = produto;
  const nomesCat = p.categorias.map(nomeCategoria);
  document.title = `${p.nome} | WT3D Impressão 3D`;
  const descricaoMeta = document.querySelector('meta[name="description"]');
  if (descricaoMeta && p.descricao) descricaoMeta.content = p.descricao.slice(0, 160);

  // Caminho: Inicio > Produtos > Categoria > Produto
  const cat = p.categorias[0];
  $("trilha").innerHTML = `<a href="index.html">Início</a><span>›</span><a href="produtos.html">Produtos</a><span>›</span>`
    + (cat ? `<a href="${urlProdutos({ categoria: cat })}">${esc(nomeCategoria(cat))}</a><span>›</span>` : "")
    + `<span>${esc(p.nome)}</span>`;

  $("categoriasProduto").innerHTML = p.categorias.map((id) =>
    `<a href="${urlProdutos({ categoria: id })}">${esc(nomeCategoria(id))}</a>`).join(" · ");
  $("nomeProduto").textContent = p.nome;
  $("codigoProduto").textContent = "Código " + p.codigo;
  $("selosProduto").innerHTML = (p.destaque ? `<span class="selo selo--azul">Destaque</span>` : "")
    + (p.personalizavel ? `<span class="selo selo--contorno">Personalizável</span>` : "");
  // Tamanhos (do Sistema da Loja): cada um com seu preço
  $("campoTamanho").hidden = p.tamanhos.length === 0;
  $("tamanhoProduto").innerHTML = p.tamanhos.map((t, i) =>
    `<option value="${i}">${esc(t.nome)}${t.preco ? " — " + formatarPreco(t.preco) : ""}</option>`).join("");
  atualizarPreco();

  // Resumo curto ao lado da compra (primeira frase da descricao)
  const resumo = (p.descricao.match(/^.*?[.!?](\s|$)/) || [p.descricao])[0].trim();
  $("resumoProduto").textContent = resumo;
  $("resumoProduto").hidden = !resumo;

  // Cores
  $("campoCor").hidden = p.cores.length === 0;
  $("corProduto").innerHTML = p.cores.map((c) => `<option>${esc(c)}</option>`).join("");

  // Descricao e caracteristicas
  $("descricaoProduto").textContent = p.descricao;
  $("blocoDescricao").hidden = !p.descricao;
  $("detalhesProduto").innerHTML = p.detalhes.map((d) => {
    const [titulo, ...resto] = d.split(":");
    return resto.length && titulo.length < 30
      ? `<li><span>${esc(titulo.trim())}</span><strong>${esc(resto.join(":").trim())}</strong></li>`
      : `<li><strong>${esc(d)}</strong></li>`;
  }).join("");
  $("blocoDetalhes").hidden = p.detalhes.length === 0;
  $("sobreProduto").hidden = !p.descricao && p.detalhes.length === 0;

  montarGaleria();
  atualizarBotao();
  preencherRelacionados(nomesCat);
}

/* ---------- 4. Veja tambem: mesma categoria primeiro, depois destaques ---------- */
function preencherRelacionados() {
  const outros = WT3D.catalogo.filter((x) => x.codigo !== produto.codigo);
  const pontos = (x) => x.categorias.filter((c) => produto.categorias.includes(c)).length * 10 + (x.destaque ? 1 : 0);
  const lista = outros.sort((a, b) => pontos(b) - pontos(a) || a.posicao - b.posicao).slice(0, 4);
  $("relacionados").hidden = lista.length === 0;
  $("gradeRelacionados").innerHTML = lista.map(cartaoProduto).join("");
  if (produto.categorias[0]) $("linkRelacionados").href = urlProdutos({ categoria: produto.categorias[0] });
  ativarCartoes($("gradeRelacionados"));
}

/* ---------- 5. Eventos ---------- */
function ligarEventos() {
  $("miniaturas").addEventListener("click", (e) => {
    const b = e.target.closest("[data-foto]");
    if (b) mostrarFoto(Number(b.dataset.foto));
  });
  $("fotoAnterior").addEventListener("click", () => mostrarFoto(fotoAtual - 1));
  $("fotoProxima").addEventListener("click", () => mostrarFoto(fotoAtual + 1));

  // Deslizar no celular
  let inicioX = null;
  $("galeriaPrincipal").addEventListener("touchstart", (e) => { inicioX = e.touches[0].clientX; }, { passive: true });
  $("galeriaPrincipal").addEventListener("touchend", (e) => {
    if (inicioX === null || fotos.length < 2) return;
    const dx = e.changedTouches[0].clientX - inicioX;
    if (Math.abs(dx) > 40) mostrarFoto(fotoAtual + (dx < 0 ? 1 : -1));
    inicioX = null;
  });

  // Foto em tela cheia
  $("fotoPrincipal").addEventListener("click", () => {
    $("fotoTelaCheia").dataset.falhou = "";
    $("fotoTelaCheia").src = fotos[fotoAtual];
    $("fotoTelaCheia").alt = produto.nome;
    $("fotoTelaCheia").dataset.nome = produto.nome;
    $("telaCheia").hidden = false;
    document.body.style.overflow = "hidden";
  });
  const fecharTela = () => { $("telaCheia").hidden = true; document.body.style.overflow = ""; };
  $("telaCheia").addEventListener("click", (e) => { if (e.target.id !== "fotoTelaCheia") fecharTela(); });

  // Teclado: setas trocam a foto, Esc fecha a tela cheia
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") fecharTela();
    if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName) || fotos.length < 2) return;
    if (e.key === "ArrowRight") mostrarFoto(fotoAtual + 1);
    if (e.key === "ArrowLeft") mostrarFoto(fotoAtual - 1);
    if (!$("telaCheia").hidden) $("fotoTelaCheia").src = fotos[fotoAtual];
  });

  // Campos da compra
  ["corProduto", "qtdProduto", "obsProduto"].forEach((id) => $(id).addEventListener("input", atualizarBotao));
  $("tamanhoProduto").addEventListener("change", () => { atualizarPreco(); atualizarBotao(); });
  $("qtdMenos").addEventListener("click", () => { $("qtdProduto").value = Math.max(1, (parseInt($("qtdProduto").value, 10) || 1) - 1); atualizarBotao(); });
  $("qtdMais").addEventListener("click", () => { $("qtdProduto").value = Math.min(999, (parseInt($("qtdProduto").value, 10) || 1) + 1); atualizarBotao(); });

  // Copiar link
  $("copiarLink").addEventListener("click", async () => {
    const url = new URL(window.location.href.split("?")[0]);
    url.searchParams.set("codigo", produto.codigo);
    try { await navigator.clipboard.writeText(url.toString()); $("linkCopiado").textContent = "Link copiado."; }
    catch { $("linkCopiado").textContent = url.toString(); }
    $("linkCopiado").hidden = false;
  });
}

/* ---------- 6. Inicio ---------- */
carregarDados().then(() => {
  const codigo = new URLSearchParams(window.location.search).get("codigo") || "";
  produto = WT3D.catalogo.find((p) => normalizar(p.codigo) === normalizar(codigo)) || null;
  $("carregando").hidden = true;
  if (!produto) { $("naoEncontrado").hidden = false; return; }
  $("conteudoProduto").hidden = false;
  preencherProduto();
  ligarEventos();
});
