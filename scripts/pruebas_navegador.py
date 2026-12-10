#!/usr/bin/env python3
"""Pruebas en navegador real (Playwright) sobre la web generada, sin depender de servicios externos.

    python3 scripts/pruebas_navegador.py --sitio _site --motor chromium      # o firefox / webkit
    python3 scripts/pruebas_navegador.py --sitio _site --solo 'A11Y|VID'      # solo algunas
    python3 scripts/pruebas_navegador.py --sitio _site --actualizar-referencias   # nuevas capturas aprobadas (VIS-01)
    python3 scripts/pruebas_navegador.py --url https://edgaarfdez.github.io/misericordia-viveiro/ --tras-publicar

Todo lo externo se corta: YouTube se sustituye por un reproductor simulado (scripts/pruebas/youtube_simulado.js)
que registra lo que la web le pide (reproducir, pausar…). Así se prueban reproducción, pausa y recuperación sin
red. Con --tras-publicar se prueba la web pública con su YouTube real (solo las pruebas marcadas para ello).
"""
import unicodedata, json, math, os, re, sys, time
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from prueba_comun import RAIZ, PREFIJO, REGISTRO, MOTORES, Contexto, prueba, ejecutar, resumen, servidor

AXE = Path(os.environ.get("AXE_CORE") or RAIZ / "scripts/accesibilidad/node_modules/axe-core/axe.min.js")   # AXE_CORE: copias de prueba (mutaciones)
STUB = (RAIZ / "scripts/pruebas/youtube_simulado.js").read_text(encoding="utf-8")
REFS = RAIZ / "scripts/pruebas/referencias"
SALIDA = RAIZ / "pruebas-resultados"
YT_API = "https://www.youtube.com/iframe_api"
MADRID = "Europe/Madrid"
def leer(f): return json.loads((RAIZ / "datos" / f).read_text(encoding="utf-8"))

# Direcciones de cada sección, en los dos idiomas
SECCIONES = {"": "inicio", "la-cofradia/": "la-cofradia", "procesion/": "procesion", "noticias/": "noticias", "galeria/": "galeria",
             "hermandad/": "hermandad", "contacto/": "contacto", "aviso-legal/": "legal", "juegos/": "juegos", "juegos/trivial/": "juegos", "juegos/cofradia-manager/": "juegos"}
NOTICIAS = [n["id"] for n in leer("noticias.json")]
# Archivo histórico: el índice y dos años (primero y uno intermedio) entran en todas las pruebas generales
ARC_ANIOS = sorted(json.loads((RAIZ / "datos/archivo/indice.json").read_text(encoding="utf-8"))["anios"]) if (RAIZ / "datos/archivo/indice.json").exists() else []
if ARC_ANIOS:
    SECCIONES.update({"noticias/archivo/": "archivo", f"noticias/archivo/{ARC_ANIOS[0]}/": "archivo", "noticias/archivo/2013/": "archivo"})
TODAS = [*SECCIONES, *[f"noticias/{n}/" for n in NOTICIAS]]
TODAS += ["gl/" + r for r in TODAS]
VISTA = "[...document.querySelectorAll('.vista')].filter(s=>!s.hidden).map(s=>s.dataset.vista).join()"
# Dominios que la web puede llegar a pedir (todo lo demás es una conexión inesperada)
YOUTUBE = re.compile(r"^https://(www\.youtube\.com|www\.youtube-nocookie\.com|[a-z0-9-]+\.ytimg\.com|[a-z0-9-]+\.googlevideo\.com|www\.google\.com|static\.doubleclick\.net|play\.google\.com|jnn-pa\.googleapis\.com|i\.ytimg\.com)/")


def esperar(p, expr, ms=6000):
    """Espera a que una expresión sea cierta, preguntando cada 100 ms. No usa wait_for_function: con la CSP estricta
    de la web (sin 'unsafe-eval') Playwright no puede evaluar la condición dentro de la página en todos los casos."""
    fin = time.time() + ms / 1000
    while time.time() < fin:
        try:
            if p.evaluate(f"!!({expr})"): return True
        except Exception: pass
        p.wait_for_timeout(100)
    return False


def normal(s): return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()


class Nav:
    """El navegador de una prueba: contextos con YouTube simulado, red externa cortada y registro de errores."""
    def __init__(s, pw, motor, base, publica=False):
        s.pw, s.motor, s.B, s.publica = pw, motor, base, publica
        s.br = getattr(pw, motor).launch()
        s.errores, s.externas, s.ctxs = [], [], []

    def nueva(s, youtube="simulado", evangelio=None, ruta=None, **kw):
        """youtube: simulado | caido | lento | sin-reproducir | real.  evangelio: dict que sustituye a datos/evangelio.json."""
        op = dict(viewport={"width": 1280, "height": 900}, locale="es-ES", timezone_id=MADRID, reduced_motion="no-preference")
        op.update(kw)
        ctx = s.br.new_context(**op); ctx.set_default_timeout(8000); s.ctxs.append(ctx)
        origen = re.match(r"https?://([^/]+)", s.B).group(1)
        local = re.compile(r"^https?://(" + re.escape(origen) + r"|127\.0\.0\.1:\d+)/")   # también la versión de referencia (VIS-02)
        def red(r):
            u = r.request.url
            try:
                if local.match(u):
                    if evangelio is not None and u.split("?")[0].endswith("/datos/evangelio.json"):
                        return r.fulfill(status=200, content_type="application/json", body=json.dumps(evangelio) if isinstance(evangelio, dict) else evangelio)
                    if not s.publica and u.startswith("https://"):
                        # WebKit aplica upgrade-insecure-requests (CSP) también a 127.0.0.1, y el servidor de pruebas es http
                        return r.fulfill(response=r.fetch(url="http://" + u[len("https://"):]))
                    return r.continue_()
            except Exception:   # el contexto se cerró con la petición en curso: no importa
                return
            if s.publica and youtube == "real": return r.continue_()
            if u.startswith(YT_API) and youtube != "caido":
                if youtube == "lento": time.sleep(0)   # el retraso real lo hace el propio simulador (ver abajo)
                return r.fulfill(status=200, content_type="text/javascript", body=STUB.replace("__MODO__", youtube))
            return r.abort()
        if not (s.publica and youtube == "real"): ctx.route("**/*", red)
        def vigilar(pg):
            pg.on("pageerror", lambda e: s.errores.append(f"error de JavaScript: {str(e)[:180]}"))
            pg.on("console", lambda m: s.errores.append("CSP: " + m.text[:180]) if "Content Security Policy" in m.text or "Trusted Type" in m.text else None)
            pg.on("request", lambda q: s.externas.append((pg.url, q.url)) if not local.match(q.url) and not q.url.startswith(("data:", "blob:", "about:")) else None)
        ctx.on("page", vigilar)
        if ruta is not None:
            pg = ctx.new_page(); s.ir(pg, ruta); return pg
        return ctx

    def ir(s, pg, ruta, esperar=True):
        r = pg.goto(s.B + ruta, wait_until="load")
        if esperar: s.listo(pg)
        return r

    def listo(s, pg):
        """Espera a que el JavaScript haya arrancado (se pinta después del primer fotograma) y a las fuentes."""
        esperar(pg, "document.documentElement.classList.contains('js') && document.getElementById('anio') && document.getElementById('anio').textContent.length === 4", 8000)
        pg.evaluate("document.fonts && document.fonts.ready.then(() => 1)")
        pg.wait_for_timeout(60)

    def cerrar(s):
        for c in s.ctxs:
            try: c.close()
            except Exception: pass
        s.ctxs = []


class NContexto(Contexto):
    def __init__(s, nav):
        super().__init__(RAIZ, nav.motor); s.nav = nav


def nprueba(id, protege, nivel="bloqueante", motores=MOTORES, norma="", grupo="", reintentos=1, errores_ok=False, tras_publicar=False):
    """Como @prueba, y además: cierra los contextos al terminar y cuenta como fallo cualquier error de JavaScript o CSP."""
    def deco(fn):
        def envuelta(c):
            c.nav.errores.clear()
            try: fn(c, c.nav)
            finally:
                if not errores_ok:
                    for e in dict.fromkeys(c.nav.errores): c.problemas.append(e)
                c.nav.cerrar()
        envuelta.tras_publicar = tras_publicar
        prueba(id, protege, nivel, motores, norma, grupo, reintentos)(envuelta)
        return envuelta
    return deco


# ============================================================ 1. Funcionamiento
@nprueba("NAV-01", "Cada dirección (36 páginas en castellano y gallego) abre su sección, con su h1, su título y su idioma", grupo="Funcionamiento", tras_publicar=True)
def secciones(c, n):
    pg = n.nueva(); p = pg.new_page()
    for r in TODAS:
        n.ir(p, r)
        v = SECCIONES.get(r[3:] if r.startswith("gl/") else r, "noticia")
        l = "gl" if r.startswith("gl/") else "es"
        c.debe(p.evaluate(VISTA) == v, f"/{r} muestra «{p.evaluate(VISTA)}» en vez de «{v}»")
        h1 = p.locator(".vista:not([hidden]) h1")
        c.debe(h1.count() == 1 and h1.first.inner_text().strip(), f"/{r}: debe haber un solo h1 visible con texto (hay {h1.count()})")
        c.debe(p.evaluate("document.documentElement.lang") == l, f"/{r}: lang no es {l}")
        c.debe(("Confraría" if l == "gl" else "Cofradía") in p.title(), f"/{r}: título «{p.title()}»")

@nprueba("NAV-02", "Navegación interna sin recargar, Atrás/Adelante y foco en el encabezado de la sección nueva (lo anuncia el lector de pantalla)", grupo="Funcionamiento", norma="WCAG 2.4.3")
def interna(c, n):
    p = n.nueva(ruta="")
    p.evaluate("window.__sinRecarga = 1")
    p.locator('#nav > li > a[href$="procesion/"]').click(); p.wait_for_timeout(250)
    c.debe(p.url.endswith("/procesion/") and p.evaluate(VISTA) == "procesion" and p.evaluate("window.__sinRecarga") == 1, "el menú no lleva a Procesión sin recargar")
    c.debe(p.evaluate("document.activeElement && document.activeElement.matches('.vista:not([hidden]) h1')"), "tras cambiar de sección el foco no va a su h1 (el lector de pantalla no se entera)")
    c.debe("Procesión" in p.title(), f"el título del documento no cambia con la sección: «{p.title()}»")
    p.go_back(); p.wait_for_timeout(250); c.debe(p.evaluate(VISTA) == "inicio", "Atrás no vuelve a Inicio")
    p.go_forward(); p.wait_for_timeout(250); c.debe(p.evaluate(VISTA) == "procesion", "Adelante no vuelve a Procesión")

@nprueba("NAV-03", "Idiomas: el selector lleva a la misma página en el otro idioma, marca el actual y respeta los enlaces antiguos ?lang= y #", grupo="Funcionamiento")
def idiomas(c, n):
    p = n.nueva(ruta="procesion/")
    p.locator('.idioma a[hreflang="gl"]').click(); p.wait_for_load_state("load"); n.listo(p)
    c.debe(p.url.endswith("/gl/procesion/") and p.evaluate("document.documentElement.lang") == "gl", "GL no lleva a gl/procesion/")
    c.debe(p.locator('.idioma a[aria-current="page"]').get_attribute("hreflang") == "gl", "el selector no marca el idioma actual")
    p.evaluate("window.__sinRecarga = 1"); p.locator('#nav > li > a[href$="noticias/"]').click(); p.wait_for_timeout(250)
    c.debe(p.url.endswith("/gl/noticias/") and p.evaluate("window.__sinRecarga") == 1, "dentro del gallego, el menú no lleva a Novas sin recargar")
    c.debe(p.locator('.idioma a[hreflang="es"]').get_attribute("href").endswith("/noticias/"), "tras navegar, el selector no apunta a la página equivalente")
    p.locator('.idioma a[hreflang="es"]').click(); p.wait_for_load_state("load"); n.listo(p)
    c.debe(p.url.endswith(PREFIJO + "noticias/") and p.evaluate("document.documentElement.lang") == "es", "ES no vuelve a la página en castellano")
    n.ir(p, "?lang=gl#procesion"); c.debe(p.url.endswith("/gl/procesion/"), f"?lang=gl#procesion termina en {p.url}")
    n.ir(p, "gl/?lang=es"); c.debe(p.url.endswith(PREFIJO) and p.evaluate("document.documentElement.lang") == "es", "?lang=es en una página gallega no vuelve al castellano")
    p = p.context.new_page(); n.ir(p, "#noticia-" + NOTICIAS[0]); c.debe("/noticias/" in p.url and p.evaluate(VISTA) == "noticia", "#noticia- antigua no lleva a la noticia")

@nprueba("NAV-04", "Una dirección inexistente responde 404 con la página «no encontrada» en el idioma de la dirección", grupo="Funcionamiento", tras_publicar=True)
def no_encontrada(c, n):
    p = n.nueva().new_page()
    for r, l in (("no-existe/", "es"), ("gl/non-existe/", "gl")):
        resp = n.ir(p, r)
        c.debe(resp.status == 404 and p.evaluate(VISTA) == "error", f"/{r}: estado {resp.status}, vista {p.evaluate(VISTA)}")
        c.debe(p.evaluate("document.documentElement.lang") == l, f"/{r}: idioma {p.evaluate('document.documentElement.lang')} (debería ser {l})")

@nprueba("MEN-01", "Menú móvil: abre como diálogo, foco dentro y atrapado, fondo inerte, submenús, Escape devuelve el foco, enlaces navegan", grupo="Funcionamiento", norma="WCAG 2.1.2 · 2.4.3 · 4.1.2")
def menu_movil(c, n):
    p = n.nueva(viewport={"width": 390, "height": 844}, is_mobile=n.motor != "firefox", has_touch=True, ruta="")
    b = p.locator("#burger")
    c.debe(b.get_attribute("aria-expanded") == "false", "el botón Menú no indica que está cerrado")
    b.click(); p.wait_for_timeout(450)
    c.debe(b.get_attribute("aria-expanded") == "true" and p.locator("#cajon").get_attribute("role") == "dialog" and p.locator("#cajon").get_attribute("aria-modal") == "true", "abierto, no se presenta como diálogo modal")
    c.debe(p.evaluate("document.activeElement.id") == "cerrarMenu", "al abrir, el foco no va al botón Cerrar")
    c.debe(p.evaluate("document.querySelector('main').inert === true"), "el contenido de detrás no queda inerte")
    dentro = all(p.keyboard.press("Tab") is None and p.evaluate("document.getElementById('cajon').contains(document.activeElement)") for _ in range(40))
    c.debe(dentro, "con Tab el foco se escapa del menú abierto")
    dentro = all(p.keyboard.press("Shift+Tab") is None and p.evaluate("document.getElementById('cajon').contains(document.activeElement)") for _ in range(40))
    c.debe(dentro, "con Mayús+Tab el foco se escapa del menú abierto")
    sb = p.locator(".sub-btn").first
    if sb.count():
        sb.click(); c.debe(sb.get_attribute("aria-expanded") == "true", "el botón de apartados no indica que se ha desplegado")
        sb.click(); c.debe(sb.get_attribute("aria-expanded") == "false", "el botón de apartados no se repliega")
    p.keyboard.press("Escape"); p.wait_for_timeout(300)
    c.debe(p.locator("#cajon").get_attribute("role") is None and p.evaluate("document.activeElement.id") == "burger", "Escape no cierra el menú o no devuelve el foco al botón Menú")
    c.debe(p.evaluate("document.querySelector('main').inert === false"), "al cerrar, el contenido sigue inerte")
    b.click(); p.wait_for_timeout(450); p.locator('#nav > li > a[href$="hermandad/"]').click(); p.wait_for_timeout(400)
    c.debe(p.url.endswith("/hermandad/") and p.evaluate(VISTA) == "hermandad" and b.get_attribute("aria-expanded") == "false", "un enlace del menú no lleva a su sección o no cierra el menú")
    p.set_viewport_size({"width": 1280, "height": 900}); p.wait_for_timeout(200)
    c.debe(p.evaluate("!document.querySelector('main').inert"), "al pasar a escritorio la página queda inerte")

@nprueba("MEN-02", "Menú de escritorio con teclado: los apartados se alcanzan con Tab y Escape cierra el desplegable", grupo="Funcionamiento", norma="WCAG 2.1.1 · 1.4.13")
def menu_escritorio(c, n):
    p = n.nueva(ruta="")
    li = p.locator("#nav > li:has(ul)").first
    li.locator(":scope > a").focus(); p.keyboard.press("Tab")
    c.debe(p.evaluate("!!document.activeElement.closest('#nav > li > ul')"), "con Tab no se entra en los apartados del desplegable")
    c.debe(li.locator("ul").is_visible(), "el desplegable no se ve al recorrerlo con teclado")
    p.keyboard.press("Escape"); p.wait_for_timeout(100)
    c.debe(not li.locator("ul").is_visible(), "Escape no cierra el desplegable (WCAG 1.4.13: debe poder descartarse)")

@nprueba("VIS-01", "Visor de fotos: abre con teclado, título y descripción, flechas, foco atrapado, fondo inerte, Escape y foco de vuelta a la miniatura", grupo="Funcionamiento", norma="WCAG 2.1.1 · 2.1.2 · 2.4.3 · 1.1.1")
def visor(c, n):
    p = n.nueva(ruta="galeria/")
    mini = p.locator(".galeria a[data-i]").nth(2); mini.focus(); p.keyboard.press("Enter"); p.wait_for_timeout(200)
    c.debe(p.locator("#visor").is_visible(), "Intro sobre una miniatura no abre el visor")
    c.debe(p.evaluate("document.activeElement.id") == "vcerrar", "al abrir, el foco no va a Cerrar")
    c.debe(p.evaluate("document.getElementById('vtit').textContent.trim().length > 5 && document.getElementById('vimg').alt.trim().length > 5"), "el diálogo no tiene título o la foto no tiene descripción")
    c.debe(p.evaluate("document.querySelector('main').inert === true"), "el contenido de detrás no queda inerte")
    esperar(p, "document.getElementById('vimg').complete && document.getElementById('vimg').naturalWidth > 0")
    a = p.evaluate("document.getElementById('vimg').src"); p.keyboard.press("ArrowRight"); p.wait_for_timeout(150)
    c.debe(p.evaluate("document.getElementById('vimg').src") != a, "→ no pasa a la foto siguiente")
    p.keyboard.press("ArrowLeft"); p.wait_for_timeout(150); c.debe(p.evaluate("document.getElementById('vimg').src") == a, "← no vuelve a la anterior")
    ok = all(p.keyboard.press("Tab") is None and p.evaluate("document.getElementById('visor').contains(document.activeElement)") for _ in range(8))
    c.debe(ok, "con Tab el foco sale del visor")
    p.keyboard.press("Escape"); p.wait_for_timeout(150)
    c.debe(not p.locator("#visor").is_visible() and p.evaluate("document.activeElement.dataset.i") == "2", "Escape no cierra o el foco no vuelve a la miniatura")
    mini.click(); p.wait_for_timeout(150); p.mouse.click(5, 450); p.wait_for_timeout(150)
    c.debe(not p.locator("#visor").is_visible(), "pulsar fuera de la foto no cierra el visor")

