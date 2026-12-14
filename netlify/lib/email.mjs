/* =====================================================================
   WT3D - FUNCOES DO SITE: E-MAIL DE CONFIRMACAO DO PEDIDO
   ---------------------------------------------------------------------
   Quando o pagamento de um pedido e APROVADO, o cliente recebe um
   e-mail com o numero do pedido e o link da pagina "Acompanhar pedido".
   O e-mail sai do Gmail da loja (wt3dbr@gmail.com) por uma "ponte":
   um Google Apps Script instalado nessa conta (apps_script/ponte_email.gs).
   Variaveis no Netlify:
     EMAIL_PONTE_URL   -> endereco do App da Web do script (termina em /exec)
     EMAIL_PONTE_CHAVE -> chave secreta criada pela funcao instalar() (secreta)
   Para nao mandar duas vezes, o site anota a data do envio na coluna
   email_enviado da aba pedidos_site (coluna do site, no final da aba).
   ===================================================================== */

import crypto from "node:crypto";
import { variavel } from "./util.mjs";
import { buscarPedido, atualizarPedido, garantirColuna } from "./planilha.mjs";

export const COLUNA_EMAIL = "email_enviado";

/* ---------- 1. Ponte com o Gmail (Apps Script) ---------- */
export function emailConfigurado() {
  return Boolean(variavel("EMAIL_PONTE_URL") && variavel("EMAIL_PONTE_CHAVE"));
}

async function chamarPonte(dados) {
  if (!emailConfigurado()) throw new Error("EMAIL_PONTE_URL / EMAIL_PONTE_CHAVE não configurados no Netlify");
  // O Google responde com um redirecionamento; o fetch segue sozinho.
  const resp = await fetch(variavel("EMAIL_PONTE_URL"), {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ chave: variavel("EMAIL_PONTE_CHAVE"), ...dados }),
    redirect: "follow"
  });
  const texto = await resp.text();
  let r;
  try { r = JSON.parse(texto); } catch { throw new Error(`ponte de e-mail respondeu ${resp.status} sem JSON (confira o URL e se o acesso é "Qualquer pessoa")`); }
  if (!r.ok) throw new Error("ponte de e-mail: " + (r.erro || "erro"));
  return r;
}

// Usado pelo diagnostico: confere a chave e a cota do dia (sem enviar nada)
export async function testarEmail() {
  return chamarPonte({ acao: "teste" });
}

/* ---------- 2. Texto do e-mail ---------- */
const real = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function lerItens(texto) {
  try { const l = JSON.parse(texto || "[]"); return Array.isArray(l) ? l : []; } catch { return []; }
}

function descricaoItem(it) {
  const extras = [it.cor, it.tamanho].filter(Boolean).join(" · ");
  return `${it.qtd}x ${it.nome}${extras ? ` (${extras})` : ""}`;
}

