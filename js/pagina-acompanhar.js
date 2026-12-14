/* =====================================================================
   WT3D - ACOMPANHAR PEDIDO (v12)
   ---------------------------------------------------------------------
   Endereco: acompanhar.html  (ou acompanhar.html?pedido=S261214-4F7K,
   que ja chega com o numero preenchido; o link vem no e-mail e na
   pagina "Pedido recebido").
   O cliente digita o numero do pedido + o e-mail da compra. A pagina
   consulta /api/acompanhar-pedido e mostra:
     - a linha do tempo: Pagamento > Em producao > Pronto > Enviado/Retirado
       (as etapas sao atualizadas pelo fundador no Sistema da Loja);
     - o codigo de rastreio, quando houver;
     - os itens, o frete e o total.
   ===================================================================== */

let consulta = null;      // ultimo pedido + e-mail consultados
let repeticoes = 0;       // novas consultas enquanto o pagamento esta pendente

// Etapas da linha do tempo (a 3a e a 4a mudam na retirada)
function nomesEtapas(retirada) {
  return ["Pagamento aprovado", "Em produção", retirada ? "Pronto para retirada" : "Pronto para envio", retirada ? "Retirado" : "Enviado"];
}

// Em que etapa o pedido esta: quantas ja foram feitas e qual e a atual
function etapaAtual(d) {
  if (d.status_pagamento !== "aprovado") return { feitas: 0, atual: 0 };
  switch (d.status_pedido) {
    case "em_producao": return { feitas: 1, atual: 1 };
    case "pronto": return { feitas: 2, atual: 2 };
    case "enviado":
    case "retirado": return { feitas: 4, atual: -1 };
    default: return { feitas: 1, atual: 1 };   // "novo": pago, entrando na producao
  }
}

// Selo, titulo e texto explicando o momento do pedido
function textos(d) {
  const retirada = d.entrega_tipo === "retirada";
  const pag = d.status_pagamento;
  if (d.status_pedido === "cancelado") {
    return { selo: "Pedido cancelado", classe: "erro", titulo: "Pedido cancelado",
      texto: "Este pedido foi cancelado. Se houve pagamento, o valor é devolvido pelo Mercado Pago. Em caso de dúvida, fale com a gente pelo WhatsApp." };
  }
  if (pag === "recusado") {
    return { selo: "Pagamento não aprovado", classe: "erro", titulo: "O pagamento não foi concluído",
      texto: "Nenhum valor foi cobrado. Você pode fazer o pedido de novo com outra forma de pagamento ou falar com a gente pelo WhatsApp." };
  }
  if (pag === "estornado") {
    return { selo: "Pagamento devolvido", classe: "erro", titulo: "Pagamento devolvido",
      texto: "O valor deste pedido foi devolvido. Em caso de dúvida, fale com a gente pelo WhatsApp." };
  }
  if (pag !== "aprovado") {
    return { selo: "Aguardando pagamento", classe: "espera", titulo: "Aguardando o pagamento",
      texto: "Assim que o pagamento for confirmado (Pix ou boleto), o pedido segue para a produção. Esta página atualiza sozinha por alguns minutos." };
  }
  switch (d.status_pedido) {
    case "em_producao":
      return { selo: "Em produção", classe: "ok", titulo: "Sua peça está sendo impressa",
        texto: retirada ? "Quando ficar pronta, avisamos para combinar a retirada." : "Quando ficar pronta, ela é embalada e enviada. O código de rastreio aparece aqui." };
    case "pronto":
      return { selo: "Pronto", classe: "ok", titulo: retirada ? "Pronto para retirada" : "Pronto para envio",
        texto: retirada ? "Sua peça está pronta! Combine com a gente o dia e o local da retirada pelo WhatsApp." : "Sua peça está pronta e será postada em breve. O código de rastreio aparece aqui assim que for enviada." };
    case "enviado":
      return { selo: "Enviado", classe: "ok", titulo: "Pedido enviado",
        texto: d.codigo_rastreio ? "Sua peça já está a caminho. Use o código de rastreio abaixo para acompanhar a entrega." : "Sua peça já está a caminho. O código de rastreio aparece aqui em breve." };
    case "retirado":
      return { selo: "Concluído", classe: "ok", titulo: "Pedido retirado",
        texto: "Obrigado pela compra! Gostou da peça? Marque a gente no Instagram." };
    default:
      return { selo: "Pagamento aprovado", classe: "ok", titulo: "Pagamento aprovado",
        texto: retirada ? "Recebemos o seu pagamento. Sua peça entra na produção e avisamos quando estiver pronta para retirar." : "Recebemos o seu pagamento. Sua peça entra na produção em breve." };
  }
}

