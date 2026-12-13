/* =====================================================================
   WT3D - FUNCAO "DIAGNOSTICO"   (endereco: /api/diagnostico)
   ---------------------------------------------------------------------
   Confere se as chaves do Netlify estao funcionando, SEM mostrar nenhuma
   chave: so responde "ok" ou o motivo do erro para cada servico.
     - Mercado Pago (MP_ACCESS_TOKEN): consulta a propria conta;
     - Melhor Envio (ME_TOKEN): consulta a propria conta;
     - Planilha (GOOGLE_CLIENT_EMAIL/GOOGLE_PRIVATE_KEY/PLANILHA_ID):
       le os nomes das abas e diz se a aba pedidos_site ja existe.
   ===================================================================== */

import { json, variavel } from "../lib/util.mjs";

async function mercadoPago() {
  const token = variavel("MP_ACCESS_TOKEN");
  if (!token) return { situacao: "faltando", detalhe: "MP_ACCESS_TOKEN não cadastrado" };
  const r = await fetch("https://api.mercadopago.com/users/me", { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return { situacao: "erro", detalhe: `Mercado Pago recusou a chave (código ${r.status})` };
  const conta = await r.json();
  return { situacao: "ok", modo: token.startsWith("TEST-") ? "teste" : "APP_USR", pais: conta.site_id || "" };
}

async function melhorEnvio() {
  const token = variavel("ME_TOKEN");
  const ambiente = variavel("ME_AMBIENTE", "teste");
  if (!token) return { situacao: "faltando", detalhe: "ME_TOKEN não cadastrado", ambiente };
  const base = ambiente === "producao" ? "https://melhorenvio.com.br" : "https://sandbox.melhorenvio.com.br";
  const r = await fetch(`${base}/api/v2/me`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}`, "User-Agent": "WT3D Loja (wt3dbr@gmail.com)" }
  });
  if (!r.ok) return { situacao: "erro", detalhe: `Melhor Envio recusou a chave (código ${r.status}) — confira se o token é do ambiente "${ambiente}"`, ambiente };
  return { situacao: "ok", ambiente };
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
  const [mp, me, pl] = await Promise.allSettled([mercadoPago(), melhorEnvio(), planilha()]);
  const r = (x) => (x.status === "fulfilled" ? x.value : { situacao: "erro", detalhe: String(x.reason).slice(0, 200) });
  return json({ mercado_pago: r(mp), melhor_envio: r(me), planilha: r(pl), site_url: variavel("SITE_URL") });
};

export const config = { path: "/api/diagnostico" };
