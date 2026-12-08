#!/usr/bin/env python3
"""Inventario público de fuentes y derechos (pack 24): datos/derechos.json.

    python3 scripts/inventario_derechos.py              # regenera datos/derechos.json a partir de los datos de la web
    python3 scripts/inventario_derechos.py --comprobar  # código 1 si alguna foto, documento o recurso no tiene ficha

Qué es: una ficha por recurso con lo MÍNIMO que se puede publicar (autor, procedencia, titular, estado de la
autorización, alcance y crédito). Qué NO es: el archivo de autorizaciones. Los documentos firmados, contratos,
facturas y datos personales se guardan fuera de este repositorio público, en el almacenamiento que autorice la Junta;
aquí solo se apunta una referencia opaca (campo «ref_privada», p. ej. «AUT-2027-003») para poder encontrarlos.

Las fichas que no salen de los datos (vídeo, textos, tipografías, cartografía…) están en FIJAS. Las de fotos y
documentos se generan de datos/galeria.json, datos/documentos.json e img/. Cambia «estado» solo con constancia: una
compra o un encargo no conceden por sí solos todos los derechos de explotación (deben constar por escrito).
"""
import json, sys
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "datos/derechos.json"
HOY = "2026-12-08"
ESTADOS = {
    "documentada": "Autorización documentada (consta por escrito fuera del repositorio)",
    "comunicada": "Autorización comunicada, pendiente de documentar por escrito",
    "dominio-publico": "Dominio público",
    "licencia": "Licencia que permite reutilizarlo (indicada en la ficha)",
    "propia": "Obra propia hecha para la web",
    "desconocidos": "Derechos desconocidos: no reutilizar fuera de la web hasta aclararlos",
    "pendiente-aprobacion": "Publicación pendiente de aprobación",
}
CAMPOS = ["id", "titulo", "tipo", "autor", "procedencia", "fuente", "fecha", "titular", "estado", "alcance", "credito", "revisado", "observaciones", "ref_privada"]

