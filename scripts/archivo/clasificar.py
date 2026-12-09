"""Clasificación editorial del archivo histórico: categorías, tipo de entrada y estado de publicación.

Reglas deterministas (mismo resultado en cada ejecución). Las decisiones manuales de la Junta o del
responsable se guardan aparte, en el archivo privado (decisiones.json), y tienen prioridad sobre estas reglas.
"""
import re
from comun import plano

CATEGORIAS = {   # clave: [castellano, gallego]
    "historia": ["Historia de la Cofradía", "Historia da Confraría"],
    "ecce-homo": ["Santísimo Ecce-Homo", "Santísimo Ecce-Homo"],
    "clemencia": ["Nuestra Señora de la Clemencia", "Nosa Señora da Clemencia"],
    "semana-santa": ["Semana Santa", "Semana Santa"],
    "procesiones": ["Procesiones", "Procesións"],
    "cultos": ["Cultos y Eucaristías", "Cultos e Eucaristías"],
    "tres-gracias": ["Tres Gracias", "Tres Grazas"],
    "patrimonio": ["Patrimonio", "Patrimonio"],
    "tronos": ["Tronos", "Tronos"],
    "orfebreria": ["Orfebrería", "Ourivaría"],
    "musica": ["Acompañamiento musical", "Acompañamento musical"],
    "grupo-joven": ["Grupo Joven", "Grupo Mozo"],
    "hermandad": ["Vida de Hermandad", "Vida de Irmandade"],
    "actividades": ["Actividades", "Actividades"],
    "obra-social": ["Obra social", "Obra social"],
    "comunicados": ["Comunicados oficiales", "Comunicados oficiais"],
    "nombramientos": ["Nombramientos", "Nomeamentos"],
    "aniversarios": ["Aniversarios", "Aniversarios"],
    "in-memoriam": ["In memoriam", "In memoriam"],
    "extraordinarias": ["Procesiones extraordinarias", "Procesións extraordinarias"],
}

# Palabras (sin tildes, en minúsculas) → categoría. Se buscan en el título y en el resumen.
REGLAS = [
    ("historia", r"ereccion|bienvenidos|libro de reglas|propiedad|primer[ao]? procesion|nueva imagen para nuestra"),
    ("ecce-homo", r"ecce ?-?homo|eccehomo"),
    ("clemencia", r"clemencia"),
    ("semana-santa", r"semana santa|semana mayor|cartel de (la|nuestra) semana|cartel 20|pregoner|adral|cuaresma|ceniza|jueves santo|viernes de dolores|sabado de pasion|capilla procesional|folleto de mano|programa de mano"),
    ("procesiones", r"procesion|cortejo|recorrido|llevador|ensayos|magna|\bpasos?\b"),
    ("cultos", r"eucarist|\bmisa|novena|novenario|septenario|triduo|animas|requiem|funeral|divina misericordia|oracion|santa cruz|vigilia|tercer (viernes|sabado|virnes)|sagrario|altares de culto|bendicion"),
    ("tres-gracias", r"tres gracias"),
    ("patrimonio", r"imagen|imagenes|estandarte|dosel|corona|libro de reglas|fachada|trono|orfebreria|restauracion"),
    ("tronos", r"trono|\bandas\b"),
    ("orfebreria", r"orfebreria|corona de|nueva corona|la corona|libro de reglas"),
    ("musica", r"\bbandas?\b|musical|gaitas|agrupacion musical|a\. ?m\.|cctt|poema musicado"),
    ("grupo-joven", r"grupo joven|jovenes cofrades"),
    ("hermandad", r"asamblea|cena de hermandad|romeria|loteria|reintegro|programacion|programa anual|partido|taller de costura|oficina|recogida de|libro pregon|navidad|nochebuena|felicitacion|el verbo se hizo|nacido un salvador|dios ha nacido|os deseamos|retomamos|se termina el mes|foto de familia|cada cosa a su sitio"),
    ("actividades", r"charla|formacion|encuentro|curso|peregrin|proyeccion|entrevista|blog|video|album|jubileo|homenaje|lugo"),
    ("obra-social", r"solidari|recogida de leche|benefic|inundaciones|gentes del mar"),
    ("comunicados", r"suspend|cancel|noticia que nunca|elecciones|candidatura|junta de gobierno|toma de posesion|nombramientos y ceses|confirma|ereccion|a lo que tenemos|adelantamos|nuevos horarios|vacante|apoyo rotundo|luto"),
    ("nombramientos", r"nombrad|nombramiento|pregoner|nuevo obispo|bienvenido sr\. obispo|nuevo parroco|capellan|delegado|administrador diocesano|toma de posesion de d\.|confirma en el cargo|confirmacion de la eleccion"),
    ("aniversarios", r"aniversario|un ano de la llegada|llevas dos anos|cumples anos"),
    ("in-memoriam", r"fallece|fallecimiento|pesame|peseme|fallecidas"),
    ("extraordinarias", r"extraordinari|magna|traslado|coronacion canonica|clausura del ano|pernoscta en clausura|entronizada"),
]

