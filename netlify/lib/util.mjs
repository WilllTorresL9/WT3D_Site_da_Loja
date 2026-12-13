/* =====================================================================
   WT3D - FUNCOES DO SITE: UTILIDADES COMUNS
   ---------------------------------------------------------------------
   Pequenas ferramentas usadas por todas as funcoes do Netlify:
   respostas em JSON, leitura das variaveis secretas, CEP, CPF, datas
   e o numero do pedido.
   ===================================================================== */

// Le uma variavel de ambiente (as chaves secretas ficam no painel do
// Netlify: Project configuration > Environment variables). Nunca no codigo.
export function variavel(nome, padrao = "") {
  const v = process.env[nome];
  return v === undefined || v === "" ? padrao : v;
}

// Resposta JSON padrao das funcoes
export function json(dados, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

// Erro "amigavel": a mensagem aparece para o cliente na tela
export class ErroCliente extends Error {}

// Deixa so os numeros (CEP, CPF, telefone)
export const soNumeros = (texto) => String(texto ?? "").replace(/\D/g, "");

// Arredonda dinheiro em 2 casas (evita 0,1 + 0,2 = 0,30000000004)
export const dinheiro = (valor) => Math.round(Number(valor) * 100) / 100;

// Confere os digitos verificadores do CPF
export function cpfValido(cpf) {
  const c = soNumeros(cpf);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const digito = (n) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(c[9]) && digito(10) === Number(c[10]);
}

export const emailValido = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());

// Remove acentos e deixa minusculo (para comparar "Mauá" com "maua")
export const normalizar = (texto) =>
  String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Consulta o endereco de um CEP no ViaCEP (servico gratuito)
export async function buscarCep(cep) {
  const numeros = soNumeros(cep);
  if (numeros.length !== 8) throw new ErroCliente("CEP inválido. Digite os 8 números do CEP.");
  const resposta = await fetch(`https://viacep.com.br/ws/${numeros}/json/`);
  if (!resposta.ok) throw new Error("ViaCEP respondeu " + resposta.status);
  const dados = await resposta.json();
  if (dados.erro) throw new ErroCliente("CEP não encontrado. Confira o número digitado.");
  return {
    cep: numeros,
    logradouro: dados.logradouro || "",
    bairro: dados.bairro || "",
    cidade: dados.localidade || "",
    uf: dados.uf || ""
  };
}

// Regra da retirada: so para CEP de Maua-SP (decisao do fundador, 13/12/2026)
export const CIDADE_RETIRADA = { cidade: "Mauá", uf: "SP" };
export const NOME_RETIRADA = "Retirada com o vendedor";
export function podeRetirar(endereco) {
  return normalizar(endereco.cidade) === normalizar(CIDADE_RETIRADA.cidade)
    && normalizar(endereco.uf) === normalizar(CIDADE_RETIRADA.uf);
}

// Data e hora de Brasilia no formato 2026-12-13T19:05:00-03:00
export function agoraBrasilia() {
  const texto = new Date().toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return texto.replace(" ", "T") + "-03:00";
}

// Numero do pedido: S + AAMMDD + 4 caracteres (ex.: S261213-4F7K)
export function novoPedidoId() {
  const data = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).replace(/-/g, "").slice(2);
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // sem 0/O/1/I para nao confundir
  let codigo = "";
  for (let i = 0; i < 4; i++) codigo += letras[Math.floor(Math.random() * letras.length)];
  return `S${data}-${codigo}`;
}

// Le o corpo JSON da requisicao com seguranca
export async function lerCorpo(req) {
  try { return await req.json(); } catch { return {}; }
}