FIJAS = [
    dict(id="video-portada", titulo="Vídeo de la portada", tipo="vídeo", autor="Xunta de Cofradías de la Semana Santa de Viveiro", procedencia="Canal de YouTube de la Xunta", fuente="YouTube (inserción con youtube-nocookie.com; no se copia el archivo)", fecha="", titular="Xunta de Cofradías de la Semana Santa de Viveiro", estado="desconocidos", alcance="Solo inserción del reproductor de YouTube en la portada", credito="Vídeo de la portada: Xunta de Cofradías de la Semana Santa de Viveiro (YouTube)", observaciones="Para alojar una copia propia o recortarlo hace falta autorización escrita de la Xunta (docs/investigacion.md). Pendiente de confirmar si consta permiso para la inserción."),
    dict(id="texto-biblia-torres-amat", titulo="Texto del Evangelio del día", tipo="texto", autor="Félix Torres Amat (traducción)", procedencia="Biblia de Torres Amat (1836), datos/biblia/", fuente="Edición de dominio público", fecha="1836", titular="—", estado="dominio-publico", alcance="Sin restricción", credito="Biblia de Torres Amat (1836)", observaciones="No se sustituye por otra traducción sin comprobar antes sus derechos (pack 24, apartado 8)."),
    dict(id="datos-liturgia-vatican-news", titulo="Nombre litúrgico del día y cita del Evangelio", tipo="datos", autor="Vatican News", procedencia="vaticannews.va (página diaria del Evangelio)", fuente="scripts/evangelio.py", fecha="diaria", titular="Dicasterio para la Comunicación de la Santa Sede", estado="desconocidos", alcance="Solo el nombre de la celebración y la referencia bíblica; el texto no se toma de allí", credito="", observaciones="Son datos fácticos, pero no consta revisión de las condiciones de uso de Vatican News. Revisión jurídica pendiente."),
    dict(id="tipografias", titulo="Tipografías Cinzel, Cormorant Garamond y Montserrat", tipo="tipografía", autor="The Cinzel Project Authors; The Cormorant Project Authors; The Montserrat Project Authors", procedencia="Fontsource (subconjunto latino), fuentes/", fuente="fuentes/LICENCIAS.txt", fecha="", titular="Sus autores", estado="licencia", alcance="SIL Open Font License 1.1", credito="fuentes/LICENCIAS.txt", observaciones="La versión recortada de la letra de texto (serif-misericordia) es una obra derivada permitida por la OFL con nombre propio."),
    dict(id="recorrido-esquema", titulo="Plano esquemático del recorrido procesional", tipo="cartografía", autor="Web de la Cofradía", procedencia="Dibujo propio a partir del recorrido publicado por la Cofradía", fuente="datos/recorrido.json", fecha="2026", titular="Cofradía de la Misericordia", estado="propia", alcance="Web y juegos", credito="", observaciones="Es un esquema, no un mapa a escala; no usa cartografía de terceros."),
    dict(id="noticias-blog-antiguo", titulo="Noticias recuperadas del blog de la Cofradía (2009–2026)", tipo="texto e imágenes", autor="Cofradía de la Misericordia", procedencia="Blog antiguo de la Cofradía", fuente="datos/archivo/", fecha="2009–2026", titular="Cofradía de la Misericordia", estado="comunicada", alcance="Archivo histórico de la web", credito="Archivo histórico de la Cofradía", observaciones="Pueden contener fotos de terceros sin crédito: no reutilizar fuera del archivo sin revisarlas."),
    dict(id="escudo", titulo="Escudo y logotipo de la Cofradía", tipo="ilustración", autor="Cofradía de la Misericordia", procedencia="Archivo de la Cofradía", fuente="img/logo.png", fecha="", titular="Cofradía de la Misericordia", estado="comunicada", alcance="Identificación de la Cofradía en su web", credito="", observaciones="Emblema institucional: su uso por terceros requiere permiso de la Junta."),
    dict(id="juegos-contenido", titulo="Textos, preguntas y simulaciones de los juegos", tipo="texto", autor="Web de la Cofradía", procedencia="Redacción propia a partir de fuentes verificadas", fuente="datos/juegos/", fecha="2026", titular="Cofradía de la Misericordia", estado="propia", alcance="Juegos de la web", credito="", observaciones="Las fotos que usan los juegos son las de la galería y sus fichas mandan. Lo simulado del Manager no es información institucional."),
    dict(id="musica", titulo="Música", tipo="música", autor="", procedencia="", fuente="", fecha="", titular="", estado="pendiente-aprobacion", alcance="Ninguno: la web y los juegos no usan música", credito="", observaciones="Cualquier grabación de bandas necesita autorización escrita de la banda y de los titulares de la obra antes de publicarse."),
    dict(id="modelos-3d", titulo="Modelos 3D", tipo="modelo 3D", autor="", procedencia="", fuente="", fecha="", titular="", estado="pendiente-aprobacion", alcance="Ninguno: no hay modelos 3D publicados", credito="", observaciones="Reservado para el futuro museo virtual."),
]


def fotos():
    g = json.loads((RAIZ / "datos/galeria.json").read_text(encoding="utf-8"))
    out = []
    for f in g["fotos"]:
        autor = f.get("autor")
        if autor == "María Simón":
            est, tit, obs = "comunicada", "María Simón", "Encargo o cesión comunicada: falta constancia escrita del alcance (web, redes, impresos, juegos)."
        elif autor == "Archivo de la Cofradía":
            est, tit, obs = "comunicada", "Cofradía de la Misericordia (autor de la foto sin identificar)", "Foto del archivo propio: conviene identificar al autor."
        else:
            est, tit, obs = "desconocidos", "Desconocido", "Autor pendiente de identificar (así se indica en la galería)."
        out.append(dict(id="foto-" + Path(f["archivo"]).stem, titulo=f["titulo"]["es"] if isinstance(f["titulo"], dict) else f["titulo"], tipo="fotografía",
                        autor=autor or "Pendiente de identificar", procedencia="Galería de la web", fuente="img/galeria/" + f["archivo"], fecha="", titular=tit,
                        estado=est, alcance="Web de la Cofradía (galería, páginas y juegos)", credito=f"Foto: {autor}" if autor else "Autor pendiente de identificar", observaciones=obs))
    # Fotos de la web fuera de la galería (cabeceras, portada, noticias): el crédito general las atribuye a María Simón
    en_galeria = {"img/galeria/" + f["archivo"] for f in g["fotos"]}
    for p in sorted((RAIZ / "img").glob("*.jpg")):
        r = "img/" + p.name
        if r in en_galeria: continue
        out.append(dict(id="foto-" + p.stem, titulo=p.stem.replace("-", " ").capitalize(), tipo="fotografía", autor="María Simón (según el crédito general de la web)",
                        procedencia="Fotos de la web", fuente=r, fecha="", titular="María Simón", estado="comunicada", alcance="Web de la Cofradía",
                        credito="Fotografías: María Simón", observaciones="Confirmar la autoría de cada una: el crédito general no lo detalla foto a foto."))
    return out


