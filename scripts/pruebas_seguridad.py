#!/usr/bin/env python3
"""Pruebas de seguridad (regresión). Fallan con código 1 si reaparece cualquiera de los problemas corregidos.

    python3 scripts/pruebas_seguridad.py --estatico _site     # paquete publicado: CSP, URLs, sumideros, metadatos (sin dependencias)
    python3 scripts/pruebas_seguridad.py --repositorio        # tareas de GitHub, secretos e historial de todas las referencias locales
    python3 scripts/pruebas_seguridad.py --navegador _site    # XSS con datos y direcciones manipuladas, CSP y Trusted Types (Playwright)
    python3 scripts/pruebas_seguridad.py --youtube _site      # con red: el vídeo de YouTube funciona con la CSP estricta (aviso)
    python3 scripts/pruebas_seguridad.py --publica URL        # con red: cabeceras y archivos que sirve la web pública (informe)

Las dos primeras y la tercera son bloqueantes en GitHub Actions; las dos últimas dependen de terceros y solo informan.
"""
import base64, functools, hashlib, html.parser, http.server, json, os, re, shutil, subprocess, sys, tempfile, threading
from pathlib import Path
from urllib.parse import urlparse

RAIZ = Path(__file__).resolve().parent.parent
PREFIJO = "/misericordia-viveiro/"
fallos, avisos = [], []
def fallo(m): fallos.append(m)
def aviso(m): avisos.append(m)

# ---------------------------------------------------------------- política esperada
CSP_EXACTA = {   # directiva → fuentes permitidas además de las huellas sha256
    "default-src": {"'none'"},
    "script-src": {"https://www.youtube.com/iframe_api", "https://www.youtube.com/s/player/"},
    "style-src": set(),
    "img-src": {"'self'"}, "font-src": {"'self'"}, "connect-src": {"'self'"}, "media-src": {"'self'"},
    "frame-src": {"https://www.youtube-nocookie.com"},
    "object-src": {"'none'"}, "base-uri": {"'none'"}, "form-action": {"'none'"},
    "upgrade-insecure-requests": set(), "require-trusted-types-for": {"'script'"},
}
CON_HUELLAS = {"script-src", "style-src"}
# Dominios externos revisados a los que enlaza la web (un dominio nuevo debe revisarse y añadirse aquí)
DOMINIOS_ENLACE = {"wa.me", "www.instagram.com", "www.facebook.com", "x.com", "www.google.com", "edgaarfdez.github.io",
                   "schema.org", "www.youtube.com", "www.youtube-nocookie.com", "policies.google.com", "www.vaticannews.va",
                   "github.com", "creativecommons.org"}
HTTP_PERMITIDOS = {"http://www.w3.org/2000/svg", "http://www.sitemaps.org/schemas/sitemap/0.9", "http://www.w3.org/1999/xlink", "http://www.w3.org/1999/xhtml"}
EXTENSIONES = {"html", "xml", "txt", "json", "jpg", "jpeg", "png", "webp", "woff2"}


# ---------------------------------------------------------------- utilidades
class Etiquetas(html.parser.HTMLParser):
    def __init__(s):
        super().__init__(convert_charrefs=True); s.tags = []
    def handle_starttag(s, tag, attrs): s.tags.append((tag, attrs))
    handle_startendtag = handle_starttag


def huella(t): return "'sha256-" + base64.b64encode(hashlib.sha256(t.encode()).digest()).decode() + "'"


def metadatos_imagen(b: bytes) -> list[str]:
    """Bloques de metadatos (EXIF, XMP, IPTC, comentarios, texto) en JPEG, PNG o WebP. Sin dependencias."""
    m = []
    if b[:2] == b"\xff\xd8":
        i = 2
        while i + 4 <= len(b) and b[i] == 0xFF:
            mk = b[i + 1]
            if mk in (0xD9, 0xDA): break
            ln = int.from_bytes(b[i + 2:i + 4], "big"); seg = b[i + 4:i + 2 + ln]
            if mk == 0xE1 and seg.startswith(b"Exif\0"): m.append("EXIF" + (" con GPS" if b"\x88\x25" in seg or b"\x25\x88" in seg else ""))
            elif mk == 0xE1 and b"ns.adobe.com/xap" in seg[:40]: m.append("XMP")
            elif mk == 0xED: m.append("IPTC/Photoshop")
            elif mk == 0xFE: m.append("comentario")
            i += 2 + ln
    elif b[:8] == b"\x89PNG\r\n\x1a\n":
        i = 8
        while i + 8 <= len(b):
            ln = int.from_bytes(b[i:i + 4], "big"); t = b[i + 4:i + 8]
            if t in (b"tEXt", b"iTXt", b"zTXt", b"eXIf"): m.append(t.decode())
            i += 12 + ln
    elif b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        i = 12
        while i + 8 <= len(b):
            t = b[i:i + 4]; ln = int.from_bytes(b[i + 4:i + 8], "little")
            if t in (b"EXIF", b"XMP "): m.append(t.decode().strip())
            i += 8 + ln + (ln & 1)
    return m


