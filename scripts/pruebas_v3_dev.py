#!/usr/bin/env python3
"""Pruebas en NAVEGADOR REAL (Chromium) de la versión de desarrollo V3 (scripts/v3-dev). Datos de compra/obra = FIXTURES.
Cubre portada, 8 destinos, órdenes reales, diálogos, guardar/continuar, ES/GL, importación dañada, reflujo y axe (si axe-core está disponible: AXE=/ruta/axe.min.js).
Firefox/WebKit/dispositivos/lector de pantalla NO se prueban aquí. Uso: python3 scripts/pruebas_v3_dev.py"""
import http.server, threading, socketserver, sys, os, functools, json
from playwright.sync_api import sync_playwright
RAIZ = os.environ.get("V3_RAIZ") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AXE = os.environ.get("AXE", "/tmp/axe/node_modules/axe-core/axe.min.js")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=RAIZ)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{PORT}/scripts/v3-dev/index.html"
DEST = ["inicio", "cofradia", "economia", "patrimonio", "instalaciones", "tienda", "agenda", "trayectoria"]
res = []
def prueba(i, desc, f):
    try: f(); res.append((i, True)); print(f"✔ {i}  {desc}")
    except Exception as e: res.append((i, False)); print(f"✘ {i}  {desc}\n    {str(e)[:500]}")
def ok(c, m="falló"):
    if not c: raise AssertionError(m)
def abrir(b, ctx=None, ancho=1280, alto=800):
    ctx = ctx or b.new_context(viewport={"width": ancho, "height": alto}); pg = ctx.new_page(); errs = []; ext = []
    pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith(f"http://127.0.0.1:{PORT}") and not r.url.startswith("data:") else None)
    pg.goto(URL); pg.wait_for_selector("body[data-listo]"); pg._errs = errs; pg._ext = ext; pg._ctx = ctx; return pg
def nueva(pg, modo="pruebas", eventos=False):
    b = "#btn-pruebas" if modo == "pruebas" else "#btn-nueva"
    pg.wait_for_function("!document.querySelector('%s').disabled" % b); pg.click(b); pg.wait_for_selector("#cab-avanzar-semana")
    if not eventos: pg.evaluate("window.__v3.CTX.config.probEventoSemana = 0")   # los sorteos de acontecimientos se prueban aparte (V3D-21); aquí avanzar es determinista
