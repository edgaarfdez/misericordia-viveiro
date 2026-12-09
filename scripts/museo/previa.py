#!/usr/bin/env python3
"""Vista previa del Museo Digital en UN solo archivo (sin servidor, sin red): abre index.html y se recorre todo el museo.

    node scripts/paginas.mjs && python3 scripts/empaquetar.py _site
    python3 scripts/museo/previa.py _site previa/index.html

Toma las páginas del museo ya generadas (es y gl) y las reúne como vistas de una sola página con rutas #es-titulares,
#gl-pieza-M-002… (solo letras, números y guiones, para que funcione dentro de un visor y con file://). Los enlaces a otras
partes de la web, que no forman parte de la vista previa, se muestran como texto. Lleva noindex. No es la web publicada.
"""
import json, re, sys
from pathlib import Path
from urllib.parse import urljoin

SITIO = Path(sys.argv[1]).resolve(); SALIDA = Path(sys.argv[2])
RAIZ = Path(__file__).resolve().parents[2]
BASE = "http://x/"

def clave(ruta):
    """museo/pieza/M-002/ → es-pieza-M-002 ; gl/museo/ → gl-museo"""
    gl = ruta.startswith("gl/"); r = ruta[3:] if gl else ruta
    if not r.startswith("museo/"): return None
    resto = [x for x in r[len("museo/"):].split("/") if x]
    return ("gl" if gl else "es") + "-" + "-".join(resto or ["museo"])

paginas = {}
for idx in sorted(SITIO.glob("**/index.html")):
    ruta = str(idx.parent.relative_to(SITIO)) + "/"
    if clave(ruta): paginas[ruta] = idx.read_text(encoding="utf-8")

vistas, titulos = {}, {}
for ruta, h in paginas.items():
    cuerpo = re.search(r'<main id="contenido"[^>]*><div class="mu-in">(.*)</div>\s*</main>', h, re.S).group(1)
    gl = ruta.startswith("gl/")
    def enlace(m):
        tag, href = m.group(0), m.group(2)
        if href.startswith("https://"): return tag.replace("<a ", '<a target="_blank" ', 1)
        destino = urljoin(BASE + ruta, href); ancla = ""
        if "#" in destino: destino, ancla = destino.split("#", 1)
        destino = destino.split("?")[0][len(BASE):]
        if destino in ("", "gl/"): destino = "gl/museo/" if gl else "museo/"   # «Inicio» lleva a la portada del museo
        k = clave(destino) if destino in paginas else None
        if not k: return None
        return re.sub(r'href="[^"]*"', f'href="#{k}" data-r="{k}"' + (f' data-a="{ancla}"' if ancla else ""), tag, count=1)
    def cambia(m):
        r = enlace(m)
        return r if r is not None else "<!--fuera-->" + m.group(0)
    cuerpo = re.sub(r'<a\b([^>]*?)href="([^"]*)"([^>]*)>', cambia, cuerpo)
    # Lo que apunta fuera de la vista previa pasa a texto: <!--fuera--><a …>…</a> → <span class="pv-fuera">…</span>
    cuerpo = re.sub(r'<!--fuera--><a\b[^>]*>(.*?)</a>', r'<span class="pv-fuera">\1</span>', cuerpo, flags=re.S)
    cuerpo = re.sub(r'<p class="mu-acciones">\s*</p>', "", cuerpo)
    k = clave(ruta); vistas[k] = cuerpo
    titulos[k] = re.search(r"<title>([^<]*)</title>", h).group(1).replace("&amp;", "&")

css = (RAIZ / "secciones/museo.css").read_text(encoding="utf-8")
js = (RAIZ / "secciones/museo.js").read_text(encoding="utf-8")
# La vista previa no toca la dirección ni el selector de idioma de la web: filtros solo en memoria
a = js.index("// El selector de idioma"); b = js.index("const contar")
js = js[:a] + "const direccion = () => {};\n" + js[b:]
assert "location.search" in js
js = js.replace("new URLSearchParams(location.search)", 'new URLSearchParams("")')
assert "location.pathname" not in js