# ---------------------------------------------------------------- 1. paquete publicado (estático)
def estatico(sitio: Path):
    paginas = sorted(sitio.rglob("*.html"))
    if len(paginas) < 9: fallo(f"solo {len(paginas)} páginas en {sitio}")
    for p in paginas:
        r = p.relative_to(sitio); h = p.read_text(encoding="utf-8")
        # CSP
        m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)">', h)
        if not m: fallo(f"{r}: sin CSP"); continue
        if h.find(m.group(0)) > h.find("<script"): fallo(f"{r}: la CSP debe ir antes del primer script")
        dirs = {}
        for parte in m.group(1).split(";"):
            t = parte.split()
            if t: dirs[t[0]] = t[1:]
        if set(dirs) != set(CSP_EXACTA): fallo(f"{r}: directivas CSP distintas de las esperadas: {sorted(set(dirs) ^ set(CSP_EXACTA))}")
        js = [huella(x) for x in re.findall(r"<script>([\s\S]*?)</script>", h)]
        css = [huella(x) for x in re.findall(r"<style>([\s\S]*?)</style>", h)]
        for d, fuentes in dirs.items():
            permitidas = CSP_EXACTA.get(d, set()) | (set(js) | ({"'none'"} if not js else set()) if d == "script-src" else set(css) if d == "style-src" else set())
            extra = set(fuentes) - permitidas
            if extra: fallo(f"{r}: {d} incluye fuentes no permitidas: {sorted(extra)[:3]}")
            if d in CSP_EXACTA and d not in CON_HUELLAS and set(fuentes) != CSP_EXACTA[d]: fallo(f"{r}: {d} no es exactamente {CSP_EXACTA[d]}")
        if set(js) - set(dirs.get("script-src", [])): fallo(f"{r}: hay scripts en línea sin su huella en la CSP")
        if set(css) - set(dirs.get("style-src", [])): fallo(f"{r}: hay estilos en línea sin su huella en la CSP")
        # Etiquetas y atributos
        e = Etiquetas(); e.feed(h)
        for tag, attrs in e.tags:
            a = dict(attrs)
            if tag in ("base", "form", "iframe", "object", "embed", "frame", "applet"): fallo(f"{r}: etiqueta <{tag}> no permitida")
            if tag in ("script", "style") and attrs and not (tag == "script" and attrs == [("type", "application/ld+json")]): fallo(f"{r}: <{tag}> con atributos {attrs}")
            for k, v in attrs:
                if k.startswith("on"): fallo(f"{r}: manejador en línea {k}= en <{tag}>")
                if k == "style": fallo(f"{r}: atributo style= en <{tag}>")
                if k in ("href", "src", "data-src", "poster", "action", "formaction", "xlink:href", "srcset", "data-srcset", "imagesrcset") and v:
                    for u in ([x.strip().split()[0] for x in v.split(",") if x.strip()] if "srcset" in k else [v]):
                        esq = re.match(r"^\s*([a-zA-Z][a-zA-Z0-9+.-]*):", u)
                        if esq and esq.group(1).lower() not in ("https", "mailto", "tel"): fallo(f"{r}: protocolo no permitido «{esq.group(1)}:» en {k} de <{tag}>")
                        if u.startswith("//"): fallo(f"{r}: dirección sin protocolo {u}")
                        if u.startswith("https://") and tag == "a" and urlparse(u).hostname not in DOMINIOS_ENLACE: fallo(f"{r}: enlace a dominio no revisado {urlparse(u).hostname}")
                        if u.startswith("https://") and (tag in ("img", "source", "script", "video", "audio") or tag == "link" and a.get("rel") not in ("canonical", "alternate")): fallo(f"{r}: recurso externo {u}")
            if a.get("target") and a.get("target") != "_self" and "noopener" not in (a.get("rel") or ""): fallo(f"{r}: target={a['target']} sin rel=noopener")
        for u in set(re.findall(r"http://[^\s\"'<>)]+", h)) - HTTP_PERMITIDOS: fallo(f"{r}: dirección http:// (contenido mixto): {u}")
        # Sumideros de DOM XSS en el JavaScript de la página
        for s in re.findall(r"<script>([\s\S]*?)</script>", h):
            for patron, que in [(r"\.innerHTML\s*=(?!\s*html\()", "innerHTML sin pasar por html()"), (r"\.outerHTML\s*=", "outerHTML"),
                                (r"insertAdjacentHTML", "insertAdjacentHTML"), (r"document\.write", "document.write"),
                                (r"\beval\s*\(", "eval"), (r"new\s+Function\s*\(", "new Function"), (r"set(Timeout|Interval)\s*\(\s*[\"'`]", "setTimeout con texto"),
                                (r"\.src\s*=\s*\"https?:", "src de script escrito a mano"), (r"javascript:", "javascript:"), (r"srcdoc", "srcdoc")]:
                if re.search(patron, s): fallo(f"{r}: el JavaScript usa {que}")
    # Archivos del paquete
    for p in sitio.rglob("*"):
        r = p.relative_to(sitio)
        if p.is_symlink(): fallo(f"enlace simbólico {r}")
        if any(x.startswith(".") for x in r.parts): fallo(f"archivo oculto publicado: {r}")
        if p.is_file() and p.suffix.lower().lstrip(".") not in EXTENSIONES: fallo(f"tipo de archivo no permitido: {r}")
        if p.is_file() and p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
            m = metadatos_imagen(p.read_bytes())
            if m: fallo(f"{r}: la imagen lleva metadatos ({', '.join(m)}); quítalos con python3 scripts/imagenes.py")
        if p.is_file() and p.suffix in (".json", ".xml"):
            t = p.read_text(encoding="utf-8", errors="replace")
            for u in set(re.findall(r"http://[^\s\"'<>)]+", t)) - HTTP_PERMITIDOS: fallo(f"{r}: dirección http:// {u}")
    for x in ("scripts", "docs", "plantilla.html", "LEEME.md", "datos/biblia", "datos/sitio.json", ".github", ".git"):
        if (sitio / x).exists(): fallo(f"no debe publicarse: {x}")
    print(f"Estático: {len(paginas)} páginas revisadas")


