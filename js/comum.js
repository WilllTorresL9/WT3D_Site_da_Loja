/* =====================================================================
   WT3D - BASE COMUM DO SITE (v10)
   ---------------------------------------------------------------------
   Usado pelas 3 paginas (inicio, produtos e produto). Aqui ficam:
   - leitura do catalogo do Sistema da Loja (aba "catalogo_site") e dos
     textos da pagina (aba "pagina_site");
   - cabecalho, faixa de aviso, rodape e links do WhatsApp;
   - o cartao de produto, com as FOTOS ALTERNANDO ao passar o mouse
     (no celular: deslizando o dedo).
   Normalmente voce NAO precisa mexer neste arquivo.
   ===================================================================== */

/* ---------- 1. Dados carregados (usados pelas paginas) ---------- */
const WT3D = {
  catalogo: [],         // produtos publicados
  categorias: [],       // [{ id, nome }] na ordem dos filtros
  pagina: {},           // textos e contatos (config.js + aba pagina_site)
  origem: "reserva"     // "sistema" quando os produtos vieram da planilha
};

/* Atalho para pegar elementos pelo id */
const $ = (id) => document.getElementById(id);

/* ---------- 2. Funcoes de apoio ---------- */

// Protege textos vindos da planilha antes de colocar na pagina
function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Tira acentos e deixa minusculo ("Páscoa" = "pascoa")
function normalizar(texto) {
  return String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

// Nome -> id para o endereco ("Casa e Escritório" -> "casa-e-escritorio")
function idDe(nome) {
  return normalizar(nome).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// Separa "a; b; c" em lista (tira marcadores digitados no inicio, como "•" ou "-")
function lista(valor, separador = ";") {
  return String(valor ?? "").split(separador)
    .map((v) => v.trim().replace(/^[•·\-–—*]+\s*/, "").trim()).filter(Boolean);
}

// "SIM", "Sim", "S", "1" -> verdadeiro
function sim(valor) {
  return ["sim", "s", "true", "1", "x"].includes(normalizar(valor));
}

// "1.234,56" / "48,90" / "48.90" -> numero; vazio ou zero -> null
function numero(valor) {
  let v = String(valor ?? "").replace(/[R$\s]/g, "");
  if (!v) return null;
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(v);
  return isNaN(n) || n <= 0 ? null : n;
}

// 48.9 -> "R$ 48,90" | null -> "Sob consulta"
function formatarPreco(preco) {
  if (preco === null || preco === undefined || preco === "") return "Sob consulta";
  return Number(preco).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Nome bonito da categoria a partir do id
function nomeCategoria(id) {
  const cat = WT3D.categorias.find((c) => c.id === id);
  return cat ? cat.nome : id;
}

// Link (https), miniatura do sistema (data:) ou arquivo da pasta img/produtos
function caminhoFoto(valor) {
  if (!valor) return "";
  return /^(https?:|data:)/.test(valor) ? valor : "img/produtos/" + valor;
}

// Imagem padrao da marca para produto sem foto ou com foto que nao abriu
function imagemPadrao(nome) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
      <rect width="400" height="500" fill="#F4F8FF"/>
      <g transform="translate(158 150)" fill="none">
        <rect x="5" y="5" width="74" height="78" rx="10" stroke="#0B1B3A" stroke-width="6"/>
        <rect x="8" y="23" width="68" height="5" rx="2.5" fill="#0B1B3A"/>
        <rect x="33" y="17" width="18" height="17" rx="4" fill="#1E6BFF"/>
        <polygon points="37,34 47,34 42,41" fill="#1E6BFF"/>
        <rect x="35" y="47" width="14" height="6" rx="3" fill="#8EC5FF"/>
        <rect x="32" y="55" width="20" height="6" rx="3" fill="#5AA9FF"/>
        <rect x="29" y="63" width="26" height="6" rx="3" fill="#1E6BFF"/>
        <rect x="16" y="71" width="52" height="5" rx="2.5" fill="#0B1B3A"/>
      </g>
      <text x="200" y="300" text-anchor="middle" font-family="Outfit, Arial" font-size="22" font-weight="600" fill="#0B1B3A">${esc(nome)}</text>
      <text x="200" y="332" text-anchor="middle" font-family="Outfit, Arial" font-size="15" fill="#5B6B85">Foto em breve</text>
    </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

// Capa do produto e lista de todas as fotos (capa primeiro)
// Tamanhos vindos do sistema (coluna "tamanhos"): "Padrão (8 cm)=34.90; Grande (12 cm)=49.90"
// Vira [{nome: "Padrão (8 cm)", preco: 34.9}, {nome: "Grande (12 cm)", preco: 49.9}]. Sem preço = sob consulta.
function lerTamanhos(texto) {
  return lista(texto).map((item) => {
    const i = item.lastIndexOf("=");
    const nome = (i === -1 ? item : item.slice(0, i)).trim();
    return { nome, preco: i === -1 ? null : numero(item.slice(i + 1)) };
  }).filter((t) => t.nome);
}

// Dados de envio vindos do sistema (v10): peso_g = 180 e embalagem_cm = "15x10x8"
function lerEnvio(peso, medidas) {
  const p = numero(peso);
  const m = String(medidas || "").toLowerCase().replace(/,/g, ".").split(/[x×*]/).map((x) => Number(x.trim()));
  return p && m.length === 3 && m.every((n) => n > 0) ? { peso_g: p, comprimento: m[0], largura: m[1], altura: m[2] } : null;
}
// envio_tamanhos = "Padrão (8 cm)=180|15x10x8; Grande (12 cm)=320|20x15x12"
function lerEnvioTamanhos(texto) {
  const mapa = {};
  lista(texto).forEach((item) => {
    const i = item.lastIndexOf("=");
    if (i === -1) return;
    const [peso, medidas] = item.slice(i + 1).split("|");
    const dados = lerEnvio(peso, medidas);
    if (dados) mapa[normalizar(item.slice(0, i))] = dados;
  });
  return mapa;
}

/* Regra de compra (decisao do fundador, 13/12/2026):
   - Personalizavel ou valor "sob consulta" -> pedido pelo WhatsApp;
   - os demais -> "Comprar" no site (Mercado Pago), desde que o sistema
     informe peso e medidas da embalagem (senao, WhatsApp).
   tamanho = {nome, preco} escolhido (ou null) */
function vendaNoSiteLigada() {
  const planilha = String(WT3D.pagina.venda_no_site ?? "").trim();
  return planilha ? sim(planilha) : Boolean(CONFIG.vendaNoSite);
}
function podeComprarNoSite(p, tamanho = null) {
  if (!p || p.personalizavel || WT3D.origem !== "sistema" || !vendaNoSiteLigada()) return false;
  const preco = tamanho ? tamanho.preco : (p.tamanhos && p.tamanhos.length ? null : p.preco);
  if (p.tamanhos && p.tamanhos.length && !tamanho) return p.tamanhos.some((t) => podeComprarNoSite(p, t));
  if (!preco) return false;
  const envio = (tamanho && p.envioTamanhos && p.envioTamanhos[normalizar(tamanho.nome)]) || p.envioPadrao;
  return Boolean(envio);
}

// Preço mostrado no cartão: com tamanhos de preços diferentes, "a partir de" o menor
function precoCartao(p) {
  const precos = (p.tamanhos || []).map((t) => t.preco).filter((v) => v !== null);
  if (precos.length > 1 && Math.min(...precos) !== Math.max(...precos)) {
    return `<small class="a-partir">a partir de</small> ${formatarPreco(Math.min(...precos))}`;
  }
  return formatarPreco(p.preco);
}

function fotoDo(p) { return p.imagem || imagemPadrao(p.nome); }
function fotosDo(p) {
  const fotos = p.fotos && p.fotos.length ? [...p.fotos] : [];
  if (p.imagem && !fotos.includes(p.imagem)) fotos.unshift(p.imagem);
  return fotos.length ? fotos : [fotoDo(p)];
}

// Foto que nao abrir (link quebrado ou sem permissao) vira a imagem padrao
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img.tagName === "IMG" && img.dataset.nome !== undefined && !img.dataset.falhou) {
    img.dataset.falhou = "1";
    img.src = imagemPadrao(img.dataset.nome);
  }
}, true);

