#!/usr/bin/env python3
"""Recorta la fuente de texto (Source Serif 4, variable) a los pesos que usa la web: 400 a 700.

La original (de @fontsource-variable/source-serif-4, subconjunto latino) trae de 200 a 900 y pesa 51 KB;
la recortada pesa 35 KB y dibuja exactamente igual en 400, 600 y 700, los únicos pesos que usa la web.

La licencia SIL OFL 1.1 de Source Serif reserva el nombre «Source» (Reserved Font Name): una versión
modificada no puede llamarse así. Por eso la recortada se llama «Serif Misericordia» (también en el CSS).

Uso (solo si cambia la original):  pip install fonttools brotli  y  python3 scripts/fuentes.py
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / "fuentes-origen/source-serif-4-latin-wght-normal.woff2"
DESTINO = RAIZ / "fuentes/serif-misericordia-latin-wght-400-700.woff2"
NOMBRE = "Serif Misericordia"

f = instancer.instantiateVariableFont(TTFont(ORIGEN), {"wght": (400, 700)}, updateFontNames=False)
for r in f["name"].names:   # nombres de la familia: sin el nombre reservado «Source»
    if r.nameID in (1, 16, 21): r.string = NOMBRE
    elif r.nameID in (3, 4): r.string = NOMBRE + " Regular"
    elif r.nameID in (6, 20): r.string = NOMBRE.replace(" ", "") + "-Regular"
    elif r.nameID == 25: r.string = NOMBRE.replace(" ", "")
f.flavor = "woff2"
f.save(DESTINO)
print(f"{DESTINO.name}: {DESTINO.stat().st_size} bytes (original {ORIGEN.stat().st_size})")
