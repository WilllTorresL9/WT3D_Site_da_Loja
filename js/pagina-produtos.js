/* =====================================================================
   WT3D - PAGINA DE PRODUTOS (v07)
   ---------------------------------------------------------------------
   Layout inspirado no Mercado Livre:
   - filtros na lateral (categoria, preco, cor, caracteristicas, preco
     no site), cada opcao com a quantidade de produtos;
   - topo da lista com quantidade, "Ordenar por" e etiquetas dos filtros
     escolhidos (cada uma com "x");
   - grade de produtos com fotos alternando e "Carregar mais";
   - no celular, os filtros abrem por cima da pagina (botao "Filtrar").
   Os filtros ficam no endereco da pagina, entao o link pode ser enviado
   (ex.: produtos.html?categoria=natal&ordem=menor).
   ===================================================================== */

/* ---------- 1. Estado: filtros escolhidos ---------- */
const POR_PAGINA = 24;                 // produtos mostrados antes do "Carregar mais"
const filtro = {
  busca: "", categoria: "", min: null, max: null, cor: "",
  personalizavel: false, destaque: false, preco: "",   // preco: "" | "com" | "consulta"
  ordem: "relevancia"
};
let quantidadeVisivel = POR_PAGINA;

// Faixas de preco oferecidas (so aparecem as que tiverem produto)
const FAIXAS = [
  { min: null, max: 20 }, { min: 20, max: 50 }, { min: 50, max: 100 },
  { min: 100, max: 200 }, { min: 200, max: null }
];

/* ---------- 2. Ler e gravar os filtros no endereco da pagina ---------- */
function lerEndereco() {
  const q = new URLSearchParams(window.location.search);
  filtro.busca = q.get("busca") || "";
  filtro.categoria = q.get("categoria") || "";
  filtro.min = numero(q.get("min"));
  filtro.max = numero(q.get("max"));
  filtro.cor = q.get("cor") || "";
  filtro.personalizavel = q.get("personalizavel") === "1";
  filtro.destaque = q.get("destaque") === "1";
  filtro.preco = ["com", "consulta"].includes(q.get("preco")) ? q.get("preco") : "";
  filtro.ordem = q.get("ordem") || "relevancia";
}

function gravarEndereco() {
  const params = {
    busca: filtro.busca, categoria: filtro.categoria,
    min: filtro.min ?? "", max: filtro.max ?? "", cor: filtro.cor,
    personalizavel: filtro.personalizavel ? "1" : "", destaque: filtro.destaque ? "1" : "",
    preco: filtro.preco, ordem: filtro.ordem !== "relevancia" ? filtro.ordem : ""
  };
  history.replaceState(null, "", urlProdutos(params));
}

/* ---------- 3. Aplicar filtros ----------
   "ignorar" deixa um filtro de fora: serve para contar, por exemplo,
   quantos produtos cada categoria teria com os outros filtros ativos. */
function filtrar(ignorar = "") {
  const busca = normalizar(filtro.busca);
  return WT3D.catalogo.filter((p) => {
    if (busca) {
      const texto = normalizar([p.nome, p.codigo, p.descricao, ...p.categorias.map(nomeCategoria), ...p.cores].join(" "));
      if (!busca.split(/\s+/).every((palavra) => texto.includes(palavra))) return false;
    }
    if (ignorar !== "categoria" && filtro.categoria && !p.categorias.includes(filtro.categoria)) return false;
    if (ignorar !== "faixa" && (filtro.min !== null || filtro.max !== null)) {
      if (p.preco === null) return false;
      if (filtro.min !== null && p.preco < filtro.min) return false;
      if (filtro.max !== null && p.preco > filtro.max) return false;
    }
    if (ignorar !== "cor" && filtro.cor && !coresDo(p).some((c) => idDe(c) === filtro.cor)) return false;
    if (ignorar !== "personalizavel" && filtro.personalizavel && !p.personalizavel) return false;
    if (ignorar !== "destaque" && filtro.destaque && !p.destaque) return false;
    if (ignorar !== "preco" && filtro.preco === "com" && p.preco === null) return false;
    if (ignorar !== "preco" && filtro.preco === "consulta" && p.preco !== null) return false;
    return true;
  });
}

// Ordena a lista conforme "Ordenar por"
function ordenar(lista) {
  const semPrecoNoFim = (a, b, sentido) => {
    if (a.preco === null && b.preco === null) return a.posicao - b.posicao;
    if (a.preco === null) return 1;
    if (b.preco === null) return -1;
    return sentido * (a.preco - b.preco);
  };
  const copia = [...lista];
  if (filtro.ordem === "menor") copia.sort((a, b) => semPrecoNoFim(a, b, 1));
  else if (filtro.ordem === "maior") copia.sort((a, b) => semPrecoNoFim(a, b, -1));
  else if (filtro.ordem === "nome") copia.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  else copia.sort((a, b) => Number(b.destaque) - Number(a.destaque) || a.posicao - b.posicao);
  return copia;
}

