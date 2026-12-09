#!/usr/bin/env python3
"""Importa el paquete de preproducción del Museo Digital a datos/museo/ dejando fuera todo lo no publicable.

    python3 -I scripts/museo/importar.py RUTA_DEL_PAQUETE

Los textos de visitante se copian tal cual. Se excluyen: fichas con publicacion_texto != true (entre ellas las 25
referencias fotográficas), fotografias.json entero, enlaces privados (campo `url`), notas internas de las fuentes y
cualquier imagen. El repositorio es público: lo que no debe verse no entra en él.
"""
import json, re, sys
from pathlib import Path

if len(sys.argv) != 2: sys.exit(__doc__)
PAQUETE = Path(sys.argv[1]).resolve()
DESTINO = Path(__file__).resolve().parents[2] / "datos" / "museo"

def leer(r): return json.loads((PAQUETE / r).read_text(encoding="utf-8"))

def exige(cond, msg):
    if not cond: sys.exit("importar: " + msg)

salas = leer("02_SALAS/salas.json")
fichas = leer("03_CATALOGO_PATRIMONIAL/catalogo.json")
hitos = leer("04_CRONOLOGIA/cronologia.json")
expos = leer("06_EXPOSICIONES/exposiciones.json")
fuentes = leer("01_INVESTIGACION/fuentes.json")
fotos = leer("05_FOTOGRAFIAS/fotografias.json")

# Hoy no hay ninguna fotografía autorizada. Si llega alguna, hay que diseñar su publicación a propósito.
exige(not any(f.get("publicable") for f in fotos), "hay fotografías publicables: el museo aún no sabe mostrarlas")
exige(not leer("07_INTERACCIONES/pares.json")["pares"], "hay pares para el comparador: falta implementar el comparador")
exige(not leer("07_INTERACCIONES/documentos_publicables.json")["documentos"], "hay facsímiles publicables: falta implementar el visor")
exige(not leer("07_INTERACCIONES/capilla.json")["panoramas"], "hay panoramas: falta implementar la vista 360")
puntos = leer("07_INTERACCIONES/puntos_titulares.json")
exige(all(p["x"] is None and p["y"] is None for g in puntos for p in g["puntos"]), "hay coordenadas de hotspots: falta implementarlos")

CAMPOS = ["id", "titulo", "sala", "categoria", "descripcion_breve", "descripcion_ampliada", "historia_documentada",
          "autoria", "fecha", "procedencia", "materiales", "fuentes", "estado_verificacion", "pendientes", "relacionadas"]
catalogo = [{k: f[k] for k in CAMPOS} for f in fichas if f["publicacion_texto"] is True and f["categoria"] != "fotografia"]
ids = {f["id"] for f in catalogo}
for f in catalogo: f["relacionadas"] = [x for x in f["relacionadas"] if x in ids]
for s in salas: s["piezas"] = [x for x in s["piezas"] if x in ids]
for e in expos:
    e["piezas"] = [x for x in e["piezas"] if x in ids]
    exige(e.pop("imagen_autorizada") is None, f"{e['id']}: imagen en la exposición sin soporte")
for t in hitos:
    exige(not t.pop("imagenes"), f"{t['id']}: imágenes en la cronología sin soporte")
    t["piezas"] = [x for x in t["piezas"] if x in ids]

usadas = {x for s in salas for p in s["paneles"] for x in p["fuentes"]} | {x for f in catalogo + hitos for x in f["fuentes"]} \
       | set(leer("07_INTERACCIONES/cortejo.json")["fuentes"]) | {x for l in leer("07_INTERACCIONES/lugares.json") for x in l["fuentes"]}
# El título interno de los Estatutos nombra a quien aportó el archivo: no se publica ese dato.
TITULOS = {"EST": "Estatutos de 2023"}
publicas = {f["id"]: {"titulo": TITULOS.get(f["id"], f["titulo"]), "tipo": f["tipo"], "acceso": f["acceso"], "url": f["public_url"]}
            for f in fuentes if f["id"] in usadas}
exige(usadas <= set(publicas), f"fuentes sin ficha: {usadas - set(publicas)}")

datos = {
    "_ayuda": "Generado por scripts/museo/importar.py desde el paquete de preproducción. No editar a mano salvo para corregir un texto aprobado.",
    "salas": salas, "catalogo": catalogo, "cronologia": hitos, "exposiciones": expos, "fuentes": publicas,
    "capilla": [p["pieza"] for p in leer("07_INTERACCIONES/capilla.json")["paradas"]],
    "cortejo": {k: v for k, v in leer("07_INTERACCIONES/cortejo.json").items() if k in ("fuentes", "grupos", "nota")},
    "puntos": [{"pieza": g["pieza"], "puntos": [{k: p[k] for k in ("id", "titulo", "texto")} for p in g["puntos"]]} for g in puntos],
    "lugares": [{k: l[k] for k in ("id", "nombre", "tipo", "fuentes")} for l in leer("07_INTERACCIONES/lugares.json")],
    "comparador_motivo": leer("07_INTERACCIONES/pares.json")["motivo"],
    "seo": {x["id"]: {k: x[k] for k in ("title", "description")} for x in leer("12_SEO_ACCESIBILIDAD/seo.json")},
}
texto = json.dumps(datos, ensure_ascii=False, indent=1)
for patron, que in [(r"chatgpt\.com|libfile_", "enlace privado"), (r"img/galeria|\.(jpe?g|webp|heic)\b", "ruta de fotografía"),
                    (r"[\w.+-]+@[\w-]+\.\w", "correo"), (r"\bES\d{22}\b", "IBAN")]:
    exige(not re.search(patron, texto), f"el resultado contiene {que}")
DESTINO.mkdir(parents=True, exist_ok=True)
(DESTINO / "museo.json").write_text(texto + "\n", encoding="utf-8")
(DESTINO / "iconos").mkdir(exist_ok=True)
for svg in sorted((PAQUETE / "09_RECURSOS_GRAFICOS").glob("*.svg")):
    s = svg.read_text(encoding="utf-8")
    exige(not re.search(r"<script|<image|\son\w+=|href|url\(|<style|\sstyle=", s), f"{svg.name}: contenido no permitido")
    (DESTINO / "iconos" / svg.name).write_text(s, encoding="utf-8")
estado = DESTINO / "estado.json"
if not estado.exists():
    estado.write_text(json.dumps({"_ayuda": "aprobado: true solo tras la revisión institucional de los textos y del gallego. Mientras sea false las páginas del museo llevan noindex, no entran en el sitemap y muestran el aviso de revisión.", "aprobado": False}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"Importado: {len(salas)} salas, {len(catalogo)} fichas, {len(hitos)} hitos, {len(expos)} exposiciones, {len(publicas)} fuentes")
