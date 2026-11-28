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

// ---------- Busca aproximada da demonstração ----------

const IGNORAR = new Set([
  "music", "musica", "musicas", "song", "songs", "the", "for", "and", "a", "an",
  "to", "of", "in", "with", "de", "da", "do", "para", "com", "um", "uma", "e",
  "que", "pra",
]);

// Palavras em português (sem acento) e gêneros -> termos usados nas consultas da demo
const SINONIMOS = {
  triste: "sad", tristeza: "sad", melancolica: "sad", melancolico: "sad",
  feliz: "happy", alegre: "happy", animada: "upbeat", animado: "upbeat",
  calma: "calm", calmo: "calm", tranquila: "calm", tranquilo: "calm",
  relaxante: "relaxing", relaxar: "relaxing",
  danca: "dance", dancar: "dance", dancante: "dance", edm: "dance",
  festa: "party", balada: "party", rap: "hip", trap: "hip",
  academia: "gym", treino: "workout", malhar: "workout",
  estudar: "study", estudo: "study", foco: "study",
  dormir: "sleep", sono: "sleep", amor: "love",
  romantica: "romantic", romantico: "romantic",
  verao: "summer", praia: "beach", viagem: "trip", estrada: "road",
  chuva: "rainy", chuvoso: "rainy", violao: "guitar",
  acustico: "acoustic", acustica: "acoustic",
  eletronica: "electronic", eletronico: "electronic",
  pesado: "heavy", metal: "heavy", agressivo: "aggressive", agressiva: "aggressive",
  energetico: "energetic", energetica: "energetic", energia: "energetic",
  lenta: "slow", lento: "slow", nostalgia: "nostalgic", saudade: "nostalgic",
  latino: "latin", ritmo: "rhythm", funk: "funky", emocionante: "emotional",
  "80": "80s",
};

function normalizar(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // tira acentos
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokens(texto) {
  return normalizar(texto)
    .split(" ")
    .filter((t) => t && !IGNORAR.has(t))
    .map((t) => SINONIMOS[t] ?? t);
}

function melhorConsulta(q, chaves) {
  const entrada = new Set(tokens(q));
  let melhor = null;
  let melhorPontos = 0;
  for (const chave of chaves) {
    const alvo = tokens(chave);
    const comuns = alvo.filter((t) => entrada.has(t)).length;
    if (comuns === 0) continue;
    const pontos = comuns + comuns / alvo.length; // desempate: cobre mais da consulta
    if (pontos > melhorPontos) {
      melhor = chave;
      melhorPontos = pontos;
    }
  }
  return melhor;
}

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

let artistasCache = null;
async function carregarArtistas() {
  if (!artistasCache) {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}artistas.json`);
      const bruto = await r.json();
      artistasCache = Object.entries(bruto).map(([nome, itens]) => ({
        chave: normalizar(nome).replace(/^the /, ""),
        itens,
      }));
    } catch {
      artistasCache = []; // sem o arquivo, a busca por banda simplesmente não existe
    }
  }
  return artistasCache;
}

async function buscarDemo(q) {
  const demo = await carregarDemo();
  const exata = q.trim().toLowerCase();

  // 0) consulta idêntica a um exemplo
  if (demo[exata]) return Object.assign([...demo[exata]], { consultaUsada: exata });

  const artistas = await carregarArtistas();
  const consulta = normalizar(q).replace(/^the /, "");

  // 1) nome de artista exato
  const igual = artistas.find((a) => a.chave === consulta);
  if (igual) return Object.assign([...igual.itens], { consultaUsada: exata });

  // 2) palavras parecidas com os exemplos (rock, triste, piano...)
  const chave = melhorConsulta(q, Object.keys(demo));
  if (chave) return Object.assign([...demo[chave]], { consultaUsada: chave });

  // 3) parte do nome de um artista (ex.: "linkin" -> Linkin Park)
  if (consulta.length >= 3 && tokens(q).length > 0) {
    const parecidos = artistas
      .filter((a) => ` ${a.chave} `.includes(` ${consulta} `))
      .sort((x, y) => y.itens.length - x.itens.length);
    if (parecidos.length) {
      const melhor = parecidos[0];
      return Object.assign([...melhor.itens], { consultaUsada: melhor.itens[0].artista });
    }
  }

  return [];
}

// ---------- Chamadas ao servidor ----------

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