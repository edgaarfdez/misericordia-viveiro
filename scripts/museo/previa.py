#!/usr/bin/env python3
"""Vista previa navegable en UN solo archivo (sin servidor, sin red): la web de la Cofradía y el museo, con su cabecera, menú y pie reales.

    node scripts/paginas.mjs && python3 scripts/empaquetar.py _site
    python3 scripts/museo/previa.py _site previa/index.html

Reúne las páginas ya generadas (es y gl) como vistas de una sola página con rutas #es-inicio, #gl-museo-catalogo…
(solo letras, números y guiones: funciona dentro de un visor y con file://). Se incluyen las páginas habituales de la web
y todo el museo. Los enlaces a páginas no incluidas (noticias sueltas, archivo histórico, PDF…) se muestran como texto.
Imágenes y tipografías van incrustadas. Lleva noindex. No es la web publicada.
"""
import base64, hashlib, json, re, sys
from pathlib import Path
from urllib.parse import urljoin

SITIO = Path(sys.argv[1]).resolve(); SALIDA = Path(sys.argv[2])
RAIZ = Path(__file__).resolve().parents[2]
BASE = "http://x/"
HABITUALES = ["", "la-cofradia/", "procesion/", "historia/", "documentacion/", "noticias/", "galeria/", "hermandad/", "contacto/", "aviso-legal/"]

def clave(ruta):
    gl = ruta.startswith("gl/"); r = ruta[3:] if gl else ruta
    return ("gl" if gl else "es") + "-" + ("-".join(x for x in r.split("/") if x) or "inicio")

def seccion(ruta):
    r = ruta[3:] if ruta.startswith("gl/") else ruta
    p = (r.split("/")[0] or "inicio")
    return {"historia": "la-cofradia", "documentacion": "la-cofradia"}.get(p, p)

paginas = {}
for l in ("", "gl/"):
    for r in HABITUALES: paginas[l + r] = (SITIO / l / r / "index.html").read_text(encoding="utf-8")
for idx in sorted(SITIO.glob("**/index.html")):
    ruta = str(idx.parent.relative_to(SITIO)) + "/"
    if re.match(r"(gl/)?museo/", ruta): paginas[ruta] = idx.read_text(encoding="utf-8")

# ---------- Recursos incrustados
DATOS = {}
def mime(p): return {"webp": "image/webp", "jpg": "image/jpeg", "png": "image/png", "woff2": "font/woff2", "svg": "image/svg+xml"}[p.suffix[1:]]
def uri(p): return f"data:{mime(p)};base64," + base64.b64encode(p.read_bytes()).decode()
def variante(ruta_img, ancho=640):
    """Versión WebP más cercana a `ancho` px de una imagen img/…; si no hay, el propio archivo."""
    p = SITIO / ruta_img; stem = p.stem
    cand = sorted((SITIO / "img/v" / p.parent.relative_to(SITIO / "img")).glob(stem + "-*.webp"), key=lambda q: abs(int(q.stem.rsplit("-", 1)[1]) - ancho)) if p.parent != SITIO else []
    cand = cand or sorted((SITIO / "img/v").glob(stem + "-*.webp"), key=lambda q: abs(int(q.stem.rsplit("-", 1)[1]) - ancho))
    return cand[0] if cand else p
def img_clave(ruta_img, ancho=640):
    f = variante(ruta_img, ancho)
    if not f.exists(): return None
    k = hashlib.md5(str(f).encode()).hexdigest()[:10]; DATOS[k] = uri(f); return k

def css(texto, ruta):
    def url(m):
        v = m.group(1).strip("\"' ")
        if v.startswith(("data:", "#")): return m.group(0)
        p = (SITIO / urljoin(BASE + ruta, v)[len(BASE):]).resolve()
        if not p.exists(): return "url(data:,)"
        if p.suffix in (".jpg", ".png"): return "url(data:,)"          # respaldo de image-set: se usa la versión WebP
        if p.name.endswith("-1600.webp"): p = p.with_name(p.name.replace("-1600", "-1080"))
        return f"url({uri(p)})"
    return re.sub(r"url\(([^)]*)\)", url, texto)

