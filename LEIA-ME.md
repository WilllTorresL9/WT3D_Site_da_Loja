# Site da Loja WT3D (v12 - 14/12/2026)

> **v12 (14/12/2026):** página **Acompanhar pedido** (`wt3d.com.br/acompanhar.html`) e **e-mail de confirmação** ao cliente.
> - O cliente consulta com o **número do pedido + o e-mail da compra** e vê a linha do tempo (Pagamento aprovado › Em produção › Pronto › Enviado/Retirado), o código de rastreio, os itens e o total. As etapas e o rastreio vêm da aba `pedidos_site`, atualizada pelo fundador na tela **Pedidos do site** do sistema.
> - Quando o Mercado Pago confirma o pagamento, o site envia **um e-mail** (sai do wt3dbr@gmail.com por uma ponte em Google Apps Script, `apps_script/ponte_email.gs`, instalada nessa conta; limite de ~100 e-mails por dia) com o número do pedido e o link de acompanhamento. A data do envio fica na coluna `email_enviado` (coluna do site, no final da aba), o que evita e-mail repetido. Se o Gmail falhar, o site tenta de novo quando o cliente abrir a página do pedido.
> - Variáveis novas no Netlify: `EMAIL_PONTE_URL` (endereço do App da Web, termina em `/exec`) e `EMAIL_PONTE_CHAVE` (chave criada pela função `instalar()` do script, secreta). Passo a passo no começo do `apps_script/ponte_email.gs`.
> - Link "Acompanhar pedido" no menu e no rodapé de todas as páginas e botão "Acompanhar este pedido" na página Pedido recebido.
> - `/api/diagnostico` agora mostra se o Mercado Pago está em teste ou produção, se o Melhor Envio cota frete e se a ponte de e-mail aceita a chave (e quantos e-mails ainda podem sair no dia).

> **v10 (outro chat, 13/12/2026):** igual à v09 + código de rastreamento do **Metricool** (marca WT3D) antes de `</head>`. As visitas do site aparecem no Metricool em Analytics › Site/Blog. **Toda página do site precisa manter esse código** (na v11 ele está nas 7 páginas).

Vitrine da WT3D no Netlify, **ligada ao Sistema da Loja**. Não tem carrinho nem pagamento: o botão de compra abre o WhatsApp da loja com a mensagem pronta (produto, código, tamanho, cor, quantidade e observação).

## Páginas do site (v07)

| Página | Endereço | O que tem |
|---|---|---|
| Início | `wt3d.com.br` | Faixa de aviso, topo com a foto do produto em destaque, atalhos por categoria, vitrine com até 8 produtos (destaques primeiro), como comprar, personalizados e sobre |
| Produtos | `wt3d.com.br/produtos.html` | Catálogo completo no estilo Mercado Livre: filtros na lateral (categoria, preço por faixa ou mínimo/máximo, cor, personalizável, destaques, com preço/sob consulta), cada opção com a quantidade; "Ordenar por"; etiquetas dos filtros escolhidos com "x"; grade com "Carregar mais"; no celular os filtros abrem pelo botão "Filtrar" |
| Produto | `wt3d.com.br/produto.html?codigo=P001` | Galeria (miniaturas, setas, deslizar no celular, foto em tela cheia), preço, **tamanho (o preço muda conforme o tamanho)**, cor, quantidade, observação, "Comprar pelo WhatsApp", copiar link, descrição, tabela de características e "Veja também" |

- **Fotos alternando:** no computador, ao passar o mouse sobre a foto de um produto, as fotos de anúncio trocam a cada 1 segundo (pontinhos mostram qual está aparecendo) e voltam para a capa ao tirar o mouse. No celular, deslizar o dedo sobre a foto troca a imagem.
- **Links prontos para o Instagram/WhatsApp:** `produtos.html?categoria=natal`, `produtos.html?busca=chaveiro`, `produtos.html?categoria=geek&ordem=menor`, `produto.html?codigo=P001`. Os filtros escolhidos na página ficam no endereço, então dá para copiar e mandar.
- **Links antigos continuam valendo:** `wt3d.com.br/?produto=P001` vai para a página do produto e `?categoria=natal` vai para a página de produtos.
- A busca do topo funciona em todas as páginas (leva para a página de produtos).
- Os filtros de cor saem das opções de cor cadastradas no sistema ("Preto, Branco e Verde" vira três cores; "Outra cor (consultar)" é ignorada).