PAGINA = """<!DOCTYPE html>
<html lang="es" data-lang="es">
<head>
<meta charset="utf-8">
<title>Museo Digital de la Misericordia · vista previa</title>
<meta name="claude:search" content="Vista previa privada de un museo digital sobre la Cofradía de la Misericordia de Viveiro: siete salas, catálogo con buscador, cronología, cinco recorridos temáticos y esquema del cortejo, en castellano y gallego. Es una maqueta navegable de revisión, no la web oficial.">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
%(css)s
body.museo{margin:0}
.pv-aviso{background:#2b1a1a;color:#f1d7bd;border-bottom:1px solid #6d4a43;padding:8px 20px;font-size:14.5px;line-height:1.4;text-align:center}
.pv-cab{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;max-width:1280px;margin:0 auto;padding:18px 64px 4px}
.pv-marca{display:flex;flex-direction:column;line-height:1.15}
.pv-marca small{font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:#d9776f}
.pv-marca a{font:400 28px Georgia,serif;color:#f4eee5;text-decoration:none}
.pv-idioma{display:flex;border:1px solid #88736a;border-radius:99px;overflow:hidden}
.pv-idioma a{display:inline-flex;align-items:center;justify-content:center;min-width:52px;min-height:44px;color:#f4eee5;text-decoration:none;font-weight:700;font-size:15px}
.pv-idioma a[aria-current=true]{background:#8e1d22}
.pv-fuera{color:#cbb6a9}
.pv-pie{max-width:1280px;margin:0 auto;padding:24px 64px 56px;border-top:1px solid #57443e;font-size:15px;color:#cbb6a9}
.pv-pie p{margin:0;max-width:75ch}
.pv-saltar{position:absolute;left:-999px;top:0;background:#f4eee5;color:#141010;padding:10px 16px;z-index:9}.pv-saltar:focus{left:8px;top:8px}
@media (max-width:960px){.pv-cab,.pv-pie{padding-left:32px;padding-right:32px}}
@media (max-width:760px){.pv-cab,.pv-pie{padding-left:20px;padding-right:20px}.pv-marca a{font-size:23px}}
</style>
</head>
<body class="museo">
<a class="pv-saltar" href="#contenido" data-foco>Saltar al contenido</a>
<div class="pv-aviso" role="note">Vista previa privada para revisión. No es la web oficial ni está publicada. Los enlaces a otras partes de la web se muestran como texto.</div>
<header class="pv-cab"><div class="pv-marca"><small>Cofradía de la Misericordia · Viveiro</small><a href="#es-museo" data-r="es-museo" id="pvMarca">Museo Digital</a></div>
<nav class="pv-idioma" aria-label="Idioma · Lingua"><a href="#es-museo" data-r="es-museo" id="pvEs" lang="es" hreflang="es">ES</a><a href="#gl-museo" data-r="gl-museo" id="pvGl" lang="gl" hreflang="gl">GL</a></nav></header>
<main id="contenido" tabindex="-1" class="mu"><div class="mu-in" id="vista"></div></main>
<footer class="pv-pie"><p id="pvPie"></p></footer>
<script>
"use strict";
document.documentElement.classList.add("js");
const VISTAS = %(vistas)s;
const TITULOS = %(titulos)s;
const $ = id => document.getElementById(id);
const PIE = { es: "Vista previa del Museo Digital de la Misericordia de Viveiro. Fotografías y facsímiles: ninguno; el museo solo muestra textos y láminas propias.", gl: "Vista previa do Museo Dixital da Misericordia de Viveiro. Fotografías e facsímiles: ningún; o museo só mostra textos e láminas propias." };
function iniciar() {
%(js)s
}
let ancla = "", primera = true;
function mostrar() {
  let k = decodeURIComponent(location.hash.slice(1)); if (!VISTAS[k]) k = "es-museo";
  const l = k.slice(0, 2), otra = (l === "es" ? "gl" : "es") + k.slice(2);
  document.documentElement.lang = l; document.documentElement.dataset.lang = l;
  $("vista").innerHTML = VISTAS[k]; document.title = TITULOS[k] + " · vista previa";
  $("pvEs").href = "#" + (l === "es" ? k : otra); $("pvEs").dataset.r = l === "es" ? k : otra;
  $("pvGl").href = "#" + (l === "gl" ? k : otra); $("pvGl").dataset.r = l === "gl" ? k : otra;
  $("pvEs").setAttribute("aria-current", l === "es"); $("pvGl").setAttribute("aria-current", l === "gl");
  $("pvMarca").href = "#" + l + "-museo"; $("pvMarca").dataset.r = l + "-museo"; $("pvMarca").textContent = l === "es" ? "Museo Digital" : "Museo Dixital";
  $("pvPie").textContent = PIE[l];
  iniciar();
  const destino = ancla && document.getElementById(ancla); ancla = "";
  // El foco solo se mueve tras una navegación del visitante (al abrir, el navegador no lo permite)
  if (destino) { destino.scrollIntoView(); if (!primera) { destino.setAttribute("tabindex", "-1"); destino.focus({ preventScroll: true }); } }
  else { window.scrollTo(0, 0); const h = document.querySelector("h1"); if (h && !primera) h.focus({ preventScroll: true }); }
  primera = false;
}
document.addEventListener("click", e => {
  const a = e.target.closest("a[data-r]"); if (!a) return;
  e.preventDefault(); ancla = a.dataset.a || "";
  if (decodeURIComponent(location.hash.slice(1)) === a.dataset.r || (!location.hash && a.dataset.r === "es-museo")) mostrar(); else location.hash = a.dataset.r;
});
addEventListener("hashchange", mostrar);
mostrar();
</script>
</body>
</html>
"""
def js_obj(o): return json.dumps(o, ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
salida = PAGINA % {"css": css, "vistas": js_obj(vistas), "titulos": js_obj(titulos), "js": js}
SALIDA.parent.mkdir(parents=True, exist_ok=True); SALIDA.write_text(salida, encoding="utf-8")
print(f"Vista previa: {len(vistas)} vistas, {len(salida) // 1024} KB → {SALIDA}")
