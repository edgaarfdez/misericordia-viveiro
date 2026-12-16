#!/usr/bin/env python3
"""Pruebas sin conexión de la copia de las webs antiguas: estructura, fechas, huellas y contraste de recuentos."""
import csv
import hashlib
import json
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import copiar_web_antigua as copia  # noqa: E402

GRANDE = "https://1.bp.blogspot.com/a/s0/paso.jpg"
AJENA = "http://fotos.example.com/cristo?id=3"
CARTEL = "http://example.org/cartel.pdf"
ROTA = "http://example.org/perdida.jpg"
JPG, PDF = b"\xff\xd8\xffdatos", b"%PDF-1.4 datos"
HTML = (f'<a href="https://1.bp.blogspot.com/a/s1600/paso.jpg"><img src="https://1.bp.blogspot.com/a/s320/paso.jpg"></a>'
        f'<img src="{AJENA}"><a href="{CARTEL}">cartel</a><img src="{ROTA}"><a href="{copia.WEB_BLOG}/2010/otra.html">otra</a>'
        '<iframe src="https://www.youtube.com/embed/x"></iframe>')


def red(total="2", en_mapa=()):
    def falso(url):
        if url.startswith(copia.WP_MEDIOS):
            return json.dumps({"found": 1, "media": [{"URL": CARTEL}]}).encode()
        if url.startswith(copia.WP):
            return json.dumps({"found": 1, "posts": [{"title": "Sede", "date": "2026-03-05T10:00:00+01:00", "modified": "2026-03-06T10:00:00+01:00", "URL": "https://x/sede", "content": "<p>Sede</p>"}]}).encode()
        if url.startswith(copia.BLOG):
            if "start-index=1&" not in url + "&":
                return json.dumps({"feed": {}}).encode()
            def e(n, contenido):
                return {"title": {"$t": "=Procesión del Encuentro"}, "published": {"$t": "2010-04-02T12:00:00+02:00"}, "updated": {"$t": "2010-04-03T12:00:00+02:00"},
                        "link": [{"rel": "alternate", "href": f"{copia.WEB_BLOG}/2010/e{n}.html"}], "content": {"$t": contenido}}
            return json.dumps({"feed": {"openSearch$totalResults": {"$t": total}, "entry": [e(1, HTML), e(2, "")]}}).encode()
        if url.startswith(copia.BLOG_PAGINAS):
            return json.dumps({"feed": {}}).encode()
        if url in copia.MAPAS:
            return ("<urlset>" + "".join(f"<loc>{u}</loc>" for u in en_mapa) + "</urlset>").encode()
        if url == ROTA:
            return b"<!DOCTYPE html><title>404</title>"
        if url in (GRANDE, AJENA):
            return JPG
        if url == CARTEL:
            return PDF
        raise AssertionError("descarga no esperada: " + url)
    return falso


os.environ.pop("GITHUB_ACTIONS", None)   # las ejecuciones simuladas no deben dejar anotaciones
casos = []
with tempfile.TemporaryDirectory() as d:
    d = Path(d) / "copia"
    copia.leer = red(en_mapa=[copia.WEB_BLOG + "/2010/e1.html"])
    codigo = copia.main(d)
    filas = list(csv.DictReader(open(d / "INDICE.csv", encoding="utf-8-sig")))
    carpeta = d / "blog/2010/2010-04-02_procesion-del-encuentro"
    ficha = json.loads((carpeta / "ficha.json").read_text(encoding="utf-8"))
    origenes = [a["origen"] for a in ficha["archivos"]]
    casos += [
        ("termina bien", codigo == 0),
        ("tres fichas en el índice, ordenadas por fecha", [f["publicada"][:4] for f in filas] == ["2010", "2010", "2026"]),
        ("títulos repetidos no se pisan", (d / "blog/2010/2010-04-02_procesion-del-encuentro-2/texto.html").is_file()),
        ("conserva fecha y procedencia", ficha["publicada"].startswith("2010-04-02") and ficha["origen"] == "blog"),
        ("foto a tamaño original una sola vez, imagen ajena y documento", sorted(origenes) == sorted([GRANDE, AJENA, CARTEL])),
        ("huellas correctas", all(hashlib.sha256((carpeta / a["archivo"]).read_bytes()).hexdigest() == a["sha256"] for a in ficha["archivos"])),
        ("lo que no se puede recuperar queda anotado", ROTA in (d / "NO-RECUPERADOS.csv").read_text(encoding="utf-8-sig")),
        ("los vídeos incrustados quedan anotados", "youtube" in (d / "INCRUSTADOS.csv").read_text(encoding="utf-8-sig")),
        ("biblioteca de WordPress copiada", len(list((d / "biblioteca-wordpress").iterdir())) == 1),
        ("el índice no admite fórmulas", filas[0]["titulo"].startswith("'=")),
    ]
for nombre, kw in [("falta una entrada respecto al total: error", {"total": "3"}), ("falta una dirección del mapa del sitio: error", {"en_mapa": [copia.WEB_BLOG + "/2011/no.html"]})]:
    with tempfile.TemporaryDirectory() as d:
        copia.leer = red(**kw)
        casos.append((nombre, copia.main(Path(d) / "c") == 1))
for n, bien in casos:
    print(("✔ " if bien else "✘ ") + n)
sys.exit(0 if all(b for _, b in casos) else 1)