def documentos():
    d = json.loads((RAIZ / "datos/documentos.json").read_text(encoding="utf-8"))["documentos"]
    out = []
    for x in d:
        t = x["titulo"]; t = t[0] if isinstance(t, list) else (t.get("es") if isinstance(t, dict) else t)
        propuesta = x.get("grupo") == "formularios" or "propuesta" in json.dumps(x.get("estado_txt", ""), ensure_ascii=False).lower()
        out.append(dict(id="doc-" + x["id"], titulo=t, tipo="documento", autor="Cofradía de la Misericordia", procedencia="Documentación oficial de la Cofradía",
                        fuente=x["archivo"] if x["archivo"].startswith("documentos/") else "documentos/" + x["archivo"], fecha=x.get("fecha", ""), titular="Cofradía de la Misericordia",
                        estado="pendiente-aprobacion" if propuesta else "comunicada", alcance="Descarga en la web",
                        credito="", observaciones="Formulario propuesto: no usar hasta su aprobación por la Junta." if propuesta else "Publicación comunicada por el responsable; sin datos personales (revisado con scripts/documentos.py)."))
    return out


def generar():
    fichas = FIJAS + fotos() + documentos()
    for f in fichas:
        f.setdefault("revisado", HOY); f.setdefault("ref_privada", "")
        for k in CAMPOS: f.setdefault(k, "")
    return {"_ayuda": __doc__.strip().splitlines()[0] + " Generado por scripts/inventario_derechos.py; los estados se explican en «estados».",
            "estados": ESTADOS, "campos": CAMPOS, "fichas": [{k: f[k] for k in CAMPOS} for f in fichas]}


def comprobar():
    d = json.loads(SALIDA.read_text(encoding="utf-8")) if SALIDA.exists() else {"fichas": []}
    nuevo = generar(); err = []
    ids = [f["id"] for f in d["fichas"]]
    if len(ids) != len(set(ids)): err.append("identificadores repetidos")
    fuentes = {f["fuente"] for f in d["fichas"]}
    for f in nuevo["fichas"]:
        if f["fuente"].startswith(("img/", "documentos/")) and f["fuente"] not in fuentes: err.append(f"sin ficha: {f['fuente']}")
    for f in d["fichas"]:
        if f["estado"] not in ESTADOS: err.append(f"{f['id']}: estado desconocido «{f['estado']}»")
        if f["fuente"].startswith(("img/", "documentos/")) and not (RAIZ / f["fuente"]).exists(): err.append(f"{f['id']}: el archivo {f['fuente']} no existe")
        if f["ref_privada"] and not __import__("re").fullmatch(r"[A-Z]{2,5}-\d{4}-\d{3}", f["ref_privada"]): err.append(f"{f['id']}: ref_privada debe ser una referencia opaca (p. ej. AUT-2027-003)")
    return err


if __name__ == "__main__":
    if "--comprobar" in sys.argv:
        e = comprobar()
        for x in e: print("✘", x)
        print("✔ Inventario de derechos completo" if not e else f"✘ {len(e)} problema(s)")
        sys.exit(1 if e else 0)
    d = generar()
    # Conserva lo que se haya editado a mano en las fichas existentes (estado, referencia privada, observaciones…)
    if SALIDA.exists():
        viejo = {f["id"]: f for f in json.loads(SALIDA.read_text(encoding="utf-8"))["fichas"]}
        d["fichas"] = [viejo.get(f["id"], f) for f in d["fichas"]]
    SALIDA.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    from collections import Counter
    print(f"✔ {SALIDA.relative_to(RAIZ)}: {len(d['fichas'])} fichas · " + ", ".join(f"{k} {v}" for k, v in Counter(f["estado"] for f in d["fichas"]).items()))