# ---------- Enlaces e imágenes de una vista
def tramos_balanceados(h, abre, cierra):
    out, i = [], 0
    while True:
        m = re.compile(abre).search(h, i)
        if not m: return out
        prof, j = 1, m.end()
        for t in re.compile(r"<(/?)" + cierra + r"\b[^>]*>").finditer(h, j):
            prof += -1 if t.group(1) else 1; j = t.end()
            if not prof: break
        out.append((m.start(), j)); i = j

def sin_ocultas(h):
    for a, b in reversed(tramos_balanceados(h, r'<section class="vista"[^>]*\shidden>', "section")): h = h[:a] + h[b:]
    return h

def reescribe(h, ruta):
    gl = ruta.startswith("gl/")
    h = re.sub(r"<script\b[\s\S]*?</script>|<noscript\b[\s\S]*?</noscript>|<style\b[\s\S]*?</style>|<!--[\s\S]*?-->", "", h)
    h = re.sub(r"\s(?:onclick|onload|onerror)=\"[^\"]*\"", "", h)
    def enlace(m):
        tag = m.group(0); href = re.search(r'href="([^"]*)"', tag)
        if not href: return tag
        v = href.group(1)
        if v.startswith(("mailto:", "tel:")): return tag
        if v.startswith("https://") or v.startswith("http://"): return tag.replace("<a ", '<a target="_blank" rel="noopener" ', 1)
        if v.startswith("#"): return tag
        dest = urljoin(BASE + ruta, v); ancla = ""
        if "#" in dest: dest, ancla = dest.split("#", 1)
        dest = dest.split("?")[0][len(BASE):]
        if dest in paginas:
            k = clave(dest)
            return re.sub(r'href="[^"]*"', f'href="#{k}" data-r="{k}"' + (f' data-a="{ancla}"' if ancla else ""), tag, count=1)
        return "\x00" + tag
    h = re.sub(r"<a\b[^>]*>", enlace, h)
    h = re.sub(r"\x00<a\b([^>]*)>([\s\S]*?)</a>", lambda m: f'<span class="pv-fuera"{(" " + re.search(r"class=" + chr(34) + "[^" + chr(34) + "]*" + chr(34), m.group(1)).group(0)) if re.search(r"class=", m.group(1)) else ""}>{m.group(2)}</span>' if False else f'<span class="pv-fuera">{m.group(2)}</span>', h)
    # Imágenes: <picture> → <img data-i=…>; el script pone el contenido incrustado
    def imagen(m):
        a = m.group(0); src = (re.search(r'\s(?:data-)?src="([^"]*)"', a) or [None, ""])[1]
        if not src or src.startswith("data:"): return a
        p = (SITIO / urljoin(BASE + ruta, src)[len(BASE):])
        w = re.search(r'width="(\d+)"', a); k = img_clave(p.relative_to(SITIO).as_posix(), 640)
        if not k: return ""
        resto = re.sub(r'\s(?:data-)?(?:src|srcset|data-srcset|sizes|loading|decoding|fetchpriority)="[^"]*"', "", a)
        return resto.replace("<img", f'<img data-i="{k}"', 1)
    h = re.sub(r"<picture\b[^>]*>\s*(?:<source\b[^>]*>\s*)*(<img\b[^>]*>)\s*</picture>", lambda m: m.group(1), h)
    h = re.sub(r"<img\b[^>]*>", imagen, h)
    return h

def estilos_de(h, ruta): return css("\n".join(re.findall(r"<style>([\s\S]*?)</style>", h)), ruta)

ESTILOS, vistas, marco = {}, {}, {}
for ruta, h in paginas.items():
    k = clave(ruta); gl = ruta.startswith("gl/")
    est = estilos_de(h, ruta); eid = hashlib.md5(est.encode()).hexdigest()[:8]; ESTILOS[eid] = est
    main = re.search(r'<main id="contenido"[^>]*>([\s\S]*)</main>', h).group(1)
    cuerpo = reescribe(sin_ocultas(main), ruta)
    cuerpo = re.sub(r'<p class="mu-acciones">\s*</p>', "", cuerpo)
    vistas[k] = {"s": seccion(ruta), "e": eid, "b": cuerpo.strip(), "t": re.search(r"<title>([^<]*)</title>", h).group(1).replace("&amp;", "&")}
    if ruta in ("museo/", "gl/museo/"):   # cabecera, menú y pie reales (el de cada idioma)
        ini = h.index("<body"); ini = h.index(">", ini) + 1; fin = h.index("<main")
        marco["gl" if gl else "es"] = {"a": reescribe(h[ini:fin], ruta), "z": reescribe(h[h.index("</main>") + 7:h.rindex("</body>")], ruta)}
        marco["gl" if gl else "es"]["a"] = re.sub(r'(<a class="saltar")', r"\1", marco["gl" if gl else "es"]["a"])

