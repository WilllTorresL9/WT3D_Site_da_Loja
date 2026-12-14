/* =====================================================================
   WT3D - FUNCAO "AVISO DO MERCADO PAGO"   (endereco: /api/aviso-mercadopago)
   ---------------------------------------------------------------------
   O Mercado Pago chama este endereco (Webhook, configurado no painel
   "Suas integracoes" > Webhooks > evento "Order") sempre que um
   pagamento muda: aprovado, pendente, recusado, estornado...
   A funcao NAO confia no aviso: ela consulta a cobranca direto no
   Mercado Pago e so entao atualiza a aba pedidos_site.
   Opcional (mais seguranca): MP_WEBHOOK_SECRET = "assinatura secreta"
   mostrada no painel de Webhooks; com ela, avisos falsos sao recusados.
   Pagamento aprovado: envia o e-mail de confirmacao ao cliente (v12).
   ===================================================================== */

import crypto from "node:crypto";
import { json, lerCorpo, variavel, agoraBrasilia } from "../lib/util.mjs";
import { consultarCobranca, situacaoPagamento, formaPagamento } from "../lib/mercadopago.mjs";
import { atualizarPedido } from "../lib/planilha.mjs";
import { confirmarPorEmail, enderecoDoSite } from "../lib/pedidos.mjs";

// Confere a assinatura x-signature do Mercado Pago (se a chave estiver configurada)
function assinaturaValida(req, idDado) {
  const segredo = variavel("MP_WEBHOOK_SECRET");
  if (!segredo) return true;
  const assinatura = req.headers.get("x-signature") || "";
  const requisicao = req.headers.get("x-request-id") || "";
  const partes = Object.fromEntries(assinatura.split(",").map((p) => p.trim().split("=")));
  if (!partes.ts || !partes.v1) return false;
  const manifesto = `id:${String(idDado).toLowerCase()};request-id:${requisicao};ts:${partes.ts};`;
  const esperado = crypto.createHmac("sha256", segredo).update(manifesto).digest("hex");
  return esperado.length === partes.v1.length && crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(partes.v1));
}

export default async (req) => {
  if (req.method !== "POST") return json({ ok: true });   // o painel as vezes testa com GET
  const url = new URL(req.url);
  const corpo = await lerCorpo(req);
  const id = corpo?.data?.id || url.searchParams.get("data.id") || url.searchParams.get("id");
  if (!id) return json({ ok: true, ignorado: "sem id" });
  if (!assinaturaValida(req, id)) return json({ erro: "assinatura inválida" }, 401);

  try {
    const order = await consultarCobranca(id);
    const pedidoId = order.external_reference;
    if (!pedidoId) return json({ ok: true, ignorado: "sem pedido" });
    const situacao = situacaoPagamento(order);
    const atualizado = await atualizarPedido(pedidoId, {
      status_pagamento: situacao,
      forma_pagamento: formaPagamento(order),
      mp_pagamento_id: order.id,
      atualizado_em: agoraBrasilia()
    });
    const email = atualizado && situacao === "aprovado" ? await confirmarPorEmail(pedidoId, enderecoDoSite(req)) : "";
    return json({ ok: true, pedido: pedidoId, atualizado, email });
  } catch (e) {
    console.error("aviso-mercadopago:", e);
    // Erro 500 faz o Mercado Pago tentar de novo mais tarde
    return json({ erro: "falha ao processar" }, 500);
  }
};

export const config = { path: "/api/aviso-mercadopago" };
