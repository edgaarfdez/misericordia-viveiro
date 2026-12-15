#!/usr/bin/env python3
"""Pruebas de la configuración de Netlify (sin conexión): netlify.toml, paquete y flujo de publicación.
Uso: python3 scripts/pruebas_netlify.py [carpeta_del_paquete]   (por defecto _site)"""
import re, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PAQUETE = Path(sys.argv[1] if len(sys.argv) > 1 else RAIZ / "_site")
fallos = []
def ok(c, m):
    print(("✔ " if c else "✘ ") + m)
    if not c: fallos.append(m)

toml = (RAIZ / "netlify.toml").read_text(encoding="utf-8")
ok('command = "node scripts/paginas.mjs && python3 scripts/empaquetar.py _site"' in toml, "netlify.toml: compilación igual que GitHub Pages")
ok('publish = "_site"' in toml, "netlify.toml: publica la carpeta _site")
ok('NODE_VERSION = "22"' in toml and 'PYTHON_VERSION = "3.12"' in toml, "netlify.toml: versiones de Node y Python fijadas")
ok("X-Frame-Options" in toml and "nosniff" in toml, "netlify.toml: cabeceras de seguridad presentes")
ok("Content-Security-Policy" in toml and "frame-ancestors 'none'" in toml, "netlify.toml: frame-ancestors 'none' (la CSP completa va en <meta>)")
ok("youtube" not in toml.lower(), "netlify.toml: sin orígenes de YouTube")
ok("[[redirects]]" not in toml, "netlify.toml: sin redirecciones no aprobadas")
if PAQUETE.is_dir():
    ok((PAQUETE / "404.html").is_file(), "paquete: 404.html presente")
    ok(not (PAQUETE / "juegos").exists(), "paquete: no contiene juegos")
    ok(not any(PAQUETE.rglob("*.mp4")), "paquete: sin vídeos externos")
    ok((PAQUETE / "calendario.ics").is_file() and (PAQUETE / "gl" / "calendario.ics").is_file(), "paquete: calendarios .ics en ES y GL")
else:
    print(f"(paquete {PAQUETE} no existe: se omiten las comprobaciones del paquete)")
wf = (RAIZ / ".github/workflows/publicar.yml").read_text(encoding="utf-8")
ok("NETLIFY_BUILD_HOOK" in wf and "secrets.NETLIFY_BUILD_HOOK" in wf, "flujo: el despliegue en Netlify usa el secreto, no un valor escrito")
ok("github.ref == 'refs/heads/main'" in wf.split("netlify:")[-1], "flujo: el build hook solo se llama desde main")
print("\n" + ("✔ Pruebas de Netlify superadas" if not fallos else f"✘ {len(fallos)} fallo(s)"))
sys.exit(1 if fallos else 0)
