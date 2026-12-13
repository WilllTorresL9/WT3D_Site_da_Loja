/* =====================================================================
   WT3D - FUNCOES DO SITE: FRETE PELO MELHOR ENVIO
   ---------------------------------------------------------------------
   Calcula o frete (Correios PAC, SEDEX, transportadoras) a partir do
   CEP de origem da WT3D (09321-460, Maua-SP) ate o CEP do cliente.
   Variaveis no Netlify:
     ME_TOKEN    -> token gerado no painel do Melhor Envio (secreto)
     ME_AMBIENTE -> "teste" (sandbox) ou "producao"
     CEP_ORIGEM  -> opcional; padrao 09321460
   So aparecem os servicos habilitados no painel do Melhor Envio.
   ===================================================================== */

import { variavel, soNumeros, dinheiro } from "./util.mjs";

const ENDERECOS = {
  teste: "https://sandbox.melhorenvio.com.br",
  producao: "https://melhorenvio.com.br"
};

/* itens = [{codigo, qtd, preco_unit, pacote: {peso_g, comprimento, largura, altura}}]
   Devolve [{id, servico, empresa, valor, prazo_dias}] do mais barato ao mais caro. */
export async function cotarFrete(cepDestino, itens) {
  const token = variavel("ME_TOKEN");
  if (!token) throw new Error("ME_TOKEN não configurado no Netlify");
  const base = ENDERECOS[variavel("ME_AMBIENTE", "teste")] || ENDERECOS.teste;

  const corpo = {
    from: { postal_code: soNumeros(variavel("CEP_ORIGEM", "09321460")) },
    to: { postal_code: soNumeros(cepDestino) },
    products: itens.map((it, i) => ({
      id: `${it.codigo}-${i + 1}`,
      width: it.pacote.largura,          // cm
      height: it.pacote.altura,          // cm
      length: it.pacote.comprimento,     // cm
      weight: it.pacote.peso_g / 1000,   // o Melhor Envio usa kg
      insurance_value: it.preco_unit,    // valor declarado (seguro)
      quantity: it.qtd
    })),
    options: { receipt: false, own_hand: false }
  };

  const resposta = await fetch(`${base}/api/v2/me/shipment/calculate`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "WT3D Loja (wt3dbr@gmail.com)"   // o Melhor Envio exige nome e e-mail
    },
    body: JSON.stringify(corpo)
  });
  const texto = await resposta.text();
  if (!resposta.ok) throw new Error(`Melhor Envio respondeu ${resposta.status}: ${texto.slice(0, 300)}`);

  const lista = JSON.parse(texto);
  return (Array.isArray(lista) ? lista : [])
    .filter((s) => !s.error && (s.custom_price || s.price))
    .map((s) => ({
      id: String(s.id),
      servico: s.name,
      empresa: s.company?.name || "",
      valor: dinheiro(s.custom_price || s.price),
      prazo_dias: Number(s.custom_delivery_time || s.delivery_time) || null
    }))
    .sort((a, b) => a.valor - b.valor);
}

// Nome mostrado e gravado no pedido: "Correios PAC"
export const nomeFrete = (op) => [op.empresa, op.servico].filter(Boolean).join(" ");
