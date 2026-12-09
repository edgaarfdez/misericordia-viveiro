#!/usr/bin/env python3
"""Pruebas en NAVEGADOR REAL (Chromium, Playwright) de la ENTRADA DE DESARROLLO de la carrera V3 (integración).
Recorre: nueva carrera → gestión → avance → entrega → cierre anual → guardar/cargar → temporada siguiente, con repetición y suspensión.
Los datos son FIXTURES identificados. Uso: python3 scripts/pruebas_carrera_dev.py (cwd = raíz del repositorio)"""
import http.server, threading, socketserver, sys, os, functools, json
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=RAIZ)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{PORT}/scripts/banco-v3/carrera-dev.html"
res = []
def prueba(i, desc, f):
    try: f(); res.append((i, True)); print(f"✔ {i}  {desc}")
    except Exception as e: res.append((i, False)); print(f"✘ {i}  {desc}\n    {str(e)[:400]}")
def ok(c, m="falló"):
    if not c: raise AssertionError(m)
def abrir(b):
    ctx = b.new_context(viewport={"width": 1280, "height": 800}); pg = ctx.new_page(); errs = []; ext = []
    pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith(f"http://127.0.0.1:{PORT}") and not r.url.startswith("data:") else None)
    pg.goto(URL); pg.wait_for_function("document.getElementById('registro') && document.getElementById('registro').innerText.includes('Recorrido de pruebas cargado')"); pg._errs = errs; pg._ext = ext; return pg
def clic(p, txt): p.get_by_role("button", name=txt, exact=False).first.click()
def est(p, k): return p.evaluate("window.__carrera.estado." + k)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def t1():
        p = abrir(b); ok("ENTRADA DE DESARROLLO" in p.inner_text(".aviso"), "aviso de desarrollo visible")
        ok(p.get_by_role("button", name="Avanzar 1 semana").is_disabled(), "sin carrera no se puede avanzar")
        p.click("#b-nueva"); ok("2027-02-01" in p.inner_text("#estado") and "5 / 5" in p.inner_text("#estado"), p.inner_text("#estado"))
        ok(len([x for x in p.query_selector_all("button.fix")]) >= 4 and all("FIXTURE" in x.inner_text() for x in p.query_selector_all("button.fix")), "fixtures identificados")
        ok(not p._errs and not p._ext, f"consola/red: {p._errs} {p._ext}")
    prueba("CAR-01", "nueva carrera: estado, aviso de desarrollo, fixtures identificados, sin red externa", t1)
    def t2():
        p = abrir(b); p.click("#b-nueva"); clic(p, "Comprar manto"); ok(est(p, "acciones.disponibles") == 4, "una acción gastada")
        clic(p, "Avanzar 4 semanas"); ok(est(p, "calendario.gameDate") == "2027-03-01" and est(p, "acciones.disponibles") == 5, "cuatro semanas y acciones repuestas")
        ok(p.evaluate("Object.values(window.__carrera.estado.tienda.pedidos).every(x=>x.estado!=='pendiente')"), "entrega resuelta al vencer")
        caja = est(p, "libro.fondos.caja"); clic(p, "Repetir la última orden"); ok("repetida" in p.inner_text("#registro") and est(p, "libro.fondos.caja") == caja and est(p, "calendario.gameDate") == "2027-03-01", "repetir no cambia nada")
    prueba("CAR-02", "gestión → avance 4 semanas → entrega; repetir la orden no repite efectos", t2)
    def t3():
        p = abrir(b); p.click("#b-nueva"); clic(p, "Avanzar hasta fin de año"); ok(est(p, "calendario.gameDate") == "2028-01-03" or est(p, "calendario.gameDate").startswith("2028-"), est(p, "calendario.gameDate"))
        e0 = est(p, "cofrades.ejercicio"); clic(p, "Cerrar año"); ok(est(p, "cofrades.ejercicio") == e0 + 1 and "falta regla" in p.inner_text("#registro"), "cierre y reglas ausentes visibles")
        clic(p, "Repetir la última orden"); ok(est(p, "cofrades.ejercicio") == e0 + 1, "el cierre no se repite")
        clic(p, "Guardar"); p.reload(); p.wait_for_function("document.getElementById('registro').innerText.includes('Recorrido')"); clic(p, "Cargar")
        ok("Cargado" in p.inner_text("#registro") and est(p, "cofrades.ejercicio") == e0 + 1, "cargado tras recargar la página")
        clic(p, "Avanzar 4 semanas"); ok(est(p, "calendario.gameDate").startswith("2028-") and est(p, "acciones.disponibles") == 5, "temporada siguiente")
    prueba("CAR-03", "avance rápido → cierre anual → guardar → recargar → cargar → temporada siguiente", t3)
    def t4():
        p = abrir(b); p.click("#b-nueva"); clic(p, "Abrir decisión obligatoria"); ok("decision-fixture" in p.inner_text("#estado"), "decisión pendiente visible")
        f = est(p, "calendario.gameDate"); clic(p, "Avanzar 1 semana"); ok(est(p, "calendario.gameDate") == f and "decision-obligatoria" in p.inner_text("#registro"), "el avance se detiene")
        clic(p, "Aplazar la decisión"); clic(p, "Avanzar 1 semana"); ok(est(p, "calendario.gameDate") != f, "tras aplazar avanza")
    prueba("CAR-04", "una decisión obligatoria detiene el avance hasta aplazarla", t4)
    def t5():
        p = abrir(b); p.click("#b-nueva"); clic(p, "Generar pronóstico"); caja = est(p, "libro.fondos.caja"); clic(p, "Suspender procesión")
        ok(est(p, "procesion.estado") == "suspendido" and est(p, "libro.fondos.caja") == caja, "suspendida sin coste")
        ok(p.evaluate("Object.keys(window.__carrera.estado.reputaciones.suspensiones).length") == 1, "suspensión registrada una vez")
        clic(p, "Repetir la última orden"); ok(p.evaluate("Object.keys(window.__carrera.estado.reputaciones.suspensiones).length") == 1, "repetir no duplica")
        ok("preparación" in p.inner_text("#registro"), "sin preparación medida se informa, no se inventa")
    prueba("CAR-05", "suspender la procesión: sin coste, registrada una vez, balance no inventado", t5)
    b.close()
srv.shutdown(); fallos = [i for i, o in res if not o]
print(f"\n{len(res)-len(fallos)}/{len(res)} pruebas de navegador correctas"); sys.exit(1 if fallos else 0)
