#!/usr/bin/env python3
"""Pruebas sin conexión de scripts/netlify_ignorar.py."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from netlify_ignorar import saltar  # noqa: E402

ENV = {"CONTEXT": "production", "CACHED_COMMIT_REF": "a", "COMMIT_REF": "b"}


def falso(cambiados):
    def ejecutar(orden, *args):
        return "\n".join(cambiados)
    return ejecutar


def roto(*_):
    raise RuntimeError("sin historial")


EV = ["datos/evangelio.json"]
CASOS = [
    ("solo el Evangelio: no publica", saltar(ENV, falso(EV)), True),
    ("solo documentación y tareas de GitHub: no publica", saltar(ENV, falso(EV + ["docs/mantenimiento.md", "LEEME.md", ".github/workflows/publicar.yml"])), True),
    ("cambia una noticia: publica", saltar(ENV, falso(EV + ["datos/noticias.json"])), False),
    ("cambia la plantilla: publica", saltar(ENV, falso(["plantilla.html"])), False),
    ("cambia la configuración de Netlify: publica", saltar(ENV, falso(["netlify.toml"])), False),
    ("sin archivos cambiados: publica", saltar(ENV, falso([])), False),
    ("vista previa: construye", saltar({**ENV, "CONTEXT": "deploy-preview"}, falso(EV)), False),
    ("publicación a mano (mismo commit): publica", saltar({**ENV, "COMMIT_REF": "a"}, falso(EV)), False),
    ("sin publicación anterior: publica", saltar({**ENV, "CACHED_COMMIT_REF": ""}, falso(EV)), False),
    ("git falla: publica", saltar(ENV, roto), False),
]
fallos = [n for n, obtenido, esperado in CASOS if obtenido != esperado]
for n, obtenido, esperado in CASOS:
    print(("✔ " if obtenido == esperado else "✘ ") + n)
sys.exit(1 if fallos else 0)
