/* =====================================================================
   WT3D - FUNCAO "DIAGNOSTICO"   (endereco: /api/diagnostico)
   ---------------------------------------------------------------------
   Confere se as chaves do Netlify estao funcionando, SEM mostrar nenhuma
   chave: so responde "ok" ou o motivo do erro para cada servico.
     - Mercado Pago (MP_ACCESS_TOKEN): consulta a propria conta;
     - Melhor Envio (ME_TOKEN): faz uma cotacao de teste (o token so
       tem a permissao de calcular frete);
     - Planilha (GOOGLE_CLIENT_EMAIL/GOOGLE_PRIVATE_KEY/PLANILHA_ID):
       le os nomes das abas e diz se a aba pedidos_site ja existe;
     - E-mail (EMAIL_PONTE_URL/EMAIL_PONTE_CHAVE): confere se a ponte de
       e-mail (Apps Script no wt3dbr@gmail.com) aceita a chave, sem enviar
       nenhum e-mail, e mostra quantos e-mails ainda podem sair hoje.
   ===================================================================== */

import { json, variavel } from "../lib/util.mjs";

async function mercadoPago() {
  const token = variavel("MP_ACCESS_TOKEN");
  if (!token) return { situacao: "faltando", detalhe: "MP_ACCESS_TOKEN não cadastrado" };
  const r = await fetch("https://api.mercadopago.com/users/me", { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return { situacao: "erro", detalhe: `Mercado Pago recusou a chave (código ${r.status})` };
  const conta = await r.json();
  // Contas de teste do Mercado Pago tem a etiqueta "test_user"
  const teste = token.startsWith("TEST-") || (conta.tags || []).includes("test_user");
  return { situacao: "ok", modo: teste ? "teste" : "producao", pais: conta.site_id || "" };
}

async function melhorEnvio() {
  const ambiente = variavel("ME_AMBIENTE", "teste");
  if (!variavel("ME_TOKEN")) return { situacao: "faltando", detalhe: "ME_TOKEN não cadastrado", ambiente };
  try {
    const { cotarFrete } = await import("../lib/melhorenvio.mjs");
    const pacote = { peso_g: 100, comprimento: 16, largura: 11, altura: 5 };
    const opcoes = await cotarFrete("01310100", [{ codigo: "TESTE", qtd: 1, preco_unit: 20, pacote }]);
    return { situacao: "ok", ambiente, opcoes_de_frete: opcoes.length };
  } catch (e) {
    return { situacao: "erro", ambiente, detalhe: String(e.message || e).slice(0, 200) };
  }
}

async function email() {
  const { emailConfigurado, testarEmail } = await import("../lib/email.mjs");
  if (!emailConfigurado()) return { situacao: "faltando", detalhe: "EMAIL_PONTE_URL / EMAIL_PONTE_CHAVE não cadastrados" };
  try {
    const r = await testarEmail();
    return { situacao: "ok", remetente: r.remetente, emails_restantes_hoje: r.cota_restante };
  } catch (e) {
    return { situacao: "erro", detalhe: String(e.message || e).slice(0, 200) };
  }
}

async function planilha() {
  if (!variavel("GOOGLE_CLIENT_EMAIL") || !variavel("GOOGLE_PRIVATE_KEY")) {
    return { situacao: "faltando", detalhe: "GOOGLE_CLIENT_EMAIL / GOOGLE_PRIVATE_KEY não cadastrados" };
  }
  try {
    // Reaproveita o acesso da biblioteca da planilha (buscarPedido le a aba pedidos_site)
    const { buscarPedido } = await import("../lib/planilha.mjs");
    await buscarPedido("S000000-TEST");
    return { situacao: "ok", aba_pedidos_site: "existe" };
  } catch (e) {
    const msg = String(e.message || e);
    if (msg.includes("Unable to parse range") || msg.includes("400")) return { situacao: "ok", aba_pedidos_site: "ainda não existe (será criada no 1º pedido)" };
    return { situacao: "erro", detalhe: msg.slice(0, 200) };
  }
}

export default async () => {
  const [mp, me, pl, em] = await Promise.allSettled([mercadoPago(), melhorEnvio(), planilha(), email()]);
  const r = (x) => (x.status === "fulfilled" ? x.value : { situacao: "erro", detalhe: String(x.reason).slice(0, 200) });
  return json({ mercado_pago: r(mp), melhor_envio: r(me), planilha: r(pl), email: r(em), site_url: variavel("SITE_URL") });
};

export const config = { path: "/api/diagnostico" };