- **Tamanhos (novo na v08):** produtos com variações de tamanho no Sistema da Loja mostram o campo **Tamanho** na página do produto, cada um com seu preço; ao trocar o tamanho, o preço muda e a mensagem do WhatsApp leva o tamanho escolhido. No cartão aparece "a partir de" o menor preço, e os filtros e a ordenação por preço usam esse menor preço. Produtos sem variação de tamanho continuam como antes.

## Como o site e o sistema conversam

| O que você quer mudar | Onde muda | Precisa publicar o site de novo? |
|---|---|---|
| Colocar ou tirar um produto do site | Sistema › Loja virtual › **Catálogo do site** (ligar/desligar "Mostrar este produto no site") | Não |
| Criar uma categoria nova (filtro) | Catálogo do site › Categorias: digite o nome e tecle Enter | Não |
| Preço | Produtos (preço de venda direta) ou Catálogo do site (outro preço / sob consulta) | Não |
| Tamanhos e preço de cada tamanho | Produtos › Variações de tamanho (o catálogo leva a coluna `tamanhos`) | Não |
| Fotos e galeria | Produtos › fotos de anúncio (a capa vai no cartão, todas vão na janela do produto) | Não |
| Nome, descrição, detalhes, cores, selos Destaque e Personalizável | Catálogo do site | Não |
| Faixa de aviso no topo, título, foto do topo, ordem dos filtros, WhatsApp, cidade | Aba **pagina_site** da planilha (Google Sheets) | Não |
| Visual do site (cores, seções, textos fixos como "Como comprar") | Arquivos do site | Sim |

O site lê a planilha toda vez que alguém abre a página. O Google pode levar **até 5 minutos** para mostrar uma mudança no link publicado.

O sistema **não foi alterado** nesta versão: o site usa a aba `catalogo_site`, que o sistema já gera.

## O que tem no site
- **Faixa de aviso** no topo (ex.: "Encomendas de Natal até 15/12"), que o cliente pode fechar
- **Topo automático:** a foto grande é a capa do primeiro produto em destaque (ou o produto escolhido na aba pagina_site). Clicar na foto abre o produto. O cartão "Coleção ..." leva direto à categoria
- **Filtros automáticos:** saem das categorias dos produtos publicados. Só aparece categoria com produto; categoria nova aparece sozinha; cada filtro mostra a quantidade
- Busca por nome, código, descrição ou categoria
- Destaques sempre primeiro; selo com a quantidade de fotos quando o produto tem mais de uma
- Janela do produto com **galeria de fotos** (miniaturas e setas do teclado), cor, quantidade, observação, botão "Comprar pelo WhatsApp" e **"Copiar link deste produto"**
- **Links diretos** para usar no Instagram e no WhatsApp:
  - categoria: `seusite.netlify.app/?categoria=natal`
  - produto: `seusite.netlify.app/?produto=P001` (abre a janela do produto)
- Fotos sempre inteiras, sem cortes (o espaço que sobrar fica no fundo Gelo)
- Foto que não abrir mostra a imagem padrão da WT3D, sem quebrar a página
- Catálogo vazio no sistema mostra "Catálogo em atualização" com o botão do WhatsApp
- Sem planilha ligada (ou fora do ar), o site usa a lista reserva do `reserva.js`
- Funciona no computador e no celular

## Arquivos
| Arquivo | Para que serve | Precisa mexer? |
|---|---|---|
| `index.html` | Página inicial | Só para mudar textos fixos |
| `produtos.html` | Página de produtos (filtros) | Não |
| `produto.html` | Página de cada produto | Não |
| `_redirects` | Endereços curtos no Netlify (`/produtos`, `/produto`) | Não |
| `css/estilo.css` | Cores, fonte e visual | Não |
| `js/config.js` | **Os 2 links da planilha** e os contatos padrão | **Sim, uma vez** |
| `js/reserva.js` | Lista reserva e ordem padrão dos filtros (antes se chamava produtos.js) | Não |
| `js/comum.js` | Base comum: leitura da planilha, cabeçalho, rodapé, WhatsApp, cartão de produto e troca de fotos | Não |
| `js/pagina-inicio.js`, `js/pagina-produtos.js`, `js/pagina-produto.js` | Funcionamento de cada página | Não |
| `modelo_pagina_site.csv` | Modelo da aba `pagina_site` (para importar na planilha) | Usar uma vez |
| `modelo_catalogo_site.csv` | Exemplo da aba `catalogo_site` que o sistema gera | Não (só referência) |
| `img/` | Logo, ícone e fotos da lista reserva | Não |

