#!/usr/bin/env python3
"""Prueba sin conexión de la copia de las webs antiguas: estructura, índice, fechas y huellas."""
import csv
import hashlib
import json
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import copiar_web_antigua as copia  # noqa: E402

FOTO = "https://misericordiaviveiro.files.wordpress.com/2010/04/paso.jpg"


def falso(url):
    if url.startswith(copia.WP):
        return json.dumps({"posts": [{"title": "Sede", "date": "2026-03-05T10:00:00+01:00", "modified": "2026-03-06T10:00:00+01:00", "URL": "https://x/sede", "content": "<p>Sede</p>"}]}).encode()
    if url.startswith(copia.BLOG):
        if "start-index=1" not in url:
            return json.dumps({"feed": {}}).encode()
        e = {"title": {"$t": "=Procesión del Encuentro"}, "published": {"$t": "2010-04-02T12:00:00+02:00"}, "updated": {"$t": "2010-04-03T12:00:00+02:00"},
             "link": [{"rel": "alternate", "href": "https://x/encuentro"}], "content": {"$t": f'<img src="{FOTO}">'}}
        return json.dumps({"feed": {"entry": [e, e]}}).encode()
    return b"bytes-de-la-foto"


copia.leer = falso
with tempfile.TemporaryDirectory() as d:
    d = Path(d) / "copia"
    codigo = copia.main(d)
    filas = list(csv.DictReader(open(d / "INDICE.csv", encoding="utf-8-sig")))
    ficha = json.loads((d / "blog/2010/2010-04-02_procesion-del-encuentro/ficha.json").read_text(encoding="utf-8"))
    casos = [
        ("termina bien", codigo == 0),
        ("tres fichas en el índice, ordenadas por fecha", [f["publicada"][:4] for f in filas] == ["2010", "2010", "2026"]),
        ("títulos repetidos no se pisan", (d / "blog/2010/2010-04-02_procesion-del-encuentro-2/texto.html").is_file()),
        ("la ficha conserva fecha y procedencia", ficha["publicada"].startswith("2010-04-02") and ficha["url"] == "https://x/encuentro" and ficha["origen"] == "blog"),
        ("la foto está junto a su entrada con su huella", ficha["archivos"][0]["sha256"] == hashlib.sha256(b"bytes-de-la-foto").hexdigest()
         and (d / "blog/2010/2010-04-02_procesion-del-encuentro" / ficha["archivos"][0]["archivo"]).is_file()),
        ("el índice no admite fórmulas", filas[0]["titulo"].startswith("'=")),
    ]
for n, bien in casos:
    print(("✔ " if bien else "✘ ") + n)
sys.exit(0 if all(b for _, b in casos) else 1)
