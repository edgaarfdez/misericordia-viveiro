#!/usr/bin/env python3
"""Importa las entradas del blog histórico de la Cofradía al inventario PRIVADO (fuera del repositorio).

    python3 scripts/archivo/importar_blogger.py --descargar            # feed oficial de Blogger, por páginas
    python3 scripts/archivo/importar_blogger.py --feed-json pag*.json  # páginas del feed ya descargadas (alt=json)
    python3 scripts/archivo/importar_blogger.py --lotes carpeta/       # listados «fecha ¦ título ¦ url ¦ foto ¦ resumen»

- Idempotente: cada entrada se identifica por su dirección original (año-mes-nombre); repetir la importación
  actualiza los datos de origen y nunca crea una segunda copia ni toca las decisiones editoriales.
- Reanudable: --descargar guarda cada página del feed en crudo/ y el punto por el que va (estado_descarga.json).
- Prudente con el servidor: una petición cada --pausa segundos (2 por defecto), solo el feed público oficial.
- Todo el HTML se limpia (sin scripts, iframes, estilos, formularios ni manejadores de eventos). Las fotos solo se
  registran: no se descargan ni se publican (su uso requiere autorización).
- Deja un informe de la importación (informe_importacion.json) con errores, avisos y recuento por años.
No establece ninguna sincronización permanente: se ejecuta a mano cuando se decida.
"""
import argparse, json, re, sys, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import BLOG, FUENTE_BLOG, privado, normalizar_url, id_de_url, fecha_valida, limpiar_html, leer_json, escribir_json, plano

FEED = f"https://{BLOG}/feeds/posts/default?alt=json&max-results={{n}}&start-index={{i}}"


def registro_base(url, publicado, titulo, actualizado=None):
    return {"id": id_de_url(url), "url": normalizar_url(url), "fuente": FUENTE_BLOG, "publicado": publicado,
            "actualizado_origen": actualizado, "titulo_original": titulo, "idioma_original": "es"}


def desde_feed(pagina: dict, errores: list) -> list:
    salida = []
    for e in pagina.get("feed", {}).get("entry", []) or []:
        try:
            url = next(l["href"] for l in e.get("link", []) if l.get("rel") == "alternate")
            r = registro_base(url, e["published"]["$t"], e.get("title", {}).get("$t", ""), e.get("updated", {}).get("$t"))
            contenido = (e.get("content") or e.get("summary") or {}).get("$t", "")
            limpio = limpiar_html(contenido)
            r.update({"texto_disponible": bool(limpio["texto"]), "palabras": len(limpio["texto"].split()),
                      "html_limpio": limpio["html"], "imagenes": limpio["imagenes"], "enlaces": limpio["enlaces"],
                      "quitado": limpio["quitado"], "categorias_origen": [c["term"] for c in e.get("category", [])],
                      "autor_origen": ((e.get("author") or [{}])[0].get("name") or {}).get("$t"),
                      "fotos": len(limpio["imagenes"]) or (1 if e.get("media$thumbnail") else 0), "nivel": "completo"})
            salida.append(r)
        except Exception as ex:   # una entrada rara no detiene la importación
            errores.append(f"entrada del feed ilegible: {ex!r}")
    return salida


def desde_lotes(carpeta: Path, errores: list) -> list:
    salida = []
    for f in sorted(carpeta.glob("*.txt")):
        for n, linea in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if not linea.strip():
                continue
            c = [x.strip() for x in linea.split(" ¦ ")]
            if len(c) != 6:
                errores.append(f"{f.name}:{n}: {len(c)} campos en vez de 6")
                continue
            _, fecha, titulo, url, foto, resumen = c
            try:
                r = registro_base(url, fecha, titulo)
                r.update({"resumen_feed": resumen, "fotos": int(foto or 0), "nivel": "resumen"})
                salida.append(r)
            except ValueError as ex:
                errores.append(f"{f.name}:{n}: {ex}")
    return salida


