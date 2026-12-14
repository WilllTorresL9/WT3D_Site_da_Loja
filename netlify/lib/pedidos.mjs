/* =====================================================================
   WT3D - FUNCOES DO SITE: SITUACAO DE UM PEDIDO
   ---------------------------------------------------------------------
   Usado pelas paginas "Pedido recebido" e "Acompanhar pedido":
   - se o pagamento ainda estiver aguardando/pendente, pergunta ao
     Mercado Pago e atualiza a planilha (caso o aviso automatico atrase);
   - se estiver aprovado, garante o e-mail de confirmacao (uma vez so).
   ===================================================================== */

import { agoraBrasilia, variavel } from "./util.mjs";
import { atualizarPedido } from "./planilha.mjs";
import { consultarCobranca, situacaoPagamento, formaPagamento } from "./mercadopago.mjs";
import { enviarConfirmacao } from "./email.mjs";

export function enderecoDoSite(req) {
  return variavel("SITE_URL", new URL(req.url).origin).replace(/\/$/, "");
}

// Envia o e-mail sem nunca derrubar a resposta (erro so vai para o registro)
export async function confirmarPorEmail(pedidoId, site) {
  try {
    return await enviarConfirmacao(pedidoId, site);
  } catch (e) {
    console.error("e-mail de confirmação:", e);
    return "erro";
  }
}

// achado = resultado de buscarPedido(). Devolve os dados ja atualizados.
export async function atualizarSituacao(achado, site) {
  const dados = { ...achado.dados };
  if (["aguardando", "pendente"].includes(dados.status_pagamento) && dados.mp_pagamento_id) {
    try {
      const order = await consultarCobranca(dados.mp_pagamento_id);
      const nova = situacaoPagamento(order);
      const forma = formaPagamento(order) || dados.forma_pagamento;
      if (nova !== dados.status_pagamento || forma !== dados.forma_pagamento) {
        await atualizarPedido(dados.pedido_id, { status_pagamento: nova, forma_pagamento: forma, atualizado_em: agoraBrasilia() });
        dados.status_pagamento = nova;
        dados.forma_pagamento = forma;
      }
    } catch (e) { console.error("consulta ao Mercado Pago:", e); }
  }
  if (dados.status_pagamento === "aprovado" && !dados.email_enviado) {
    await confirmarPorEmail(dados.pedido_id, site);
  }
  return dados;
}
