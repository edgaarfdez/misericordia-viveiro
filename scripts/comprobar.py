#!/usr/bin/env python3
"""Comprobaciones antes de publicar la web.

    python3 scripts/comprobar.py                 # todo (necesita Playwright para la parte del navegador)
    python3 scripts/comprobar.py --sin-navegador # solo archivos, enlaces y datos (rápido, sin dependencias)

1. Datos: sitio.json, noticias.json, galeria.json y evangelio.json con formato y fechas válidos.
2. Archivos y enlaces: todo lo que enlazan las páginas generadas existe (páginas, fotos, fuentes, anclas #).
3. Navegador: Inicio carga sin errores, cada dirección abre su sección, idioma, menú móvil, visor de fotos,
   enlace de inscripción, direcciones antiguas con # y página de «no encontrada».

Termina con código 1 si algo falla, para que la tarea de GitHub lo marque en rojo.
"""
import json, re, sys, os, threading, functools, tempfile, http.server
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, unquote

RAIZ = Path(__file__).resolve().parent.parent
# --sitio DIR: revisa enlaces y navegador sobre la carpeta que se va a publicar (p. ej. _site/ de empaquetar.py)
SITIO = Path(sys.argv[sys.argv.index("--sitio") + 1]).resolve() if "--sitio" in sys.argv else RAIZ
PREFIJO = "/"   # ruta de la web en su dominio (ver SITIO en scripts/paginas.mjs)
fallos, avisos = [], []
def fallo(m): fallos.append(m)
def aviso(m): avisos.append(m)
def leer(f): return json.loads((RAIZ / "datos" / f).read_text(encoding="utf-8"))

def fecha_ok(s):
    try: return re.fullmatch(r"\d{4}-\d{2}-\d{2}", s) and date.fromisoformat(s)
    except ValueError: return None