def descargar(dest: Path, pausa: float, por_pagina: int = 25) -> list:
    """Descarga el feed oficial por páginas, reanudando donde se quedó. Devuelve las rutas de las páginas."""
    crudo = dest / "crudo"
    crudo.mkdir(exist_ok=True)
    est = leer_json(dest / "estado_descarga.json", {"siguiente": 1, "total": None})
    while est["total"] is None or est["siguiente"] <= est["total"]:
        i = est["siguiente"]
        req = urllib.request.Request(FEED.format(n=por_pagina, i=i), headers={"User-Agent": "Archivo Cofradia Misericordia Viveiro (importacion manual)"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            datos = json.load(resp)
        escribir_json(crudo / f"feed-{i:04d}.json", datos)
        est["total"] = int(datos["feed"]["openSearch$totalResults"]["$t"])
        est["siguiente"] = i + por_pagina
        escribir_json(dest / "estado_descarga.json", est)
        print(f"  página {i}–{i + por_pagina - 1} de {est['total']}")
        time.sleep(pausa)
    return sorted(crudo.glob("feed-*.json"))


def fusionar(inventario: dict, nuevos: list, avisos: list) -> dict:
    """Añade o actualiza por id. Lo editorial (clave «editorial») nunca se pisa. Devuelve recuento."""
    cuenta = {"nuevas": 0, "actualizadas": 0, "iguales": 0}
    for r in nuevos:
        if not fecha_valida(r["publicado"]):
            avisos.append(f"{r['id']}: fecha original no válida ({r['publicado']!r})")
        if r["publicado"][:7].replace("-", "/") != r["url"].split("/")[3] + "/" + r["url"].split("/")[4]:
            avisos.append(f"{r['id']}: la fecha de publicación ({r['publicado'][:10]}) no coincide con el mes de la dirección (Blogger usa el mes del primer borrador)")
        if not r.get("titulo_original"):
            avisos.append(f"{r['id']}: entrada sin título en el original")
        previo = inventario.get(r["id"])
        if previo is None:
            inventario[r["id"]] = r
            cuenta["nuevas"] += 1
            continue
        # un listado de resúmenes no rebaja a una importación completa
        if previo.get("nivel") == "completo" and r.get("nivel") == "resumen":
            previo.setdefault("resumen_feed", r.get("resumen_feed"))
            cuenta["iguales"] += 1
            continue
        nuevo = {**previo, **r}
        if "editorial" in previo:
            nuevo["editorial"] = previo["editorial"]
        cuenta["actualizadas" if nuevo != previo else "iguales"] += 1
        inventario[r["id"]] = nuevo
    return cuenta


def duplicadas(inventario: dict) -> list:
    """Mismo título (sin tildes ni signos) publicado el mismo día con distinta dirección."""
    vistos, dup = {}, []
    for r in sorted(inventario.values(), key=lambda x: (x["publicado"], x["id"])):
        clave = (re.sub(r"[^a-z0-9]", "", plano(r["titulo_original"])), r["publicado"][:10])
        if clave[0] and clave in vistos:
            dup.append({"id": r["id"], "duplica_a": vistos[clave]})
        else:
            vistos[clave] = r["id"]
    return dup


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--descargar", action="store_true")
    ap.add_argument("--feed-json", nargs="*", default=[])
    ap.add_argument("--lotes")
    ap.add_argument("--pausa", type=float, default=2.0)
    a = ap.parse_args(argv)
    dest = privado()
    errores, avisos, nuevos = [], [], []
    paginas = [Path(p) for p in a.feed_json]
    if a.descargar:
        paginas += descargar(dest, a.pausa)
    total_feed = None
    for p in paginas:
        d = json.loads(Path(p).read_text(encoding="utf-8"))
        total_feed = int(d.get("feed", {}).get("openSearch$totalResults", {}).get("$t", 0)) or total_feed
        nuevos += desde_feed(d, errores)
    if a.lotes:
        nuevos += desde_lotes(Path(a.lotes), errores)
    inv_p = dest / "inventario.json"
    inv = {r["id"]: r for r in leer_json(inv_p, {"entradas": []})["entradas"]}
    cuenta = fusionar(inv, nuevos, avisos)
    dup = duplicadas(inv)
    for d in dup:
        inv[d["id"]]["duplica_a"] = d["duplica_a"]
    por_anio = {}
    for r in inv.values():
        por_anio[r["publicado"][:4]] = por_anio.get(r["publicado"][:4], 0) + 1
    escribir_json(inv_p, {"generado": datetime.now(timezone.utc).isoformat(timespec="seconds"), "fuente": FUENTE_BLOG,
                          "entradas": sorted(inv.values(), key=lambda x: (x["publicado"], x["id"]), reverse=True)})
    informe = {"fecha": datetime.now(timezone.utc).isoformat(timespec="seconds"), "leidas": len(nuevos), **cuenta,
               "total_inventario": len(inv), "total_segun_feed": total_feed, "por_anio": dict(sorted(por_anio.items())),
               "duplicadas": dup, "errores": errores, "avisos": avisos}
    escribir_json(dest / "informe_importacion.json", informe)
    print(f"Inventario: {len(inv)} entradas ({cuenta['nuevas']} nuevas, {cuenta['actualizadas']} actualizadas, {cuenta['iguales']} sin cambios) · "
          f"{len(dup)} duplicadas · {len(errores)} errores · {len(avisos)} avisos → {dest}")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main())
