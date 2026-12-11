#!/usr/bin/env python3
"""Vista previa jugable de Cofradía Manager 3.0, independiente de la web oficial.

Copia solo lo que el juego carga (página, datos, fuentes, imágenes referenciadas) con la misma estructura de carpetas,
y lo empaqueta en dist/cofradia-manager-vista-previa.zip. Ejecutar: python3 scripts/construir_vista_previa.py
Para jugar: descomprimir y abrir juegos/cofradia-manager/index.html desde un servidor local (python3 -m http.server)."""
import re, shutil, sys, zipfile
from pathlib import Path
RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "dist" / "cofradia-manager-vista-previa"
ZIP = RAIZ / "dist" / "cofradia-manager-vista-previa.zip"
ARCHIVOS = ["juegos/cofradia-manager/index.html", "gl/juegos/cofradia-manager/index.html", "juegos/cofradia-manager/datos.json", "juegos/cofradia-manager/carrera.json", "datos/evangelio.json"]
texto = ""
for a in ARCHIVOS:
    if (RAIZ / a).exists(): texto += (RAIZ / a).read_text(encoding="utf-8", errors="ignore")
    else: print("aviso: falta", a); sys.exit(1)
rutas = set()
for m in re.finditer(r'(?:img/|\.\./\.\./img/|galeria/|fuentes/)[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp|woff2)', texto):
    r = m.group(0).replace("../../", "")
    rutas.add(r if r.startswith(("img/", "fuentes/")) else "img/" + r)
rutas |= {"img/logo.png", "img/cabecera-banner.jpg", "img/v/cabecera-banner-1080.webp", "img/escudo-oficial-320.webp", "img/cabecera.jpg"}
# Variantes responsive: el juego las construye en ejecución desde el mapa IMG (img/v/<foto>-<ancho>.webp)
mapa = re.search(r"const IMG = (\{.*?\});", texto)
if mapa:
    import json
    for foto, (_w, _h, anchos) in json.loads(mapa.group(1)).items():
        base = re.sub(r"\.\w+$", "", foto)
        rutas |= {f"img/v/{base}-{w}.webp" for w in anchos}
else:
    print("aviso: no se encontró el mapa IMG; las variantes responsive no se incluirán"); sys.exit(1)
# El juego pide variantes responsive construidas en ejecución (img/v/galeria/<foto>-<ancho>.webp): se incluyen todas
rutas |= {str(f.relative_to(RAIZ)) for f in (RAIZ / "img/v/galeria").glob("*.webp")} if (RAIZ / "img/v/galeria").exists() else set()
rutas |= {str(f.relative_to(RAIZ)) for f in (RAIZ / "img/galeria").glob("*.jpg")}
rutas = {r for r in rutas if (RAIZ / r).exists()}
if SALIDA.exists(): shutil.rmtree(SALIDA)
for a in ARCHIVOS + sorted(rutas):
    if (RAIZ / a).exists():
        d = SALIDA / a; d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(RAIZ / a, d)
for f in (RAIZ / "fuentes").glob("*.woff2"):
    d = SALIDA / "fuentes" / f.name; d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(f, d)
# Entrada y página de error mínimas (sin la web oficial)
(SALIDA / "index.html").write_text('<!doctype html><html lang="es"><meta charset="utf-8"><title>Cofradía Manager 3.0 · Vista previa</title><meta http-equiv="refresh" content="0; url=juegos/cofradia-manager/"><a href="juegos/cofradia-manager/">Jugar · Cofradía Manager 3.0</a>\n', encoding="utf-8")
(SALIDA / "404.html").write_text('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="robots" content="noindex"><title>No encontrada</title><p>Página no encontrada. <a href="../">Volver</a></p>\n', encoding="utf-8")
ZIP.parent.mkdir(parents=True, exist_ok=True)
if ZIP.exists(): ZIP.unlink()
with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(SALIDA.rglob("*")):
        if f.is_file(): z.write(f, f.relative_to(SALIDA))
print(f"ok: {len(rutas)} imágenes · {ZIP.stat().st_size // 1024} KiB ·", ZIP)
