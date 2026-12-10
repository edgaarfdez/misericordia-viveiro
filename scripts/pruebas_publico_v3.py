#!/usr/bin/env python3
"""Pruebas de la compilación PÚBLICA candidata (dist/manager-v3-publico): sin fixtures, sin modo de pruebas, sin gancho de depuración; carrera normal jugable, guardado y reanudación, ES/GL, sin red externa."""
import json, http.server, threading, socketserver, sys, os, functools, re
from playwright.sync_api import sync_playwright
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITIO = os.environ.get("SITIO")   # carpeta del sitio generado (_site); si no, la compilación aparte dist/manager-v3-publico
RAIZ = os.path.join(BASE, SITIO) if SITIO else os.path.join(BASE, "dist/manager-v3-publico")
RUTA = os.environ.get("RUTA", "juegos/manager/" if SITIO else "index.html")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=RAIZ))
# Como GitHub Pages: HTTPS (la CSP lleva upgrade-insecure-requests y WebKit también lo aplica a 127.0.0.1). Certificado local temporal.
import ssl, subprocess, tempfile
_d = tempfile.mkdtemp(); subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", _d + "/k.pem", "-out", _d + "/c.pem", "-days", "1", "-subj", "/CN=127.0.0.1"], check=True, capture_output=True)
_cx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); _cx.load_cert_chain(_d + "/c.pem", _d + "/k.pem"); srv.socket = _cx.wrap_socket(srv.socket, server_side=True); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = f"https://127.0.0.1:{PORT}/{RUTA}"; res = []
def prueba(i, d, f):
    try: f(); res.append((i, True)); print(f"✔ {i}  {d}")
    except Exception as e: res.append((i, False)); print(f"✘ {i}  {d}\n    {str(e)[:400]}")
def ok(c, m="falló"):
    if not c: raise AssertionError(m)
