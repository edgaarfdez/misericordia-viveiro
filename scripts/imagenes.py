#!/usr/bin/env python3
"""Prepara las fotos de la web para que carguen rápido.

Para cada foto de img/ e img/galeria/ crea versiones WebP de varios anchos en img/v/
(el navegador elige la que necesita según la pantalla) y apunta sus medidas en
datos/imagenes.json. También crea las imágenes para compartir en redes (img/og/, 1200×630).

Las fotos originales no se tocan: siguen sirviendo para navegadores antiguos y para el visor.

Uso (tras añadir o cambiar fotos):  python3 scripts/imagenes.py   y después   node scripts/paginas.mjs
"""
import json, os, sys
from pathlib import Path
from PIL import Image, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
IMG = RAIZ / "img"
ANCHOS = [400, 720, 860, 1080, 1600]   # 860: móviles de densidad media (412 px × 1,75 = 721 px no cabían en 720)
EXTRA = {"portada.jpg": [1400]}          # portada en móviles de densidad 3 (390 px × 3 con el recorte del vídeo ≈ 1370 px)
NO = {"favicon.png", "apple-touch-icon.png"}

# Imágenes para compartir en redes: nombre -> (foto de origen, punto de interés vertical 0-1)
OG = {
    "inicio": ("portada.jpg", .45),
    "la-cofradia": ("slide-ecce-homo.jpg", .35),
    "procesion": ("galeria/clemencia-paso.jpg", .25),
    "noticias": ("noticia-web.jpg", .45),
    "galeria": ("galeria/crucifijo.jpg", .45),
    "hermandad": ("galeria/capirotes-escudo.jpg", .4),
    "contacto": ("sede.jpg", .45),
}


def anchos(w):
    a = [x for x in ANCHOS if x < w - 80]
    if w <= ANCHOS[-1]:
        a.append(w)
    return a or [w]


def limpiar_metadatos():
    """Quita de las fotos originales EXIF (fecha, cámara, a veces GPS), XMP, IPTC y comentarios, que se publicarían tal
    cual. Gira la foto según su orientación antes de quitar el EXIF, para que no quede tumbada. Solo toca las que llevan
    metadatos; las demás quedan intactas byte a byte. Mantiene el perfil de color."""
    import io
    sys.path.insert(0, str(RAIZ / "scripts"))
    from pruebas_seguridad import metadatos_imagen
    n = 0
    for p in sorted(x for x in IMG.rglob("*") if x.suffix.lower() in (".jpg", ".jpeg", ".png") and "v" not in x.relative_to(IMG).parts[:1]):
        if not metadatos_imagen(p.read_bytes()): continue
        im = Image.open(p); icc = im.info.get("icc_profile")
        im = ImageOps.exif_transpose(im)
        b = io.BytesIO()
        if p.suffix.lower() == ".png": im.save(b, "PNG", optimize=True, icc_profile=icc)
        else: im.convert("RGB").save(b, "JPEG", quality=92, optimize=True, progressive=True, icc_profile=icc)
        p.write_bytes(b.getvalue()); n += 1
        print(f"  metadatos quitados: {p.relative_to(IMG.parent)}")
    return n


def variantes(forzar=False):
    manifiesto = {}
    fotos = sorted(p for p in IMG.glob("*.*") if p.suffix.lower() in (".jpg", ".jpeg", ".png") and p.name not in NO)
    fotos += sorted(p for p in (IMG / "galeria").glob("*.*") if p.suffix.lower() in (".jpg", ".jpeg", ".png"))
    for p in fotos:
        rel = p.relative_to(IMG).as_posix()
        im = ImageOps.exif_transpose(Image.open(p))
        w, h = im.size
        if p.name == "logo.png":
            lista = [96, 160, w] if w > 200 else [w]
        else:
            lista = sorted(set(anchos(w) + [x for x in EXTRA.get(rel, []) if x < w]))
        for a in lista:
            dest = IMG / "v" / (rel.rsplit(".", 1)[0] + f"-{a}.webp")
            if dest.exists() and not forzar and dest.stat().st_mtime >= p.stat().st_mtime:
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            r = im if a == w else im.resize((a, round(h * a / w)), Image.LANCZOS)
            if r.mode not in ("RGB", "RGBA"):
                r = r.convert("RGBA" if "A" in r.getbands() else "RGB")
            r.save(dest, "WEBP", quality=80 if p.suffix == ".png" else 74, method=6)
        manifiesto[rel] = [w, h, lista]
    return manifiesto


def og(nombre, origen, foco):
    im = ImageOps.exif_transpose(Image.open(IMG / origen)).convert("RGB")
    w, h = im.size
    escala = max(1200 / w, 630 / h)
    im = im.resize((round(w * escala), round(h * escala)), Image.LANCZOS)
    w, h = im.size
    x = (w - 1200) // 2
    y = min(max(round(h * foco - 315), 0), h - 630)
    dest = IMG / "og" / f"{nombre}.jpg"
    dest.parent.mkdir(exist_ok=True)
    im.crop((x, y, x + 1200, y + 630)).save(dest, "JPEG", quality=82, optimize=True, progressive=True)


if __name__ == "__main__":
    limpiar_metadatos()
    m = variantes("--forzar" in sys.argv)
    (RAIZ / "datos" / "imagenes.json").write_text(json.dumps(m, ensure_ascii=False, separators=(",", ":")) + "\n")
    for k, (o, f) in OG.items():
        og(k, o, f)
    # Noticias: una imagen para compartir por cada foto de noticia (img/noticia-*.jpg -> img/og/noticia-*.jpg)
    for p in sorted(IMG.glob("noticia-*.jpg")):
        og(p.stem, p.name, .45)
    total = sum(f.stat().st_size for f in (IMG / "v").rglob("*.webp"))
    print(f"{len(m)} fotos · variantes WebP: {total // 1024} KB · imágenes para redes: {len(list((IMG / 'og').glob('*.jpg')))}")
