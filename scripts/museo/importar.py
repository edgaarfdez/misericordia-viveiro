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
TITULOS = {"EST": "Estatutos de 2023", "INV": "Investigación previa sobre la Cofradía", "REG": "Información confirmada para la web de la Cofradía",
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
    "es": "La galería de la web reúne {total} fotografías: {autor} tienen autoría identificada y {sin}, autor desconocido.{procedencia} La procedencia de una imagen no equivale a su autoría. Autoría y alcance de utilización pendientes de verificación para cada fotografía.",
    "gl": "A galería da web reúne {total} fotografías: {autor} teñen autoría identificada e {sin}, autor descoñecido.{procedencia} A procedencia dunha imaxe non equivale á súa autoría. Autoría e alcance de utilización pendentes de verificación para cada fotografía."}

# Revisión editorial ES/GL (9-12-2026): nombres internos, referencias a ramas de trabajo y gallego. Cada original debe existir.
CORRECCIONES = [
    (" Se entrega ficha descriptiva y referencia, sin reproducir el archivo aportado por Edgar.", ""),
    (" Entrégase ficha descritiva e referencia, sen reproducir o arquivo achegado por Edgar.", ""),
    (" Un visor documental no debe cargar nunca el archivo íntegro confidencial para ocultar después sus datos en pantalla.", ""),
    (" Un visor documental nunca debe cargar o arquivo íntegro confidencial para ocultar despois os seus datos na pantalla.", ""),
    ("La explicación del emblema en la web de desarrollo identifica", "La explicación del emblema en la web de la Cofradía identifica"),
    ("A explicación do emblema na web de desenvolvemento identifica", "A explicación do emblema na web da Confraría identifica"),
    ("El archivo de desarrollo recoge anuncio", "El archivo histórico de la web recoge anuncio"),
    ("O arquivo de desenvolvemento recolle anuncio", "O arquivo histórico da web recolle anuncio"),
    ("La investigación anterior", "La investigación previa"),
    ("A investigación anterior", "A investigación previa"),
    ("Programa conmemorativo no aprobado en este paquete.", "No hay un programa conmemorativo aprobado."),
    ("Programa conmemorativo non aprobado neste paquete.", "Non hai un programa conmemorativo aprobado."),
    ("Santo Antón de Padua", "Santo Antonio de Padua"),
    ("Hasta disponer de fotografías autorizadas de esos espacios, se ofrece una lectura documental con un esquema conceptual. No representa una planta medida ni una visita fotográfica de 360 grados.", "Esta sala propone leerlos uno a uno a partir de la descripción de los Estatutos, sin pretender una planta medida."),
    ("Ata dispoñer de fotografías autorizadas deses espazos, ofrécese unha lectura documental cun esquema conceptual. Non representa unha planta medida nin unha visita fotográfica de 360 graos.", "Esta sala propón lelos un a un a partir da descrición dos Estatutos, sen pretender unha planta medida."),
    ("el registro del proyecto recoge 1962, confirmado por el responsable.", "otra referencia confirmada para esta web da 1962."),
    ("o rexistro do proxecto recolle 1962, confirmado polo responsable.", "outra referencia confirmada para esta web dá 1962."),
    ("1964 en esa noticia; 1962 en el registro del proyecto.", "Esa noticia da 1964; otra referencia confirmada para esta web, 1962."),
    ("1964 nesa nova; 1962 no rexistro do proxecto.", "Esa nova dá 1964; outra referencia confirmada para esta web, 1962."),
    (" y fotografías individualizadas para formar fichas de pieza, sin convertir una referencia general en un objeto catalogado.", " antes de contar con ficha propia."),
    (" e fotografías individualizadas para formar fichas de peza, sen converter unha referencia xeral nun obxecto catalogado.", " antes de contar con ficha propia."),
    (" La referencia a un óleo conservado en la Capilla requiere una fotografía y ficha de conservación antes de exponer la obra.", " Los Estatutos citan además un óleo conservado en la Capilla, todavía sin estudio de conservación."),
    (" A referencia a un óleo conservado na Capela require unha fotografía e ficha de conservación antes de expoñer a obra.", " Os Estatutos citan ademais un óleo conservado na Capela, aínda sen estudo de conservación."),
    (" Se propone documentar ese trabajo mediante una secuencia fotográfica autorizada, sin convertir el museo en un manual de manipulación de imágenes o de cargas.", " Es un trabajo discreto, sin el que la noche del Jueves Santo no sería posible."),
    (" Proponse documentar ese traballo mediante unha secuencia fotográfica autorizada, sen converter o museo nun manual de manipulación de imaxes ou de cargas.", " É un traballo discreto, sen o que a noite do Xoves Santo non sería posible."),
    ("La exposición ofrece referencias y paráfrasis; la consulta pública de una obra no implica permiso para reproducirla íntegramente.", "El museo resume con sus palabras y remite a cada fuente."),
    ("A exposición ofrece referencias e paráfrases; a consulta pública dunha obra non implica permiso para reproducila integramente.", "O museo resume coas súas palabras e remite a cada fonte."),
    ("El museo no incorpora listados de hermanos, firmas, cuentas bancarias ni formularios internos. Las actas fundacionales y circulares podrán representarse mediante una ficha o un extracto aprobado cuando exista una copia publicable.", "La memoria de una cofradía incluye datos que pertenecen a las personas. El museo cuenta la historia común y deja en el archivo lo que es privado."),
    ("O museo non incorpora listaxes de irmáns, sinaturas, contas bancarias nin formularios internos. As actas fundacionais e circulares poderán representarse mediante unha ficha ou un extracto aprobado cando exista unha copia publicable.", "A memoria dunha confraría inclúe datos que pertencen ás persoas. O museo conta a historia común e deixa no arquivo o que é privado."),
    ("El registro de verificación sitúa la creación del Grupo Joven en 2026, por confirmación del responsable del proyecto. Todavía no se dispone aquí de una memoria de actividades ni de un documento fundacional publicable. Su espacio en el museo queda preparado para incorporar una historia contrastada, sin nombres ni imágenes de menores.", "La creación del Grupo Joven se sitúa en 2026, según la información confirmada para esta web. Su historia está empezando y todavía no hay una memoria de actividades."),
    ("O rexistro de verificación sitúa a creación do Grupo Mozo en 2026, por confirmación do responsable do proxecto. Aínda non se dispón aquí dunha memoria de actividades nin dun documento fundacional publicable. O seu espazo no museo queda preparado para incorporar unha historia contrastada, sen nomes nin imaxes de menores.", "A creación do Grupo Mozo sitúase en 2026, segundo a información confirmada para esta web. A súa historia está a comezar e aínda non hai unha memoria de actividades."),
    ("Creación en 2026 registrada por el proyecto.", "Creado en 2026."),
    ("Creación en 2026 rexistrada polo proxecto.", "Creado en 2026."),
    ("El registro de verificación recoge la confirmación del responsable del 7-12-2026. No se añade una fecha exacta ni una memoria de actividades no aportada.", "El año procede de la información confirmada para esta web. No constan todavía el día de creación ni una memoria de actividades."),
    ("O rexistro de verificación recolle a confirmación do responsable do 7-12-2026. Non se engade unha data exacta nin unha memoria de actividades non achegada.", "O ano procede da información confirmada para esta web. Non constan aínda o día de creación nin unha memoria de actividades."),
    ("Creación registrada por confirmación del responsable; día y mes no aportados.", "Año confirmado para esta web; no constan el día ni el mes."),
    ("Creación rexistrada por confirmación do responsable; día e mes non achegados.", "Ano confirmado para esta web; non constan o día nin o mes."),
    ("Elementos de iluminación identificados por los metadatos de varias fotografías. Material y adquisición no documentados.", "Elementos de iluminación que acompañan a los pasos. Su material y su procedencia no están documentados."),
    ("Elementos de iluminación identificados polos metadatos de varias fotografías. Material e adquisición non documentados.", "Elementos de iluminación que acompañan os pasos. O seu material e a súa procedencia non están documentados."),
    ("Siete tramos de la Capilla a la ciudad y regreso; coordenadas de plano sin valor GPS. Vigencia de 2027 pendiente.", "Siete tramos desde la Capilla por la ciudad y de regreso. Es una referencia; el recorrido de 2027 está por confirmar."),
    ("Sete tramos da Capela á cidade e volta; coordenadas de plano sen valor GPS. Vixencia de 2027 pendente.", "Sete tramos desde a Capela pola cidade e de volta. É unha referencia; o percorrido de 2027 está por confirmar."),
    ("Donación documentada por los Estatutos; no se publica identidad del donante.", "Donación documentada por los Estatutos."),
    ("Doazón documentada polos Estatutos; non se publica a identidade do doante.", "Doazón documentada polos Estatutos."),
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
