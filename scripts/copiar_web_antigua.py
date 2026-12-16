#!/usr/bin/env python3
"""Copia de seguridad de las dos webs anteriores de la Cofradía: WordPress y el blog de Blogspot.

    python3 scripts/copiar_web_antigua.py carpeta_de_salida

Solo lee contenido público. Guarda páginas y entradas (con sus fechas), y las fotos y documentos que enlazan,
en el mayor tamaño disponible. No sustituye a la exportación de WordPress (Herramientas → Exportar), que es
la única que incluye borradores y la biblioteca de medios completa.
"""
import hashlib
import json
import re
import sys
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
    fechas = sorted(e["publicada"][:10] for e in entradas)
    resumen = (f"WordPress: {len(paginas)} páginas y entradas\nBlog: {len(entradas)} entradas"
               f" ({fechas[0] if fechas else '-'} a {fechas[-1] if fechas else '-'})\n"
               f"Archivos descargados: {sum(1 for v in medios.values() if v)}\nNo descargados: {len(fallos)}\n")
    (destino / "RESUMEN.txt").write_text(resumen + "\n".join(fallos) + "\n", encoding="utf-8")
    print(resumen)
    return 0 if paginas and entradas else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