@nprueba("PLA-01", "Plano del recorrido: cada tramo se elige con teclado y muestra su ficha; «Recorrer» avanza, pausa y se detiene al salir", grupo="Funcionamiento", norma="WCAG 2.1.1 · 2.2.2 · 4.1.2")
def plano(c, n):
    p = n.nueva(ruta="procesion/")
    c.debe(p.locator(".plano-svg").is_visible(), "no se ve el plano")
    tramos = leer("recorrido.json")["tramos"]
    for i, t in enumerate(tramos):
        b = p.locator(f'.tramos button[data-tramo="{t["id"]}"]')
        if not b.count(): c.debe(False, f"falta el botón del tramo {t['id']}"); continue
        b.focus(); p.keyboard.press("Enter"); p.wait_for_timeout(60)
        txt = p.locator("#recFicha").inner_text()
        c.debe(p.locator("#recFicha").is_visible() and t["es"].split(" ")[0] in txt and f"{i + 1}" in txt, f"el tramo {t['id']} no muestra su ficha («{txt[:60]}»)")
    b.focus(); p.keyboard.press("Enter"); p.wait_for_timeout(60)
    c.debe(not p.locator("#recFicha").is_visible(), "volver a pulsar el tramo elegido no lo deselecciona")
    play = p.locator("#recPlay"); play.click(); p.wait_for_timeout(700)
    x1 = p.locator("#recLuz").get_attribute("cx"); p.wait_for_timeout(700); x2 = p.locator("#recLuz").get_attribute("cx")
    c.debe(play.get_attribute("aria-pressed") == "true" and x1 != x2, "«Recorrer el itinerario» no hace avanzar la luz")
    play.click(); p.wait_for_timeout(300); x3 = p.locator("#recLuz").get_attribute("cx"); p.wait_for_timeout(500)
    c.debe(play.get_attribute("aria-pressed") == "false" and p.locator("#recLuz").get_attribute("cx") == x3, "Pausar no detiene la luz")
    play.click(); p.wait_for_timeout(200); p.locator('#nav > li > a[href$="contacto/"]').click(); p.wait_for_timeout(300)
    c.debe(play.get_attribute("aria-pressed") == "false", "salir de Procesión no detiene el recorrido")

@nprueba("PLA-02", "Plano con movimiento reducido: «Recorrer» avanza tramo a tramo sin animación y se puede parar", grupo="Movimiento", norma="WCAG 2.3.3 · 2.2.2")
def plano_quieto(c, n):
    p = n.nueva(ruta="procesion/", reduced_motion="reduce")
    play = p.locator("#recPlay"); play.click(); p.wait_for_timeout(200)
    c.debe(p.locator("#recFicha").is_visible() and play.get_attribute("aria-pressed") == "true", "no muestra el primer tramo")
    c.debe(p.locator("#recLuz").get_attribute("visibility") != "visible", "con movimiento reducido no debería animarse la luz")
    play.click(); c.debe(play.get_attribute("aria-pressed") == "false", "no se puede parar")

@nprueba("INS-01", "Inscripción: el botón de WhatsApp se ve y lleva el mensaje prellenado", grupo="Funcionamiento", tras_publicar=True)
def inscripcion(c, n):
    p = n.nueva(ruta="hermandad/")
    c.debe(p.evaluate("""[...document.querySelectorAll('#hazte-hermano a[href*="wa.me/"][href*="text="]')].some(a => a.offsetParent)"""), "no se ve el botón de inscripción por WhatsApp")


# ============================================================ 2. Vídeo de portada (YouTube simulado)
def yt(p): return p.evaluate("window.__yt ? {estado: __yt.estado, llamadas: __yt.llamadas.slice(), creado: __yt.creado, opciones: __yt.opciones} : null")
def esperar_yt(p, estado, ms=4000):
    fin = time.time() + ms / 1000
    while time.time() < fin:   # sondeo propio: wait_for_function se corta si la historia cambia (Atrás/Adelante)
        try:
            if p.evaluate(f"!!(window.__yt && __yt.estado === {estado})"): return True
        except Exception: pass
        p.wait_for_timeout(100)
    return False

@nprueba("VID-01", "El vídeo arranca solo, sin sonido, desde youtube-nocookie, y la portada da paso al vídeo", grupo="Vídeo")
def video_arranca(c, n):
    p = n.nueva(ruta="")
    c.debe(esperar_yt(p, 1), f"el vídeo no llega a reproducirse: {yt(p)}")
    y = yt(p) or {}
    o = y.get("opciones") or {}
    c.debe(o.get("host") == "https://www.youtube-nocookie.com" and (o.get("playerVars") or {}).get("mute") == 1, f"opciones del reproductor: {o}")
    c.debe("mute" in y.get("llamadas", []), "no se silencia el vídeo")
    p.wait_for_timeout(1200)
    c.debe(p.evaluate("document.getElementById('cinePoster').classList.contains('fuera')"), "la foto de portada no da paso al vídeo")

@nprueba("VID-02", "Pausa con teclado: el botón aparece al recibir el foco, para y reanuda el vídeo y anuncia su estado", grupo="Vídeo", norma="WCAG 2.2.2 · 2.1.1 · 2.4.7 · 4.1.2")
def video_teclado(c, n):
    p = n.nueva(ruta=""); esperar_yt(p, 1)
    p.locator("#cinePausa").focus(); p.keyboard.press("Shift+Tab"); p.keyboard.press("Tab")   # foco «de teclado»
    caja = p.locator("#cinePausa").bounding_box() or {}
    c.debe(caja.get("width", 0) >= 24 and caja.get("height", 0) >= 24, f"con el foco, el botón de pausa no se ve (mide {caja})")
    nombre = p.evaluate("(b => b.getAttribute('aria-label') || b.textContent)(document.getElementById('cinePausa'))")
    c.debe(re.search(r"pausar", nombre, re.I), f"nombre del botón: «{nombre}»")
    p.keyboard.press("Enter"); c.debe(esperar_yt(p, 2, 2000), "Intro no pausa el vídeo")
    nombre2 = p.evaluate("(b => b.getAttribute('aria-label') || b.textContent)(document.getElementById('cinePausa'))")
    c.debe(re.search(r"reproducir", nombre2, re.I), f"tras pausar, el botón no ofrece reproducir: «{nombre2}»")
    p.keyboard.press("Space"); c.debe(esperar_yt(p, 1, 2000), "Espacio no reanuda el vídeo")

@nprueba("VID-03", "Pausa con ratón o dedo: tocar el vídeo lo para y lo reanuda", grupo="Vídeo", norma="WCAG 2.2.2")
def video_toque(c, n):
    p = n.nueva(ruta=""); esperar_yt(p, 1)
    p.locator("#cine").click(position={"x": 600, "y": 300}); c.debe(esperar_yt(p, 2, 2000), "pulsar el vídeo no lo pausa")
    p.locator("#cine").click(position={"x": 600, "y": 300}); c.debe(esperar_yt(p, 1, 2000), "volver a pulsar no lo reanuda")

@nprueba("VID-04", "Recuperación: se pausa al cambiar de pestaña, de sección o al salir de la pantalla y se reanuda al volver; si lo pausó la persona, sigue pausado", grupo="Vídeo", norma="WCAG 2.2.2")
def video_recupera(c, n):
    p = n.nueva(ruta=""); esperar_yt(p, 1)
    oculta = "Object.defineProperty(document,'hidden',{value:%s,configurable:true});Object.defineProperty(document,'visibilityState',{value:'%s',configurable:true});document.dispatchEvent(new Event('visibilitychange'))"
    p.evaluate(oculta % ("true", "hidden")); c.debe(esperar_yt(p, 2, 2000), "no se pausa al ocultar la pestaña")
    p.evaluate(oculta % ("false", "visible")); c.debe(esperar_yt(p, 1, 2000), "no se reanuda al volver a la pestaña")
    p.locator('#nav > li > a[href$="galeria/"]').click(); c.debe(esperar_yt(p, 2, 2000), "no se pausa al ir a otra sección")
    p.go_back(); c.debe(esperar_yt(p, 1, 3000), "no se reanuda al volver a Inicio")
    p.evaluate("scrollTo(0, 3000)"); c.debe(esperar_yt(p, 2, 3000), "no se pausa al quedar fuera de la pantalla")
    p.evaluate("scrollTo(0,0)"); c.debe(esperar_yt(p, 1, 3000), "no se reanuda al volver arriba")
    p.locator("#cine").click(position={"x": 600, "y": 300}); esperar_yt(p, 2, 2000)
    p.evaluate(oculta % ("true", "hidden")); p.evaluate(oculta % ("false", "visible")); p.wait_for_timeout(600)
    c.debe((yt(p) or {}).get("estado") == 2, "pausado por la persona, se reanuda solo al volver a la pestaña")
    p.evaluate("scrollTo(0, 3000)"); p.wait_for_timeout(500); p.evaluate("scrollTo(0,0)"); p.wait_for_timeout(800)
    c.debe((yt(p) or {}).get("estado") == 2, "pausado por la persona, se reanuda solo al volver arriba")

@nprueba("VID-05", "Movimiento reducido: el vídeo nunca arranca solo (ni al volver a la pestaña o a Inicio) y la portada queda fija", grupo="Movimiento", norma="WCAG 2.2.2 · 2.3.3")
def video_quieto(c, n):
    p = n.nueva(ruta="", reduced_motion="reduce"); p.wait_for_timeout(1500)
    y = yt(p) or {}
    c.debe(y.get("estado") != 1 and (y.get("opciones") or {}).get("playerVars", {}).get("autoplay") == 0, f"con movimiento reducido el vídeo arranca: {y}")
    oculta = "Object.defineProperty(document,'hidden',{value:%s,configurable:true});Object.defineProperty(document,'visibilityState',{value:'%s',configurable:true});document.dispatchEvent(new Event('visibilitychange'))"
    p.evaluate(oculta % ("true", "hidden")); p.evaluate(oculta % ("false", "visible")); p.wait_for_timeout(800)
    c.debe((yt(p) or {}).get("estado") != 1, "con movimiento reducido, el vídeo arranca al volver a la pestaña")
    p.locator('#nav > li > a[href$="galeria/"]').click(); p.wait_for_timeout(300); p.go_back(); p.wait_for_timeout(800)
    c.debe((yt(p) or {}).get("estado") != 1, "con movimiento reducido, el vídeo arranca al volver a Inicio")
    c.debe(p.locator("#cinePoster").evaluate("e => getComputedStyle(e).opacity") == "1", "la foto de portada no se ve")
    nombre = p.evaluate("(b => b.getAttribute('aria-label') || b.textContent)(document.getElementById('cinePausa'))")
    c.debe(re.search(r"reproducir", nombre, re.I), f"el botón debería ofrecer reproducir: «{nombre}»")

@nprueba("VID-06", "YouTube caído, lento o con error: la portada sigue a la vista, sin errores y con la página usable", grupo="Fallos simulados", norma="resiliencia")
def video_caido(c, n):
    for modo in ("caido", "lento", "error"):
        p = n.nueva(ruta="", youtube=modo); p.wait_for_timeout(2500 if modo != "lento" else 4000)
        c.debe(p.evaluate("(e => e.complete && e.naturalWidth > 0 && getComputedStyle(e).opacity === '1' || document.querySelector('#cine .yt.ve'))(document.getElementById('cinePoster'))"), f"YouTube {modo}: ni la portada ni el vídeo se ven (franja en negro)")
        p.locator("#cine").click(position={"x": 600, "y": 300}); p.locator("#cinePausa").focus(); p.keyboard.press("Enter")
        p.locator('#nav > li > a[href$="procesion/"]').click(); p.wait_for_timeout(200)
        c.debe(p.evaluate(VISTA) == "procesion", f"YouTube {modo}: la navegación deja de funcionar")

@nprueba("VID-07", "El marco de YouTube no recibe el foco ni se anuncia: es decorativo y el control es el botón propio", grupo="Vídeo", norma="WCAG 2.4.3 · 2.4.7 · 4.1.2")
def video_marco(c, n):
    p = n.nueva(ruta=""); esperar_yt(p, 1)
    m = p.evaluate("(f => f && {tab: f.tabIndex, oculto: f.closest('[aria-hidden=true]') !== null || f.getAttribute('aria-hidden') === 'true', titulo: f.title})(document.querySelector('#cine iframe'))")
    c.debe(m, "no se creó el marco del reproductor")
    if m: c.debe(m["tab"] < 0 and m["oculto"], f"el marco de YouTube se puede enfocar o lo lee el lector de pantalla: {m}")


@nprueba("VID-08", "Pausa descubrible sin teclado: con ratón aparece un control visible al pasar por el vídeo, y en pausa queda a la vista cómo reanudar", grupo="Vídeo", norma="WCAG 2.2.2 (mecanismo que todos puedan encontrar)")
def video_descubrible(c, n):
    p = n.nueva(ruta=""); esperar_yt(p, 1)
    p.mouse.move(640, 60); p.wait_for_timeout(5500)   # pasa la presentación inicial del control
    c.debe(not control_visible(p), "el control de pausa no se oculta solo: quedaría fijo sobre la portada")
    p.mouse.move(600, 500); p.mouse.move(640, 520); p.wait_for_timeout(450)
    c.debe(control_visible(p), "con el ratón sobre el vídeo no aparece ningún control de pausa: quien no usa teclado tiene que adivinar que se pausa pulsando el vídeo")
    p.mouse.move(640, 60); p.wait_for_timeout(500)
    c.debe(not control_visible(p), "al sacar el ratón del vídeo, el control sigue a la vista")
    p.locator("#cine").click(position={"x": 640, "y": 300}); esperar_yt(p, 2); p.mouse.move(640, 60); p.wait_for_timeout(500)
    c.debe(control_visible(p), "en pausa no queda a la vista ningún control para reanudar")


def control_visible(p):
    return p.evaluate("(b => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return r.width >= 24 && r.height >= 24 && +s.opacity > .9 && s.visibility !== 'hidden' && s.pointerEvents !== 'none'; })(document.getElementById('cinePausa'))")