def hora_ok(s): return bool(re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", s or ""))
FOTO = r"[a-z0-9][a-z0-9_-]*(/[a-z0-9][a-z0-9_-]*)*\.(jpg|jpeg|png)"   # sin «..», espacios ni protocolos
def par(x): return isinstance(x, list) and len(x) == 2 and all(isinstance(v, str) and v.strip() for v in x)

# ---------- 1. Datos ----------
def comprobar_datos():
    s = leer("sitio.json")
    if not re.fullmatch(r"\d{9,15}", s["contacto"]["whatsapp"]): fallo("sitio.json: contacto.whatsapp debe ser solo cifras")
    for k, v in {**s["redes"], "mapa": s["sede"]["mapa"]}.items():
        if not v.startswith("https://"): fallo(f"sitio.json: el enlace {k} debe empezar por https://")
    for x in s["semanal"]:
        if x.get("dia") not in range(7) or not hora_ok(x.get("hora")) or not par(x.get("dias")): fallo(f"sitio.json: culto semanal mal escrito: {x}")
    for f in s["sin_culto"]:
        if not fecha_ok(f): fallo(f"sitio.json: sin_culto tiene una fecha no válida: {f}")
    p = s["procesion"]
    try:
        ini, fin = datetime.fromisoformat(p["inicio"]), datetime.fromisoformat(p["fin"])
        if ini.utcoffset() is None or fin <= ini: fallo("sitio.json: procesion.inicio/fin deben llevar zona horaria (+01:00) y fin ser posterior")
        if ini.weekday() != 3: aviso(f"sitio.json: la procesión ({p['inicio'][:10]}) no cae en jueves")
    except ValueError: fallo("sitio.json: procesion.inicio o fin no son fechas válidas")
    # Calendario: los actos salen de reglas (scripts/calendario.mjs). Aquí solo se validan las excepciones manuales;
    # una excepción que no corresponde a ningún acto ya hace fallar la generación.
    exc = json.loads((Path(__file__).resolve().parent.parent / "datos" / "calendario-excepciones.json").read_text(encoding="utf-8"))
    for e in exc:
        if not fecha_ok(e.get("fecha", "")): fallo(f"calendario-excepciones.json: fecha no válida: {e}")
        if e.get("accion") == "anadir" and not (e.get("es") and e.get("gl") and hora_ok(e.get("hora", ""))): fallo(f"calendario-excepciones.json: un acto añadido necesita es, gl y hora: {e}")
        if e.get("hora") and not hora_ok(e["hora"]): fallo(f"calendario-excepciones.json: hora no válida: {e}")
    for ics in ["calendario.ics", "gl/calendario.ics"]:   # calendario descargable en los dos idiomas
        t = (SITIO / ics).read_text(encoding="utf-8", errors="replace") if (SITIO / ics).is_file() else ""
        if "BEGIN:VCALENDAR" not in t or "END:VCALENDAR" not in t: fallo(f"falta el calendario {ics} o no es un .ics válido")
    v = s.get("video", {})   # seguridad: solo un identificador de YouTube o un archivo propio, nunca una dirección
    if v.get("youtube") and not re.fullmatch(r"[A-Za-z0-9_-]{11}", v["youtube"]): fallo("sitio.json: video.youtube debe ser solo el identificador de 11 caracteres")
    if v.get("archivo") and not re.fullmatch(r"(img|video)/[a-z0-9][a-z0-9/_-]*\.(mp4|webm)", v["archivo"]): fallo("sitio.json: video.archivo debe ser un archivo propio .mp4/.webm")
    if not all(isinstance(c, list) and len(c) == 2 and all(isinstance(x, (int, float)) and x >= 0 for x in c) for c in v.get("clips", [])): fallo("sitio.json: video.clips deben ser pares [inicio, fin] en segundos")
    r = leer("recorrido.json")["tramos"]
    if not r or r[0]["id"] != "salida": fallo("recorrido.json: el primer tramo debe ser la salida")
    for t in r:
        if not (t.get("es") and t.get("gl")) or not t.get("puntos"): fallo(f"recorrido.json: tramo incompleto {t.get('id')}")
        if not re.fullmatch(r"[a-z0-9-]+", t.get("id", "")): fallo(f"recorrido.json: id de tramo no válido {t.get('id')}")
        if t.get("foto") and not re.fullmatch(FOTO, t["foto"]): fallo(f"recorrido.json: nombre de foto no válido {t['foto']}")
        if t.get("foto") and not (RAIZ / "img" / t["foto"]).exists(): fallo(f"recorrido.json: no existe img/{t['foto']}")
    for a, b in zip(r[1:], r[2:]):
        if a["puntos"][-1] != b["puntos"][0]: fallo(f"recorrido.json: los tramos {a['id']} y {b['id']} no se unen")

    ns = leer("noticias.json"); ids = set()
    for n in ns:
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", n.get("id", "")): fallo(f"noticias.json: id no válido (solo minúsculas, cifras y guiones): {n.get('id')}")
        if n["id"] in ids: fallo(f"noticias.json: id repetido: {n['id']}")
        ids.add(n["id"])
        if not fecha_ok(n.get("fecha", "")): fallo(f"noticias.json: fecha no válida en {n['id']}")
        if n.get("actualizado") and not fecha_ok(n["actualizado"]): fallo(f"noticias.json: actualizado no válido en {n['id']}")
        for l in ("es", "gl"):
            t = n.get(l, {})
            if not (t.get("t") and t.get("r") and t.get("c")): fallo(f"noticias.json: falta título, resumen o texto en {l} ({n['id']})")
        if n.get("img") and not re.fullmatch(FOTO, n["img"]): fallo(f"noticias.json: nombre de foto no válido ({n['id']})")
        if n.get("img") and not (RAIZ / "img" / n["img"]).exists(): fallo(f"noticias.json: no existe img/{n['img']} ({n['id']})")
    if [n["fecha"] for n in ns] != sorted((n["fecha"] for n in ns), reverse=True): fallo("noticias.json: las noticias deben ir de la más reciente a la más antigua")

    g = leer("galeria.json"); vistos = set()
    for f in g["fotos"]:
        if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png)", f.get("archivo", "")): fallo(f"galeria.json: nombre de archivo no válido {f.get('archivo')}")
        if not re.fullmatch(r"[a-z0-9-]+", f.get("cat", "")): fallo(f"galeria.json: categoría no válida en {f.get('archivo')}")
        if not (RAIZ / "img/galeria" / f["archivo"]).exists(): fallo(f"galeria.json: no existe img/galeria/{f['archivo']}")
        if f["archivo"] in vistos: fallo(f"galeria.json: foto repetida {f['archivo']}")
        vistos.add(f["archivo"])
        if f.get("cat") not in g["categorias"] or f["cat"] == "todas": fallo(f"galeria.json: categoría desconocida en {f['archivo']}")
        if not (par(f.get("titulo")) and par(f.get("alt"))): fallo(f"galeria.json: falta título o descripción en los dos idiomas ({f['archivo']})")
    imgs = json.loads((RAIZ / "datos/imagenes.json").read_text())
    for f in vistos:
        if "galeria/" + f not in imgs: fallo(f"falta la versión optimizada de galeria/{f}: ejecuta python3 scripts/imagenes.py")

    sys.path.insert(0, str(RAIZ / "scripts"))
    from evangelio import validar
    ev = leer("evangelio.json").get("dias", {})
    for d, e in ev.items():
        if not fecha_ok(d): fallo(f"evangelio.json: fecha no válida {d}")
        try: validar(e)
        except ValueError as x: fallo(f"evangelio.json {d}: {x}")
    from evangelio import ahora
    hoy = ahora().date().isoformat()          # fecha de Madrid, no la del ordenador
    if hoy not in ev: aviso(f"evangelio.json no tiene el día de hoy ({hoy}); la web mostrará el último con su fecha real")

