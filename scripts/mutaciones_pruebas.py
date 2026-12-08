#!/usr/bin/env python3
"""Prueba de las pruebas: rompe a propósito una copia temporal de la web, una cosa cada vez, y comprueba que la
comprobación que debe vigilarla la detecta (la publicación quedaría bloqueada). Si alguna NO se detecta, esa
comprobación no protege lo que dice y hay que arreglarla.

    python3 scripts/mutaciones_pruebas.py              # todas (unos 6-10 minutos; necesita Playwright y axe-core)
    python3 scripts/mutaciones_pruebas.py --rapidas    # solo las que no usan navegador (segundos)
    python3 scripts/mutaciones_pruebas.py --solo VID   # las de una prueba

Complementa a scripts/mutaciones_seguridad.py (CSP, XSS, tareas de GitHub, secretos).
"""
import os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PY = sys.executable
AXE = RAIZ / "scripts/accesibilidad/node_modules/axe-core/axe.min.js"


def en(ruta, viejo, nuevo, n=1):
    """Cambia un texto en un archivo de la copia (fuente o paquete _site). Si el texto no está, la mutación es inválida."""
    def f(d: Path):
        p = d / ruta; t = p.read_text(encoding="utf-8")
        if viejo not in t: raise SystemExit(f"mutación imposible: no encuentro {viejo[:60]!r} en {ruta}")
        p.write_text(t.replace(viejo, nuevo, n), encoding="utf-8")
    return f

def quitar_url_sitemap(d: Path):
    p = d / "_site/sitemap.xml"; t = p.read_text()
    p.write_text(re.sub(r"<url><loc>[^<]*/galeria/</loc>.*?</url>\n?", "", t, count=1))

def engordar_html(d: Path):
    p = d / "_site/procesion/index.html"; p.write_text(p.read_text().replace("</body>", "<!--" + "relleno " * 4000 + "--></body>"))

def autor_en_pdf(d: Path):
    """Un PDF público que conserva el nombre de quien lo editó (como el Word original de los Estatutos)."""
    p = d / "documentos/estatutos-2023.pdf"; b = p.read_bytes()
    if b"/Producer (" not in b: raise SystemExit("mutación imposible: el PDF no tiene /Producer")
    p.write_bytes(b.replace(b"/Producer (", b"/Author (Nombre Apellido) /Producer (", 1))

def varios(*fs):
    def f(d):
        for x in fs: x(d)
    return f