# ---------------------------------------------------------------- 2. repositorio
SECRETOS = {
    "token de GitHub": r"\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})",
    "clave de AWS": r"\bAKIA[0-9A-Z]{16}\b", "clave de Google": r"\bAIza[0-9A-Za-z_\-]{35}\b",
    "token de Slack": r"\bxox[abposr]-[A-Za-z0-9-]{10,}", "clave privada": r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
    "JWT": r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}",
    "credencial asignada": r"(?i)\b(password|passwd|contraseña|secret|api[_-]?key|access[_-]?token)\b\s*[:=]\s*[\"'][^\"'\s]{8,}[\"']",
    "credencial en URL": r"https?://[^/\s:@\"']+:[^/\s@\"']+@",
}
CORREOS_OK = re.compile(r"(@users\.noreply\.github\.com|^noreply@anthropic\.com|^noreply@github\.com|@example\.(com|org)|^git@github\.com)$")


def git(*a, binario=False):
    r = subprocess.run(["git", *a], cwd=RAIZ, capture_output=True)
    return r.stdout if binario else r.stdout.decode("utf-8", "replace")


def repositorio(solo_candidato=False):
    # 2a. Tareas de GitHub Actions
    for wf in sorted((RAIZ / ".github/workflows").glob("*.y*ml")):
        t = wf.read_text(); r = wf.relative_to(RAIZ); lineas = t.splitlines()
        if not re.search(r"^permissions:\s*\{\}\s*$", t, re.M): fallo(f"{r}: falta permissions: {{}} global")
        for prohibido in ("pull_request_target", "workflow_run", "secrets."):
            if prohibido in t: fallo(f"{r}: usa {prohibido}")
        for u in re.findall(r"^\s*-?\s*uses:\s*([^\s#]+)", t, re.M):
            if not (u.startswith("./") or re.fullmatch(r"[\w.-]+/[\w.-]+(/[\w./-]+)?@[0-9a-f]{40}", u)): fallo(f"{r}: acción sin fijar por SHA de commit: {u}")
            elif not u.startswith("actions/"): fallo(f"{r}: acción de terceros fuera de actions/*: {u} (revisar y añadir excepción)")
        trabajos = re.findall(r"^  ([\w-]+):\s*$", t.split("\njobs:", 1)[-1], re.M)
        bloques = re.split(r"^  [\w-]+:\s*$", t.split("\njobs:", 1)[-1], flags=re.M)[1:]
        for nombre, b in zip(trabajos, bloques):
            if not re.search(r"^    permissions:", b, re.M): fallo(f"{r}: el trabajo {nombre} no declara sus permisos")
            if b.count("actions/checkout@") != len(re.findall(r"persist-credentials:\s*false", b)): fallo(f"{r}: {nombre}: cada checkout debe llevar persist-credentials: false")
            if re.search(r"(contents|pages|id-token|issues|actions|packages|deployments|pull-requests|statuses|checks|security-events):\s*write", b) and nombre not in PERMISOS_ESCRITURA.get(wf.name, {}):
                fallo(f"{r}: {nombre} tiene permisos de escritura no previstos")
            for permiso in re.findall(r"([\w-]+):\s*write", b):
                if permiso not in PERMISOS_ESCRITURA.get(wf.name, {}).get(nombre, set()): fallo(f"{r}: {nombre} pide {permiso}: write no previsto")
        # Ninguna expresión ${{ }} dentro de run: (inyección de órdenes); los datos pasan por env:
        i = 0
        while i < len(lineas):
            m = re.match(r"^(\s*)(- )?run:\s*(.*)$", lineas[i])
            if m:
                ind = len(m.group(1)) + (2 if m.group(2) else 0); cuerpo = [m.group(3)]; i += 1
                while i < len(lineas) and (not lineas[i].strip() or len(lineas[i]) - len(lineas[i].lstrip()) > ind): cuerpo.append(lineas[i]); i += 1
                if "${{" in "\n".join(cuerpo): fallo(f"{r}: expresión ${{{{ }}}} dentro de run: (usa env:) → {cuerpo[0][:60]}")
                continue
            i += 1
    # 2b. Archivos que nunca deben estar en el repositorio
    seguidos = git("ls-files").splitlines()
    for f in seguidos:
        if re.search(r"(^|/)(\.env(\..*)?|id_rsa|id_ed25519|.*\.pem|.*\.p12|.*\.pfx|.*\.key|credentials\.json|\.npmrc|\.pypirc)$", f): fallo(f"archivo sensible en el repositorio: {f}")
    if "_site/" not in (RAIZ / ".gitignore").read_text(): fallo(".gitignore debe excluir _site/")
    # 2c. Secretos, correos y teléfonos en el historial completo del ámbito elegido.
    alcance = ["HEAD"] if solo_candidato else ["--all", "HEAD"]
    sitio = json.loads((RAIZ / "datos/sitio.json").read_text())
    tel_ok = {sitio["contacto"]["whatsapp"][-9:]}
    objetos = [l.split(" ", 1) for l in git("rev-list", "--objects", *alcance).splitlines() if " " in l]
    if git("rev-parse", "--is-shallow-repository").strip() != "false":
        fallo("no se pudo verificar un historial completo de Git (usa fetch-depth: 0)")
    vistos, n_img = set(), 0
    for sha, ruta in objetos:
        if sha in vistos: continue
        vistos.add(sha)
        b = git("cat-file", "blob", sha, binario=True)
        if re.search(r"\.(jpe?g|png|webp)$", ruta, re.I):
            n_img += 1; m = metadatos_imagen(b)
            if any("GPS" in x for x in m): fallo(f"historial: {ruta} ({sha[:7]}) lleva coordenadas GPS")
            elif m: aviso(f"historial: {ruta} ({sha[:7]}) lleva metadatos {m}")
            continue
        if re.search(r"\.(woff2?|ico)$", ruta) or ruta.startswith("datos/biblia/"): continue
        t = b.decode("utf-8", "replace")
        for nombre, patron in SECRETOS.items():
            for x in re.findall(patron, t):
                fallo(f"historial: posible {nombre} en {ruta} ({sha[:7]}); valor omitido")
        for c in set(re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", t)):
            if not CORREOS_OK.search(c) and not c.endswith((".png", ".jpg", ".webp")): fallo(f"historial: correo no previsto en {ruta} ({sha[:7]}); valor omitido")
        for m in re.finditer(r"(?<![\d.])(?:\+?34[\s.]?)?([6789]\d{2})[\s.]?(\d{3})[\s.]?(\d{3})(?![\d])", t):
            n = "".join(m.groups())
            if re.search(r"[MLCSQTAHVmlcsqtahv]-?\d", t[max(0, m.start() - 14):m.start() + 1]): continue   # coordenadas de un trazado SVG
            if n not in tel_ok and n not in TELEFONOS_DE_PRUEBA and not ruta.endswith((".html", "recorrido.json")): fallo(f"historial: teléfono no previsto en {ruta} ({sha[:7]}); valor omitido")
    autores = set(git("log", "--format=%ae%n%ce", *alcance).split())
    for c in autores:
        if not CORREOS_OK.search(c): aviso("autor de commits con correo visible; valor omitido (activa «Keep my email addresses private» en GitHub)")
    ambito = "candidato (HEAD y sus antecesores)" if solo_candidato else "todas las referencias locales"
    print(f"Repositorio: {len(vistos)} objetos del historial y {n_img} imágenes revisados en {ambito}")


TELEFONOS_DE_PRUEBA = {"600000000", "600123456"}   # ficticios, usados en las pruebas
PERMISOS_ESCRITURA = {"publicar.yml": {"evangelio": {"contents"}, "desplegar": {"pages", "id-token"}, "avisar": {"issues"}}}


# ---------------------------------------------------------------- 3. navegador
def servir(sitio: Path):
    tmp = Path(tempfile.mkdtemp()); (tmp / PREFIJO.strip("/")).symlink_to(sitio)
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def send_error(self, code, message=None, explain=None):
            if code != 404: return super().send_error(code, message, explain)
            b = (sitio / "404.html").read_bytes()
            self.send_response(404); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(tmp)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_address[1]}{PREFIJO}", srv