// 2026-12-14T09:30:00-03:00 -> 14/12/2026 às 09:30
function dataBonita(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]} às ${m[4]}:${m[5]}` : "";
}

function mostrarErro(texto) {
  $("erroAcompanhar").textContent = texto;
  $("erroAcompanhar").hidden = !texto;
}

function mostrar(d) {
  const t = textos(d);
  const retirada = d.entrega_tipo === "retirada";
  const cancelado = d.status_pedido === "cancelado" || ["recusado", "estornado"].includes(d.status_pagamento);

  $("resNumero").textContent = d.pedido;
  $("resTitulo").textContent = t.titulo;
  $("resData").textContent = d.data ? "Feito em " + dataBonita(d.data) : "";
  $("resSelo").textContent = t.selo;
  $("resSelo").className = "situacao__selo situacao__selo--" + t.classe;
  $("resTexto").textContent = t.texto;

  // Linha do tempo
  const { feitas, atual } = etapaAtual(d);
  $("resEtapas").className = "etapas" + (cancelado ? " etapas--cancelado" : "");
  $("resEtapas").innerHTML = nomesEtapas(retirada).map((nome, i) => {
    const classe = i < feitas && i !== atual ? "feita" : i === atual ? "atual" : "";
    const bola = i < feitas && i !== atual ? "✓" : String(i + 1);
    return `<li class="${classe}"><span class="etapas__bola" aria-hidden="true">${bola}</span>${esc(nome)}</li>`;
  }).join("");

  // Rastreio
  $("resRastreio").hidden = !d.codigo_rastreio || retirada;
  $("resCodigo").textContent = d.codigo_rastreio;

  // Itens e totais
  $("resItens").innerHTML = d.itens.map((it) => {
    const extras = [it.cor, it.tamanho].filter(Boolean).join(" · ");
    return `<li><span>${it.qtd}x ${esc(it.nome)}${extras ? `<small>${esc(extras)}</small>` : ""}</span><span>${formatarPreco(it.preco_unit * it.qtd)}</span></li>`;
  }).join("");
  $("resEntregaNome").textContent = retirada ? "Retirada com o vendedor (Mauá-SP)"
    : `Entrega: ${d.frete_servico}${d.frete_prazo_dias ? ` (até ${d.frete_prazo_dias} dias úteis após o envio)` : ""}`;
  $("resFrete").textContent = retirada ? "Grátis" : formatarPreco(d.frete_valor);
  $("resTotal").textContent = formatarPreco(d.total);

  // WhatsApp
  const combinar = retirada && d.status_pagamento === "aprovado" && ["novo", "em_producao", "pronto"].includes(d.status_pedido);
  const mensagem = combinar
    ? `${WT3D.pagina.saudacao}\n\nFiz o pedido ${d.pedido} com retirada com o vendedor. Gostaria de combinar o dia e o local da retirada.`
    : `${WT3D.pagina.saudacao}\n\nTenho uma dúvida sobre o pedido ${d.pedido}.`;
  $("resWhats").href = linkWhatsApp(mensagem);
  $("resWhatsTexto").textContent = combinar ? "Combinar a retirada pelo WhatsApp" : "Falar sobre o pedido";

  $("formAcompanhar").hidden = true;
  $("resultado").hidden = false;
}

async function consultar(automatica = false) {
  if (!automatica) {
    mostrarErro("");
    $("botaoConsultar").disabled = true;
    $("botaoConsultar").textContent = "Consultando...";
  }
  try {
    const resposta = await fetch("/api/acompanhar-pedido", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(consulta),
      cache: "no-store"
    });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      if (!automatica) mostrarErro(dados.erro || "Não foi possível consultar o pedido agora.");
      return;
    }
    mostrar(dados);
    // Pagamento ainda nao confirmado: consulta de novo (por uns 2 minutos)
    if (["aguardando", "pendente"].includes(dados.status_pagamento) && repeticoes++ < 12) {
      setTimeout(() => consultar(true), 10000);
    }
  } catch {
    if (!automatica) mostrarErro("Não foi possível consultar o pedido agora. Verifique a internet e tente de novo.");
  } finally {
    $("botaoConsultar").disabled = false;
    $("botaoConsultar").textContent = "Consultar";
  }
}

function ligarPagina() {
  // Numero do pedido vindo do link (e-mail ou "Pedido recebido")
  const doLink = (new URLSearchParams(window.location.search).get("pedido") || "").trim().toUpperCase();
  if (doLink) $("campoPedido").value = doLink;
  (doLink ? $("campoEmail") : $("campoPedido")).focus({ preventScroll: true });

  $("formAcompanhar").addEventListener("submit", (e) => {
    e.preventDefault();
    const pedido = $("campoPedido").value.trim().toUpperCase().replace(/\s/g, "");
    const email = $("campoEmail").value.trim();
    if (!/^S\d{6}-[A-Z0-9]{4}$/.test(pedido)) return mostrarErro("Confira o número do pedido. Ele tem este formato: S261214-4F7K.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return mostrarErro("Digite o e-mail usado na compra.");
    consulta = { pedido, email };
    repeticoes = 0;
    consultar();
  });

  $("botaoOutro").addEventListener("click", () => {
    $("resultado").hidden = true;
    $("formAcompanhar").hidden = false;
    $("campoPedido").value = "";
    $("campoPedido").focus();
    repeticoes = 99;   // para as consultas automaticas
  });

  $("botaoCopiar").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("resCodigo").textContent);
      $("botaoCopiar").textContent = "Copiado!";
    } catch {
      $("botaoCopiar").textContent = "Selecione e copie";
    }
    setTimeout(() => { $("botaoCopiar").textContent = "Copiar código"; }, 2500);
  });
}

ligarPagina();
carregarDados();
