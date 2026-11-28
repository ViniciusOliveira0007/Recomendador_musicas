"""Gera frontend/public/demo.json com resultados pré-calculados.

Rodar na raiz do projeto:  python -m src.gerar_demo
Precisa de internet (busca as capas no Spotify).
"""
import json
from pathlib import Path

from api.main import buscar_capa, montar_resposta, recomendador
from src.avaliacao_consultas import CONSULTAS

EXTRAS = [
    "romantic love songs",
    "dark and moody electronic",
    "latin dance rhythm",
    "nostalgic 80s sound",
    "acoustic guitar for a rainy day",
    "funky groove",
    "slow songs to fall asleep",
    "energetic pop for the gym",
    "emotional piano ballad",
    "summer beach vibes",
]

SAIDA = Path("frontend/public/demo.json")

consultas = list(dict.fromkeys([*CONSULTAS, *EXTRAS]))
demo = {}
for consulta in consultas:
    itens = montar_resposta(recomendador.por_texto(consulta, 20))
    for item in itens:
        sid = item["spotify_id"]
        item["capa_url"] = buscar_capa(sid) if sid else None
    demo[consulta.lower()] = itens
    print("ok:", consulta)

SAIDA.parent.mkdir(parents=True, exist_ok=True)
SAIDA.write_text(json.dumps(demo, ensure_ascii=False), encoding="utf-8")
print("Gerado:", SAIDA)