CARGAS = ['<img src=x onerror="window.__xss=1">', '"><svg onload="window.__xss=1">', "<script>window.__xss=1</script>",
          "javascript:window.__xss=1", "'><iframe srcdoc='<script>parent.__xss=1</script>'>", "</script><script>window.__xss=1</script>",
          "{{whatsapp}}", "${window.__xss=1}", "<style>*{display:none}</style>"]


def web_envenenada() -> Path:
    """Copia del repositorio con cargas de XSS en todos los datos que acaban en la página, generada y empaquetada."""
    tmp = Path(tempfile.mkdtemp()) / "web"
    shutil.copytree(RAIZ, tmp, ignore=shutil.ignore_patterns(".git", "_site", "node_modules", "__pycache__"))
    c = lambda i: f"Texto {i} " + CARGAS[i % len(CARGAS)]
    d = tmp / "datos"
    ns = json.loads((d / "noticias.json").read_text())
    for i, n in enumerate(ns):
        for l in ("es", "gl"):
            n[l]["t"], n[l]["r"], n[l]["c"] = c(i), c(i + 1), [c(i + 2), c(i + 3)]
        n["origen"] = [c(i + 4), c(i + 5)]
    (d / "noticias.json").write_text(json.dumps(ns, ensure_ascii=False))
    g = json.loads((d / "galeria.json").read_text())
    for i, f in enumerate(g["fotos"]): f["alt"], f["titulo"] = [c(i), c(i + 1)], [c(i + 2), c(i + 3)]
    for k in g["categorias"]: g["categorias"][k] = [c(1), c(2)]
    (d / "galeria.json").write_text(json.dumps(g, ensure_ascii=False))
    s = json.loads((d / "sitio.json").read_text())
    for i, e in enumerate(s["agenda"]): e["es"], e["gl"], e["lugar"] = c(i), c(i + 1), [c(i + 2), c(i + 3)]
    for i, e in enumerate(s["semanal"]): e["es"], e["gl"], e["lugar"] = c(i + 4), c(i + 5), [c(i + 6), c(i + 7)]
    s["sede"]["nombre"] = [c(3), c(4)]; s["sede"]["direccion"] = c(5); s["sede"]["localidad"] = c(6); s["cuota"] = c(7)
    s["video"]["credito"] = c(8)
    (d / "sitio.json").write_text(json.dumps(s, ensure_ascii=False))
    r = json.loads((d / "recorrido.json").read_text())
    for i, t in enumerate(r["tramos"]): t["es"], t["gl"] = c(i), c(i + 1)
    (d / "recorrido.json").write_text(json.dumps(r, ensure_ascii=False))
    # Evangelio manipulado que hubiera burlado la validación (defensa en profundidad: la página lo muestra como texto)
    ev = json.loads((d / "evangelio.json").read_text())
    for i, (k, e) in enumerate(ev["dias"].items()): e["liturgia"], e["cita"], e["texto"] = c(i), c(i + 1), [c(i + 2), c(i + 3), c(i + 4)]
    (d / "evangelio.json").write_text(json.dumps(ev, ensure_ascii=False))
    subprocess.run(["node", "scripts/paginas.mjs"], cwd=tmp, check=True, capture_output=True)
    subprocess.run([sys.executable, "scripts/empaquetar.py", str(tmp / "_site")], cwd=tmp, check=True, capture_output=True)
    return tmp / "_site"


