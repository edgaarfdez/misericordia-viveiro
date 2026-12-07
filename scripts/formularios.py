#!/usr/bin/env python3
"""Genera los formularios de la Cofradía (documentos/*.pdf) en castellano y gallego.

    python3 scripts/formularios.py                      propuestas, con la marca «PROPUESTA · NO OFICIAL»
    python3 scripts/formularios.py --oficial 2027-01-15 versión aprobada (fecha de aprobación en el pie)

Contenido revisado en docs/revision-juridica.md. Los originales (solicitud en gallego con la cuenta bancaria impresa y
autorización de menores de 2026) no están en el repositorio y no se modifican.
Mientras datos/documentos.json tenga «publicado»: false, la web no enlaza estos PDF ni se copian al paquete publicado.
Necesita reportlab y las fuentes DejaVu (paquete fonts-dejavu); solo se ejecuta al cambiar un formulario.
"""
import sys
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (Image, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle)

RAIZ = Path(__file__).resolve().parent.parent
FUENTES = Path("/usr/share/fonts/truetype/dejavu")
for n, f in (("Serif", "DejaVuSerif.ttf"), ("Serif-B", "DejaVuSerif-Bold.ttf"), ("Serif-I", "DejaVuSerif-Italic.ttf"), ("Sans", "DejaVuSans.ttf")):
    pdfmetrics.registerFont(TTFont(n, str(FUENTES / f)))
pdfmetrics.registerFontFamily("Serif", normal="Serif", bold="Serif-B", italic="Serif-I", boldItalic="Serif-B")

ROJO = colors.HexColor("#7a1020")
OFICIAL = sys.argv[2] if len(sys.argv) == 3 and sys.argv[1] == "--oficial" else None
NOMBRE = "Cofradía del Glorioso Eccehomo de la Misericordia y de su Santa Virginal Madre María Santísima de la Clemencia"
DOMICILIO = "Pazo de la Misericordia, Rúa Misericordia s/n, Viveiro (Lugo)"
CORREO = "miserviveiro@gmail.com"
TEL = "622 259 734"
ANCHO = 174 * mm - 12   # ancho útil del marco (márgenes de 18 mm y 6 pt de relleno a cada lado)

E = {
    "cuerpo": ParagraphStyle("c", fontName="Serif", fontSize=10, leading=13.4, spaceAfter=4),
    "peq": ParagraphStyle("p", fontName="Serif", fontSize=8.6, leading=11, spaceAfter=3),
    "tit": ParagraphStyle("t", fontName="Serif-B", fontSize=14.5, leading=18, alignment=TA_CENTER, textColor=ROJO, spaceAfter=2),
    "sub": ParagraphStyle("s", fontName="Serif-I", fontSize=9.5, leading=12, alignment=TA_CENTER, spaceAfter=8),
    "sec": ParagraphStyle("h", fontName="Serif-B", fontSize=10.5, leading=13, textColor=ROJO, spaceBefore=8, spaceAfter=4),
    "campo": ParagraphStyle("f", fontName="Serif", fontSize=9, leading=11),
}
CAJA = '<font name="Sans">☐</font>'


def P(t, e="cuerpo"):
    return Paragraph(t, E[e])


def _fila(celdas, anchos, alto, linea=True):
    """Una fila de casillas: etiqueta pequeña arriba, hueco para escribir y línea debajo; huecos de 6 mm entre casillas."""
    datos, cols, estilo = [], [], [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0),
                                   ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 1)]
    for i, (c, w) in enumerate(zip(celdas, anchos)):
        if i:
            datos.append("")
            cols.append(6 * mm)
        datos.append(c)
        cols.append(w)
        if linea:
            estilo.append(("LINEBELOW", (len(datos) - 1, 0), (len(datos) - 1, 0), 0.6, colors.black))
    t = Table([datos], colWidths=cols, rowHeights=[alto])
    t.setStyle(TableStyle(estilo))
    return t


