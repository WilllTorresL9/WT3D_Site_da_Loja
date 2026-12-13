/* =====================================================================
   WT3D - FUNCOES DO SITE: PAGAMENTO PELO MERCADO PAGO (Checkout Pro)
   ---------------------------------------------------------------------
   Usa a API de Orders (a recomendada pelo Mercado Pago para integracoes
   novas). O cliente e levado para a pagina de pagamento do Mercado Pago
   (Pix, cartao, boleto, saldo) e depois volta para o site.
   Variaveis no Netlify:
     MP_ACCESS_TOKEN -> Access Token da aplicacao (secreto). Credenciais
                        de TESTE para testar; de PRODUCAO para vender.
   ===================================================================== */

import { variavel } from "./util.mjs";

const API = "https://api.mercadopago.com";

function cabecalhos(extra = {}) {
  const token = variavel("MP_ACCESS_TOKEN");
  if (!token) throw new Error("MP_ACCESS_TOKEN não configurado no Netlify");
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...extra };
}

const valorTexto = (v) => Number(v).toFixed(2);

// O Mercado Pago recusa campos de texto vazios (ex.: complemento ""):
// esta funcao tira do envio tudo que estiver vazio, em qualquer nivel.
function semVazios(valor) {
  if (Array.isArray(valor)) return valor.map(semVazios);
  if (valor && typeof valor === "object") {
    const limpo = {};
    for (const [chave, v] of Object.entries(valor)) {
      const x = semVazios(v);
      const vazio = x === undefined || x === null || x === ""
        || (typeof x === "object" && !Array.isArray(x) && Object.keys(x).length === 0);
      if (!vazio) limpo[chave] = x;
    }
    return limpo;
  }
  return typeof valor === "string" ? valor.trim() : valor;
}

/* Cria a cobranca e devolve {id, checkout_url}.
   pedido = {pedido_id, itens, frete_nome, frete_valor, total, cliente, endereco}
   urlRetorno = pagina "Pedido recebido" do site */
export async function criarCobranca(pedido, urlRetorno) {
  const itens = pedido.itens.map((it) => ({
    title: [it.nome, it.tamanho, it.cor].filter(Boolean).join(" - ").slice(0, 250),
    external_code: it.codigo,
    quantity: it.qtd,
    unit_price: valorTexto(it.preco_unit)
  }));
  if (pedido.frete_valor > 0) {
    itens.push({ title: `Frete - ${pedido.frete_nome}`.slice(0, 250), quantity: 1, unit_price: valorTexto(pedido.frete_valor) });
  }

  const [primeiroNome, ...resto] = pedido.cliente.nome.trim().split(/\s+/);
  const telefone = pedido.cliente.telefone;
  const corpo = {
    type: "online",
    processing_mode: "manual",
    capture_mode: "automatic_async",
    total_amount: valorTexto(pedido.total),
    external_reference: pedido.pedido_id,                     // liga o pagamento ao pedido da planilha
    description: `Pedido ${pedido.pedido_id} - WT3D Impressão 3D`,
    expiration_time: "P3D",                                   // boleto/Pix: 3 dias para pagar
    payer: {
      email: pedido.cliente.email,
      first_name: primeiroNome,
      last_name: resto.join(" ") || primeiroNome,
      identification: { type: "CPF", number: pedido.cliente.cpf },
      phone: { area_code: telefone.slice(0, 2), number: telefone.slice(2) },
      address: pedido.endereco.logradouro ? {
        zip_code: pedido.endereco.cep,
        street_name: pedido.endereco.logradouro,
        street_number: pedido.endereco.numero,
        neighborhood: pedido.endereco.bairro,
        complement: pedido.endereco.complemento,
        city: pedido.endereco.cidade,
        state: pedido.endereco.uf
      } : undefined
    },
    items: itens,
    config: {
      statement_descriptor: "WT3D",
      online: {
        success_url: urlRetorno,
        failure_url: urlRetorno,
        pending_url: urlRetorno,
        auto_return: "all"                                     // volta ao site sozinho
      }
    }
  };

  const resposta = await fetch(`${API}/v1/orders`, {
    method: "POST",
    headers: cabecalhos({ "X-Idempotency-Key": pedido.pedido_id }),   // evita cobranca duplicada
    body: JSON.stringify(semVazios(corpo))
  });
  const texto = await resposta.text();
  if (!resposta.ok) throw new Error(`Mercado Pago respondeu ${resposta.status}: ${texto.slice(0, 400)}`);
  const dados = JSON.parse(texto);
  if (!dados.checkout_url) throw new Error("Mercado Pago não devolveu o endereço de pagamento");
  return { id: dados.id, checkout_url: dados.checkout_url };
}

// Consulta uma cobranca (order) pelo id
export async function consultarCobranca(id) {
  const resposta = await fetch(`${API}/v1/orders/${encodeURIComponent(id)}`, { headers: cabecalhos() });
  if (!resposta.ok) throw new Error(`Mercado Pago respondeu ${resposta.status} ao consultar ${id}`);
  return resposta.json();
}

/* Traduz a situacao da cobranca para a planilha (contrato com o sistema):
   aprovado / pendente / recusado / estornado / aguardando */
export function situacaoPagamento(order) {
  const status = order.status;
  const detalhe = order.status_detail || "";
  if (status === "processed" && detalhe === "accredited") return "aprovado";
  if (status === "processed") return "aprovado";
  if (["refunded", "charged_back"].includes(status)) return "estornado";
  if (["failed", "canceled", "expired"].includes(status)) return "recusado";
  if (["action_required", "processing"].includes(status) || detalhe === "waiting_payment") return "pendente";
  return "aguardando";   // created: o cliente ainda nao pagou
}

// Forma de pagamento usada: pix / cartao / boleto / saldo
export function formaPagamento(order) {
  const pagamento = (order.transactions?.payments || []).slice(-1)[0];
  const tipo = pagamento?.payment_method?.type || "";
  const id = pagamento?.payment_method?.id || "";
  if (id === "pix" || tipo === "bank_transfer") return "pix";
  if (tipo === "credit_card" || tipo === "debit_card" || tipo === "prepaid_card") return "cartao";
  if (tipo === "ticket" || id === "bolbradesco" || id === "boleto") return "boleto";
  if (tipo === "account_money" || tipo === "digital_currency") return "saldo";
  return tipo || "";
}
