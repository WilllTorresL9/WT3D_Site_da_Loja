/* =====================================================================
   WT3D - FUNCOES DO SITE: ABA PRIVADA pedidos_site
   ---------------------------------------------------------------------
   Grava e atualiza os pedidos na planilha do Sistema da Loja, usando a
   mesma conta de servico do sistema (wt3d-sistema@...), que ja e
   editora da planilha. A aba pedidos_site NUNCA e publicada na web.
   Variaveis no Netlify (copiadas do arquivo .json da conta de servico):
     GOOGLE_CLIENT_EMAIL -> campo "client_email"
     GOOGLE_PRIVATE_KEY  -> campo "private_key" (o texto inteiro, com
                            -----BEGIN PRIVATE KEY----- e o final)
     PLANILHA_ID         -> ID da planilha WT3D_Sistema_da_Loja
   ===================================================================== */

import crypto from "node:crypto";
import { variavel } from "./util.mjs";

export const ABA = "pedidos_site";

// Ordem das colunas: contrato com o Sistema da Loja (nao mudar sem combinar)
export const COLUNAS = [
  "pedido_id", "data_hora", "status_pagamento", "mp_pagamento_id", "forma_pagamento",
  "cliente_nome", "cliente_cpf", "cliente_telefone", "cliente_email",
  "cep", "logradouro", "numero", "complemento", "bairro", "cidade", "uf",
  "entrega_tipo", "frete_servico", "frete_valor", "frete_prazo_dias",
  "itens", "subtotal", "total", "observacao",
  "status_pedido", "ordens", "codigo_rastreio", "atualizado_em"
];

/* ---------- 1. Acesso: token do Google a partir da conta de servico ---------- */
let tokenGuardado = null;   // reaproveita o token enquanto a funcao estiver "quente"

const base64url = (dados) => Buffer.from(dados).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

async function tokenGoogle() {
  if (tokenGuardado && tokenGuardado.expira > Date.now() + 60000) return tokenGuardado.valor;
  const email = variavel("GOOGLE_CLIENT_EMAIL");
  // No painel do Netlify as quebras de linha da chave podem virar "\n": aqui elas voltam ao normal
  const chave = variavel("GOOGLE_PRIVATE_KEY").replace(/\\n/g, "\n");
  if (!email || !chave) throw new Error("GOOGLE_CLIENT_EMAIL / GOOGLE_PRIVATE_KEY não configurados no Netlify");

  const agora = Math.floor(Date.now() / 1000);
  const cabecalho = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const conteudo = base64url(JSON.stringify({
    iss: email,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token",
    iat: agora,
    exp: agora + 3600
  }));
  const assinatura = crypto.createSign("RSA-SHA256").update(`${cabecalho}.${conteudo}`).sign(chave);
  const jwt = `${cabecalho}.${conteudo}.${base64url(assinatura)}`;

  const resposta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt })
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error("Google recusou o acesso: " + (dados.error_description || dados.error));
  tokenGuardado = { valor: dados.access_token, expira: Date.now() + dados.expires_in * 1000 };
  return tokenGuardado.valor;
}

// Chamada a API do Google Sheets
async function sheets(caminho, opcoes = {}) {
  const id = variavel("PLANILHA_ID");
  if (!id) throw new Error("PLANILHA_ID não configurado no Netlify");
  const resposta = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}${caminho}`, {
    ...opcoes,
    headers: { Authorization: `Bearer ${await tokenGoogle()}`, "Content-Type": "application/json" }
  });
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(`Google Sheets respondeu ${resposta.status}: ${dados.error?.message || ""}`);
  return dados;
}

/* ---------- 2. Garante que a aba exista (com os cabecalhos) ---------- */
async function garantirAba() {
  const info = await sheets("?fields=sheets.properties.title");
  const existe = (info.sheets || []).some((s) => s.properties.title === ABA);
  if (existe) return;
  await sheets(":batchUpdate", {
    method: "POST",
    body: JSON.stringify({ requests: [{ addSheet: { properties: { title: ABA } } }] })
  });
  await sheets(`/values/${ABA}!A1?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values: [COLUNAS] })
  });
}

// Le a aba inteira: {cabecalho: [...], linhas: [[...], ...]}
async function lerAba() {
  const dados = await sheets(`/values/${ABA}!A1:AZ`);
  const [cabecalho = [], ...linhas] = dados.values || [];
  return { cabecalho, linhas };
}

// Numero da coluna -> letra (0 -> A, 26 -> AA)
function letra(indice) {
  let s = "", n = indice + 1;
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/* ---------- 3. Operacoes usadas pelas funcoes ---------- */

// Colunas do proprio site, acrescentadas no FINAL da aba (o sistema nao
// mexe nelas e nao depende da posicao delas). Ex.: email_enviado.
export async function garantirColuna(nome) {
  await garantirAba();
  const { cabecalho } = await lerAba();
  if (cabecalho.includes(nome)) return;
  await sheets(`/values/${ABA}!${letra(cabecalho.length)}1?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values: [[nome]] })
  });
}

// Acrescenta um pedido novo (objeto com as COLUNAS)
export async function gravarPedido(pedido) {
  await garantirAba();
  const { cabecalho } = await lerAba();
  const ordem = cabecalho.length ? cabecalho : COLUNAS;   // respeita a ordem que estiver na planilha
  const linha = ordem.map((c) => (pedido[c] === undefined || pedido[c] === null ? "" : String(pedido[c])));
  await sheets(`/values/${ABA}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values: [linha] })
  });
}

// Busca um pedido pelo numero: devolve {linha (numero na planilha), dados} ou null
export async function buscarPedido(pedidoId) {
  const { cabecalho, linhas } = await lerAba();
  const col = cabecalho.indexOf("pedido_id");
  const i = linhas.findIndex((l) => l[col] === pedidoId);
  if (i === -1) return null;
  const dados = Object.fromEntries(cabecalho.map((c, n) => [c, linhas[i][n] ?? ""]));
  return { linha: i + 2, dados, cabecalho };
}

// Atualiza algumas colunas de um pedido (ex.: {status_pagamento: "aprovado"})
export async function atualizarPedido(pedidoId, campos) {
  const achado = await buscarPedido(pedidoId);
  if (!achado) return false;
  const dados = Object.entries(campos)
    .filter(([c]) => achado.cabecalho.includes(c))
    .map(([c, v]) => ({ range: `${ABA}!${letra(achado.cabecalho.indexOf(c))}${achado.linha}`, values: [[String(v ?? "")]] }));
  if (!dados.length) return true;
  await sheets("/values:batchUpdate", {
    method: "POST",
    body: JSON.stringify({ valueInputOption: "RAW", data: dados })
  });
  return true;
}