def campos(filas):
    """Campos para rellenar a mano: [[(etiqueta, ancho relativo), …], …] (una lista por fila)."""
    tablas = []
    for fila in filas:
        util = ANCHO - 6 * mm * (len(fila) - 1)
        total = sum(w for _, w in fila)
        tablas.append(_fila([P(f"<font size=7.5 color='#444444'>{et}</font>", "campo") for et, _ in fila],
                            [util * w / total for _, w in fila], 27))
    return tablas


def firmas(etiquetas):
    """Casillas de firma: etiqueta arriba y espacio amplio para firmar sobre la línea."""
    n = len(etiquetas)
    util = ANCHO - 10 * mm * (n - 1)
    t = _fila([P(f"<font size=8.5>{x}</font>", "campo") for x in etiquetas], [util / n] * n, 58)
    return t


T = {
 "es": {
  "pie_prop": "PROPUESTA DE ACTUALIZACIÓN · Pendiente de aprobación por la Cofradía · No es un formulario oficial",
  "pie_of": "Formulario oficial · versión aprobada el {f}",
  "pag": "Página {n}", "marca": "PROPUESTA · NO OFICIAL",
  "rgpd_tit": "Información sobre protección de datos",
  "lugar_fecha": "En Viveiro, a ______ de ____________________ de 20____",
  "sol": {
   "archivo": "solicitud-inscripcion-es.pdf", "titulo": "Solicitud de inscripción como hermano/a",
   "sub": "Dirigida a la Junta de Gobierno de la Cofradía de la Misericordia de Viveiro (Estatutos, art. 4)",
   "s1": "1. Datos de la persona solicitante",
   "f1": [[("Nombre y apellidos", 3)], [("DNI / NIE", 1), ("Fecha de nacimiento", 1), ("Teléfono", 1)],
          [("Domicilio (calle, número, piso)", 3)], [("Localidad", 2), ("Provincia", 1.3), ("Código postal", 0.9)], [("Correo electrónico", 3)]],
   "s2": "2. Solicitud y declaración",
   "decl": "Solicito a la Junta de Gobierno ser admitido/a en la Cofradía y declaro que:",
   "req": ["he recibido el Bautismo y adjunto el <b>certificado de Bautismo</b>;",
           "he recibido la Confirmación, <b>o bien</b> aún no la he recibido y me comprometo a prepararme para recibirla durante mi año de aspirante;",
           "soy católico/a practicante y me encuentro en plena comunión con la Iglesia católica;",
           "conozco y acepto los Estatutos de la Cofradía y me comprometo a cumplirlos y a abonar la cuota que fije la Asamblea General."],
   "etapas": "<b>Cómo es la admisión (art. 4 de los Estatutos).</b> La admisión no es automática. La Junta de Gobierno valora cada solicitud y "
             "decide sobre la aceptación inicial. Si la acepta, comienza un <b>año de formación como aspirante</b> y después <b>tres años como iniciado/a</b>. "
             "Superado ese periodo, la Junta decide la <b>admisión definitiva</b> como miembro de pleno derecho; si no, puede prorrogar la etapa de iniciado/a "
             "hasta dos veces, un año cada vez. Los iniciados tienen los mismos derechos y obligaciones que los miembros de pleno derecho, salvo votar "
             "en las Asambleas Generales y ocupar cargos.",
   "s3": "3. Solo si la persona solicitante es menor de 18 años",
   "menor": "Como padre, madre o representante legal, solicito su admisión como hermano/a (art. 4 de los Estatutos). Al cumplir los 18 años "
            "deberá ratificar libre y voluntariamente su deseo de seguir en la Cofradía como miembro de pleno derecho.",
   "f3": [[("Nombre y apellidos del padre, madre o representante legal", 3)], [("DNI / NIE", 1), ("Relación con el/la menor", 1), ("Teléfono", 1)]],
   "firma3": ["Firma del padre, madre o representante legal"],
   "s4": "4. Forma de pago de la cuota anual",
   "pago_int": "La cuota la fija la Asamblea General. Marque una opción:",
   "pago": ["En mano, en la secretaría de la Cofradía, en su horario de atención.",
            "Domiciliación bancaria. La secretaría le entregará la orden de domiciliación para firmarla.",
            "Transferencia o ingreso en cuenta. Los datos bancarios se facilitan en la secretaría."],
   "s5": "5. Comunicaciones (opcional)",
   "com": "Quiero recibir los avisos y convocatorias de la Cofradía por: " + CAJA + " correo electrónico   " + CAJA + " WhatsApp (al número indicado)",
   "firma": ["Firma de la persona solicitante"],
   "rgpd": [
    f"<b>Responsable:</b> {NOMBRE} (Cofradía de la Misericordia), {DOMICILIO}. Contacto: {CORREO}.",
    "<b>Finalidad:</b> tramitar su solicitud, llevar el registro de altas y bajas de hermanos (art. 12 de los Estatutos), gestionar las cuotas y "
    "enviarle las convocatorias y comunicaciones propias de la Cofradía.",
    "<b>Legitimación:</b> su solicitud y su pertenencia a la Cofradía (art. 6.1.b del RGPD). Los datos que muestran sus creencias religiosas, como el "
    "certificado de Bautismo, se tratan porque la Cofradía es una asociación religiosa sin ánimo de lucro y solo los usa con sus miembros, sin comunicarlos "
    "fuera de ella sin su consentimiento (art. 9.2.d del RGPD). Las comunicaciones del apartado 5 se basan en su consentimiento, que puede retirar en cualquier momento.",
    "<b>Destinatarios:</b> no se ceden datos a terceros, salvo obligación legal, la entidad bancaria si elige la domiciliación y el Obispado de "
    "Mondoñedo-Ferrol cuando ejerza las facultades que le reconocen los Estatutos (art. 16).",
    "<b>Conservación:</b> mientras sea hermano/a y, tras la baja, el tiempo necesario para atender posibles responsabilidades. El nombre, el número de "
    "hermano y las fechas de alta y baja pueden conservarse en el archivo histórico de la Cofradía.",
    "<b>Derechos:</b> puede acceder a sus datos, rectificarlos, suprimirlos, oponerse a su tratamiento, limitarlo y pedir su portabilidad, por escrito a la "
    f"secretaría o a {CORREO}. Si no queda satisfecho/a, puede reclamar ante la Agencia Española de Protección de Datos (www.aepd.es)."],
   "res_tit": "Espacio reservado a la Cofradía",
   "res": [[("Solicitud recibida el", 1), ("Certificado de Bautismo", 1)], [("Aceptación inicial (aspirante) por la Junta el", 1), ("Nº de hermano/a", 1)],
           [("Iniciado/a desde el", 1), ("Admisión definitiva el", 1)]],
   "res_firmas": ["El Cofrade Mayor", "El Canciller (Secretario)"],
  },
  "aut": {
   "archivo": "autorizacion-llevadores-menores-es.pdf", "titulo": "Autorización para participar como llevador/a",
   "sub": "Menores de 16 y 17 años · Procesión de la Misericordia · Jueves Santo de 20____",
   "s1": "1. Datos del/de la menor",
   "edad": "Edad mínima para ser llevador/a: <b>16 años cumplidos</b>. Los menores de 18 años necesitan esta autorización, firmada por su padre, madre o representante legal.",
   "f1": [[("Nombre y apellidos", 3)], [("DNI / NIE (si lo tiene)", 1), ("Fecha de nacimiento", 1), ("Nº de hermano/a (si lo es)", 1)]],
   "s2": "2. Datos del padre, madre o representante legal",
   "f2": [[("Nombre y apellidos", 3)], [("DNI / NIE", 1), ("Relación con el/la menor", 1), ("Correo electrónico", 1.4)],
          [("Domicilio", 2.2), ("Localidad", 1)], [("Teléfono de contacto el día de la procesión", 1.2), ("Otro teléfono de urgencia", 1)]],
   "s3": "3. Solicitud y autorización",
   "texto": ["Solicito a la Junta de Gobierno que el/la menor participe como llevador/a de paso en la Procesión de la Misericordia, la noche del Jueves "
             "Santo, y en los ensayos y preparativos que organice la Cofradía, y <b>lo/la autorizo expresamente</b>.",
             "Me comprometo a que el/la menor:"],
   "comp": ["se presente a la hora que indique la Cofradía (según el Reglamento, hora y media antes de la salida) y vuelva acompañado/a o con el medio que yo disponga;",
            "vista pantalón negro, calcetín negro y calzado completamente negro (nunca zapatillas deportivas ni náuticos, y nunca descalzo/a);",
            "siga en todo momento las indicaciones del capataz y de los responsables de la procesión y cumpla las normas de la Cofradía.",],
   "exp": "La Junta de Gobierno puede apartar del paso a cualquier llevador/a por mal comportamiento o por incumplir el Reglamento (regla 46).",
   "s4": "4. Salud y urgencias",
   "salud": [CAJA + " El/la menor no tiene ninguna circunstancia de salud que la Cofradía deba conocer para su seguridad.",
             CAJA + " El/la menor tiene circunstancias de salud relevantes para su seguridad (alergias, asma, medicación, lesiones…). Indique solo lo necesario:"],
   "salud_ok": CAJA + " <b>Consiento expresamente</b> que la Cofradía conozca esta información de salud y la use solo para prevenir y atender una urgencia durante la actividad.",
   "urg": "En caso de urgencia, autorizo a los responsables de la Cofradía a adoptar las medidas de asistencia imprescindibles, incluido el traslado a un "
          "centro sanitario, y a avisarme en los teléfonos indicados.",
   "firma": ["Firma del padre, madre o representante legal", "Conformidad del/de la menor"],
   "rgpd": [
    f"<b>Responsable:</b> {NOMBRE} (Cofradía de la Misericordia), {DOMICILIO}. Contacto: {CORREO}.",
    "<b>Finalidad:</b> organizar la participación del/de la menor como llevador/a, velar por su seguridad y avisar a la familia si es necesario.",
    "<b>Legitimación:</b> el consentimiento del representante legal (art. 6.1.a del RGPD) y, para los datos de salud, su consentimiento expreso "
    "(art. 9.2.a). En una urgencia, la protección de la vida y la salud del/de la menor (arts. 6.1.d y 9.2.c).",
    "<b>Destinatarios:</b> solo los servicios sanitarios y de emergencia cuando sea necesario, y quien obligue la ley.",
    "<b>Conservación:</b> hasta el final de la Semana Santa del año indicado. Los datos de salud se destruyen entonces. Si hubiera un incidente, se "
    "conservará lo necesario el tiempo preciso para atender posibles responsabilidades.",
    "<b>Derechos:</b> puede acceder, rectificar, suprimir, oponerse, limitar, pedir la portabilidad y retirar el consentimiento en cualquier momento, por "
    f"escrito a la secretaría o a {CORREO}. Puede reclamar ante la Agencia Española de Protección de Datos (www.aepd.es)."],
   "res_tit": "Espacio reservado a la Cofradía",
   "res": [[("Recibida el", 1), ("Por (cargo)", 1), ("Edad comprobada", 1)]],
  },
 },
 "gl": {
  "pie_prop": "PROPOSTA DE ACTUALIZACIÓN · Pendente de aprobación pola Confraría · Non é un formulario oficial",
  "pie_of": "Formulario oficial · versión aprobada o {f}",
  "pag": "Páxina {n}", "marca": "PROPOSTA · NON OFICIAL",
  "rgpd_tit": "Información sobre protección de datos",
  "lugar_fecha": "En Viveiro, a ______ de ____________________ de 20____",
  "sol": {
   "archivo": "solicitud-inscripcion-gl.pdf", "titulo": "Solicitude de inscrición como irmán/irmá",
   "sub": "Dirixida á Xunta de Goberno da Confraría da Misericordia de Viveiro (Estatutos, art. 4)",
   "s1": "1. Datos da persoa solicitante",
   "f1": [[("Nome e apelidos", 3)], [("DNI / NIE", 1), ("Data de nacemento", 1), ("Teléfono", 1)],
          [("Domicilio (rúa, número, andar)", 3)], [("Localidade", 2), ("Provincia", 1.3), ("Código postal", 0.9)], [("Correo electrónico", 3)]],
   "s2": "2. Solicitude e declaración",
   "decl": "Solicito á Xunta de Goberno ser admitido/a na Confraría e declaro que:",
   "req": ["recibín o Bautismo e achego o <b>certificado de Bautismo</b>;",
           "recibín a Confirmación <b>ou ben</b> aínda non a recibín e comprométome a prepararme para recibila durante o meu ano de aspirante;",
           "son católico/a practicante e estou en plena comuñón coa Igrexa católica;",
           "coñezo e acepto os Estatutos da Confraría e comprométome a cumprilos e a aboar a cota que fixe a Asemblea Xeral."],
   "etapas": "<b>Como é a admisión (art. 4 dos Estatutos).</b> A admisión non é automática. A Xunta de Goberno valora cada solicitude e "
             "decide sobre a aceptación inicial. Se a acepta, comeza un <b>ano de formación como aspirante</b> e despois <b>tres anos como iniciado/a</b>. "
             "Superado ese período, a Xunta decide a <b>admisión definitiva</b> como membro de pleno dereito; se non, pode prorrogar a etapa de iniciado/a "
             "ata dúas veces, un ano cada vez. Os iniciados teñen os mesmos dereitos e obrigas ca os membros de pleno dereito, agás votar "
             "nas Asembleas Xerais e ocupar cargos.",
   "s3": "3. Só se a persoa solicitante é menor de 18 anos",
   "menor": "Como pai, nai ou representante legal, solicito a súa admisión como irmán/irmá (art. 4 dos Estatutos). Ao cumprir os 18 anos "
            "deberá ratificar libre e voluntariamente o seu desexo de seguir na Confraría como membro de pleno dereito.",
   "f3": [[("Nome e apelidos do pai, nai ou representante legal", 3)], [("DNI / NIE", 1), ("Relación co/coa menor", 1), ("Teléfono", 1)]],
   "firma3": ["Sinatura do pai, nai ou representante legal"],
   "s4": "4. Forma de pagamento da cota anual",
   "pago_int": "A cota fíxaa a Asemblea Xeral. Marque unha opción:",
   "pago": ["En man, na secretaría da Confraría, no seu horario de atención.",
            "Domiciliación bancaria. A secretaría entregaralle a orde de domiciliación para asinala.",
            "Transferencia ou ingreso en conta. Os datos bancarios facilítanse na secretaría."],
   "s5": "5. Comunicacións (opcional)",
   "com": "Quero recibir os avisos e convocatorias da Confraría por: " + CAJA + " correo electrónico   " + CAJA + " WhatsApp (ao número indicado)",
   "firma": ["Sinatura da persoa solicitante"],
   "rgpd": [
    f"<b>Responsable:</b> {NOMBRE} (Confraría da Misericordia), Pazo da Misericordia, Rúa Misericordia s/n, Viveiro (Lugo). Contacto: {CORREO}.",
    "<b>Finalidade:</b> tramitar a súa solicitude, levar o rexistro de altas e baixas de irmáns (art. 12 dos Estatutos), xestionar as cotas e "
    "enviarlle as convocatorias e comunicacións propias da Confraría.",
    "<b>Lexitimación:</b> a súa solicitude e a súa pertenza á Confraría (art. 6.1.b do RXPD). Os datos que mostran as súas crenzas relixiosas, como o "
    "certificado de Bautismo, trátanse porque a Confraría é unha asociación relixiosa sen ánimo de lucro e só os usa cos seus membros, sen comunicalos "
    "fóra dela sen o seu consentimento (art. 9.2.d do RXPD). As comunicacións do apartado 5 baséanse no seu consentimento, que pode retirar en calquera momento.",
    "<b>Destinatarios:</b> non se ceden datos a terceiros, agás obriga legal, a entidade bancaria se elixe a domiciliación e o Bispado de "
    "Mondoñedo-Ferrol cando exerza as facultades que lle recoñecen os Estatutos (art. 16).",
    "<b>Conservación:</b> mentres sexa irmán/irmá e, tras a baixa, o tempo necesario para atender posibles responsabilidades. O nome, o número de "
    "irmán e as datas de alta e baixa poden conservarse no arquivo histórico da Confraría.",
    "<b>Dereitos:</b> pode acceder aos seus datos, rectificalos, suprimilos, opoñerse ao seu tratamento, limitalo e pedir a súa portabilidade, por escrito á "
    f"secretaría ou a {CORREO}. Se non queda satisfeito/a, pode reclamar ante a Axencia Española de Protección de Datos (www.aepd.es)."],
   "res_tit": "Espazo reservado á Confraría",
   "res": [[("Solicitude recibida o", 1), ("Certificado de Bautismo", 1)], [("Aceptación inicial (aspirante) pola Xunta o", 1), ("Nº de irmán/irmá", 1)],
           [("Iniciado/a desde o", 1), ("Admisión definitiva o", 1)]],
   "res_firmas": ["O Confrade Maior", "O Chanceler (Secretario)"],
  },
  "aut": {
   "archivo": "autorizacion-llevadores-menores-gl.pdf", "titulo": "Autorización para participar como portador/a",
   "sub": "Menores de 16 e 17 anos · Procesión da Misericordia · Xoves Santo de 20____",
   "s1": "1. Datos do/da menor",
   "edad": "Idade mínima para ser portador/a: <b>16 anos cumpridos</b>. Os menores de 18 anos necesitan esta autorización, asinada polo seu pai, nai ou representante legal.",
   "f1": [[("Nome e apelidos", 3)], [("DNI / NIE (se o ten)", 1), ("Data de nacemento", 1), ("Nº de irmán/irmá (se o é)", 1)]],
   "s2": "2. Datos do pai, nai ou representante legal",
   "f2": [[("Nome e apelidos", 3)], [("DNI / NIE", 1), ("Relación co/coa menor", 1), ("Correo electrónico", 1.4)],
          [("Domicilio", 2.2), ("Localidade", 1)], [("Teléfono de contacto o día da procesión", 1.2), ("Outro teléfono de urxencia", 1)]],
   "s3": "3. Solicitude e autorización",
   "texto": ["Solicito á Xunta de Goberno que o/a menor participe como portador/a de paso na Procesión da Misericordia, a noite do Xoves "
             "Santo, e nos ensaios e preparativos que organice a Confraría, e <b>autorízoo/a expresamente</b>.",
             "Comprométome a que o/a menor:"],
   "comp": ["se presente á hora que indique a Confraría (segundo o Regulamento, hora e media antes da saída) e volva acompañado/a ou co medio que eu dispoña;",
            "vista pantalón negro, calcetín negro e calzado completamente negro (nunca zapatillas deportivas nin náuticos, e nunca descalzo/a);",
            "siga en todo momento as indicacións do capataz e dos responsables da procesión e cumpra as normas da Confraría."],
   "exp": "A Xunta de Goberno pode apartar do paso a calquera portador/a por mal comportamento ou por incumprir o Regulamento (regra 46).",
   "s4": "4. Saúde e urxencias",
   "salud": [CAJA + " O/a menor non ten ningunha circunstancia de saúde que a Confraría deba coñecer para a súa seguridade.",
             CAJA + " O/a menor ten circunstancias de saúde relevantes para a súa seguridade (alerxias, asma, medicación, lesións…). Indique só o necesario:"],
   "salud_ok": CAJA + " <b>Consinto expresamente</b> que a Confraría coñeza esta información de saúde e a use só para previr e atender unha urxencia durante a actividade.",
   "urg": "En caso de urxencia, autorizo os responsables da Confraría a adoptar as medidas de asistencia imprescindibles, incluído o traslado a un "
          "centro sanitario, e a avisarme nos teléfonos indicados.",
   "firma": ["Sinatura do pai, nai ou representante legal", "Conformidade do/da menor"],
   "rgpd": [
    f"<b>Responsable:</b> {NOMBRE} (Confraría da Misericordia), Pazo da Misericordia, Rúa Misericordia s/n, Viveiro (Lugo). Contacto: {CORREO}.",
    "<b>Finalidade:</b> organizar a participación do/da menor como portador/a, velar pola súa seguridade e avisar a familia se é necesario.",
    "<b>Lexitimación:</b> o consentimento do representante legal (art. 6.1.a do RXPD) e, para os datos de saúde, o seu consentimento expreso "
    "(art. 9.2.a). Nunha urxencia, a protección da vida e da saúde do/da menor (arts. 6.1.d e 9.2.c).",
    "<b>Destinatarios:</b> só os servizos sanitarios e de emerxencia cando sexa necesario, e quen obrigue a lei.",
    "<b>Conservación:</b> ata o final da Semana Santa do ano indicado. Os datos de saúde destrúense entón. Se houbese un incidente, "
    "conservarase o necesario o tempo preciso para atender posibles responsabilidades.",
    "<b>Dereitos:</b> pode acceder, rectificar, suprimir, opoñerse, limitar, pedir a portabilidade e retirar o consentimento en calquera momento, por "
    f"escrito á secretaría ou a {CORREO}. Pode reclamar ante a Axencia Española de Protección de Datos (www.aepd.es)."],
   "res_tit": "Espazo reservado á Confraría",
   "res": [[("Recibida o", 1), ("Por (cargo)", 1), ("Idade comprobada", 1)]],
  },
 },
}


