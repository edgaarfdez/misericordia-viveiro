#!/usr/bin/env python3
"""Compilación PÚBLICA candidata de la carrera V3: sin fixtures-dev.js, sin modo de pruebas y sin el gancho window.__v3. No publica nada: genera dist/manager-v3-publico/."""
import os, re, shutil, sys
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); dev = os.path.join(raiz, "scripts/v3-dev"); out = os.path.join(raiz, "dist/manager-v3-publico")
shutil.rmtree(out, ignore_errors=True); os.makedirs(out + "/secciones/juegos")
html = open(os.path.join(dev, "index.html"), encoding="utf-8").read()
html = re.sub(r'<script src="fixtures-dev.js"></script>\n?', "", html)
for src in re.findall(r'<script src="\.\./\.\./secciones/juegos/([^"]+)"', html): shutil.copy(os.path.join(raiz, "secciones/juegos", src), out + "/secciones/juegos/" + src)
html = html.replace("../../secciones/juegos/", "secciones/juegos/")
open(out + "/index.html", "w", encoding="utf-8").write(html)
for f in ("app.js", "app.css"): shutil.copy(os.path.join(dev, f), out + "/" + f)
os.makedirs(out + "/datos"); shutil.copy(os.path.join(raiz, "scripts/datos-prueba/procesion/recorrido-repositorio.json"), out + "/datos/recorrido.json")
shutil.copy(os.path.join(raiz, "scripts/datos-prueba/datos-v2.json"), out + "/datos/v2.json")
malo = [f for f in os.listdir(out) if "fixture" in f.lower()]
assert not malo and "fixtures-dev" not in html, malo
print("compilación pública en", out, "·", len(os.listdir(out + "/secciones/juegos")), "módulos")