// Cores individuais de um produto, para o filtro de cor.
// "Preto, Branco e Verde" -> ["Preto", "Branco", "Verde"]; ignora "Outra cor (consultar)"
function coresDo(p) {
  const cores = [];
  p.cores.forEach((opcao) => {
    if (/outr|consult/i.test(opcao)) return;
    opcao.replace(/\(.*?\)/g, "").split(/,|\/|\se\s/i).forEach((c) => {
      const cor = c.trim();
      if (!cor) return;
      const bonito = cor.charAt(0).toUpperCase() + cor.slice(1).toLowerCase();
      if (!cores.some((x) => normalizar(x) === normalizar(bonito))) cores.push(bonito);
    });
  });
  return cores;
}

// Enderecos das paginas
function urlProduto(codigo) { return "produto.html?codigo=" + encodeURIComponent(codigo); }
function urlProdutos(parametros = {}) {
  const q = new URLSearchParams(Object.entries(parametros).filter(([, v]) => v));
  return "produtos.html" + (q.toString() ? "?" + q : "");
}

/* ---------- 3. Leitura das planilhas publicadas (CSV) ---------- */

// Le um texto CSV (celulas entre aspas podem ter virgulas e quebras de linha)
function lerCSV(texto) {
  const linhas = [];
  let linha = [], celula = "", dentroAspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (dentroAspas) {
      if (c === '"' && texto[i + 1] === '"') { celula += '"'; i++; }
      else if (c === '"') dentroAspas = false;
      else celula += c;
    } else if (c === '"') dentroAspas = true;
    else if (c === ",") { linha.push(celula); celula = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(celula); linhas.push(linha); linha = []; celula = "";
    } else celula += c;
  }
  if (celula || linha.length) { linha.push(celula); linhas.push(linha); }
  return linhas.filter((l) => l.some((v) => v.trim() !== ""));
}

