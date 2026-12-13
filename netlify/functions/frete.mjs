/* =====================================================================
   WT3D - FUNCAO "FRETE"   (endereco: /api/frete)
   ---------------------------------------------------------------------
   Chamada pela pagina Finalizar compra quando o cliente digita o CEP.
   Recebe: {cep, itens: [{codigo, tamanho, cor, qtd}]}
   Devolve: {endereco, opcoes: [{id, nome, valor, prazo_dias}], retirada}
     - opcoes do Melhor Envio (Correios, transportadoras);
     - "Retirada com o vendedor" (valor 0) so quando o CEP e de Maua-SP.
   ===================================================================== */

import { json, lerCorpo, buscarCep, podeRetirar, ErroCliente, NOME_RETIRADA } from "../lib/util.mjs";
import { carregarCatalogo, conferirItem } from "../lib/catalogo.mjs";
import { cotarFrete, nomeFrete } from "../lib/melhorenvio.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Use POST" }, 405);
  try {
    const { cep, itens = [] } = await lerCorpo(req);
    if (!Array.isArray(itens) || !itens.length) throw new ErroCliente("Nenhum produto no pedido.");

    // 1) Endereco do CEP e confere os produtos no catalogo oficial
    const [endereco, catalogo] = await Promise.all([buscarCep(cep), carregarCatalogo()]);
    const conferidos = itens.map((it) => conferirItem(catalogo, it));

    // 2) Cotacao no Melhor Envio
    const cotacao = await cotarFrete(endereco.cep, conferidos);
    const opcoes = cotacao.map((op) => ({ id: op.id, nome: nomeFrete(op), valor: op.valor, prazo_dias: op.prazo_dias }));

    // 3) Retirada com o vendedor (so Maua-SP)
    const retirada = podeRetirar(endereco);
    if (retirada) opcoes.unshift({ id: "retirada", nome: NOME_RETIRADA, valor: 0, prazo_dias: null });

    if (!opcoes.length) throw new ErroCliente("Não encontramos opções de entrega para este CEP. Fale com a gente pelo WhatsApp.");
    return json({ endereco, opcoes, retirada });
  } catch (e) {
    if (e instanceof ErroCliente) return json({ erro: e.message }, 400);
    console.error("frete:", e);
    return json({ erro: "Não foi possível calcular o frete agora. Tente de novo em instantes." }, 500);
  }
};

export const config = { path: "/api/frete" };
