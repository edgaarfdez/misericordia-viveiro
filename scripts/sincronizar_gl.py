#!/usr/bin/env python3
"""Genera la página gallega de Cofradía Manager a partir de la castellana (juegos/cofradia-manager/index.html).

La versión gallega es la misma aplicación, con la cabecera gallega (idioma, título, metadatos, JSON-LD)
y las rutas relativas un nivel más profundas (gl/juegos/cofradia-manager/). Los textos de ambos idiomas
viven en la página castellana, así que la página gallega debe seguir su cuerpo al día.

Uso:
  python3 scripts/sincronizar_gl.py              regenera gl/juegos/cofradia-manager/index.html
  python3 scripts/sincronizar_gl.py --comprobar  falla si la página gallega no coincide con la generada
"""
import base64
import hashlib
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ES = RAIZ / "juegos/cofradia-manager/index.html"
GL = RAIZ / "gl/juegos/cofradia-manager/index.html"


def sha(texto):
    return "sha256-" + base64.b64encode(hashlib.sha256(texto.encode("utf-8")).digest()).decode()


def hashes_csp(texto):
    """Hashes de los bloques ejecutables (<script> sin src y que no sea JSON-LD) y de cada <style>."""
    scripts = [m for m in re.findall(r"<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>", texto, re.S)
               if "ld+json" not in m[0]]
    estilos = re.findall(r"<style[^>]*>(.*?)</style>", texto, re.S)
    return [sha(c) for _, c in scripts], [sha(c) for c in estilos]


def reemplazar_directiva(csp, nombre, hashes):
    m = re.search(rf"{nombre} ([^;]*)", csp)
    tokens = m.group(1).split()
    otros = [t for t in tokens if not t.startswith("'sha256-")]
    nuevo = f"{nombre} " + " ".join([f"'{h}'" for h in hashes] + otros)
    return csp[:m.start()] + nuevo + csp[m.end():]


def generar():
    es = ES.read_text(encoding="utf-8")
    gl = GL.read_text(encoding="utf-8")
    cabeza_gl = gl[: gl.index("<style>")]          # <!DOCTYPE> … cabecera gallega, CSP incluida
    cuerpo_es = es[es.index("<style>"):]           # desde los estilos de la página castellana
    cuerpo = re.sub(r"(?<=[\"'(=\s])\.\./\.\./(?!\.)", "../../../", cuerpo_es)
    nuevo = cabeza_gl + cuerpo
    scripts, estilos = hashes_csp(nuevo)
    csp_m = re.search(r'(Content-Security-Policy" content=")([^"]+)(")', nuevo)
    csp = csp_m.group(2)
    csp = reemplazar_directiva(csp, "script-src", scripts)
    csp = reemplazar_directiva(csp, "style-src", estilos)
    nuevo = nuevo[: csp_m.start(2)] + csp + nuevo[csp_m.end(2):]
    return nuevo


def main():
    texto = generar()
    if "--comprobar" in sys.argv:
        actual = GL.read_text(encoding="utf-8")
        if actual != texto:
            print("✘ la página gallega no coincide con la castellana: ejecuta python3 scripts/sincronizar_gl.py")
            sys.exit(1)
        print("✔ página gallega al día con la castellana")
        return
    GL.write_text(texto, encoding="utf-8")
    print("página gallega regenerada")


if __name__ == "__main__":
    main()
