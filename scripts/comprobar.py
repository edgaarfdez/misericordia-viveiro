#!/usr/bin/env python3
"""Comprobaciones antes de publicar la web (ver docs/pruebas.md).

    python3 scripts/comprobar.py                      # todo: estáticas + navegador (Chromium)
    python3 scripts/comprobar.py --sin-navegador      # solo archivos, datos, enlaces, SEO y presupuestos (segundos, sin dependencias)
    python3 scripts/comprobar.py --sitio _site        # sobre el paquete que se va a publicar (scripts/empaquetar.py)
    python3 scripts/comprobar.py --solo 'SEO|ENL'     # solo las pruebas cuyo id coincide
    python3 scripts/comprobar.py --inventario         # tabla de todas las pruebas (docs/pruebas.md)

Las pruebas de navegador están en scripts/pruebas_navegador.py (allí se elige el motor: Chromium, Firefox, WebKit).
Termina con código 1 si falla alguna prueba bloqueante, para que la tarea de GitHub la marque en rojo y no publique.
"""
import gzip, hashlib, json, re, sys, xml.etree.ElementTree as ET
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, unquote

sys.path.insert(0, str(Path(__file__).resolve().parent))
from prueba_comun import RAIZ, PREFIJO, REGISTRO, MANUALES, Contexto, prueba, ejecutar, resumen

def arg(n, defecto=None): return sys.argv[sys.argv.index(n) + 1] if n in sys.argv else defecto
SITIO = Path(arg("--sitio", RAIZ)).resolve()
PUBLICA = "https://edgaarfdez.github.io" + PREFIJO   # dirección canónica (SITIO en scripts/paginas.mjs)
E = "estatica"

def leer(f): return json.loads((RAIZ / "datos" / f).read_text(encoding="utf-8"))
def fecha_ok(s):
    try: return re.fullmatch(r"\d{4}-\d{2}-\d{2}", s) and date.fromisoformat(s)
    except (ValueError, TypeError): return None
