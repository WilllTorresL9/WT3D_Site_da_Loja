/* =====================================================================
   WT3D - LISTA RESERVA DE PRODUTOS (reserva.js)
   ---------------------------------------------------------------------
   Para ADICIONAR um produto: copie um bloco { ... }, cole no final da
   lista PRODUTOS (separado por virgula) e troque as informacoes.
   Para REMOVER: apague o bloco inteiro.
   A foto vai na pasta img/produtos (tamanho ideal: 900 x 1125 px).
   ===================================================================== */

/* ---------------------------------------------------------------------
   ATENCAO (v05): com a planilha ligada, os produtos e as categorias vem
   do Sistema da Loja (Loja virtual > Catalogo do site). Este arquivo so
   e usado como RESERVA (planilha nao ligada ou fora do ar) e para a
   ORDEM PADRAO dos filtros. Categoria nova criada no sistema aparece no
   site sozinha, no fim da lista; para mudar a ordem sem mexer aqui, use
   o campo "ordem_categorias" da aba pagina_site.
   --------------------------------------------------------------------- */

/* ---------- CATEGORIAS (ordem padrao dos filtros) ----------
   "id"   = nome interno, sem acento e sem espaco (usado nos produtos reserva)
   "nome" = texto do filtro (o mesmo nome usado no Sistema da Loja)
   So aparecem no site as categorias que tiverem produto.              */
const CATEGORIAS = [
  { id: "natal",          nome: "Natal" },
  { id: "pascoa",         nome: "Páscoa" },
  { id: "geek",           nome: "Geek" },
  { id: "futebol",        nome: "Futebol" },
  { id: "religioso",      nome: "Religioso" },
  { id: "casa",           nome: "Casa e Escritório" },
  { id: "personalizados", nome: "Personalizados" }
];

/* ---------- PRODUTOS ----------
   codigo         : codigo do produto (vai na mensagem do WhatsApp)
   nome           : nome que aparece no site
   categorias     : uma ou mais categorias (use os "id" de cima)
   preco          : valor em reais, ex.: 48.90  |  null = "Sob consulta"
   descricao      : texto curto de apresentacao
   detalhes       : lista de informacoes tecnicas
   cores          : opcoes de cor que o cliente pode escolher ([] = sem escolha)
   imagem         : caminho da foto ("" = mostra uma imagem padrao WT3D)
   destaque       : true = aparece com o selo "Destaque"
   personalizavel : true = mostra o selo "Personalizável"              */
const PRODUTOS = [
  {
    codigo: "WT001",
    nome: "Ursinho Natalino",
    categorias: ["natal"],
    preco: null,
    descricao: "Ursinho com textura de tricô e gorro de Papai Noel, impresso em 3D multicor. Ideal para decorar a mesa da ceia, a árvore ou presentear.",
    detalhes: ["Impressão 3D multicor", "Acabamento com textura de tricô", "Material: PLA"],
    cores: ["Marrom com gorro vermelho (padrão)"],
    imagem: "img/produtos/ursinho-natalino.jpg",
    destaque: true,
    personalizavel: false
  },
  {
    codigo: "WT002",
    nome: "Suporte para Headset e Controle",
    categorias: ["geek", "casa"],
    preco: null,
    descricao: "Suporte de parede para organizar o headset e dois controles no seu setup gamer, com design facetado em três cores.",
    detalhes: ["Suporte de parede", "Comporta 1 headset e 2 controles", "Impressão em 3 cores", "Material: PLA"],
    cores: ["Azul e marinho (padrão)", "Outra combinação (consultar)"],
    imagem: "img/produtos/suporte-headset-controle.jpg",
    destaque: true,
    personalizavel: true
  },
  {
    codigo: "WT003",
    nome: "Mascote de Time Personalizado",
    categorias: ["futebol", "personalizados"],
    preco: null,
    descricao: "Mascote exclusivo do seu time, com as cores, o uniforme e o nome do clube na base. Feito sob encomenda a partir da sua ideia.",
    detalhes: ["Projeto exclusivo", "Cores e nome do time na base", "Prazo e valor conforme o projeto"],
    cores: [],
    imagem: "img/produtos/mascote-personalizado.jpg",
    destaque: false,
    personalizavel: true
  },
  {
    codigo: "WT004",
    nome: "Suporte para Celular",
    categorias: ["casa", "personalizados"],
    preco: null,
    descricao: "Suporte de mesa para celular, firme e discreto. Pode receber o logo da sua empresa ou um nome.",
    detalhes: ["Uso em mesa", "Aceita logo ou nome em relevo", "Material: PLA"],
    cores: ["Preto", "Branco", "Azul", "Outra cor (consultar)"],
    imagem: "",
    destaque: false,
    personalizavel: true
  },
  {
    codigo: "WT005",
    nome: "Sagrada Família",
    categorias: ["religioso", "natal"],
    preco: null,
    descricao: "Peça decorativa da Sagrada Família para presépio, oratório ou presente.",
    detalhes: ["Peça decorativa", "Material: PLA"],
    cores: ["Branco", "Dourado", "Outra cor (consultar)"],
    imagem: "",
    destaque: false,
    personalizavel: false
  },
  {
    codigo: "WT006",
    nome: "Capelinha",
    categorias: ["religioso"],
    preco: null,
    descricao: "Capelinha decorativa para imagens e oratórios.",
    detalhes: ["Peça decorativa", "Material: PLA"],
    cores: ["Branco", "Madeira", "Outra cor (consultar)"],
    imagem: "",
    destaque: false,
    personalizavel: false
  }
];