VIGILA = """(() => { window.__violaciones = []; document.addEventListener('securitypolicyviolation', e => window.__violaciones.push(e.violatedDirective + ' ' + (e.blockedURI || ''))); })()"""
ESTADO = """() => ({ xss: window.__xss === 1, lista: window.__webLista === true,
  manejadores: [...document.querySelectorAll('*')].flatMap(e => [...e.attributes].filter(a => /^on/i.test(a.name)).map(a => e.tagName + ' ' + a.name)),
  scripts: [...document.scripts].filter(s => s.type !== 'application/ld+json' && !s.src.startsWith('https://www.youtube.com/')).length,
  peligrosas: [...document.querySelectorAll('[href],[src]')].map(e => e.getAttribute('href') || e.getAttribute('src')).filter(u => /^\\s*(javascript|data|vbscript):/i.test(u)),
  violaciones: window.__violaciones || [] })"""


def navegador(sitio: Path):
    from playwright.sync_api import sync_playwright
    rutas = ["", "la-cofradia/", "procesion/", "noticias/", "galeria/", "hermandad/", "contacto/", "aviso-legal/"]
    rutas += [f"noticias/{n['id']}/" for n in json.loads((RAIZ / "datos/noticias.json").read_text())]
    envenenada = web_envenenada()
    with sync_playwright() as p:
        br = p.chromium.launch()
        def contexto():
            ctx = br.new_context(); ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
            ctx.add_init_script(VIGILA); ctx.set_default_timeout(8000); return ctx
        def revisar(pg, B, url, que, scripts_esperados=None):
            dialogos = []; pg.on("dialog", lambda d: (dialogos.append(d.message), d.dismiss()))
            pg.goto(B + url, wait_until="networkidle"); pg.wait_for_timeout(150)
            e = pg.evaluate(ESTADO)
            if e["xss"] or dialogos: fallo(f"XSS ejecutado ({que}) en /{url}")
            if e["manejadores"]: fallo(f"manejadores on* inyectados ({que}) en /{url}: {e['manejadores'][:3]}")
            if e["peligrosas"]: fallo(f"direcciones peligrosas en el DOM ({que}) en /{url}: {e['peligrosas'][:2]}")
            if scripts_esperados is not None and e["scripts"] != scripts_esperados: fallo(f"scripts añadidos ({que}) en /{url}: {e['scripts']}")
            if not e["lista"]: fallo(f"el JavaScript de la web no terminó ({que}) en /{url}")
            return e
        # 3a. Datos envenenados (noticias, galería, agenda, recorrido, Evangelio): todo debe salir como texto
        B, srv = servir(envenenada); ctx = contexto(); pg = ctx.new_page(); errores = []
        pg.on("pageerror", lambda x: errores.append(str(x)))
        base = None
        for lang in ("es", "gl"):
            for r in rutas:
                e = revisar(pg, B, r + f"?lang={lang}", f"datos manipulados, {lang}")
                base = base or e["scripts"]
                if e["violaciones"]: fallo(f"violaciones de CSP con datos manipulados en /{r}: {e['violaciones'][:3]}")
        pg.goto(B, wait_until="networkidle")
        ev = pg.evaluate("() => { const c = document.getElementById('evCuerpo'); return { texto: c.innerText, solo_p: [...c.children].every(x => x.tagName === 'P' && !x.children.length) } }")
        if "Texto" not in ev["texto"] or not ev["solo_p"] or not re.search(r"[<>{]", ev["texto"] + pg.locator("#evLit").inner_text() + pg.locator("#evCita").inner_text()): fallo(f"el Evangelio manipulado no se muestra como texto literal: {ev}")
        pg.goto(B + "galeria/", wait_until="networkidle"); pg.locator(".galeria a").first.click(); pg.wait_for_timeout(200)
        if pg.evaluate("window.__xss === 1"): fallo("XSS en el visor de fotos")
        pg.goto(B + "procesion/", wait_until="networkidle"); pg.locator(".tramos button").nth(1).click(); pg.wait_for_timeout(200)
        if pg.evaluate("window.__xss === 1"): fallo("XSS en la ficha del recorrido")
        for x in errores: fallo(f"error de JavaScript con datos manipulados: {x[:150]}")
        ctx.close(); srv.shutdown()
        # 3b. Direcciones manipuladas sobre la web real: nada se ejecuta y la página no se rompe
        B, srv = servir(sitio); ctx = contexto(); pg = ctx.new_page(); errores = []
        pg.on("pageerror", lambda x: errores.append(str(x)))
        for url in ["#%", "#%E0%A4%A", "noticias/%E0%A4%A/", "#<img src=x onerror=window.__xss=1>", "#noticia-%3Cimg%20src%3Dx%20onerror%3Dwindow.__xss%3D1%3E",
                    "noticias/%3Cimg%20src%3Dx%20onerror%3Dwindow.__xss%3D1%3E/", "?lang=%3Cscript%3Ewindow.__xss%3D1%3C%2Fscript%3E",
                    "#javascript:window.__xss=1", "procesion/#\"><svg/onload=window.__xss=1>", "no-existe/%22%3E%3Csvg%20onload%3Dwindow.__xss%3D1%3E"]:
            revisar(pg, B, url, "dirección manipulada", base)
        # 3c. Preferencia de idioma manipulada en localStorage
        pg.goto(B, wait_until="networkidle")
        for valor in ["__proto__", "constructor", "<img src=x onerror=window.__xss=1>", "xx"]:
            pg.evaluate("v => localStorage.setItem('idioma', v)", valor)
            e = revisar(pg, B, "noticias/", "localStorage manipulado")
            if pg.evaluate("document.documentElement.dataset.lang") not in ("es", "gl"): fallo(f"idioma inválido aceptado desde localStorage: {valor}")
        pg.evaluate("localStorage.clear()")
        for x in errores: fallo(f"error de JavaScript con direcciones manipuladas: {x[:150]}")
        # 3d. La CSP y Trusted Types se aplican de verdad en el navegador
        pg.goto(B, wait_until="networkidle")
        r = pg.evaluate("""async () => {
          const out = {};
          // Capa 1, Trusted Types: un texto cualquiera no puede convertirse en script
          try { const s = document.createElement('script'); s.textContent = 'window.__xss = 1'; document.head.append(s); out.tt_script = 'permitido'; } catch (e) { out.tt_script = 'bloqueado'; }
          // Capa 2, CSP: aunque se saltara Trusted Types (con una política propia), el script en línea no tiene huella autorizada
          const pol = trustedTypes.createPolicy('prueba-ataque', { createScript: x => x, createHTML: x => x });
          const s2 = document.createElement('script'); s2.textContent = pol.createScript('window.__xss = 1'); document.head.append(s2);
          try { document.body.insertAdjacentHTML('beforeend', '<b id=tt>x</b>'); out.tt_html = 'permitido'; } catch (e) { out.tt_html = 'bloqueado'; }
          try { const x = document.createElement('script'); x.src = 'https://evil.example/x.js'; out.tt_url = 'permitido'; } catch (e) { out.tt_url = 'bloqueado'; }
          const st = document.createElement('style'); st.textContent = 'body{outline:9px solid red}'; document.head.append(st);
          const i = document.createElement('img'); i.src = 'https://evil.example/pixel.png'; document.body.append(i);
          await new Promise(r => setTimeout(r, 300));
          out.inline_js = window.__xss === 1 ? 'ejecutado' : 'bloqueado';
          out.inline_css = getComputedStyle(document.body).outlineWidth === '9px' ? 'aplicado' : 'bloqueado';
          out.violaciones = window.__violaciones;
          return out; }""")
        if r["inline_js"] != "bloqueado": fallo("la CSP no bloquea un script en línea inyectado")
        if r["inline_css"] != "bloqueado": fallo("la CSP no bloquea un <style> inyectado")
        if r["tt_html"] != "bloqueado" or r["tt_url"] != "bloqueado" or r["tt_script"] != "bloqueado": fallo(f"Trusted Types no se aplica: {r}")
        if not any("img-src" in v for v in r["violaciones"]): fallo("la CSP no bloquea imágenes de otros dominios")
        print(f"Navegador: CSP y Trusted Types activos → {json.dumps({k: v for k, v in r.items() if k != 'violaciones'}, ensure_ascii=False)}; violaciones registradas: {len(r['violaciones'])}")
        ctx.close(); srv.shutdown(); br.close()
    shutil.rmtree(envenenada.parent, ignore_errors=True)
    print(f"Navegador: {len(rutas) * 2} páginas con datos manipulados, 10 direcciones manipuladas y 4 valores de localStorage revisados")