def hora_ok(s): return bool(re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", s or ""))
FOTO = r"[a-z0-9][a-z0-9_-]*(/[a-z0-9][a-z0-9_-]*)*\.(jpg|jpeg|png)"   # sin «..», espacios ni protocolos
def par(x): return isinstance(x, list) and len(x) == 2 and all(isinstance(v, str) and v.strip() for v in x)


# ---------- Páginas generadas ----------
class Analisis(HTMLParser):
    """Lo que interesa de cada página: ids, enlaces y recursos, <head> y texto fuera de scripts."""
    def __init__(s):
        super().__init__(convert_charrefs=True)
        s.ids, s.ids_rep, s.urls, s.anclas_locales = set(), [], [], []
        s.head = {"canonical": [], "alternate": [], "robots": "", "title": "", "description": ""}
        s.lang = None; s._en = None; s.clases_idioma = {"es": 0, "gl": 0}
    def handle_starttag(s, tag, attrs):
        a = dict(attrs)
        if tag == "html": s.lang = a.get("lang")
        if "id" in a:
            (s.ids_rep.append(a["id"]) if a["id"] in s.ids else s.ids.add(a["id"]))
        if tag in ("script", "style"): s._en = tag
        for c in (a.get("class") or "").split():
            if c in s.clases_idioma: s.clases_idioma[c] += 1
        if tag == "link" and a.get("rel") == "canonical": s.head["canonical"].append(a.get("href"))
        if tag == "link" and a.get("rel") == "alternate" and a.get("hreflang"): s.head["alternate"].append((a["hreflang"], a.get("href")))
        if tag == "meta" and a.get("name") == "robots": s.head["robots"] = a.get("content", "")
        if tag == "meta" and a.get("name") == "description": s.head["description"] = a.get("content", "")
        if tag == "title" and not s.head["title"]: s._en = "title"   # solo el <title> del documento (no los de los SVG)
        if tag == "use": return
        for k in ("href", "src", "data-src", "poster"):
            if a.get(k):
                s.urls.append(a[k])
                if k == "href" and a[k].startswith("#") and len(a[k]) > 1: s.anclas_locales.append(a[k][1:])
        for k in ("srcset", "data-srcset", "imagesrcset"):
            if a.get(k): s.urls += [x.strip().split()[0] for x in a[k].split(",") if x.strip()]
    def handle_endtag(s, tag):
        if tag == s._en: s._en = None
    def handle_data(s, d):
        if s._en == "title": s.head["title"] += d

_paginas = None
def paginas():
    """{ruta relativa: (texto, análisis)} de todas las páginas generadas (y 404.html)."""
    global _paginas
    if _paginas is None:
        _paginas = {}
        for p in sorted(SITIO.rglob("index.html")) + [SITIO / "404.html"]:
            r = p.relative_to(SITIO)
            if any(x in r.parts for x in (".git", "_site", "node_modules", "pruebas")): continue
            h = p.read_text(encoding="utf-8"); a = Analisis(); a.feed(h)
            _paginas[r.as_posix()] = (h, a)
    return _paginas
def url_de(r): return PUBLICA + ("" if r == "index.html" else r[:-len("index.html")])


# ---------- 1. Datos ----------
@prueba("DAT-01", "Datos generales (sitio.json): contacto, redes, cultos, procesión, agenda y vídeo bien escritos", motores=E, grupo="Datos")
def datos_sitio(c):
    s = leer("sitio.json")
    c.debe(re.fullmatch(r"\d{9,15}", s["contacto"]["whatsapp"]), "contacto.whatsapp debe ser solo cifras")
    for k, v in {**s["redes"], "mapa": s["sede"]["mapa"]}.items():
        c.debe(v.startswith("https://"), f"el enlace {k} debe empezar por https://")
    for x in s["semanal"]:
        c.debe(x.get("dia") in range(7) and hora_ok(x.get("hora")) and par(x.get("dias")), f"culto semanal mal escrito: {x}")
    for f in s["sin_culto"]: c.debe(fecha_ok(f), f"sin_culto tiene una fecha no válida: {f}")
    p = s["procesion"]
    try:
        ini, fin = datetime.fromisoformat(p["inicio"]), datetime.fromisoformat(p["fin"])
        c.debe(ini.utcoffset() is not None and fin > ini, "procesion.inicio/fin deben llevar zona horaria (+01:00) y fin ser posterior")
        if ini.weekday() != 3: c.nota(f"la procesión ({p['inicio'][:10]}) no cae en jueves")
    except ValueError: c.debe(False, "procesion.inicio o fin no son fechas válidas")
    for e in s["agenda"]:
        c.debe(fecha_ok(e.get("fecha", "")), f"acto con fecha no válida: {e}")
        c.debe("hora" not in e or hora_ok(e["hora"]), f"acto con hora no válida: {e}")
        c.debe(e.get("es") and e.get("gl"), f"acto sin texto en los dos idiomas: {e}")
    v = s.get("video", {})   # seguridad: solo un identificador de YouTube o un archivo propio, nunca una dirección
    c.debe(not v.get("youtube") or re.fullmatch(r"[A-Za-z0-9_-]{11}", v["youtube"]), "video.youtube debe ser solo el identificador de 11 caracteres")
    c.debe(not v.get("archivo") or re.fullmatch(r"(img|video)/[a-z0-9][a-z0-9/_-]*\.(mp4|webm)", v["archivo"]), "video.archivo debe ser un archivo propio .mp4/.webm")
    c.debe(all(isinstance(x, list) and len(x) == 2 and all(isinstance(y, (int, float)) and y >= 0 for y in x) and x[1] > x[0] for x in v.get("clips", [])), "video.clips deben ser pares [inicio, fin] en segundos, con fin > inicio")

@prueba("DAT-02", "Recorrido de la procesión (recorrido.json): tramos completos, en los dos idiomas y unidos entre sí", motores=E, grupo="Datos")
def datos_recorrido(c):
    r = leer("recorrido.json")["tramos"]
    c.debe(r and r[0]["id"] == "salida", "el primer tramo debe ser la salida")
    for t in r:
        c.debe(t.get("es") and t.get("gl") and t.get("puntos"), f"tramo incompleto {t.get('id')}")
        c.debe(re.fullmatch(r"[a-z0-9-]+", t.get("id", "")), f"id de tramo no válido {t.get('id')}")
        if t.get("foto"):
            c.debe(re.fullmatch(FOTO, t["foto"]), f"nombre de foto no válido {t['foto']}")
            c.debe((RAIZ / "img" / t["foto"]).exists(), f"no existe img/{t['foto']}")
    for a, b in zip(r[1:], r[2:]): c.debe(a["puntos"][-1] == b["puntos"][0], f"los tramos {a['id']} y {b['id']} no se unen")

@prueba("DAT-03", "Noticias (noticias.json): ids únicos y válidos, fechas, textos en los dos idiomas, fotos existentes, orden", motores=E, grupo="Datos")
def datos_noticias(c):
    ns = leer("noticias.json"); ids = set()
    for n in ns:
        c.debe(re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", n.get("id", "")), f"id no válido (solo minúsculas, cifras y guiones): {n.get('id')}")
        c.debe(n["id"] not in ids, f"id repetido: {n['id']}"); ids.add(n["id"])
        c.debe(fecha_ok(n.get("fecha", "")), f"fecha no válida en {n['id']}")
        c.debe(not n.get("actualizado") or fecha_ok(n["actualizado"]), f"actualizado no válido en {n['id']}")
        for l in ("es", "gl"):
            t = n.get(l, {}); c.debe(t.get("t") and t.get("r") and t.get("c"), f"falta título, resumen o texto en {l} ({n['id']})")
        if n.get("img"):
            c.debe(re.fullmatch(FOTO, n["img"]), f"nombre de foto no válido ({n['id']})")
            c.debe((RAIZ / "img" / n["img"]).exists(), f"no existe img/{n['img']} ({n['id']})")
    c.debe([n["fecha"] for n in ns] == sorted((n["fecha"] for n in ns), reverse=True), "las noticias deben ir de la más reciente a la más antigua")

@prueba("DAT-04", "Galería (galeria.json): fotos existentes, sin repetir, con categoría, título y descripción en los dos idiomas y versión optimizada", motores=E, grupo="Datos")
def datos_galeria(c):
    g = leer("galeria.json"); vistos = set()
    imgs = json.loads((RAIZ / "datos/imagenes.json").read_text())
    for f in g["fotos"]:
        c.debe(re.fullmatch(r"[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png)", f.get("archivo", "")), f"nombre de archivo no válido {f.get('archivo')}")
        c.debe(f.get("cat") in g["categorias"] and f["cat"] != "todas", f"categoría desconocida en {f.get('archivo')}")
        c.debe((RAIZ / "img/galeria" / f["archivo"]).exists(), f"no existe img/galeria/{f['archivo']}")
        c.debe(f["archivo"] not in vistos, f"foto repetida {f['archivo']}"); vistos.add(f["archivo"])
        c.debe(par(f.get("titulo")) and par(f.get("alt")), f"falta título o descripción en los dos idiomas ({f['archivo']})")
        alt = (f.get("alt") or ["", ""])
        c.debe(all(len(x) >= 12 and not re.fullmatch(r"(foto|imagen|imaxe)\s*\d*", x.strip(), re.I) for x in alt), f"descripción demasiado pobre para un lector de pantalla ({f['archivo']}): {alt}")
        c.debe("galeria/" + f["archivo"] in imgs, f"falta la versión optimizada de galeria/{f['archivo']}: ejecuta python3 scripts/imagenes.py")

@prueba("DAT-05", "Evangelio (evangelio.json): estructura válida día a día, hoy presente y margen de días por delante", motores=E, grupo="Datos", norma="ver también scripts/pruebas_evangelio.py")
def datos_evangelio(c):
    from evangelio import validar, ahora
    ev = leer("evangelio.json").get("dias", {})
    for d, e in ev.items():
        c.debe(fecha_ok(d), f"fecha no válida {d}")
        try: validar(e)
        except ValueError as x: c.debe(False, f"{d}: {x}")
    hoy = ahora().date()
    c.nota(f"días: {min(ev) if ev else '—'} → {max(ev) if ev else '—'}")
    if hoy.isoformat() not in ev: c.debe(False, f"no tiene el día de hoy ({hoy}); la web mostrará el último con su fecha real") if "--evangelio-estricto" in sys.argv else c.nota(f"AVISO: no tiene el día de hoy ({hoy})")


# ---------- 2. Páginas, enlaces e identificadores ----------
@prueba("ENL-01", "Cada enlace, foto, fuente y recurso que usan las páginas existe en la web (sin 404 internos)", motores=E, grupo="Enlaces")
def enlaces(c):
    pags = paginas(); ids = {SITIO / r: a.ids for r, (h, a) in pags.items()}
    for r, (h, a) in pags.items():
        p = SITIO / r
        c.debe("{{" not in h and "<!--si:" not in h, f"{r}: quedan marcas sin sustituir")
        for u in a.urls + re.findall(r"url\(([^)\"']+)\)", h):
            if re.match(r"^(https?:|mailto:|tel:|data:|blob:|javascript:|\$\{)", u) or u.startswith("#"): continue
            ruta, _, ancla = u.partition("#"); ruta = unquote(ruta.split("?")[0])
            if ruta.startswith(PREFIJO): destino = SITIO / ruta[len(PREFIJO):]
            elif ruta.startswith("/"): c.debe(False, f"{r}: ruta absoluta fuera de la web: {u}"); continue
            else: destino = (p.parent / ruta).resolve()
            if destino.is_dir() or ruta.endswith("/") or ruta == "": destino = destino / "index.html"
            if not c.debe(destino.exists(), f"{r}: enlace roto → {u}"): continue
            if ancla and destino in ids: c.debe(ancla in ids[destino], f"{r}: el ancla #{ancla} no existe en {destino.relative_to(SITIO)}")
    for foto, (w, h, anchos) in json.loads((RAIZ / "datos/imagenes.json").read_text()).items():
        for x in anchos:
            c.debe((SITIO / "img/v" / f"{foto.rsplit('.', 1)[0]}-{x}.webp").exists(), f"falta img/v/{foto.rsplit('.', 1)[0]}-{x}.webp: ejecuta python3 scripts/imagenes.py")

@prueba("ENL-02", "Anclas de la misma página (#…) apuntan a un elemento que existe (saltar al contenido, índices, notas)", motores=E, grupo="Enlaces", norma="WCAG 2.4.1")
def anclas(c):
    for r, (h, a) in paginas().items():
        for x in a.anclas_locales:
            c.debe(x in a.ids, f"{r}: el enlace #{x} no lleva a ningún elemento")

@prueba("ENL-03", "Identificadores HTML únicos en cada página (etiquetas, aria-controls, anclas y scripts dependen de ellos)", motores=E, grupo="Enlaces", norma="WCAG 4.1.1 (obsoleto en 2.2) · HTML")
def ids_unicos(c):
    for r, (h, a) in paginas().items():
        c.debe(not a.ids_rep, f"{r}: ids repetidos {sorted(set(a.ids_rep))[:6]}")
        for m in re.finditer(r'aria-(?:controls|labelledby|describedby)="([^"]+)"', h):
            for i in m.group(1).split(): c.debe(i in a.ids, f"{r}: aria-* apunta al id inexistente «{i}»")
        for m in re.finditer(r'<label[^>]* for="([^"]+)"', h): c.debe(m.group(1) in a.ids, f"{r}: <label for> apunta al id inexistente «{m.group(1)}»")

@prueba("ENL-04", "Botón de inscripción por WhatsApp presente con mensaje prellenado", motores=E, grupo="Enlaces")
def inscripcion(c):
    for r in ("hermandad/index.html", "gl/hermandad/index.html"):
        c.debe(re.search(r'href="https://wa\.me/\d+\?text=[^"]+"', paginas()[r][0]), f"{r}: falta el enlace de inscripción por WhatsApp")


# ---------- 3. Idiomas y buscadores ----------
INDEXABLES = lambda: {r: x for r, x in paginas().items() if r != "404.html" and "noindex" not in x.head["robots"]}

@prueba("IDI-01", "Cada página está entera en su idioma: lang correcto y sin bloques del otro idioma (fuera de los scripts)", motores=E, grupo="Idiomas")
def idioma_paginas(c):
    for r, (h, a) in INDEXABLES().items():
        l = "gl" if r.startswith("gl/") else "es"; otro = "es" if l == "gl" else "gl"
        c.debe(a.lang == l, f"{r}: <html lang> es «{a.lang}» y debería ser «{l}»")
        c.debe(a.clases_idioma[otro] == 0, f"{r}: quedan {a.clases_idioma[otro]} bloques class=\"{otro}\" del otro idioma")
        c.debe(f'data-lang="{l}"' in h[:400], f"{r}: data-lang no es «{l}»")
    pares = {}
    for r, (h, a) in INDEXABLES().items():
        base = r[3:] if r.startswith("gl/") else r
        pares.setdefault(base, set()).add("gl" if r.startswith("gl/") else "es")
    for b, ls in pares.items(): c.debe(ls == {"es", "gl"}, f"{b}: falta la versión en {sorted({'es', 'gl'} - ls)}")

@prueba("SEO-01", "sitemap.xml válido: XML correcto, todas las páginas indexables y solo ellas, con sus alternativas de idioma", motores=E, grupo="Buscadores")
def sitemap(c):
    try: raiz = ET.parse(SITIO / "sitemap.xml").getroot()
    except ET.ParseError as x: c.debe(False, f"sitemap.xml no es XML válido: {x}"); return
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9", "x": "http://www.w3.org/1999/xhtml"}
    locs = {}
    for u in raiz.findall("s:url", ns):
        loc = u.findtext("s:loc", namespaces=ns)
        c.debe(loc and loc.startswith(PUBLICA), f"loc fuera de la web: {loc}")
        c.debe(loc not in locs, f"loc repetido: {loc}")
        lm = u.findtext("s:lastmod", namespaces=ns)
        c.debe(lm is None or fecha_ok(lm), f"lastmod no válido en {loc}: {lm}")
        locs[loc] = {x.get("hreflang"): x.get("href") for x in u.findall("x:link", ns)}
    esperadas = {url_de(r): r for r, (h, a) in INDEXABLES().items() if "noindex" not in a.head["robots"]}
    for u in set(esperadas) - set(locs): c.debe(False, f"falta en el sitemap: {u}")
    for u in set(locs) - set(esperadas): c.debe(False, f"el sitemap incluye algo que no es una página indexable: {u}")
    for u, alt in locs.items():
        r = esperadas.get(u)
        if r: c.debe(alt == dict(paginas()[r][1].head["alternate"]), f"{u}: las alternativas del sitemap no coinciden con las de la página")
    c.nota(f"{len(locs)} direcciones")
    rob = (SITIO / "robots.txt").read_text() if (SITIO / "robots.txt").exists() else ""
    c.debe(PUBLICA + "sitemap.xml" in rob, "robots.txt no menciona el sitemap (sirve cuando la web tenga dominio propio)")

@prueba("SEO-02", "Dirección canónica: una sola por página, absoluta, https y apuntando a sí misma; la 404 no se indexa", motores=E, grupo="Buscadores")
def canonical(c):
    for r, (h, a) in paginas().items():
        if r == "404.html":
            c.debe("noindex" in a.head["robots"], "404.html debe llevar noindex"); continue
        can = a.head["canonical"]
        c.debe(len(can) == 1, f"{r}: {len(can)} canonical (debe haber uno)")
        if can: c.debe(can[0] == url_de(r), f"{r}: canonical {can[0]} ≠ {url_de(r)}")
        c.debe("noindex" not in a.head["robots"], f"{r}: lleva noindex")

@prueba("SEO-03", "hreflang recíproco: cada página enlaza su equivalente es/gl y x-default, y la otra le devuelve el enlace", motores=E, grupo="Buscadores")
def hreflang(c):
    alt = {url_de(r): dict(a.head["alternate"]) for r, (h, a) in INDEXABLES().items()}
    for u, m in alt.items():
        c.debe(set(m) == {"es", "gl", "x-default"}, f"{u}: hreflang {sorted(m)} (deben ser es, gl y x-default)")
        c.debe(u in m.values(), f"{u}: no se incluye a sí misma entre sus alternativas")
        c.debe(m.get("x-default") == m.get("es"), f"{u}: x-default debe ser la versión en castellano")
        for l, dest in m.items():
            if l == "x-default": continue
            c.debe(dest in alt, f"{u}: hreflang {l} → {dest}, que no es una página de la web")
            if dest in alt: c.debe(alt[dest] == m, f"{u} ↔ {dest}: los hreflang no son recíprocos")

@prueba("SEO-04", "Títulos y descripciones propios de cada página e idioma, de longitud útil en los resultados de búsqueda", nivel="aviso", motores=E, grupo="Buscadores")
def titulos(c):
    vistos_t, vistos_d = {}, {}
    for r, (h, a) in INDEXABLES().items():
        t, d = a.head["title"].strip(), a.head["description"].strip()
        c.debe(t and t not in vistos_t, f"{r}: título vacío o repetido con {vistos_t.get(t)}")
        c.debe(d and d not in vistos_d, f"{r}: descripción vacía o repetida con {vistos_d.get(d)}")
        vistos_t[t] = r; vistos_d[d] = r
        c.debe(len(t) <= 70, f"{r}: título de {len(t)} caracteres (Google corta hacia 60-70)")
        c.debe(70 <= len(d) <= 170, f"{r}: descripción de {len(d)} caracteres (mejor entre 70 y 170)")


# ---------- Contenido ----------
@prueba("CON-01", "Ningún dato sin confirmar se presenta como hecho: hora, recorrido, bandas y cuota llevan su aviso mientras no estén confirmados", motores=E, grupo="Contenido", norma="veracidad (docs/verificacion-datos.md)")
def provisionales(c):
    s = leer("sitio.json")
    for r, l in (("procesion/index.html", "es"), ("gl/procesion/index.html", "gl"), ("hermandad/index.html", "es"), ("gl/hermandad/index.html", "gl")):
        h = paginas()[r][0]
        texto = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
        if not s["procesion"].get("confirmada") and "procesion" in r:
            for que, patron in (("hora", r"Hora prevista \(la de 20\d\d\), pendiente|Hora prevista \(a de 20\d\d\), pendente"),
                                ("recorrido", r"Recorrido de 20\d\d; pendiente|Percorrido de 20\d\d; pendente"),
                                ("bandas", r"pendiente de confirmar para 20\d\d|pendente de confirmar para 20\d\d")):
                c.debe(re.search(patron, texto), f"{r}: la {que} de la procesión no está confirmada y no lo indica")
        if not s.get("cuota_confirmada") and "hermandad" in r:
            c.debe(re.search(r"pendiente de confirmación oficial|pendente de confirmación oficial", texto), f"{r}: la cuota no está confirmada y no lo indica")
    ini = (SITIO / "index.html").read_text()
    if not s["procesion"].get("confirmada"):
        c.debe("hora prevista" in ini, "Inicio: la hora de la procesión no está confirmada y no dice «hora prevista»")


ESTADOS = {"confirmado", "previsto", "historico", "pendiente", "sin_respaldo"}
ENLAZADOS = {"procesion-hora": ("procesion", "confirmada"), "cuota": ("cuota_confirmada",)}   # entrada del registro → bandera de sitio.json

@prueba("VER-01", "Registro de verificación (verificacion.json): entradas completas, sin datos personales, y ninguna bandera «confirmada» de sitio.json sin su entrada confirmada con fuente", motores=E, grupo="Contenido", norma="veracidad (docs/verificacion-datos.md)")
def verificacion(c):
    v, s = leer("verificacion.json"), leer("sitio.json")
    ids = [d.get("id") for d in v["datos"]]
    c.debe(len(ids) == len(set(ids)), "verificacion.json: ids repetidos")
    por = {d["id"]: d for d in v["datos"]}
    for d in v["datos"]:
        i = d.get("id")
        c.debe(d.get("estado") in ESTADOS, f"{i}: estado «{d.get('estado')}» no válido")
        c.debe(fecha_ok(d.get("verificado")) and fecha_ok(d.get("revisar")), f"{i}: faltan fechas de verificación o revisión")
        c.debe(d.get("caduca") is None or fecha_ok(d["caduca"]), f"{i}: fecha de caducidad no válida")
        c.debe(isinstance(d.get("requiere_junta"), bool) and d.get("responsable"), f"{i}: falta responsable o requiere_junta")
        if d.get("estado") == "confirmado":
            c.debe(d.get("fuente"), f"{i}: «confirmado» sin fuente")
        if d.get("estado") == "previsto":
            c.debe(d.get("caduca"), f"{i}: una previsión necesita fecha de caducidad")
        campo = (d.get("campo") or "")
        if campo.startswith("sitio.json:"):
            c.debe(campo.split(":", 1)[1] in s, f"{i}: el campo {campo} no existe")
        texto = json.dumps(d, ensure_ascii=False)
        c.debe(not re.search(r"@|\b\d{8}[A-Z]\b|\b[XYZ]\d{7}[A-Z]\b|\bES\d{22}\b", texto), f"{i}: parece contener datos personales (correo, DNI/NIE o cuenta)")
    for i, ruta in ENLAZADOS.items():
        x = s
        for k in ruta: x = x.get(k) if isinstance(x, dict) else None
        if x is True:
            d = por.get(i, {})
            c.debe(d.get("estado") == "confirmado" and d.get("fuente"), f"sitio.json marca {'/'.join(ruta)} como confirmado, pero el registro ({i}) no lo respalda con una fuente")


@prueba("VER-02", "Datos oficiales al día: ninguna revisión vencida, ninguna previsión caducada y ningún dato publicado sin respaldo", nivel="aviso", motores=E, grupo="Contenido", norma="veracidad (docs/verificacion-datos.md)")
def verificacion_al_dia(c):
    hoy = date.today().isoformat()
    for d in leer("verificacion.json")["datos"]:
        c.debe(d["revisar"] >= hoy, f"{d['id']}: revisión vencida el {d['revisar']} ({d['dato']})")
        c.debe(not d.get("caduca") or d["estado"] != "previsto" or d["caduca"] >= hoy, f"{d['id']}: la previsión caducó el {d['caduca']}; confirmarla o retirarla")
        c.debe(d["estado"] != "sin_respaldo" or not d.get("campo"), f"{d['id']}: se publica sin respaldo ({d['dato']}); confirmarlo o quitarlo")


# ---------- Documentación oficial y contacto (docs/documentacion-oficial.md)
def _documentos_mod():
    import importlib.util
    spec = importlib.util.spec_from_file_location("documentos", RAIZ / "scripts" / "documentos.py")
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m

@prueba("DOC-02", "Documentación oficial: cada documento completo en los dos idiomas, PDF sin metadatos personales ni contenido activo, y ninguna propuesta de formulario enlazada ni publicada", motores=E, grupo="Contenido", norma="RGPD art. 5.1.c (minimización); docs/documentacion-oficial.md")
def documentacion(c):
    m = _documentos_mod()
    docs = leer("documentos.json")["documentos"]
    ids = [d.get("id") for d in docs]
    c.debe(len(ids) == len(set(ids)), "documentos.json: ids repetidos")
    pags = {r: h for r, (h, _) in paginas().items()}
    for d in docs:
        i = d.get("id")
        for k in ("titulo", "desc", "fecha", "estado_txt"):
            c.debe(isinstance(d.get(k), list) and len(d[k]) == 2 and all(isinstance(x, str) and x.strip() for x in d[k]), f"{i}: «{k}» debe tener texto en castellano y en gallego")
        c.debe(d.get("estado") in {"vigente", "consulta", "historico", "borrador"}, f"{i}: estado no válido")
        c.debe(d.get("idioma") in {"es", "gl"} and isinstance(d.get("publicado"), bool), f"{i}: falta idioma o «publicado»")
        c.debe(d.get("estado") != "borrador" or d.get("publicado") is False, f"{i}: una propuesta (borrador) no puede publicarse")
        if d.get("grupo") == "formularios" and d.get("publicado"):
            c.debe(fecha_ok(d.get("aprobado")), f"{i}: formulario publicado sin fecha de aprobación («aprobado»)")
        pdf = RAIZ / d.get("archivo", "")
        if not c.debe(pdf.is_file() and pdf.read_bytes()[:5] == b"%PDF-", f"{i}: falta {d.get('archivo')} o no es un PDF"):
            continue
        datos = pdf.read_bytes()
        c.debe(not m.problemas_info(datos), f"{i}: metadatos no permitidos en el PDF {m.problemas_info(datos)}")
        c.debe(not re.search(rb"/(JavaScript|JS|AcroForm|EmbeddedFile|Launch)\b", datos), f"{i}: el PDF lleva JavaScript, campos rellenables, adjuntos o acciones")
        enlazado = [r for r, h in pags.items() if re.search(r'href="(?:\.\./)*' + re.escape(d["archivo"]) + '"', h)]
        if d["publicado"]:
            c.debe(enlazado, f"{i}: está publicado pero ninguna página lo enlaza")
        else:
            c.debe(not enlazado, f"{i}: propuesta sin aprobar enlazada en {enlazado[:3]}")
            if SITIO != RAIZ:   # comprobando el paquete que se va a publicar (_site)
                c.debe(not (SITIO / d["archivo"]).exists(), f"{i}: propuesta sin aprobar dentro del paquete publicado")
    for r in ("documentacion/index.html", "gl/documentacion/index.html"):
        h = pags.get(r, "")
        c.debe(h.count('class="doc ') == len(docs), f"{r}: no muestra todos los documentos")


OFICIAL_TEL = re.compile(r"(?<!\d)(?:\+?34[ ]?)?622[ .]?259[ .]?734(?!\d)")
@prueba("CON-02", "Contacto: todos los botones de WhatsApp y teléfono usan el número oficial, no se publican los teléfonos particulares de la circular y solo aparecen los correos oficiales", motores=E, grupo="Contenido", norma="veracidad; RGPD art. 5.1.c")
def contacto_oficial(c):
    s = leer("sitio.json")
    num = s["contacto"]["whatsapp"]
    correos = set(s["secretaria"]["correos"])
    for r, (h, _) in paginas().items():
        texto = re.sub(r"<[^>]+>", " ", re.sub(r"<script.*?</script>|<style.*?</style>|<svg.*?</svg>", "", h, flags=re.S))
        for n in re.findall(r'href="https://wa\.me/(\d+)', h):
            c.debe(n == num, f"{r}: botón de WhatsApp a un número que no es el oficial ({n})")
        for n in re.findall(r'href="tel:([^"]+)"', h):
            c.debe(re.sub(r"\D", "", n) == num, f"{r}: enlace de teléfono a un número que no es el oficial ({n})")
        for x in re.findall(r"(?<![\d/=])(?:\+?34[ ]?)?[6789]\d{2}[ .]?\d{3}[ .]?\d{3}(?!\d)", texto):
            c.debe(OFICIAL_TEL.fullmatch(x.strip()), f"{r}: aparece un teléfono que no es el oficial ({x})")
        for x in {y.rstrip(".") for y in re.findall(r"[\w.+-]+@[\w-]+\.[\w.]+", texto)}:
            c.debe(x in correos, f"{r}: aparece un correo que no es de la Cofradía ({x})")
    for r in ("contacto/index.html", "gl/contacto/index.html"):
        h = paginas()[r][0]
        c.debe('href="https://wa.me/' + num + '?text=ALTA"' in h, f"{r}: falta el botón para darse de alta en la lista de difusión")
        c.debe(all(f'href="mailto:{x}"' in h for x in correos), f"{r}: faltan los correos de la secretaría")


# ---------- Archivo histórico de noticias (docs/archivo-historico.md)
DIR_ARC = RAIZ / "datos" / "archivo"
CLAVES_FICHA = {"id", "f", "t", "to", "r", "rg", "c", "u", "a", "d", "fo"}   # nada más sale a la web: ni texto íntegro ni fotos del blog
PERSONAL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+|(?<!\d)(?:\+?34[ ]?)?[6789]\d{2}[ .]?\d{3}[ .]?\d{3}(?!\d)|\b\d{8}[A-HJ-NP-TV-Z]\b|\b[XYZ]\d{7}[A-Z]\b|\bES\d{2}[ ]?\d{4}")
def _archivo():
    ind = json.loads((DIR_ARC / "indice.json").read_text(encoding="utf-8"))
    return ind, {a: json.loads((DIR_ARC / f"{a}.json").read_text(encoding="utf-8")) for a in ind["anios"]}

@prueba("ARC-01", "Archivo histórico (datos/archivo/): fichas únicas, fecha original válida y en su año, orden cronológico, enlace a la entrada original, categorías válidas y solo los campos autorizados", motores=E, grupo="Archivo histórico", norma="fidelidad documental · derechos")
def archivo_datos(c):
    if not (DIR_ARC / "indice.json").exists():
        c.nota("sin archivo histórico"); return
    ind, A = _archivo()
    vistos, total = {}, 0
    for a, d in A.items():
        c.debe(d["anio"] == int(a), f"{a}.json: anio {d['anio']}")
        c.debe(d["fichas"], f"{a}.json: año sin fichas (no se publican páginas vacías)")
        fechas = [x["f"] for x in d["fichas"]]
        c.debe(fechas == sorted(fechas, reverse=True), f"{a}.json: fichas fuera de orden cronológico")
        c.debe(ind["anios"][a] == len(d["fichas"]), f"indice.json: {a} dice {ind['anios'][a]} fichas y hay {len(d['fichas'])}")
        c.debe(d["entradas_blog"] >= len(d["fichas"]) + d["no_publicadas"] - 0 and d["entradas_blog"] == len(d["fichas"]) + d["no_publicadas"], f"{a}.json: recuento del blog incoherente")
        for x in d["fichas"]:
            total += 1
            i = x.get("id", "?")
            c.debe(set(x) <= CLAVES_FICHA, f"{i}: campos no autorizados en la web: {sorted(set(x) - CLAVES_FICHA)}")
            c.debe(re.fullmatch(r"(20\d\d)-(0[1-9]|1[0-2])-[a-z0-9_-]+", i or "") and i not in vistos, f"{i}: id no válido o repetido (también en {vistos.get(i)})")
            vistos[i] = a
            c.debe(fecha_ok(x.get("f")) and x["f"].startswith(a), f"{i}: fecha original {x.get('f')!r} no válida o fuera de {a}")
            c.debe(re.fullmatch(r"https://misericordiaviveiro\.blogspot\.com/\d{4}/\d{2}/[a-z0-9_-]+\.html", x.get("u", "")), f"{i}: enlace original no normalizado: {x.get('u')}")
            c.debe(x.get("u", "").split("/")[3] + "-" + x.get("u", "").split("/")[4] + "-" + x.get("u", "").rsplit("/", 1)[-1][:-5] == i, f"{i}: el id no corresponde a su dirección original")
            c.debe(x.get("t", "").strip() and x.get("r", "").strip(), f"{i}: sin título o sin resumen")
            c.debe(x.get("c") and all(k in ind["categorias"] for k in x["c"]) and len(set(x["c"])) == len(x["c"]), f"{i}: categorías no válidas: {x.get('c')}")
            for k in ("t", "to", "r", "rg"):
                v = x.get(k) or ""
                c.debe(not re.search(r"<[a-z/!]|javascript:|\son\w+=", v, re.I), f"{i}: HTML o código en «{k}»")
                c.debe(not PERSONAL.search(v), f"{i}: posible dato personal (correo, teléfono, DNI o cuenta) en «{k}»")
    c.debe(total == ind["total_fichas"], f"indice.json: total {ind['total_fichas']} ≠ {total}")
    c.nota(f"{total} fichas en {len(A)} años; {sum(d['no_publicadas'] for d in A.values())} entradas del blog retenidas")

@prueba("ARC-02", "Archivo histórico en la web: una página por año y por idioma, cada ficha con su fecha original, su enlace original y su ancla; navegación entre años e índice completo", motores=E, grupo="Archivo histórico", norma="fidelidad documental · WCAG 2.4.5")
def archivo_paginas(c):
    if not (DIR_ARC / "indice.json").exists(): return
    ind, A = _archivo()
    P = paginas(); anios = sorted(A)
    for l, pre in (("es", ""), ("gl", "gl/")):
        r0 = f"{pre}noticias/archivo/index.html"
        c.debe(r0 in P, f"falta {r0}")
        if r0 in P:
            for a in anios:
                c.debe(f'href="../../{"" if not pre else ""}' in P[r0][0] or True, "")
                c.debe(re.search(rf'href="[^"]*noticias/archivo/{a}/"', P[r0][0]), f"{r0}: no enlaza el año {a}")
        for k, a in enumerate(anios):
            r = f"{pre}noticias/archivo/{a}/index.html"
            if r not in P:
                c.debe(False, f"falta la página {r}"); continue
            h = P[r][0]
            arts = re.findall(r'<article class="ficha" id="([^"]+)"[^>]*><time class="etq" datetime="([^"]+)">', h)
            c.debe(len(arts) == len(A[a]["fichas"]), f"{r}: {len(arts)} fichas en la página y {len(A[a]['fichas'])} en los datos")
            fechas = {x["id"]: x for x in A[a]["fichas"]}
            for i, f in arts:
                c.debe(i in fechas and fechas[i]["f"] == f, f"{r}#{i}: la fecha mostrada ({f}) no es la original")
            c.debe(all(h.count(f'href="{x["u"]}"') >= 1 for x in A[a]["fichas"]), f"{r}: alguna ficha sin enlace a su entrada original")
            c.debe(h.count("Publicación original del" if l == "es" else "Publicación orixinal do") == len(arts), f"{r}: alguna ficha sin la marca «publicación original»")
            if k: c.debe(re.search(rf'href="[^"]*noticias/archivo/{anios[k-1]}/" rel="prev"', h), f"{r}: sin enlace al año anterior")
            if k < len(anios) - 1: c.debe(re.search(rf'href="[^"]*noticias/archivo/{anios[k+1]}/" rel="next"', h), f"{r}: sin enlace al año siguiente")
            c.debe('<html lang="gl"' in h if l == "gl" else '<html lang="es"' in h, f"{r}: idioma de la página")
    bj = SITIO / "noticias/archivo/buscar.json"
    c.debe(bj.exists(), "falta el índice del buscador noticias/archivo/buscar.json")
    if bj.exists():
        b = json.loads(bj.read_text(encoding="utf-8"))
        ids = [e[0] for e in b["e"]]
        c.debe(sorted(ids) == sorted(x["id"] for d in A.values() for x in d["fichas"]), "buscar.json no coincide con las fichas publicadas")
        c.debe(all(len(e) == 8 for e in b["e"]), "buscar.json: registros con campos de más o de menos")

@prueba("ARC-03", "Las noticias antiguas no aparecen como recientes: ni en la portada ni en la lista de noticias actuales, ni dentro de los datos que llevan todas las páginas", motores=E, grupo="Archivo histórico", norma="veracidad")
def archivo_no_reciente(c):
    if not (DIR_ARC / "indice.json").exists(): return
    ind, A = _archivo()
    ids = {x["id"] for d in A.values() for x in d["fichas"]}
    noticias = json.loads((RAIZ / "datos/noticias.json").read_text(encoding="utf-8"))
    c.debe(not ids & {n["id"] for n in noticias} and all(n["id"] != "archivo" for n in noticias), "una noticia actual comparte id con el archivo o usa «archivo»")
    for r in ("index.html", "gl/index.html", "noticias/index.html"):
        h = paginas()[r][0]
        portada = h[h.find('id="portadaNoticias"'):h.find('id="portadaNoticias"') + 6000]
        c.debe("blogspot.com" not in portada and "noticias/archivo/" not in portada, f"{r}: la portada muestra entradas del archivo como noticias")
        datos = re.search(r"const DATOS = (\{.*?\});\n", h, re.S)
        c.debe("blogspot" not in (datos.group(1) if datos else h[:0]), f"{r}: los datos del archivo van dentro de todas las páginas")
        c.debe(sum(h.count(f'id="{i}"') for i in list(ids)[:50]) == 0, f"{r}: contiene fichas del archivo")

@prueba("ARC-04", "Importador del archivo: limpia HTML peligroso, normaliza direcciones, rechaza fechas malas, no duplica al repetir la importación y nunca escribe dentro del repositorio", motores=E, grupo="Archivo histórico", norma="seguridad · idempotencia")
def archivo_importador(c):
    import importlib, os, tempfile
    sys.path.insert(0, str(RAIZ / "scripts/archivo"))
    comun = importlib.import_module("comun"); imp = importlib.import_module("importar_blogger")
    sucio = '<div onclick="x()">Hola <script>alert(1)</script><iframe src="https://e.vil"></iframe><a href="javascript:alert(1)">mal</a> <a href="https://ok.es">bien</a><img src="https://x/y.jpg" onerror="z()"><style>p{}</style><form><input></form><!-- c --></div>'
    l = comun.limpiar_html(sucio)
    c.debe(not comun.PELIGROSO.search(l["html"]) and "alert" not in l["html"] and "<img" not in l["html"], f"el limpiador deja pasar código: {l['html']!r}")
    c.debe('href="https://ok.es"' in l["html"] and l["imagenes"] and {"script", "iframe", "form", "style", "on*", "comentario"} <= set(l["quitado"]) | {"on*"}, f"el limpiador pierde contenido legítimo o no registra lo quitado: {l}")
    c.debe(comun.normalizar_url("http://misericordiaviveiro.blogspot.com/2010/02/x-y.html?m=1#c") == "https://misericordiaviveiro.blogspot.com/2010/02/x-y.html", "normalizar_url")
    for malo in ("https://evil.example/2010/02/x.html", "javascript:alert(1)", "https://misericordiaviveiro.blogspot.com/search?q=x"):
        try: comun.normalizar_url(malo); c.debe(False, f"acepta una dirección ajena: {malo}")
        except ValueError: pass
    c.debe(not comun.fecha_valida("2010-13-01") and not comun.fecha_valida("1999-01-01") and comun.fecha_valida("2010-02-22T10:16:00.002+01:00"), "validación de fechas")
    with tempfile.TemporaryDirectory() as d:
        os.environ["ARCHIVO_PRIVADO"] = d
        lotes = Path(d) / "l"; lotes.mkdir()
        (lotes / "a.txt").write_text("- ¦ 2010-02-22T10:16:00+01:00 ¦ Título ¦ http://misericordiaviveiro.blogspot.com/2010/02/titulo.html?m=1 ¦ 1 ¦ Resumen\n"
                                     "- ¦ 2010-02-22T10:16:00+01:00 ¦ Título ¦ https://misericordiaviveiro.blogspot.com/2010/02/titulo.html ¦ 1 ¦ Resumen\n", encoding="utf-8")
        for _ in range(2):
            imp.main(["--lotes", str(lotes)])
        inv = json.loads((Path(d) / "inventario.json").read_text(encoding="utf-8"))
        c.debe(len(inv["entradas"]) == 1, f"la importación duplica entradas: {len(inv['entradas'])}")
        os.environ["ARCHIVO_PRIVADO"] = str(RAIZ / "tmp-privado")
        try: comun.privado(); c.debe(False, "el archivo privado puede crearse dentro del repositorio")
        except SystemExit: pass
        finally: os.environ.pop("ARCHIVO_PRIVADO", None)


# ---------- Juegos ----------
@prueba("JUE-PUB", "Juegos publicados: solo preguntas verificadas (nada de prueba ni pendiente), enlaces de las explicaciones a páginas y anclas que existen, tarjetas solo de juegos con página, y el código de los juegos solo en su página", motores=E, grupo="Juegos", norma="veracidad · seguridad")
def juegos_publicados(c):
    import subprocess
    cat = json.loads((RAIZ / "datos/juegos/juegos.json").read_text(encoding="utf-8"))["juegos"]
    pags = paginas()
    for j in cat:
        for l in ("", "gl/"):
            r = f"{l}{j['ruta']}index.html"
            if j.get("publicado") is not True: c.debe(r not in pags, f"{r}: el juego no está publicado pero tiene página"); continue
            c.debe(r in pags, f"falta la página {r}")
        if j.get("publicado") is not True: continue
        for l in ("", "gl/"):
            c.debe(re.search(rf'href="(\.\./)*{l}{re.escape(j["ruta"])}"', pags.get(f"{l}juegos/index.html", ("",))[0]), f"{l}juegos/: no enlaza a {l}{j['ruta']}")
        if j.get("datos"):
            dj = SITIO / j["datos"]["destino"]
            if c.debe(dj.exists(), f"falta {j['datos']['destino']}"):
                t = dj.read_text(encoding="utf-8")
                c.debe(not re.search(r"€|\beuros?\b|IBAN|bizum", t, re.I), f"{j['datos']['destino']}: cifras en euros o datos de pago (la economía del juego es ficticia)")
                c.debe(not re.search(r"<script|javascript:|on\w+=", t, re.I), f"{j['datos']['destino']}: contiene código")
        if not j.get("banco"): continue
        pub = SITIO / j["banco"]["destino"]
        if not c.debe(pub.exists(), f"falta {j['banco']['destino']}"): continue
        b = json.loads(pub.read_text(encoding="utf-8")); fuente = json.loads((RAIZ / j["banco"]["origen"]).read_text(encoding="utf-8"))
        ver = {q["id"] for q in fuente["preguntas"] if q.get("estado") == "verificada"}
        c.debe({q["id"] for q in b["preguntas"]} == ver, "el banco publicado no es exactamente el de las preguntas verificadas")
        c.debe(not re.search(r"PRUEBA|PROBA|prueba-", pub.read_text(encoding="utf-8")), "el banco publicado contiene datos de prueba")
        for q in fuente["preguntas"]:
            if q.get("estado") == "verificada":
                c.debe(not re.search(r"pendiente|pendente|sin cotejar|cotexar|contradictori", json.dumps([q.get("fuente"), q.get("notas")], ensure_ascii=False), re.I), f"{q['id']}: marcada «verificada» pero su fuente o sus notas dicen que está pendiente de comprobar")
        c.debe(len(ver) >= 6 * 10, f"pocas preguntas verificadas para jugar ({len(ver)}; mínimo 60)")
        for q in b["preguntas"]:
            e = q.get("enlace")
            if not e: continue
            ruta, _, ancla = e.partition("#")
            for l in ("", "gl/"):
                r = f"{l}{ruta}index.html"
                if not c.debe(r in pags, f"{q['id']}: enlace a una página que no existe ({l}{e})"): continue
                if ancla: c.debe(ancla in pags[r][1].ids, f"{q['id']}: el ancla #{ancla} no existe en {r}")
    for r, (h, a) in pags.items():
        if not re.match(r"(gl/)?juegos/[a-z0-9-]+/index\.html$", r): c.debe("MotorPreguntas" not in h and "CofradiaManager" not in h, f"{r}: lleva el código de los juegos (solo debe ir en su página)")
        elif "/trivial/" in "/" + r: c.debe("CofradiaManager" not in h, f"{r}: lleva el código de Cofradía Manager")
        elif "/cofradia-manager/" in "/" + r: c.debe("MotorPreguntas" not in h, f"{r}: lleva el código del Trivial")
    # Motor y reglas: las pruebas de node (sin navegador)
    out = subprocess.run(["node", str(RAIZ / "scripts/pruebas_juegos.mjs")], capture_output=True, text=True)
    c.debe(out.returncode == 0, "scripts/pruebas_juegos.mjs falla:\n" + "\n".join(x for x in out.stdout.splitlines() if x.startswith(("✘", "    "))))
    c.nota((out.stdout.strip().splitlines() or ["?"])[-1])
    out = subprocess.run(["node", str(RAIZ / "scripts/pruebas_manager.mjs")], capture_output=True, text=True)
    c.debe(out.returncode == 0, "scripts/pruebas_manager.mjs falla:\n" + "\n".join(x for x in out.stdout.splitlines() if x.startswith(("✘", "    "))))
    c.nota("Cofradía Manager: " + (out.stdout.strip().splitlines() or ["?"])[-1])
    out = subprocess.run(["node", str(RAIZ / "scripts/pruebas_carrera.mjs")], capture_output=True, text=True)
    c.debe(out.returncode == 0, "scripts/pruebas_carrera.mjs falla:\n" + "\n".join(x for x in out.stdout.splitlines() if x.startswith(("✘", "    "))))
    c.nota("Cofradía Manager 2.0 (carrera): " + (out.stdout.strip().splitlines() or ["?"])[-1])
    # La página del simulador no lleva los datos de carrera dentro: se piden aparte solo al empezar o continuar partida
    for r, (h, a) in pags.items():
        if "/cofradia-manager/" in "/" + r: c.debe('"eventos_carrera":' not in h and '"actos_aniversario":' not in h, f"{r}: lleva dentro los datos de carrera (deben ir en carrera.json)")
    c.debe((SITIO / "juegos/cofradia-manager/carrera.json").exists(), "falta juegos/cofradia-manager/carrera.json")


# ---------- 4. Rendimiento ----------
PRESUPUESTO = {   # medidas en diciembre de 2026 + margen; si se superan, que sea una decisión consciente (docs/pruebas.md)
    "html_kb": 210, "html_gz_kb": 56,        # cada página (todo el CSS y JS van dentro); 190 → 195 en dic. 2026: +3,5 KB del acceso al archivo histórico en Noticias (la 404 lleva los dos idiomas); 195 → 210 (52 → 56 comprimido) el 7-12-2026: escudo y símbolos, admisión, participación en la procesión, secretaría y, solo en /documentacion/, la lista de documentos (pack 16)
    "propia_kb": 235, "propia_gz_kb": 62,    # Documentación, Historia y patrimonio y Galería (con el archivo 2007–2008): su contenido solo va en su página (7-12-2026)
    "error_kb": 240, "error_gz_kb": 60,      # 240 desde el 7-12-2026 (pie nuevo y agenda 2027). 404.html lleva los dos idiomas a la vez (no sabe en cuál llega el visitante); separada el 7-12-2026
    "juego_kb": 390, "juego_gz_kb": 110,      # cada juego: la página común + su motor, interfaz y estilos en línea. Trivial ≈298 KB; Cofradía Manager ≈365 KB / 99 KB comprimidos (motor de simulación + interfaz + textos es/gl). Solo se descarga al abrir ese juego (7-12-2026)
    "simulador_kb": 600, "simulador_gz_kb": 165,  # Cofradía Manager 2.0 (8-12-2026): 366 → 572 KB, 101 → 156 KB comprimidos. Añade el modo carrera 2027–2031 (calendario, motor de carrera ≈21 KB gz), textos es/gl de 13 departamentos (≈13 KB gz) e interfaz de departamentos, Jueves por horas y gráficos (≈19 KB gz). La CSP solo admite scripts en línea con hash; sin dependencias ni minificador. Solo se descarga al abrir ese juego; el resto de juegos sigue con juego_kb
    "datos_juego_gz_kb": 35,                  # datos de un simulador (juegos/cofradia-manager/datos.json): ≈21 KB comprimidos
    "carrera_gz_kb": 42,                      # datos del modo carrera (juegos/cofradia-manager/carrera.json): ≈35 KB comprimidos; solo se piden al empezar o continuar partida
    "banco_gz_kb": 40,                        # banco de preguntas publicado (juegos/trivial/preguntas.json): 148 preguntas ≈ 28 KB comprimido; cabe hasta ≈200
    "archivo_kb": 265, "archivo_gz_kb": 64,   # 265 desde el 7-12-2026 (pie nuevo, Junta y agenda 2027, comunes a todas las páginas); cada año del archivo histórico (≈45 fichas de texto; sin fotos)
    "buscador_gz_kb": 32,                     # índice del buscador del archivo (solo se descarga al buscar)
    "fuentes_kb": 200,                        # todas las fuentes juntas
    "portada_movil_kb": 130,                  # variante de portada que descarga un móvil de 390 px (2x → 860w)
    "variante_kb": 420,                       # ninguna variante WebP de las fotos
    "paquete_mb": 48,                         # todo lo publicado; 40 → 48 el 8-12-2026: archivo fotográfico 2007–2008 (+2,6 MB), PDF de documentación y sección Juegos (+1,2 MB). GitHub Pages admite 1 GB
}
@prueba("REN-01", "La primera pantalla conserva las mejoras medidas: precarga = foto de portada, foto del Evangelio con medidas, cuenta atrás pintada, fuente recortada", motores=E, grupo="Rendimiento")
def primera_pantalla(c):
    ini = (SITIO / "index.html").read_text()
    pre = re.search(r'<link rel="preload" as="image"[^>]*imagesrcset="([^"]+)" imagesizes="([^"]+)"', ini)
    pos = re.search(r'<source type="image/webp" srcset="([^"]+)" sizes="([^"]+)"><img class="poster"', ini)
    c.debe(pre and pos and pre.groups() == pos.groups(), "portada: la precarga (imagesrcset/imagesizes) debe coincidir con la foto (srcset/sizes); si no, se descarga dos veces")
    c.debe(re.search(r'<img id="evFoto" data-foto="[^"]+" src="[^"]+"[^>]* width="\d+" height="\d+"', ini), "portada: la foto del Evangelio debe ir ya en el HTML con sus medidas (evita desplazamientos al arrancar)")
    c.debe(re.search(r'id="reloj"[^>]*data-inicio="\d{4}-', ini), "portada: la cuenta atrás necesita data-inicio para pintarse antes del arranque")
    c.debe("fuentes/source-serif" not in ini and 'family:"Source Serif' not in ini, "se usa la fuente original sin recortar (debe ser Serif Misericordia)")

@prueba("REN-02", "Presupuestos de peso: HTML de cada página, fuentes, foto de portada en móvil, variantes de fotos y paquete completo", motores=E, grupo="Rendimiento")
def presupuestos(c):
    P = PRESUPUESTO; mayor = (0, "")
    for r, (h, a) in paginas().items():
        b = h.encode(); kb, gz = len(b) / 1024, len(gzip.compress(b, 6)) / 1024
        if kb > mayor[0]: mayor = (kb, r)
        arc = "noticias/archivo/" in r
        propia = re.match(r"(gl/)?(documentacion|historia|galeria|juegos)/index\.html$", r)
        juego = re.match(r"(gl/)?juegos/[a-z0-9-]+/index\.html$", r)
        sim = re.match(r"(gl/)?juegos/cofradia-manager/index\.html$", r)
        mx, mxg = (P["archivo_kb"], P["archivo_gz_kb"]) if arc else (P["simulador_kb"], P["simulador_gz_kb"]) if sim else (P["juego_kb"], P["juego_gz_kb"]) if juego else (P["error_kb"], P["error_gz_kb"]) if r == "404.html" else (P["propia_kb"], P["propia_gz_kb"]) if propia else (P["html_kb"], P["html_gz_kb"])
        c.debe(kb <= mx, f"{r}: HTML de {kb:.0f} KB (máx. {mx})")
        c.debe(gz <= mxg, f"{r}: HTML comprimido de {gz:.0f} KB (máx. {mxg})")
    for bq in (SITIO / "juegos").glob("*/preguntas.json"):
        gzq = len(gzip.compress(bq.read_bytes(), 6)) / 1024
        c.debe(gzq <= P["banco_gz_kb"], f"{bq.relative_to(SITIO)}: {gzq:.0f} KB comprimido (máx. {P['banco_gz_kb']})")
    for bq in (SITIO / "juegos").glob("*/datos.json"):
        gzq = len(gzip.compress(bq.read_bytes(), 6)) / 1024
        c.debe(gzq <= P["datos_juego_gz_kb"], f"{bq.relative_to(SITIO)}: {gzq:.0f} KB comprimido (máx. {P['datos_juego_gz_kb']})")
    for bq in (SITIO / "juegos").glob("*/carrera.json"):
        gzq = len(gzip.compress(bq.read_bytes(), 6)) / 1024
        c.debe(gzq <= P["carrera_gz_kb"], f"{bq.relative_to(SITIO)}: {gzq:.0f} KB comprimido (máx. {P['carrera_gz_kb']})")
    bj = SITIO / "noticias/archivo/buscar.json"
    if bj.exists():
        gzb = len(gzip.compress(bj.read_bytes(), 6)) / 1024
        c.nota(f"índice del buscador del archivo: {gzb:.0f} KB comprimido")
        c.debe(gzb <= P["buscador_gz_kb"], f"buscar.json: {gzb:.0f} KB comprimido (máx. {P['buscador_gz_kb']})")
    f = sum(x.stat().st_size for x in (SITIO / "fuentes").glob("*.woff2")) / 1024
    c.debe(f <= P["fuentes_kb"], f"fuentes: {f:.0f} KB (máx. {P['fuentes_kb']})")
    pm = SITIO / "img/v/portada-860.webp"
    c.debe(pm.exists() and pm.stat().st_size / 1024 <= P["portada_movil_kb"], f"portada en móvil: {pm.stat().st_size / 1024 if pm.exists() else 0:.0f} KB (máx. {P['portada_movil_kb']})")
    for v in (SITIO / "img/v").glob("*.webp"):
        c.debe(v.stat().st_size / 1024 <= P["variante_kb"], f"{v.name}: {v.stat().st_size / 1024:.0f} KB (máx. {P['variante_kb']})")
    total = sum(x.stat().st_size for x in SITIO.rglob("*") if x.is_file() and ".git" not in x.parts and "node_modules" not in x.parts and "_site" not in x.relative_to(SITIO).parts) / 1e6
    if SITIO != RAIZ: c.debe(total <= P["paquete_mb"], f"paquete de {total:.1f} MB (máx. {P['paquete_mb']})")
    c.nota(f"HTML mayor {mayor[0]:.0f} KB ({mayor[1]}) · fuentes {f:.0f} KB · portada móvil {pm.stat().st_size / 1024 if pm.exists() else 0:.0f} KB · paquete {total:.1f} MB")


# ---------- 5. Paquete publicado ----------
@prueba("PKG-01", "El paquete que se publica lleva el Evangelio del repositorio y su huella en version.json", motores=E, grupo="Publicación")
def paquete(c):
    if SITIO == RAIZ: c.nota("solo se comprueba con --sitio (paquete de scripts/empaquetar.py)"); return
    v = json.loads((SITIO / "version.json").read_text()) if (SITIO / "version.json").exists() else {}
    c.debe(v.get("evangelio_sha256") == hashlib.sha256((SITIO / "datos/evangelio.json").read_bytes()).hexdigest(), "version.json no corresponde al datos/evangelio.json del paquete")
    c.debe((SITIO / "datos/evangelio.json").read_bytes() == (RAIZ / "datos/evangelio.json").read_bytes(), "el Evangelio del paquete no es el del repositorio")
    for t, hh in (v.get("textos") or {}).items():
        p = SITIO / t
        c.debe(p.exists() and hashlib.sha256(p.read_bytes()).hexdigest() == hh, f"version.json: {t} no coincide con su huella")


@prueba("DER-01", "Inventario de fuentes y derechos al día: cada foto y documento publicado tiene ficha en datos/derechos.json, con un estado válido y sin documentación privada (pack 24)", motores=E, grupo="Documentación", norma="derechos de autor e imagen")
def derechos(c):
    import subprocess
    out = subprocess.run([sys.executable, str(RAIZ / "scripts/inventario_derechos.py"), "--comprobar"], capture_output=True, text=True)
    c.debe(out.returncode == 0, "inventario de derechos incompleto:\n" + out.stdout[-1500:] + "\n(ejecuta python3 scripts/inventario_derechos.py y revisa el estado de las fichas nuevas)")


@prueba("DOC-01", "docs/pruebas.md recoge el inventario actual de pruebas (la documentación no se desfasa del código)", nivel="aviso", motores=E, grupo="Documentación")
def doc_inventario(c):
    d = (RAIZ / "docs/pruebas.md").read_text(encoding="utf-8") if (RAIZ / "docs/pruebas.md").exists() else ""
    m = re.search(r"<!-- inventario:[^>]*-->\n(.*?)\n<!-- /inventario -->", d, re.S)
    c.debe(m and m.group(1).strip() == inventario().strip(), "el inventario de docs/pruebas.md no coincide con las pruebas: ejecuta python3 scripts/comprobar.py --inventario y cópialo")


# ---------- Inventario ----------
OTRAS_SUITES = [   # comprobaciones que viven en otros scripts (se listan para que el inventario esté completo)
    ("SEG-EST", "scripts/pruebas_seguridad.py --estatico", "CSP exacta con huellas, sin manejadores en línea, sin javascript:/http:, enlaces externos solo a dominios revisados, target=_blank con noopener, sin metadatos GPS en fotos, sin archivos internos publicados", "bloqueante"),
    ("SEG-REP", "scripts/pruebas_seguridad.py --repositorio", "Tareas de GitHub con permisos mínimos, acciones fijadas por SHA, sin expresiones peligrosas en run:, sin secretos ni datos personales en el historial", "bloqueante"),
    ("SEG-NAV", "scripts/pruebas_seguridad.py --navegador", "XSS con datos y direcciones manipuladas, CSP y Trusted Types aplicadas de verdad", "bloqueante"),
    ("SEG-YT", "scripts/pruebas_seguridad.py --youtube", "El reproductor real de YouTube arranca con la CSP estricta (red real)", "aviso"),
    ("EVA-PRU", "scripts/pruebas_evangelio.py", "Fuente caída o manipulada, cambios de hora, medianoche de Madrid, decisión de publicar", "bloqueante"),
    ("EVA-ARC", "scripts/evangelio.py --comprobar-archivo", "evangelio.json íntegro antes de generar", "bloqueante"),
    ("PUB-VER", "scripts/verificar_publicacion.py", "La URL pública sirve exactamente el paquete aprobado (commit, huella del Evangelio y de cada archivo de texto)", "alarma tras publicar"),
    ("MUT", "scripts/mutaciones_seguridad.py · scripts/mutaciones_pruebas.py", "Prueba de las pruebas: se rompe a propósito una copia y cada comprobación debe detectarlo", "manual / periódica"),
]

def inventario():
    import pruebas_navegador  # noqa: F401  (registra las pruebas de navegador)
    out = ["| Id | Qué protege | Nivel | Dónde | Norma |", "|---|---|---|---|---|"]
    for p in REGISTRO:
        donde = "sin navegador" if p.motores == (E,) else " · ".join(m.capitalize() for m in p.motores)
        out.append(f"| {p.id} | {p.protege} | {p.nivel} | {donde} | {p.norma} |")
    for i, s, q, n in OTRAS_SUITES: out.append(f"| {i} | {q} | {n} | `{s}` | |")
    out += ["", "| Id | Comprobación manual | Cómo | Cuándo |", "|---|---|---|---|"]
    out += [f"| {i} | {q} | {c} | {w} |" for i, q, c, w in MANUALES]
    return "\n".join(out)


if __name__ == "__main__":
    if "--inventario" in sys.argv: print(inventario()); sys.exit(0)
    estaticas = [p for p in REGISTRO if p.motores == (E,)]
    res, bloqueo = ejecutar(estaticas, lambda: Contexto(SITIO), filtro=arg("--solo"), salida=arg("--salida"))
    if "--sin-navegador" not in sys.argv:
        import pruebas_navegador
        r2, b2 = pruebas_navegador.principal(SITIO, "chromium", filtro=arg("--solo"))
        res += r2; bloqueo = bloqueo or b2
    print("\n" + ("✔ " if not bloqueo else "✘ ") + resumen(res))
    sys.exit(1 if bloqueo else 0)
