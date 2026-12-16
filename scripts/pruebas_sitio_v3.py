#!/usr/bin/env python3
"""Pruebas del Manager 3.0 en el sitio GENERADO (_site): navegación real ES/GL, enlaces del menú, anchos 320/360/768/1280, texto 200 %,
teclado/foco, claro/oscuro, movimiento reducido, axe-core, errores de consola y regresión de las demás páginas. Uso: python3 scripts/pruebas_sitio_v3.py"""
import http.server, threading, socketserver, functools, os, sys
from playwright.sync_api import sync_playwright
NAVEGADOR = os.environ.get("NAVEGADOR", "chromium")   # chromium, firefox o webkit
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); RAIZ = os.path.join(BASE, os.environ.get("SITIO", "_site")); AXE = os.environ.get("AXE", "/tmp/axe/node_modules/axe-core/axe.min.js")   # SITIO=_dev para el sitio interno con juegos
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=RAIZ))
# Como GitHub Pages: HTTPS (la CSP lleva upgrade-insecure-requests y WebKit también lo aplica a 127.0.0.1). Certificado local temporal.
import ssl, subprocess, tempfile
_d = tempfile.mkdtemp(); subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", _d + "/k.pem", "-out", _d + "/c.pem", "-days", "1", "-subj", "/CN=127.0.0.1"], check=True, capture_output=True)
_cx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); _cx.load_cert_chain(_d + "/c.pem", _d + "/k.pem"); srv.socket = _cx.wrap_socket(srv.socket, server_side=True); P = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start(); U = f"https://127.0.0.1:{P}/"
# Firefox: status=2152398850 es NS_BINDING_ABORTED (descarga de fuente cancelada al cambiar de página); no es un fallo
res = []
ultimo = [""]
# Errores de consola propios: los que vienen de este sitio. Los de terceros (el vídeo de YouTube de la portada, fuera del Manager) no cuentan;
# las páginas del Manager no cargan nada de fuera (CSP connect-src/img-src 'self'), así que ahí no se descarta nada.
def propio(m):
    u = (m.location or {}).get("url") or ""
    return not u or u.startswith(U)
def prueba(i, d, f):
    try: f(); res.append(True); print(f"✔ {i}  {d}")
    except Exception as e: res.append(False); ultimo[0] = str(e)[:900]; print(f"✘ {i}  {d}\n    {str(e)[:500]}")
    if res and not res[-1] and os.environ.get("GITHUB_ACTIONS"): print(f"::error::{NAVEGADOR} {i}: {d} — " + ultimo[0].replace("%", "%25").replace("\r", " ").replace("\n", " "))
def ok(c, m="falló"):
    if not c: raise AssertionError(m)
