/* =====================================================================
   WT3D - CONFIGURACOES DO SITE (v10)
   ---------------------------------------------------------------------
   Aqui ficam os 2 links da planilha do Sistema da Loja e os valores
   PADRAO de contato. No dia a dia voce nao precisa mexer neste arquivo:
   - produtos, categorias, precos e fotos: Sistema da Loja >
     Loja virtual > Catalogo do site;
   - aviso, titulo, WhatsApp, cidade...: aba "pagina_site" da planilha
     (o que estiver preenchido la substitui os valores abaixo).
   Altere apenas o que esta entre as aspas.
   ===================================================================== */

const CONFIG = {
  // 1) Link CSV da aba "catalogo_site" (produtos do Sistema da Loja).
  //    Planilha > Arquivo > Compartilhar > Publicar na Web > aba
  //    "catalogo_site" > formato "Valores separados por virgula (.csv)" >
  //    Publicar > copie o link e cole abaixo.
  //    Vazio = o site mostra a lista reserva do arquivo reserva.js.
  planilhaCSV: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTjujmBDTMVzUi2sEZAe57_p8bJMCWwLA5FqwYqpcuL7ML7Xrr-WPmDfKirggu5hWG9IBsRIXYnw001/pub?gid=492530160&single=true&output=csv",

  // 2) Link CSV da aba "pagina_site" (textos da pagina). Opcional.
  //    Mesmo caminho acima, escolhendo a aba "pagina_site".
  planilhaPaginaCSV: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTjujmBDTMVzUi2sEZAe57_p8bJMCWwLA5FqwYqpcuL7ML7Xrr-WPmDfKirggu5hWG9IBsRIXYnw001/pub?gid=1598993283&single=true&output=csv",

  // ----- Valores padrao (usados quando a aba pagina_site nao informa) -----

  // WhatsApp da loja, SOMENTE NUMEROS: 55 + DDD + numero. Ex.: "5511987654321"
  // Vazio = o WhatsApp abre para o cliente escolher o contato (so para teste).
  whatsapp: "5511975690073",

  // Redes sociais e e-mail (rodape)
  instagram: "wt3d.oficial",
  email: "wt3dbr@gmail.com",

  // Cidade / area de atendimento (vazio = nao mostra)
  cidade: "",

  // Frase inicial de toda mensagem enviada pelo site
  saudacao: "Olá, WT3D! Vim pelo site.",

  // VENDA NO SITE (v10): liga o botao "Comprar" (Mercado Pago + Melhor Envio).
  // false = todos os produtos continuam com "Pedir pelo WhatsApp".
  // Tambem pode ser ligada SEM publicar o site: na aba pagina_site, linha
  // campo "venda_no_site" com valor "sim" (a planilha vale mais que este arquivo).
  // So ligue depois de configurar as chaves no Netlify e testar uma compra.
  vendaNoSite: false
};