## Passo a passo para ligar tudo (fazer uma vez)

### Passo 1 - Criar a aba `pagina_site` na planilha
1. Abra a planilha **WT3D_Sistema_da_Loja** no Google Sheets.
2. **Arquivo › Importar › Fazer upload** e escolha o arquivo `modelo_pagina_site.csv` (está nesta pasta).
3. Em "Local de importação", escolha **Inserir nova página** › **Importar dados**.
4. Renomeie a aba nova para **pagina_site** (clique com o botão direito na aba › Renomear).
5. Preencha a coluna **valor** (a coluna "explicacao" diz o que vai em cada linha). Pelo menos o **whatsapp**.

Essa aba é só do site: o sistema não lê nem apaga essa aba.

### Passo 2 - Publicar as duas abas do site
1. Na planilha: **Arquivo › Compartilhar › Publicar na Web**.
2. Em **Link**, escolha a aba **catalogo_site** e o formato **Valores separados por vírgula (.csv)** › **Publicar** › confirme › copie o link.
3. Troque a aba para **pagina_site** (mesmo formato .csv) › **Publicar** › copie o segundo link.
4. Confira em **Conteúdo publicado e configurações** que só essas duas abas estão publicadas e que **"Republicar automaticamente quando forem feitas alterações"** está marcado.

**Atenção:** nunca publique a planilha inteira nem outras abas. Elas têm custos, clientes e fornecedores.

### Passo 3 - Colar os links no site
1. Abra `js/config.js` no Bloco de Notas.
2. Cole o link da `catalogo_site` em `planilhaCSV: ""` e o da `pagina_site` em `planilhaPaginaCSV: ""` (dentro das aspas).
3. Salve.

### Passo 4 - Testar
1. Dê dois cliques em `index.html`. Se os produtos do sistema não aparecerem no teste local, siga para o Passo 5 e teste no endereço do Netlify (alguns navegadores bloqueiam a leitura da planilha a partir de um arquivo do computador).
2. Confira: os filtros são as categorias usadas no sistema, os preços batem com o sistema e a faixa de aviso mostra o texto da aba pagina_site.
3. No sistema, desligue "Mostrar este produto no site" de um produto, espere alguns minutos e recarregue o site: ele some. Ligue de novo: ele volta.
4. Abra um produto, clique em "Copiar link deste produto" e abra esse link numa aba nova: a janela do produto abre sozinha.

### Passo 5 - Publicar no Netlify
1. Acesse **app.netlify.com/drop** (ou o seu projeto no Netlify › aba **Deploys**).
2. Arraste a pasta `wt3d-site` inteira.

Depois disso, o site só precisa ser publicado de novo se mudar o visual ou os arquivos. Produtos, preços, categorias, fotos e textos da aba pagina_site mudam sozinhos.

## Campos da aba `pagina_site`
| campo | O que faz | Exemplo |
|---|---|---|
| aviso | Faixa no topo (vazio = sem faixa) | Encomendas de Natal até 15/12 |
| titulo | Título principal; `/` quebra a linha (vazio = padrão) | Você imagina,/a gente imprime. |
| subtitulo | Texto abaixo do título (vazio = padrão) | |
| produto_topo | Código do produto da foto grande (vazio = 1º destaque) | P001 |
| colecao_destaque | Categoria do cartão do topo (vazio = do produto do topo) | Natal |
| ordem_categorias | Ordem dos filtros, separados por `;` | Natal; Geek; Religioso |
| whatsapp | Número da loja, só números com 55 + DDD | 5511987654321 |
| cidade | Cidade ou área de atendimento (rodapé) | São Paulo - SP |
| instagram | Instagram sem o @ | wt3d.oficial |
| email | E-mail da loja | wt3dbr@gmail.com |
| saudacao | Primeira frase das mensagens do WhatsApp | Olá, WT3D! Vim pelo site. |

Campo vazio usa o valor de `js/config.js`.

## Domínio próprio (depois)
Quando registrar o `wt3d.com.br` no registro.br: Netlify › **Domain management › Add a domain** e siga as instruções. O https é gratuito e automático.

## Mudanças da v08 (09/12/2026)
- Campo **Tamanho** na página do produto, com o preço de cada tamanho (coluna `tamanhos` do catálogo, gerada pelo Sistema da Loja no formato `Padrão (8 cm)=34.90; Grande (12 cm)=49.90`).
- Cartão com "a partir de" quando os tamanhos têm preços diferentes.
- Mensagem do WhatsApp com o tamanho escolhido e o valor desse tamanho.