def cabecera(t, x):
    logo = Image(LOGO, width=15 * mm, height=25 * mm)
    tab = Table([[logo, [P(x["titulo"], "tit"), P(x["sub"], "sub")]]], colWidths=[20 * mm, ANCHO - 20 * mm])
    tab.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    return [tab, Spacer(1, 2)]


def lista(items, caja=False):
    return [P((CAJA + " " if caja else "• ") + i) for i in items]


def rgpd(t, x):
    return [KeepTogether([P(t["rgpd_tit"], "sec")] + [P(r, "peq") for r in x["rgpd"]])]


def firma_bloque(t, etiquetas):
    return KeepTogether([Spacer(1, 6), P(t["lugar_fecha"]), Spacer(1, 4), firmas(etiquetas)])


def solicitud(t):
    x = t["sol"]
    h = cabecera(t, x)
    h += [P(x["s1"], "sec")] + campos(x["f1"])
    h += [P(x["s2"], "sec"), P(x["decl"])] + lista(x["req"]) + [Spacer(1, 3), P(x["etapas"], "peq")]
    h += [KeepTogether([P(x["s3"], "sec"), P(x["menor"], "peq")] + campos(x["f3"]) + [Spacer(1, 4), firmas(x["firma3"])])]
    h += [KeepTogether([P(x["s4"], "sec"), P(x["pago_int"])] + lista(x["pago"], caja=True))]
    h += [P(x["s5"], "sec"), P(x["com"])]
    h += [firma_bloque(t, x["firma"])]
    h += rgpd(t, x)
    h += [KeepTogether([P(x["res_tit"], "sec")] + campos(x["res"]) + [Spacer(1, 6), firmas(x["res_firmas"])])]
    return h