ANUNCIO = re.compile(r"\bmanana\b|^este (sabado|viernes|domingo)|^el (sabado|viernes|domingo|dia) \d|hoy comienza|^comienza|^comienzan|sera |convoca|^convocad|ya esta (disponible|a la venta)|ya llega|ya se acerca|se bendecira|presidira|abrira|cerrara|estrenara|celebraremos|tendremos|celebramos nuestra|colaboraremos|estaremos|^programacion|^programa anual|quedan solo|en una semana|en unas horas|empieza|^hoy,? (tercer|misa|eucaristia|asamblea|toma|a las)|anuncia|invita|convocatoria", re.I)

# Entradas con datos de personas que deben revisarse antes de publicar ni siquiera su ficha (decisión de la Junta)
RETENER = [
    (r"\bfallece|fallecimiento|pesame|peseme", "Fallecimiento de una persona concreta: publicar su ficha requiere el criterio de la Junta (y, si procede, de la familia)."),
    (r"dimision de", "Nombra a una persona en un cese o dimisión: requiere revisión."),
]
NO_RETENER = re.compile(r"concepcionistas recientemente fallecidas|victimas|galicia esta de luto")

# Títulos editoriales: solo erratas evidentes del original (el original se conserva y se muestra)
ERRATAS = [("nueveo", "nuevo"), ("Seman Santa", "Semana Santa"), ("Luturgia", "Liturgia"), ("Covocadas", "Convocadas"),
           ("Extraordianaria", "Extraordinaria"), ("cofrdades", "cofrades"), ("novana", "novena"), ("hermanadad", "hermandad"),
           ("Cofardía", "Cofradía"), ("Predro", "Pedro"), ("péseme", "pésame"), ("Capellàn normbrado Canònigo", "Capellán nombrado Canónigo"),
           ("intensiones", "intenciones"), ("virnes", "viernes"), ("SemanaSanta", "Semana Santa"), ("Funcion de Animas", "Función de Ánimas"),
           ("Solemne Funcion", "Solemne Función"), ("Santisimo", "Santísimo"), ("Cofradia.", "Cofradía."), ("Eucaristia", "Eucaristía"),
           ("sabado", "sábado"), ("Sabado", "Sábado"), ("reune", "reúne"), ("pernoscta", "pernocta"), ("Mistra", "Ministra"),
           ("Romeria", "Romería"), ("Loteria", "Lotería"), ("sera la", "será la"), ("Juan XXXIII", "Juan XXIII"), ("Jimenez", "Jiménez"),
           ("historico", "histórico"), ("Beltran", "Beltrán"), ("Sanchez Monge", "Sánchez Monge"), ("Emerito", "Emérito"), ("LLegó", "Llegó")]

SIN_TITULO = {"el-dia-1-de-marzo-sera-primer-viernes": "El día 1 de marzo será primer viernes…"}