## Mudanças da v09 (11/12/2026)
- **Foto do topo da página inicial:** mostra SOMENTE produtos marcados como **Destaque** no Sistema da Loja (com foto). Com mais de um destaque, alternam a cada 4 segundos. Sem destaque, a foto some e o texto ocupa a largura toda. A foto fixa do Ursinho Natalino foi retirada do `index.html` (ela aparecia ao abrir o site mesmo sem o produto no catálogo). O `produto_topo` da aba `pagina_site` continua valendo: se for um destaque, aparece primeiro.
- **Destaques da página inicial em carrossel:** a vitrine (até 8 produtos, destaques primeiro) anda **um produto a cada 2 segundos** e recomeça do início sem parar (`TROCA_VITRINE` em `js/pagina-inicio.js`). Para ao passar o mouse e tem setas para avançar/voltar. Mostra 4 produtos no computador, 3 em telas médias e 2 no celular; se todos couberem na tela, fica parado. As fotos de cada cartão continuam trocando ao passar o mouse. (A função `ativarCartoes` também aceita `{ automatico: ms }` para trocar fotos sozinha, sem uso no momento.)
- **Imagem de compartilhamento** (prévia do link no WhatsApp/Instagram): agora é o ícone da WT3D, não mais a foto do urso.


## Mudanças da v11 (13/12/2026) — compra no site (feita sobre a v10 com Metricool)
- **Compra com pagamento no site (Mercado Pago, Checkout Pro via API de Orders):** botão **Comprar** na página do produto e nos cartões → página **Finalizar compra** (`finalizar.html`) → pagamento no Mercado Pago (Pix, cartão, boleto, saldo) → página **Pedido recebido** (`pedido-recebido.html`). Sem cadastro de cliente.
- **Regra do botão:** produto **Personalizável** ou **Sob consulta** → "Pedir orçamento pelo WhatsApp". Produto sem **peso e medidas da embalagem** (colunas `peso_g`, `embalagem_cm`, `envio_tamanhos` do `catalogo_site`, feitas pelo Sistema da Loja) → continua no WhatsApp.
- **Frete pelo Melhor Envio**, a partir do CEP 09321-460 (Mauá-SP). **Retirada com o vendedor** só aparece para CEP de Mauá-SP; depois do pagamento, o cliente combina a retirada pelo WhatsApp.
- **Funções do Netlify** (`netlify/functions`, código comum em `netlify/lib`): `/api/frete`, `/api/criar-pedido`, `/api/aviso-mercadopago` (webhook) e `/api/situacao-pedido`. Elas recalculam preço e frete pelo catálogo oficial (a página não muda valores) e gravam o pedido na **aba privada `pedidos_site`** da planilha (contrato no documento do Projeto `especificacao-sistema-vendas-site.md`).
- **Novas páginas:** `politica-privacidade.html` e `trocas-devolucoes.html` (texto inicial — revisar com contador/advogado quando formalizar). Rodapé com **Assistência técnica** (WhatsApp) e links das políticas.
- **Chave liga/desliga da venda:** campo `venda_no_site` na aba `pagina_site` (`sim`/`nao`) ou `vendaNoSite` em `js/config.js` (começa desligada). Desligada, todos os produtos mostram "Pedir pelo WhatsApp".
- **Publicação:** a partir da v10, pelo **GitHub ligado ao Netlify** (o envio de .zip não aceita funções). Arquivo `netlify.toml`.
- **Variáveis no Netlify** (Project configuration › Environment variables — nunca no código):
  - `MP_ACCESS_TOKEN` — Access Token do Mercado Pago (de teste para testar; de produção para vender);
  - `MP_WEBHOOK_SECRET` — assinatura secreta do Webhook (opcional, recomendado);
  - `ME_TOKEN` — token do Melhor Envio; `ME_AMBIENTE` — `teste` ou `producao`;
  - `GOOGLE_CLIENT_EMAIL` e `GOOGLE_PRIVATE_KEY` — do arquivo .json da conta de serviço do sistema;
  - `PLANILHA_ID` — ID da planilha `WT3D_Sistema_da_Loja`;
  - `SITE_URL` — `https://wt3d.com.br`; `CEP_ORIGEM` — opcional (padrão 09321460).
- **Webhook do Mercado Pago:** Suas integrações › aplicação › Webhooks › URL `https://wt3d.com.br/api/aviso-mercadopago`, evento **Order**.