with sync_playwright() as pw:
    b = getattr(pw, os.environ.get("NAVEGADOR", "chromium")).launch(); _nc = b.new_context; b.new_context = lambda **k: _nc(**dict({"ignore_https_errors": True}, **k)); ctx = b.new_context(viewport={"width": 1280, "height": 800}); pg = ctx.new_page(); errs = []; ext = []
    pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("response", lambda r: print("   404:", r.url) if r.status == 404 else None); pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith(f"https://127.0.0.1:{PORT}") and not r.url.startswith("data:") else None)
    pg.goto(URL); pg.wait_for_selector("body[data-listo]")
    def t1():
        tx = pg.inner_text("body"); ok(pg.query_selector("#btn-pruebas") is None and "FIXTURE" not in tx and "pruebas" not in tx.lower(), "sin modo de pruebas en la portada: " + tx[:200])
        ok(pg.evaluate("typeof window.FIXTURES_V3") == "undefined" and pg.evaluate("typeof window.__v3") == "undefined", "sin fixtures ni gancho de depuración")
        ok(not [f for f in os.listdir(RAIZ) if "fixture" in f.lower()], "el artefacto no contiene archivos fixture")
    prueba("PUB-01", "portada pública sin modo de pruebas, sin fixtures y sin depuración", t1)
    def t2():
        pg.wait_for_selector("#btn-nueva:not([disabled])"); pg.click("#btn-nueva"); pg.wait_for_selector("#cab-avanzar-semana")
        for i in range(8):
            pg.click("#cab-avanzar-semana")
            if pg.query_selector("li.evento"): break
        tx = pg.inner_text("body"); ok("FIXTURE" not in tx and "undefined" not in tx and "[object" not in tx, "carrera normal sin textos de prueba")
        for d in ["economia", "patrimonio", "instalaciones", "tienda", "agenda", "trayectoria"]:
            pg.click("#nav-" + d); t = pg.inner_text("body"); ok("FIXTURE" not in t and "undefined" not in t, d)
        pg.click("#nav-instalaciones"); ok("Local" in pg.inner_text("main") or "local" in pg.inner_text("main"), "obras reales en la carrera normal")
    prueba("PUB-02", "carrera normal jugable: avanza semanas y recorre los destinos sin datos de prueba", t2)
    def t3():
        pg.reload(); pg.wait_for_selector("body[data-listo]"); pg.wait_for_selector("#btn-continuar:not([disabled])"); pg.click("#btn-continuar"); pg.wait_for_selector("#cab-avanzar-semana"); ok(True)
        pg.click("#nav-inicio"); pg.select_option("#aj-idioma", "gl"); ok("Confrades" in pg.inner_text("#cab-cofrades"), "GL"); pg.select_option("#aj-idioma", "es")
    prueba("PUB-03", "guardado y reanudación tras recargar; ES/GL", t3)
    def t4():
        ok(not ext, "sin peticiones externas: " + str(ext[:3])); ok(not [e for e in errs if "favicon" not in e], "sin errores de consola: " + str(errs[:3]))
    prueba("PUB-04", "sin red externa ni errores de consola", t4)
    def t5():
        orig = open(os.path.join(BASE, "scripts/datos-prueba/carrera-2029-post.json"), encoding="utf-8").read(); pg2 = ctx.new_page(); pg2.goto(URL); pg2.wait_for_selector("body[data-listo]")
        pg2.evaluate("(t) => { localStorage.removeItem('misericordia-manager-v3:carrera:actual'); localStorage.setItem('misericordia-manager-v2', JSON.stringify({ranuras:[{texto:t},null,null],auto:false})); }", orig)
        pg2.click("#btn-migrar"); pg2.click("#btn-buscar-v2"); pg2.wait_for_selector("#mig-lista .mig-crear"); ok("633" in pg2.inner_text("#mig-lista"), "partida 2.0 detectada en la compilación pública")
        pg2.click(".mig-crear"); pg2.locator("dialog button:has-text('Confirmar')").click(); pg2.wait_for_selector("#cab-avanzar-semana"); ok("633" in pg2.inner_text("#cab-cofrades"), "carrera V3 con los 633 hermanos")
        for i in range(3): pg2.click("#cab-avanzar-semana")
        ok("FIXTURE" not in pg2.inner_text("body"), "sin textos de prueba")
    prueba("PUB-05", "migración desde el almacén 2.0 en la compilación pública", t5)
    def t6():
        c = b.new_context(viewport={"width": 1280, "height": 800}); p = c.new_page(); er = []; p.on("pageerror", lambda e: er.append(str(e))); p.goto(URL); p.wait_for_selector("body[data-listo]")
        p.click("#btn-nueva"); p.wait_for_selector("#cab-avanzar-semana"); p.click("#cab-avanzar-semana"); p.wait_for_timeout(200)
        ok("desarrollo" not in p.inner_text("body").lower() and p.query_selector("#btn-repetir") is None, "sin textos ni botones de desarrollo")
        p.click("#herr summary"); p.click("#btn-exportar"); tx = p.input_value("#ta-export"); ok(tx.startswith("{") and '"schemaVersion":3' in tx, "exporta el estado V3")
        ok(p.get_attribute("#a-export", "href").startswith("blob:"), "archivo descargable")
        c2 = b.new_context(); p2 = c2.new_page(); p2.goto(URL); p2.wait_for_selector("body[data-listo]"); p2.click("#btn-nueva"); p2.wait_for_selector("#cab-avanzar-semana")
        p2.click("#herr summary"); p2.fill("#ta-import", tx); p2.click("#btn-importar"); ok("Importada" in p2.inner_text("#res-import"), p2.inner_text("#res-import"))
        p2.click("#btn-jugar-importada"); p2.locator("dialog button:has-text('Confirmar')").click(); p2.wait_for_timeout(300)
        a = json.loads(tx); bb = json.loads(p2.evaluate("(()=>{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/:carrera:actual$/.test(k))return localStorage.getItem(k)}})()"))
        ok(a["checksum"] == bb["checksum"] and a["careerId"] == bb["careerId"], "la partida importada es la carrera activa, idéntica")
        ok(any(k.endswith(":respaldo:actual") for k in p2.evaluate("Object.keys(localStorage)")), "la carrera anterior queda como respaldo")
        p2.reload(); p2.wait_for_selector("body[data-listo]"); ok(not er, str(er)); c.close(); c2.close()
    prueba("PUB-06", "exportar la partida, importarla en otro navegador, jugarla y conservar la anterior como respaldo", t6)
    def t7():
        c = b.new_context(viewport={"width": 390, "height": 844}); p = c.new_page(); er = []; p.on("pageerror", lambda e: er.append(str(e))); p.goto(URL); p.wait_for_selector("body[data-listo]")
        p.click("#btn-nueva"); p.wait_for_selector("#cab-avanzar-semana")
        p.click("#nav-cofradia"); p.fill("#in-cuota", "30"); tx = p.inner_text("#prev-cuota"); ok("rades" in tx.lower() and ": -" in tx, "la cuota alta muestra pérdida de cofrades: " + tx[:120])
        p.click("#nav-tienda"); ok(p.locator("#btn-encargo").count() == 1 and "€" in p.inner_text("#enc-res"), "encargo personalizado con presupuesto")
        p.select_option("#enc-bor", "realce"); ok("40" in p.inner_text("#enc-res"), "el bordado en realce cambia el plazo")
        ok(p.locator("[id^='art-manto-sim-']").count() == 5 and p.locator("[id^='art-enc-manto']").count() == 0, "5 mantos simulados en la tienda; combinaciones solo vía encargo")
        p.click("#nav-agenda"); ok(p.locator("#act-tres-gracias").count() == 1 and p.locator("#act-requiem").count() == 1 and p.locator("#act-campana-captacion").count() == 1, "cultos y campaña en Agenda")
        ok(p.input_value("#f-tres-gracias") == "2027-03-05" and p.input_value("#f-requiem") == "2027-11-06", "fechas previstas rellenadas")
        ok(p.locator("#extra-aniversario-25").count() == 1 and p.locator("#btn-extra-aniversario-25").is_disabled(), "procesión extraordinaria visible, bloqueada fuera de 2031")
        p.click("#btn-prog-tres-gracias"); p.locator("dialog button:has-text('Confirmar')").click(); p.wait_for_timeout(200); ok("tres-gracias@2027-03-05" in p.inner_text("main"), "Tres Gracias programadas")
        ok(not er, str(er)); c.close()
    prueba("PUB-07", "novedades 3.0 en la interfaz: previsión de cuota, encargo de manto, mantos, cultos con fecha prevista, campaña y extraordinaria", t7)
    b.close()
srv.shutdown(); f = [i for i, o in res if not o]; print(f"\n{len(res)-len(f)}/{len(res)} pruebas de compilación pública correctas"); sys.exit(1 if f else 0)