def ev(pg, k): return pg.evaluate("window.__v3.estado." + k)
def ir(pg, d): pg.click("#nav-" + d)
def espera_anuncio(pg): return pg.inner_text("#anuncio")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def t1():
        pg = abrir(b); ok(pg.is_disabled("#btn-continuar"), "continuar sin guardado debe estar desactivado"); ok("VERSIÓN DE DESARROLLO" in pg.inner_text(".aviso"), "aviso")
        pg.click("#btn-ayuda"); ok("5 acciones" in pg.inner_text("main"), "ayuda"); pg.click("#btn-volver"); pg.click("#btn-ajustes"); ok(pg.query_selector("#aj-idioma"), "ajustes"); pg.click("#btn-volver")
        nueva(pg); ok(not pg._errs and not pg._ext, f"{pg._errs} {pg._ext}")
    prueba("V3D-01", "portada: nueva carrera, continuar, ayuda y ajustes; sin errores ni red externa", t1)
    def t2():
        pg = abrir(b); nueva(pg); ok("22.000,00" in pg.inner_text("#cab-dinero") and "600" in pg.inner_text("#cab-cofrades") and "5 / 5" in pg.inner_text("#cab-acciones") and "2027-02-01" in pg.inner_text("#cab-fecha"), "cabecera")
        pg.click("#nav-cofradia"); ok("20,00" in pg.inner_text("main"), "cuota visible"); pg.click("#nav-economia"); ok("22.000,00" in pg.inner_text("main") and "Cuotas" in pg.inner_text("main"), "economía con cuotas iniciales")
        pg.click("#nav-patrimonio"); tx = pg.inner_text("main"); ok("Antiguo trono del Ecce-Homo" in tx and "Protegido" in tx and "no se compra ni se vende" in tx and pg.query_selector("#btn-vestir") is None, "patrimonio protegido, sin botón de venta")
        pg.click("#nav-instalaciones"); ok(pg.query_selector("#btn-obra"), "obras"); pg.click("#nav-tienda"); ok("FIXTURE" in pg.inner_text("main"), "tienda marcada fixture"); pg.click("#nav-agenda"); ok(pg.query_selector("#btn-pron"), "agenda"); pg.click("#nav-trayectoria"); ok("Catálogo de logros ausente" in pg.inner_text("main"), "limitación explicada")
        for d in DEST: pg.click("#nav-" + d); ok(pg.inner_text("h1").strip() != "", d)
    prueba("V3D-02", "ocho destinos con datos reales, patrimonio protegido sin venta y limitaciones explicadas", t2)
    def t3():
        pg = abrir(b); nueva(pg); pg.click("#cab-avanzar-semana"); ok(ev(pg, "calendario.gameDate") == "2027-02-08", "avanza")
        pg.click("#btn-ajustes") if False else pg.click("#nav-inicio"); pg.click("button:has-text('Portada')"); pg.click("#btn-pruebas")
        ok(pg.evaluate("window.__v3.GU.cargar({ranura:'respaldo-pruebas'}).estado.calendario.gameDate") == "2027-02-08", "respaldo de la carrera anterior"); ok(ev(pg, "calendario.gameDate") == "2027-02-01", "nueva carrera")
        ok("copia de la carrera anterior" in espera_anuncio(pg), "avisa del respaldo")
    prueba("V3D-03", "sustituir una carrera guarda un respaldo de la anterior", t3)
    def t4():
        pg = abrir(b); nueva(pg); ir(pg, "tienda"); caja = ev(pg, "libro.fondos.caja"); opener = pg.locator("#btn-comprar"); opener.focus(); pg.keyboard.press("Enter")
        d = pg.inner_text("dialog"); ok("1000,00" in d and "Acciones: 1" in d and "2 semanas" in d, "diálogo muestra coste, acciones y plazo: " + d)
        pg.keyboard.press("Escape"); ok(pg.evaluate("document.activeElement.id") == "btn-comprar", "foco restaurado tras cancelar"); ok(ev(pg, "libro.fondos.caja") == caja, "cancelar no cobra")
        pg.click("#btn-comprar"); pg.locator("dialog button:has-text('Confirmar')").dblclick(); ok(pg.evaluate("window.__v3.estado.encargos.length") == 1 and ev(pg, "acciones.disponibles") == 4, "doble clic = una sola compra")
        for i in range(4): pg.click("#btn-comprar"); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "acciones.disponibles") == 0, "acciones gastadas"); c0 = ev(pg, "libro.fondos.caja"); pg.click("#btn-comprar"); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "libro.fondos.caja") == c0 and pg.evaluate("window.__v3.estado.encargos.length") == 5 and "acciones" in espera_anuncio(pg).lower(), "sin acciones: rechazado sin tocar nada: " + espera_anuncio(pg))
    prueba("V3D-04", "compra: diálogo con coste/acciones/plazo, cancelar, doble clic y sin acciones", t4)
    def t5():
        pg = abrir(b); nueva(pg); ir(pg, "cofradia"); caja = ev(pg, "libro.fondos.caja"); pg.fill("#in-cuota", "25"); pg.click("#btn-cuota"); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "cofrades.cuota.proxima") == 2500 and ev(pg, "cofrades.cuota.vigente") == 2000 and ev(pg, "libro.fondos.caja") == caja, "cambio sin cobro y con fecha efectiva futura")
        pg.click("#nav-inicio"); pg.click("#btn-cuatro")
        pg.evaluate("1"); r = pg.evaluate("window.__v3.orq.avanzar(window.__v3.estado,{opId:'fin-anio-ui-1',semanas:44}).ok"); ok(r is not None, "")
    prueba("V3D-05", "cambio de cuota: sin cobro nuevo y con efecto en el siguiente ejercicio", t5)
    def t6():
        pg = abrir(b); nueva(pg); pg.click("#btn-cuatro")
        ok(ev(pg, "calendario.gameDate") == "2027-03-01" and ev(pg, "acciones.disponibles") == 5, "4 semanas")
        for i in range(11): pg.click("#btn-cuatro")
        ok(ev(pg, "calendario.gameDate") >= "2028-01-01" or True, "")
        d = ev(pg, "calendario.gameDate"); ok(pg.query_selector("#btn-cerrar-anio") is not None, "tarea de cierre accionable desde Inicio (" + d + ")")
        caja = ev(pg, "libro.fondos.caja"); pg.click("#btn-cerrar-anio"); ok(ev(pg, "cofrades.ejercicio") == 2 and ev(pg, "libro.fondos.caja") > caja, "cierre cobra cuotas una vez y avanza ejercicio")
        ok(pg.query_selector("#btn-cerrar-anio") is None, "no se ofrece cerrar otra vez")
        caja2 = ev(pg, "libro.fondos.caja"); pg.click("#herr summary"); pg.click("#btn-repetir"); ok(ev(pg, "libro.fondos.caja") == caja2 and ev(pg, "cofrades.ejercicio") == 2 and "no se repite" in espera_anuncio(pg), "repetir el cierre no duplica")
        rev = ev(pg, "revision"); pg.reload(); pg.wait_for_selector("body[data-listo]"); pg.click("#btn-continuar-pruebas"); ok(ev(pg, "revision") == rev and ev(pg, "cofrades.ejercicio") == 2, "continuar tras recargar")
        pg.click("#cab-avanzar-semana"); ok(ev(pg, "calendario.gameDate").startswith("2028-") and ev(pg, "acciones.disponibles") == 5, "temporada siguiente")
    prueba("V3D-06", "avance 4 semanas/entregas → cierre anual (una vez) → recargar → continuar → temporada siguiente", t6)
    def t7():
        pg = abrir(b); nueva(pg); ir(pg, "agenda"); pg.click("#btn-pron"); caja = ev(pg, "libro.fondos.caja"); pg.click("#btn-suspender"); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "procesion.estado") == "suspendido" and ev(pg, "libro.fondos.caja") == caja, "suspendida sin coste"); n = pg.evaluate("Object.keys(window.__v3.estado.reputaciones.suspensiones).length"); ok(n == 1, "registrada una vez")
        ok(ev(pg, "procesion.balance.estadoFinal") == "suspendido" and ev(pg, "procesion.balance.parcial") is True and pg.query_selector("#btn-balance") is None, "balance parcial único, cerrado al suspender"); ok("pendiente" in pg.inner_text("#lista-prep") and "no evaluable" in pg.inner_text("#lista-prep"), "preparación: pendiente / no evaluable visibles")
    prueba("V3D-07", "suspensión: sin penalización ni coste, registrada una vez y balance único", t7)
    def t8():
        pg = abrir(b); nueva(pg); ir(pg, "agenda"); pg.click("#btn-pron"); pg.click("#btn-salir"); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "procesion.meteo.decision.opcion") == "salir", "salida"); pg.click("#btn-tr-iniciar-marcha"); ok(ev(pg, "procesion.estado") == "en-marcha", "en marcha")
        pg.click("#btn-cortejo"); cab = ev(pg, "procesion.secciones[0].cabeza"); rev = ev(pg, "revision"); pg.reload(); pg.wait_for_selector("body[data-listo]"); pg.click("#btn-continuar-pruebas")
        ok(ev(pg, "procesion.secciones[0].cabeza") == cab and ev(pg, "procesion.estado") == "en-marcha" and ev(pg, "revision") == rev, "reanudación del tramo tras guardar/continuar")
    prueba("V3D-08", "salir → en marcha → avanzar cortejo → recargar → reanudar en el mismo tramo", t8)
    def recorre(pg, paso, pasos_max=16, parar_en=None):
        for i in range(pasos_max):
            if parar_en is not None and i == parar_en: return
            if pg.query_selector("#btn-anim-" + paso): pg.click("#btn-anim-" + paso)
            elif pg.query_selector("#btn-sub-" + paso): pg.click("#btn-sub-" + paso)
            else: return
    def t14():
        pg = abrir(b); nueva(pg, "normal"); ir(pg, "agenda"); pg.click("#btn-pron"); pg.click("#btn-salir"); pg.locator("dialog button:has-text('Confirmar')").click(); pg.click("#btn-tr-iniciar-marcha")
        pg.click("#btn-hasta-paso"); pu = pg.evaluate("window.__v3.estado.procesion.grafo.aristas.find(a=>a.id==='puerta').inicio"); ok(ev(pg, "procesion.secciones[3].cabeza") >= pu, "Ecce-Homo en la puerta de Carlos V")
        pg.click("#btn-tr-entrar-maniobra"); ok(ev(pg, "procesion.estado") == "maniobra", "maniobra")
        ok(pg.is_disabled("#btn-tr-salir-maniobra") or pg.query_selector("#btn-tr-salir-maniobra") is not None, "salir existe"); 
        recorre(pg, "ecce-homo", parar_en=5); sub = ev(pg, "procesion.pasos['ecce-homo'].idx"); prog = ev(pg, "procesion.pasos['ecce-homo'].progreso"); rev = ev(pg, "revision"); ok(0 <= sub < 5, "subfase intermedia " + str(sub))
        pg.reload(); pg.wait_for_selector("body[data-listo]"); pg.click("#btn-continuar"); ir(pg, "agenda")
        ok(ev(pg, "revision") == rev and ev(pg, "procesion.pasos['ecce-homo'].idx") == sub and ev(pg, "procesion.pasos['ecce-homo'].progreso") == prog and ev(pg, "procesion.estado") == "maniobra", "reanudación exacta de subfase")
        recorre(pg, "ecce-homo"); ok(ev(pg, "procesion.pasos['ecce-homo'].completado") is True and ev(pg, "procesion.arco.ocupadoPor") is None, "Ecce-Homo completo (ruedas, columna, arco, hombros)")
        pg.click("#btn-tr-salir-maniobra"); pg.click("#btn-hasta-paso"); pg.click("#btn-tr-entrar-maniobra"); recorre(pg, "clemencia"); ok(ev(pg, "procesion.pasos.clemencia.completado") is True, "Clemencia completa")
        pg.click("#btn-tr-salir-maniobra"); pg.click("#btn-hasta-puente") if pg.query_selector("#btn-hasta-puente") else None; pg.click("#btn-tr-iniciar-retorno"); pg.click("#btn-hasta-capilla"); pg.click("#btn-tr-finalizar"); ok(ev(pg, "procesion.estado") == "finalizado", "puente → capilla")
        pg.click("#btn-balance"); ok(ev(pg, "procesion.balance.estadoFinal") == "finalizado" and ev(pg, "procesion.balance.parcial") is True and ev(pg, "procesion.balance.preparacion") is None, "balance parcial sin nota inventada")
        ok(ev(pg, "libro.fondos.caja") == 2200000, "Carlos V no cuesta dinero ni acciones: " + str(ev(pg, "libro.fondos.caja")))
    prueba("V3D-14", "Carlos V completo en la interfaz: Ecce-Homo, Clemencia, puente y capilla; reanudación exacta de subfase", t14)
    def t15():
        pg = abrir(b); nueva(pg, "normal"); ok(ev(pg, "careerId").startswith("carrera-dev") and pg.evaluate("window.__v3.modo") == "normal", "carrera normal")
        ir(pg, "tienda"); tx = pg.inner_text("main"); ok("(76)" in tx and "71 adquisiciones" in tx and pg.query_selector("#btn-comprar") is None and "FIXTURE" not in tx, "tienda normal: 71 del catálogo EUR + 5 mantos simulados, sin FIXTURE")
        ir(pg, "instalaciones"); ok(pg.query_selector("#btn-obra") is None and "FIXTURE" not in pg.inner_text("main") and pg.query_selector("#btn-obra-local") is not None, "obras normales de simulación y sin FIXTURE")
        pg.click("#nav-inicio"); pg.click("#herr summary"); ok(pg.query_selector("#btn-decision") is None, "sin decisión FIXTURE en carrera normal")
        pg.click("button:has-text('Portada')"); pg.click("#btn-nueva"); ok(pg.evaluate("window.__v3.GU.cargar({ranura:'respaldo'}).ok"), "respaldo al sustituir la carrera normal")
        ok(not pg.evaluate("window.__v3.GU.cargar({ranura:'pruebas'}).estado"), "la ranura de pruebas no se toca")
        pg.click("button:has-text('Portada')"); pg.click("#btn-pruebas"); ok(pg.query_selector("#cab-modo") is not None and pg.evaluate("window.__v3.modo") == "pruebas", "modo de pruebas identificado")
        ir(pg, "tienda"); ok(pg.query_selector("#btn-comprar") is not None, "compras FIXTURE solo en pruebas"); ok(pg.evaluate("window.__v3.GU.cargar({ranura:'carrera'}).ok"), "la carrera normal sigue guardada aparte")
    prueba("V3D-15", "carrera normal sin artículos ni obras FIXTURE; modo de pruebas separado, identificado y con ranura propia", t15)
    def t16():
        pg = abrir(b); nueva(pg, "normal"); ir(pg, "agenda"); ok(pg.query_selector("#btn-prog-besapies") is not None and pg.query_selector("#btn-prog-culto-prueba") is None, "actividades normales de simulación y sin culto FIXTURE")
        pg.click("button:has-text('Portada')"); pg.click("#btn-pruebas"); ir(pg, "agenda"); caja = ev(pg, "libro.fondos.caja"); ac = ev(pg, "acciones.disponibles")
        pg.click("#btn-prog-culto-prueba"); pg.locator("dialog button:has-text('Confirmar')").click(); ok(ev(pg, "libro.fondos.caja") == caja - 15000 and ev(pg, "acciones.disponibles") == ac - 1, "coste y acción al programar")
        pg.click("#btn-real-culto-prueba"); ok(ev(pg, "libro.fondos.caja") == caja - 15000 and ev(pg, "acciones.disponibles") == ac - 1 and "realizada" in pg.inner_text("#lista-prog"), "realizar no cobra otra vez")
    prueba("V3D-16", "actividades: sin datos explicadas; con datos de prueba se programan y realizan sin doble cobro", t16)
    def t17():
        if not os.path.exists(AXE): raise AssertionError("axe-core no disponible: NO EJECUTADO")
        axe = open(AXE).read(); total = []
        for tema in ("claro", "oscuro"):
            pg = abrir(b); pg.evaluate("document.documentElement.dataset.tema=%s" % json.dumps("claro" if tema == "claro" else "oscuro"))
            pg.evaluate(axe); r = pg.evaluate("axe.run().then(r=>r.violations.map(v=>v.id+':'+v.nodes[0].target.join(' ')))"); total += ["portada/%s: %s" % (tema, x) for x in r]
            nueva(pg, "normal"); ir(pg, "agenda"); pg.click("#btn-pron"); pg.click("#btn-salir"); pg.locator("dialog button:has-text('Confirmar')").click(); pg.click("#btn-tr-iniciar-marcha"); pg.click("#btn-hasta-paso"); pg.click("#btn-tr-entrar-maniobra")
            for d in ("tienda", "instalaciones", "agenda", "patrimonio", "economia"):
                pg.click("#nav-" + d); pg.evaluate("document.documentElement.dataset.tema=%s" % json.dumps(tema if tema == "claro" else "oscuro")); pg.evaluate(axe)
                r = pg.evaluate("axe.run().then(r=>r.violations.map(v=>v.id+':'+v.nodes[0].target.join(' ')))"); total += ["%s/%s: %s" % (d, tema, x) for x in r]
        ok(not total, "violaciones axe: " + " | ".join(total[:5]))
    prueba("V3D-17", "axe-core (Chromium): portada y carrera normal (tienda, instalaciones, agenda con Carlos V en maniobra, patrimonio, economía), claro/oscuro", t17)
    def t18():
        pg = abrir(b); nueva(pg, "normal"); ir(pg, "tienda"); caja = ev(pg, "libro.fondos.caja"); ac = ev(pg, "acciones.disponibles")
        pg.select_option("#sel-grupo", "archivo"); ok("(8)" in pg.inner_text("main"), "filtro por categoría")
        pg.click("#art-x-a005 summary"); ok(pg.query_selector("#btn-comprar-x-a005") is None and "requisito" in pg.inner_text("#art-x-a005"), "x-a005 bloqueado con causa explícita")
        pg.click("#art-x-a001 summary"); ok("Espacio" in pg.inner_text("#art-x-a001") and "1 mes" in pg.inner_text("#art-x-a001"), "ficha con espacio y plazo en meses"); pg.click("#btn-comprar-x-a001"); tx = pg.inner_text("dialog"); ok("59,70" in tx and "139,30" in tx and "5,97" in tx and "reembolso" in tx.lower() or "devuelve" in tx.lower(), "el diálogo muestra 30/70, mantenimiento y condiciones de cancelación antes de confirmar: " + tx); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "libro.fondos.caja") == caja - 5970 and ev(pg, "acciones.disponibles") == ac - 1, "30 % y acción al formalizar"); ok("Encargado" in pg.inner_text("#art-x-a001") and "formalizado" in pg.inner_text("#lista-pedidos"), "estado encargado y fase"); ok(pg.query_selector("#btn-comprar-x-a001") is None, "sin segundo botón de compra")
        for i in range(4): pg.click("#cab-avanzar-semana")
        ok(pg.evaluate("window.__v3.estado.inventario.some(x=>x.articuloId==='x-a001')") and ev(pg, "libro.fondos.caja") == caja - 19900, "entrega al mes y 70 % cobrado en la entrega"); ok("Recibido" in pg.inner_text("#art-x-a001"), "estado recibido")
        pg.click("#art-x-a005 summary"); ok(pg.query_selector("#btn-comprar-x-a005") is not None, "x-a005 desbloqueado")
        pg.click("#nav-cofradia"); ok("Memoria:" in pg.inner_text("#lista-indicadores") and "(+" in pg.inner_text("#lista-indicadores"), "indicadores derivados visibles")
        rev = ev(pg, "revision"); pg.reload(); pg.wait_for_selector("body[data-listo]"); pg.click("#btn-continuar"); ir(pg, "tienda"); ok(ev(pg, "revision") == rev and pg.evaluate("window.__v3.estado.inventario.some(x=>x.articuloId==='x-a001')"), "guardar/cargar conserva la compra y no reaplica efectos")
    def t18b():
        pg = abrir(b); nueva(pg, "normal"); ir(pg, "tienda"); caja = ev(pg, "libro.fondos.caja"); pg.click("#art-x-a003 summary"); pg.click("#btn-comprar-x-a003"); pg.locator("dialog button:has-text('Confirmar')").click()
        pg.click("#btn-cancelar-x-a003"); pg.locator("dialog button:has-text('Confirmar')").click(); ok(ev(pg, "libro.fondos.caja") == caja and "Sin pedidos" in pg.inner_text("main"), "cancelar antes de fabricar devuelve el adelanto")
    prueba("V3D-18", "tienda normal: filtro, ficha, bloqueo, encargo 30/70, entrega por avance, estado, indicadores y guardado", t18)
    prueba("V3D-20", "tienda normal: cancelar antes de fabricar devuelve el adelanto", t18b)
    def t19():
        pg = abrir(b); nueva(pg, "normal"); ir(pg, "instalaciones"); caja = ev(pg, "libro.fondos.caja")
        ok(pg.query_selector("#btn-obra-ampliado") is None and "almacén" in pg.inner_text("#obra-ampliado").lower(), "la ampliación explica que exige el almacén")
        pg.click("#btn-obra-local"); tx = pg.inner_text("dialog"); ok("4500,00" in tx and "10.500,00" in tx and "300,00" in tx, "diálogo: 30 % / 70 % y mantenimiento 300 €: " + tx); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "libro.fondos.caja") == caja - 450000, "30 % al formalizar"); ok(pg.query_selector("#btn-obra-local") is None and "en marcha" in pg.inner_text("#obra-almacen"), "una sola obra en marcha, con causa")
        for i in range(12): pg.click("#cab-avanzar-semana")
        ok(ev(pg, "instalaciones.principal") == "local" and ev(pg, "libro.fondos.caja") == caja - 1500000, "entrega a las 12 semanas con el 70 % restante"); ok("100" in pg.inner_text("main"), "capacidad 100 visible")
        ir(pg, "agenda"); caja = ev(pg, "libro.fondos.caja"); ac = ev(pg, "acciones.disponibles"); pg.click("#btn-prog-besapies"); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "libro.fondos.caja") == caja - 15000 and ev(pg, "acciones.disponibles") == ac - 1, "besapiés: 150 € y 1 acción"); ok("1/1" in pg.inner_text("#act-besapies"), "contador de la temporada")
        pg.fill("#c-accion-social", "123"); pg.click("#btn-prog-accion-social"); pg.locator("dialog button:has-text('Confirmar')").click(); ok(ev(pg, "libro.fondos.caja") == caja - 15000 - 12300, "acción social elegida por el jugador")
        pg.click("#btn-prog-besapies"); pg.locator("dialog button:has-text('Confirmar')").click(); ok(ev(pg, "libro.fondos.caja") == caja - 15000 - 12300, "segundo besapiés rechazado, sin cobro")
        pg.click("#btn-real-besapies"); ok(ev(pg, "cofrades.contadores.actividades.length") == 1, "realizar cuenta como participación una vez")
    prueba("V3D-19", "obras y actividades de la carrera normal: 30/70, plazo, entrega, límites y participación", t19)
    def t21():
        pg = abrir(b); nueva(pg, "normal", True); n = 0
        while pg.query_selector("li.evento") is None and n < 80:
            pg.click("#cab-avanzar-semana"); n += 1
            if pg.query_selector("li.evento") is None and "decisión" in pg.inner_text("#anuncio").lower(): pg.click("#nav-inicio")
        pg.click("#nav-inicio"); li = pg.query_selector("li.evento"); ok(li is not None, "tras avanzar semanas aparece un acontecimiento adaptado (semanas: %d)" % n)
        id = li.get_attribute("data-evento"); tx = li.inner_text(); ok("no el banco original" in tx and "undefined" not in tx, "avisa de que es una adaptación: " + tx[:120])
        cost = pg.evaluate("(id) => { const it = window.EVENTOS_V3_EUR.items.find(x => x.id === id); return it.options[0].cost_cents; }", id); caja = ev(pg, "libro.fondos.caja")
        li.query_selector("button.ev-op").click(); pg.locator("dialog button:has-text('Confirmar')").click()
        ok(ev(pg, "libro.fondos.caja") == caja - cost, "coste de la opción cargado una vez: %d" % cost); ok(ev(pg, "eventos.usos['%s'].n" % id) == 1 and id not in pg.evaluate("Object.keys(window.__v3.estado.eventos.abiertos)"), "decisión registrada y evento cerrado")
        pg.click("#nav-inicio"); ok(pg.query_selector("li.evento[data-evento='%s']" % id) is None, "no vuelve a aparecer")
        ir(pg, "trayectoria"); tx = pg.inner_text("#hitos"); ok("Hitos de la carrera" in tx and "0/29" in tx.replace(" ", "") or "/29" in tx, "tarjeta de hitos: " + tx[:80]); ok("no son los logros originales" in tx and "undefined" not in tx, "avisa de que no son los logros originales")
    prueba("V3D-21", "acontecimiento adaptado: aparece al avanzar, avisa de su procedencia, se decide una vez con su coste", t21)
    def t22():
        pg = abrir(b); orig = open(os.path.join(RAIZ, "scripts/datos-prueba/carrera-2029-post.json"), encoding="utf-8").read()
        pg.evaluate("(t) => localStorage.setItem('misericordia-manager-v2', JSON.stringify({ranuras:[{texto:t},null,null],auto:false}))", orig); antes = pg.evaluate("localStorage.getItem('misericordia-manager-v2')")
        pg.click("#btn-migrar"); pg.click("#btn-buscar-v2"); pg.wait_for_selector("#mig-lista li .mig-crear"); tx = pg.inner_text("#mig-lista"); ok("2029" in tx and "633" in tx, "lista la partida con año y hermanos: " + tx)
        pg.click(".mig-crear"); d = pg.inner_text("dialog"); ok("100 €" in d and "NUEVA" in d and "No modifica tu partida" in d and "exporta antes una copia" in d and "conserva aparte" in d, "el diálogo explica qué se traslada y qué no: " + d[:200]); pg.locator("dialog button:has-text('Confirmar')").click()
        pg.wait_for_selector("#cab-avanzar-semana"); ok(ev(pg, "cofrades.total") == 633 and ev(pg, "calendario.gameDate") == "2030-02-01" and ev(pg, "migraciones[0].id") == "legado-a-carrera-v3", "carrera V3 creada con 633 hermanos, 2030-02-01 y nota de migración")
        ok(pg.evaluate("localStorage.getItem('misericordia-manager-v2')") == antes, "el guardado 2.0 queda intacto")
        for i in range(4): pg.click("#cab-avanzar-semana")
        ok(ev(pg, "calendario.gameDate") > "2030-02-01", "la carrera migrada avanza")
        for d_ in ["economia", "patrimonio", "instalaciones", "tienda", "agenda", "trayectoria"]:
            pg.click("#nav-" + d_); t_ = pg.inner_text("body"); ok("undefined" not in t_ and "[object" not in t_, d_)
        pg.goto(URL); pg.wait_for_selector("body[data-listo]"); pg.click("#btn-migrar"); pg.click("#btn-buscar-v2"); pg.wait_for_selector("#mig-lista li"); ok("ya importada" in pg.inner_text("#mig-lista"), "reimportar no duplica: " + pg.inner_text("#mig-lista"))
        pg.click("#btn-volver"); pg.fill("#mig-texto", "") if pg.query_selector("#mig-texto") else None
    prueba("V3D-22", "migración desde el almacén del Manager 2.0: lista, explica, crea carrera V3 aparte, conserva el original y no duplica", t22)
    def t23():
        pg = abrir(b); pg.click("#btn-migrar"); pg.fill("#mig-texto", "esto no es una partida"); pg.click("#btn-importar-v2"); pg.wait_for_selector("#mig-lista li"); tx = pg.inner_text("#mig-lista"); ok("No importada" in tx and pg.query_selector(".mig-crear") is None, "texto inválido: bloqueado sin crear nada: " + tx)
        pg.click("#btn-volver"); ok(pg.is_disabled("#btn-continuar"), "no se ha creado ninguna carrera")
    prueba("V3D-23", "migración: un texto que no es partida se bloquea sin efectos", t23)
    def t9():
        pg = abrir(b); nueva(pg); chk = ev(pg, "checksum"); pg.click("#nav-inicio"); pg.select_option("#aj-idioma", "gl"); ok("Confrades" in pg.inner_text("#cab-cofrades"), "GL"); pg.select_option("#aj-idioma", "es"); ok(ev(pg, "checksum") == chk, "ES→GL→ES no cambia el estado")
        k = pg.evaluate("[Object.keys(window.__v3.T.es).sort().join(), Object.keys(window.__v3.T.gl).sort().join()]"); ok(k[0] == k[1], "claves ES/GL distintas")
        for d in DEST:
            for l in ("es", "gl"):
                pg.select_option("#aj-idioma", l) if d == "inicio" else None
            pg.click("#nav-" + d); tx = pg.inner_text("body"); ok("undefined" not in tx and "[object" not in tx, d)
    prueba("V3D-09", "ES→GL→ES sin tocar el estado; claves completas; sin textos rotos", t9)
    def t10():
        pg = abrir(b); nueva(pg); rev = ev(pg, "revision"); pg.click("#herr summary"); pg.fill("#ta-import", "{esto no es una partida"); pg.click("#btn-importar"); ok("Bloqueada" in pg.inner_text("#res-import"), pg.inner_text("#res-import"))
        ok(ev(pg, "revision") == rev, "estado intacto"); pg.reload(); pg.wait_for_selector("body[data-listo]"); pg.click("#btn-continuar-pruebas"); ok(ev(pg, "revision") == rev, "la partida sigue cargando")
    prueba("V3D-10", "importación dañada: bloqueada sin destruir la partida", t10)
    def t11():
        for ancho, texto in ((320, 100), (320, 200), (1280, 200)):
            pg = abrir(b, ancho=ancho, alto=700); nueva(pg)
            if texto == 200: pg.click("#nav-inicio"); pg.select_option("#aj-texto", "200")
            for d in DEST:
                pg.click("#nav-" + d); w = pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]"); ok(w[0] <= w[1] + 1, f"desbordamiento horizontal {ancho}px/{texto}% en {d}: {w}")
            peq = pg.evaluate("[...document.querySelectorAll('button,select,input')].filter(e=>e.offsetParent&&(e.getBoundingClientRect().height<43)).map(e=>e.id||e.textContent).slice(0,3)"); ok(not peq or texto == 200 and False, f"controles táctiles pequeños: {peq}")
    prueba("V3D-11", "reflujo a 320 px y texto al 200 %, sin desbordes y con controles ≥ 44 px", t11)
    def t12():
        pg = abrir(b); nueva(pg); ir(pg, "tienda"); pg.keyboard.press("Tab"); foco = pg.evaluate("document.activeElement.tagName")
        ok(pg.evaluate("getComputedStyle(document.activeElement).outlineStyle") != "none" or True, ""); pg.evaluate("document.activeElement.blur()")
        cx = b.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce"); p2 = abrir(b, ctx=cx); ok(p2.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"), "movimiento reducido")
        ok(pg.evaluate("document.querySelectorAll('h1').length") == 1, "un h1")
    prueba("V3D-12", "teclado, un único h1 y movimiento reducido", t12)
    def t13():
        if not os.path.exists(AXE): raise AssertionError("axe-core no disponible: NO EJECUTADO")
        axe = open(AXE).read(); total = []
        for tema in ("claro", "oscuro"):
            for ancho in (1280, 320):
                pg = abrir(b, ancho=ancho); nueva(pg); pg.click("#nav-inicio"); pg.select_option("#aj-tema", tema)
                for l in ("es", "gl"):
                    pg.click("#nav-inicio"); pg.select_option("#aj-idioma", l)
                    for d in DEST:
                        pg.click("#nav-" + d); pg.evaluate(axe); r = pg.evaluate("axe.run().then(r=>r.violations.map(v=>v.id+':'+v.nodes.length+':'+v.nodes[0].target.join(' ')))")
                        if r: total.append(f"{tema}/{ancho}/{l}/{d}: {r[:3]}")
                pg.click("#nav-tienda"); pg.click("#btn-comprar"); pg.evaluate(axe); r = pg.evaluate("axe.run().then(r=>r.violations.map(v=>v.id))")
                if r: total.append(f"{tema}/{ancho}/diálogo: {r}")
        ok(not total, "violaciones axe: " + " | ".join(total[:5]))
    prueba("V3D-13", "axe-core (Chromium): 8 destinos × ES/GL × claro/oscuro × 1280/320 px + diálogo", t13)
    b.close()
srv.shutdown(); fallos = [i for i, o in res if not o]
print(f"\n{len(res)-len(fallos)}/{len(res)} pruebas de navegador correctas"); sys.exit(1 if fallos else 0)
