#!/usr/bin/env python3
"""Del inventario privado a los datos públicos del archivo histórico (datos/archivo/AAAA.json).

    python3 scripts/archivo/publicar_archivo.py            # genera datos/archivo/ e informes privados
    python3 scripts/archivo/publicar_archivo.py --comprobar # solo dice si los datos públicos están al día

Solo pasa a la web lo que se puede publicar: una ficha documental (título, fecha original, resumen propio,
categorías y enlace a la entrada original). El texto completo y las fotos del blog NO se copian mientras la Junta
no autorice su reproducción (ver docs/archivo-historico.md). Las decisiones manuales (decisiones.json, en el
archivo privado) tienen prioridad sobre las reglas automáticas de clasificar.py.
"""
import argparse, csv, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import RAIZ, privado, leer_json, escribir_json, PELIGROSO, fecha_valida
import clasificar as C

DESTINO = RAIZ / "datos" / "archivo"
CAMPOS_EDITORIALES = {"estado", "categorias", "tipo", "destacada", "titulo", "resumen_es", "resumen_gl", "motivo", "derechos_texto"}


def editorial(r: dict, decision: dict) -> dict:
    nombre = r["url"].rsplit("/", 1)[1][:-5]
    resumen = C.RESUMEN_ES.get(r["id"]) or (r.get("resumen_feed") or "").strip()
    e = {
        "titulo": C.titulo_editorial(r["titulo_original"], nombre),
        "resumen_es": resumen,
        "resumen_gl": C.DESTACADAS.get(r["id"]),
        "categorias": C.categorias(r["titulo_original"], resumen),
        "tipo": C.tipo(r["titulo_original"], resumen),
        "destacada": r["id"] in C.DESTACADAS,
        "estado": "ficha",
        "motivo": None,
        "derechos_texto": "pendiente_autorizacion",   # reproducción íntegra: hasta que la Junta la autorice
    }
    motivo = C.retener(r["titulo_original"], resumen)
    if motivo:
        e.update(estado="pendiente_revision", motivo=motivo)
    if r.get("duplica_a"):
        e.update(estado="duplicada", motivo=f"duplica a {r['duplica_a']}")
    if not resumen:
        e.update(estado="incompleta", motivo="sin resumen utilizable")
    if r.get("inaccesible"):
        e.update(estado="inaccesible", motivo=r["inaccesible"])
    for k, v in (decision or {}).items():   # decisión manual: manda
        if k in CAMPOS_EDITORIALES:
            e[k] = v
    if "hermandad" in e["categorias"] and len(e["categorias"]) > 2:
        e["categorias"] = [c for c in e["categorias"] if c != "hermandad"]
    return e


def publica(r: dict, e: dict) -> dict:
    d = {"id": r["id"], "f": r["publicado"][:10], "t": e["titulo"], "r": e["resumen_es"], "c": e["categorias"], "u": r["url"]}
    limpio = lambda s: re.sub(r"[\s.!]+$", "", re.sub(r"\s+", " ", (s or "").strip()))
    if limpio(e["titulo"]) != limpio(r["titulo_original"]):   # solo si cambia algo más que el punto final
        d["to"] = r["titulo_original"].strip() or None   # título original (None: el original no tenía)
    if e["resumen_gl"]:
        d["rg"] = e["resumen_gl"]
    if e["tipo"] == "anuncio":
        d["a"] = 1
    if e["destacada"]:
        d["d"] = 1
    if r.get("fotos"):
        d["fo"] = 1   # el original tiene fotografías (no se reproducen)
    return d


def construir():
    dest = privado()
    inv = leer_json(dest / "inventario.json")
    if not inv:
        raise SystemExit(f"No hay inventario en {dest}: ejecuta antes scripts/archivo/importar_blogger.py")
    decisiones = leer_json(dest / "decisiones.json", {})
    filas, anios = [], {}
    for r in inv["entradas"]:
        e = editorial(r, decisiones.get(r["id"]))
        filas.append((r, e))
        if e["estado"] == "ficha":
            anios.setdefault(r["publicado"][:4], []).append(publica(r, e))
    # retenidas por año (solo el número, sin títulos)
    retenidas = {}
    for r, e in filas:
        if e["estado"] != "ficha":
            retenidas[r["publicado"][:4]] = retenidas.get(r["publicado"][:4], 0) + 1
    salida = {}
    for a, lista in anios.items():
        lista.sort(key=lambda x: (x["f"], x["id"]), reverse=True)
        salida[f"{a}.json"] = {"anio": int(a), "fuente": "https://misericordiaviveiro.blogspot.com/", "entradas_blog": sum(1 for r, _ in filas if r["publicado"][:4] == a),
                               "no_publicadas": retenidas.get(a, 0), "fichas": lista}
    salida["indice.json"] = {"categorias": C.CATEGORIAS, "anios": {a: len(v) for a, v in sorted(anios.items())},
                             "total_blog": len(filas), "total_fichas": sum(len(v) for v in anios.values())}
    return dest, filas, salida


