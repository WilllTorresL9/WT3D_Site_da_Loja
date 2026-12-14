/* =====================================================================
   WT3D - FUNCAO "ACOMPANHAR PEDIDO"   (endereco: /api/acompanhar-pedido)
   ---------------------------------------------------------------------
   Usada pela pagina acompanhar.html. O cliente informa o NUMERO DO
   PEDIDO e o E-MAIL usado na compra (os dois precisam bater, assim
   ninguem ve o pedido de outra pessoa so chutando numeros).
   Devolve a situacao do pagamento, a etapa do pedido (atualizada pelo
   Sistema da Loja: novo, em_producao, pronto, enviado, retirado,
   cancelado), o codigo de rastreio, os itens e os totais.
   Nunca devolve CPF, telefone, e-mail ou endereco.
   ===================================================================== */

import { json, lerCorpo, emailValido } from "../lib/util.mjs";
import { buscarPedido } from "../lib/planilha.mjs";
import { atualizarSituacao, enderecoDoSite } from "../lib/pedidos.mjs";

const NAO_ACHOU = "Não encontramos um pedido com esse número e e-mail. Confira os dois (o e-mail é o mesmo informado na compra).";

function lerItens(texto) {
  try {
    const lista = JSON.parse(texto || "[]");
    return (Array.isArray(lista) ? lista : []).map((it) => ({
      nome: String(it.nome || ""),
      cor: String(it.cor || ""),
      tamanho: String(it.tamanho || ""),
      qtd: Number(it.qtd) || 0,
      preco_unit: Number(it.preco_unit) || 0
    }));
  } catch { return []; }
}

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Use o formulário da página Acompanhar pedido." }, 405);
  const corpo = await lerCorpo(req);
  const pedidoId = String(corpo.pedido || "").trim().toUpperCase().replace(/\s/g, "");
  const email = String(corpo.email || "").trim().toLowerCase();

  if (!/^S\d{6}-[A-Z0-9]{4}$/.test(pedidoId)) {
    return json({ erro: "Número de pedido inválido. Ele tem este formato: S261214-4F7K." }, 400);
  }
  if (!emailValido(email)) return json({ erro: "Digite o e-mail usado na compra." }, 400);

  try {
    const achado = await buscarPedido(pedidoId);
    if (!achado || String(achado.dados.cliente_email || "").trim().toLowerCase() !== email) {
      return json({ erro: NAO_ACHOU }, 404);
    }
    const d = await atualizarSituacao(achado, enderecoDoSite(req));

    return json({
      pedido: pedidoId,
      data: d.data_hora,
      cliente: (d.cliente_nome || "").trim().split(/\s+/)[0],
      status_pagamento: d.status_pagamento || "aguardando",
      forma_pagamento: d.forma_pagamento,
      status_pedido: (d.status_pedido || "novo").toLowerCase(),
      entrega_tipo: d.entrega_tipo,
      frete_servico: d.frete_servico,
      frete_valor: Number(d.frete_valor) || 0,
      frete_prazo_dias: Number(d.frete_prazo_dias) || null,
      codigo_rastreio: String(d.codigo_rastreio || "").trim(),
      itens: lerItens(d.itens),
      subtotal: Number(d.subtotal) || 0,
      total: Number(d.total) || 0,
      atualizado_em: d.atualizado_em
    });
  } catch (e) {
    console.error("acompanhar-pedido:", e);
    return json({ erro: "Não foi possível consultar o pedido agora. Tente de novo em instantes." }, 500);
  }
};

export const config = { path: "/api/acompanhar-pedido" };