# Acontecimientos destacados para entender la historia de la Cofradía: id → resumen en gallego (traducción
# revisable del resumen en castellano). Solo entradas cuyo contenido se ha leído completo o con datos claros.
DESTACADAS = {
    "2009-07-bienvenidos": "Mensaxe de benvida coa que a Confraría estreou o seu blog oficial, con sede no Pazo da Misericordia.",
    "2009-09-nueva-imagen-para-nuestra-cofradia": "Informa da doazón anónima á Confraría dunha imaxe de Nosa Señora da Clemencia, obra de Francisco Gijón.",
    "2009-12-nuestro-capellan-nombrado-canonigo-de": "D. José Bello Lagüela, capelán da Confraría desde a súa fundación, é nomeado cóengo da catedral de Mondoñedo.",
    "2010-01-un-regalo-para-todos-vosotros": "Mostra o rostro restaurado da Virxe e convida á súa procesión de traslado.",
    "2010-02-solemne-bendicion-y-consagracion-de": "Convocatoria á bendición da nova imaxe na igrexa das Concepcionistas.",
    "2010-04-blog-post": "Fotografías da procesión extraordinaria de traslado da Virxe da Clemencia.",
    "2010-07-el-trono-de-nuestra-senora-de-la": "Chega a Viveiro o trono da Clemencia, procedente dunha confraría de Córdoba.",
    "2011-02-los-cofrades-se-decantan-por-el-jueves": "Os confrades votan levar a nova procesión ao Xoves Santo.",
    "2011-03-presentacion-de-parte-de-la-orfebreria": "Parte da ourivaría do novo trono da Virxe da Clemencia.",
    "2011-04-se-acabo-la-semana-santa-2011": "Balance da Semana Santa de 2011, coa nova procesión na rúa.",
    "2013-04-nuestra-semana-santa-ya-es-de-interes": "A Semana Santa de Viveiro é declarada de Interese Turístico Internacional.",
    "2013-04-suspendida-la-procesion-penitencial-de": "Suspéndese a procesión pola chuvia.",
    "2013-09-celebracion-de-despedida-de-nuestro": "Misa de despedida de D. José Bello Lagüela, párroco e capelán, que pasa a ser reitor do Seminario Menor de Mondoñedo.",
    "2013-09-se-suspende-la-procesion-magna-causa-de": "A Xunta de Confrarías suspende pola chuvia a procesión Magna extraordinaria.",
    "2014-04-bendicion-y-presentacion-del-nuevo": "Bendición do novo estandarte da Confraría.",
    "2015-11-en-diciembre-ntra-sra-de-la-clemencia": "Anuncia o traslado extraordinario da Virxe da Clemencia ao convento o 7 de decembro.",
    "2016-02-refrendada-la-adquisicion-del-nuevo": "A Asemblea aproba por unanimidade a compra dun novo trono para o Ecce-Homo.",
    "2016-03-presentacion-del-nueveo-trono": "Crónica da bendición do trono procesional que pertenceu a unha confraría de Alcalá de Guadaíra, adaptado para o seu uso en Viveiro.",
    "2018-03-suapendida-la-procesion-de-la": "A Xunta de Goberno suspende por unanimidade a procesión pola chuvia.",
    "2019-04-cancelada-nuestra-procesion-de-semana": "A procesión de Semana Santa suspéndese pola mala previsión meteorolóxica.",
    "2020-03-la-noticia-que-nunca-quisimos-dar": "Comunicado da suspensión dos actos da Semana Santa de 2020, con invitación á oración persoal.",
    "2020-05-el-trono-del-santisimo-eccehomo-ya-es": "O trono do Santísimo Ecce-Homo pasa a ser propiedade da Confraría.",
    "2021-08-restauracion-del-trono-del-santisimo": "Restauración do paso do Ecce-Homo, aprobada en asemblea.",
    "2022-04-presentacion-del-proyecto-de-la-corona": "Presentación do proxecto da Coroa e das novidades da Confraría para a Semana Santa.",
    "2023-03-el-sabado-4-de-marzo-se-bendecira-la": "Anuncia a bendición da nova Coroa na Eucaristía do sábado 4 de marzo.",
    "2023-10-ereccion-de-la-cofradia": "O bispo erixe canonicamente a Confraría o 18 de outubro de 2023, despois de dezasete anos de espera.",
    "2024-03-estrenamos-libro-de-reglas": "Novo libro de regras estreado na procesión, obra de ourives de Ciudad Real.",
    "2025-01-dos-nuevas-imagenes-para-nuestra": "Unha doazón permitirá incorporar ao patrimonio as imaxes de San Xoán e María Magdalena.",
    "2025-03-adelantamos-el-horario-de-nuestra": "A procesión do Xoves Santo sae tres cuartos de hora antes para evitar unha madrugada tan longa.",
}