def informes(dest: Path, filas: list):
    """Inventario documental completo y relaciones de pendientes: solo en el archivo privado."""
    cols = ["id", "titulo_original", "titulo_editorial", "fecha_original", "anio", "fuente", "url_original", "idioma_original", "categorias",
            "resumen", "texto_disponible", "fotografias", "autorias_conocidas", "estado_derechos", "revision_historica", "traduccion_gl",
            "estado_publicacion", "posible_duplicado", "observaciones"]
    with open(dest / "inventario_documental.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(cols)
        for r, e in filas:
            w.writerow([r["id"], r["titulo_original"], e["titulo"], r["publicado"], r["publicado"][:4], r["fuente"], r["url"], r["idioma_original"],
                        "|".join(e["categorias"]), e["resumen_es"],
                        "sí (en el blog; no copiado)" if r.get("nivel") != "completo" else ("sí" if r.get("texto_disponible") else "no"),
                        "sí, en el original (no reproducidas)" if r.get("fotos") else "no consta",
                        (f"Texto: blog institucional de la Cofradía; entrada firmada por {r.get('autor_origen') or leer_json(dest / 'autores.json', {}).get(r['id']) or 'autor no registrado'}. Fotos: autor no indicado") if r["id"] in C.LEIDAS else "Blog institucional de la Cofradía; autor de cada entrada y de sus fotos no registrado",
                        "texto: pendiente de autorización de la Junta para reproducción íntegra; ficha propia publicable · fotos: pendiente (autor desconocido)",
                        "verificada con la entrada completa" if r["id"] in C.LEIDAS else "resumen del feed oficial, sin lectura completa",
                        "traducida (revisión nativa pendiente)" if e["resumen_gl"] else "pendiente",
                        {"ficha": "Publicable únicamente como ficha documental con enlace", "pendiente_revision": "Pendiente de revisión",
                         "duplicada": "Duplicada", "incompleta": "Incompleta", "inaccesible": "Inaccesible", "excluida": "Excluida justificadamente"}.get(e["estado"], e["estado"]),
                        r.get("duplica_a") or "", "; ".join(x for x in [e.get("motivo"), "anuncio previo: no prueba que el acto se celebrara" if e["tipo"] == "anuncio" else ""] if x)])
    anios = sorted({r["publicado"][:4] for r, _ in filas})
    tabla = ["| Año | Descubiertas | Recuperadas (ficha) | Leídas completas | Preparadas para publicar | Pendientes de revisión | Texto íntegro pendiente de autorización |", "|---|---|---|---|---|---|---|"]
    for a in anios:
        fa = [(r, e) for r, e in filas if r["publicado"][:4] == a]
        tabla.append(f"| {a} | {len(fa)} | {len(fa)} | {sum(r['id'] in C.LEIDAS for r, _ in fa)} | {sum(e['estado'] == 'ficha' for _, e in fa)} | {sum(e['estado'] != 'ficha' for _, e in fa)} | {len(fa)} |")
    tabla.append(f"| **Total** | **{len(filas)}** | **{len(filas)}** | **{sum(r['id'] in C.LEIDAS for r, _ in filas)}** | **{sum(e['estado'] == 'ficha' for _, e in filas)}** | **{sum(e['estado'] != 'ficha' for _, e in filas)}** | **{len(filas)}** |")
    (dest / "informe_por_anios.md").write_text("\n".join(tabla) + "\n", encoding="utf-8")
    pend = [f"- {r['publicado'][:10]} · {r['titulo_original']} · {r['url']} — {e['motivo']}" for r, e in filas if e["estado"] != "ficha"]
    (dest / "pendientes_revision.md").write_text("# Entradas retenidas (no publicadas)\n\n" + "\n".join(pend) + "\n", encoding="utf-8")
    with open(dest / "inventario_fotografias.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id_entrada", "fecha", "titulo", "url_original", "fotografias", "autoria", "contexto", "derechos", "uso_en_la_web", "interes_documental"])
        for r, e in filas:
            if r.get("fotos"):
                interes = next((k for k, pat in [("Llegada/bendición de la Clemencia", "clemencia"), ("Tronos", "tronos"), ("Orfebrería", "orfebreria"), ("Procesiones extraordinarias", "extraordinarias"), ("Bandas", "musica")] if pat in e["categorias"]), "")
                w.writerow([r["id"], r["publicado"][:10], r["titulo_original"], r["url"], len(r.get("imagenes") or []) or "al menos 1", "desconocida (no indicada en la entrada)",
                            e["resumen_es"], "pendiente: no consta autorización ni licencia", "no se reproduce (solo enlace a la entrada)", interes])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--comprobar", action="store_true")
    a = ap.parse_args()
    dest, filas, salida = construir()
    if a.comprobar:
        distintos = [k for k, v in salida.items() if leer_json(DESTINO / k) != v]
        print("Datos del archivo al día" if not distintos else f"Desfasados: {distintos}")
        return 1 if distintos else 0
    for viejo in DESTINO.glob("*.json"):
        if viejo.name not in salida:
            viejo.unlink()
    for k, v in salida.items():
        escribir_json(DESTINO / k, v)
    informes(dest, filas)
    n = salida["indice.json"]["total_fichas"]
    print(f"datos/archivo/: {len(salida) - 1} años, {n} fichas publicables de {len(filas)} entradas · informes privados en {dest}")


if __name__ == "__main__":
    sys.exit(main())
