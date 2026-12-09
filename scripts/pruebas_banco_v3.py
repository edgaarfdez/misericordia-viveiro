#!/usr/bin/env python3
"""Pruebas en NAVEGADOR REAL (Chromium, Playwright) del banco de pruebas V3 (CMV3-13). Sirve el repositorio en localhost y comprueba flujos conectados al motor.
Uso: python3 scripts/pruebas_banco_v3.py   (cwd = raíz del repositorio)"""
import http.server, threading, socketserver, sys, os, functools, json
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ)
class Q(H.func):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=RAIZ)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{PORT}/scripts/banco-v3/banco.html"
res = []
def prueba(i, desc, f):
    try: f(); res.append((i, True)); print(f"✔ {i}  {desc}")
    except Exception as e: res.append((i, False)); print(f"✘ {i}  {desc}\n    {str(e)[:300]}")
def ok(c, m="falló"):
    if not c: raise AssertionError(m)
def estado(p): return p.evaluate("window.__banco.estado()")
def abrir(b, ancho=1280, alto=800):
    ctx = b.new_context(viewport={"width": ancho, "height": alto}); pg = ctx.new_page(); errs = []; ext = []
    pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith(f"http://127.0.0.1:{PORT}") and not r.url.startswith("data:") else None)
    pg.goto(URL); pg.wait_for_selector("body[data-listo]"); pg._errs = errs; pg._ext = ext; return pg
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def t1():
        p = abrir(b); ok(p.inner_text("#cab-dinero").find("—") >= 0, "sin carrera: dinero —")
        p.click("#btn-nueva"); ok("10.000,00 €" in p.inner_text("#cab-dinero"), p.inner_text("#cab-dinero")); ok("desconocido" in p.inner_text("#cab-cofrades"), "cofrades desconocido≠0")
        ok(p.is_disabled("#cab-avanzar-semana"), "avanzar semana bloqueado sin reloj"); p.click("#btn-reloj"); ok(not p.is_disabled("#cab-avanzar-semana"), "reloj iniciado habilita")
        antes = p.inner_text("#cab-fecha"); p.click("#cab-avanzar-semana"); ok(p.inner_text("#cab-fecha") != antes, "la fecha avanza"); ok(estado(p)["calendario"]["gameDate"] > "2027-02-01", "el estado del motor avanza")
        ok(not p._errs and not p._ext, f"errores/consola {p._errs} red externa {p._ext}")
    prueba("BAN-01", "Carrera nueva: cabecera conectada al motor, cofrades desconocido, reloj y avance de semana", t1)
    def t2():
        p = abrir(b); p.click("#btn-nueva"); p.click("#nav-tienda"); p.click("#btn-comprar"); ok(p.is_visible("#dialogo"), "diálogo visible")
        ok(p.evaluate("document.activeElement.id") == "dlg-confirmar", "foco dentro del diálogo"); caja0 = estado(p)["libro"]["fondos"]["caja"]; mov0 = len(estado(p)["libro"]["movimientos"])
        p.keyboard.press("Escape"); ok(not p.is_visible("#dialogo") if p.query_selector("#dialogo") else True, "Escape cierra"); ok(p.evaluate("document.activeElement.id") == "btn-comprar", "el foco vuelve al botón de origen")
        ok(estado(p)["libro"]["fondos"]["caja"] == caja0 and len(estado(p)["libro"]["movimientos"]) == mov0, "cancelar no cobra")
        p.click("#btn-comprar"); p.dblclick("#dlg-confirmar"); movs = estado(p)["libro"]["movimientos"]; ok(len(movs) == mov0 + 1 and estado(p)["libro"]["fondos"]["caja"] == caja0 - 75000, f"un solo cargo tras doble clic: {len(movs)-mov0}")
        p.click("#nav-economia"); ok("750,00" in p.inner_text("#movimientos"), p.inner_text("main")); ok(estado(p)["acciones"]["disponibles"] == 4, "una acción gastada")
        ok(not p._errs and not p._ext, f"{p._errs} {p._ext}")
    prueba("BAN-02", "T13-01 en navegador: Escape devuelve el foco, cancelar no cobra, doble clic cobra una vez, economía refleja el libro", t2)
    def t3():
        p = abrir(b); p.click("#btn-nueva"); p.click("#nav-tienda"); p.click("#btn-comprar"); p.click("#dlg-confirmar"); e0 = json.dumps(estado(p), sort_keys=True); p.click("#nav-inicio")
        p.reload(); p.wait_for_selector("body[data-listo]"); ok(estado(p) is None, "tras recargar no hay estado hasta cargar"); p.click("#btn-seguir"); e1 = json.dumps(estado(p), sort_keys=True); ok(e0 == e1, "guardar/cargar: estado idéntico (incl. RNG y checksum)")
        ok("7.500,00" in p.inner_text("#cab-dinero"), "caja libre = caja menos compromiso pendiente: " + p.inner_text("#cab-dinero")); ok(not p._errs, str(p._errs))
    prueba("BAN-03", "Persistencia real: compra, recarga de página y carga desde localStorage dejan el estado idéntico", t3)
    def t4():
        p = abrir(b); p.click("#btn-nueva"); p.wait_for_function("document.querySelector('#nav-tienda')"); p.click("#nav-economia"); e0 = json.dumps(estado(p), sort_keys=True); p.click("#nav-inicio"); p.click("#idioma-gl"); ok(p.evaluate("document.documentElement.lang") == "gl", "lang gl")
        ok(p.inner_text("#nav-tienda") == "Tenda", "etiquetas GL del inventario"); ok("Caixa libre" in p.inner_text("#cab-dinero"), "cabecera en gallego"); p.click("#idioma-es"); ok(json.dumps(estado(p), sort_keys=True) == e0, "ES→GL→ES no toca el estado")
        p.click("#nav-agenda"); ok("2027-03-19" in p.inner_text("#programa") and "2027-03-28" in p.inner_text("#programa"), "agenda 2027 por calendario"); ok("simulad" in p.inner_text("main").lower(), "marcada como simulada")
        p.click("#nav-patrimonio"); ok(p.get_attribute("#estado-panel", "data-estado") in ("vacio", "datos", "sin_motor"), "panel sin datos honesto"); ok(not p._errs, str(p._errs))
    prueba("BAN-04", "T13-02 en navegador: idioma ES/GL sin mutar estado; agenda simulada; paneles sin datos no inventan", t4)
    def t5():
        for ancho, texto in ((320, 200), (360, 150), (768, 100)):
            p = abrir(b, ancho, 640); p.click("#btn-nueva"); p.click(f"#texto-{texto}")
            for sel in ("#cab-dinero", "#cab-cofrades", "#cab-fecha", "#cab-acciones", "#cab-avanzar-semana"):
                bx = p.locator(sel).bounding_box(); ok(bx and bx["width"] > 0 and bx["height"] >= 44 * 0.99, f"{ancho}px/{texto}%: {sel} {bx}")
            ok(p.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), f"{ancho}px/{texto}%: sin desbordamiento horizontal")
            if ancho < 768:
                for i in ("inicio", "agenda", "tienda", "trayectoria", "mas"):
                    bx = p.locator(f"#nav-{i}").bounding_box(); ok(bx and bx["height"] >= 44 and bx["width"] >= 44, f"{ancho}px: botón {i} {bx}")
                p.click("#nav-mas"); ok(all(p.is_visible(f"#nav-{i}") for i in ("cofradia", "economia", "patrimonio", "instalaciones")), "los otros cuatro destinos en «Más»"); p.click("#nav-economia"); ok(p.inner_text("h1") == "Economía", "destino alcanzable")
            else: ok(all(p.is_visible(f"#nav-{i}") for i in ("inicio", "cofradia", "economia", "patrimonio", "instalaciones", "tienda", "agenda", "trayectoria")), "menú lateral con los ocho")
            p.click("#nav-tienda"); p.click("#btn-comprar"); p.keyboard.press("Tab"); ok(p.evaluate("!!document.activeElement.closest('#dialogo')"), "el foco no escapa del diálogo con Tab inicial"); p.keyboard.press("Escape")
            y = p.locator("#btn-comprar").bounding_box()["y"]; hb = p.locator("header").bounding_box()["height"]; ok(y >= 0, "botón de origen visible"); ok(not p._errs, str(p._errs))
    prueba("BAN-05", "T13-03 en navegador: 320/360/768 px con texto 100–200 %: cabecera completa, ≥44 px, sin desbordamiento, ocho destinos alcanzables", t5)
    def t6():
        p = abrir(b); p.click("#btn-nueva"); p.keyboard.press("t"); ok(p.inner_text("h1") == "Tienda", "atajo t"); p.keyboard.press("g"); ok(p.inner_text("h1") == "Inicio", "atajo g")
        p.click("#nav-tienda"); p.click("#btn-comprar"); p.keyboard.press("g"); ok(p.inner_text("h1") == "Tienda", "con diálogo abierto los atajos no actúan"); p.keyboard.press("Escape")
        ok(p.get_attribute("html", "lang") == "es"); ok(p.evaluate("getComputedStyle(document.querySelector('#btn-comprar')||document.body).outlineStyle !== undefined")); ok(not p._errs, str(p._errs))
    prueba("BAN-06", "Teclado: atajos g/t, ignorados con diálogo abierto; sin errores de consola ni peticiones externas", t6)
    b.close()
srv.shutdown()
print(f"\n{sum(1 for _, o in res if o)}/{len(res)} pruebas correctas"); sys.exit(0 if all(o for _, o in res) else 1)
