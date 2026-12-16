#!/usr/bin/env python3
"""Decide si Netlify puede saltarse una publicación (orden «ignore» de netlify.toml).

Cada publicación en producción gasta créditos de Netlify. No se publica cuando lo único que ha cambiado no
altera la web: el Evangelio del robot diario (la página lo lee de GitHub al abrirse), la documentación y las
tareas de GitHub. La copia local del Evangelio, que queda de respaldo, se renueva con la siguiente
publicación ordinaria.

Salida 0 = no publicar; salida 1 = publicar. Ante cualquier duda, se publica.
"""
import os
import subprocess
import sys


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout


def no_publicable(ruta):
    return ruta == "datos/evangelio.json" or ruta.startswith(("docs/", ".github/")) or ("/" not in ruta and ruta.endswith(".md"))


def saltar(entorno, ejecutar=git):
    """True si no hace falta publicar. `entorno` son las variables que define Netlify."""
    anterior, nuevo = entorno.get("CACHED_COMMIT_REF"), entorno.get("COMMIT_REF")
    # Vistas previas (no gastan créditos), primera publicación o «Trigger deploy» a mano: siempre se construye
    if entorno.get("CONTEXT") != "production" or not anterior or not nuevo or anterior == nuevo:
        return False
    try:
        cambiados = ejecutar("diff", "--name-only", "--no-renames", anterior, nuevo).splitlines()
        return bool(cambiados) and all(map(no_publicable, cambiados))
    except Exception:
        return False


if __name__ == "__main__":
    omitir = saltar(os.environ)
    print("Sin publicar: no ha cambiado nada de la web (el Evangelio se lee de GitHub)." if omitir else "Se publica.")
    sys.exit(0 if omitir else 1)
