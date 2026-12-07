#!/usr/bin/env python3
"""Prepara en una carpeta (por defecto _site/) exactamente lo que se publica en GitHub Pages.

    python3 scripts/empaquetar.py [_site]

- Solo entra lo público: páginas generadas, 404, sitemap, robots, imágenes, fuentes, datos/evangelio.json y los PDF de
  documentos/ marcados como publicados en datos/documentos.json (las propuestas de formularios no se publican).
- Quedan fuera scripts/, docs/, plantilla.html, LEEME.md, la Biblia en bruto y el resto de datos/.
- Añade version.json (commit, fecha, huella sha256 del Evangelio, de cada archivo de texto y del paquete entero)
  para verificar después que la web pública sirve exactamente esto y detectar cualquier cambio no autorizado.
- Falla (código 1) si el paquete no es válido: falta algo esencial, hay enlaces simbólicos o es demasiado grande.
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = Path(sys.argv[1] if len(sys.argv) > 1 else RAIZ / "_site").resolve()
CARPETAS = ["img", "fuentes"]
ARCHIVOS = ["index.html", "404.html", "sitemap.xml", "robots.txt", "datos/evangelio.json"]
EXCLUIR_RAIZ = {"scripts", "docs", "datos", "documentos", "img", "fuentes", ".git", ".github", "_site", "node_modules"}
LIMITE = 900 * 1024 * 1024        # muy por debajo del límite de Pages; avisa de algo anómalo

errores = []
if DESTINO == RAIZ or RAIZ in DESTINO.parents and DESTINO.name != "_site":
    sys.exit("destino no permitido")
if DESTINO.exists():
    shutil.rmtree(DESTINO)
DESTINO.mkdir(parents=True)

for a in ARCHIVOS:
    origen = RAIZ / a
    if not origen.is_file():
        errores.append(f"falta {a}")
        continue
    (DESTINO / a).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(origen, DESTINO / a)
for c in CARPETAS:
    shutil.copytree(RAIZ / c, DESTINO / c, symlinks=True, ignore=shutil.ignore_patterns(".*"))   # sin .gitkeep ni otros ocultos
# Documentación oficial: solo los PDF publicados (datos/documentos.json)
DOCUMENTOS = json.loads((RAIZ / "datos" / "documentos.json").read_text(encoding="utf-8"))["documentos"]
for d in DOCUMENTOS:
    if d.get("publicado") is True:
        origen = RAIZ / d["archivo"]
        if not origen.is_file() or origen.is_symlink() or origen.suffix != ".pdf":
            errores.append(f"falta el documento publicado {d['archivo']}")
            continue
        (DESTINO / d["archivo"]).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(origen, DESTINO / d["archivo"])
# Cada carpeta de primer nivel con index.html es una página generada (la-cofradia/, procesion/, noticias/…)
for d in sorted(RAIZ.iterdir()):
    if d.is_dir() and d.name not in EXCLUIR_RAIZ and not d.name.startswith(".") and (d / "index.html").exists():
        shutil.copytree(d, DESTINO / d.name, symlinks=True, ignore=shutil.ignore_patterns(".*"))

ev = (DESTINO / "datos" / "evangelio.json")
huella = hashlib.sha256(ev.read_bytes()).hexdigest() if ev.exists() else None
dias = sorted(json.loads(ev.read_text(encoding="utf-8"))["dias"]) if ev.exists() else []
try:
    commit = subprocess.run(["git", "rev-parse", "HEAD"], cwd=RAIZ, capture_output=True, text=True).stdout.strip() or os.environ.get("GITHUB_SHA", "")
except Exception:
    commit = ""
# Huellas: de cada archivo de texto (páginas, datos, sitemap) y del paquete entero, sin contar version.json
huellas = {str(p.relative_to(DESTINO)): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(DESTINO.rglob("*")) if p.is_file() and not p.is_symlink()}
manifiesto = hashlib.sha256("".join(f"{k}\0{v}\n" for k, v in sorted(huellas.items())).encode()).hexdigest()
textos = {k: v for k, v in huellas.items() if k.rsplit(".", 1)[-1] in ("html", "xml", "txt", "json")}
version = {"commit": commit, "generado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "evangelio_sha256": huella, "evangelio_desde": dias[0] if dias else None, "evangelio_hasta": dias[-1] if dias else None,
           "manifiesto_sha256": manifiesto, "textos": textos,
           # De qué ejecución sale lo publicado (permite comprobar desde fuera que una tarea programada llegó a la web)
           "evento": os.environ.get("GITHUB_EVENT_NAME") or "local", "ejecucion": os.environ.get("GITHUB_RUN_ID") or None,
           "programacion": os.environ.get("PROGRAMACION") or None}
(DESTINO / "version.json").write_text(json.dumps(version, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

total, enlaces = 0, []
for p in DESTINO.rglob("*"):
    if p.is_symlink():
        enlaces.append(str(p.relative_to(DESTINO)))
    elif p.is_file():
        total += p.stat().st_size
if enlaces:
    errores.append(f"enlaces simbólicos no permitidos en Pages: {enlaces[:5]}")
if total > LIMITE:
    errores.append(f"paquete demasiado grande: {total // 1048576} MB")
for prohibido in ["scripts", "docs", "plantilla.html", "LEEME.md", "datos/biblia", "datos/sitio.json"]:
    if (DESTINO / prohibido).exists():
        errores.append(f"no debe publicarse: {prohibido}")
paginas = sorted(str(p.relative_to(DESTINO)) for p in DESTINO.rglob("index.html"))
# Solo tipos de archivo esperados y ningún archivo oculto (.env, .git…)
PERMITIDOS = {"html", "xml", "txt", "json", "jpg", "jpeg", "png", "webp", "woff2"}
PUBLICADOS = {d["archivo"] for d in DOCUMENTOS if d.get("publicado") is True}
for p in DESTINO.rglob("*"):
    r = p.relative_to(DESTINO)
    if any(x.startswith(".") for x in r.parts):
        errores.append(f"archivo oculto no permitido: {r}")
    elif p.is_file() and p.suffix.lower() == ".pdf":
        if str(r) not in PUBLICADOS:
            errores.append(f"PDF no publicado en datos/documentos.json: {r}")
    elif p.is_file() and p.suffix.lower().lstrip(".") not in PERMITIDOS:
        errores.append(f"tipo de archivo no permitido en la web: {r}")
if len(paginas) < 9:
    errores.append(f"faltan páginas: solo {len(paginas)}")

print(f"Paquete en {DESTINO}: {len(paginas)} páginas, {total // 1048576} MB, Evangelio {version['evangelio_desde']} → {version['evangelio_hasta']}, commit {commit[:7]}, manifiesto {manifiesto[:12]}")
if os.environ.get("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"], "a") as f:
        f.write(f"evangelio_sha256={huella}\ncommit={commit}\nmanifiesto={manifiesto}\n")
for e in errores:
    print(f"ERROR: {e}", file=sys.stderr)
sys.exit(1 if errores else 0)