// Baixa um CSV publicado e devolve [{ coluna: valor }]
async function baixarTabela(url) {
  const endereco = url + (url.includes("?") ? "&" : "?") + "t=" + Date.now();
  const resposta = await fetch(endereco, { cache: "no-store" });
  if (!resposta.ok) throw new Error("Planilha respondeu " + resposta.status);
  const texto = await resposta.text();
  if (/^\s*</.test(texto)) throw new Error("O link nao devolveu um CSV");
  const [titulos, ...linhas] = lerCSV(texto);
  const col = titulos.map((t) => normalizar(t));
  return linhas.map((l) => Object.fromEntries(col.map((c, i) => [c, (l[i] ?? "").trim()])));
}

// Catalogo do Sistema da Loja (aba catalogo_site)
async function carregarCatalogo() {
  const linhas = await baixarTabela(CONFIG.planilhaCSV);
  return linhas.map((l, posicao) => ({
    codigo: l.codigo,
    nome: l.nome,
    categorias: lista(l.categorias),
    preco: numero(l.preco),
    tamanhos: lerTamanhos(l.tamanhos),        // vazio = produto sem variação de tamanho
    descricao: l.descricao || "",
    detalhes: lista(l.detalhes),
    cores: lista(l.cores),
    imagem: caminhoFoto(l.imagem),
    fotos: lista(l.fotos, "|").map(caminhoFoto),
    destaque: sim(l.destaque),
    personalizavel: sim(l.personalizavel),
    // Dados de envio (v10): peso embalado e medidas da caixa, para o frete.
    // Sem eles o produto nao pode ser comprado no site (vai para o WhatsApp).
    envioPadrao: lerEnvio(l.peso_g, l.embalagem_cm),
    envioTamanhos: lerEnvioTamanhos(l.envio_tamanhos),
    ativo: l.ativo === undefined || l.ativo === "" ? true : sim(l.ativo),
    posicao                                   // ordem em que veio do sistema
  })).filter((p) => p.codigo && p.nome && p.ativo).map((p) => {
    // Com tamanhos, filtros e ordenação usam o menor preço ("a partir de")
    const precos = p.tamanhos.map((t) => t.preco).filter((v) => v !== null);
    if (precos.length) p.preco = Math.min(...precos);
    return p;
  });
}