def autorizacion(t):
    x = t["aut"]
    h = cabecera(t, x)
    h += [P(x["edad"], "peq"), P(x["s1"], "sec")] + campos(x["f1"])
    h += [P(x["s2"], "sec")] + campos(x["f2"])
    h += [P(x["s3"], "sec"), P(x["texto"][0]), P(x["texto"][1])] + lista(x["comp"]) + [P(x["exp"], "peq")]
    h += [KeepTogether([P(x["s4"], "sec")] + [P(s) for s in x["salud"]] + campos([[("", 1)], [("", 1)]]) + [Spacer(1, 4), P(x["salud_ok"]), P(x["urg"])])]
    h += [firma_bloque(t, x["firma"])]
    h += rgpd(t, x)
    h += [KeepTogether([P(x["res_tit"], "sec")] + campos(x["res"]))]
    return h


def pie(t, titulo):
    def dibujar(c, doc):
        c.saveState()
        c.setTitle(titulo)
        c.setAuthor("")
        c.setCreator("")
        c.setProducer("Cofradía de la Misericordia · Viveiro")
        if not OFICIAL:
            c.setFillColor(colors.Color(0.48, 0.06, 0.12, alpha=0.07))
            c.setFont("Serif-B", 54)
            c.translate(A4[0] / 2, A4[1] / 2)
            c.rotate(40)
            c.drawCentredString(0, 0, t["marca"])
            c.rotate(-40)
            c.translate(-A4[0] / 2, -A4[1] / 2)
        c.setFont("Serif", 7.5)
        c.setFillColor(ROJO if not OFICIAL else colors.HexColor("#555555"))
        c.drawString(18 * mm, 10 * mm, t["pie_prop"] if not OFICIAL else t["pie_of"].format(f=OFICIAL))
        c.setFillColor(colors.HexColor("#555555"))
        c.drawRightString(A4[0] - 18 * mm, 10 * mm, t["pag"].format(n=doc.page))
        c.restoreState()
    return dibujar