export function montarEmail(dados, site) {
  const primeiroNome = (dados.cliente_nome || "").trim().split(/\s+/)[0] || "cliente";
  const retirada = dados.entrega_tipo === "retirada";
  const itens = lerItens(dados.itens);
  const link = `${site}/acompanhar.html?pedido=${encodeURIComponent(dados.pedido_id)}`;
  const proximo = retirada
    ? "Agora é só combinar com a gente o dia e o local da retirada pelo WhatsApp."
    : "Agora a sua peça entra na produção. Quando ela for enviada, o código de rastreio aparece na página de acompanhamento.";
  const frete = retirada ? "Retirada com o vendedor" : `${dados.frete_servico} (${real(dados.frete_valor)})`;

  const assunto = `Pedido ${dados.pedido_id} confirmado | WT3D Impressão 3D`;

  const texto = [
    `Olá, ${primeiroNome}!`,
    "",
    "Recebemos o pagamento do seu pedido na WT3D. Obrigado pela compra!",
    "",
    `Número do pedido: ${dados.pedido_id}`,
    "",
    ...itens.map(descricaoItem),
    `Entrega: ${frete}`,
    `Total: ${real(dados.total)}`,
    "",
    proximo,
    "",
    "Acompanhe o seu pedido com o número acima e este e-mail em:",
    link,
    "",
    "WT3D Impressão 3D - Você imagina, a gente imprime."
  ].join("\n");

  const linhasItens = itens.map((it) =>
    `<tr><td style="padding:6px 0;color:#0B1B3A">${esc(descricaoItem(it))}</td>` +
    `<td style="padding:6px 0;text-align:right;color:#0B1B3A">${real((Number(it.preco_unit) || 0) * (Number(it.qtd) || 0))}</td></tr>`).join("");

  const html = `<!DOCTYPE html><html lang="pt-BR"><body style="margin:0;background:#F4F6FA;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6FA;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:16px;overflow:hidden">
  <tr><td style="background:#0B1B3A;padding:22px 28px;color:#FFFFFF;font-size:20px;font-weight:bold">WT3D Impressão 3D</td></tr>
  <tr><td style="padding:28px">
    <p style="margin:0 0 6px;font-size:13px;font-weight:bold;color:#17803D;text-transform:uppercase;letter-spacing:.05em">Pagamento aprovado</p>
    <h1 style="margin:0 0 14px;font-size:22px;color:#0B1B3A">Obrigado pela compra, ${esc(primeiroNome)}!</h1>
    <p style="margin:0 0 18px;color:#5B6B85;font-size:15px;line-height:1.5">Recebemos o pagamento do seu pedido. Guarde o número abaixo: com ele e este e-mail você acompanha o pedido no nosso site.</p>
    <p style="margin:0 0 22px;padding:14px;background:#F4F8FF;border-radius:10px;text-align:center;font-size:14px;color:#5B6B85">Número do pedido<br><strong style="font-size:22px;letter-spacing:.06em;color:#0B1B3A">${esc(dados.pedido_id)}</strong></p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #DCE5F3;border-bottom:1px solid #DCE5F3;margin-bottom:18px">
      ${linhasItens}
      <tr><td style="padding:6px 0;color:#5B6B85">Entrega: ${esc(frete)}</td><td></td></tr>
      <tr><td style="padding:8px 0;font-weight:bold;color:#0B1B3A">Total</td><td style="padding:8px 0;text-align:right;font-weight:bold;color:#0B1B3A">${real(dados.total)}</td></tr>
    </table>
    <p style="margin:0 0 22px;color:#5B6B85;font-size:15px;line-height:1.5">${esc(proximo)}</p>
    <p style="margin:0 0 8px;text-align:center"><a href="${esc(link)}" style="display:inline-block;background:#1E6BFF;color:#FFFFFF;text-decoration:none;font-weight:bold;padding:13px 26px;border-radius:999px">Acompanhar meu pedido</a></p>
  </td></tr>
  <tr><td style="padding:16px 28px;background:#F4F6FA;color:#8790A6;font-size:12px;text-align:center">WT3D Impressão 3D · Você imagina, a gente imprime.<br>Este e-mail foi enviado porque você fez uma compra em ${esc(site.replace(/^https?:\/\//, ""))}.</td></tr>
</table></td></tr></table></body></html>`;

  return { assunto, texto, html };
}

/* ---------- 3. Envio (uma vez por pedido) ---------- */
// Chamado sempre que um pagamento fica "aprovado" (aviso do Mercado Pago
// ou consulta da pagina). Devolve "enviado", "ja_enviado" ou o motivo.
export async function enviarConfirmacao(pedidoId, site) {
  if (!emailConfigurado()) return "sem_configuracao";
  await garantirColuna(COLUNA_EMAIL);

  const achado = await buscarPedido(pedidoId);
  if (!achado) return "sem_pedido";
  if (achado.dados.status_pagamento !== "aprovado") return "nao_aprovado";
  if (achado.dados[COLUNA_EMAIL]) return "ja_enviado";
  const destino = String(achado.dados.cliente_email || "").trim();
  if (!destino) return "sem_email";

  // "Reserva" o envio: grava uma marca unica e confere se ela ficou.
  // Se dois avisos chegarem juntos, so um deles envia.
  const marca = "enviando " + crypto.randomBytes(4).toString("hex");
  await atualizarPedido(pedidoId, { [COLUNA_EMAIL]: marca });
  const conferido = await buscarPedido(pedidoId);
  if (conferido?.dados[COLUNA_EMAIL] !== marca) return "ja_enviado";

  try {
    const { assunto, texto, html } = montarEmail(conferido.dados, site);
    await chamarPonte({ para: destino, assunto, texto, html });
  } catch (e) {
    await atualizarPedido(pedidoId, { [COLUNA_EMAIL]: "" });   // libera para tentar de novo
    throw e;
  }
  const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).slice(0, 17).replace(",", "");
  await atualizarPedido(pedidoId, { [COLUNA_EMAIL]: quando });
  return "enviado";
}
