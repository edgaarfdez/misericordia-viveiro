#!/usr/bin/env python3
"""Comprueba que responden los enlaces externos de las páginas publicadas.

    python3 scripts/comprobar_enlaces_externos.py [_site]

Falla solo con respuestas que indican un enlace roto (404, 410, dominio inexistente…). Muchos sitios rechazan
a los robots (403, 429, 999): se anotan como «revisar a mano».
"""
import re
import sys
import urllib.error
import urllib.request
from html import unescape
from pathlib import Path

sitio = Path(sys.argv[1] if len(sys.argv) > 1 else "_site")
enlaces = {}
for f in sitio.rglob("*.html"):
    for u in re.findall(r'<a\b[^>]*?\bhref="(https?://[^"]+)"', f.read_text(encoding="utf-8")):
        u = unescape(u)
        if not u.startswith("https://misericordiaviveiro.com/"):
            enlaces.setdefault(u, str(f.relative_to(sitio)))
rotos, dudosos = [], []
for u, pagina in sorted(enlaces.items()):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (comprobador de enlaces)"}), timeout=30) as r:
            print(f"✔ {r.status} {u}")
    except urllib.error.HTTPError as e:
        (rotos if e.code in (404, 410) else dudosos).append(f"{e.code} {u} (en {pagina})")
    except Exception as e:
        rotos.append(f"sin respuesta {u} (en {pagina}): {e}")
for x in dudosos:
    print(f"::warning::revisar a mano: {x}")
for x in rotos:
    print(f"::error::enlace roto: {x}")
print(f"{len(enlaces)} enlaces externos: {len(rotos)} rotos, {len(dudosos)} a revisar a mano")
sys.exit(1 if rotos else 0)
