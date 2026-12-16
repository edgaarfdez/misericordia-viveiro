#!/usr/bin/env python3
"""Genera en el paquete los archivos _headers y _redirects de Cloudflare a partir de netlify.toml.

    python3 scripts/cloudflare_archivos.py _site

Una sola fuente de verdad (netlify.toml). Las redirecciones de dominio completo (netlify.app → .com) no existen
en _redirects y se omiten: en Cloudflare serían una «Bulk Redirect».
"""
import sys
import tomllib
from pathlib import Path

destino = Path(sys.argv[1] if len(sys.argv) > 1 else "_site")
conf = tomllib.loads((Path(__file__).resolve().parent.parent / "netlify.toml").read_text(encoding="utf-8"))
cabeceras = "".join(h["for"] + "\n" + "".join(f"  {k}: {v}\n" for k, v in h["values"].items()) for h in conf.get("headers", []))
redirecciones = "".join(f'{r["from"]} {r["to"]} {r["status"]}\n' for r in conf.get("redirects", []) if r["from"].startswith("/"))
(destino / "_headers").write_text(cabeceras, encoding="utf-8")
(destino / "_redirects").write_text(redirecciones, encoding="utf-8")
print(f"_headers: {len(conf.get('headers', []))} reglas · _redirects: {redirecciones.count(chr(10))} reglas")
