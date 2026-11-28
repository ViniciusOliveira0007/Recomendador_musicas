// frontend/src/api.js
const PADRAO = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "" : "http://localhost:8000");

// Só aceita endereços de túnel, para ninguém apontar o site para uma API qualquer
const PERMITIDO = /^https:\/\/[a-z0-9-]+\.(trycloudflare\.com|hf\.space)$/;

function definirApi() {
  try {
    const param = new URLSearchParams(window.location.search).get("api");
    if (param) {
      const url = param.replace(/\/+$/, "");
      if (PERMITIDO.test(url)) sessionStorage.setItem("api_url", url);
    }
    return sessionStorage.getItem("api_url") ?? PADRAO;
  } catch {
    return PADRAO;
  }
}

const API = definirApi(); // vazio = sem servidor: só a demonstração
export const MODO_DEMO = !API;

let demoCache = null;
async function carregarDemo() {
  if (!demoCache) {
    const r = await fetch(`${import.meta.env.BASE_URL}demo.json`);
    demoCache = await r.json();
  }
  return demoCache;
}

export async function consultasDemo() {
  return Object.keys(await carregarDemo());
}

async function buscarDemo(q) {
  const demo = await carregarDemo();
  return demo[q.trim().toLowerCase()] ?? [];
}

async function buscar(rota, params) {
  const url = `${API}${rota}?${new URLSearchParams(params)}`;
  const r = await fetch(url);
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(`Erro ${r.status} na API`);
  return r.json();
}

export async function recomendarPorTexto(q, n = 10) {
  if (!MODO_DEMO) {
    try {
      return await buscar("/recomendar/texto", { q, n });
    } catch (erro) {
      // Servidor fora do ar (PC desligado): tenta a demonstração
      const demo = await buscarDemo(q).catch(() => []);
      if (demo.length) return demo;
      throw erro;
    }
  }
  return buscarDemo(q);
}

export const recomendarPorMusica = (titulo, n = 10) =>
  buscar("/recomendar/musica", { titulo, n });

export async function obterCapa(spotifyId) {
  if (MODO_DEMO) return null;
  const r = await fetch(`${API}/capa/${spotifyId}`);
  if (!r.ok) return null;
  return (await r.json()).url;
}