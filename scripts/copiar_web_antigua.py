#!/usr/bin/env python3
"""Copia de seguridad verificada de las dos webs anteriores de la Cofradía: WordPress y el blog de Blogspot.

    python3 scripts/copiar_web_antigua.py carpeta_de_salida

Solo lee contenido público. Guarda entradas y páginas (con sus fechas), todas las imágenes y documentos que
contienen y la biblioteca de medios pública de WordPress; después contrasta los recuentos con lo que declara
cada origen (total del canal, mapa del sitio y total de la API). Sale con error si falta alguna publicación.
Los archivos que el origen ya no sirve y los vídeos incrustados quedan listados para revisarlos a mano.
No sustituye a la exportación de WordPress (Herramientas → Exportar), la única que incluye los borradores.
"""
import csv
import hashlib
import json
import os
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
from html import unescape
from pathlib import Path

WP_SITIO = "https://public-api.wordpress.com/rest/v1.1/sites/misericordiaviveiro.wordpress.com/"
WP = WP_SITIO + "posts/"
WP_MEDIOS = WP_SITIO + "media/"
WEB_BLOG = "https://misericordiaviveiro.blogspot.com"
BLOG = WEB_BLOG + "/feeds/posts/default"
BLOG_PAGINAS = WEB_BLOG + "/feeds/pages/default"
MAPAS = [WEB_BLOG + "/sitemap.xml", WEB_BLOG + "/sitemap-pages.xml"]
DOCUMENTO = re.compile(r"\.(jpe?g|png|gif|webp|bmp|tiff?|pdf|docx?|xlsx?|pptx?|odt|mp3|mp4|mov|zip)$", re.I)
GOOGLE_FOTOS = ("bp.blogspot.com", "googleusercontent.com", "ggpht.com")
FIRMAS = [(b"\xff\xd8\xff", ".jpg"), (b"\x89PNG", ".png"), (b"GIF8", ".gif"), (b"%PDF", ".pdf"), (b"BM", ".bmp"),
          (b"II*\x00", ".tif"), (b"MM\x00*", ".tif"), (b"PK\x03\x04", ".zip"), (b"\xd0\xcf\x11\xe0", ".doc"), (b"ID3", ".mp3")]