# Resúmenes en castellano reescritos tras leer la entrada completa (el resto procede del resumen del feed)
RESUMEN_ES = {
    "2009-09-nueva-imagen-para-nuestra-cofradia": "Informa de la donación anónima a la Cofradía de una imagen de Nuestra Señora de la Clemencia, obra de Francisco Gijón.",
    "2009-12-nuestro-capellan-nombrado-canonigo-de": "D. José Bello Lagüela, capellán de la Cofradía desde su fundación, es nombrado canónigo de la catedral de Mondoñedo.",
    "2013-09-celebracion-de-despedida-de-nuestro": "Misa de despedida de D. José Bello Lagüela, párroco y capellán, que pasa a ser rector del Seminario Menor de Mondoñedo.",
    "2016-03-presentacion-del-nueveo-trono": "Crónica de la bendición del trono procesional que perteneció a una cofradía de Alcalá de Guadaíra, adaptado para su uso en Viveiro.",
    "2023-10-ereccion-de-la-cofradia": "El obispo erige canónicamente la Cofradía el 18 de octubre de 2023, tras diecisiete años de espera.",
}
LEIDAS = set(RESUMEN_ES) | {"2009-07-bienvenidos", "2010-01-un-regalo-para-todos-vosotros", "2010-02-solemne-bendicion-y-consagracion-de",
                            "2010-07-el-trono-de-nuestra-senora-de-la", "2011-04-se-acabo-la-semana-santa-2011", "2021-08-restauracion-del-trono-del-santisimo"}


def categorias(titulo: str, resumen: str) -> list:
    t = plano(f"{titulo} · {resumen}")
    cats = [c for c, r in REGLAS if re.search(r, t)]
    return cats or ["hermandad"]


def tipo(titulo: str, resumen: str) -> str:
    """«anuncio»: la entrada anunciaba algo futuro (no prueba que se celebrara). «entrada»: resto."""
    return "anuncio" if ANUNCIO.search(plano(titulo)) or re.match(r"(anuncia|convoca|invitacion|invita|aviso|convocatoria|recordatorio)", plano(resumen)) else "entrada"


def retener(titulo: str, resumen: str):
    t = plano(f"{titulo} · {resumen}")
    if NO_RETENER.search(t):
        return None
    for r, motivo in RETENER:
        if re.search(r, t):
            return motivo
    return None


def titulo_editorial(titulo: str, url_nombre: str) -> str:
    t = (titulo or "").strip()
    if not t:   # entrada sin título: se reconstruye de la dirección (con tildes revisadas a mano si constan) y se indica
        t = SIN_TITULO.get(url_nombre) or url_nombre.replace("-", " ").capitalize() + "…"
    for a, b in ERRATAS:
        t = t.replace(a, b)
    t = re.sub(r"!{2,}", "!", t)
    t = re.sub(r"(?<!\.)\.$", "", t)   # sin punto final (los puntos suspensivos se conservan)
    t = re.sub(r"\s+", " ", t)
    return t