/* ---------- 4. Textos das faixas de preco ---------- */
const real = (v) => "R$ " + Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
function textoFaixa(min, max) {
  if (min === null && max !== null) return "Até " + real(max);
  if (min !== null && max === null) return "A partir de " + real(min);
  return real(min) + " a " + real(max);
}

/* ---------- 5. Filtros laterais ---------- */

// Monta uma opcao de filtro (link com a quantidade ao lado)
function opcao(rotulo, qtd, ativo, dados) {
  const attrs = Object.entries(dados).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ");
  return `<li><button type="button" class="filtros__opcao${ativo ? " ativo" : ""}" ${attrs}>
            <span>${esc(rotulo)}</span><span class="filtros__qtd">${qtd}</span></button></li>`;
}

function desenharFiltros() {
  const blocos = [];

  // Categoria
  const baseCat = filtrar("categoria");
  const cats = WT3D.categorias
    .map((c) => ({ ...c, qtd: baseCat.filter((p) => p.categorias.includes(c.id)).length }))
    .filter((c) => c.qtd > 0 || c.id === filtro.categoria);
  if (cats.length) {
    blocos.push(`<div class="filtros__bloco"><h3>Categoria</h3><ul>
      ${opcao("Todas", baseCat.length, !filtro.categoria, { acao: "categoria", valor: "" })}
      ${cats.map((c) => opcao(c.nome, c.qtd, c.id === filtro.categoria, { acao: "categoria", valor: c.id })).join("")}
    </ul></div>`);
  }

  // Preco: faixas + minimo e maximo
  const baseFaixa = filtrar("faixa");
  const faixas = FAIXAS.map((f) => ({
    ...f,
    qtd: baseFaixa.filter((p) => p.preco !== null && (f.min === null || p.preco >= f.min) && (f.max === null || p.preco <= f.max)).length
  })).filter((f) => f.qtd > 0);
  if (baseFaixa.some((p) => p.preco !== null)) {
    blocos.push(`<div class="filtros__bloco"><h3>Preço</h3><ul>
      ${faixas.map((f) => opcao(textoFaixa(f.min, f.max), f.qtd,
        f.min === filtro.min && f.max === filtro.max, { acao: "faixa", min: f.min ?? "", max: f.max ?? "" })).join("")}
      </ul>
      <form class="filtros__preco" id="formPreco">
        <input type="number" min="0" step="1" inputmode="numeric" placeholder="Mínimo" id="precoMin" value="${filtro.min ?? ""}" aria-label="Preço mínimo">
        <span>-</span>
        <input type="number" min="0" step="1" inputmode="numeric" placeholder="Máximo" id="precoMax" value="${filtro.max ?? ""}" aria-label="Preço máximo">
        <button type="submit" aria-label="Aplicar faixa de preço">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </button>
      </form></div>`);
  }

  // Cor
  const baseCor = filtrar("cor");
  const contagemCor = new Map();
  baseCor.forEach((p) => coresDo(p).forEach((c) => {
    const id = idDe(c);
    contagemCor.set(id, { nome: c, qtd: (contagemCor.get(id)?.qtd || 0) + 1 });
  }));
  const cores = [...contagemCor.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome));
  if (cores.length) {
    const visiveis = 6;
    blocos.push(`<div class="filtros__bloco"><h3>Cor</h3><ul class="filtros__cores">
      ${cores.map((c, i) => opcao(c.nome, c.qtd, c.id === filtro.cor, { acao: "cor", valor: c.id })
        .replace("<li>", i >= visiveis && c.id !== filtro.cor ? '<li class="filtros__extra" hidden>' : "<li>")).join("")}
      </ul>${cores.length > visiveis ? `<button type="button" class="filtros__mais" data-acao="mais-cores">Mostrar mais</button>` : ""}</div>`);
  }

  // Caracteristicas (selos)
  const qtdPers = filtrar("personalizavel").filter((p) => p.personalizavel).length;
  const qtdDest = filtrar("destaque").filter((p) => p.destaque).length;
  if (qtdPers || qtdDest || filtro.personalizavel || filtro.destaque) {
    blocos.push(`<div class="filtros__bloco"><h3>Características</h3><ul>
      ${qtdPers || filtro.personalizavel ? opcao("Personalizável", qtdPers, filtro.personalizavel, { acao: "personalizavel" }) : ""}
      ${qtdDest || filtro.destaque ? opcao("Destaques da loja", qtdDest, filtro.destaque, { acao: "destaque" }) : ""}
    </ul></div>`);
  }

  // Preco no site: com preco x sob consulta
  const basePreco = filtrar("preco");
  const qtdCom = basePreco.filter((p) => p.preco !== null).length;
  const qtdConsulta = basePreco.length - qtdCom;
  if (qtdCom && qtdConsulta || filtro.preco) {
    blocos.push(`<div class="filtros__bloco"><h3>Valor no site</h3><ul>
      ${opcao("Com preço", qtdCom, filtro.preco === "com", { acao: "preco", valor: "com" })}
      ${opcao("Sob consulta", qtdConsulta, filtro.preco === "consulta", { acao: "preco", valor: "consulta" })}
    </ul></div>`);
  }

  $("filtrosConteudo").innerHTML = blocos.join("") || `<p class="filtros__nada">Sem filtros disponíveis.</p>`;
}