def leer(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (copia-historica)"}), timeout=60) as r:
        return r.read()


def tipo(datos, url):
    """Extensión según el contenido real; None si lo recibido es una página HTML o está vacío."""
    if not datos or datos[:300].lstrip().lower().startswith((b"<!doctype html", b"<html")):
        return None
    for firma, ext in FIRMAS:
        if datos.startswith(firma):
            m = DOCUMENTO.search(urllib.parse.urlparse(url).path)
            return m[0].lower() if ext in (".zip", ".doc") and m else ext
    if datos[8:12] == b"WEBP":
        return ".webp"
    if datos[4:8] == b"ftyp":
        return ".mp4"
    m = DOCUMENTO.search(urllib.parse.urlparse(url).path)
    return m[0].lower() if m else ".bin"


def original(u):
    """La dirección del archivo a su tamaño original."""
    u = unescape(u).split("#")[0].strip()
    if u.startswith("//"):
        u = "https:" + u
    host = urllib.parse.urlparse(u).hostname or ""
    if host.endswith(GOOGLE_FOTOS):
        u = re.sub(r"/(s\d+|w\d+-h\d+)(-[a-z0-9-]+)?/(?=[^/]*$)", "/s0/", u)
        u = re.sub(r"=(s\d+|w\d+(-h\d+)?)(-[a-z0-9-]+)*$", "=s0", u)
    elif host.endswith(("wordpress.com", "wp.com")):
        u = u.split("?")[0]
    return u


def enlaces(contenido):
    """Toda imagen mostrada y todo documento o foto enlazado, venga del servidor que venga."""
    imagenes = re.findall(r"""<img\b[^>]*?\ssrc=["']([^"']+)["']""", contenido, re.I)
    otros = re.findall(r"""(?:href|data-orig-file|<source[^>]*?\ssrc|<video[^>]*?\ssrc|<audio[^>]*?\ssrc)\s*=\s*["']([^"']+)["']""", contenido, re.I)
    vistos = []
    for u, es_imagen in [(x, True) for x in imagenes] + [(x, False) for x in otros]:
        u = original(u)
        if urllib.parse.urlparse(u).scheme in ("http", "https") and (es_imagen or DOCUMENTO.search(urllib.parse.urlparse(u).path)):
            vistos.append(u)
    return list(dict.fromkeys(vistos))


def incrustados(contenido):
    return [unescape(u) for u in re.findall(r"""<(?:iframe|embed|object)\b[^>]*?\s(?:src|data)=["']([^"']+)["']""", contenido, re.I)]


def canal(base):
    """Todas las entradas de un canal de Blogger y el total que declara."""
    lista, inicio, total = [], 1, 0
    while True:
        feed = json.loads(leer(f"{base}?alt=json&max-results=150&start-index={inicio}"))["feed"]
        total = max(total, int(feed.get("openSearch$totalResults", {}).get("$t", 0)))
        lote = feed.get("entry", [])
        if not lote:
            return lista, total
        for e in lote:
            lista.append({"titulo": e["title"]["$t"], "publicada": e["published"]["$t"], "actualizada": e["updated"]["$t"],
                          "url": next((x["href"] for x in e["link"] if x["rel"] == "alternate"), ""),
                          "contenido": e.get("content", e.get("summary", {})).get("$t", "")})
        inicio += len(lote)


def api_wp(base, clave, extra=""):
    lista, total = [], 0
    while True:
        r = json.loads(leer(f"{base}?number=100&offset={len(lista)}{extra}"))
        total = r.get("found", total)
        lote = r.get(clave, [])
        lista += lote
        if not lote or len(lista) >= total:
            return lista, total


def mapa(url, vistos=None):
    xml = leer(url).decode("utf-8", "replace")
    locs = [unescape(x) for x in re.findall(r"<loc>\s*([^<]+?)\s*</loc>", xml)]
    if "<sitemapindex" in xml:
        return [u for sub in locs for u in mapa(sub)]
    return locs


def slug(texto):
    t = unicodedata.normalize("NFKD", unescape(texto)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:60] or "sin-titulo"


def tabla(ruta, cabecera, filas):
    with open(ruta, "w", newline="", encoding="utf-8-sig") as sal:
        w = csv.writer(sal)
        w.writerow(cabecera)
        # Un texto que empiece por =+-@ se ejecutaría como fórmula al abrir la tabla en una hoja de cálculo
        w.writerows([[("'" + c) if isinstance(c, str) and c[:1] in "=+-@" else c for c in fila] for fila in filas])


def main(destino):
    destino = Path(destino)
    destino.mkdir(parents=True, exist_ok=True)
    entradas, total_blog = canal(BLOG)
    paginas_blog, total_paginas = canal(BLOG_PAGINAS)
    wordpress, total_wp = api_wp(WP, "posts", "&type=any")
    avisos, errores = [], []
    try:
        biblioteca, total_medios = api_wp(WP_MEDIOS, "media")
    except Exception as e:
        biblioteca, total_medios = [], None
        avisos.append(f"la biblioteca de medios de WordPress no se puede leer sin sesión ({e}): usar Herramientas → Exportar")
    for nombre, datos in [("blog.json", entradas), ("blog-paginas.json", paginas_blog), ("wordpress.json", wordpress), ("wordpress-medios.json", biblioteca)]:
        (destino / nombre).write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding="utf-8")

    fichas = [{"origen": "blog", **e} for e in entradas] + [{"origen": "blog-paginas", **e} for e in paginas_blog] + [
        {"origen": "wordpress", "titulo": p.get("title", ""), "publicada": p.get("date", ""), "actualizada": p.get("modified", ""),
         "url": p.get("URL", ""), "contenido": p.get("content", "")} for p in wordpress]
    cache, perdidos, embebidos, filas, usadas = {}, [], [], [], set()

    def bajar(u):
        if u not in cache:
            try:
                datos = leer(u)
                ext = tipo(datos, u)
                cache[u] = (hashlib.sha256(datos).hexdigest()[:20] + ext, datos) if ext else "el origen devuelve una página, no el archivo"
            except Exception as e:
                cache[u] = str(e)
        return cache[u]

    def guardar(carpeta, u, ficha_url):
        r = bajar(u)
        if isinstance(r, str):
            perdidos.append([ficha_url, u, r])
            return None
        nombre, datos = r
        (carpeta / nombre).write_bytes(datos)
        return {"archivo": nombre, "origen": u, "sha256": hashlib.sha256(datos).hexdigest()}

    for f in sorted(fichas, key=lambda f: (f["publicada"], f["url"])):
        base = f'{f["origen"]}/{f["publicada"][:4]}/{f["publicada"][:10]}_{slug(f["titulo"])}'
        ruta, n = base, 2
        while ruta in usadas:
            ruta, n = f"{base}-{n}", n + 1
        usadas.add(ruta)
        carpeta = destino / ruta
        carpeta.mkdir(parents=True)
        archivos = [a for a in (guardar(carpeta, u, f["url"]) for u in enlaces(f["contenido"])) if a]
        embebidos += [[f["url"], u] for u in incrustados(f["contenido"])]
        (carpeta / "texto.html").write_text(f'<!doctype html><meta charset="utf-8"><title>{f["titulo"]}</title>\n{f["contenido"]}\n', encoding="utf-8")
        ficha = {k: v for k, v in f.items() if k != "contenido"}
        (carpeta / "ficha.json").write_text(json.dumps({**ficha, "archivos": archivos}, ensure_ascii=False, indent=1), encoding="utf-8")
        filas.append([f["publicada"], f["actualizada"], f["origen"], unescape(f["titulo"]), f["url"], ruta, len(archivos)])

    (destino / "biblioteca-wordpress").mkdir(exist_ok=True)
    en_biblioteca = sum(1 for m in biblioteca if guardar(destino / "biblioteca-wordpress", original(m.get("URL", "")), "biblioteca"))

    tabla(destino / "INDICE.csv", ["publicada", "actualizada", "origen", "titulo", "url_original", "carpeta", "archivos"], filas)
    tabla(destino / "NO-RECUPERADOS.csv", ["publicacion", "archivo", "motivo"], perdidos)
    tabla(destino / "INCRUSTADOS.csv", ["publicacion", "contenido_externo"], embebidos)

    # Contraste con los orígenes: ninguna publicación puede faltar
    for nombre, obtenido, declarado in [("entradas del blog", len({e["url"] for e in entradas}), total_blog),
                                        ("páginas del blog", len(paginas_blog), total_paginas),
                                        ("entradas y páginas de WordPress", len(wordpress), total_wp)]:
        if obtenido != declarado:
            errores.append(f"{nombre}: copiadas {obtenido} de {declarado}")
    camino = lambda u: urllib.parse.urlparse(u).path
    copiadas = {camino(f["url"]) for f in fichas if f["origen"].startswith("blog")}
    for url in MAPAS:
        try:
            faltan = [u for u in mapa(url) if camino(u) not in copiadas and camino(u) not in ("", "/")]
            if faltan:
                errores.append(f"{len(faltan)} direcciones del mapa del sitio sin copia, p. ej. {faltan[0]}")
        except Exception as e:
            avisos.append(f"mapa del sitio no disponible ({url}): {e}")
    if total_medios is not None and en_biblioteca != total_medios:
        avisos.append(f"biblioteca de WordPress: {en_biblioteca} de {total_medios} archivos")
    if perdidos:
        avisos.append(f"{len(perdidos)} archivos que el origen no sirve (ver NO-RECUPERADOS.csv)")

    fechas = sorted(e["publicada"][:10] for e in entradas)
    guardados = [p for p in destino.rglob("*") if p.is_file() and p.parent != destino and p.name not in ("texto.html", "ficha.json")]
    resumen = [f"Blog: {len(entradas)} entradas de {total_blog} ({fechas[0] if fechas else '-'} a {fechas[-1] if fechas else '-'}) y {len(paginas_blog)} páginas",
               f"WordPress: {len(wordpress)} de {total_wp} entradas y páginas; biblioteca {en_biblioteca} de {'?' if total_medios is None else total_medios}",
               f"Archivos guardados: {len(guardados)} ({len({p.name for p in guardados})} distintos) · no recuperados: {len(perdidos)} · contenidos incrustados: {len(embebidos)}"]
    (destino / "RESUMEN.txt").write_text("\n".join(resumen + [f"AVISO: {a}" for a in avisos] + [f"FALTA: {e}" for e in errores]) + "\n", encoding="utf-8")
    print((destino / "RESUMEN.txt").read_text(encoding="utf-8"))
    if os.environ.get("GITHUB_ACTIONS"):
        print("::notice::" + " · ".join(resumen))
        for a in avisos:
            print("::warning::" + a.replace("\n", " "))
        for pub, u, motivo in perdidos[:10]:
            print(f"::warning::no recuperado: {u} (en {pub}): {motivo[:80]}".replace("\n", " "))
        for e in errores:
            print("::error::" + e.replace("\n", " "))
    return 1 if errores or not entradas or not wordpress else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
