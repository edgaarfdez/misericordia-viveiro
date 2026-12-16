#!/usr/bin/env python3
"""Decide si Netlify puede saltarse una publicación (orden «ignore» de netlify.toml).

Cada publicación en producción gasta créditos de Netlify y el robot del Evangelio guarda un cambio casi a
diario. La página elige en el navegador el día que toca entre los que trae datos/evangelio.json, así que
basta con volver a publicar cuando a la copia publicada se le acaban los días.

Salida 0 = no publicar; salida 1 = publicar. Ante cualquier duda, se publica.
"""
import json
import os
import subprocess
import sys
from datetime import date, datetime
from zoneinfo import ZoneInfo

DATOS = "datos/evangelio.json"
MARGEN = 2   # días futuros que debe conservar la copia publicada para poder esperar


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout


def saltar(entorno, hoy, ejecutar=git):
    """True si no hace falta publicar. `entorno` son las variables que define Netlify."""
    anterior, nuevo = entorno.get("CACHED_COMMIT_REF"), entorno.get("COMMIT_REF")
    # Vistas previas (no gastan créditos), primera publicación o «Trigger deploy» a mano: siempre se construye
    if entorno.get("CONTEXT") != "production" or not anterior or not nuevo or anterior == nuevo:
        return False
    try:
        cambiados = ejecutar("diff", "--name-only", anterior, nuevo).split()
        if cambiados != [DATOS]:
            return False
        ultimo = max(json.loads(ejecutar("show", f"{anterior}:{DATOS}"))["dias"])
        return (date.fromisoformat(ultimo) - hoy).days >= MARGEN
    except Exception:
        return False


if __name__ == "__main__":
    omitir = saltar(os.environ, datetime.now(ZoneInfo("Europe/Madrid")).date())
    print("Sin publicar: la copia publicada del Evangelio aún tiene días de margen." if omitir else "Se publica.")
    sys.exit(0 if omitir else 1)
