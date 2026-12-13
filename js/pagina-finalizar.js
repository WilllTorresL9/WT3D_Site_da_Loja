/* =====================================================================
   WT3D - FINALIZAR COMPRA (v11)
   ---------------------------------------------------------------------
   Endereco: finalizar.html?codigo=P001&tamanho=...&cor=...&qtd=1&obs=...
   (aberto pelo botao "Comprar" da pagina do produto).
   Passos na tela:
     1. Dados do comprador (nome, CPF, celular, e-mail) - sem cadastro;
     2. CEP -> endereco preenchido sozinho + opcoes de frete do Melhor
        Envio (e "Retirada com o vendedor" se o CEP for de Maua-SP);
     3. "Ir para o pagamento" -> a funcao /api/criar-pedido confere tudo
        e devolve o endereco do Mercado Pago, para onde o cliente vai.
   Os valores mostrados aqui sao so uma previa: o valor cobrado e sempre
   recalculado pelas funcoes do Netlify a partir do catalogo do sistema.
   ===================================================================== */

let produto = null;        // produto do catalogo
let item = null;           // {codigo, tamanho, cor, qtd} enviado para as funcoes
let precoUnit = 0;         // preco do item (catalogo)
let opcoes = [];           // opcoes de entrega da ultima consulta de frete
let cepConsultado = "";    // CEP da ultima consulta

/* ---------- 1. Mascaras dos campos ---------- */
const soNumeros = (v) => String(v || "").replace(/\D/g, "");
function mascara(campo, formato) {
  $(campo).addEventListener("input", () => {
    const n = soNumeros($(campo).value);
    let r = "", j = 0;
    for (const c of formato) { if (j >= n.length) break; r += c === "#" ? n[j++] : c; }
    $(campo).value = r;
  });
}

/* ---------- 2. Resumo do pedido ---------- */
function mostrarResumo() {
  const subtotal = precoUnit * item.qtd;
  const opcao = opcaoEscolhida();
  const frete = opcao ? opcao.valor : null;
  const detalhes = [item.tamanho && `Tamanho: ${item.tamanho}`, item.cor && `Cor: ${item.cor}`, `Quantidade: ${item.qtd}`].filter(Boolean);
  $("resumoItem").innerHTML = `
    <img src="${esc(fotoDo(produto))}" alt="" data-nome="${esc(produto.nome)}">
    <div>
      <strong>${esc(produto.nome)}</strong>
      <span>${detalhes.map(esc).join("<br>")}</span>
      <span>${formatarPreco(precoUnit)} cada</span>
    </div>`;
  $("resumoSubtotal").textContent = formatarPreco(subtotal);
  $("resumoFrete").textContent = opcao ? (frete ? formatarPreco(frete) : "Grátis") : "Calcule com o CEP";
  $("resumoTotal").textContent = formatarPreco(subtotal + (frete || 0));
}

/* ---------- 3. Frete ---------- */
function opcaoEscolhida() {
  const marcada = document.querySelector('input[name="entrega"]:checked');
  return marcada ? opcoes.find((o) => o.id === marcada.value) : null;
}

function prazoTexto(dias) {
  return dias ? `até ${dias} dia${dias > 1 ? "s" : ""} úteis após a postagem` : "";
}

function mostrarOpcoes() {
  $("opcoesFrete").innerHTML = opcoes.map((o, i) => `
    <label class="opcao-frete">
      <input type="radio" name="entrega" value="${esc(o.id)}"${i === 0 ? " checked" : ""}>
      <span class="opcao-frete__nome">${esc(o.nome)}
        <small>${o.id === "retirada" ? "Combinamos dia e local pelo WhatsApp" : esc(prazoTexto(o.prazo_dias))}</small></span>
      <strong>${o.valor ? formatarPreco(o.valor) : "Grátis"}</strong>
    </label>`).join("");
  aoTrocarEntrega();
}

function aoTrocarEntrega() {
  const opcao = opcaoEscolhida();
  const retirada = opcao && opcao.id === "retirada";
  $("camposEndereco").hidden = !opcao || retirada;
  $("avisoRetirada").hidden = !retirada;
  mostrarResumo();
}

async function calcularFrete() {
  const cep = soNumeros($("cep").value);
  esconderErro();
  if (cep.length !== 8) return mostrarErro("Digite os 8 números do CEP.");
  $("calcularFrete").disabled = true;
  $("calcularFrete").textContent = "Calculando...";
  $("opcoesFrete").innerHTML = "";
  opcoes = [];
  try {
    const resposta = await fetch("/api/frete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cep, itens: [item] })
    });
    const dados = await resposta.json();
    if (!resposta.ok) throw new Error(dados.erro || "Não foi possível calcular o frete.");
    cepConsultado = cep;
    opcoes = dados.opcoes;
    const e = dados.endereco;
    $("cidadeCep").textContent = `${[e.logradouro, e.bairro].filter(Boolean).join(", ")}${e.logradouro || e.bairro ? " - " : ""}${e.cidade}/${e.uf}`;
    $("cidadeCep").hidden = false;
    // Preenche o endereco (o cliente completa numero e complemento)
    if (e.logradouro) $("logradouro").value = e.logradouro;
    if (e.bairro) $("bairro").value = e.bairro;
    mostrarOpcoes();
  } catch (erro) {
    mostrarErro(erro.message);
    mostrarResumo();
  } finally {
    $("calcularFrete").disabled = false;
    $("calcularFrete").textContent = "Calcular frete";
  }
}