# ---------- 2. Archivos y enlaces ----------
class Enlaces(HTMLParser):
    def __init__(s): super().__init__(); s.urls, s.ids = [], set()
    def handle_starttag(s, tag, attrs):
        a = dict(attrs)
        if "id" in a: s.ids.add(a["id"])
        if tag == "use": return
        for k in ("href", "src", "data-src", "poster"):
            if a.get(k): s.urls.append(a[k])
        for k in ("srcset", "data-srcset", "imagesrcset"):
            if a.get(k): s.urls += [x.strip().split()[0] for x in a[k].split(",") if x.strip()]

def comprobar_enlaces():
    paginas = {p: p for p in SITIO.rglob("index.html") if ".git" not in p.parts and "_site" not in p.relative_to(SITIO).parts} | {SITIO / "404.html": SITIO / "404.html"}
    ids = {}
    datos = {}
    for p in paginas:
        h = p.read_text(encoding="utf-8")
        if "{{" in h or "<!--si:" in h: fallo(f"{p.relative_to(SITIO)}: quedan marcas sin sustituir")
        e = Enlaces(); e.feed(h); ids[p] = e.ids
        css = re.findall(r"url\(([^)\"']+)\)", h)
        datos[p] = e.urls + css
    for p, urls in datos.items():
        base = p.parent
        for u in urls:
            if re.match(r"^(https?:|mailto:|tel:|data:|blob:|javascript:|\$\{)", u) or u.startswith("#"):
                continue
            ruta, _, ancla = u.partition("#")
            ruta = unquote(ruta.split("?")[0])
            if ruta.startswith(PREFIJO): destino = SITIO / ruta[len(PREFIJO):]
            elif ruta.startswith("/"): fallo(f"{p.relative_to(SITIO)}: ruta absoluta fuera de la web: {u}"); continue
            else: destino = (base / ruta).resolve()
            if destino.is_dir() or ruta.endswith("/") or ruta == "": destino = destino / "index.html"
            if not destino.exists(): fallo(f"{p.relative_to(SITIO)}: enlace roto → {u}"); continue
            if ancla and destino in ids and ancla not in ids[destino]: fallo(f"{p.relative_to(SITIO)}: el ancla #{ancla} no existe en {destino.relative_to(SITIO)}")
    imgs = json.loads((RAIZ / "datos/imagenes.json").read_text())
    for foto, (w, h, anchos) in imgs.items():
        for a in anchos:
            if not (SITIO / "img/v" / f"{foto.rsplit('.', 1)[0]}-{a}.webp").exists(): fallo(f"falta img/v/{foto.rsplit('.', 1)[0]}-{a}.webp: ejecuta python3 scripts/imagenes.py")
    for loc in re.findall(r"<loc>([^<]+)</loc>", (SITIO / "sitemap.xml").read_text()):
        r = urlparse(loc).path[len(PREFIJO):]
        if not (SITIO / r / "index.html").exists(): fallo(f"sitemap.xml: no existe la página {loc}")
    if SITIO != RAIZ:
        v = json.loads((SITIO / "version.json").read_text()) if (SITIO / "version.json").exists() else {}
        import hashlib
        if v.get("evangelio_sha256") != hashlib.sha256((SITIO / "datos/evangelio.json").read_bytes()).hexdigest():
            fallo("version.json no corresponde al datos/evangelio.json del paquete")
        if (SITIO / "datos/evangelio.json").read_bytes() != (RAIZ / "datos/evangelio.json").read_bytes():
            fallo("el Evangelio del paquete no es el del repositorio")
    # Rendimiento (docs/rendimiento.md): que no se pierdan las mejoras de la primera pantalla
    ini = (SITIO / "index.html").read_text()
    pre = re.search(r'<link rel="preload" as="image"[^>]*imagesrcset="([^"]+)" imagesizes="([^"]+)"', ini)
    pos = re.search(r'<source type="image/webp" srcset="([^"]+)" sizes="([^"]+)"><img class="poster"', ini)
    if not pre or not pos or pre.groups() != pos.groups():
        fallo("portada: la precarga (imagesrcset/imagesizes) debe coincidir con la foto (srcset/sizes); si no, se descarga dos veces")
    if not re.search(r'<img id="evFoto" data-foto="[^"]+" src="[^"]+"[^>]* width="\d+" height="\d+"', ini):
        fallo("portada: la foto del Evangelio debe ir ya en el HTML con sus medidas (evita desplazamientos al arrancar)")
    if not re.search(r'id="reloj"[^>]*data-inicio="\d{4}-', ini): fallo("portada: la cuenta atrás necesita data-inicio para pintarse antes del arranque")
    if "fuentes/source-serif" in ini or 'family:"Source Serif' in ini: fallo("se usa la fuente original sin recortar (debe ser Serif Misericordia)")
    herm = (SITIO / "hermandad/index.html").read_text()
    if not re.search(r'href="(\.\./)?documentos/solicitud-inscripcion-cofradia\.pdf"', herm): fallo("hermandad: falta el enlace de descarga del formulario de inscripción")
    if not (SITIO / "documentos/solicitud-inscripcion-cofradia.pdf").is_file(): fallo("falta el PDF del formulario de inscripción en el paquete")