// Textos da pagina (aba pagina_site: colunas "campo" e "valor")
async function carregarPagina() {
  const linhas = await baixarTabela(CONFIG.planilhaPaginaCSV);
  const dados = {};
  linhas.forEach((l) => { if (l.campo) dados[normalizar(l.campo).replace(/\s+/g, "_")] = l.valor || ""; });
  return dados;
}

// Lista reserva (reserva.js), no mesmo formato do catalogo do sistema
function catalogoReserva() {
  return PRODUTOS.map((p, posicao) => ({
    ...p,
    categorias: p.categorias.map((id) => (CATEGORIAS.find((c) => c.id === id) || { nome: id }).nome),
    imagem: caminhoFoto(p.imagem.replace(/^img\/produtos\//, "")),
    fotos: [],
    tamanhos: [],
    posicao
  }));
}

// Junta os valores padrao (config.js) com os da aba pagina_site (que manda)
function montarPagina(daPlanilha) {
  const base = {
    whatsapp: CONFIG.whatsapp, instagram: CONFIG.instagram, email: CONFIG.email, cidade: CONFIG.cidade,
    saudacao: CONFIG.saudacao, aviso: "", titulo: "", subtitulo: "", produto_topo: "",
    colecao_destaque: "", ordem_categorias: ""
  };
  Object.entries(daPlanilha || {}).forEach(([campo, valor]) => { if (valor !== "") base[campo] = valor; });
  base.instagram = String(base.instagram || "").replace(/^@/, "");
  return base;
}

// Categorias saem dos produtos (so aparece categoria com produto), na ordem
// de "ordem_categorias" (aba pagina_site) ou do reserva.js; novas no final.
function montarCategorias() {
  const ordem = lista(WT3D.pagina.ordem_categorias).length
    ? lista(WT3D.pagina.ordem_categorias) : CATEGORIAS.map((c) => c.nome);
  const posicao = (nome) => {
    const i = ordem.findIndex((o) => normalizar(o) === normalizar(nome));
    return i === -1 ? 999 : i;
  };
  const vistas = new Map();
  WT3D.catalogo.forEach((p) => {
    p.categorias = p.categorias.map((nome) => {
      const id = idDe(nome);
      if (!vistas.has(id)) vistas.set(id, { id, nome, ordem: posicao(nome), chegada: vistas.size });
      return id;
    });
  });
  WT3D.categorias = [...vistas.values()].sort((a, b) => a.ordem - b.ordem || a.chegada - b.chegada);
}

/* ---------- 4. WhatsApp ---------- */
function linkWhatsApp(mensagem) {
  const texto = encodeURIComponent(mensagem);
  const numeroLoja = String(WT3D.pagina.whatsapp || "").replace(/\D/g, "");
  return numeroLoja ? `https://wa.me/${numeroLoja}?text=${texto}` : `https://wa.me/?text=${texto}`;
}

// tamanho = {nome, preco} escolhido na página do produto (ou nada, para produto sem tamanhos)
function mensagemProduto(p, cor, qtd, obs, tamanho = null) {
  let msg = `${WT3D.pagina.saudacao}\n\nTenho interesse no produto:\n`;
  msg += `- ${p.nome} (código ${p.codigo})\n`;
  if (tamanho) msg += `- Tamanho: ${tamanho.nome}\n`;
  if (cor) msg += `- Cor: ${cor}\n`;
  msg += `- Quantidade: ${qtd}\n`;
  const valor = tamanho ? tamanho.preco : p.preco;
  if (valor) msg += `- Valor no site: ${formatarPreco(valor)} cada\n`;
  if (obs) msg += `- Observação: ${obs}\n`;
  msg += `\nPode me passar valor final, prazo e forma de entrega?`;
  return msg;
}

/* ---------- 5. Cartao de produto (usado na inicio e na pagina de produtos) ---------- */
function cartaoProduto(p) {
  const fotos = fotosDo(p);
  const selos = (p.destaque ? `<span class="selo selo--azul">Destaque</span>` : "")
    + (p.personalizavel ? `<span class="selo">Personalizável</span>` : "");
  const pontos = fotos.length > 1
    ? `<div class="cartao__pontos" aria-hidden="true">${fotos.map((_, i) =>
        `<span${i === 0 ? ' class="ativo"' : ""}></span>`).join("")}</div>` : "";
  return `
    <article class="cartao">
      <a class="cartao__imagem" href="${urlProduto(p.codigo)}" aria-label="${esc(p.nome)}"
         data-fotos="${esc(JSON.stringify(fotos))}">
        <img src="${esc(fotos[0])}" alt="${esc(p.nome)}" data-nome="${esc(p.nome)}" loading="lazy">
        <div class="cartao__selos">${selos}</div>${pontos}
      </a>
      <div class="cartao__corpo">
        <span class="cartao__categoria">${esc(p.categorias.map(nomeCategoria).join(" · "))}</span>
        <a class="cartao__nome" href="${urlProduto(p.codigo)}">${esc(p.nome)}</a>
        <span class="cartao__preco${p.preco ? "" : " cartao__preco--consulta"}">${precoCartao(p)}</span>
        ${podeComprarNoSite(p)
          ? `<a class="botao botao--principal cartao__comprar" href="${urlProduto(p.codigo)}">Comprar</a>`
          : `<a class="botao botao--whats cartao__comprar" target="_blank" rel="noopener"
               href="${esc(linkWhatsApp(mensagemProduto(p, p.cores[0] || "", 1, "", p.tamanhos[0] || null)))}">
               <span class="icone-whats" aria-hidden="true"></span><span>Pedir pelo WhatsApp</span>
             </a>`}
      </div>
    </article>`;
}

// Liga a TROCA DE FOTOS dos cartoes de um bloco da pagina:
// - computador: com o mouse sobre a foto, troca a cada 1 segundo; ao sair, volta para a capa;
// - celular: deslizar o dedo para o lado troca a foto (um toque simples abre o produto).
/* opcoes.automatico = milissegundos: as fotos trocam sozinhas nesse
   intervalo, sem precisar passar o mouse (usado nos Destaques do Inicio). */
function ativarCartoes(bloco, opcoes = {}) {
  const auto = opcoes.automatico || 0;
  bloco.querySelectorAll(".cartao__imagem[data-fotos]").forEach((area, n) => {
    const fotos = JSON.parse(area.dataset.fotos || "[]");
    if (fotos.length < 2 || area.dataset.ligado) return;
    area.dataset.ligado = "1";
    const img = area.querySelector("img");
    const pontos = area.querySelectorAll(".cartao__pontos span");
    let atual = 0, relogio = null, carregadas = false;

    const mostrar = (i) => {
      atual = (i + fotos.length) % fotos.length;
      img.dataset.falhou = "";
      img.src = fotos[atual];
      pontos.forEach((p, n) => p.classList.toggle("ativo", n === atual));
    };
    // Baixa as outras fotos antes, para a troca ser instantanea
    const preCarregar = () => {
      if (carregadas) return;
      carregadas = true;
      fotos.slice(1).forEach((f) => { const i = new Image(); i.src = f; });
    };

    if (auto) {
      // Troca automatica: cada cartao comeca um pouco depois do anterior,
      // para as fotos nao mudarem todas ao mesmo tempo
      preCarregar();
      setTimeout(() => setInterval(() => mostrar(atual + 1), auto), (n % 4) * 400);
    } else {
      // Troca ao passar o mouse (pagina Produtos)
      area.addEventListener("mouseenter", () => {
        preCarregar();
        mostrar(atual + 1);
        relogio = setInterval(() => mostrar(atual + 1), 1000);
      });
      area.addEventListener("mouseleave", () => { clearInterval(relogio); mostrar(0); });
    }

    // Celular: deslizar
    let inicioX = null, deslizou = false;
    area.addEventListener("touchstart", (e) => { preCarregar(); inicioX = e.touches[0].clientX; deslizou = false; }, { passive: true });
    area.addEventListener("touchmove", (e) => {
      if (inicioX === null) return;
      const dx = e.touches[0].clientX - inicioX;
      if (Math.abs(dx) > 35) { mostrar(atual + (dx < 0 ? 1 : -1)); inicioX = e.touches[0].clientX; deslizou = true; }
    }, { passive: true });
    area.addEventListener("touchend", () => { inicioX = null; });
    area.addEventListener("click", (e) => { if (deslizou) { e.preventDefault(); deslizou = false; } });
  });
}

/* ---------- 6. Cabecalho, aviso e rodape (iguais em todas as paginas) ---------- */
function preencherComum() {
  const pg = WT3D.pagina;

  // Faixa de aviso no topo
  if ($("aviso")) {
    $("aviso").hidden = !pg.aviso;
    $("avisoTexto").textContent = pg.aviso;
  }

  // Links gerais do WhatsApp
  const geral = linkWhatsApp(`${pg.saudacao}\n\nGostaria de tirar uma dúvida.`);
  const personalizado = linkWhatsApp(`${pg.saudacao}\n\nGostaria de um orçamento para uma peça personalizada. Minha ideia é:`);
  document.querySelectorAll(".js-whats-geral").forEach((a) => { a.href = geral; a.target = "_blank"; a.rel = "noopener"; });
  const assistencia = linkWhatsApp(`${pg.saudacao}\n\nPreciso de assistência técnica com uma peça da WT3D.\nNúmero do pedido (se tiver): `);
  document.querySelectorAll(".js-whats-assistencia").forEach((a) => { a.href = assistencia; a.target = "_blank"; a.rel = "noopener"; });
  document.querySelectorAll(".js-whats-personalizado").forEach((a) => { a.href = personalizado; a.target = "_blank"; a.rel = "noopener"; });

  // Menu de categorias do rodape
  if ($("rodapeCategorias")) {
    $("rodapeCategorias").innerHTML = WT3D.categorias.slice(0, 8).map((c) =>
      `<a href="${urlProdutos({ categoria: c.id })}">${esc(c.nome)}</a>`).join("");
  }

  // Contatos do rodape
  if ($("linkInstagram")) {
    $("linkInstagram").href = "https://instagram.com/" + pg.instagram;
    $("linkInstagram").textContent = "@" + pg.instagram;
    $("linkInstagram").hidden = !pg.instagram;
    $("linkEmail").href = "mailto:" + pg.email;
    $("linkEmail").textContent = pg.email;
    $("linkEmail").hidden = !pg.email;
    $("textoCidade").textContent = pg.cidade;
    $("ano").textContent = new Date().getFullYear();
  }
}

// Eventos do cabecalho (menu do celular, busca, fechar aviso)
function ligarCabecalho() {
  if ($("botaoMenu")) {
    $("botaoMenu").addEventListener("click", () => {
      const aberto = $("menu").classList.toggle("aberto");
      $("botaoMenu").setAttribute("aria-expanded", aberto);
    });
    $("menu").addEventListener("click", () => $("menu").classList.remove("aberto"));
  }
  if ($("fecharAviso")) $("fecharAviso").addEventListener("click", () => { $("aviso").hidden = true; });

  // A busca do cabecalho leva para a pagina de produtos (a propria pagina pode trocar esse comportamento)
  if ($("formBusca")) {
    $("formBusca").addEventListener("submit", (e) => {
      e.preventDefault();
      window.location.href = urlProdutos({ busca: $("buscaTopo").value.trim() });
    });
  }
}

/* ---------- 7. Carregar tudo (cada pagina chama esta funcao) ---------- */
async function carregarDados() {
  WT3D.pagina = montarPagina({});
  ligarCabecalho();
  preencherComum();

  const [resCatalogo, resPagina] = await Promise.allSettled([
    CONFIG.planilhaCSV ? carregarCatalogo() : Promise.reject(new Error("sem link")),
    CONFIG.planilhaPaginaCSV ? carregarPagina() : Promise.resolve({})
  ]);

  if (resCatalogo.status === "fulfilled") {
    WT3D.catalogo = resCatalogo.value;       // vale mesmo vazio: o sistema e quem manda
    WT3D.origem = "sistema";
  } else {
    if (CONFIG.planilhaCSV) console.warn("WT3D: catálogo do sistema indisponível, usando a lista reserva.", resCatalogo.reason);
    WT3D.catalogo = catalogoReserva();
  }
  if (resPagina.status === "fulfilled") WT3D.pagina = montarPagina(resPagina.value);

  montarCategorias();
  preencherComum();
  document.body.dataset.origem = WT3D.origem;
  return WT3D;
}