/* ---------- 4. Erros ---------- */
function mostrarErro(texto) {
  $("erroCompra").textContent = texto;
  $("erroCompra").hidden = false;
}
function esconderErro() { $("erroCompra").hidden = true; }

/* ---------- 5. Ir para o pagamento ---------- */
async function irParaPagamento(evento) {
  evento.preventDefault();
  esconderErro();
  const opcao = opcaoEscolhida();
  // Conferencias simples antes de enviar (as funcoes conferem de novo)
  if ($("nome").value.trim().split(/\s+/).length < 2) return mostrarErro("Digite o nome completo.");
  if (soNumeros($("cpf").value).length !== 11) return mostrarErro("Digite o CPF completo.");
  if (soNumeros($("telefone").value).length < 10) return mostrarErro("Digite o celular com DDD.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($("email").value.trim())) return mostrarErro("Digite um e-mail válido.");
  if (!opcao || soNumeros($("cep").value) !== cepConsultado) return mostrarErro("Calcule o frete com o seu CEP e escolha a entrega.");
  if (opcao.id !== "retirada" && (!$("logradouro").value.trim() || !$("numero").value.trim() || !$("bairro").value.trim())) {
    return mostrarErro("Preencha rua, número e bairro para a entrega.");
  }
  if (!$("aceite").checked) return mostrarErro("Para continuar, aceite a Política de privacidade e a Política de trocas.");

  $("botaoPagar").disabled = true;
  $("botaoPagar").textContent = "Preparando o pagamento...";
  try {
    const resposta = await fetch("/api/criar-pedido", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cliente: { nome: $("nome").value, cpf: $("cpf").value, telefone: $("telefone").value, email: $("email").value },
        endereco: { cep: cepConsultado, logradouro: $("logradouro").value, numero: $("numero").value, complemento: $("complemento").value, bairro: $("bairro").value },
        entrega: { opcao: opcao.id },
        itens: [item],
        observacao: $("observacao").value,
        aceite: true
      })
    });
    const dados = await resposta.json();
    if (!resposta.ok || !dados.checkout_url) throw new Error(dados.erro || "Não foi possível iniciar o pagamento.");
    window.location.href = dados.checkout_url;          // vai para o Mercado Pago
  } catch (erro) {
    mostrarErro(erro.message);
    $("botaoPagar").disabled = false;
    $("botaoPagar").textContent = "Ir para o pagamento";
  }
}

/* ---------- 6. Inicio ---------- */
carregarDados().then(() => {
  const q = new URLSearchParams(window.location.search);
  produto = WT3D.catalogo.find((p) => normalizar(p.codigo) === normalizar(q.get("codigo") || "")) || null;
  $("carregando").hidden = true;

  // Tamanho e cor escolhidos na pagina do produto
  const tamanho = produto && produto.tamanhos.length
    ? produto.tamanhos.find((t) => normalizar(t.nome) === normalizar(q.get("tamanho") || "")) || produto.tamanhos[0]
    : null;
  if (!produto || !podeComprarNoSite(produto, tamanho)) {
    $("naoDisponivel").hidden = false;
    if (produto && produto.personalizavel) $("motivoNaoDisponivel").textContent = "Este é um produto personalizado: os detalhes e o valor são combinados pelo WhatsApp.";
    return;
  }
  const cor = produto.cores.find((c) => normalizar(c) === normalizar(q.get("cor") || "")) || produto.cores[0] || "";
  const qtd = Math.min(50, Math.max(1, parseInt(q.get("qtd"), 10) || 1));
  item = { codigo: produto.codigo, tamanho: tamanho ? tamanho.nome : "", cor, qtd };
  precoUnit = tamanho ? tamanho.preco : produto.preco;
  $("observacao").value = (q.get("obs") || "").slice(0, 300);
  $("voltarProduto").href = urlProduto(produto.codigo);

  $("conteudoCompra").hidden = false;
  mascara("cpf", "###.###.###-##");
  mascara("telefone", "(##) #####-####");
  mascara("cep", "#####-###");
  $("calcularFrete").addEventListener("click", calcularFrete);
  $("cep").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); calcularFrete(); } });
  $("cep").addEventListener("input", () => { if (soNumeros($("cep").value).length === 8 && soNumeros($("cep").value) !== cepConsultado) calcularFrete(); });
  $("opcoesFrete").addEventListener("change", aoTrocarEntrega);
  $("formCompra").addEventListener("submit", irParaPagamento);
  mostrarResumo();
});
