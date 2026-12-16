#!/usr/bin/env python3
"""Copia de seguridad de las dos webs anteriores de la Cofradía: WordPress y el blog de Blogspot.

    python3 scripts/copiar_web_antigua.py carpeta_de_salida

Solo lee contenido público. Guarda páginas y entradas (con sus fechas), y las fotos y documentos que enlazan,
en el mayor tamaño disponible. No sustituye a la exportación de WordPress (Herramientas → Exportar), que es
la única que incluye borradores y la biblioteca de medios completa.
"""
import csv
import hashlib
import json
import os
import re
import shutil
import sys
import unicodedata
import urllib.parse
import urllib.request
from html import unescape
from pathlib import Path

WP = "https://public-api.wordpress.com/rest/v1.1/sites/misericordiaviveiro.wordpress.com/posts/"
BLOG = "https://misericordiaviveiro.blogspot.com/feeds/posts/default"
HOSTS_MEDIOS = ("wordpress.com", "wp.com", "bp.blogspot.com", "blogger.googleusercontent.com", "googleusercontent.com")
ARCHIVO = re.compile(r"\.(jpe?g|png|gif|webp|pdf|docx?|mp3|mp4)$", re.I)


def leer(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "copia-historica"}), timeout=60) as r:
        return r.read()


def enlaces(contenido):
    for u in re.findall(r"""(?:src|href|data-orig-file)=["']([^"']+)["']""", contenido):
        u = unescape(u).split("#")[0]
        p = urllib.parse.urlparse(u)
        if p.scheme not in ("http", "https") or not (p.hostname or "").endswith(HOSTS_MEDIOS):
            continue
        if "blogspot" in p.hostname or "googleusercontent" in p.hostname:
            yield re.sub(r"/(s\d+|w\d+-h\d+)(-[a-z0-9-]+)?/", "/s0/", u)   # tamaño original
        elif ARCHIVO.search(p.path):
            yield u.split("?")[0]


def slug(texto):
    t = unicodedata.normalize("NFKD", unescape(texto)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:60] or "sin-titulo"


def ordenar(destino, fichas, medios):
    """Una carpeta por entrada (año/fecha_título) con su HTML, su ficha y sus archivos, y un índice en CSV."""
    filas, usadas = [], set()
    for f in sorted(fichas, key=lambda f: (f["publicada"], f["url"])):
        base = f'{f["origen"]}/{f["publicada"][:4]}/{f["publicada"][:10]}_{slug(f["titulo"])}'
        ruta, n = base, 2
        while ruta in usadas:
            ruta, n = f"{base}-{n}", n + 1
        usadas.add(ruta)
        carpeta = destino / ruta
        carpeta.mkdir(parents=True)
        archivos = []
        for u in dict.fromkeys(enlaces(f["contenido"])):
            if medios.get(u):
                datos = (destino / "medios" / medios[u]).read_bytes()
                (carpeta / medios[u]).write_bytes(datos)
                archivos.append({"archivo": medios[u], "origen": u, "sha256": hashlib.sha256(datos).hexdigest()})
        (carpeta / "texto.html").write_text(f'<!doctype html><meta charset="utf-8"><title>{f["titulo"]}</title>\n{f["contenido"]}\n', encoding="utf-8")
        ficha = {k: v for k, v in f.items() if k != "contenido"}
        (carpeta / "ficha.json").write_text(json.dumps({**ficha, "archivos": archivos}, ensure_ascii=False, indent=1), encoding="utf-8")
        filas.append([f["publicada"], f["actualizada"], f["origen"], unescape(f["titulo"]), f["url"], ruta, len(archivos)])
    with open(destino / "INDICE.csv", "w", newline="", encoding="utf-8-sig") as sal:
        w = csv.writer(sal)
        w.writerow(["publicada", "actualizada", "origen", "titulo", "url_original", "carpeta", "archivos"])
        # Un título que empiece por =+-@ se ejecutaría como fórmula al abrir el índice en una hoja de cálculo
        w.writerows([[("'" + c) if isinstance(c, str) and c[:1] in "=+-@" else c for c in fila] for fila in filas])


def main(destino):
    destino = Path(destino)
    (destino / "medios").mkdir(parents=True, exist_ok=True)
    paginas = json.loads(leer(WP + "?type=any&number=100"))["posts"]
    entradas, inicio = [], 1
    while True:
        feed = json.loads(leer(f"{BLOG}?alt=json&max-results=150&start-index={inicio}"))["feed"]
        lote = feed.get("entry", [])
        if not lote:
            break
        for e in lote:
            entradas.append({"titulo": e["title"]["$t"], "publicada": e["published"]["$t"], "actualizada": e["updated"]["$t"],
                             "url": next((x["href"] for x in e["link"] if x["rel"] == "alternate"), ""),
                             "contenido": e.get("content", e.get("summary", {})).get("$t", "")})
        inicio += len(lote)
    (destino / "wordpress.json").write_text(json.dumps(paginas, ensure_ascii=False, indent=1), encoding="utf-8")
    (destino / "blog.json").write_text(json.dumps(entradas, ensure_ascii=False, indent=1), encoding="utf-8")
    medios, fallos = {}, []
    for contenido in [p.get("content", "") for p in paginas] + [e["contenido"] for e in entradas]:
        for u in enlaces(contenido):
            if u in medios:
                continue
            try:
                datos = leer(u)
                ext = (ARCHIVO.search(urllib.parse.urlparse(u).path) or [".bin"])[0].lower()
                medios[u] = hashlib.sha256(datos).hexdigest()[:20] + ext
                (destino / "medios" / medios[u]).write_bytes(datos)
            except Exception as e:
                medios[u] = None
                fallos.append(f"{u}: {e}")
    (destino / "medios.json").write_text(json.dumps(medios, ensure_ascii=False, indent=1), encoding="utf-8")
    fichas = [{"origen": "blog", **e} for e in entradas] + [
        {"origen": "wordpress", "titulo": p.get("title", ""), "publicada": p.get("date", ""), "actualizada": p.get("modified", ""),
         "url": p.get("URL", ""), "contenido": p.get("content", "")} for p in paginas]
    ordenar(destino, fichas, medios)
    shutil.rmtree(destino / "medios")   # cada archivo ya está junto a su entrada (y su origen en ficha.json)
    fechas = sorted(e["publicada"][:10] for e in entradas)
    resumen = (f"WordPress: {len(paginas)} páginas y entradas\nBlog: {len(entradas)} entradas"
               f" ({fechas[0] if fechas else '-'} a {fechas[-1] if fechas else '-'})\n"
               f"Archivos descargados: {sum(1 for v in medios.values() if v)}\nNo descargados: {len(fallos)}\n")
    (destino / "RESUMEN.txt").write_text(resumen + "\n".join(fallos) + "\n", encoding="utf-8")
    print(resumen)
    if os.environ.get("GITHUB_ACTIONS"):
        print("::notice::" + resumen.strip().replace("\n", " · "))
    return 0 if paginas and entradas else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