P = "plantilla.html"
E, N = "estatica", "navegador"
MUTACIONES = [
    # (qué se rompe, en la fuente (se regenera), en el paquete ya generado, tipo, prueba que debe fallar)
    ("id repetido en una página", en(P, '<main id="contenido" tabindex="-1">', '<main id="contenido" tabindex="-1"><span id="saltar"></span>'), None, E, "ENL-03"),
    ("aria-controls a un id que no existe", None, en("_site/index.html", 'aria-controls="cajon"', 'aria-controls="cajon-viejo"'), E, "ENL-03"),
    ("enlace a un ancla de la misma página que no existe", en(P, '<main id="contenido" tabindex="-1">', '<main id="contenido" tabindex="-1"><a href="#seccion-borrada">x</a>'), None, E, "ENL-02"),
    ("descripción de foto inútil para un lector de pantalla", en("datos/galeria.json", '"alt": [', '"alt": ["Foto 3", "Foto 3"], "alt_original": [', 1), None, E, "DAT-04"),
    ("página que falta en el sitemap", None, quitar_url_sitemap, E, "SEO-01"),
    ("canonical que apunta a otra página", None, en("_site/galeria/index.html", '<link rel="canonical" href="https://edgaarfdez.github.io/misericordia-viveiro/galeria/">', '<link rel="canonical" href="https://edgaarfdez.github.io/misericordia-viveiro/">'), E, "SEO-02"),
    ("hreflang sin reciprocidad", None, en("_site/gl/procesion/index.html", 'hreflang="es" href="https://edgaarfdez.github.io/misericordia-viveiro/procesion/"', 'hreflang="es" href="https://edgaarfdez.github.io/misericordia-viveiro/la-cofradia/"'), E, "SEO-03"),
    ("texto en castellano dentro de una página gallega", None, en("_site/gl/contacto/index.html", '<main id="contenido" tabindex="-1">', '<main id="contenido" tabindex="-1"><p class="es">Horario</p>'), E, "IDI-01"),
    ("página que supera el presupuesto de peso", None, engordar_html, E, "REN-02"),
    ("precarga de la portada distinta de la foto (doble descarga)", None, en("_site/index.html", 'imagesizes="', 'imagesizes="50vw, ', 1), E, "REN-01"),

    ("ficha del archivo duplicada (misma entrada dos veces)", en("datos/archivo/2010.json", '"fichas": [\n  {\n   "id": "2010-12-feliz-navidad",', '"fichas": [\n  {"id": "2010-12-feliz-navidad", "f": "2010-12-24", "t": "Feliz Navidad", "r": "Felicitación navideña.", "c": ["hermandad"], "u": "https://misericordiaviveiro.blogspot.com/2010/12/feliz-navidad.html"},\n  {\n   "id": "2010-12-feliz-navidad",'), None, E, "ARC-01"),
    ("fecha de importación en lugar de la fecha original", en("datos/archivo/2010.json", '"f": "2010-12-24"', '"f": "2026-12-07"'), None, E, "ARC-01"),
    ("enlace con protocolo peligroso en una ficha", en("datos/archivo/2010.json", '"u": "https://misericordiaviveiro.blogspot.com/2010/12/feliz-navidad.html"', '"u": "javascript:alert(1)"'), None, E, "ARC-01"),
    ("texto íntegro del blog sin autorización en la web", en("datos/archivo/2010.json", '"id": "2010-12-feliz-navidad",', '"id": "2010-12-feliz-navidad", "texto": "<p>Texto completo copiado del blog</p>",'), None, E, "ARC-01"),
    ("teléfono de una persona en un resumen", en("datos/archivo/2010.json", '"r": "Felicitación navideña."', '"r": "Felicitación navideña. Llamar al 622 259 734."'), None, E, "ARC-01"),
    ("propuesta de formulario publicada sin aprobación", en("datos/documentos.json", '"publicado": false,\n   "aprobado": null', '"publicado": true,\n   "aprobado": null'), None, E, "DOC-02"),
    ("PDF público con el autor en los metadatos", autor_en_pdf, None, E, "DOC-02"),
    ("liturgia del Evangelio con interlineado apretado (causa de LEC-01, pack 24)", en("plantilla.html", '21px/1.45 "Cormorant Garamond"', '21px/1.3 "Cormorant Garamond"'), None, N, "LEC-03"),
    ("un teléfono que no es el oficial aparece publicado", en(P, '<main id="contenido" tabindex="-1">', '<main id="contenido" tabindex="-1"><p>Tel. 600 000 000</p>'), None, E, "CON-02"),
    ("botón de WhatsApp a un número que no es el oficial", None, en("_site/contacto/index.html", 'href="https://wa.me/34622259734?text=ALTA"', 'href="https://wa.me/34600000000?text=ALTA"'), E, "CON-02"),
    ("noticia del archivo colada en la portada como reciente", en("datos/noticias.json", '"id": "nueva-web"', '"id": "2010-12-feliz-navidad"'), None, E, "ARC-03"),
    ("ficha que no se publica en su página del año", None, en("_site/noticias/archivo/2010/index.html", '<article class="ficha" id="2010-12-feliz-navidad"', '<article class="borrada" id="x2010-12-feliz-navidad"'), E, "ARC-02"),
    ("el buscador del archivo distingue tildes («jose» no encuentra «José»)", en(P, '.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "")', ''), None, N, "ARC-05"),
    ("los filtros del año del archivo dejan de filtrar", en(P, 'f.hidden = !ok; n += ok;', 'n += ok;'), None, N, "ARC-06"),
    ("procesión marcada «confirmada» sin acuerdo en el registro", en("datos/sitio.json", '"confirmada": false', '"confirmada": true'), None, E, "VER-01"),
    ("cuota marcada confirmada sin fuente", en("datos/verificacion.json", '"fuente": "Circular de 10-01-2026 (subida', '"fuente": null, "fuente_quitada": "Circular de 10-01-2026 (subida'), None, E, "VER-01"),
    ("un DNI en el registro de verificación", en("datos/verificacion.json", '"responsable": "Tesorería"', '"responsable": "Tesorería 12345678Z"'), None, E, "VER-01"),
    ("recorrido de 2027 presentado como confirmado", en(P, '<p class="pendiente" data-provisional><span class="es">Recorrido de 2026; pendiente de confirmación oficial para 2027.</span><span class="gl">Percorrido de 2026; pendente de confirmación oficial para 2027.</span></p>', ""), None, E, "CON-01"),
    ("la web vuelve a guardar el idioma en el navegador (el aviso legal dice que no)", en(P, 'const ponerIdioma = l => {', 'const ponerIdioma = l => { try { localStorage.setItem("idioma", l); } catch (e) {}'), None, N, "PRI-01"),
    ("sin indicador de foco", en(P, ":focus-visible{outline:2px solid #ff8a80;outline-offset:3px}\n", ":focus-visible{outline:none}\n"), None, N, "TEC-01"),
    ("«Saltar al contenido» que no mueve el foco (h1 sin tabindex)", en(P, 'if (h && !h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1"); ', ""), None, N, "TEC-03"),
    ("el foco se escapa del menú móvil abierto", en(P, 'if (e.key === "Tab" && cajon.classList.contains("abierto"))', 'if (false && e.key === "Tab")'), None, N, "MEN-01"),
    ("el visor no devuelve el foco a la miniatura", en(P, "if (origen && document.contains(origen)) origen.focus();", ""), None, N, "VIS-01"),
    ("tras cambiar de sección el foco no va al h1", en(P, 'meta.focus({ preventScroll: true });', ""), None, N, "NAV-02"),
    ("el plano no muestra la ficha del tramo elegido", en(P, "marcar(actual === b.dataset.tramo ? null : b.dataset.tramo)", "marcar(null)"), None, N, "PLA-01"),
    ("el vídeo ignora el movimiento reducido al volver a la pestaña", en(P, "activo && quiere ? pl.playVideo() : pl.pauseVideo(); parado = !(activo && quiere);", "activo ? pl.playVideo() : pl.pauseVideo(); parado = !activo;"), None, N, "VID-05"),
    ("el vídeo no se pausa al cambiar de pestaña", en(P, 'document.addEventListener("visibilitychange", ajustar);', ""), None, N, "VID-04"),
    ("el marco de YouTube recibe el foco", en(P, "f.tabIndex = -1; ", ""), None, N, "VID-07"),
    ("Evangelio según la fecha del ordenador y no la de Madrid", en(P, 'new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year', 'new Intl.DateTimeFormat("en-CA", { year'), None, N, "FEC-01"),
    (".ics sin VTIMEZONE", en(P, '"BEGIN:VTIMEZONE","TZID:Europe/Madrid","BEGIN:DAYLIGHT","TZOFFSETFROM:+0100","TZOFFSETTO:+0200","TZNAME:CEST","DTSTART:19700329T020000","RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU","END:DAYLIGHT",\n    "BEGIN:STANDARD","TZOFFSETFROM:+0200","TZOFFSETTO:+0100","TZNAME:CET","DTSTART:19701025T030000","RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU","END:STANDARD","END:VTIMEZONE",', ''), None, N, "ICS-01"),
    ("imagen sin texto alternativo", en(P, '<img class="poster" id="cinePoster" src="img/portada.jpg" alt=""', '<img class="poster" id="cinePoster" src="img/portada.jpg"'), None, N, "A11Y-01"),
    ("texto del pie oscuro sobre fondo oscuro", en(P, "color:#f3ece6;text-decoration:none;font:700 clamp(19px", "color:#3a302e;text-decoration:none;font:700 clamp(19px"), None, N, "A11Y-01"),
    ("rótulo de los enlaces de interés sin contraste sobre la cartela negra", en(P, "text-transform:uppercase;color:#f3e2d0}", "text-transform:uppercase;color:#3a2a28}"), None, N, "A11Y-01"),
    ("en el móvil, el primer toque pausa sin enseñar el control", en(P, 'if (tipo !== "mouse" && !cine.classList.contains("ver") && !parado) { revelar(4500); return; }', ""), None, N, "VID-09"),
    ("control de pausa que no aparece con el ratón", en(P, 'cine.addEventListener("pointermove", e => { if (e.pointerType === "mouse") revelar(2500); });', ""), None, N, "VID-08"),
    ("texto del Evangelio a 14 px", en(P, ".evg .evtexto{display:flow-root;font-size:18px", ".evg .evtexto{display:flow-root;font-size:14px"), None, N, "LEC-01"),
    ("algo más ancho que una pantalla de 320 px", en(P, ".evg .evtexto{display:flow-root;", ".evg .evtexto{display:flow-root;min-width:360px;"), None, N, "PAN-01"),
    ("sin JavaScript, el menú no se ve en el móvil", en(P, "html:not(.js) .cajon{position:static;display:block;visibility:visible", "html:not(.js) .cajon{position:static;display:block;visibility:hidden"), None, N, "SJS-01"),
    ("JavaScript bloqueado deja un botón «Menú» que no abre", en(P, 'addEventListener("DOMContentLoaded",function(){if(!window.__web)document.documentElement.classList.remove("js")});', ""), None, N, "FAL-01"),
    ("conexión a un dominio externo (y CSP que la permite)", varios(en("scripts/paginas.mjs", "\"img-src 'self'\"", "\"img-src 'self' https://estadisticas.example\""), en(P, '<main id="contenido" tabindex="-1">', '<main id="contenido" tabindex="-1"><img src="https://estadisticas.example/p.gif" alt="" width="1" height="1">')), None, N, "RED-01"),
    # Juegos
    ("pregunta de prueba colada en el banco publicado", None, en("_site/juegos/trivial/preguntas.json", '"preguntas":[{', '"preguntas":[{"id":"prueba-x","categoria":"historia","dificultad":1,"estado":"verificada","revisada":"2026-12-07","enunciado":{"es":"[PRUEBA] x","gl":"[PROBA] x"},"respuestas":[{"es":"a","gl":"a"},{"es":"b","gl":"b"},{"es":"c","gl":"c"},{"es":"d","gl":"d"}],"correcta":0,"explicacion":{"es":"x","gl":"x"},"fuente":{"es":"x","gl":"x"}},{'), E, "JUE-PUB"),
    ("pregunta pendiente de revisar publicada como verificada", en("datos/juegos/preguntas.json", '"estado": "revisar"', '"estado": "verificada"'), None, E, "JUE-PUB"),
    ("explicación que enlaza a un ancla que no existe", en("datos/juegos/preguntas.json", '"enlace": "historia/#cronologia"', '"enlace": "historia/#cronologia-borrada"'), None, E, "JUE-PUB"),
    ("el código de los juegos se carga en todas las páginas", en(P, '<main id="contenido" tabindex="-1">', '<main id="contenido" tabindex="-1"><script>window.MotorPreguntas = 1</script>'), None, E, "JUE-PUB"),
    ("el motor repite preguntas en una partida", en("secciones/juegos/motor-preguntas.js", "usadas.add(p.id); ultima = p.id;", "ultima = p.id;"), None, E, "JUE-PUB"),
    ("la respuesta correcta siempre en la misma posición", en("secciones/juegos/motor-preguntas.js", "const destino = bolsa.pop();", "const destino = 0; bolsa.pop();"), None, E, "JUE-PUB"),
    ("el motor acepta HTML en las preguntas", en("secciones/juegos/motor-preguntas.js", "const PELIGROSO = /[<>]|&[#a-z0-9]+;|javascript:|data:|\\u0000/i;", "const PELIGROSO = /\\u0000/;"), None, E, "JUE-PUB"),
    ("un fallo no pasa el turno", en("secciones/juegos/trivial-logica.js", "if (!acierto) { turno =", "if (false) { turno ="), None, E, "JUE-PUB"),
    ("una vela se enciende en una casilla que no es su capilla", en("secciones/juegos/trivial-logica.js", 'casilla.tipo === "vela" && !j.velas', '!j.velas'), None, E, "JUE-PUB"),
    ("tras responder, el foco no va al resultado", en("secciones/juegos/trivial-ui.js", "t.focus({ preventScroll: true });", ""), None, N, "JUE-NAV"),
    ("el alias de un jugador se pinta como HTML", en("secciones/juegos/trivial-ui.js", 'h("span", { class: "tv-jn" }, h("b", { text: p.alias })', 'h("span", { class: "tv-jn" }, h("b", { text: p.alias.replace(/<[^>]+>/g, "") })'), None, N, "JUE-NAV"),
    ("el cronómetro sigue con la pestaña oculta", en("secciones/juegos/trivial-ui.js", "if (!document.hidden) restante -=", "restante -="), None, N, "JUE-OPC"),
    ("los récords se guardan sin activar la opción", en("secciones/juegos/trivial-ui.js", "activos() { try { return localStorage.getItem(CLAVE) != null;", "activos() { try { localStorage.setItem(CLAVE, \"{}\"); return true;"), None, N, "JUE-NAV"),
    # Cofradía Manager
    ("salir con riesgo grave puede dar una buena temporada", en("secciones/juegos/manager-motor.js", "if (j.imprudente) global = Math.min(global, 45);", ""), None, E, "JUE-PUB"),
    ("suspender por riesgo alto cuenta como derrota", en("secciones/juegos/manager-motor.js", "if (riesgo >= 0.45) { j.seguridad += 20; j.conservacion += 20; j.responsable = true; r(2); }", "if (riesgo >= 0.45) { j.seguridad -= 20; j.conservacion -= 20; r(0); }"), None, E, "JUE-PUB"),
    ("la importación admite datos que no son de una partida", en("secciones/juegos/manager-motor.js", 'if (!["juego", "guardada", "partida"].includes(k)) throw', 'if (false) throw'), None, E, "JUE-PUB"),
    ("cifras en euros en los datos del simulador", None, en("_site/juegos/cofradia-manager/datos.json", '"version":1', '"version":1,"presupuesto":"1.200 €"'), E, "JUE-PUB"),
    ("la partida se guarda sin pedirlo", en("secciones/juegos/manager-ui.js", "const autoguardar = () => { const x = almacen.leer(); if (x.auto && st.S) almacen.guardar(0); };", "const autoguardar = () => { if (st.S) almacen.guardar(0); };"), None, N, "CMG-NAV"),
    ("Escape cierra un acontecimiento sin decidir", en("secciones/juegos/manager-ui.js", 'dlg.addEventListener("cancel", ev2 => ev2.preventDefault());', ""), None, N, "CMG-NAV"),
    ("una partida manipulada se importa", en("secciones/juegos/manager-carrera.js", "    validarEstado(D, C, x.carrera);\n", ""), None, N, "CMG-OPC"),
    # Cofradía Manager 2.0 (carrera)
    ("una carrera imprudente puede acabar con una memoria excelente", en("secciones/juegos/manager-carrera.js", "if (prudencia) global = Math.min(global, 60);", ""), None, E, "JUE-PUB"),
    ("un año imprudente puede tener un balance excelente", en("secciones/juegos/manager-carrera.js", "if (res && res.imprudente) global = Math.min(global, 50);", ""), None, E, "JUE-PUB"),
    ("se pueden delegar proyectos sin límite", en("secciones/juegos/manager-carrera.js", 'if (si && Object.values(c.proyectos).filter(x => x.delegado).length >= 2) throw new Error("limite-delegados");', ""), None, E, "JUE-PUB"),
    ("los datos de carrera van dentro de la página", None, en("_site/juegos/cofradia-manager/index.html", "</body>", '<template>{"eventos_carrera":[]}</template></body>'), E, "JUE-PUB"),
    ("el tutorial no lleva el foco a cada paso", en("secciones/juegos/manager-ui-carrera.js", 'cont.querySelector("h3").focus();', ""), None, N, "CMG-CAR"),
    ("el menú de partida se cierra al guardar", en("secciones/juegos/manager-ui.js", 'open: !!st.menuAbierto, ', ""), None, N, "CMG-OPC"),
    ("una partida 1.0 ya no se ofrece migrar", en("secciones/juegos/manager-ui.js", "v1 && !v1Oculto ? h(", "false ? h("), None, N, "CMG-OPC"),
    ("logros pendientes sin contraste", en("secciones/juegos/manager.css", ".mg-logros li.no{opacity:1;", ".mg-logros li.no{opacity:.45;"), None, N, "A11Y-06"),
    ("notas del Manager sin contraste", en("secciones/juegos/manager.css", ".mg-nota{font:500 14.5px/1.5 Montserrat,sans-serif;color:var(--suave)", ".mg-nota{font:500 14.5px/1.5 Montserrat,sans-serif;color:#4a3b38"), None, N, "A11Y-06"),
    ("respuestas del Trivial sin contraste", en("secciones/juegos/trivial.css", ".tv-op{width:100%;display:grid;grid-template-columns:38px 1fr;align-items:center;gap:4px 12px;min-height:54px;padding:8px 14px 8px 8px;text-align:left;background:#120e0e;color:var(--claro)", ".tv-op{width:100%;display:grid;grid-template-columns:38px 1fr;align-items:center;gap:4px 12px;min-height:54px;padding:8px 14px 8px 8px;text-align:left;background:#120e0e;color:#3a2e2c"), None, N, "A11Y-05"),
    ("cambio de color del terciopelo (aspecto)", en(P, "--terciopelo:#8e1d22", "--terciopelo:#b0303a"), None, N, "VIS-02"),
]


