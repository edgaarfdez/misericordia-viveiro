#!/usr/bin/env python3
"""Importa el paquete de preproducción del Museo Digital a datos/museo/ dejando fuera todo lo no publicable.

    python3 -I scripts/museo/importar.py RUTA_DEL_PAQUETE

Los textos de visitante se copian tal cual, salvo las correcciones editoriales de CORRECCIONES. Se excluyen: fichas con publicacion_texto != true (entre ellas las 25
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
TITULOS = {"EST": "Estatutos de 2023", "INV": "Investigación previa sobre la Cofradía", "REG": "Registro de verificación de datos de la web",
           "WEB": "Página «Historia y patrimonio» de la web", "GAL": "Galería de la web y sus créditos", "RUTA": "Recorrido esquemático de la web"}
publicas = {f["id"]: {"titulo": TITULOS.get(f["id"], f["titulo"]), "tipo": f["tipo"], "acceso": f["acceso"], "url": f["public_url"]}
            for f in fuentes if f["id"] in usadas}
exige(usadas <= set(publicas), f"fuentes sin ficha: {usadas - set(publicas)}")
publicas["REG"]["url"] = None      # registro de trabajo: se cita, no se enlaza
publicas["GAL"]["url"] = None      # la web enlaza su propia galería (museo.mjs)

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
# Fotografías (S7-P2): las cifras las calcula la web desde datos/galeria.json en cada generación; no se afirma compra
# ni alcance de derechos sin evidencia por archivo.
s7p2 = next(p for s in salas for p in s["paneles"] if p["id"] == "S7-P2")
s7p2["fuentes"] = ["GAL"]
s7p2["texto"] = {
    "es": "La galería de la web reúne {total} fotografías. {autor} identifican a la persona autora, {archivo} indican solo «Archivo de la Cofradía» y {sin} no indican autoría. Autoría y alcance de utilización pendientes de verificación para cada fotografía. El museo se publica sin reproducir fotografías.",
    "gl": "A galería da web reúne {total} fotografías. {autor} identifican a persoa autora, {archivo} indican só «Arquivo da Confraría» e {sin} non indican autoría. Autoría e alcance de utilización pendentes de verificación para cada fotografía. O museo publícase sen reproducir fotografías."}

# Revisión editorial ES/GL (9-12-2026): nombres internos, referencias a ramas de trabajo y gallego. Cada original debe existir.
CORRECCIONES = [
    ("La explicación del emblema en la web de desarrollo identifica", "La explicación del emblema en la web de la Cofradía identifica"),
    ("A explicación do emblema na web de desenvolvemento identifica", "A explicación do emblema na web da Confraría identifica"),
    ("El archivo de desarrollo recoge anuncio", "El archivo histórico de la web recoge anuncio"),
    ("O arquivo de desenvolvemento recolle anuncio", "O arquivo histórico da web recolle anuncio"),
    ("La investigación anterior", "La investigación previa"),
    ("A investigación anterior", "A investigación previa"),
    ("Se entrega ficha descriptiva y referencia, sin reproducir el archivo aportado por Edgar.", "Se ofrecen una ficha descriptiva y la referencia, sin reproducir el documento."),
    ("Entrégase ficha descritiva e referencia, sen reproducir o arquivo achegado por Edgar.", "Ofrécense unha ficha descritiva e a referencia, sen reproducir o documento."),
    (" Un visor documental no debe cargar nunca el archivo íntegro confidencial para ocultar después sus datos en pantalla.", ""),
    (" Un visor documental nunca debe cargar o arquivo íntegro confidencial para ocultar despois os seus datos na pantalla.", ""),
    ("Programa conmemorativo no aprobado en este paquete.", "No hay un programa conmemorativo aprobado."),
    ("Programa conmemorativo non aprobado neste paquete.", "Non hai un programa conmemorativo aprobado."),
    ("Santo Antón de Padua", "Santo Antonio de Padua"),
]
def corrige(o, usadas_c):
    if isinstance(o, dict): return {k: corrige(v, usadas_c) for k, v in o.items()}
    if isinstance(o, list): return [corrige(v, usadas_c) for v in o]
    if isinstance(o, str):
        for a, b in CORRECCIONES:
            if a in o: o = o.replace(a, b); usadas_c.add(a)
    return o
usadas_c = set()
datos = corrige(datos, usadas_c)
exige(usadas_c == {a for a, _ in CORRECCIONES}, f"correcciones sin aplicar: {[a for a, _ in CORRECCIONES if a not in usadas_c]}")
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
