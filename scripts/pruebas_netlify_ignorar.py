#!/usr/bin/env python3
"""Pruebas sin conexión de scripts/netlify_ignorar.py."""
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from netlify_ignorar import saltar  # noqa: E402

HOY = date(2026, 12, 16)
ENV = {"CONTEXT": "production", "CACHED_COMMIT_REF": "a", "COMMIT_REF": "b"}


def falso(cambiados, ultimo="2026-12-22"):
    def ejecutar(orden, *args):
        return "\n".join(cambiados) if orden == "diff" else json.dumps({"dias": {"2026-12-16": {}, ultimo: {}}})
    return ejecutar


def roto(*_):
    raise RuntimeError("sin historial")


EV = ["datos/evangelio.json"]
CASOS = [
    ("solo Evangelio y quedan 6 días: no publica", saltar(ENV, HOY, falso(EV)), True),
    ("quedan 2 días: todavía espera", saltar(ENV, HOY, falso(EV, "2026-12-18")), True),
    ("queda 1 día: publica", saltar(ENV, HOY, falso(EV, "2026-12-17")), False),
    ("copia caducada: publica", saltar(ENV, HOY, falso(EV, "2026-12-10")), False),
    ("cambia una noticia: publica", saltar(ENV, HOY, falso(EV + ["datos/noticias.json"])), False),
    ("vista previa: construye", saltar({**ENV, "CONTEXT": "deploy-preview"}, HOY, falso(EV)), False),
    ("publicación a mano (mismo commit): publica", saltar({**ENV, "COMMIT_REF": "a"}, HOY, falso(EV)), False),
    ("sin publicación anterior: publica", saltar({**ENV, "CACHED_COMMIT_REF": ""}, HOY, falso(EV)), False),
    ("git falla: publica", saltar(ENV, HOY, roto), False),
]
fallos = [n for n, obtenido, esperado in CASOS if obtenido != esperado]
for n, obtenido, esperado in CASOS:
    print(("✔ " if obtenido == esperado else "✘ ") + n)
sys.exit(1 if fallos else 0)
