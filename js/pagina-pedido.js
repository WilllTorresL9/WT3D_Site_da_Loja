/* =====================================================================
   WT3D - PEDIDO RECEBIDO (v12)
   ---------------------------------------------------------------------
   Endereco: pedido-recebido.html?pedido=S261213-4F7K
   O Mercado Pago traz o cliente de volta para esta pagina depois do
   pagamento. A pagina consulta /api/situacao-pedido e mostra:
   aprovado / aguardando pagamento (Pix, boleto) / nao aprovado.
   Retirada com o vendedor: botao para combinar pelo WhatsApp.
   Enquanto o pagamento estiver pendente, consulta de novo a cada 8 s.
   v12: botao "Acompanhar este pedido" e aviso do e-mail de confirmacao.
   ===================================================================== */

const pedidoId = (new URLSearchParams(window.location.search).get("pedido") || "").trim().toUpperCase();
let tentativas = 0;

const TEXTOS = {
  aprovado: {
    selo: "Pagamento aprovado", classe: "ok", titulo: "Obrigado pela compra!",
    envio: "Recebemos o seu pagamento e enviamos a confirmação para o seu e-mail. Agora a sua peça entra na produção; o código de rastreio aparece em \"Acompanhar pedido\" assim que ela for enviada.",
    retirada: "Recebemos o seu pagamento e enviamos a confirmação para o seu e-mail. Agora é só combinar com a gente o dia e o local da retirada pelo WhatsApp."
  },
  pendente: {
    selo: "Aguardando pagamento", classe: "espera", titulo: "Pedido registrado",
    texto: "Assim que o pagamento for confirmado (Pix ou boleto), o pedido segue para a produção. Esta página atualiza sozinha."
  },
  aguardando: {
    selo: "Aguardando pagamento", classe: "espera", titulo: "Pedido registrado",
    texto: "Ainda não recebemos a confirmação do pagamento. Se você já pagou, aguarde alguns instantes: esta página atualiza sozinha."
  },
  recusado: {
    selo: "Pagamento não aprovado", classe: "erro", titulo: "O pagamento não foi concluído",
    texto: "Nenhum valor foi cobrado. Você pode tentar de novo com outra forma de pagamento ou falar com a gente pelo WhatsApp."
  },
  estornado: {
    selo: "Pagamento devolvido", classe: "erro", titulo: "Pagamento devolvido",
    texto: "O valor deste pedido foi devolvido. Em caso de dúvida, fale com a gente pelo WhatsApp."
  }
};

function mostrar(d) {
  const t = TEXTOS[d.status_pagamento] || TEXTOS.aguardando;
  const retirada = d.entrega_tipo === "retirada";
  $("carregando").hidden = true;
  $("conteudoSituacao").hidden = false;
  $("seloSituacao").textContent = t.selo;
  $("seloSituacao").className = "situacao__selo situacao__selo--" + t.classe;
  $("tituloSituacao").textContent = (d.cliente && d.status_pagamento === "aprovado") ? `${t.titulo}, ${d.cliente}!`.replace("!,", ",") : t.titulo;
  $("numeroPedido").textContent = d.pedido;
  $("botaoAcompanhar").href = "acompanhar.html?pedido=" + encodeURIComponent(d.pedido);
  $("textoSituacao").textContent = t.texto || (retirada ? t.retirada : t.envio);

  // WhatsApp: combinar a retirada (pago) ou falar sobre o pedido
  const mensagem = retirada && d.status_pagamento === "aprovado"
    ? `${WT3D.pagina.saudacao}\n\nFiz o pedido ${d.pedido} com retirada com o vendedor. Gostaria de combinar o dia e o local da retirada.`
    : `${WT3D.pagina.saudacao}\n\nTenho uma dúvida sobre o pedido ${d.pedido}.`;
  $("botaoWhatsPedido").href = linkWhatsApp(mensagem);
  $("textoWhatsPedido").textContent = retirada && d.status_pagamento === "aprovado" ? "Combinar a retirada pelo WhatsApp" : "Falar sobre o pedido";
  $("botaoWhatsPedido").hidden = false;
}

function erro(texto) {
  $("carregando").textContent = texto;
}

async function consultar() {
  try {
    const resposta = await fetch("/api/situacao-pedido?pedido=" + encodeURIComponent(pedidoId), { cache: "no-store" });
    const dados = await resposta.json();
    if (!resposta.ok) return erro(dados.erro || "Não foi possível consultar o pedido.");
    mostrar(dados);
    // Pagamento ainda nao confirmado: consulta de novo (ate ~2 minutos)
    if (["aguardando", "pendente"].includes(dados.status_pagamento) && tentativas++ < 15) setTimeout(consultar, 8000);
  } catch {
    erro("Não foi possível consultar o pedido agora. Atualize a página em instantes.");
  }
}

carregarDados().then(() => {
  if (!/^S\d{6}-[A-Z0-9]{4}$/.test(pedidoId)) return erro("Número de pedido inválido.");
  consultar();
});
