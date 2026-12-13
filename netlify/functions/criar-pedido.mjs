/* =====================================================================
   WT3D - FUNCAO "CRIAR PEDIDO"   (endereco: /api/criar-pedido)
   ---------------------------------------------------------------------
   Chamada pelo botao "Ir para o pagamento" da pagina Finalizar compra.
   1. Confere os dados do cliente (nome, CPF, celular, e-mail).
   2. Recalcula TUDO pelo catalogo oficial: precos e frete (a pagina
      nao consegue mudar valores).
   3. Cria a cobranca no Mercado Pago (Pix, cartao, boleto).
   4. Grava o pedido na aba privada pedidos_site, como "aguardando".
   5. Devolve o endereco de pagamento do Mercado Pago.
   Recebe: {cliente, endereco, entrega: {opcao}, itens, observacao, aceite}
   ===================================================================== */

import {
  json, lerCorpo, buscarCep, podeRetirar, ErroCliente, soNumeros, cpfValido, emailValido,
  dinheiro, agoraBrasilia, novoPedidoId, NOME_RETIRADA, variavel
} from "../lib/util.mjs";
import { carregarCatalogo, conferirItem } from "../lib/catalogo.mjs";
import { cotarFrete, nomeFrete } from "../lib/melhorenvio.mjs";
import { criarCobranca } from "../lib/mercadopago.mjs";
import { gravarPedido } from "../lib/planilha.mjs";

const limpar = (texto, max = 120) => String(texto ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Use POST" }, 405);
  try {
    const corpo = await lerCorpo(req);

    /* ---------- 1. Dados do cliente ---------- */
    const cliente = {
      nome: limpar(corpo.cliente?.nome, 80),
      cpf: soNumeros(corpo.cliente?.cpf),
      telefone: soNumeros(corpo.cliente?.telefone),
      email: limpar(corpo.cliente?.email, 120).toLowerCase()
    };
    if (cliente.nome.split(" ").length < 2) throw new ErroCliente("Digite o nome completo.");
    if (!cpfValido(cliente.cpf)) throw new ErroCliente("CPF inválido. Confira os números.");
    if (cliente.telefone.length < 10 || cliente.telefone.length > 11) throw new ErroCliente("Celular inválido. Use DDD + número.");
    if (!emailValido(cliente.email)) throw new ErroCliente("E-mail inválido.");
    if (!corpo.aceite) throw new ErroCliente("Para continuar, aceite a Política de privacidade e a Política de trocas.");

    /* ---------- 2. Produtos (precos oficiais do catalogo) ---------- */
    const catalogo = await carregarCatalogo();
    const itens = (corpo.itens || []).map((it) => conferirItem(catalogo, it));
    if (!itens.length) throw new ErroCliente("Nenhum produto no pedido.");
    const subtotal = dinheiro(itens.reduce((s, it) => s + it.preco_unit * it.qtd, 0));

    /* ---------- 3. Entrega (frete recalculado aqui) ---------- */
    const enderecoCep = await buscarCep(corpo.endereco?.cep);
    const opcao = String(corpo.entrega?.opcao || "");
    let entrega;
    if (opcao === "retirada") {
      if (!podeRetirar(enderecoCep)) throw new ErroCliente("A retirada com o vendedor é só para CEPs de Mauá-SP.");
      entrega = { tipo: "retirada", nome: NOME_RETIRADA, valor: 0, prazo_dias: "" };
    } else {
      const cotacao = await cotarFrete(enderecoCep.cep, itens);
      const escolhida = cotacao.find((op) => op.id === opcao);
      if (!escolhida) throw new ErroCliente("A opção de frete mudou. Calcule o frete de novo.");
      entrega = { tipo: "envio", nome: nomeFrete(escolhida), valor: escolhida.valor, prazo_dias: escolhida.prazo_dias ?? "" };
    }

    // Endereco completo so e obrigatorio no envio
    const endereco = {
      cep: enderecoCep.cep,
      logradouro: limpar(corpo.endereco?.logradouro || enderecoCep.logradouro),
      numero: limpar(corpo.endereco?.numero, 20),
      complemento: limpar(corpo.endereco?.complemento, 60),
      bairro: limpar(corpo.endereco?.bairro || enderecoCep.bairro, 60),
      cidade: enderecoCep.cidade,       // cidade e UF sempre as do CEP
      uf: enderecoCep.uf
    };
    if (entrega.tipo === "envio" && (!endereco.logradouro || !endereco.numero || !endereco.bairro)) {
      throw new ErroCliente("Preencha rua, número e bairro para a entrega.");
    }
    if (entrega.tipo === "retirada") { endereco.logradouro = ""; endereco.numero = ""; endereco.complemento = ""; }

    const total = dinheiro(subtotal + entrega.valor);

    /* ---------- 4. Cobranca no Mercado Pago ---------- */
    const pedidoId = novoPedidoId();
    const site = variavel("SITE_URL", new URL(req.url).origin).replace(/\/$/, "");
    const urlRetorno = `${site}/pedido-recebido.html?pedido=${encodeURIComponent(pedidoId)}`;
    const cobranca = await criarCobranca(
      { pedido_id: pedidoId, itens, frete_nome: entrega.nome, frete_valor: entrega.valor, total, cliente, endereco },
      urlRetorno
    );

    /* ---------- 5. Grava na aba privada pedidos_site ---------- */
    const agora = agoraBrasilia();
    await gravarPedido({
      pedido_id: pedidoId,
      data_hora: agora,
      status_pagamento: "aguardando",
      mp_pagamento_id: cobranca.id,
      forma_pagamento: "",
      cliente_nome: cliente.nome,
      cliente_cpf: cliente.cpf,
      cliente_telefone: cliente.telefone,
      cliente_email: cliente.email,
      ...endereco,
      entrega_tipo: entrega.tipo,
      frete_servico: entrega.nome,
      frete_valor: entrega.valor,
      frete_prazo_dias: entrega.prazo_dias,
      itens: JSON.stringify(itens.map(({ pacote, ...resto }) => resto)),   // sem os dados da embalagem
      subtotal,
      total,
      observacao: limpar(corpo.observacao, 300),
      status_pedido: "novo",
      ordens: "",
      codigo_rastreio: "",
      atualizado_em: agora
    });

    return json({ pedido: pedidoId, checkout_url: cobranca.checkout_url });
  } catch (e) {
    if (e instanceof ErroCliente) return json({ erro: e.message }, 400);
    console.error("criar-pedido:", e);
    return json({ erro: "Não foi possível iniciar o pagamento agora. Tente de novo em instantes ou fale com a gente pelo WhatsApp." }, 500);
  }
};

export const config = { path: "/api/criar-pedido" };