with sync_playwright() as pw:
    nav = getattr(pw, NAVEGADOR).launch(); _nc = nav.new_context; nav.new_context = lambda **k: _nc(**dict({"ignore_https_errors": True}, **k)); print("Navegador:", NAVEGADOR, nav.version)
    def nueva(**k):
        c = nav.new_context(**k)
        # La fuente diaria del Evangelio está en GitHub: aquí se simula para que la prueba no dependa de la red
        for remota in ("https://edgaarfdez.github.io/**/evangelio.json", "https://raw.githubusercontent.com/**/evangelio.json"):
            c.route(remota, lambda r: r.fulfill(status=200, body='{"dias":{}}', content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}))
        p = c.new_page(); errs = []; p.on("console", lambda m: errs.append(m.text) if m.type == "error" and propio(m) and not ("youtube" in m.text and "postMessage" in m.text) and not ("downloadable font" in m.text and "status=2152398850" in m.text) else None); p.on("pageerror", lambda e: errs.append(str(e)) if not ("youtube" in str(e) and "postMessage" in str(e)) else None); return c, p, errs   # el vídeo de YouTube de la portada es de terceros
    def t1():
        c, p, errs = nueva(viewport={"width": 1280, "height": 800}); p.goto(U); p.wait_for_load_state("load")
        ok(p.locator("a[href$='juegos/manager/']").count() >= 1, "enlace al Manager en la portada ES")
        p.goto(U + "juegos/manager/"); p.wait_for_selector("body[data-listo]"); ok("Cofradía Manager 3.0" in p.inner_text("body"), "título visible")
        p.click("text=GL >> nth=0"); p.wait_for_url("**/gl/juegos/manager/"); p.wait_for_selector("body[data-listo]"); ok(p.evaluate("document.documentElement.lang") == "gl", "idioma gallego")
        p.goto(U + "gl/"); ok(p.locator("a[href$='juegos/manager/']").count() >= 1, "enlace al Manager en la portada GL")
        ok(not errs, str(errs)); c.close()
    prueba("SIT-01", "navegación real ES/GL desde la web hasta el Manager, sin errores de consola", t1)
    def t2():
        for w, alto in ((320, 640), (360, 740), (375, 667), (390, 844), (430, 932), (768, 1024), (1024, 768), (1280, 800), (844, 390), (932, 430)):   # incluye apaisado
            for ruta in ("juegos/manager/", "gl/juegos/manager/", "juegos/"):
                c, p, errs = nueva(viewport={"width": w, "height": alto}); p.goto(U + ruta); p.wait_for_load_state("load")
                if "manager" in ruta: p.wait_for_selector("body[data-listo]")
                ok(p.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), f"desborde horizontal a {w}px en {ruta}"); ok(not errs, str(errs)); c.close()
    prueba("SIT-02", "sin desbordes a 320/360/375/390/430/768/1024/1280 px y apaisado (ES, GL y portada de juegos)", t2)
    def t3():
        c, p, errs = nueva(viewport={"width": 320, "height": 800}); p.goto(U + "juegos/manager/"); p.wait_for_selector("body[data-listo]")
        p.add_style_tag(content="") if False else None; p.evaluate("document.documentElement.style.fontSize='200%'"); ok(p.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), "texto al 200 % sin desborde"); c.close()
        c, p, errs = nueva(viewport={"width": 1280, "height": 800}); p.goto(U + "juegos/manager/"); p.wait_for_selector("body[data-listo]")
        for _ in range(6): p.keyboard.press("Tab")
        ok(p.evaluate("document.activeElement && document.activeElement !== document.body"), "el foco avanza con teclado"); ok(p.evaluate("(()=>{const s=getComputedStyle(document.activeElement);return s.outlineStyle!=='none'||s.boxShadow!=='none'})()"), "foco visible"); c.close()
        for esquema in ("light", "dark"):
            c, p, errs = nueva(color_scheme=esquema, reduced_motion="reduce"); p.goto(U + "juegos/manager/"); p.wait_for_selector("body[data-listo]"); ok(not errs, str(errs)); c.close()
    prueba("SIT-03", "texto 200 %, teclado/foco visible, claro/oscuro y movimiento reducido", t3)
    def t4():
        if not os.path.exists(AXE): raise AssertionError("axe-core no disponible: NO EJECUTADO (no cuenta como superada)")
        axe = open(AXE).read(); malos = []
        for ruta in ("juegos/manager/", "gl/juegos/manager/", "juegos/", "gl/juegos/"):
            for esquema in ("light", "dark"):
                c, p, errs = nueva(bypass_csp=True, color_scheme=esquema, viewport={"width": 1280, "height": 800}); p.goto(U + ruta); p.wait_for_load_state("load")
                if "manager" in ruta: p.wait_for_selector("body[data-listo]")
                p.evaluate(axe); r = p.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}).then(r=>r.violations.map(v=>v.id+':'+v.nodes.length))"); 
                if r: malos.append(f"{ruta} {esquema}: {r}")
                c.close()
        ok(not malos, "; ".join(malos))
    prueba("SIT-04", "axe-core WCAG 2.2 AA en ES/GL, claro/oscuro", t4)
    def t5():
        for ruta in ("", "la-cofradia/", "procesion/", "noticias/", "galeria/", "hermandad/", "contacto/", "aviso-legal/", "gl/", "gl/procesion/"):
            c, p, errs = nueva(); r = p.goto(U + ruta); p.wait_for_load_state("load"); ok(r.status == 200 and not errs, f"{ruta}: {r.status} {errs}"); c.close()
    prueba("SIT-05", "regresión: las demás páginas del sitio cargan sin errores", t5)
    def t6():
        disp = pw.devices["iPhone 13"] if NAVEGADOR == "webkit" else pw.devices["Pixel 7"] if NAVEGADOR == "chromium" else {"viewport": {"width": 390, "height": 844}}
        c, p, errs = nueva(**disp); p.goto(U + "juegos/manager/"); p.wait_for_selector("body[data-listo]")
        boton = p.locator("#btn-nueva"); (boton.tap() if disp.get("has_touch") else boton.click()); p.wait_for_selector("#cab-avanzar-semana")
        av = p.locator("#cab-avanzar-semana"); (av.tap() if disp.get("has_touch") else av.click()); p.wait_for_timeout(300)
        fecha = p.evaluate("localStorage.length"); ok(fecha > 0, "la partida se guarda en el navegador")
        p.reload(); p.wait_for_selector("body[data-listo]"); ok(p.locator("#btn-continuar, button:has-text('Continuar')").count() >= 1, "tras recargar se puede continuar")
        ok(not errs, str(errs)); c.close()
    prueba("SIT-06", "móvil (" + ("iPhone 13 emulado" if NAVEGADOR == "webkit" else "Pixel 7 emulado" if NAVEGADOR == "chromium" else "390 px") + "): toque, avance, guardado y recarga", t6)
    nav.close()
print(f"\n{sum(res)}/{len(res)} pruebas del sitio correctas"); sys.exit(0 if all(res) else 1)
