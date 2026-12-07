#!/usr/bin/env python3
"""Prepara y revisa los PDF de «Documentación oficial» (documentos/, datos/documentos.json).

    python3 scripts/documentos.py originales CARPETA   convierte los originales de la Cofradía a PDF públicos
    python3 scripts/documentos.py revisar               revisa los PDF de documentos/ (lo usa también comprobar.py)

Originales que espera CARPETA (no se guardan en el repositorio: el repositorio es público y la solicitud y la
circular originales llevan la cuenta bancaria y teléfonos particulares):
    estatutos.doc        Estatutos de 2023 (Word)
    reglamento.doc       Reglamento de Régimen Interno de 30-12-2007 (Word)
    circular-2026.pdf    Circular y programación anual de 10-01-2026 (solo se publica la página 2, la programación)

La conversión no toca el texto: LibreOffice exporta el Word tal cual y de la circular se copia la página sin
cambios. Después se borran los metadatos (autor, último editor, título heredado de otra plantilla, XMP) y se
guarda sin flujos de objetos para que la revisión sin dependencias de comprobar.py pueda leer el diccionario Info.
Los formularios se generan aparte con scripts/formularios.py.
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DOCS = RAIZ / "documentos"
TITULOS = {
    "estatutos-2023.pdf": "Estatutos de la Cofradía de la Misericordia (2023)",
    "reglamento-regimen-interno-2007.pdf": "Reglamento de Régimen Interno de la Cofradía de la Misericordia (30-12-2007)",
    "programacion-anual-2026.pdf": "Programación anual de actividades 2026 · Cofradía de la Misericordia",
}
# Lo único que puede aparecer en un PDF público: teléfono y correos oficiales de la circular de 10-01-2026
PERMITIDOS = {"622259734", "miserviveiro@gmail.com", "eccehomo_misericordia_viveiro@hotmail.com"}
SOSPECHOSO = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+|(?<!\d)[6789]\d{2}[ .]?\d{3}[ .]?\d{3}(?!\d)|\bES\d{2}[ -]?\d{4}|\b\d{8}[A-HJ-NP-TV-Z]\b|\b[XYZ]\d{7}[A-Z]\b")
INFO_PERMITIDA = {"/Title", "/Producer", "/CreationDate", "/ModDate", "/Lang"}


def limpiar(origen: Path, destino: Path, titulo: str, paginas=None, idioma="es-ES"):
    import pikepdf
    with pikepdf.open(origen) as pdf:
        if paginas:
            nuevo = pikepdf.new()
            for p in paginas:
                nuevo.pages.append(pdf.pages[p - 1])
            pdf = nuevo
        with pdf.open_metadata(set_pikepdf_as_editor=False) as meta:   # XMP: vacío
            for k in list(meta.keys()):
                del meta[k]
        if "/Metadata" in pdf.Root:
            del pdf.Root.Metadata
        pdf.docinfo = pdf.make_indirect(pikepdf.Dictionary(Title=titulo, Producer="Cofradía de la Misericordia · Viveiro"))
        pdf.Root.Lang = pikepdf.String(idioma)
        pdf.save(destino, object_stream_mode=pikepdf.ObjectStreamMode.disable, compress_streams=True,
                 recompress_flate=True, linearize=True, deterministic_id=True)


def originales(carpeta: Path):
    DOCS.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for doc, salida in (("estatutos.doc", "estatutos-2023.pdf"), ("reglamento.doc", "reglamento-regimen-interno-2007.pdf")):
            subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", tmp, str(carpeta / doc)],
                           check=True, capture_output=True, timeout=300)
            limpiar(Path(tmp) / doc.replace(".doc", ".pdf"), DOCS / salida, TITULOS[salida])
        limpiar(carpeta / "circular-2026.pdf", DOCS / "programacion-anual-2026.pdf", TITULOS["programacion-anual-2026.pdf"], paginas=[2])
    revisar(estricto=True)


def problemas_info(datos: bytes):
    """Claves del diccionario Info que no están permitidas (autor, programa, empresa…). Sin dependencias."""
    malas = []
    for m in re.finditer(rb"/Info\s+(\d+)\s+0\s+R", datos):
        obj = re.search(rb"(?<!\d)" + m.group(1) + rb"\s+0\s+obj\s*<<(.*?)>>\s*endobj", datos, re.S)
        if obj:
            for k in re.findall(rb"/([A-Za-z]+)\s*[(<]", obj.group(1)):
                if "/" + k.decode() not in INFO_PERMITIDA:
                    malas.append(k.decode())
    if b"/Metadata" in datos and b"<x:xmpmeta" in datos:
        malas.append("XMP")
    return malas


def texto(pdf: Path):
    try:
        from pypdf import PdfReader
    except ImportError:
        return None
    return "\n".join(p.extract_text() or "" for p in PdfReader(pdf).pages)


def revisar(estricto=False):
    errores = []
    for pdf in sorted(DOCS.glob("*.pdf")):
        datos = pdf.read_bytes()
        if not datos.startswith(b"%PDF-"):
            errores.append(f"{pdf.name}: no es un PDF")
            continue
        malas = problemas_info(datos)
        if malas:
            errores.append(f"{pdf.name}: metadatos no permitidos {malas}")
        if b"/AcroForm" in datos or b"/JavaScript" in datos or b"/JS " in datos or b"/EmbeddedFile" in datos:
            errores.append(f"{pdf.name}: lleva campos rellenables, JavaScript o adjuntos")
        t = texto(pdf)
        if t is None:
            if estricto:
                errores.append("pypdf no está instalado: no se ha podido revisar el texto")
            continue
        for x in SOSPECHOSO.findall(t):
            if re.sub(r"[ .]", "", x.rstrip(".")) not in PERMITIDOS and x.rstrip(".") not in PERMITIDOS:
                errores.append(f"{pdf.name}: contiene «{x}» (¿dato personal, teléfono particular o cuenta?)")
    for e in errores:
        print("ERROR:", e, file=sys.stderr)
    if not errores:
        print(f"documentos/: {len(list(DOCS.glob('*.pdf')))} PDF revisados, sin metadatos personales ni datos sensibles")
    return errores


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "originales":
        originales(Path(sys.argv[2]).resolve())
    elif len(sys.argv) == 2 and sys.argv[1] == "revisar":
        sys.exit(1 if revisar(estricto=True) else 0)
    else:
        sys.exit(__doc__)
