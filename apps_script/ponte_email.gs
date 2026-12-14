/* =====================================================================
   WT3D - PONTE DE E-MAIL DO SITE  (Google Apps Script)
   ---------------------------------------------------------------------
   Fica na conta wt3dbr@gmail.com. O site (funcoes do Netlify) chama esta
   ponte quando o pagamento de um pedido e aprovado, e ela envia ao
   cliente o e-mail de confirmacao, saindo do wt3dbr@gmail.com com o
   nome "WT3D Impressão 3D".
   Seguranca: so aceita pedidos com a CHAVE secreta, guardada nas
   Propriedades do script e no Netlify (variavel EMAIL_PONTE_CHAVE).
   Limite do Google: cerca de 100 e-mails por dia (conta gratuita).

   COMO INSTALAR (uma vez):
   1. script.google.com (entrando com wt3dbr@gmail.com) > Novo projeto.
      Nome do projeto: WT3D E-mail do site. Cole este codigo e salve.
   2. Escolha a funcao "instalar" no menu de cima e clique em Executar.
      Autorize (Avancado > Acessar WT3D E-mail do site). Ela cria a
      chave secreta e envia um e-mail de teste para wt3dbr@gmail.com.
      A chave aparece no "Registro de execucao": copie para o Netlify.
   3. Implantar > Nova implantacao > tipo "App da Web":
      Executar como: Eu (wt3dbr@gmail.com) · Quem pode acessar: Qualquer pessoa.
      Copie o URL do app da Web (termina em /exec) para o Netlify.
   Se o codigo mudar: Implantar > Gerenciar implantacoes > editar >
   Nova versao (o URL continua o mesmo).
   ===================================================================== */

const NOME_REMETENTE = "WT3D Impressão 3D";

// Recebe os pedidos do site
function doPost(e) {
  let dados;
  try {
    dados = JSON.parse(e.postData.contents);
  } catch (erro) {
    return resposta({ ok: false, erro: "pedido invalido" });
  }

  const chave = PropertiesService.getScriptProperties().getProperty("CHAVE");
  if (!chave || dados.chave !== chave) return resposta({ ok: false, erro: "chave invalida" });

  // Teste do diagnostico do site: confere a chave, nao envia nada
  if (dados.acao === "teste") {
    return resposta({ ok: true, remetente: Session.getEffectiveUser().getEmail(), cota_restante: MailApp.getRemainingDailyQuota() });
  }

  if (!dados.para || !dados.assunto) return resposta({ ok: false, erro: "faltam dados" });
  try {
    MailApp.sendEmail({
      to: dados.para,
      subject: dados.assunto,
      body: dados.texto || "",
      htmlBody: dados.html || undefined,
      name: NOME_REMETENTE
    });
    return resposta({ ok: true });
  } catch (erro) {
    return resposta({ ok: false, erro: String(erro).slice(0, 200) });
  }
}

// Abrir o endereco no navegador so mostra que a ponte esta no ar
function doGet() {
  return resposta({ ok: true, servico: "Ponte de e-mail WT3D" });
}

function resposta(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

// Executar uma vez: cria a chave secreta e envia um e-mail de teste
function instalar() {
  const props = PropertiesService.getScriptProperties();
  let chave = props.getProperty("CHAVE");
  if (!chave) {
    chave = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "").slice(0, 8);
    props.setProperty("CHAVE", chave);
  }
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: "WT3D - ponte de e-mail do site instalada",
    body: "Este e-mail confirma que a ponte de e-mail do site WT3D consegue enviar mensagens.",
    name: NOME_REMETENTE
  });
  Logger.log("Chave secreta (copie para o Netlify em EMAIL_PONTE_CHAVE): " + chave);
  Logger.log("E-mails que ainda podem ser enviados hoje: " + MailApp.getRemainingDailyQuota());
}
