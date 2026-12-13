/* =====================================================================
   WT3D - FUNCAO "SITUACAO DO PEDIDO"   (endereco: /api/situacao-pedido?pedido=...)
   ---------------------------------------------------------------------
   Usada pela pagina "Pedido recebido". Devolve so o necessario para a
   tela (sem CPF, e-mail ou endereco). Se o pedido ainda estiver
   "aguardando"/"pendente", consulta o Mercado Pago e atualiza a planilha
   (garante a atualizacao mesmo se o aviso automatico atrasar).
   ===================================================================== */

import { json, agoraBrasilia } from "../lib/util.mjs";
import { buscarPedido, atualizarPedido } from "../lib/planilha.mjs";
import { consultarCobranca, situacaoPagamento, formaPagamento } from "../lib/mercadopago.mjs";

export default async (req) => {
  const pedidoId = (new URL(req.url).searchParams.get("pedido") || "").trim().toUpperCase();
  if (!/^S\d{6}-[A-Z0-9]{4}$/.test(pedidoId)) return json({ erro: "Pedido inválido." }, 400);
  try {
    const achado = await buscarPedido(pedidoId);
    if (!achado) return json({ erro: "Pedido não encontrado." }, 404);
    let { status_pagamento, forma_pagamento } = achado.dados;

    if (["aguardando", "pendente"].includes(status_pagamento) && achado.dados.mp_pagamento_id) {
      try {
        const order = await consultarCobranca(achado.dados.mp_pagamento_id);
        const nova = situacaoPagamento(order);
        const forma = formaPagamento(order) || forma_pagamento;
        if (nova !== status_pagamento || forma !== forma_pagamento) {
          await atualizarPedido(pedidoId, { status_pagamento: nova, forma_pagamento: forma, atualizado_em: agoraBrasilia() });
          status_pagamento = nova; forma_pagamento = forma;
        }
      } catch (e) { console.error("situacao-pedido (consulta MP):", e); }
    }

    const primeiroNome = (achado.dados.cliente_nome || "").split(" ")[0];
    return json({
      pedido: pedidoId,
      status_pagamento,
      forma_pagamento,
      entrega_tipo: achado.dados.entrega_tipo,
      frete_servico: achado.dados.frete_servico,
      total: Number(achado.dados.total) || 0,
      cliente: primeiroNome
    });
  } catch (e) {
    console.error("situacao-pedido:", e);
    return json({ erro: "Não foi possível consultar o pedido agora." }, 500);
  }
};

export const config = { path: "/api/situacao-pedido" };
