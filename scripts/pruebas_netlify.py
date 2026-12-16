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
ok('command = "node scripts/paginas.mjs && python3 scripts/empaquetar.py _site && ' in toml, "netlify.toml: compilación igual que GitHub Pages")
for prueba in ("comprobar.py --sitio _site --sin-navegador", "pruebas_netlify.py _site", "pruebas_netlify_ignorar.py", "pruebas_calendario.test.mjs", "pruebas_evangelio.py"):
    ok(prueba in re.search(r'^\s*command = "(.*)"$', toml, re.M).group(1), f"netlify.toml: no publica si falla {prueba}")
ok('publish = "_site"' in toml, "netlify.toml: publica la carpeta _site")
ok('NODE_VERSION = "22"' in toml and 'PYTHON_VERSION = "3.12"' in toml, "netlify.toml: versiones de Node y Python fijadas")
ok("X-Frame-Options" in toml and "nosniff" in toml, "netlify.toml: cabeceras de seguridad presentes")
ok("Content-Security-Policy" in toml and "frame-ancestors 'none'" in toml, "netlify.toml: frame-ancestors 'none' (la CSP completa va en <meta>)")
ok("youtube" not in toml.lower(), "netlify.toml: sin orígenes de YouTube")
import tomllib
reglas = tomllib.loads(toml).get("redirects", [])
ok(len(reglas) == len({r["from"] for r in reglas}) and all(r["status"] == 301 for r in reglas), "redirecciones: 301 y sin orígenes repetidos")
ok(all(r["to"] not in ("/", "https://misericordiaviveiro.com/") for r in reglas), "redirecciones: ninguna manda a Inicio")
ok('ignore = "python3 scripts/netlify_ignorar.py"' in toml, "netlify.toml: omite publicaciones que solo gastarían créditos")
if PAQUETE.is_dir():
    for r in reglas:
        if not r["to"].startswith("/"):
            continue
        ruta, _, ancla = r["to"].partition("#")
        f = PAQUETE / ruta.lstrip("/") / ("index.html" if ruta.endswith("/") else "")
        ok(f.is_file() and (not ancla or f'id="{ancla}"' in f.read_text(encoding="utf-8")), f"redirección {r['from']} → {r['to']}: el destino existe")
if PAQUETE.is_dir():
    ok((PAQUETE / "404.html").is_file(), "paquete: 404.html presente")
    ok(not (PAQUETE / "juegos").exists(), "paquete: no contiene juegos")
    ok(not any(PAQUETE.rglob("*.mp4")), "paquete: sin vídeos externos")
    ok((PAQUETE / "calendario.ics").is_file() and (PAQUETE / "gl" / "calendario.ics").is_file(), "paquete: calendarios .ics en ES y GL")
else:
    print(f"(paquete {PAQUETE} no existe: se omiten las comprobaciones del paquete)")
wf = (RAIZ / ".github/workflows/publicar.yml").read_text(encoding="utf-8")
ok("NETLIFY" not in wf and "secrets." not in wf, "flujo: GitHub no usa secretos ni llama a Netlify; Netlify despliega solo por su integración con main")
ok("build hook" not in toml.lower() and "build_hook" not in toml.lower(), "netlify.toml: sin enlaces de build hook")
print("\n" + ("✔ Pruebas de Netlify superadas" if not fallos else f"✘ {len(fallos)} fallo(s)"))
sys.exit(1 if fallos else 0)