_ref = []
def referencia():
    """La web sin mutar, generada una vez: la versión «aprobada» para comparar el aspecto (VIS-02)."""
    if not _ref:
        d = Path(tempfile.mkdtemp()) / "web"
        shutil.copytree(RAIZ, d, ignore=shutil.ignore_patterns("_site", "__pycache__", "node_modules", "pruebas-resultados"), symlinks=True)
        for o in (["node", "scripts/paginas.mjs"], [PY, "scripts/empaquetar.py", "_site"]): subprocess.run(o, cwd=d, capture_output=True)
        _ref.append(d / "_site")
    return _ref[0]


def main():
    a = sys.argv
    lista = [m for m in MUTACIONES if ("--rapidas" not in a or m[3] == E) and ("--solo" not in a or re.search(a[a.index("--solo") + 1], m[4]))]
    env = {**os.environ, "AXE_CORE": str(AXE)}
    malas = 0
    for desc, fuente, paquete, tipo, id_ in lista:
        tmp = Path(tempfile.mkdtemp()) / "web"
        shutil.copytree(RAIZ, tmp, ignore=shutil.ignore_patterns("_site", "__pycache__", "node_modules", "pruebas-resultados"), symlinks=True)
        if fuente: fuente(tmp)
        salida = ""
        for o in (["node", "scripts/paginas.mjs"], [PY, "scripts/empaquetar.py", "_site"]):
            r = subprocess.run(o, cwd=tmp, capture_output=True, text=True, env=env); salida += r.stdout + r.stderr
        if paquete: paquete(tmp)
        o = [PY, "scripts/comprobar.py", "--sitio", "_site", "--sin-navegador", "--solo", f"^{id_}$"] if tipo == E else [PY, "scripts/pruebas_navegador.py", "--sitio", "_site", "--solo", f"^{id_}$"]
        if id_ == "VIS-02": o += ["--referencia-visual", str(referencia())]
        r = subprocess.run(o, cwd=tmp, capture_output=True, text=True, env=env); salida += r.stdout + r.stderr
        # Bloqueante: debe fallar (✘ y código 1). De aviso (VIS-02): debe avisar (⚠)
        detectada = (r.returncode != 0 and re.search(rf"^✘ {re.escape(id_)}\b", r.stdout, re.M)) or re.search(rf"^⚠ {re.escape(id_)}\b", r.stdout, re.M)
        malas += not detectada
        motivo = next((l.strip() for l in r.stdout.splitlines() if l.strip().startswith("·")), "")
        print(f"{'✔ detectada' if detectada else '✘ NO DETECTADA'} · {id_:<8} · {desc}" + (f"\n      {motivo[:150]}" if detectada else f"\n    código {r.returncode}; salida: {salida[-400:]}"), flush=True)
        shutil.rmtree(tmp.parent, ignore_errors=True)
    print(f"\n{len(lista) - malas}/{len(lista)} fallos provocados detectados")
    sys.exit(1 if malas else 0)


if __name__ == "__main__":
    main()
