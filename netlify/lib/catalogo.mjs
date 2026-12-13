/* =====================================================================
   WT3D - FUNCOES DO SITE: CATALOGO (aba publica catalogo_site)
   ---------------------------------------------------------------------
   As funcoes NUNCA confiam no preco que vem da pagina: elas leem o
   catalogo publicado pelo Sistema da Loja e calculam tudo de novo.
   Tambem leem o peso e as medidas da embalagem (para o frete).
   Colunas de envio (contrato com o sistema, ver documento
   "especificacao-sistema-vendas-site"): peso_g, embalagem_cm, envio_tamanhos.
   ===================================================================== */

import { variavel, normalizar, ErroCliente, dinheiro } from "./util.mjs";

// Mesmo link publicado usado pelo site (js/config.js). Pode ser trocado
// pela variavel CATALOGO_CSV no Netlify, se um dia mudar.
const CATALOGO_PADRAO = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTjujmBDTMVzUi2sEZAe57_p8bJMCWwLA5FqwYqpcuL7ML7Xrr-WPmDfKirggu5hWG9IBsRIXYnw001/pub?gid=492530160&single=true&output=csv";

// Le CSV (celulas entre aspas podem ter virgulas e quebras de linha)
function lerCSV(texto) {
  const linhas = [];
  let linha = [], celula = "", aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { celula += '"'; i++; }
      else if (c === '"') aspas = false;
      else celula += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { linha.push(celula); celula = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(celula); linhas.push(linha); linha = []; celula = "";
    } else celula += c;
  }
  if (celula || linha.length) { linha.push(celula); linhas.push(linha); }
  return linhas.filter((l) => l.some((v) => v.trim() !== ""));
}

// "34,90" ou "34.90" -> 34.9 (vazio/invalido -> null)
function numero(texto) {
  const t = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const sim = (v) => ["sim", "s", "true", "1", "x", "yes"].includes(normalizar(v));
const lista = (texto, sep = ";") => String(texto ?? "").split(sep).map((x) => x.trim()).filter(Boolean);

// "15x10x8" -> {comprimento: 15, largura: 10, altura: 8} (null se faltar algo)
function lerMedidas(texto) {
  const partes = String(texto ?? "").toLowerCase().replace(/,/g, ".").split(/[x×*]/).map((x) => Number(x.trim()));
  if (partes.length !== 3 || partes.some((n) => !Number.isFinite(n) || n <= 0)) return null;
  return { comprimento: partes[0], largura: partes[1], altura: partes[2] };
}

// Dados de envio de um pacote: peso (g) + medidas
function envio(pesoG, medidasTexto) {
  const peso = numero(pesoG);
  const medidas = lerMedidas(medidasTexto);
  return peso && medidas ? { peso_g: peso, ...medidas } : null;
}

// "Padrão (8 cm)=34.90; Grande (12 cm)=49.90" -> [{nome, preco}]
function lerTamanhos(texto) {
  return lista(texto).map((item) => {
    const i = item.lastIndexOf("=");
    return { nome: (i === -1 ? item : item.slice(0, i)).trim(), preco: i === -1 ? null : numero(item.slice(i + 1)) };
  }).filter((t) => t.nome);
}

// "Padrão (8 cm)=180|15x10x8; Grande (12 cm)=320|20x15x12" -> {nome: envio}
function lerEnvioTamanhos(texto) {
  const mapa = {};
  lista(texto).forEach((item) => {
    const i = item.lastIndexOf("=");
    if (i === -1) return;
    const [peso, medidas] = item.slice(i + 1).split("|");
    const dados = envio(peso, medidas);
    if (dados) mapa[normalizar(item.slice(0, i))] = dados;
  });
  return mapa;
}

// Baixa e organiza o catalogo publicado
export async function carregarCatalogo() {
  const url = variavel("CATALOGO_CSV", CATALOGO_PADRAO);
  const resposta = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now());
  if (!resposta.ok) throw new Error("Catálogo respondeu " + resposta.status);
  const texto = await resposta.text();
  if (/^\s*</.test(texto)) throw new Error("O link do catálogo não devolveu um CSV");
  const [titulos, ...linhas] = lerCSV(texto);
  const colunas = titulos.map((t) => normalizar(t));
  return linhas
    .map((l) => Object.fromEntries(colunas.map((c, i) => [c, (l[i] ?? "").trim()])))
    .filter((l) => l.codigo && l.nome && (l.ativo === undefined || l.ativo === "" || sim(l.ativo)))
    .map((l) => ({
      codigo: l.codigo,
      nome: l.nome,
      preco: numero(l.preco),
      tamanhos: lerTamanhos(l.tamanhos),
      cores: lista(l.cores),
      personalizavel: sim(l.personalizavel),
      envioPadrao: envio(l.peso_g, l.embalagem_cm),
      envioTamanhos: lerEnvioTamanhos(l.envio_tamanhos)
    }));
}

/* Confere um item pedido pela pagina e devolve os dados OFICIAIS do catalogo.
   item = {codigo, tamanho (nome ou vazio), cor, qtd}
   Recusa: produto inexistente, personalizavel, sob consulta, sem dados de envio. */
export function conferirItem(catalogo, item) {
  const p = catalogo.find((x) => normalizar(x.codigo) === normalizar(item.codigo));
  if (!p) throw new ErroCliente("Produto não encontrado no catálogo. Atualize a página e tente de novo.");
  if (p.personalizavel) throw new ErroCliente(`"${p.nome}" é personalizado: o pedido é feito pelo WhatsApp.`);

  const qtd = Math.floor(Number(item.qtd));
  if (!Number.isFinite(qtd) || qtd < 1 || qtd > 50) throw new ErroCliente("Quantidade inválida (de 1 a 50 por pedido).");

  // Tamanho: se o produto tem tamanhos, um deles precisa ser escolhido
  let tamanho = null, preco = p.preco;
  if (p.tamanhos.length) {
    tamanho = p.tamanhos.find((t) => normalizar(t.nome) === normalizar(item.tamanho)) || null;
    if (!tamanho) throw new ErroCliente(`Escolha um tamanho válido para "${p.nome}".`);
    preco = tamanho.preco;
  }
  if (!preco) throw new ErroCliente(`"${p.nome}" está com valor sob consulta: fale com a gente pelo WhatsApp.`);

  // Cor: precisa ser uma das cores do catalogo (se houver cores)
  let cor = String(item.cor || "").trim();
  if (p.cores.length && !p.cores.some((c) => normalizar(c) === normalizar(cor))) cor = p.cores[0];

  // Envio: do tamanho escolhido ou o padrao do produto
  const pacote = (tamanho && p.envioTamanhos[normalizar(tamanho.nome)]) || p.envioPadrao;
  if (!pacote) throw new ErroCliente(`"${p.nome}" ainda não tem dados de envio. Fale com a gente pelo WhatsApp.`);

  return {
    codigo: p.codigo,
    nome: p.nome,
    cor,
    tamanho: tamanho ? tamanho.nome : "",
    qtd,
    preco_unit: dinheiro(preco),
    pacote
  };
}