def youtube(sitio: Path):
    """Con red real: el reproductor de YouTube arranca con la CSP estricta y sin violaciones."""
    from playwright.sync_api import sync_playwright
    B, srv = servir(sitio)
    with sync_playwright() as p:
        try: br = p.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required"]); navegador_usado = "Google Chrome"   # con códecs H.264
        except Exception: br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"]); navegador_usado = "Chromium"
        ctx = br.new_context(); ctx.add_init_script(VIGILA)
        pg = ctx.new_page(); consola = []; peticiones = set()
        pg.on("console", lambda m: consola.append(m.text) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: consola.append("pageerror: " + str(e)))
        pg.on("request", lambda r: peticiones.add(urlparse(r.url).scheme + "://" + urlparse(r.url).netloc) if not r.url.startswith(B[:20]) else None)
        pg.goto(B, wait_until="domcontentloaded")
        listo = reproduce = False   # listo: la API respondió (onReady); reproduce: estado 1 (reproduciendo)
        for _ in range(60):
            pg.wait_for_timeout(500)
            st = pg.evaluate("window.__cinePlayer && typeof window.__cinePlayer.getPlayerState === 'function' ? window.__cinePlayer.getPlayerState() : null")
            listo = listo or st is not None
            if st == 1: reproduce = True; break
        estado = pg.evaluate("window.__cinePlayer && window.__cinePlayer.getPlayerState ? window.__cinePlayer.getPlayerState() : null")
        marco = pg.evaluate("(document.querySelector('.yt iframe') || {}).src || ''")
        viol = pg.evaluate("window.__violaciones")
        br.close()
    srv.shutdown()
    print(f"YouTube ({navegador_usado}): reproductor listo={listo} reproduciendo={reproduce} estado={estado} marco={urlparse(marco).netloc} violaciones CSP={viol}")
    print("YouTube: orígenes contactados por la página:", sorted(peticiones))
    for c in consola[:15]: print("  consola:", c[:200])
    if not listo: fallo("el reproductor de YouTube no arrancó con la CSP")
    if listo and not reproduce: aviso("el reproductor está listo pero no llegó a reproducir (puede ser el entorno de pruebas sin red de vídeo o sin códecs)")
    if viol: fallo(f"violaciones de CSP con YouTube: {viol[:5]}")
    if marco and urlparse(marco).netloc != "www.youtube-nocookie.com": fallo(f"el reproductor no usa youtube-nocookie.com: {marco[:80]}")