/* ---------- 6. Etiquetas dos filtros escolhidos ---------- */
function filtrosAtivos() {
  const ativos = [];
  if (filtro.busca) ativos.push({ rotulo: `"${filtro.busca}"`, tirar: "busca" });
  if (filtro.categoria) ativos.push({ rotulo: nomeCategoria(filtro.categoria), tirar: "categoria" });
  if (filtro.min !== null || filtro.max !== null) ativos.push({ rotulo: textoFaixa(filtro.min, filtro.max), tirar: "faixa" });
  if (filtro.cor) {
    const nome = WT3D.catalogo.flatMap(coresDo).find((c) => idDe(c) === filtro.cor) || filtro.cor;
    ativos.push({ rotulo: "Cor: " + nome, tirar: "cor" });
  }
  if (filtro.personalizavel) ativos.push({ rotulo: "Personalizável", tirar: "personalizavel" });
  if (filtro.destaque) ativos.push({ rotulo: "Destaques da loja", tirar: "destaque" });
  if (filtro.preco) ativos.push({ rotulo: filtro.preco === "com" ? "Com preço" : "Sob consulta", tirar: "preco" });
  return ativos;
}

function desenharEtiquetas() {
  const ativos = filtrosAtivos();
  $("etiquetas").innerHTML = ativos.map((a) =>
    `<button type="button" class="etiqueta-filtro" data-tirar="${a.tirar}">${esc(a.rotulo)}
       <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
       <span class="sr-only">Tirar filtro</span></button>`).join("")
    + (ativos.length > 1 ? `<button type="button" class="etiquetas__limpar" data-tirar="tudo">Limpar filtros</button>` : "");
  $("qtdFiltros").hidden = ativos.length === 0;
  $("qtdFiltros").textContent = ativos.length;
}

/* ---------- 7. Lista de produtos ---------- */
function desenharLista() {
  const resultado = ordenar(filtrar());
  const total = resultado.length;

  // Titulo e caminho (Inicio > Produtos > Categoria)
  const nomeCat = filtro.categoria ? nomeCategoria(filtro.categoria) : "";
  $("tituloLista").textContent = filtro.busca ? `Resultados para "${filtro.busca}"` : (nomeCat || "Todos os produtos");
  document.title = (nomeCat || "Produtos") + " | WT3D Impressão 3D";
  $("trilha").innerHTML = `<a href="index.html">Início</a><span>›</span>`
    + (nomeCat ? `<a href="produtos.html">Produtos</a><span>›</span><span>${esc(nomeCat)}</span>` : `<span>Produtos</span>`);
  $("contagem").textContent = `${total} ${total === 1 ? "produto" : "produtos"}`;
  $("verResultados").textContent = `Ver ${total} ${total === 1 ? "resultado" : "resultados"}`;

  // Grade
  const visiveis = resultado.slice(0, quantidadeVisivel);
  $("grade").innerHTML = visiveis.map(cartaoProduto).join("");
  ativarCartoes($("grade"));
  $("carregarMais").hidden = total <= quantidadeVisivel;
  $("carregarMais").textContent = `Carregar mais produtos (${total - visiveis.length} restantes)`;

  // Nada encontrado
  $("vazio").hidden = total > 0;
  if (!total) {
    const semCatalogo = WT3D.catalogo.length === 0;
    $("vazioTitulo").textContent = semCatalogo ? "Catálogo em atualização" : "Nenhum produto encontrado";
    $("vazioTexto").textContent = semCatalogo
      ? "Estamos preparando as novidades. Fale com a gente pelo WhatsApp e encomende a sua peça."
      : "Tente outra palavra ou tire algum filtro. Se não achou o que procura, a gente faz sob encomenda.";
    $("limparVazio").hidden = semCatalogo;
  }
}

