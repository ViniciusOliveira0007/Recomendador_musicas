"""Gera frontend/public/artistas.json: músicas de cada artista, para a busca
por banda na demonstração (sem servidor).

Rodar na raiz do projeto:  python -m src.gerar_artistas
Precisa de internet (busca as capas no Spotify). Leva alguns minutos.
"""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

from api.main import EMOJI, buscar_capa, classificar_humor, recomendador

POR_ARTISTA = 10
SAIDA = Path("frontend/public/artistas.json")

df = recomendador.df.drop_duplicates(["track_name", "track_artist"])
df = df.sort_values("track_popularity", ascending=False)

artistas = {}
for nome, grupo in df.groupby(df["track_artist"].str.lower(), sort=False):
    itens = []
    for _, linha in grupo.head(POR_ARTISTA).iterrows():
        humor = classificar_humor(linha["valence"], linha["energy"])
        titulo, artista = linha["track_name"], linha["track_artist"]
        sid = linha.get("track_id")
        item = {
            "titulo": titulo,
            "artista": artista,
            "genero": linha.get("playlist_genre", ""),
            "humor": humor,
            "capa": EMOJI[humor],
            "spotify_id": sid if isinstance(sid, str) else None,
        }
        if not item["spotify_id"]:
            item["link"] = f"https://open.spotify.com/search/{quote(f'{titulo} {artista}')}"
        itens.append(item)
    artistas[nome] = itens

todos = [i for itens in artistas.values() for i in itens if i["spotify_id"]]
print(f"{len(artistas)} artistas, buscando {len(todos)} capas...")


def pegar(item):
    item["capa_url"] = buscar_capa(item["spotify_id"])


with ThreadPoolExecutor(max_workers=8) as pool:
    for n, _ in enumerate(pool.map(pegar, todos), start=1):
        if n % 250 == 0:
            print(f"  {n}/{len(todos)}")

com_capa = sum(1 for i in todos if i.get("capa_url"))
print(f"Capas encontradas: {com_capa}/{len(todos)}")

SAIDA.parent.mkdir(parents=True, exist_ok=True)
SAIDA.write_text(
    json.dumps(artistas, ensure_ascii=False, separators=(",", ":")),
    encoding="utf-8",
)
print("Gerado:", SAIDA, f"({SAIDA.stat().st_size / 1e6:.1f} MB)")