def publica(url: str):
    """Con red: qué cabeceras pone GitHub Pages y qué archivos sirve. Informe (no falla por cabeceras que Pages no permite)."""
    import urllib.request, urllib.error
    base = url.rstrip("/") + "/"
    def pedir(u, metodo="GET"):
        class SinRedir(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k): return None
        op = urllib.request.build_opener(SinRedir)
        try:
            r = op.open(urllib.request.Request(u, method=metodo, headers={"User-Agent": "auditoria-seguridad"}), timeout=20)
            return r.status, dict(r.headers), r.read(2_000_000)
        except urllib.error.HTTPError as e: return e.code, dict(e.headers or {}), b""
        except Exception as e: return 0, {}, str(e).encode()
    st, h, cuerpo = pedir(base)
    print(f"Pública: GET {base} → {st}")
    for k in ("Strict-Transport-Security", "Content-Security-Policy", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy",
              "Permissions-Policy", "Cross-Origin-Opener-Policy", "Access-Control-Allow-Origin", "Server", "Via", "Cache-Control", "Content-Type"):
        print(f"  {k}: {h.get(k, '(no la envía)')}")
    if b'http-equiv="Content-Security-Policy"' not in cuerpo: fallo("la portada pública no lleva la CSP")
    st2, h2, _ = pedir(base.replace("https://", "http://", 1))
    print(f"  http:// → {st2} {h2.get('Location', '')}")
    if not (st2 in (301, 308) and h2.get("Location", "").startswith("https://")): aviso("http:// no redirige a https://")
    if st == 200 and h.get("X-Frame-Options") is None: aviso("Pages no envía X-Frame-Options ni frame-ancestors: la web puede incrustarse en otra (limitación de Pages)")
    for ruta in ["scripts/evangelio.py", "plantilla.html", "LEEME.md", "docs/seguridad.md", "datos/sitio.json", "datos/biblia/john/verses.json",
                 ".github/workflows/publicar.yml", "img/.gitkeep", ".git/config", ".nojekyll", "scripts/requisitos-pruebas.txt"]:
        s, _, _ = pedir(base + ruta, "GET")
        print(f"  {ruta}: {s}")
        if s == 200: fallo(f"la web pública sirve un archivo interno: {ruta}")
    s, _, _ = pedir(base + "version.json"); print(f"  version.json: {s}")


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--estatico" in a: estatico(Path(a[a.index("--estatico") + 1]).resolve())
    if "--solo-candidato" in a and "--repositorio" not in a:
        sys.exit("--solo-candidato requiere --repositorio")
    if "--repositorio" in a: repositorio(solo_candidato="--solo-candidato" in a)
    if "--navegador" in a: navegador(Path(a[a.index("--navegador") + 1]).resolve())
    if "--youtube" in a: youtube(Path(a[a.index("--youtube") + 1]).resolve())
    if "--publica" in a: publica(a[a.index("--publica") + 1])
    if not a: sys.exit(__doc__)
    for x in avisos: print("AVISO ", x)
    for x in fallos: print("FALLO ", x)
    print(f"\n{'✔ Pruebas de seguridad superadas' if not fallos else f'✘ {len(fallos)} fallo(s) de seguridad'} · {len(avisos)} aviso(s)")
    sys.exit(1 if fallos else 0)