# museo.js adaptado: filtros solo en memoria (la vista previa no toca la dirección)
js = (RAIZ / "secciones/museo.js").read_text(encoding="utf-8")
a = js.index("// El selector de idioma"); b = js.index("const contar")
js = js[:a] + "const direccion = () => {};\n" + js[b:]
js = js.replace("new URLSearchParams(location.search)", 'new URLSearchParams("")'); assert "location.pathname" not in js

PAGINA = r"""<!DOCTYPE html>
<html lang="es" data-lang="es">
<head>
<meta charset="utf-8">
<title>Cofradía de la Misericordia · vista previa del museo</title>
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style id="pvEstilo"></style>
<style>
.pv-aviso{background:#2b1a1a;color:#f1d7bd;border-bottom:1px solid #6d4a43;padding:8px 20px;font:500 13.5px/1.4 Montserrat,sans-serif;text-align:center}
.pv-fuera{opacity:.75;cursor:default}
</style>
</head>
<body>
<div class="pv-aviso" role="note" id="pvAviso"></div>
<div id="pvA"></div>
<main id="contenido" tabindex="-1"></main>
<div id="pvZ"></div>
<script>
"use strict";
document.documentElement.classList.add("js");
const ESTILOS = %(estilos)s, VISTAS = %(vistas)s, MARCO = %(marco)s, IMGS = %(imgs)s;
const AVISO = { es: "Vista previa privada para revisión. No es la web oficial ni está publicada. Los enlaces a páginas que no forman parte de la vista previa se muestran como texto.", gl: "Vista previa privada para revisión. Non é a web oficial nin está publicada. As ligazóns a páxinas que non forman parte da vista previa móstranse como texto." };
const $ = id => document.getElementById(id), root = document.documentElement, lang = () => root.dataset.lang;
let idioma = "";
// ---- Menú de la web (mismo comportamiento que el real)
let global = false;
function marco() {
  const nav = $("nav"), burger = $("burger"), cajon = $("cajon"), movil = matchMedia("(max-width: 1020px)");
  const fuera = si => ["header.banner", "main", "footer.pie", ".menu .in > .idioma"].forEach(q => { const el = document.querySelector(q); if (el) el.inert = si; });
  const abrir = si => {
    if (!movil.matches && si) return;
    cajon.classList.toggle("abierto", si); root.classList.toggle("menu-abierto", si); burger.setAttribute("aria-expanded", si); fuera(si);
    if (si) { cajon.setAttribute("role", "dialog"); cajon.setAttribute("aria-modal", "true"); cajon.setAttribute("aria-label", cajon.dataset[lang() === "gl" ? "glLabel" : "esLabel"]); $("cerrarMenu").focus(); }
    else { cajon.removeAttribute("role"); cajon.removeAttribute("aria-modal"); cajon.removeAttribute("aria-label"); }
  };
  const cerrar = () => { if (!cajon.classList.contains("abierto")) return; abrir(false); burger.focus(); };
  burger.addEventListener("click", () => abrir(true)); $("cerrarMenu").addEventListener("click", cerrar);
  cajon.addEventListener("click", e => { if (e.target.closest("a")) abrir(false); });
  nav.addEventListener("focusin", e => { const li = e.target.closest(".nav > li"); document.querySelectorAll(".nav > li.cerrado").forEach(x => { if (x !== li) x.classList.remove("cerrado"); }); });
  nav.addEventListener("mouseover", () => document.querySelectorAll(".nav > li.cerrado").forEach(x => x.classList.remove("cerrado")));
  [...nav.children].forEach((li, i) => {
    li.style.setProperty("--i", i);
    const sub = li.querySelector("ul"); if (!sub) return;
    sub.id = "sub" + i;
    const padre = li.querySelector(":scope > a"), b = document.createElement("button"); b.className = "sub-btn"; b.type = "button";
    b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", sub.id);
    b.setAttribute("aria-label", (lang() === "gl" ? "Ver apartados de " : "Ver apartados de ") + padre.textContent.replace("▼", "").trim());
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    li.insertBefore(b, sub);
    b.addEventListener("click", () => { const o = li.classList.toggle("desplegado"); b.setAttribute("aria-expanded", o); });
  });
  if (!global) {
    global = true;
    addEventListener("keydown", e => {
      const caj = $("cajon"); if (!caj) return;
      if (e.key === "Escape") {
        if (caj.classList.contains("abierto")) { $("cerrarMenu").click(); return; }
        const ab = document.activeElement && document.activeElement.closest(".nav > li");
        if (ab && !matchMedia("(max-width: 1020px)").matches) { const a = ab.querySelector(":scope > a"); a.focus(); a.blur(); a.focus(); ab.classList.add("cerrado"); }
      }
      if (e.key === "Tab" && caj.classList.contains("abierto")) {
        const f = [...caj.querySelectorAll("a, button")].filter(x => x.offsetParent !== null && getComputedStyle(x).visibility !== "hidden"), i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
  }
  const an = $("anio"); if (an) an.textContent = new Date().getFullYear();
}
// ---- Museo (filtros y recorrido)
function museo() {
%(js)s
}
let ancla = "", primera = true;
function mostrar() {
  let k = decodeURIComponent(location.hash.slice(1)); if (!VISTAS[k]) k = "es-inicio";
  const v = VISTAS[k], l = k.slice(0, 2), otra = (l === "es" ? "gl" : "es") + k.slice(2);
  root.lang = l; root.dataset.lang = l;
  if (idioma !== l) {
    $("pvA").innerHTML = MARCO[l].a; $("pvZ").innerHTML = MARCO[l].z; idioma = l; $("pvAviso").textContent = AVISO[l];
    $("pvA").querySelectorAll("[data-i]").forEach(i => i.src = IMGS[i.dataset.i]); $("pvZ").querySelectorAll("[data-i]").forEach(i => i.src = IMGS[i.dataset.i]);
    marco();
  }
  $("pvEstilo").textContent = ESTILOS[v.e];
  $("contenido").innerHTML = v.b; $("contenido").querySelectorAll("[data-i]").forEach(i => i.src = IMGS[i.dataset.i]);
  document.title = v.t + " · vista previa";
  document.querySelectorAll(".idioma a[hreflang], a.pie-lang").forEach(a => { const d = a.getAttribute("hreflang") === l ? k : otra; a.href = "#" + d; a.dataset.r = d; });
  document.querySelectorAll(".nav > li > a").forEach(a => a.classList.toggle("activo", !!a.dataset.r && a.dataset.r.slice(3) === v.s));
  museo();
  const destino = ancla && document.getElementById(ancla); ancla = "";
  if (destino) { destino.scrollIntoView(); if (!primera) { destino.setAttribute("tabindex", "-1"); destino.focus({ preventScroll: true }); } }
  else { window.scrollTo(0, 0); const h = document.querySelector("main h1"); if (h && !primera) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }
  primera = false;
}
document.addEventListener("click", e => {
  const a = e.target.closest("a[data-r]"); if (!a) return;
  e.preventDefault(); ancla = a.dataset.a || "";
  if (decodeURIComponent(location.hash.slice(1)) === a.dataset.r || (!location.hash && a.dataset.r === "es-inicio")) mostrar(); else location.hash = a.dataset.r;
});
addEventListener("hashchange", mostrar);
mostrar();
</script>
</body>
</html>
"""
def js_obj(o): return json.dumps(o, ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
salida = PAGINA % {"estilos": js_obj(ESTILOS), "vistas": js_obj(vistas), "marco": js_obj(marco), "imgs": js_obj(DATOS), "js": js}
SALIDA.parent.mkdir(parents=True, exist_ok=True); SALIDA.write_text(salida, encoding="utf-8")
print(f"Vista previa: {len(vistas)} vistas ({len(ESTILOS)} juegos de estilos, {len(DATOS)} imágenes/fuentes), {len(salida) // 1024} KB → {SALIDA}")
