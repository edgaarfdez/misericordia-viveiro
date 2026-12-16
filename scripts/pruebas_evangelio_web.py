#!/usr/bin/env python3
"""Pruebas en navegador de cómo la página obtiene el Evangelio: fuente remota, respaldo y copia local.

    python3 scripts/pruebas_evangelio_web.py [_site]
"""
import json
import re
import sys
import threading
import functools
import http.server
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

SITIO = Path(sys.argv[1] if len(sys.argv) > 1 else "_site").resolve()
PRINCIPAL = "https://edgaarfdez.github.io/misericordia-viveiro/datos/evangelio.json"
RESPALDO = "https://raw.githubusercontent.com/edgaarfdez/misericordia-viveiro/main/datos/evangelio.json"
HOY = datetime.now(ZoneInfo("Europe/Madrid")).date()
fallos = []


def datos(cita, desplazamiento=0):
    dia = (HOY + timedelta(days=desplazamiento)).isoformat()
    return {"texto": "t", "dias": {dia: {"cita": cita, "liturgia": "", "texto": ["Texto de " + cita]}}}


class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def responder(valor):
    def manejar(ruta):
        if valor is None:
            ruta.abort()
        elif isinstance(valor, int):
            ruta.fulfill(status=valor, body="error", headers={"Access-Control-Allow-Origin": "*"})
        else:
            cuerpo = valor if isinstance(valor, str) else json.dumps(valor)
            ruta.fulfill(status=200, body=cuerpo, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"})
    return manejar


def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Silencioso, directory=str(SITIO)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/"
    local_hoy, local_vieja = datos("LOCAL"), datos("LOCAL-VIEJA", -9)
    casos = [
        ("la fuente principal manda", datos("REMOTA"), datos("RESPALDO"), local_hoy, "REMOTA"),
        ("principal caída: se usa el respaldo", 500, datos("RESPALDO"), local_hoy, "RESPALDO"),
        ("sin red externa: copia local", None, None, local_hoy, "LOCAL"),
        ("respuesta que no es JSON: copia local", "<html>", "<html>", local_hoy, "LOCAL"),
        ("JSON con forma incorrecta: copia local", {"dias": {HOY.isoformat(): {"cita": 7}}}, {"dias": []}, local_hoy, "LOCAL"),
        ("remota atrasada y local al día: gana la local", datos("ATRASADA", -3), 404, local_hoy, "LOCAL"),
        ("local caducada y remota al día", datos("REMOTA"), None, local_vieja, "REMOTA"),
        ("todo atrasado: último disponible con aviso", None, None, local_vieja, "LOCAL-VIEJA"),
        ("texto hostil: se pinta como texto", datos('<img src=x onerror="window.__xss=1">'), None, local_hoy, "<img"),
    ]
    with sync_playwright() as p:
        br = p.chromium.launch()
        for nombre, principal, respaldo, local, esperado in casos:
            ctx = br.new_context()
            ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
            ctx.route(re.compile(re.escape(PRINCIPAL)), responder(principal))
            ctx.route(re.compile(re.escape(RESPALDO)), responder(respaldo))
            ctx.route(re.compile(r"^http://127\.0\.0\.1:\d+/datos/evangelio\.json"), responder(local))
            pg = ctx.new_page()
            errores = []
            pg.on("pageerror", lambda e: errores.append(str(e)))
            pg.on("console", lambda m: errores.append(m.text) if "Content Security Policy" in m.text else None)
            pg.goto(base, wait_until="networkidle")
            pg.wait_for_timeout(300)
            cita = pg.locator("#evCita").inner_text()
            aviso = pg.locator("#evAviso").is_visible()
            bien = cita.startswith(esperado) and not errores and not pg.evaluate("window.__xss")
            if esperado == "LOCAL-VIEJA":
                bien = bien and aviso
            print(("✔ " if bien else "✘ ") + nombre + ("" if bien else f" (salió «{cita[:40]}», errores {errores[:2]})"))
            if not bien:
                fallos.append(nombre)
            ctx.close()
        br.close()
    srv.shutdown()
    print("✔ Evangelio en la página: todo correcto" if not fallos else f"✘ {len(fallos)} fallo(s)")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