# ---------- 3. Navegador ----------
def servidor():
    """Sirve la web en la raíz y responde 404.html en direcciones inexistentes, como Netlify."""
    tmp = SITIO
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def send_error(self, code, message=None, explain=None):
            if code != 404: return super().send_error(code, message, explain)
            b = (SITIO / "404.html").read_bytes()
            self.send_response(404); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(tmp)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_address[1]}{PREFIJO}", srv

def comprobar_navegador():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        aviso("Playwright no está instalado: se omiten las pruebas en navegador (pip install playwright && playwright install chromium)")
        return
    B, srv = servidor()
    vista = "[...document.querySelectorAll('.vista')].filter(s=>!s.hidden).map(s=>s.dataset.vista).join()"
    with sync_playwright() as p:
        br = p.chromium.launch()
        ctx = br.new_context(viewport={"width": 1280, "height": 900})
        # Fuera de la web (YouTube, etc.) no se descarga nada durante las pruebas
        ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
        pg = ctx.new_page(); errores = []
        pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.on("console", lambda m: errores.append("CSP: " + m.text) if "Content Security Policy" in m.text else None)
        rotas = []
        pg.on("response", lambda r: rotas.append(f"{r.status} {r.url}") if r.status >= 400 and "127.0.0.1" in r.url and "no-existe" not in r.url else None)
        def debe(cond, msg):
            if not cond: fallo("navegador: " + msg)
        ctx.set_default_timeout(6000)
        def paso(nombre, fn):
            """Cada prueba por separado: si una falla, se apunta y siguen las demás."""
            try: fn()
            except Exception as x: fallo(f"navegador: {nombre} → {str(x).splitlines()[0][:140]}")
        rutas = {"": "inicio", "la-cofradia/": "la-cofradia", "procesion/": "procesion", "noticias/": "noticias", "galeria/": "galeria", "hermandad/": "hermandad", "contacto/": "contacto", "aviso-legal/": "legal"}
        for n in leer("noticias.json"): rutas[f"noticias/{n['id']}/"] = "noticia"
        for r, v in rutas.items():
            def fr(r=r, v=v):
                pg.goto(B + r, wait_until="networkidle")
                debe(pg.evaluate(vista) == v, f"/{r} debería mostrar «{v}» y muestra «{pg.evaluate(vista)}»")
                debe(pg.locator(".vista:not([hidden]) h1").first.inner_text().strip() != "", f"/{r} sin título h1")
            paso(f"dirección /{r}", fr)
        # Navegación interna sin recargar y botón Atrás
        def f0():
            pg.goto(B, wait_until="networkidle"); pg.evaluate("window.__sinRecarga = 1")
            pg.locator('#nav > li > a[href$="procesion/"]').click()
            debe(pg.url.endswith("/procesion/") and pg.evaluate(vista) == "procesion" and pg.evaluate("window.__sinRecarga") == 1, "el menú no lleva a Procesión sin recargar")
            pg.go_back(); debe(pg.evaluate(vista) == "inicio", "el botón Atrás no vuelve a Inicio")
        paso('navegación interna', f0)
        # Idioma: direcciones propias (castellano en la raíz, gallego en gl/) y enlaces antiguos con ?lang=
        def f1():
            pg.goto(B + "procesion/", wait_until="networkidle")
            pg.locator('.idioma a[hreflang="gl"]').click(); pg.wait_for_load_state("networkidle")
            debe(pg.url.endswith("/gl/procesion/") and pg.evaluate("document.documentElement.lang") == "gl" and "Confraría" in pg.title(), "el enlace GL no lleva a la página equivalente en gallego")
            debe(pg.locator('.idioma a[aria-current="page"]').get_attribute("hreflang") == "gl", "el selector no marca el idioma actual")
            pg.evaluate("window.__sinRecarga = 1"); pg.locator('#nav > li > a[href$="noticias/"]').click()
            debe(pg.url.endswith("/gl/noticias/") and pg.evaluate("window.__sinRecarga") == 1 and pg.evaluate("document.documentElement.lang") == "gl", "dentro del gallego, el menú no lleva a Novas sin recargar")
            pg.locator('.idioma a[hreflang="es"]').click(); pg.wait_for_load_state("networkidle")
            debe(urlparse(pg.url).path == "/noticias/" and pg.evaluate("document.documentElement.lang") == "es", "el enlace ES no vuelve a la página en castellano")
            pg.goto(B + "?lang=gl#procesion", wait_until="networkidle")
            debe(pg.url.endswith("/gl/procesion/") and pg.evaluate("document.documentElement.lang") == "gl", f"el enlace antiguo ?lang=gl#procesion no lleva a gl/procesion/ ({pg.url})")
            pg.goto(B + "gl/?lang=es", wait_until="networkidle")
            debe(urlparse(pg.url).path == "/" and pg.evaluate("document.documentElement.lang") == "es", "?lang=es en una página gallega no vuelve al castellano")
        paso('idioma', f1)
        # Visor de fotos
        def f2():
            pg.goto(B + "galeria/", wait_until="networkidle")
            pg.locator(".galeria a").first.click()
            debe(pg.locator("#visor").is_visible(), "el visor de fotos no se abre")
            a = pg.evaluate("document.getElementById('vimg').src"); pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(100)
            debe(pg.evaluate("document.getElementById('vimg').src") != a, "el visor no pasa a la foto siguiente")
            pg.keyboard.press("Escape"); debe(not pg.locator("#visor").is_visible(), "Escape no cierra el visor")
        paso('visor de fotos', f2)
        def portada_movil():
            m = br.new_context(viewport={"width": 320, "height": 640}, reduced_motion="reduce")
            m.set_default_timeout(6000)
            m.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
            q = m.new_page()
            q.on("pageerror", lambda e: errores.append(str(e)))
            try:
                for prefijo in ("", "gl/"):
                    q.goto(B + prefijo + "procesion/", wait_until="networkidle")
                    debe(q.evaluate("!document.querySelector('#cinePoster').currentSrc"), "se descarga la portada desde Procesión")
                    q.locator(".marca").click()
                    q.locator("#cinePoster").evaluate("img => img.decode()")
                    debe(q.evaluate("document.documentElement.scrollWidth <= innerWidth"), "desbordamiento horizontal en Inicio")
                    debe(q.locator(".acciones a").first.evaluate("a => getComputedStyle(a).transitionDuration === '0s'"), "movimiento reducido ignorado")
                    q.locator(".accesos").scroll_into_view_if_needed()
                    q.locator(".acceso img[src]").last.wait_for(state="attached")
                    q.locator(".acceso img").evaluate_all("imgs => Promise.all(imgs.map(i => i.decode()))")
                    q.locator('.acciones a[href$="galeria/"]').click()
                    boton = q.locator(".chips button").nth(1)
                    boton.focus()
                    q.keyboard.press("Enter")
                    debe(boton.evaluate("b => document.activeElement === b && b.getAttribute('aria-pressed') === 'true'"), "el filtro pierde el foco o su estado")
                    fotos = q.locator(".galeria a:visible")
                    if fotos.count():
                        primera = fotos.first
                        primera.click()
                        debe(q.locator("#vimg").get_attribute("alt") == primera.locator("img").get_attribute("alt"), "el visor no corresponde al filtro")
                        q.keyboard.press("Escape")
                        debe(primera.evaluate("a => document.activeElement === a"), "al cerrar el visor se pierde el foco")
            finally:
                m.close()
        paso("portada móvil, carga diferida y filtros con teclado", portada_movil)
        # Plano del recorrido
        def fplano():
            pg.goto(B + "procesion/", wait_until="networkidle")
            debe(pg.locator(".plano-svg").is_visible(), "no se ve el plano del recorrido")
            pg.locator('.tramos button[data-tramo="puerta"]').click()
            debe(pg.locator("#recFicha").is_visible() and "Carlos V" in pg.locator("#recFicha").inner_text(), "al elegir un tramo no se muestra su ficha")
            pg.locator("#recPlay").click(); pg.wait_for_timeout(1500)
            debe(pg.locator("#recLuz").get_attribute("visibility") == "visible", "el botón «Recorrer el itinerario» no arranca")
            pg.locator("#recPlay").click()
        paso("plano del recorrido", fplano)
        # Inscripción
        def f3():
            pg.goto(B + "hermandad/", wait_until="networkidle")
            debe(pg.evaluate("""[...document.querySelectorAll('#hazte-cofrade a[href*="solicitud-inscripcion-cofradia.pdf"]')].some(a => a.offsetParent)"""), "no se ve el botón de descarga del formulario de inscripción (PDF)")
        paso('inscripción', f3)
        # Direcciones antiguas y página no encontrada
        def f4():
            pg.goto(B + "#noticia-" + leer("noticias.json")[0]["id"], wait_until="networkidle")
            debe("/noticias/" in pg.url and pg.evaluate(vista) == "noticia", "una dirección antigua con #noticia- no lleva a la noticia")
            r = pg.goto(B + "no-existe/", wait_until="networkidle")
            debe(r.status == 404 and pg.evaluate(vista) == "error", "una dirección inexistente no muestra «Página no encontrada»")
        paso('direcciones antiguas y 404', f4)
        # Menú móvil
        def f5():
            m = br.new_context(viewport={"width": 390, "height": 844}); m.set_default_timeout(6000); m.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
            q = m.new_page(); q.on("pageerror", lambda e: errores.append(str(e)))
            q.goto(B, wait_until="networkidle"); q.locator("#burger").click(); q.wait_for_timeout(300)
            debe(q.locator("#cajon").evaluate("e => e.classList.contains('abierto')") and q.locator('#nav > li > a[href$="contacto/"]').is_visible(), "el menú móvil no se abre")
            q.keyboard.press("Escape"); q.wait_for_timeout(200)
            debe(not q.locator("#cajon").evaluate("e => e.classList.contains('abierto')") and q.evaluate("document.activeElement.id") == "burger", "Escape no cierra el menú móvil o no devuelve el foco")
            q.locator("#burger").click(); q.wait_for_timeout(300); q.locator('#nav > li > a[href$="hermandad/"]').click(); q.wait_for_timeout(300)
            debe(q.url.endswith("/hermandad/") and q.evaluate(vista) == "hermandad", "un enlace del menú móvil no lleva a su sección")
        paso('menú móvil', f5)
        # Sin JavaScript: la información esencial sigue a la vista
        def f6():
            n = br.new_context(java_script_enabled=False, viewport={"width": 390, "height": 844}); z = n.new_page()
            z.goto(B + "contacto/")
            debe(z.locator('.vista:not([hidden]) a[href*="wa.me"]').first.is_visible() and z.locator('#nav > li > a').first.is_visible(), "sin JavaScript no se ven el menú o el contacto")
        paso('sin JavaScript', f6)
        # En gallego no quedan textos alternativos ni rótulos visibles en castellano
        def f7():
            for r in ("gl/", "gl/la-cofradia/", "gl/procesion/", "gl/hermandad/"):
                pg.goto(B + r, wait_until="networkidle")
                resto = pg.evaluate("""() => [...[...document.querySelectorAll('img[alt], [aria-label]')].map(e => e.getAttribute('aria-label') || e.alt),
                    ...[...document.querySelectorAll('.vista:not([hidden]) .accesos a')].map(e => e.innerText)]
                    .filter(t => /Nuestra|Cofrad[ií]a|Capilla|Cerrar|siguiente|de la /i.test(t))""")
                debe(not resto, f"/{r} tiene textos en castellano: {resto[:3]}")
        paso('gallego completo', f7)
        for e in errores: fallo("navegador: error de JavaScript o CSP → " + e[:160])
        for x in rotas: fallo("navegador: recurso no encontrado → " + x)
        br.close()
    srv.shutdown()

if __name__ == "__main__":
    comprobar_datos(); comprobar_enlaces()
    if "--sin-navegador" not in sys.argv: comprobar_navegador()
    for a in avisos: print("AVISO ", a)
    for f in fallos: print("FALLO ", f)
    print(f"\n{'✔ Todo correcto' if not fallos else f'✘ {len(fallos)} fallo(s)'} · {len(avisos)} aviso(s)")
    sys.exit(1 if fallos else 0)