// Redesenha tudo e grava no endereco
function atualizar(voltarAoTopo = false) {
  quantidadeVisivel = POR_PAGINA;
  desenharFiltros();
  desenharEtiquetas();
  desenharLista();
  gravarEndereco();
  if (voltarAoTopo && window.innerWidth > 900) window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- 8. Cliques ---------- */
function tirarFiltro(qual) {
  if (qual === "tudo") Object.assign(filtro, { busca: "", categoria: "", min: null, max: null, cor: "", personalizavel: false, destaque: false, preco: "" });
  else if (qual === "faixa") { filtro.min = null; filtro.max = null; }
  else if (qual === "personalizavel" || qual === "destaque") filtro[qual] = false;
  else filtro[qual] = "";
  if (qual === "busca" || qual === "tudo") $("buscaTopo").value = "";
}

function abrirPainel(abrir) {
  $("painelFiltros").classList.toggle("aberto", abrir);
  $("fundoFiltros").classList.toggle("aberto", abrir);
  document.body.style.overflow = abrir ? "hidden" : "";
}

function ligarEventos() {
  // Opcoes dos filtros laterais
  $("filtrosConteudo").addEventListener("click", (e) => {
    const b = e.target.closest("[data-acao]");
    if (!b) return;
    const acao = b.dataset.acao;
    if (acao === "mais-cores") {
      const extras = $("filtrosConteudo").querySelectorAll(".filtros__extra");
      const mostrar = [...extras].some((li) => li.hidden);
      extras.forEach((li) => { li.hidden = !mostrar; });
      b.textContent = mostrar ? "Mostrar menos" : "Mostrar mais";
      return;
    }
    if (acao === "categoria") filtro.categoria = b.dataset.valor === filtro.categoria ? "" : b.dataset.valor;
    if (acao === "cor") filtro.cor = b.dataset.valor === filtro.cor ? "" : b.dataset.valor;
    if (acao === "preco") filtro.preco = b.dataset.valor === filtro.preco ? "" : b.dataset.valor;
    if (acao === "personalizavel" || acao === "destaque") filtro[acao] = !filtro[acao];
    if (acao === "faixa") {
      const min = numero(b.dataset.min), max = numero(b.dataset.max);
      const igual = min === filtro.min && max === filtro.max;
      filtro.min = igual ? null : min;
      filtro.max = igual ? null : max;
    }
    atualizar(true);
  });

  // Minimo e maximo digitados
  $("filtrosConteudo").addEventListener("submit", (e) => {
    if (e.target.id !== "formPreco") return;
    e.preventDefault();
    let min = numero($("precoMin").value), max = numero($("precoMax").value);
    if (min !== null && max !== null && min > max) [min, max] = [max, min];
    filtro.min = min; filtro.max = max;
    atualizar(true);
  });

  // Etiquetas (tirar um filtro)
  $("etiquetas").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tirar]");
    if (b) { tirarFiltro(b.dataset.tirar); atualizar(); }
  });
  $("limparVazio").addEventListener("click", () => { tirarFiltro("tudo"); atualizar(); });
  $("limparFiltrosCelular").addEventListener("click", () => { tirarFiltro("tudo"); atualizar(); });

  // Ordenar
  $("ordem").addEventListener("change", () => { filtro.ordem = $("ordem").value; atualizar(); });

  // Carregar mais
  $("carregarMais").addEventListener("click", () => { quantidadeVisivel += POR_PAGINA; desenharLista(); });

  // Filtros no celular
  $("abrirFiltros").addEventListener("click", () => abrirPainel(true));
  $("fecharFiltros").addEventListener("click", () => abrirPainel(false));
  $("fundoFiltros").addEventListener("click", () => abrirPainel(false));
  $("verResultados").addEventListener("click", () => abrirPainel(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") abrirPainel(false); });

  // Busca do cabecalho: nesta pagina filtra na hora, sem recarregar
  let espera = null;
  $("buscaTopo").addEventListener("input", () => {
    clearTimeout(espera);
    espera = setTimeout(() => { filtro.busca = $("buscaTopo").value.trim(); atualizar(); }, 250);
  });
}

// A busca do cabecalho nao deve sair desta pagina (registrado antes da base comum)
$("formBusca").addEventListener("submit", (e) => {
  e.preventDefault();
  e.stopImmediatePropagation();
  filtro.busca = $("buscaTopo").value.trim();
  atualizar(true);
}, true);

/* ---------- 9. Inicio ---------- */
lerEndereco();
$("buscaTopo").value = filtro.busca;
carregarDados().then(() => {
  // Categoria do link que nao existe mais: mostra todas
  if (filtro.categoria && !WT3D.categorias.some((c) => c.id === filtro.categoria)) filtro.categoria = "";
  $("ordem").value = ["relevancia", "menor", "maior", "nome"].includes(filtro.ordem) ? filtro.ordem : "relevancia";
  filtro.ordem = $("ordem").value;
  ligarEventos();
  atualizar();
});