def _logo():
    """Escudo reducido (el PNG de la web pesa demasiado para un formulario impreso a 15 mm)."""
    import io
    from PIL import Image as Pil
    im = Pil.open(RAIZ / "img/logo.png").convert("RGBA")
    im.thumbnail((180, 300))
    fondo = Pil.new("RGB", im.size, "white")
    fondo.paste(im, mask=im.split()[3])
    b = io.BytesIO()
    fondo.save(b, "JPEG", quality=88)
    b.seek(0)
    return b


LOGO = None


def generar():
    global LOGO
    sys.path.insert(0, str(RAIZ / "scripts"))
    from documentos import limpiar
    salida = RAIZ / "documentos"
    salida.mkdir(exist_ok=True)
    for l, t in T.items():
        for clave, funcion in (("sol", solicitud), ("aut", autorizacion)):
            x = t[clave]
            ruta = salida / x["archivo"]
            LOGO = _logo()
            tmp = ruta.with_suffix(".tmp.pdf")
            doc = SimpleDocTemplate(str(tmp), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=14 * mm,
                                    bottomMargin=17 * mm, title=x["titulo"], author="", subject="", creator="", lang=l)
            f = pie(t, x["titulo"])
            doc.build(funcion(t), onFirstPage=f, onLaterPages=f)
            limpiar(tmp, ruta, x["titulo"], idioma="gl-ES" if l == "gl" else "es-ES")
            tmp.unlink()
            print("•", ruta.relative_to(RAIZ))


if __name__ == "__main__":
    generar()