@nprueba("VID-09", "Pausa en pantallas táctiles: el control se ve al empezar el vídeo, un toque en la portada lo muestra (sin pausar), tocarlo pausa y en pausa sigue a la vista", motores=("chromium",), grupo="Vídeo", norma="WCAG 2.2.2 · 2.5.8 · en iPhone real: MAN-07")   # WebKit de Playwright en Linux no genera el clic que sigue a un toque
def video_tactil(c, n):
    p = n.nueva(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, ruta=""); esperar_yt(p, 1)
    p.wait_for_timeout(600)
    c.debe(control_visible(p), "al empezar el vídeo no se muestra el control de pausa unos segundos (nadie sabría que existe)")
    p.wait_for_timeout(5200)
    c.debe(not control_visible(p), "el control de pausa no se oculta solo: quedaría fijo sobre la portada")
    caja = p.locator("#cine").bounding_box()
    p.touchscreen.tap(caja["x"] + caja["width"] * 0.6, caja["y"] + caja["height"] * 0.5); p.wait_for_timeout(400)
    c.debe(control_visible(p) and (yt(p) or {}).get("estado") == 1, "un primer toque en la portada debe mostrar el control sin pausar el vídeo")
    b = p.locator("#cinePausa").bounding_box()
    p.touchscreen.tap(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    c.debe(esperar_yt(p, 2, 2000), "tocar el control no pausa el vídeo")
    p.wait_for_timeout(5500)
    c.debe(control_visible(p) and "Reproducir" in p.locator("#cinePausa").inner_text(), "en pausa no queda a la vista «Reproducir vídeo»")
    b = p.locator("#cinePausa").bounding_box()
    p.touchscreen.tap(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    c.debe(esperar_yt(p, 1, 2000), "tocar «Reproducir vídeo» no lo reanuda")

@nprueba("VID-10", "El control de pausa para lectores de pantalla: es un botón con nombre que dice el estado y está en el árbol de accesibilidad aunque no se vea", grupo="Vídeo", norma="WCAG 4.1.2 · 2.2.2")
def video_lector(c, n):
    p = n.nueva(ruta=""); esperar_yt(p, 1)
    nombre = p.get_by_role("button", name=re.compile(r"Pausar vídeo"))
    c.debe(nombre.count() == 1, "no hay un botón «Pausar vídeo» en el árbol de accesibilidad")
    nombre.first.focus(); p.keyboard.press("Enter"); esperar_yt(p, 2, 2000)
    c.debe(p.get_by_role("button", name=re.compile(r"Reproducir vídeo")).count() == 1, "tras pausar, el botón no pasa a llamarse «Reproducir vídeo»")
    c.debe(p.locator("#cinePausa").get_attribute("aria-pressed") is None, "aria-pressed junto a un nombre que cambia hace que el lector diga el estado dos veces")


# ============================================================ 3. Fechas, calendario y Evangelio
def evangelio_sintetico(dias):
    return {"dias": {d: {"cita": f"Lucas {i + 1}, 1-{i + 5}", "liturgia": f"Liturgia {d}", "texto": [f"Texto de prueba del día {d}."]} for i, d in enumerate(dias)}}

def fijar_hora(p, utc_iso):
    p.clock.set_fixed_time(datetime.fromisoformat(utc_iso.replace("Z", "+00:00")))

@nprueba("FEC-01", "Evangelio del día según la fecha de Madrid, también a medianoche, en los cambios de hora y para quien visita desde otro huso", grupo="Fechas", norma="requisito del proyecto")
def evangelio_fechas(c, n):
    casos = [   # (momento UTC, huso de quien visita, día de Madrid esperado)
        ("2026-12-07T22:59:30Z", MADRID, "2026-12-07"), ("2026-12-07T23:00:30Z", MADRID, "2026-12-08"),
        ("2027-03-28T00:59:00Z", MADRID, "2027-03-28"), ("2027-03-28T01:01:00Z", MADRID, "2027-03-28"),   # 02:00 → 03:00
        ("2026-10-25T00:30:00Z", MADRID, "2026-10-25"), ("2026-10-25T01:30:00Z", MADRID, "2026-10-25"),   # 03:00 → 02:00
        ("2027-03-27T22:30:00Z", MADRID, "2027-03-27"), ("2027-03-27T23:30:00Z", MADRID, "2027-03-28"),
        ("2026-12-08T01:00:00Z", "America/New_York", "2026-12-08"), ("2026-12-07T15:30:00Z", "Pacific/Auckland", "2026-12-07"),
        ("2026-12-07T23:30:00Z", "America/Argentina/Buenos_Aires", "2026-12-08"),
    ]
    dias = sorted({x[2] for x in casos} | {"2026-12-09"})
    ev = evangelio_sintetico(dias)
    for utc, huso, esperado in casos:
        ctx = n.nueva(evangelio=ev, timezone_id=huso); p = ctx.new_page(); fijar_hora(p, utc); n.ir(p, "")
        esperar(p, "document.getElementById('evCita').textContent.length > 3")
        cita = p.locator("#evCita").inner_text(); esperada = ev["dias"][esperado]["cita"]
        c.debe(cita == esperada, f"{utc} visto desde {huso}: muestra «{cita}» y debería ser el de {esperado} («{esperada}»)")
        c.debe(p.locator("#evAviso").is_hidden(), f"{utc}: avisa de Evangelio atrasado aunque está el de hoy")
        ctx.close()
    # Falta el de hoy: el último anterior, con su fecha real y un aviso visible
    p = n.nueva(evangelio=evangelio_sintetico(["2026-12-05", "2026-12-06", "2026-12-20"])).new_page(); fijar_hora(p, "2026-12-07T10:00:00Z"); n.ir(p, "")
    esperar(p, "document.getElementById('evCita').textContent.length > 3")
    c.debe("6 de diciembre" in p.locator("#evFecha").text_content() and p.locator("#evAviso").is_visible(), "sin el de hoy, no muestra el último anterior con su fecha y el aviso")

@nprueba("FEC-02", "Evangelio mostrado = evangelio.json publicado: misma cita, liturgia y texto completo, párrafo a párrafo", grupo="Fechas", tras_publicar=True)
def evangelio_integro(c, n):
    ev = json.loads((n.sitio / "datos/evangelio.json").read_text()) if not n.publica else None
    p = n.nueva(ruta="")
    if n.publica:
        ev = p.evaluate("fetch('datos/evangelio.json',{cache:'no-store'}).then(r=>r.json())")
    hoy = datetime.now(timezone.utc).astimezone(__import__("zoneinfo").ZoneInfo(MADRID)).date().isoformat()
    d = ev["dias"].get(hoy) or ev["dias"][max(k for k in ev["dias"] if k < hoy)]
    esperar(p, "document.getElementById('evCita').textContent.length > 3")
    c.debe(p.locator("#evCita").inner_text().strip() == d["cita"].strip(), f"cita «{p.locator('#evCita').inner_text()}» ≠ «{d['cita']}»")
    pars = p.evaluate("[...document.querySelectorAll('#evCuerpo p')].map(x => x.textContent)")
    c.debe(pars == d["texto"], f"el texto mostrado no es el del archivo ({len(pars)} párrafos frente a {len(d['texto'])})")
    if d.get("liturgia"): c.debe(p.locator("#evLit").inner_text().strip() == d["liturgia"].strip(), "liturgia distinta")

@nprueba("FEC-03", "Cuenta atrás de la procesión: correcta en cualquier huso, sin números negativos; «en la calle» y «concluida» solo con horario confirmado", grupo="Fechas")
def cuenta_atras(c, n):
    s = leer("sitio.json")["procesion"]
    ini, fin = datetime.fromisoformat(s["inicio"]), datetime.fromisoformat(s["fin"])
    for momento, huso, que in ((ini - timedelta(days=10, hours=3, minutes=7), "America/Mexico_City", "antes"), (ini + timedelta(minutes=30), MADRID, "durante"), (fin + timedelta(days=2), "Asia/Tokyo", "después")):
        ctx = n.nueva(timezone_id=huso); p = ctx.new_page(); p.clock.set_fixed_time(momento); n.ir(p, ""); p.wait_for_timeout(300)
        if que == "antes":
            dd = p.locator("#cd-d").inner_text(); hh = p.locator("#cd-h").inner_text()
            c.debe(dd == "10" and hh == "03", f"desde {huso}, 10 d 3 h antes la cuenta atrás marca {dd} d {hh} h")
        else:
            c.debe(p.locator("#reloj").is_hidden(), f"{que}: la cuenta atrás sigue a la vista")
            t = p.locator("#fechaCorta").inner_text()
            if s.get("confirmada"): c.debe(("curso" in t) if que == "durante" else ("concluido" in t), f"{que}: texto «{t}»")
            else: c.debe(not re.search(r"curso|concluido|en la calle", t) and "prevista" in t, f"{que}: con horario sin confirmar, la web afirma «{t}»")
        c.debe(not re.search(r"-\d", p.locator(".franja").inner_text()), f"{que}: hay números negativos en la franja")
        ctx.close()

ICS_OBLIG = ("BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:", "BEGIN:VEVENT", "UID:", "DTSTAMP:", "DTSTART", "SUMMARY:", "END:VEVENT", "END:VCALENDAR")
def validar_ics(t, c, dia_semana, sin_culto):
    """RFC 5545: lo que un calendario necesita para importar el acto sin errores ni cambios de hora."""
    c.debe("\r\n" in t and not re.search(r"(?<!\r)\n", t), "las líneas del .ics deben acabar en CRLF")
    for l in t.rstrip("\r\n").split("\r\n"): c.debe(len(l.encode()) <= 75, f"línea de más de 75 octetos sin plegar: {l[:40]}…")
    t = t.replace("\r\n ", "").replace("\r\n\t", "")    # despliega las líneas plegadas antes de leer los campos
    lineas = t.rstrip("\r\n").split("\r\n")
    c.debe(len([l for l in lineas if l.startswith("BEGIN:")]) == len([l for l in lineas if l.startswith("END:")]), "BEGIN/END desparejados")
    for l in ICS_OBLIG: c.debe(any(x.startswith(l) for x in lineas), f".ics sin {l}")
    t = "\n".join(lineas)
    c.debe(re.search(r"^DTSTAMP:\d{8}T\d{6}Z$", t, re.M), "DTSTAMP no está en UTC (AAAAMMDDTHHMMSSZ)")
    m = re.search(r"^DTSTART;TZID=([^:]+):(\d{8})T(\d{6})$", t, re.M)
    if c.debe(m, "DTSTART debe llevar huso y fecha-hora local"):
        c.debe(m.group(1) == MADRID, f"huso {m.group(1)}")
        c.debe("BEGIN:VTIMEZONE" in t and re.search(r"^TZID:Europe/Madrid$", t, re.M), "TZID=Europe/Madrid sin su VTIMEZONE (RFC 5545 §3.2.19: Outlook y otros pueden poner otra hora)")
        d = datetime.strptime(m.group(2), "%Y%m%d")
        c.debe(d.weekday() == (dia_semana - 1) % 7, f"DTSTART cae en {d:%A}, no en el día del culto")
        hoy_madrid = datetime.now(timezone.utc).astimezone(__import__("zoneinfo").ZoneInfo(MADRID)).date()
        c.debe(0 <= (d.date() - hoy_madrid).days <= 7, f"DTSTART {d.date()} no es el próximo culto")
    rr = re.search(r"^RRULE:FREQ=WEEKLY;BYDAY=(\w\w)$", t, re.M)
    c.debe(rr and rr.group(1) == ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][dia_semana], "RRULE semanal ausente o en otro día")
    for f in sin_culto: c.debe(f.replace("-", "") in t, f"falta EXDATE para {f}")
    for l in lineas:
        if l.startswith(("SUMMARY:", "LOCATION:", "DESCRIPTION:")):
            v = l.split(":", 1)[1]
            c.debe(not re.search(r"(?<!\\)[,;]", v), f"{l.split(':')[0]} con , o ; sin escapar: {v[:50]}")

@nprueba("ICS-01", "Botón «Añadir al calendario»: el .ics descargado cumple RFC 5545 (huso, repetición, excepciones, escapes, líneas)", grupo="Fechas", norma="RFC 5545")
def calendario(c, n):
    s = leer("sitio.json"); x = s["semanal"][0]
    for huso in (MADRID, "America/New_York"):
        p = n.nueva(timezone_id=huso, accept_downloads=True).new_page(); n.ir(p, "")
        b = p.locator("#ics")
        if not c.debe(b.is_visible(), "no se ve el botón de añadir al calendario"): return
        with p.expect_download() as d: b.click()
        dl = d.value
        c.debe(dl.suggested_filename.endswith(".ics"), f"nombre de archivo {dl.suggested_filename}")
        validar_ics(Path(dl.path()).read_bytes().decode("utf-8"), c, x["dia"], s["sin_culto"])

@nprueba("CAL-01", "Agenda: el calendario marca los días con culto y actos, y «Próximos actos» empieza en el día de hoy de Madrid", grupo="Fechas")
def agenda(c, n):
    p = n.nueva().new_page(); fijar_hora(p, "2026-12-07T10:00:00Z"); n.ir(p, "")
    c.debe(p.locator("#mesTit").inner_text().lower().startswith("diciembre 2026"), f"mes mostrado: {p.locator('#mesTit').inner_text()}")
    prox = p.evaluate("[...document.querySelectorAll('#prox time')].map(t => t.getAttribute('datetime').slice(0,10))")
    c.debe(prox and all(d >= "2026-12-07" for d in prox) and prox == sorted(prox), f"próximos actos {prox}")
    p.locator("#mesSig").click(); c.debe("enero 2027" in p.locator("#mesTit").inner_text().lower(), "«mes siguiente» no pasa de diciembre a enero del año siguiente")


# ============================================================ 4. Accesibilidad automática
REGLAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
def axe(p, contexto="document", tags=REGLAS):
    if not p.evaluate("!!window.axe"): p.evaluate(AXE.read_text())
    return p.evaluate("""([c, tags]) => axe.run(c === 'document' ? document : document.querySelector(c), {runOnly: {type: 'tag', values: tags}, resultTypes: ['violations', 'incomplete']})
        .then(r => ({v: r.violations.map(v => ({id: v.id, impacto: v.impact, n: v.nodes.length, ej: v.nodes.slice(0, 3).map(x => x.target.join(' '))})),
                     inc: r.incomplete.map(v => ({id: v.id, nodos: v.nodes.map(x => x.target.join(' '))}))}))""", [contexto, tags])

PAGINAS_AXE = ["", "la-cofradia/", "procesion/", "noticias/", f"noticias/{NOTICIAS[0]}/", "galeria/", "hermandad/", "contacto/", "aviso-legal/", "no-existe/", "gl/", "gl/procesion/", "gl/galeria/", "juegos/", "juegos/trivial/", "gl/juegos/trivial/", "juegos/cofradia-manager/"]
if ARC_ANIOS: PAGINAS_AXE += ["noticias/archivo/", "noticias/archivo/2013/", "gl/noticias/archivo/2010/"]

ESQUEMAS = ("light", "dark")   # la web tiene modo claro y oscuro (light-dark()): cada uno con sus colores
@nprueba("A11Y-01", "axe-core sin infracciones WCAG 2.2 A/AA en todas las secciones, en los dos idiomas, modo claro y oscuro, escritorio y móvil", grupo="Accesibilidad", norma="WCAG 2.2 A y AA (reglas automáticas)", tras_publicar=True)
def axe_paginas(c, n):
    for esquema in ESQUEMAS:
        for vp in ({"width": 1280, "height": 900}, {"width": 390, "height": 844}):
            p = n.nueva(viewport=vp, bypass_csp=True, color_scheme=esquema).new_page()
            for r in PAGINAS_AXE if n.motor == "chromium" else PAGINAS_AXE[::3]:
                n.ir(p, r)
                for v in axe(p)["v"]: c.debe(False, f"/{r} ({vp['width']} px, {esquema}): {v['id']} [{v['impacto']}] ×{v['n']} → {', '.join(v['ej'])[:140]}")

@nprueba("A11Y-02", "axe-core con el menú móvil abierto y con el visor de fotos abierto (los diálogos también cumplen)", grupo="Accesibilidad", norma="WCAG 2.2 A y AA")
def axe_dialogos(c, n):
    p = n.nueva(viewport={"width": 390, "height": 844}, bypass_csp=True, ruta="")
    p.locator("#burger").click(); p.wait_for_timeout(500)
    for v in axe(p)["v"]: c.debe(False, f"menú abierto: {v['id']} ×{v['n']} → {', '.join(v['ej'])[:140]}")
    p.keyboard.press("Escape"); n.ir(p, "galeria/"); p.locator(".galeria a[data-i]").first.click(); p.wait_for_timeout(400)
    for v in axe(p)["v"]: c.debe(False, f"visor abierto: {v['id']} ×{v['n']} → {', '.join(v['ej'])[:140]}")

# ============================================================ Juegos
def jugar_hasta(p, que, maximo=400, acertar=0.8, semilla=1, al_ver=None):
    """Juega con el ratón o el dedo hasta que aparezca `que` (selector). Acierta con probabilidad `acertar`
    consultando el banco publicado (la página no expone la respuesta correcta)."""
    import random
    rnd = random.Random(semilla)
    banco = json.loads((RAIZ / "juegos/trivial/preguntas.json").read_text(encoding="utf-8"))
    lang = p.evaluate("document.documentElement.lang")
    correcta = {q["enunciado"][lang]: q["respuestas"][q["correcta"]][lang] for q in banco["preguntas"]}
    for _ in range(maximo):
        if p.locator(que).count(): return True
        if p.locator(".tv-dado-b:not([aria-disabled])").count(): p.locator(".tv-dado-b").click(); p.wait_for_timeout(550); continue
        if p.locator(".tv-dest").count():
            if al_ver: al_ver("tablero")
            ds = p.locator(".tv-dest"); t = [ds.nth(i).inner_text() for i in range(ds.count())]
            k = next((i for i, x in enumerate(t) if ("Capilla" in x or "Capela" in x) and "ya encendida" not in x and "xa acesa" not in x), 0)
            ds.nth(k).click(); continue
        if p.locator(".tv-op:not([aria-disabled])").count():
            if al_ver: al_ver("pregunta")
            ops = p.locator(".tv-op .tx"); t = [ops.nth(i).inner_text() for i in range(4)]
            i = t.index(correcta[p.locator("#tvEnun").inner_text()])
            p.locator(".tv-op").nth(i if rnd.random() < acertar else (i + 1) % 4).click()
            if al_ver: al_ver("explicacion")
            continue
        if p.locator(".tv-fb .btn").count(): p.locator(".tv-fb .btn").click(); continue
        p.wait_for_timeout(150)
    return p.locator(que).count() > 0

@nprueba("JUE-NAV", "Trivial en navegador real: partidas rápida, personalizada, reto y clásica (1 y 2 jugadores) hasta el final, con ratón y con teclado, sin errores", grupo="Juegos", reintentos=2)
def juegos_partidas(c, n):
    p = n.nueva(ruta="juegos/")
    c.debe(p.locator(".jg-tarjeta").count() >= 1 and p.locator('.jg-tarjeta a[href$="juegos/trivial/"]').count() == 1, "la portada de juegos no enlaza al Trivial")
    p.locator(".jg-tarjeta a").first.click(); p.wait_for_load_state("load"); n.listo(p)
    c.debe(esperar(p, "document.querySelector('.tv-modos')", 8000), "el Trivial no carga sus preguntas")
    # Partida rápida de 10 solo con teclado: Tab hasta el botón, Intro/Espacio para responder y seguir
    p.locator('button[aria-label$="Partida rápida"]').focus(); p.keyboard.press("Enter")
    c.debe(p.evaluate("document.activeElement.matches('.tv-tit')"), "al cambiar de pantalla el foco no va al encabezado")
    p.locator(".tv-form button[type=submit]").focus(); p.keyboard.press("Enter")
    for i in range(10):
        c.debe(esperar(p, "document.querySelector('.tv-op:not([aria-disabled])')"), f"pregunta {i + 1}: no aparece"); 
        c.debe(p.evaluate("document.activeElement.id") == "tvEnun", f"pregunta {i + 1}: el foco no va al enunciado")
        p.keyboard.press("Tab"); p.keyboard.press("Enter" if i % 2 else " ")
        c.debe(p.evaluate("document.activeElement.matches('.tv-fbtit')"), f"pregunta {i + 1}: el foco no va al resultado")
        txt = p.locator(".tv-fb").inner_text()
        c.debe(re.search(r"Correcto|No es correcta", txt) and "Fuente:" in txt, f"pregunta {i + 1}: falta el resultado en texto o la fuente")
        c.debe(p.locator(".tv-op.ok .marca").inner_text().strip().endswith("Correcta"), "la correcta no se marca con texto (solo color)")
        p.keyboard.press("Tab"); 
        while not p.evaluate("document.activeElement.matches('.tv-fb .btn')"): p.keyboard.press("Tab")
        p.keyboard.press("Enter")
    c.debe(esperar(p, "document.querySelector('.tv-res-cab')"), "no llega al resultado")
    res = p.locator(".tv-res-cab").inner_text()
    c.debe(re.search(r"\d+ de 10 aciertos", res), f"resultado sin aciertos: {res[:80]}")
    fallos = p.locator(".tv-repaso li").count()
    if fallos:
        p.get_by_role("button", name="Practicar las falladas").click()
        c.debe(esperar(p, "document.querySelector('.tv-op')"), "practicar falladas no empieza")
        c.debe(p.locator(".tv-cont").inner_text() == f"Pregunta 1 de {fallos}", f"la práctica no tiene las {fallos} falladas: {p.locator('.tv-cont').inner_text()}")
        c.debe(jugar_hasta(p, ".tv-res-cab", acertar=1), "la práctica no termina")
    # Personalizada: una sola categoría y dificultad; aviso de banco insuficiente
    p.get_by_role("button", name="Volver al menú del Trivial").click()
    p.locator('button[aria-label$="Partida personalizada"]').click()
    p.locator('label[for="tvCatTodas"]').click()
    c.debe("al menos una categoría" in p.locator("#tvDisp").inner_text(), "sin categorías no avisa")
    p.locator('label[for="tvCat-cultos"]').click(); p.locator('label[for="tv-dif-1"]').click(); p.locator('label[for="tv-num-30"]').click()
    c.debe("solo hay" in p.locator("#tvDisp").inner_text(), f"no avisa de banco insuficiente: {p.locator('#tvDisp').inner_text()}")
    p.locator(".tv-form button[type=submit]").click()
    c.debe(esperar(p, "document.querySelector('.tv-op')"), "la personalizada no empieza")
    m = re.search(r"de (\d+)", p.locator(".tv-cont").inner_text())
    c.debe(m and int(m.group(1)) >= 1 and "Cultos" in p.locator(".tv-chip").inner_text(), "la personalizada no respeta la categoría")
    # Terminar partida: confirmación propia (sin ventanas del navegador) y resultado parcial
    p.get_by_role("button", name="Terminar partida").click(); p.get_by_role("button", name="No, seguir jugando").click()
    c.debe(p.locator(".tv-op").count() == 4, "«seguir jugando» rompe la partida")
    p.get_by_role("button", name="Terminar partida").click(); p.get_by_role("button", name="Sí, terminar").click()
    c.debe(esperar(p, "document.querySelector('.tv-res-cab')"), "terminar no muestra el resultado")
    # Reto del día: cinco preguntas, las mismas al repetir
    p.get_by_role("button", name="Volver al menú del Trivial").click()
    p.locator('button[aria-label$="Reto del día"]').click(); p.wait_for_timeout(100)
    primera = p.locator("#tvEnun").inner_text()
    c.debe(p.locator(".tv-cont").inner_text() == "Pregunta 1 de 5", "el reto no tiene cinco preguntas")
    c.debe(jugar_hasta(p, ".tv-res-cab"), "el reto no termina")
    p.get_by_role("button", name="Jugar otra vez").click(); p.wait_for_timeout(100)
    c.debe(p.locator("#tvEnun").inner_text() == primera, "el reto cambia al repetirlo el mismo día")
    # Clásica con dos jugadores hasta que alguien gane; turnos anunciados y marcados con texto
    n.ir(p, "juegos/trivial/"); esperar(p, "document.querySelector('.tv-modos')")
    p.locator('button[aria-label$="Partida clásica"]').click(); p.locator('label[for="tv-jug-2"]').click()
    p.fill("#tvAlias0", "<b>Ana</b>"); p.locator(".tv-form button[type=submit]").click()
    c.debe(p.locator(".tv-j.turno .tv-enjuego").count() == 1, "el turno no se indica con texto")
    c.debe(p.locator(".tv-jn b").first.inner_text() == "<b>Ana</b>", "el alias no se pinta como texto (posible inyección)")
    c.debe(jugar_hasta(p, ".tv-clasif", maximo=900), "la partida clásica no termina")
    c.debe(re.search(r"Gana|ganado", p.locator(".tv-tit").inner_text()), "no hay pantalla de victoria")
    # Nada sale del dispositivo ni se guarda sin permiso
    c.debe(p.evaluate("localStorage.length") == 0 and p.evaluate("document.cookie") == "", "el juego guarda datos sin que se active la opción")

@nprueba("JUE-OPC", "Trivial: gallego completo, cronómetro (agota, pausa con la pestaña oculta), récords solo si se activan y se borran al desactivarlos, compartir sin datos personales", grupo="Juegos")
def juegos_opciones(c, n):
    p = n.nueva(ruta="gl/juegos/trivial/"); esperar(p, "document.querySelector('.tv-modos')", 8000)
    txt = p.locator("#trivial").inner_text()
    c.debe("Escolle como queres xogar" in txt and "Elige" not in txt and "jugar" not in txt.lower().replace("xogar", ""), "el menú en gallego tiene textos en castellano")
    p.locator('button[aria-label$="Partida rápida"]').click()
    p.locator('label[for="tv-crono-15"]').click(); p.locator(".tv-form button[type=submit]").click()
    c.debe(p.locator(".tv-reloj").count() == 1 and "Pregunta 1 de 10" in p.locator(".tv-cont").inner_text(), "no hay cronómetro")
    # Pestaña oculta: el cronómetro se detiene (no se pierde la pregunta por cambiar de aplicación)
    p.wait_for_timeout(1200)
    p.evaluate("Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange'))")
    antes = int(p.locator(".tv-reloj .n").inner_text()); p.wait_for_timeout(3000)
    c.debe(int(p.locator(".tv-reloj .n").inner_text()) >= antes - 1, "el cronómetro sigue corriendo con la pestaña oculta")
    p.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
    p.wait_for_timeout(16500)
    c.debe("Acabouse o tempo" in p.locator(".tv-fb").inner_text(), "el tiempo no se agota a los 15 s")
    c.debe(p.locator(".tv-op.ok").count() == 1, "al agotarse no muestra la correcta")
    # Récords: activar, guardar, desactivar y borrar
    n.ir(p, "juegos/trivial/"); esperar(p, "document.querySelector('.tv-modos')")
    p.locator('label[for="tvGuardar"]').click()
    c.debe(p.evaluate("localStorage.getItem('misericordia-trivial-v1')") is not None, "no se activa el guardado")
    p.locator('button[aria-label$="Partida rápida"]').click(); p.locator(".tv-form button[type=submit]").click()
    jugar_hasta(p, ".tv-res-cab", acertar=1)
    guardado = p.evaluate("localStorage.getItem('misericordia-trivial-v1')") or ""
    c.debe('"rapida10"' in guardado and "Ana" not in guardado, f"récord no guardado o con datos de más: {guardado[:120]}")
    p.context.grant_permissions(["clipboard-read", "clipboard-write"]) if n.motor == "chromium" else None
    p.evaluate("delete navigator.share")
    p.get_by_role("button", name="Compartir el resultado").click(); p.wait_for_timeout(200)
    if n.motor == "chromium":
        t = p.evaluate("navigator.clipboard.readText()")
        url = re.search(r"https?://\S+", t)
        c.debe("Trivial de la Misericordia" in t and url and url.group(0).endswith("/juegos/trivial/"), f"texto compartido sin la dirección limpia del juego: {t[:160]}")
    p.get_by_role("button", name="Volver al menú del Trivial").click()
    c.debe("Partida rápida de 10" in p.locator(".tv-rec").inner_text(), "no muestra el récord")
    p.locator('label[for="tvGuardar"]').click()
    c.debe(p.evaluate("localStorage.getItem('misericordia-trivial-v1')") is None, "al desactivar no se borran los récords")

@nprueba("A11Y-05", "axe-core en cada pantalla del Trivial (menú, configuración, pregunta, explicación, tablero y resultados), claro y oscuro, escritorio y móvil", grupo="Accesibilidad", norma="WCAG 2.2 A y AA")
def axe_juegos(c, n):
    for esquema in ESQUEMAS:
        for vp in ({"width": 1280, "height": 900}, {"width": 390, "height": 844}):
            p = n.nueva(viewport=vp, bypass_csp=True, color_scheme=esquema).new_page()
            n.ir(p, "juegos/trivial/"); esperar(p, "document.querySelector('.tv-modos')", 8000)
            vistas = set()
            def revisar(nombre):
                if nombre in vistas: return
                vistas.add(nombre)
                for v in axe(p)["v"]: c.debe(False, f"Trivial · {nombre} ({vp['width']} px, {esquema}): {v['id']} [{v['impacto']}] ×{v['n']} → {', '.join(v['ej'])[:140]}")
            revisar("menú")
            p.locator('button[aria-label$="Partida personalizada"]').click(); revisar("configuración")
            p.get_by_role("button", name="Cancelar").click()
            p.locator('button[aria-label$="Partida clásica"]').click(); p.locator('label[for="tv-jug-3"]').click(); p.locator(".tv-form button[type=submit]").click()
            jugar_hasta(p, ".tv-clasif", maximo=40, al_ver=revisar)
            p.get_by_role("button", name="Terminar partida").click(); revisar("confirmación"); p.get_by_role("button", name="Sí, terminar").click()
            revisar("resultados")

# ---------- Cofradía Manager 2.0 ----------
PARTIDAS = Path(__file__).resolve().parent / "datos-prueba"
def mg_etapa(p):
    return p.evaluate("window.ManagerUI && ManagerUI.est.S ? ManagerUI.est.S.etapa : null")

def mg_cerrar_eventos(p, al_ver=None):
    """Resuelve los acontecimientos de temporada abiertos (primera opción posible) y devuelve cuántos había."""
    k = 0
    for _ in range(12):
        p.wait_for_timeout(60)
        if not p.locator("#mgDialogo").count(): break
        if al_ver: al_ver("acontecimiento")
        p.locator("#mgDialogo .mg-op:not([aria-disabled])").first.click()
        p.locator("#mgDialogo .btn.lleno").click(); k += 1
    return k

def mg_turno(p):
    """Usa las acciones recomendadas o rápidas del turno y lo termina (con confirmación si sobran acciones)."""
    for _ in range(6):
        b = p.locator(".mg-rapidas .mg-acc-b:not([aria-disabled]):visible")
        if not b.count() or p.locator("#mgDialogo").count(): break
        b.first.click(); p.wait_for_timeout(30)
    if p.locator("#mgDialogo").count(): return
    p.locator(".mg-terminar").click()
    if p.locator(".mg-confirma").count(): p.locator(".mg-confirma .btn.lleno").click()

def mg_temporada(p, c, hasta_semana=13, al_ver=None):
    """Juega semanas de Cuaresma hasta la semana pedida o el Jueves Santo."""
    for _ in range(16):
        mg_cerrar_eventos(p, al_ver)
        if mg_etapa(p) != "semanas": return
        sem = p.evaluate("ManagerUI.est.S.temporada.semana")
        if sem >= hasta_semana: return
        mg_turno(p)

def mg_jueves(p, c, al_ver=None, comprobar=True):
    fases = 0
    while p.locator(".mg-jueves").count() and fases < 40:
        if al_ver: al_ver("jueves-" + p.locator(".mg-jtarjeta h3").inner_text())
        if comprobar: c.debe(p.evaluate("document.activeElement.matches('.mg-jtarjeta h3')"), f"Jueves, fase {fases + 1}: el foco no va al encabezado")
        ops = p.locator(".mg-jtarjeta .mg-op"); txt = " ".join(ops.all_inner_texts())
        if "Salir a la hora" in txt: p.get_by_role("button", name=re.compile("^Salir a la hora")).click()
        else: ops.first.click()
        p.wait_for_timeout(60); fases += 1
    return fases

def mg_elegir(p, modo="carrera", dificultad="experimentado", semilla="2027", tutorial="omitir"):
    p.get_by_role("button", name=re.compile("^(Nueva|Nova) partida")).click()
    esperar(p, "document.querySelector('.mg-elegir input[name=mgEsc]')", 5000)
    p.locator(f"input[name=mgModo][value={modo}]").check(); p.locator(f"input[name=mgDif][value={dificultad}]").check()
    p.locator("#mgSemilla").fill(semilla); p.locator(".mg-empezar").click()
    if modo == "carrera":
        esperar(p, "document.querySelector('#mgTut')", 3000)
        if tutorial == "omitir" and p.locator("#mgTut").count(): p.locator("#mgTut .btn").last.click()

def mg_importar(p, texto, nombre="partida.json"):
    p.locator("#mgImport").set_input_files(files=[{"name": nombre, "mimeType": "application/json", "buffer": texto.encode() if isinstance(texto, str) else texto}])

@nprueba("CMG-NAV", "Cofradía Manager, temporada independiente en navegador real: elección de modo, acontecimientos en diálogo, departamentos, cortejo, sala de control del Jueves Santo e informe, con foco correcto y sin errores", grupo="Juegos", reintentos=2)
def manager_partida(c, n):
    p = n.nueva(ruta="juegos/")
    c.debe(p.locator('.jg-tarjeta a[href$="juegos/cofradia-manager/"]').count() == 1, "la portada de juegos no enlaza a Cofradía Manager")
    n.ir(p, "juegos/cofradia-manager/")
    c.debe(esperar(p, "document.querySelector('.mg-portada')", 8000), "Cofradía Manager no carga sus datos")
    c.debe(p.locator(".mg-hero img").count() == 1 and p.locator(".mg-hero img").evaluate("i => i.getBoundingClientRect().width > 200"), "falta la foto de portada o no se ve")
    c.debe("Hermano Mayor" in p.locator(".mg-portada").inner_text(), "la portada no habla del Hermano Mayor")
    c.debe(p.evaluate("performance.getEntriesByType('resource').filter(r => r.name.includes('carrera.json')).length") == 0, "carga los datos de carrera antes de elegir partida")
    p.get_by_role("button", name="Nueva partida").click()
    c.debe(p.evaluate("document.activeElement.matches('.mg-tit')"), "al cambiar de pantalla el foco no va al encabezado")
    c.debe(p.locator("input[name=mgDif]").count() == 3, "no hay tres dificultades")
    c.debe(esperar(p, "document.querySelectorAll('input[name=mgEsc]').length === 6", 5000), "no aparecen los seis escenarios")
    p.locator("input[name=mgModo][value=temporada]").check()
    c.debe(p.locator("input[name=mgEsc]").first.is_hidden() and p.locator("input[name=mgAnio]").count() == 5, "el modo temporada no deja elegir el año")
    p.locator("input[name=mgAnio][value='2029']").check(); p.locator("#mgSemilla").fill("2027")
    p.locator(".mg-empezar").click()
    c.debe(esperar(p, "document.querySelector('.mg-hud')"), "no empieza la temporada")
    c.debe("2029" in p.locator(".mg-hud").inner_text(), "la temporada no es del año elegido")
    c.debe(esperar(p, "document.querySelector('#mgDialogo[open]')", 3000), "la semana 1 no abre el acontecimiento de inicio de temporada")
    if p.locator("#mgDialogo").count():
        c.debe(p.evaluate("document.activeElement.closest('#mgDialogo') !== null"), "el acontecimiento no es un diálogo modal con el foco dentro")
        p.keyboard.press("Escape"); c.debe(p.locator("#mgDialogo[open]").count() == 1, "Escape cierra el acontecimiento sin decidir")
    mg_cerrar_eventos(p)
    c.debe(p.locator(".mg-pips span.on").count() == 3, "experimentado no empieza con 3 acciones")
    deps = p.locator(".mg-dep").evaluate_all("l => l.map(b => b.dataset.dep)")
    c.debe(deps == ["inicio", "calendario", "equipos", "patrimonio", "bandas", "procesion", "gj"], f"departamentos de temporada inesperados: {deps}")
    for d in deps:
        p.locator(f'.mg-dep[data-dep="{d}"]').click()
        c.debe(p.locator(f'.mg-dep[data-dep="{d}"][aria-current=page]').count() == 1, f"el departamento {d} no queda marcado")
        c.debe(p.evaluate("document.activeElement.matches('.mg-vista h3')"), f"{d}: el foco no va al encabezado de la vista")
    p.locator('.mg-dep[data-dep="procesion"]').click()
    c.debe(p.locator(".mg-mapa .tr").count() >= 6, "el plano esquemático no dibuja los tramos")
    c.debe("esquemático" in p.locator(".mg-vista").inner_text(), "el plano no avisa de que es esquemático")
    blo = p.locator(".mg-acc-b[aria-disabled]").first
    c.debe(blo.count() == 1 and blo.locator(".m").inner_text().strip() != "", "una acción bloqueada no explica por qué")
    antes = p.locator(".mg-cortejo li .n b").all_inner_texts()
    p.locator(".mg-cortejo li").nth(1).locator(".mg-mv").first.click()
    despues = p.locator(".mg-cortejo li .n b").all_inner_texts()
    c.debe(despues[0] == antes[1] and despues[1] == antes[0], "subir un elemento del cortejo no lo mueve")
    c.debe(p.evaluate("document.activeElement.classList.contains('mg-mv')"), "tras mover, el foco se pierde")
    p.locator('.mg-dep[data-dep="inicio"]').click()
    p.locator(".mg-terminar").click(); c.debe(p.locator(".mg-confirma").count() == 1, "no pide confirmación al terminar con acciones sin usar")
    p.get_by_role("button", name="No, seguir").click(); c.debe(p.locator(".mg-confirma").count() == 0, "no se puede volver atrás")
    mg_temporada(p, c)
    c.debe(esperar(p, "document.querySelector('.mg-jueves')"), "no llega al Jueves Santo")
    c.debe(p.locator(".mg-horas li").count() == 9 and p.locator(".mg-sala").count() == 1, "el Jueves Santo no tiene línea de horas y sala de control")
    vio_cortejo = False
    for _ in range(40):
        if not p.locator(".mg-jueves").count(): break
        if p.locator(".mg-sala .cortejo .el").count() >= 6: vio_cortejo = True
        c.debe(p.evaluate("document.activeElement.matches('.mg-jtarjeta h3')"), "Jueves Santo: el foco no va al encabezado de la fase")
        ops = p.locator(".mg-jtarjeta .mg-op"); txt = " ".join(ops.all_inner_texts())
        if "Salir a la hora" in txt: p.get_by_role("button", name=re.compile("^Salir a la hora")).click()
        else: ops.first.click()
        p.wait_for_timeout(80)
    c.debe(vio_cortejo, "la sala de control no dibuja las siluetas del cortejo")
    c.debe(esperar(p, "document.querySelector('.mg-informe')"), "no llega al informe")
    c.debe(p.locator(".mg-indic li").count() == 10, "el informe no tiene diez indicadores")
    c.debe("devoción" in p.locator(".mg-informe").inner_text(), "falta la nota de que no se valora la devoción")
    c.debe(p.evaluate("localStorage.length") == 0, "guarda la partida sin que se pida")
    p.get_by_role("button", name="Jugar otra temporada").click()
    c.debe(esperar(p, "document.querySelector('.mg-elegir')"), "no deja empezar otra partida")

@nprueba("CMG-CAR", "Cofradía Manager 2.0, carrera en navegador real: tutorial, planificación anual con validación, trece departamentos, bandeja, proyectos y delegación, reasignación de fondos, Cuaresma, Jueves Santo, turnos mensuales y balance hasta el plan del año siguiente", grupo="Juegos", reintentos=1)
def manager_carrera(c, n):
    p = n.nueva(ruta="juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')", 8000)
    mg_elegir(p, dificultad="principiante", semilla="7", tutorial="ver")
    c.debe(p.locator("#mgTut[open]").count() == 1, "la carrera no empieza con el tutorial")
    pasos = 0
    while p.locator("#mgTut").count() and pasos < 10:
        c.debe(p.evaluate("document.activeElement.matches('#mgTut h3')"), f"tutorial, paso {pasos + 1}: el foco no va al título")
        b = p.get_by_role("button", name=re.compile("^(Siguiente|Empezar a jugar)$")); b.click(); pasos += 1; p.wait_for_timeout(80)
    c.debe(pasos == 5 and p.locator("#mgTut").count() == 0, f"el tutorial no tiene cinco pasos ({pasos})")
    c.debe(esperar(p, "document.querySelector('.mg-plan')"), "no abre la planificación anual")
    # El reparto no suma 100: no deja aprobar
    p.locator('[data-k="rep-:funcionamiento"]').click()
    c.debe(p.locator(".mg-suma.mal").count() == 1 and p.locator(".mg-plan .btn.lleno[aria-disabled]").count() == 1, "un reparto que no suma 100 se puede aprobar")
    p.locator(".mg-plan .btn.lleno").click(force=True); c.debe(p.locator(".mg-plan").count() == 1, "aprueba un reparto inválido")
    p.locator('[data-k="rep+:funcionamiento"]').click()
    c.debe(p.locator(".mg-suma.ok").count() == 1, "al corregir el reparto no queda válido")
    chk = p.locator(".mg-plan .mg-checks").nth(0).locator("input")
    chk.nth(0).check(); chk.nth(1).check(); chk.nth(2).click()
    c.debe(not chk.nth(2).is_checked(), "deja elegir más de dos objetivos secundarios")
    p.locator(".mg-plan .mg-checks").nth(1).locator("input").first.check()
    p.get_by_role("button", name="Aprobar el plan y empezar la Cuaresma").click()
    c.debe(esperar(p, "document.querySelector('.mg-hud')"), "no empieza la Cuaresma")
    mg_cerrar_eventos(p)
    deps = p.locator(".mg-dep").evaluate_all("l => l.map(b => b.dataset.dep)")
    c.debe(len(deps) == 16 and "tienda" in deps, f"la carrera no tiene dieciséis departamentos con tienda ({len(deps)})")
    for d in deps:
        p.locator(f'.mg-dep[data-dep="{d}"]').click()
        c.debe(p.locator(".mg-vista h3").count() >= 1, f"{d}: la vista está vacía")
        cons = p.locator(".mg-consejo .mg-x")
        if cons.count(): cons.click(); c.debe(p.locator(".mg-consejo").count() == 0, f"{d}: el consejo no se cierra")
    p.locator('.mg-dep[data-dep="p2031"]').click()
    c.debe(p.locator(".mg-gantt").count() == 1, "Proyecto 2031 no tiene el diagrama de Gantt")
    c.debe("José Bello Lagüela" in p.locator(".mg-vista").text_content(), "falta la entrevista a José Bello Lagüela como primer hito del documental")
    c.debe("no se inventan" in p.locator(".mg-vista").inner_text(), "el documental no avisa de que no se inventan declaraciones")
    mg_temporada(p, c)
    c.debe(esperar(p, "document.querySelector('.mg-jueves')"), "la carrera no llega al Jueves Santo")
    mg_jueves(p, c)
    c.debe(esperar(p, "document.querySelector('.mg-informe')"), "la carrera no llega al informe de la Semana Santa")
    p.locator(".mg-informe .btn.lleno").click()
    c.debe(esperar(p, "ManagerUI.est.S.etapa === 'post'"), "no pasa a los turnos mensuales")
    # Bandeja: responder una decisión pendiente
    if p.locator(".mg-hud-bandeja .n").count():
        p.locator(".mg-hud-bandeja").click()
        op = p.locator(".mg-msg .mg-op:not([aria-disabled])").first
        if op.count():
            n0 = p.locator(".mg-msg.abierto").count(); op.click(); p.wait_for_timeout(100)
            c.debe(p.locator(".mg-msg.abierto").count() == n0 - 1, "responder una decisión no la cierra")
    # Recursos: reasignar con pérdida
    p.locator('.mg-dep[data-dep="recursos"]').click()
    antes = p.evaluate("ManagerUI.est.S.economia.fondos.reserva")
    p.locator("#mgDe").select_option("reserva"); p.locator("#mgA").select_option("proyectos"); p.locator("#mgCant").fill("2")
    p.locator('[data-k="reasignar"]').click(); p.wait_for_timeout(50)
    c.debe(p.evaluate("ManagerUI.est.S.economia.fondos.reserva") <= antes - 2 or antes < 2, "reasignar no mueve fondos")
    # Proyecto: delegar y dejar de delegar
    p.locator('.mg-dep[data-dep="p2031"]').click()
    dl = p.locator('[data-k$=":del"]').first
    if dl.count():
        k = dl.get_attribute("data-k"); estado = dl.get_attribute("aria-pressed"); dl.click(); p.wait_for_timeout(50)
        c.debe(p.locator(f'[data-k="{k}"]').get_attribute("aria-pressed") != estado, "delegar no cambia el estado del proyecto")
        c.debe(p.evaluate("document.activeElement.dataset.k") == k, "tras delegar, el foco se pierde")
    turnos = 0
    while mg_etapa(p) == "post" and turnos < 10:
        p.locator('.mg-dep[data-dep="inicio"]').click(); mg_turno(p); p.wait_for_timeout(50); turnos += 1
    c.debe(turnos == 6, f"el año no tiene seis turnos mensuales ({turnos})")
    c.debe(esperar(p, "document.querySelector('.mg-balance')"), "no hay balance anual")
    c.debe(p.locator(".mg-balance .mg-indic li").count() == 10, "el balance anual no tiene diez indicadores")
    p.locator(".mg-balance .btn.lleno").click()
    c.debe(esperar(p, "document.querySelector('.mg-plan')") and "2028" in p.locator(".mg-tit").inner_text(), "no empieza el plan de 2028")
    c.debe(p.evaluate("localStorage.length") == 0, "la carrera guarda sin que se pida")

@nprueba("CMG-FIN", "Cofradía Manager 2.0: partidas avanzadas importadas (estadísticas con gráficos de 2027–2028, aniversario de 2031 con capacidad de voluntarios y memoria final), móvil con menú de departamentos", grupo="Juegos")
def manager_final(c, n):
    p = n.nueva(ruta="juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')", 8000)
    mg_importar(p, (PARTIDAS / "carrera-2029-post.json").read_text(encoding="utf-8"))
    c.debe(esperar(p, "document.querySelector('.mg-hud')"), "no importa una carrera de 2029")
    p.locator('.mg-dep[data-dep="estadisticas"]').click()
    c.debe(p.locator(".mg-graf2").count() >= 5, "estadísticas sin los gráficos de la evolución")
    c.debe(p.locator(".mg-graf2").first.get_attribute("aria-label").count("2028") >= 1, "los gráficos no tienen descripción textual con los datos")
    c.debe(p.locator(".mg-vista .mg-tabla").count() >= 2, "estadísticas sin tablas")
    p.locator('.mg-dep[data-dep="archivo"]').click()
    c.debe(p.locator(".mg-tablon li").count() >= 10, "el archivo histórico no tiene el historial de decisiones")
    p.locator('.mg-dep[data-dep="patrimonio"]').click()
    txt = p.locator(".mg-vista").inner_text()
    c.debe("ficticio" in txt.lower() or "simulad" in txt.lower(), "el patrimonio no avisa de que los estados son simulados")
    c.debe(p.locator(".ficha").count() == 14, "no están las catorce fichas")
    n.ir(p, "juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
    mg_importar(p, (PARTIDAS / "carrera-2031-aniversario.json").read_text(encoding="utf-8"))
    c.debe(esperar(p, "document.querySelector('.mg-aniv')"), "no abre el aniversario de 2031")
    boton = p.get_by_role("button", name="Celebrar el aniversario")
    c.debe(boton.get_attribute("aria-disabled") == "true", "deja celebrar sin elegir actos")
    for i in range(p.locator(".mg-checks.actos input:not([disabled])").count()):
        p.locator(".mg-checks.actos input:not([disabled])").nth(i).check()
        if p.locator(".mg-aniv-estado .mg-aviso").count() or boton.get_attribute("aria-disabled"): p.locator(".mg-checks.actos input:not([disabled])").nth(i).uncheck()
    c.debe(boton.get_attribute("aria-disabled") is None, "no se puede celebrar con actos viables")
    boton.click()
    c.debe(esperar(p, "document.querySelector('.mg-memoria')"), "no llega a la memoria final")
    t = p.locator(".mg-memoria").inner_text()
    c.debe("2031" in t and p.locator(".mg-memoria .mg-logros li").count() == 12, "la memoria final no muestra el aniversario y los doce logros")
    c.debe("devoción" in t, "la memoria no recuerda que no se valora la devoción")
    q = n.nueva(ruta="juegos/cofradia-manager/", viewport={"width": 390, "height": 844}); esperar(q, "document.querySelector('.mg-portada')", 8000)
    mg_importar(q, (PARTIDAS / "carrera-2029-post.json").read_text(encoding="utf-8")); esperar(q, "document.querySelector('.mg-hud')")
    c.debe(q.locator(".mg-dep-sel").is_visible() and not q.locator(".mg-nav ul").is_visible(), "en móvil no se usa el menú desplegable de departamentos")
    for d in q.locator("#mgDepSel option").evaluate_all("l => l.map(o => o.value)"):
        q.locator("#mgDepSel").select_option(d); q.wait_for_timeout(30)
        c.debe(q.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), f"móvil: {d} desborda en horizontal")
        pequenos = q.evaluate("[...document.querySelectorAll('.mg button:not([disabled]), .mg summary, .mg select')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.className || b.textContent).slice(0, 3)")
        c.debe(not pequenos, f"móvil ({d}): controles de menos de 44 px: {pequenos}")

@nprueba("CMG-CUL", "Cofradía Manager: cultos y relaciones jugables en una partida: programar un acto, invitar a una hermandad vecina, preparar, celebrar y evaluar una procesión, y que todo sobrevive a guardar y recargar", grupo="Juegos")
def manager_cultos(c, n):
    p = n.nueva(ruta="juegos/cofradia-manager/", accept_downloads=True); esperar(p, "document.querySelector('.mg-portada')", 8000)
    mg_elegir(p, dificultad="principiante", semilla="7", tutorial="omitir")
    p.get_by_role("button", name="Aprobar el plan y empezar la Cuaresma").click()
    esperar(p, "document.querySelector('.mg-hud')"); mg_cerrar_eventos(p)
    p.locator('[data-dep="cultos"]').click(); esperar(p, "document.querySelector('#mgCultoFecha')", 5000)
    c.debe(p.locator("h3", has_text=re.compile("Cultos")).count() >= 1, "el departamento de cultos no se abre desde el menú")
    anio = p.evaluate("ManagerUI.est.S.anio"); acc0 = p.evaluate("(S => S.etapa === 'semanas' ? S.temporada.acciones : S.acciones)(ManagerUI.est.S)")
    p.locator("#mgCultoFecha").fill(f"{anio}-03-01")
    p.locator("article", has_text=re.compile("Eucaristía")).get_by_role("button", name=re.compile("Programar")).click()
    c.debe(p.evaluate("ManagerUI.est.S.culto.actos.length") == 1, "programar la eucaristía no guarda el acto en la partida")
    p.locator("article", has_text=re.compile("Hermandad vecina A")).get_by_role("button", name=re.compile("Invitar")).click()
    c.debe(p.evaluate("ManagerUI.est.S.culto.relaciones.find(r => r.id === 'hv-a').confianza") != 30, "invitar no actualiza la relación")
    c.debe(p.evaluate("(S => S.etapa === 'semanas' ? S.temporada.acciones : S.acciones)(ManagerUI.est.S)") <= acc0 - 1, "invitar no descuenta la acción")
    # Procesión ordinaria sin coste: preparar, celebrar y evaluar
    p.locator('input[aria-label="Presupuesto (u.)"]').fill("0")
    p.get_by_role("button", name=re.compile("Preparar procesión")).click()
    c.debe(p.evaluate("ManagerUI.est.S.culto.procesiones.length") == 1, "no se puede preparar la procesión")
    p.get_by_role("button", name=re.compile("Celebrar procesión")).click()
    p.get_by_role("button", name=re.compile("Evaluar procesión")).click()
    c.debe(p.evaluate("ManagerUI.est.S.culto.procesiones[0].estado") == "evaluada", "la procesión no llega a evaluada")
    # Guardar, recargar y recuperar: el acto, la relación y la procesión siguen en la partida
    p.locator(".mg-partida summary").click(); p.locator('[data-k="guardar:1"]').click()
    n.ir(p, "juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
    p.locator('[data-k="cargar:1"]').click(); esperar(p, "document.querySelector('.mg-hud')")
    c.debe(p.evaluate("ManagerUI.est.S.culto.actos.length") == 1 and p.evaluate("ManagerUI.est.S.culto.procesiones[0].estado") == "evaluada", "la partida no conserva los cultos tras recargar")
    c.debe(p.evaluate("ManagerUI.est.S.culto.relaciones.find(r => r.id === 'hv-a').confianza") != 30, "la relación no se conserva tras recargar")

@nprueba("CMG-ALM", "Cofradía Manager: almacenes en escena 2.5D jugable: trono desde el inicio, selección de plazas, ampliación que cobra y sube la capacidad, y persistencia tras guardar y recargar")
def manager_almacen(c, n):
    p = n.nueva(ruta="juegos/cofradia-manager/", accept_downloads=True); esperar(p, "document.querySelector('.mg-portada')", 8000)
    mg_elegir(p, dificultad="principiante", semilla="7", tutorial="omitir")
    p.get_by_role("button", name="Aprobar el plan y empezar la Cuaresma").click()
    esperar(p, "document.querySelector('.mg-hud')"); mg_cerrar_eventos(p)
    p.locator('[data-dep="almacen"]').click(); esperar(p, "document.querySelector('.mg-escena')", 5000)
    c.debe(p.locator(".mg-plaza").count() == 12, "el almacén inicial no tiene doce plazas")
    c.debe(p.locator(".mg-plaza.trono").count() == 1, "el trono del Ecce-Homo no está en el almacén desde el inicio")
    p.evaluate("(S => { S.economia.fondos.conservacion = 500; if (S.etapa === 'semanas' && S.temporada) S.temporada.acciones = 4; else S.acciones = 4; })(ManagerUI.est.S)")
    p.locator('[data-k="almacen-1"]').click()
    c.debe(p.locator(".mg-escena").locator("[aria-pressed=true]").count() == 1, "la plaza seleccionada no se marca")
    c.debe(re.search(r"Plaza libre", p.locator("section.mg-sec[aria-live]").inner_text()) is not None, "el panel no muestra la plaza libre")
    f0 = p.evaluate("ManagerUI.est.S.economia.fondos.conservacion")
    p.locator('[data-k="almacen-ampliar"]').click()
    c.debe(p.evaluate("ManagerUI.est.S.almacen.nivel") == 1, "la ampliación no se aplica")
    c.debe(p.locator(".mg-plaza").count() == 18, "la ampliación no muestra las nuevas plazas")
    c.debe(p.evaluate("ManagerUI.est.S.economia.fondos.conservacion") == f0 - 120, "la ampliación no cobra de conservación")
    p.locator(".mg-partida summary").click(); p.locator('[data-k="guardar:1"]').click()
    n.ir(p, "juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
    p.locator('[data-k="cargar:1"]').click(); esperar(p, "document.querySelector('.mg-hud')")
    c.debe(p.evaluate("ManagerUI.est.S.almacen.nivel") == 1, "la ampliación no persiste tras recargar")

@nprueba("CMG-VIS", "Cofradía Manager: rediseño visual en escritorio y móvil: menú de fotografías, cabecera y tienda con imagen por categoría; capturas reales guardadas en docs/cofradia-manager/redesign/capturas")
def manager_visual(c, n):
    import pathlib
    carpeta = pathlib.Path(__file__).resolve().parent.parent / "docs/cofradia-manager/redesign/capturas"; carpeta.mkdir(parents=True, exist_ok=True)
    for nombre, vp, movil in [("escritorio", {"width": 1280, "height": 900}, False), ("movil", {"width": 390, "height": 844}, True)]:
        p = n.nueva(ruta="juegos/cofradia-manager/", viewport=vp, is_mobile=movil, has_touch=movil, accept_downloads=True); esperar(p, "document.querySelector('.mg-portada')", 8000)
        p.screenshot(path=str(carpeta / f"{nombre}-01-portada.png"), animations="disabled")
        mg_elegir(p, dificultad="principiante", semilla="7", tutorial="omitir")
        p.get_by_role("button", name="Aprobar el plan y empezar la Cuaresma").click()
        esperar(p, "document.querySelector('.mg-hud')"); mg_cerrar_eventos(p)
        p.screenshot(path=str(carpeta / f"{nombre}-02-hud-menu.png"), animations="disabled")
        if not movil:
            c.debe(p.locator(".mg-dep").first.bounding_box()["height"] >= 100, "el menú de escritorio no se muestra como franja de fotografías")
        if movil: p.locator("#mgDepSel").select_option("recursos")
        else: p.locator('[data-dep="recursos"]').first.click()
        esperar(p, "document.querySelector('.mg-tienda-card, .mg-vista')", 5000)
        if p.locator(".mg-tienda-card").count(): p.locator(".mg-tienda-card").first.scroll_into_view_if_needed()
        p.screenshot(path=str(carpeta / f"{nombre}-03-tienda.png"), animations="disabled")
        c.debe(p.locator(".mg-tienda-card[data-cat]").count() >= 1 or p.locator(".mg-vista").count() >= 1, "la vista no se ha renderizado")

@nprueba("CMG-OPC", "Cofradía Manager: gallego, tres ranuras de guardado solo si se pide, autoguardado opcional, migración de partidas 1.0, recuperación de un guardado dañado, importación con validación estricta y movimiento reducido", grupo="Juegos")
def manager_opciones(c, n):
    p = n.nueva(ruta="gl/juegos/cofradia-manager/", accept_downloads=True); esperar(p, "document.querySelector('.mg-portada')", 8000)
    c.debe("Irmán Maior" in p.locator(".mg-portada").inner_text(), "la portada no está en gallego")
    mg_elegir(p, modo="temporada", dificultad="principiante", semilla="3")
    esperar(p, "document.querySelector('.mg-hud')")
    mg_temporada(p, c, hasta_semana=3)
    c.debe(p.evaluate("ManagerUI.est.S.temporada.semana") == 3 and re.search(r"Semana 3", p.locator(".mg-hud-fecha b").inner_text()), "no avanza semanas en gallego")
    c.debe(p.evaluate("localStorage.length") == 0, "escribe en el navegador sen pedilo")
    mg_cerrar_eventos(p); p.locator(".mg-partida summary").click(); p.locator('[data-k="guardar:1"]').click()
    g = p.evaluate("localStorage.getItem('misericordia-manager-v2')") or ""
    c.debe('cofradia-manager' in g and json.loads(g)["ranuras"][1] is not None, "non se garda na rañura 2")
    c.debe(not re.search(r"nome|nombre|email|correo", g, re.I), "o gardado ten datos persoais")
    with p.expect_download() as d: p.locator(".mg-partida").locator(".btn", has_text=re.compile("Exportar")).first.click()
    txt = Path(d.value.path()).read_text(encoding="utf-8")
    c.debe(json.loads(txt)["juego"] == "cofradia-manager" and json.loads(txt)["version"] == 2, "a exportación non é unha partida 2.0")
    n.ir(p, "gl/juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
    p.locator('[data-k="cargar:1"]').click(); esperar(p, "document.querySelector('.mg-hud')")
    c.debe(p.evaluate("ManagerUI.est.S.temporada.semana") == 3, "cargar non recupera a semana gardada")
    p.locator(".mg-partida summary").click(); p.locator('[data-k="borrar:1"]').click(); p.locator(".mg-conf .btn.lleno").click()
    c.debe(json.loads(p.evaluate("localStorage.getItem('misericordia-manager-v2')"))["ranuras"][1] is None, "borrar non elimina a rañura")
    p.locator("#mgAuto").check()
    c.debe(json.loads(p.evaluate("localStorage.getItem('misericordia-manager-v2')"))["auto"] is True, "o autogardado non se activa")
    mg_turno(p); mg_cerrar_eventos(p)
    c.debe(json.loads(json.loads(p.evaluate("localStorage.getItem('misericordia-manager-v2')"))["ranuras"][0]["texto"])["carrera"]["temporada"]["semana"] == 4, "o autogardado non garda ao pasar de semana")
    # Importar: un archivo manipulado se rechaza; con código no se ejecuta nada
    n.ir(p, "gl/juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
    malo = json.loads(txt); malo["carrera"]["temporada"]["recursos"] = 999999
    mg_importar(p, json.dumps(malo), "mala.json")
    c.debe(esperar(p, "document.querySelector('.mg-error-txt')"), "un arquivo manipulado non mostra aviso")
    c.debe(p.locator(".mg-hud").count() == 0, "acepta unha partida manipulada")
    p.evaluate("window.__x = 0")
    trampa = json.loads(txt); trampa["carrera"]["historial"] = [{"tipo": "<img src=x onerror=window.__x=1>", "a": 2027}]
    mg_importar(p, json.dumps(trampa), "t.json"); p.wait_for_timeout(300)
    c.debe(p.evaluate("window.__x") == 0 and p.locator(".mg-hud").count() == 0, "un arquivo importado executa código ou acéptase")
    mg_importar(p, json.dumps(trampa).replace('"historial"', '"__proto__":{"x":1},"historial2"'), "p.json"); p.wait_for_timeout(300)
    c.debe(p.evaluate("({}).x") is None and p.locator(".mg-hud").count() == 0, "un arquivo con __proto__ contamina obxectos ou acéptase")
    mg_importar(p, txt, "boa.json")
    c.debe(esperar(p, "document.querySelector('.mg-hud')"), "non importa unha partida exportada")
    # Partida 1.0 en el navegador: se ofrece migrar, exportar o dejarla
    v1 = (PARTIDAS / "partida-v1-en-curso.json").read_text(encoding="utf-8")
    p.evaluate("t => { localStorage.clear(); localStorage.setItem('misericordia-manager-v1', t); }", v1)
    n.ir(p, "juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
    c.debe(p.locator(".mg-v1").count() == 1, "no se ofrece migrar la partida 1.0")
    p.locator(".mg-v1 .btn.lleno").click()
    c.debe(esperar(p, "document.querySelector('.mg-hud')") and p.evaluate("ManagerUI.est.S.modo") == "temporada", "la partida 1.0 no se migra a temporada independiente")
    c.debe(p.evaluate("ManagerUI.est.S.temporada.semana") == 2, "la migración no conserva la semana")
    c.debe(p.evaluate("localStorage.getItem('misericordia-manager-v1')") == v1, "la migración borra o cambia la partida 1.0")
    # Guardado dañado: se avisa y se puede exportar o borrar
    p.evaluate("localStorage.setItem('misericordia-manager-v2', '{\"ranuras\":[1,2]')")
    n.ir(p, "juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
    c.debe(p.locator(".mg-portada [role=alert]").count() == 1, "un guardado dañado no se avisa")
    p.locator('[data-k="borrar-todo"]').click(); p.locator(".mg-conf .btn.lleno").click()
    c.debe(p.evaluate("localStorage.getItem('misericordia-manager-v2')") is None and p.locator(".mg-portada [role=alert]").count() == 0, "no se puede borrar un guardado dañado")
    q = n.nueva(ruta="juegos/cofradia-manager/", reduced_motion="reduce"); esperar(q, "document.querySelector('.mg-portada')", 8000)
    mg_elegir(q, modo="temporada"); esperar(q, "document.querySelector('.mg-hud')"); mg_cerrar_eventos(q)
    c.debe(q.evaluate("getComputedStyle(document.querySelector('.mg-anillo .valor')).transitionDuration") in ("0s", "0s, 0s"), "con movimiento reducido sigue habiendo transiciones")

@nprueba("A11Y-06", "axe-core en cada pantalla de Cofradía Manager 2.0 (portada, elección, tutorial, plan, trece departamentos, acontecimiento, Jueves Santo, informe, balance, aniversario y memoria), escritorio y móvil", grupo="Accesibilidad", norma="WCAG 2.2 A y AA")
def axe_manager(c, n):
    for vp in ({"width": 1280, "height": 900}, {"width": 390, "height": 844}):
        p = n.nueva(viewport=vp, bypass_csp=True).new_page()
        n.ir(p, "juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')", 8000)
        vistas = set()
        def revisar(nombre):
            if nombre in vistas: return
            vistas.add(nombre)
            # Los avisos flotantes son pasajeros, sin puntero ni lectura (se anuncian por la región viva): se espera a que
            # desaparezcan para que axe no los tome por algo que tapa los botones de debajo
            esperar(p, "!document.querySelector('.mg-toast')", 5000)
            # En móvil la barra de «terminar turno» es fija abajo y tapa durante el desplazamiento lo que pasa por debajo; axe
            # lo mide en la posición de scroll del momento. Se revisa desde arriba (el foco nunca queda tapado: scroll-padding)
            p.evaluate("scrollTo(0, 0)")
            for v in axe(p)["v"]: c.debe(False, f"Manager · {nombre} ({vp['width']} px): {v['id']} [{v['impacto']}] ×{v['n']} → {', '.join(v['ej'])[:140]}")
        revisar("portada")
        p.get_by_role("button", name="Nueva partida").click(); esperar(p, "document.querySelector('input[name=mgEsc]')", 5000); revisar("elección")
        p.locator("input[name=mgDif][value=mayor]").check(); p.locator(".mg-empezar").click(); esperar(p, "document.querySelector('#mgTut')", 3000); revisar("tutorial")
        p.locator("#mgTut .btn").last.click(); esperar(p, "document.querySelector('.mg-plan')"); revisar("plan")
        p.get_by_role("button", name="Aprobar el plan y empezar la Cuaresma").click(); esperar(p, "document.querySelector('.mg-hud')")
        mg_cerrar_eventos(p, revisar)
        def deptos(pre):
            for d in p.locator(".mg-dep").evaluate_all("l => l.map(b => b.dataset.dep)") if vp["width"] > 900 else p.locator("#mgDepSel option").evaluate_all("l => l.map(o => o.value)"):
                if vp["width"] > 900: p.locator(f'.mg-dep[data-dep="{d}"]').click()
                else: p.locator("#mgDepSel").select_option(d)
                revisar(pre + d)
            if vp["width"] > 900: p.locator('.mg-dep[data-dep="inicio"]').click()
            else: p.locator("#mgDepSel").select_option("inicio")
        deptos("cuaresma-")
        mg_temporada(p, c, al_ver=revisar)
        mg_jueves(p, c, al_ver=revisar, comprobar=False)
        esperar(p, "document.querySelector('.mg-informe')"); revisar("informe")
        n.ir(p, "juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
        mg_importar(p, (PARTIDAS / "carrera-2029-post.json").read_text(encoding="utf-8")); esperar(p, "document.querySelector('.mg-hud')")
        deptos("turno-")
        while mg_etapa(p) == "post": mg_turno(p); p.wait_for_timeout(40)
        esperar(p, "document.querySelector('.mg-balance')"); revisar("balance")
        n.ir(p, "juegos/cofradia-manager/"); esperar(p, "document.querySelector('.mg-portada')")
        mg_importar(p, (PARTIDAS / "carrera-2031-aniversario.json").read_text(encoding="utf-8")); esperar(p, "document.querySelector('.mg-aniv')"); revisar("aniversario")
        p.locator(".mg-checks.actos input:not([disabled])").first.check(); p.get_by_role("button", name="Celebrar el aniversario").click()
        esperar(p, "document.querySelector('.mg-memoria')"); revisar("memoria")

@nprueba("A11Y-03", "Buenas prácticas de axe (no son WCAG): avisos para revisar", nivel="aviso", motores=("chromium",), grupo="Accesibilidad", norma="axe best-practice")
def axe_practicas(c, n):
    p = n.nueva(bypass_csp=True).new_page()
    for r in ("", "procesion/", "gl/galeria/"):
        n.ir(p, r)
        for v in axe(p, tags=["best-practice"])["v"]: c.debe(False, f"/{r}: {v['id']} ×{v['n']} → {', '.join(v['ej'])[:120]}")

CONTRASTE_JS = r"""(sel) => {
  const e = document.querySelector(sel); if (!e) return null;
  const cs = getComputedStyle(e), svg = e instanceof SVGElement, m = (svg ? cs.fill : cs.color).match(/[\d.]+/g).map(Number);
  if (m.length > 3 && m[3] < 0.05) return null;                         // texto ya invisible (no es contenido que se lea)
  const grande = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
  const lineas = [...e.getClientRects()].filter(r => r.width >= 4 && r.height >= 4).map(r => ({x: r.x, y: r.y, width: r.width, height: r.height}));
  return {color: m, grande, lineas, txt: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)};
}"""
# Se oculta el relleno de TODO el texto (no su sombra ni su halo, que forman parte del fondo según WCAG) y se fotografía
# cada línea del elemento: el fondo real, con foto, degradado o vídeo detrás
SIN_TEXTO = "*, *::before, *::after {transition: none !important} body.__sintexto * {color: transparent !important; -webkit-text-fill-color: transparent !important; fill: transparent !important; caret-color: transparent !important}"
def lum(rgb):
    def ch(v): v /= 255; return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(rgb[0]) + 0.7152 * ch(rgb[1]) + 0.0722 * ch(rgb[2])
def razon(a, b): la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + 0.05) / (lb + 0.05)
def mezclar(c, a, fondo): return [c[k] * a + fondo[k] * (1 - a) for k in range(3)]

@nprueba("A11Y-04", "Contraste del texto sobre fotos, degradados y vídeo (lo que axe no puede medir): se mide píxel a píxel el fondo real", motores=("chromium",), grupo="Accesibilidad", norma="WCAG 1.4.3 · 1.4.11")
def contraste_pixeles(c, n):
    from PIL import Image
    import io
    for esquema, vp in ((e, v) for e in ESQUEMAS for v in ({"width": 1280, "height": 900}, {"width": 390, "height": 844})):
        p = n.nueva(viewport=vp, bypass_csp=True, youtube="sin-reproducir", color_scheme=esquema).new_page()
        for r in ("", "procesion/", "la-cofradia/", "galeria/", "gl/hermandad/"):
            n.ir(p, r); p.add_style_tag(content=SIN_TEXTO)
            inc = [x for x in axe(p)["inc"] if x["id"] == "color-contrast"]
            nodos = inc[0]["nodos"] if inc else []
            for sel in nodos:
                el = p.query_selector(sel)
                if not el: continue
                p.evaluate("e => e.scrollIntoView({block: 'center'})", el); p.wait_for_timeout(30)
                d = p.evaluate(CONTRASTE_JS, sel)
                if not d or not d["lineas"]: continue
                estados = [("", None)]
                if p.evaluate("s => !!document.querySelector(s).closest('a, button')", sel): estados.append((" al pasar el ratón", sel))   # :hover también cuenta
                for estado, hover in estados:
                    if hover: el.hover(); p.wait_for_timeout(50)
                    peor, peor_im = medir_contraste(p, d, vp)
                    if hover: p.mouse.move(1, 1)
                    if peor == 99: continue
                    minimo = 3.0 if d["grande"] or not re.search(r"\w", d["txt"]) else 4.5   # símbolos sueltos (▼): elemento gráfico, 3:1 (1.4.11)
                    MEDIDAS.append({"pagina": r, "ancho": vp["width"], "esquema": esquema, "estado": estado.strip(), "texto": d["txt"], "selector": sel, "razon": round(peor, 2), "minimo": minimo})
                    if c.debe(peor >= minimo, f"/{r} ({vp['width']} px{', oscuro' if esquema == 'dark' else ''}{estado}): «{d['txt']}» {peor:.2f}:1 (mín. {minimo}) [{sel}]") is False:
                        (SALIDA / "contraste").mkdir(parents=True, exist_ok=True)
                        peor_im.save(SALIDA / "contraste" / f"{re.sub(r'[^a-z0-9]+', '-', (r or 'inicio') + '-' + sel)[:70]}-{vp['width']}-{esquema}.png")
            c.nota(f"/{r} {vp['width']} px {esquema}: {len(nodos)} textos sobre fondo no uniforme medidos")
    SALIDA.mkdir(parents=True, exist_ok=True)
    (SALIDA / "contraste.json").write_text(json.dumps(MEDIDAS, ensure_ascii=False, indent=1), encoding="utf-8")


MEDIDAS = []   # todas las razones de contraste medidas (pruebas-resultados/contraste.json): sirve de comparativa

def medir_contraste(p, d, vp):
    """Peor contraste de las líneas de un texto sobre su fondo real. Dos capturas por línea: con el texto y sin su relleno
    (la sombra o el halo se quedan: WCAG los cuenta como parte del fondo). Los píxeles que cambian son las letras; el fondo
    que se mide es el que las rodea, hasta 4 px alrededor de cada letra, que es con el que el ojo las compara. Se toma
    el 5 % más desfavorable de ese fondo."""
    from PIL import Image, ImageChops, ImageFilter
    import io
    lineas = [b for b in d["lineas"] if not (b["y"] < 0 or b["y"] + b["height"] > vp["height"] or b["x"] < 0 or b["x"] + b["width"] > vp["width"])]
    con = [Image.open(io.BytesIO(p.screenshot(clip=b, animations="disabled"))).convert("RGB") for b in lineas]
    p.evaluate("document.body.classList.add('__sintexto')")
    peor, peor_im = 99, None
    try:
        for b, im_texto in zip(lineas, con):
            im = Image.open(io.BytesIO(p.screenshot(clip=b, animations="disabled"))).convert("RGB")
            ch = ImageChops.difference(im_texto, im).split()
            letras = ImageChops.lighter(ImageChops.lighter(ch[0], ch[1]), ch[2]).point(lambda v: 255 if v > 40 else 0)
            cerca = letras.filter(ImageFilter.MaxFilter(9))
            todo = list(im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata())
            plano = lambda x: x.get_flattened_data() if hasattr(x, 'get_flattened_data') else x.getdata()
            pix = [q for q, a1, a2 in zip(todo, plano(cerca), plano(letras)) if a1 and not a2]
            if len(pix) < 30: pix = todo   # sin letras detectables: todo el recuadro
            alfa = d["color"][3] if len(d["color"]) > 3 else 1
            rs = sorted(razon(mezclar(d["color"][:3], alfa, q), q) for q in pix)
            v = rs[max(0, int(len(rs) * 0.05) - 1)]
            if v < peor: peor, peor_im = v, im
    finally:
        p.evaluate("document.body.classList.remove('__sintexto')")
    return peor, peor_im


# ============================================================ Archivo histórico
@nprueba("ARC-05", "Buscador del archivo: encuentra por título, persona, año y categoría sin distinguir tildes ni mayúsculas, en castellano y gallego, y lleva a la ficha", grupo="Archivo histórico")
def archivo_buscador(c, n):
    if not ARC_ANIOS: return
    for pre in ("", "gl/"):
        p = n.nueva(ruta=pre + "noticias/archivo/")
        q = p.locator("#arcQ")
        c.debe(q.is_visible(), f"/{pre}noticias/archivo/: el buscador no se ve con JavaScript")
        for texto, debe in (("JOSE BELLO", "Bello"), ("clemencia corona", "Corona"), ("eccehomo 2016", "2016")):
            q.fill(texto); p.wait_for_timeout(450)
            esperar(p, "document.querySelectorAll('#arcLista li').length > 0", 5000)
            res = p.locator("#arcLista li").all_inner_texts()
            c.debe(res and any(debe.lower() in normal(r).lower() or debe in r for r in res), f"/{pre}noticias/archivo/: «{texto}» no encuentra «{debe}» ({len(res)} resultados)")
        q.fill("zzzz-no-existe"); p.wait_for_timeout(400)
        c.debe(p.locator("#arcLista li").count() == 0 and re.search(r"\b0 resultados", p.locator("#arcRes").inner_text()), "una búsqueda sin resultados no lo dice")
        q.fill(""); p.select_option("#arcCat", "tronos"); p.wait_for_timeout(300)
        n_tronos = p.locator("#arcLista li").count()
        c.debe(n_tronos > 0, "el filtro de categoría no devuelve nada")
        p.select_option("#arcAnio", "2016"); p.wait_for_timeout(300)
        fechas = p.locator("#arcLista li time").evaluate_all("l => l.map(t => t.getAttribute('datetime'))")
        c.debe(fechas and all(f.startswith("2016") for f in fechas), f"el filtro de año mezcla años: {fechas[:4]}")
        enlace = p.locator("#arcLista li a").first
        destino = enlace.get_attribute("href")
        enlace.click(); p.wait_for_load_state("load"); n.listo(p)
        ancla = destino.split("#")[1]
        c.debe(p.url.endswith(destino) and p.evaluate(VISTA) == "archivo" and p.locator(f'[id="{ancla}"]').is_visible(), f"el resultado no lleva a su ficha: {destino} → {p.url}")
        n.cerrar()

@nprueba("ARC-06", "Cada año del archivo: filtros por categoría, fichas con fecha original, navegación entre años y regreso a Noticias sin errores; sin JavaScript se lee todo", grupo="Archivo histórico", norma="mejora progresiva")
def archivo_anio(c, n):
    if not ARC_ANIOS: return
    a = "2013" if "2013" in ARC_ANIOS else ARC_ANIOS[0]
    p = n.nueva(ruta=f"noticias/archivo/{a}/")
    total = p.locator("#archivo .ficha").count()
    c.debe(total > 0, "año sin fichas")
    chips = p.locator(".arc-filtro button")
    chips.nth(1).click()
    vis = p.locator("#archivo .ficha:not([hidden])").count()
    c.debe(0 < vis < total and chips.nth(1).get_attribute("aria-pressed") == "true", f"el filtro no filtra ({vis} de {total})")
    c.debe(p.locator("#archivo .arc-res").inner_text().strip(), "el filtro no anuncia cuántas quedan (role=status)")
    chips.nth(0).click()
    c.debe(p.locator("#archivo .ficha:not([hidden])").count() == total, "«Todas» no devuelve todas las fichas")
    sig = p.locator('.arc-nav a[rel="next"]').first
    if sig.count():
        sig.click(); p.wait_for_load_state("load"); n.listo(p)
        c.debe(p.evaluate(VISTA) == "archivo" and str(int(a) + 1) in p.locator("#archivo h1").inner_text(), "el enlace al año siguiente no funciona")
    p.locator('#archivo .miga a[href$="noticias/"]').click(); p.wait_for_timeout(300)
    c.debe(p.evaluate(VISTA) == "noticias" and p.locator(".arc-resumen").is_visible(), "desde el archivo no se vuelve a Noticias (o no se ve el acceso al archivo)")
    p.go_back(); p.wait_for_timeout(300)
    c.debe(p.evaluate(VISTA) == "archivo", "«Atrás» desde Noticias no vuelve al año del archivo")
    sj = n.nueva(java_script_enabled=False).new_page(); n.ir(sj, f"gl/noticias/archivo/{a}/", esperar=False)
    c.debe(sj.locator("#archivo .ficha").count() == total and sj.locator(".arc-filtro").is_hidden(), "sin JavaScript el año no se lee entero o enseña filtros que no funcionan")
    n.ir(sj, "noticias/archivo/", esperar=False)
    c.debe(sj.locator(".sin-js").first.is_visible() and sj.locator(".arc-buscador").is_hidden() and sj.locator("#archivo .arc-anios a").count() == len(ARC_ANIOS), "sin JavaScript el índice no ofrece los años o enseña un buscador inútil")


# ============================================================ 5. Teclado y foco
VISITAR_JS = r"""() => {
  const e = document.activeElement; if (!e || e === document.body) return null;
  const r = e.getBoundingClientRect();
  const puntos = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2]];
  const tapado = puntos.map(([x, y]) => { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true; const t = document.elementFromPoint(x, y); return !(t && (e.contains(t) || t.contains(e))); });
  const camino = el => { const p = []; while (el && el !== document.body) { p.unshift(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.parentElement ? ':nth-child(' + ([...el.parentElement.children].indexOf(el) + 1) + ')' : '')); el = el.parentElement; } return p.join('>'); };
  return {clave: camino(e), txt: (e.getAttribute('aria-label') || e.textContent || e.title || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40), tapado, ancho: r.width, alto: r.height};
}"""
ENFOCABLES_JS = r"""() => [...document.querySelectorAll('a[href], button, input, select, textarea, iframe, [tabindex]')].filter(e => {
  if (e.tabIndex < 0 || e.disabled || e.closest('[inert], [hidden], [aria-hidden=true]')) return false;
  const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('.vista[hidden]');
}).map(e => { const p = []; let el = e; while (el && el !== document.body) { p.unshift(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.parentElement ? ':nth-child(' + ([...el.parentElement.children].indexOf(el) + 1) + ')' : '')); el = el.parentElement; } return {clave: p.join('>'), txt: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)}; })"""

def recorrer_teclado(c, n, p, r, capturas):
    """Recorre la página con Tab. Por cada parada: ¿estaba entre lo esperado?, ¿queda tapada?, y (con capturas) ¿cambia
    algo a la vista alrededor del elemento al recibir el foco? Se compara la zona del elemento (con 8 px de margen, donde
    se dibuja el contorno) en la captura con foco y en la siguiente, ya sin foco."""
    from PIL import Image, ImageChops
    import io
    esperados = {x["clave"]: x["txt"] for x in p.evaluate(ENFOCABLES_JS)}
    p.evaluate("document.activeElement && document.activeElement.blur(); window.scrollTo(0,0)")
    vp = p.viewport_size; vistos, orden, sin_indicador = {}, [], []
    previo = None   # (texto, handle, recorte con foco)
    def recorte(img, b):
        m = 8; x0, y0 = max(0, b["x"] - m), max(0, b["y"] - m); x1, y1 = min(vp["width"], b["x"] + b["width"] + m), min(vp["height"], b["y"] + b["height"] + m)
        if x1 - x0 < 4 or y1 - y0 < 4 or b["y"] < 0 or b["y"] + b["height"] > vp["height"]: return None
        return img.crop((int(x0), int(y0), int(x1), int(y1)))
    for i in range(320):
        p.keyboard.press("Tab")
        p.evaluate("document.getAnimations().forEach(a => { try { a.finish(); } catch (e) {} })")   # transiciones al final, sin esperar
        d = p.evaluate(VISITAR_JS)
        img = Image.open(io.BytesIO(p.screenshot(animations="disabled", caret="hide"))).convert("RGB") if capturas else None
        if previo is not None and capturas:
            try:
                b = previo[1].bounding_box(); sin = recorte(img, b) if b else None
                if sin is not None and previo[2] is not None and sin.size == previo[2].size:
                    dif = ImageChops.difference(previo[2], sin).convert("L").point(lambda v: 255 if v > 40 else 0)
                    if dif.histogram()[255] < 20: sin_indicador.append(previo[0])
            except Exception: pass
        previo = None
        if not d:
            if vistos: break   # el foco sale del documento (Firefox lo lleva a la interfaz del navegador): fin del recorrido
            continue
        if d["clave"] in vistos: break   # vuelve a un control ya visitado (o el foco no se mueve): vuelta completa
        vistos.setdefault(d["clave"], len(vistos)); orden.append(d["clave"])
        c.debe(not all(d["tapado"]), f"/{r}: «{d['txt']}» recibe el foco pero queda completamente tapado (WCAG 2.4.11)")
        if capturas:
            h = p.evaluate_handle("document.activeElement").as_element(); b = h.bounding_box()
            previo = (d["txt"], h, recorte(img, b) if b else None)
    faltan = [esperados[k] or k[-50:] for k in esperados if k not in vistos]
    c.debe(not faltan, f"/{r}: {len(faltan)} controles visibles no se alcanzan con Tab: {faltan[:6]}")
    c.debe(len(orden) < 300, f"/{r}: el foco no termina de recorrer la página (¿trampa de teclado?)")
    for t in dict.fromkeys(sin_indicador): c.debe(False, f"/{r}: «{t}» no muestra ningún indicador de foco visible (WCAG 2.4.7)")
    c.nota(f"/{r}: {len(vistos)} paradas de tabulación")

@nprueba("TEC-01", "Navegación completa con teclado en escritorio: todo control visible se alcanza, sin trampas, foco visible y nunca tapado por el menú fijo", motores=("chromium", "firefox"), grupo="Teclado", norma="WCAG 2.1.1 · 2.1.2 · 2.4.3 · 2.4.7 · 2.4.11")
def teclado_escritorio(c, n):
    p = n.nueva(youtube="sin-reproducir").new_page()
    for r in ("", "procesion/", "galeria/", "contacto/", "gl/hermandad/"):
        n.ir(p, r); recorrer_teclado(c, n, p, r, capturas=n.motor == "chromium")

@nprueba("TEC-02", "Navegación completa con teclado en móvil (320 y 390 px), con el contenido desplazándose bajo el menú fijo", motores=("chromium",), grupo="Teclado", norma="WCAG 2.1.1 · 2.4.7 · 2.4.11")
def teclado_movil(c, n):
    for w in (320, 390):
        p = n.nueva(viewport={"width": w, "height": 700}, youtube="sin-reproducir").new_page()
        for r in ("", "procesion/"):
            n.ir(p, r); recorrer_teclado(c, n, p, f"{r} ({w} px)", capturas=True)

@nprueba("TEC-03", "«Saltar al contenido» es lo primero, se ve al recibir el foco y lleva al contenido principal", grupo="Teclado", norma="WCAG 2.4.1 · 2.4.7")
def saltar(c, n):
    p = n.nueva(ruta="procesion/")
    p.keyboard.press("Tab"); p.wait_for_timeout(350)   # aparece con una transición de 0,2 s
    c.debe(p.evaluate("document.activeElement.id") == "saltar", f"lo primero con Tab es «{p.evaluate('document.activeElement.textContent.trim().slice(0,30)')}»")
    bb = p.locator("#saltar").bounding_box() or {}
    c.debe(bb.get("y", -1) >= 0 and bb.get("height", 0) >= 20, f"«Saltar al contenido» no se ve con el foco: {bb}")
    p.keyboard.press("Enter"); p.wait_for_timeout(150)
    c.debe(p.evaluate("!!document.activeElement.closest('main')"), "Intro no lleva el foco al contenido principal")


# ============================================================ 6. Pantallas pequeñas, zoom y lectura
DESBORDE_JS = r"""(ancho) => {
  const fuera = [];
  const recorta = el => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (/(hidden|clip|auto|scroll)/.test(s.overflowX)) return true; } return false; };
  for (const e of document.querySelectorAll('body *')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (!r.width || s.visibility === 'hidden' || s.position === 'fixed' || e.closest('[hidden], .cajon:not(.abierto), .visor, svg')) continue;
    if (r.right > ancho + 1 && !recorta(e)) fuera.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) + ' → ' + Math.round(r.right) + 'px');
  }
  return {scroll: document.documentElement.scrollWidth, fuera: [...new Set(fuera)].slice(0, 8)};
}"""

@nprueba("PAN-01", "Pantallas de 320 px (y zoom al 400 %): nada obliga a desplazarse en horizontal y todo cabe", grupo="Pantallas", norma="WCAG 1.4.10")
def pantalla_320(c, n):
    p = n.nueva(viewport={"width": 320, "height": 640}, is_mobile=n.motor != "firefox", has_touch=True, youtube="sin-reproducir").new_page()
    for r in [x for x in TODAS if not x.startswith("gl/")] + ["gl/", "gl/la-cofradia/"]:
        n.ir(p, r); d = p.evaluate(DESBORDE_JS, 320)
        c.debe(d["scroll"] <= 321 and not d["fuera"], f"/{r} a 320 px: ancho {d['scroll']} px; se salen {d['fuera']}")
    n.ir(p, ""); p.locator("#burger").click(); p.wait_for_timeout(450)
    ult = p.locator("#nav > li > a").last; ult.scroll_into_view_if_needed()
    c.debe(ult.is_visible(), "a 320 px, el último enlace del menú abierto no se alcanza")

@nprueba("PAN-02", "Zoom al 200 % (ventana de 1280 px): sin desplazamiento horizontal y el menú fijo deja ver el contenido", grupo="Pantallas", norma="WCAG 1.4.4 · 1.4.10 · 2.4.11")
def zoom_200(c, n):
    p = n.nueva(viewport={"width": 640, "height": 450}, youtube="sin-reproducir").new_page()
    for r in ("", "procesion/", "galeria/", "noticias/", "gl/contacto/"):
        n.ir(p, r); d = p.evaluate(DESBORDE_JS, 640)
        c.debe(d["scroll"] <= 641 and not d["fuera"], f"/{r} al 200 %: ancho {d['scroll']} px; se salen {d['fuera']}")
        p.evaluate("scrollTo(0, 1500)"); p.wait_for_timeout(100)
        fijo = p.evaluate("Math.max(0, ...[...document.querySelectorAll('body *')].filter(e => /^(sticky|fixed)$/.test(getComputedStyle(e).position) && e.getBoundingClientRect().top <= 0 + 1 && e.getBoundingClientRect().height > 0 && !e.closest('[hidden], .visor, .cajon')).map(e => e.getBoundingClientRect().bottom))")
        c.debe(fijo <= 450 * 0.3, f"/{r} al 200 %: lo fijo arriba ocupa {fijo:.0f} px de 450 ({fijo / 4.5:.0f} %)")

@nprueba("PAN-03", "Móvil en horizontal: cabecera y menú fijos no tapan más de un tercio, el menú abierto se puede recorrer entero", grupo="Pantallas", norma="WCAG 1.3.4 · 1.4.10")
def horizontal(c, n):
    for vp in ({"width": 844, "height": 390}, {"width": 667, "height": 375}):
        p = n.nueva(viewport=vp, is_mobile=n.motor != "firefox", has_touch=True, youtube="sin-reproducir").new_page(); n.ir(p, "procesion/")
        d = p.evaluate(DESBORDE_JS, vp["width"]); c.debe(d["scroll"] <= vp["width"] + 1, f"{vp['width']}×{vp['height']}: desplazamiento horizontal ({d['scroll']} px)")
        p.evaluate("scrollTo(0, 1200)"); p.wait_for_timeout(100)
        fijo = p.evaluate("Math.max(0, ...[...document.querySelectorAll('body *')].filter(e => /^(sticky|fixed)$/.test(getComputedStyle(e).position) && e.getBoundingClientRect().top <= 1 && !e.closest('[hidden], .visor, .cajon')).map(e => e.getBoundingClientRect().bottom))")
        c.debe(fijo <= vp["height"] / 3, f"{vp['width']}×{vp['height']}: lo fijo arriba ocupa {fijo:.0f} px")
        p.evaluate("scrollTo(0,0)"); p.locator("#burger").click(); p.wait_for_timeout(450)
        ult = p.locator("#nav > li > a").last; ult.scroll_into_view_if_needed()
        c.debe(ult.is_visible(), f"{vp['width']}×{vp['height']}: no se llega al final del menú abierto")
        c.debe(p.locator("#cerrarMenu").is_visible(), f"{vp['width']}×{vp['height']}: el botón Cerrar del menú no se ve")

ESPACIADO = "* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important } p { margin-bottom: 2em !important }"
RECORTE_JS = r"""() => [...document.querySelectorAll('body *')].filter(e => {
  if (e.closest('[hidden], .visor, .cajon:not(.abierto), svg, .cine .pausa')) return false;
  const s = getComputedStyle(e); if (!/(hidden|clip)/.test(s.overflow + s.overflowX + s.overflowY) || !e.textContent.trim()) return false;
  if (e.clientHeight === 0 || e.clientWidth === 0) return false;
  if (e.classList.contains('corto') || s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' && s.webkitLineClamp) return false;
  return e.scrollHeight > e.clientHeight + 3 || e.scrollWidth > e.clientWidth + 3;
}).map(e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) + ' «' + e.textContent.trim().slice(0, 30) + '»')"""

@nprueba("PAN-04", "Espaciado de texto aumentado (interlineado 1,5, letras +0,12 em…): ningún texto queda cortado", motores=("chromium",), grupo="Pantallas", norma="WCAG 1.4.12")
def espaciado(c, n):
    for vp in ({"width": 1280, "height": 900}, {"width": 390, "height": 844}):
        p = n.nueva(viewport=vp, bypass_csp=True, youtube="sin-reproducir").new_page()
        for r in ("", "procesion/", "hermandad/", "gl/la-cofradia/"):
            n.ir(p, r); antes = set(p.evaluate(RECORTE_JS))
            p.add_style_tag(content=ESPACIADO); p.wait_for_timeout(150)
            nuevos = [x for x in p.evaluate(RECORTE_JS) if x not in antes]
            c.debe(not nuevos, f"/{r} ({vp['width']} px): texto cortado con espaciado aumentado: {nuevos[:5]}")

TAMANOS_JS = r"""() => {
  const out = {min: 99, pequenos: [], corrido: [], interlineado: []};
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode, e = t.parentElement, txt = t.textContent.trim();
    if (!txt || !e || e.closest('script, style, [hidden], [aria-hidden=true], .visor, .cajon:not(.abierto), svg, .saltar, .cine .pausa, noscript')) continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const s = getComputedStyle(e), f = parseFloat(s.fontSize); if (s.visibility === 'hidden' || +s.opacity === 0) continue;
    const id = (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) + ' «' + txt.slice(0, 24) + '» ' + f + 'px';
    out.min = Math.min(out.min, f);
    if (f < 12) out.pequenos.push(id);
    // «Texto de lectura»: un fragmento de 60 caracteres o más (no rótulos, cifras ni etiquetas cortas)
    if (txt.length >= 60 && !e.closest('.pie, small, figcaption, .miga, .leyenda, .vpie, .cred')) {
      if (f < 16) out.corrido.push(id);
      const lh = s.lineHeight === 'normal' ? 1.2 * f : parseFloat(s.lineHeight);
      if (lh / f < 1.4 && r.height > 1.8 * f) out.interlineado.push(id);   // solo si ocupa más de una línea
    }
  }
  out.pequenos = [...new Set(out.pequenos)].slice(0, 8); out.corrido = [...new Set(out.corrido)].slice(0, 8); out.interlineado = [...new Set(out.interlineado)].slice(0, 8);
  return out;
}"""

@nprueba("LEC-01", "Letra adecuada para personas mayores: nada por debajo de 12 px y textos largos de al menos 16 px con interlineado ≥ 1,4", grupo="Lectura", norma="criterio del proyecto (WCAG no fija mínimo)")
def tamanos(c, n):
    for vp in ({"width": 1280, "height": 900}, {"width": 390, "height": 844}):
        p = n.nueva(viewport=vp, youtube="sin-reproducir").new_page()
        for r in ("", "la-cofradia/", "procesion/", f"noticias/{NOTICIAS[0]}/", "hermandad/", "contacto/", "aviso-legal/", "gl/"):
            n.ir(p, r); d = p.evaluate(TAMANOS_JS)
            for x in d["pequenos"]: c.debe(False, f"/{r} ({vp['width']} px): texto de menos de 12 px: {x}")   # uno por línea: las excepciones
            for x in d["corrido"]: c.debe(False, f"/{r} ({vp['width']} px): texto largo de menos de 16 px: {x}")   # conocidas no tapan uno nuevo
            for x in d["interlineado"]: c.debe(False, f"/{r} ({vp['width']} px): interlineado apretado: {x}")

@nprueba("LEC-03", "Evangelio con títulos litúrgicos inyectados (muy largo, corto, con palabra larga y cita larga), en castellano y gallego, de 320 a 1440 px y con espaciado de texto ampliado (WCAG 1.4.12): interlineado ≥ 1,4, sin cortes ni desbordes", grupo="Lectura", norma="WCAG 1.4.10 · 1.4.12 · criterio del proyecto")
def evangelio_titulos(c, n):
    # No depende del Evangelio real del día: el archivo se sustituye por uno con la fecha de hoy en Madrid
    from datetime import datetime
    from zoneinfo import ZoneInfo
    hoy = datetime.now(ZoneInfo("Europe/Madrid")).date().isoformat()
    casos = {
        "largo": "Solemnidad de la Inmaculada Concepción de la Bienaventurada Virgen María, Patrona principal de España y de la Infantería",
        "corto": "Feria",
        "palabra larga": "Conmemoración extraordinariamente-particularísima-interdiocesanamente-celebrada del Santísimo",
    }
    espaciado = "*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}"
    for nombre, lit in casos.items():
        ev = {"dias": {hoy: {"cita": "Lucas 1, 26-38. 39-45. 46-56", "liturgia": lit, "texto": ["En aquel tiempo, el ángel Gabriel fue enviado por Dios a una ciudad de Galilea llamada Nazaret."]}}}
        for w in (320, 375, 390, 430, 768, 1024, 1440):
            for ruta in ("", "gl/"):
                for ampliado in ((False, True) if w in (320, 390) else (False,)):
                    # El espaciado ampliado imita una hoja de estilo del usuario (extensión o ajuste de accesibilidad), que el
                    # navegador aplica aunque la CSP de la web no la permita: por eso solo ahí se salta la CSP
                    p = n.nueva(viewport={"width": w, "height": 800}, youtube="sin-reproducir", evangelio=ev, **({"bypass_csp": True} if ampliado else {})).new_page()
                    n.ir(p, ruta)
                    if not esperar(p, f"document.getElementById('evLit').textContent === {json.dumps(lit)}", 4000):
                        c.debe(False, f"/{ruta} {w}px «{nombre}»: no se pintó la liturgia inyectada"); continue
                    if ampliado: p.add_style_tag(content=espaciado); p.wait_for_timeout(50)
                    m = p.evaluate("""() => { const e = document.getElementById('evLit'), s = getComputedStyle(e), f = parseFloat(s.fontSize), lh = s.lineHeight === 'normal' ? 1.2 * f : parseFloat(s.lineHeight);
                        const r = e.getBoundingClientRect(), cita = document.getElementById('evCita').getBoundingClientRect();
                        return {ratio: lh / f, desborda: e.scrollWidth > e.clientWidth + 1, fuera: r.right > innerWidth + 1 || r.left < -1, pagina: document.documentElement.scrollWidth > innerWidth + 1, cita: cita.width > 0 && cita.right <= innerWidth + 1}; }""")
                    t = f"/{ruta} {w}px{' con espaciado ampliado' if ampliado else ''} «{nombre}»"
                    c.debe(m["ratio"] >= 1.4, f"{t}: interlineado de la liturgia {m['ratio']:.2f}")
                    c.debe(not m["desborda"] and not m["fuera"], f"{t}: la liturgia se corta o sale de la pantalla")
                    c.debe(not m["pagina"], f"{t}: la página desborda en horizontal")
                    c.debe(m["cita"], f"{t}: la cita no se ve entera")
                    p.context.close()

@nprueba("LEC-02", "Estructura para lectores de pantalla: zonas (cabecera, navegación, principal, pie), encabezados sin saltos y nombres en todos los controles", grupo="Accesibilidad", norma="WCAG 1.3.1 · 2.4.6 · 4.1.2")
def estructura(c, n):
    p = n.nueva(youtube="sin-reproducir").new_page()
    for r in ("", "procesion/", "galeria/", f"noticias/{NOTICIAS[0]}/", "gl/contacto/"):
        n.ir(p, r)
        z = p.evaluate("({banner: document.querySelectorAll('body > header, [role=banner]').length, main: document.querySelectorAll('main').length, pie: document.querySelectorAll('body > footer, [role=contentinfo]').length, navs: [...document.querySelectorAll('nav')].map(x => x.getAttribute('aria-label'))})")
        c.debe(z["banner"] == 1 and z["main"] == 1 and z["pie"] == 1, f"/{r}: zonas {z}")
        c.debe(all(z["navs"]) and len(set(z["navs"])) == len(z["navs"]), f"/{r}: cada <nav> necesita un nombre distinto: {z['navs']}")
        niveles = p.evaluate("[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(h => h.getClientRects().length && !h.closest('[hidden]')).map(h => +h.tagName[1])")
        saltos = [f"h{a}→h{b}" for a, b in zip(niveles, niveles[1:]) if b > a + 1]
        c.debe(not saltos, f"/{r}: saltos en los encabezados {saltos[:5]}")
        sin = p.evaluate("[...document.querySelectorAll('a[href], button')].filter(e => e.getClientRects().length && !e.closest('[hidden],[aria-hidden=true]')).filter(e => !(e.getAttribute('aria-label') || e.textContent.trim() || e.title || (e.querySelector('img[alt]:not([alt=\"\"])')))).map(e => e.outerHTML.slice(0, 60))")
        c.debe(not sin, f"/{r}: controles sin nombre {sin[:3]}")


# ============================================================ 7. Movimiento, sin JavaScript y fallos
@nprueba("MOV-01", "Movimiento reducido: sin animaciones ni transiciones en marcha al abrir menú, cambiar de sección o abrir el visor", grupo="Movimiento", norma="WCAG 2.3.3 · preferencia del sistema")
def sin_animaciones(c, n):
    p = n.nueva(viewport={"width": 390, "height": 844}, reduced_motion="reduce", ruta="")
    corriendo = "document.getAnimations().filter(a => a.playState === 'running' && (a.effect && a.effect.getComputedTiming().duration > 0)).map(a => (a.animationName || a.transitionProperty || a.constructor.name) + ' en ' + (a.effect.target && (a.effect.target.id || a.effect.target.className)))"
    pasos = [("cargar", lambda: None), ("abrir menú", lambda: p.locator("#burger").click()), ("cerrar menú", lambda: p.keyboard.press("Escape")),
             ("ir a galería", lambda: (p.locator("#burger").click(), p.wait_for_timeout(50), p.locator('#nav > li > a[href$="galeria/"]').click())),
             ("abrir visor", lambda: p.locator(".galeria a[data-i]").first.click())]
    for nombre, fn in pasos:
        fn(); p.wait_for_timeout(30); a = p.evaluate(corriendo)
        c.debe(not a, f"{nombre}: animaciones en marcha con movimiento reducido: {a[:4]}")

@nprueba("SJS-01", "Sin JavaScript: todas las páginas muestran su contenido, el menú son enlaces que funcionan y el selector de idioma también", grupo="Sin JavaScript", norma="mejora progresiva")
def sin_js(c, n):
    for vp in ({"width": 1280, "height": 900}, {"width": 390, "height": 844}):
        p = n.nueva(java_script_enabled=False, viewport=vp).new_page()
        for r in TODAS[::2] if vp["width"] > 400 else TODAS[1::2]:
            n.ir(p, r, esperar=False)
            vis = p.evaluate(VISTA); v = SECCIONES.get(r[3:] if r.startswith("gl/") else r, "noticia")
            c.debe(vis == v, f"/{r} sin JS muestra «{vis}»")
            c.debe(p.locator(".vista:not([hidden]) h1").first.is_visible(), f"/{r} sin JS: no se ve el h1")
            nav = p.locator("#nav > li > a")
            c.debe(nav.count() >= 6 and all(nav.nth(i).is_visible() for i in range(nav.count())), f"/{r} sin JS ({vp['width']} px): el menú no se ve entero")
            imgs = p.evaluate("[...document.querySelectorAll('.vista:not([hidden]) img')].filter(i => i.getClientRects().length && i.getBoundingClientRect().top < 2000).map(i => i.currentSrc || i.getAttribute('src') || ('sin src: ' + (i.dataset.src || '')))")
            c.debe(not [x for x in imgs if x.startswith("sin src")], f"/{r} sin JS: fotos a la vista que nunca se cargan: {[x for x in imgs if x.startswith('sin src')][:3]}")
        n.ir(p, "", esperar=False); p.locator('#nav > li > a[href$="procesion/"]').click(); p.wait_for_load_state("load")
        c.debe(p.url.endswith("/procesion/") and p.evaluate(VISTA) == "procesion", "sin JS, el enlace del menú no lleva a Procesión")
        p.locator('.idioma a[hreflang="gl"]').click(); p.wait_for_load_state("load")
        c.debe(p.url.endswith("/gl/procesion/"), "sin JS, el selector de idioma no funciona")
        c.debe(p.locator("noscript").count() == 0 or True, "")

@nprueba("FAL-01", "JavaScript que no llega a ejecutarse (bloqueado o con error al arrancar): el contenido de cada página sigue a la vista", grupo="Fallos simulados", norma="mejora progresiva", errores_ok=True)
def js_roto(c, n):
    ctx = n.nueva(viewport={"width": 390, "height": 844})
    def romper(r):
        resp = r.fetch(); h = resp.text()
        h = re.sub(r'(<script>)(?!document\.documentElement)', r'\1throw new Error("fallo simulado");', h, count=0)   # CSP bloquea el script alterado: igual que un fallo
        r.fulfill(response=resp, body=h)
    ctx.route(re.compile(r".*/(index\.html)?$"), romper)
    p = ctx.new_page()
    for r in ("", "procesion/", "galeria/", "gl/contacto/"):
        n.ir(p, r, esperar=False); p.wait_for_timeout(700)
        v = SECCIONES.get(r[3:] if r.startswith("gl/") else r)
        c.debe(p.evaluate(VISTA) == v and p.locator(".vista:not([hidden]) h1").first.is_visible(), f"/{r}: con el JavaScript roto no se ve la sección")
        c.debe(not p.evaluate("document.documentElement.classList.contains('js')"), f"/{r}: con el JavaScript bloqueado la página no vuelve a la versión sin JavaScript")
        c.debe(p.locator("#nav > li > a").first.is_visible() or p.locator("#burger").is_visible(), f"/{r}: con el JavaScript roto no hay forma de navegar ({p.evaluate('(n => [document.documentElement.className, getComputedStyle(n).display, getComputedStyle(n).visibility, n.getBoundingClientRect().height, getComputedStyle(document.getElementById(`cajon`)).visibility])(document.getElementById(`nav`))')})")
        burger = p.locator("#burger")
        if burger.is_visible():
            burger.click(); p.wait_for_timeout(400)
            c.debe(p.locator('#nav > li > a[href$="contacto/"]').is_visible(), f"/{r}: con el JavaScript roto, el botón Menú está a la vista pero no abre nada")

@nprueba("FAL-02", "Fallos del entorno: Evangelio dañado o ausente, almacenamiento bloqueado, fotos o fuentes que no cargan, navegadores sin IntersectionObserver", grupo="Fallos simulados", norma="resiliencia")
def entorno(c, n):
    for nombre, kw, preparar in (
        ("evangelio.json dañado", {"evangelio": "{no es json"}, None),
        ("evangelio.json vacío", {"evangelio": {"dias": {}}}, None),
        ("almacenamiento bloqueado", {}, "Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('bloqueado', 'SecurityError'); }})"),
        ("sin IntersectionObserver ni ResizeObserver", {}, "delete window.IntersectionObserver; delete window.ResizeObserver"),
    ):
        ctx = n.nueva(**kw)
        if preparar: ctx.add_init_script(preparar)
        p = ctx.new_page(); n.errores.clear(); n.ir(p, ""); p.wait_for_timeout(500)
        if "evangelio" in nombre:
            c.debe(p.locator("#evCuerpo").inner_text().strip() and "no está dispoñible" not in p.locator("#evCuerpo").inner_text(), f"{nombre}: el apartado del Evangelio queda vacío")
        p.locator('#nav > li > a[href$="galeria/"]').click(); p.wait_for_timeout(200)
        c.debe(p.evaluate(VISTA) == "galeria", f"{nombre}: la navegación deja de funcionar")
        errs = [e for e in n.errores if "fallo simulado" not in e]
        c.debe(not errs, f"{nombre}: {errs[:2]}")
        ctx.close()
    ctx = n.nueva(); ctx.route(re.compile(r".*\.(webp|jpg|woff2)$"), lambda r: r.abort())
    p = ctx.new_page(); n.errores.clear(); n.ir(p, "galeria/"); p.wait_for_timeout(400)
    c.debe(p.locator(".vista:not([hidden]) h1").first.is_visible() and p.evaluate("getComputedStyle(document.querySelector('.vista:not([hidden]) h1')).visibility") == "visible", "sin fotos ni fuentes, el texto no se ve")
    c.debe(not n.errores, f"sin fotos ni fuentes: {n.errores[:2]}")
    n.errores.clear()


# ============================================================ 8. Red, rendimiento y regresión visual
@nprueba("RED-01", "Ninguna conexión inesperada: la web solo pide sus propios archivos, y YouTube solo en Inicio", grupo="Red y privacidad", norma="privacidad · CSP", tras_publicar=True)
def conexiones(c, n):
    n.externas.clear()
    p = n.nueva(youtube="simulado").new_page()
    for r in ("", "procesion/", "galeria/", "contacto/", "gl/noticias/"):
        n.ir(p, r); p.wait_for_timeout(400)
    p.locator(".galeria a[data-i]").first.click() if p.url.endswith("galeria/") else None
    for de, a in n.externas:
        yt_ok = YOUTUBE.match(a) and (de.endswith(PREFIJO) or de.endswith("/gl/"))
        c.debe(yt_ok, f"conexión no prevista desde {de.split(PREFIJO)[-1] or 'Inicio'} → {a[:90]}")

@nprueba("PRI-01", "Privacidad: la web no guarda nada en el navegador (ni cookies ni almacenamiento local), como dice el aviso legal", grupo="Red y privacidad", norma="aviso legal · LSSI art. 22.2", tras_publicar=True)
def sin_rastro(c, n):
    ctx = n.nueva(youtube="sin-reproducir" if not n.publica else "simulado"); p = ctx.new_page()
    for r in ("", "procesion/", "galeria/", "gl/"):
        n.ir(p, r)
    p.locator('.idioma a[hreflang="es"]').click(); p.wait_for_load_state("load"); n.listo(p)
    d = p.evaluate("({ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie})")
    c.debe(d["ls"] == 0 and d["ss"] == 0 and not d["ck"], f"la web guarda datos en el navegador: {d}")
    c.debe(not ctx.cookies(), f"cookies: {[x['name'] for x in ctx.cookies()]}")

PRESUPUESTO_RED = {"peticiones": 30, "kb_movil": 700, "kb_escritorio": 1100}
@nprueba("REN-03", "Presupuesto de primera carga en Inicio (sin contar YouTube): peticiones y kilobytes en móvil y escritorio", motores=("chromium",), grupo="Rendimiento")
def peso_carga(c, n):
    for vp, clave in (({"width": 390, "height": 844}, "kb_movil"), ({"width": 1350, "height": 940}, "kb_escritorio")):
        ctx = n.nueva(viewport=vp, device_scale_factor=2 if vp["width"] < 500 else 1, youtube="caido"); p = ctx.new_page()
        total = [0, 0]
        def medir(r):
            try:
                if r.url.startswith("http://127.0.0.1"): total[0] += 1; total[1] += len(r.body())
            except Exception: pass
        p.on("response", medir); n.ir(p, ""); p.wait_for_timeout(1500)
        kb = total[1] / 1024
        c.debe(total[0] <= PRESUPUESTO_RED["peticiones"], f"{vp['width']} px: {total[0]} peticiones (máx. {PRESUPUESTO_RED['peticiones']})")
        c.debe(kb <= PRESUPUESTO_RED[clave], f"{vp['width']} px: {kb:.0f} KB (máx. {PRESUPUESTO_RED[clave]})")
        c.nota(f"{vp['width']} px: {total[0]} peticiones, {kb:.0f} KB sin comprimir")

@nprueba("REN-05", "Con conexión lenta y CPU lenta (4G, 4×) ninguna página interior descarga la versión JPG de un fondo que tiene WebP (cabecera, banner, menú): el WebP va en la misma regla que su JPG", motores=("chromium",), grupo="Rendimiento", norma="presupuesto de peso del proyecto")
def sin_jpg_de_fondo(c, n):
    # Antes del pack 24 la regla WebP estaba al final del documento y, con red lenta, la cabecera se pintaba con la regla
    # JPG: ≈480 KB de más (cabecera.jpg, cabecera-banner.jpg, hachones-calle.jpg) en cada página interior
    for r in ("juegos/cofradia-manager/", "procesion/", "noticias/", "gl/contacto/"):
        ctx = n.nueva(viewport={"width": 412, "height": 823}, youtube="sin-reproducir"); p = ctx.new_page(); jpg = []
        cdp = ctx.new_cdp_session(p); cdp.send("Network.enable")
        cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 1.6 * 1024 * 1024 / 8, "uploadThroughput": 750 * 1024 / 8})
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        p.on("request", lambda q: jpg.append(q.url.split("/img/")[1]) if "/img/" in q.url and q.url.endswith(".jpg") and "/img/v/" not in q.url else None)
        n.ir(p, r); p.wait_for_timeout(800)
        fondos = [x for x in set(jpg) if x in ("cabecera.jpg", "cabecera-banner.jpg", "galeria/hachones-calle.jpg", "galeria/hachones-arco.jpg")]
        c.debe(not fondos, f"/{r}: descarga también el JPG de fondos con WebP: {sorted(fondos)}")

@nprueba("REN-04", "Tiempos en un navegador sin limitar (orientativo): primera pintura con contenido y LCP de Inicio", nivel="informe", motores=("chromium",), grupo="Rendimiento", norma="Lighthouse en rendimiento.yml")
def tiempos(c, n):
    p = n.nueva(viewport={"width": 390, "height": 844}, youtube="caido").new_page(); n.ir(p, ""); p.wait_for_timeout(800)
    t = p.evaluate("new Promise(r => { let l = 0; new PerformanceObserver(x => { for (const e of x.getEntries()) l = e.startTime; }).observe({type: 'largest-contentful-paint', buffered: true}); setTimeout(() => r({lcp: l, fcp: (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime}), 300); })")
    c.nota(f"FCP {t['fcp'] or 0:.0f} ms · LCP {t['lcp']:.0f} ms (local, sin limitar: no comparable con Lighthouse)")

CAPTURAS = [   # (nombre, ruta, ventana, preparación)
    ("inicio-escritorio", "", (1280, 900), None), ("inicio-movil", "", (390, 844), None),
    ("menu-movil", "", (390, 844), "menu"), ("procesion-escritorio", "procesion/", (1280, 900), None),
    ("galeria-movil", "galeria/", (390, 844), None), ("visor-escritorio", "galeria/", (1280, 900), "visor"),
    ("gl-hermandad-escritorio", "gl/hermandad/", (1280, 900), None), ("pie-escritorio", "contacto/", (1280, 900), "pie"),
    ("oscuro-cofradia-escritorio", "la-cofradia/", (1280, 900), "oscuro"), ("oscuro-noticias-movil", "noticias/", (390, 844), "oscuro"),
]
UMBRAL_PIXEL, UMBRAL_AREA = 24, 0.15   # un píxel cuenta si algún canal cambia más de 24/255; se avisa si cambia más del 0,15 % de la pantalla
REFERENCIA = {"base": None}            # dirección de la versión aprobada (--referencia-visual / --referencia-git), servida en la misma máquina

def capturar(n, base, nombre, r, w, h, prep):
    from PIL import Image
    import io
    ev = evangelio_sintetico(["2026-12-07"])
    p = n.nueva(viewport={"width": w, "height": h}, evangelio=ev, youtube="sin-reproducir", color_scheme="dark" if prep == "oscuro" else "light").new_page()
    fijar_hora(p, "2026-12-07T10:00:00Z"); p.goto(base + r, wait_until="load"); n.listo(p)
    p.wait_for_timeout(500)
    if prep == "menu": p.locator("#burger").click(); p.wait_for_timeout(700)
    if prep == "visor": p.locator(".galeria a[data-i]").first.click(); esperar(p, "document.getElementById('vimg').complete && document.getElementById('vimg').naturalWidth > 0"); p.wait_for_timeout(300)
    if prep == "pie": p.locator("footer").scroll_into_view_if_needed(); p.wait_for_timeout(400)
    img = Image.open(io.BytesIO(p.screenshot(animations="disabled", caret="hide"))).convert("RGB")
    p.context.close(); return img

@nprueba("VIS-02", "Regresión visual: 10 pantallas clave (modo claro y oscuro) comparadas con la versión aprobada (main), generadas las dos en la misma máquina", nivel="aviso", motores=("chromium",), grupo="Regresión visual")
def regresion_visual(c, n):
    """Cualquier cambio de aspecto se detecta y se enseña (artefacto «pruebas-chromium», carpeta visual/). Es un aviso y
    no un bloqueo porque un cambio de aspecto puede ser buscado: lo aprueba una persona al revisar el pull request."""
    from PIL import ImageChops
    if not REFERENCIA["base"]:
        c.nota("sin versión de referencia (--referencia-git origin/main): no se compara"); return
    (SALIDA / "visual").mkdir(parents=True, exist_ok=True)
    for nombre, r, (w, h), prep in CAPTURAS:
        img, base = capturar(n, n.B, nombre, r, w, h, prep), capturar(n, REFERENCIA["base"], nombre, r, w, h, prep)
        if base.size != img.size: c.debe(False, f"{nombre}: tamaño {img.size} ≠ referencia {base.size}"); continue
        canales = ImageChops.difference(base, img).split()   # la mayor diferencia de los tres canales (un rojo distinto también cuenta)
        dif = ImageChops.lighter(ImageChops.lighter(canales[0], canales[1]), canales[2]).point(lambda v: 255 if v > UMBRAL_PIXEL else 0)
        pct = 100 * dif.histogram()[255] / (w * h)
        if pct > UMBRAL_AREA:
            base.save(SALIDA / "visual" / f"{nombre}-aprobada.png"); img.save(SALIDA / "visual" / f"{nombre}-nueva.png"); dif.save(SALIDA / "visual" / f"{nombre}-diferencias.png")
        c.debe(pct <= UMBRAL_AREA, f"{nombre}: {pct:.2f} % de la pantalla ha cambiado respecto a la versión aprobada; revisa visual/{nombre}-*.png")
        c.nota(f"{nombre}: {pct:.3f} % distinto")


def sitio_de_referencia(ref):
    """Genera en una carpeta temporal la web de un commit (p. ej. origin/main) para comparar su aspecto."""
    import subprocess, tempfile
    d = Path(tempfile.mkdtemp()) / "ref"
    subprocess.run(["git", "worktree", "add", "--detach", "-f", str(d), ref], cwd=RAIZ, check=True, capture_output=True)
    subprocess.run(["node", "scripts/paginas.mjs"], cwd=d, check=True, capture_output=True)
    subprocess.run([sys.executable, "scripts/empaquetar.py", "_site"], cwd=d, check=True, capture_output=True)
    return d / "_site"


# ============================================================ Ejecución
def principal(sitio, motor, filtro=None, url=None):
    from playwright.sync_api import sync_playwright
    srv = None
    if url: base = url if url.endswith("/") else url + "/"
    else: base, srv = servidor(sitio)
    pruebas = [p for p in REGISTRO if motor in p.motores and p.motores != ("estatica",)]
    if url: pruebas = [p for p in pruebas if getattr(p.fn, "tras_publicar", False)]
    a = sys.argv; srv_ref = None
    ref = Path(a[a.index("--referencia-visual") + 1]) if "--referencia-visual" in a else None
    if "--referencia-git" in a and motor == "chromium" and (not filtro or re.search(filtro, "VIS-02")):
        try: ref = sitio_de_referencia(a[a.index("--referencia-git") + 1])
        except Exception as x: print(f"AVISO: no se pudo generar la versión de referencia: {x}")
    if ref: REFERENCIA["base"], srv_ref = servidor(ref)
    with sync_playwright() as pw:
        nav = Nav(pw, motor, base, publica=bool(url)); nav.sitio = Path(sitio)
        try:
            res, bloqueo = ejecutar(pruebas, lambda: NContexto(nav), filtro=filtro, salida=SALIDA / f"{motor}{'-publica' if url else ''}.json", motor=motor)
        finally:
            nav.br.close()
    if srv: srv.shutdown()
    if srv_ref: srv_ref.shutdown()
    return res, bloqueo


if __name__ == "__main__":
    a = sys.argv
    def arg(k, d=None): return a[a.index(k) + 1] if k in a else d
    sitio = Path(arg("--sitio", RAIZ)).resolve()
    res, bloqueo = principal(sitio, arg("--motor", "chromium"), filtro=arg("--solo"), url=arg("--url"))
    print("\n" + ("✔ " if not bloqueo else "✘ ") + resumen(res))
    sys.exit(1 if bloqueo else 0)
