"""Archivo histórico de noticias: utilidades comunes (ver docs/archivo-historico.md).

Sin dependencias externas. Todo lo que viene del blog antiguo se trata como no confiable.
"""
import html, json, os, re, unicodedata
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

RAIZ = Path(__file__).resolve().parents[2]
BLOG = "misericordiaviveiro.blogspot.com"
FUENTE_BLOG = "Blog histórico de la Cofradía (misericordiaviveiro.blogspot.com)"


def privado() -> Path:
    """Carpeta del archivo privado (inventario completo, copias, decisiones). Nunca dentro del repositorio."""
    p = Path(os.environ.get("ARCHIVO_PRIVADO", RAIZ.parent / "archivo-privado")).resolve()
    if p == RAIZ or RAIZ in p.parents:
        raise SystemExit(f"ARCHIVO_PRIVADO ({p}) no puede estar dentro del repositorio público")
    p.mkdir(parents=True, exist_ok=True)
    return p


def plano(s: str) -> str:
    """Minúsculas y sin tildes: para clasificar y para el buscador (igual que normalizar() en plantilla.html)."""
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn").lower()


def normalizar_url(u: str) -> str:
    """https, sin ?m=1 ni #… y con el dominio del blog en minúsculas. Error si no es una entrada del blog."""
    s = urlsplit((u or "").strip())
    if s.scheme not in ("http", "https") or s.netloc.lower() != BLOG:
        raise ValueError(f"URL fuera del blog: {u!r}")
    if not re.fullmatch(r"/\d{4}/\d{2}/[a-z0-9_-]+\.html", s.path):
        raise ValueError(f"URL que no es una entrada: {u!r}")
    return urlunsplit(("https", BLOG, s.path, "", ""))


def id_de_url(u: str) -> str:
    """Identificador estable: año-mes-nombre de la dirección original (no cambia aunque se repita la importación)."""
    p = urlsplit(normalizar_url(u)).path
    y, m, nombre = p.strip("/").split("/")
    return f"{y}-{m}-{nombre[:-5]}"


def fecha_valida(f: str) -> bool:
    return bool(re.fullmatch(r"(2009|20[1-9]\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?([+-]\d{2}:\d{2}|Z)?)?", f or ""))


# ---------------------------------------------------------------- HTML no confiable
PERMITIDAS = {"p", "br", "strong", "b", "em", "i", "ul", "ol", "li", "blockquote", "a", "img", "h2", "h3", "h4"}
QUITAR_CON_CONTENIDO = {"script", "style", "iframe", "object", "embed", "form", "noscript", "svg", "math", "template", "textarea", "select", "button", "video", "audio"}
BLOQUE = {"div", "p", "br", "li", "h1", "h2", "h3", "h4", "tr", "blockquote"}


class _Limpiador(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.saltar, self.imagenes, self.enlaces, self.quitado = [], 0, [], [], []

    def handle_starttag(self, tag, attrs):
        if self.saltar or tag in QUITAR_CON_CONTENIDO:
            if tag in QUITAR_CON_CONTENIDO:
                self.quitado.append(tag)
                self.saltar += 1
            return
        a = dict(attrs)
        if any(k.startswith("on") for k in a):
            self.quitado.append("on*")
        if tag == "img":
            src = (a.get("src") or "").strip()
            if re.match(r"https?://", src):
                self.imagenes.append({"src": src, "alt": (a.get("alt") or "").strip()})
            return   # las fotos se registran, no se insertan: su uso requiere autorización
        if tag == "a":
            href = (a.get("href") or "").strip()
            if re.match(r"https?://", href, re.I):
                self.enlaces.append(href)
                self.out.append(f'<a href="{html.escape(href, quote=True)}" rel="nofollow noopener">')
            else:
                if href:
                    self.quitado.append("href:" + href.split(":", 1)[0][:12])
                self.out.append("<a>")
            return
        if tag in BLOQUE and tag not in PERMITIDAS:
            self.out.append("\n")
        elif tag in PERMITIDAS:
            self.out.append(f"<{tag}>")

    def handle_endtag(self, tag):
        if tag in QUITAR_CON_CONTENIDO:
            self.saltar = max(0, self.saltar - 1)
            return
        if self.saltar:
            return
        if tag in PERMITIDAS and tag not in ("br", "img"):
            self.out.append(f"</{tag}>")
        elif tag in BLOQUE:
            self.out.append("\n")

    def handle_data(self, d):
        if not self.saltar:
            self.out.append(html.escape(d, quote=False))

    def handle_comment(self, d):
        self.quitado.append("comentario")


def limpiar_html(fragmento: str) -> dict:
    """HTML de Blogger → HTML mínimo seguro + fotos y enlaces encontrados + lo que se ha quitado."""
    p = _Limpiador()
    p.feed(fragmento or "")
    p.close()
    texto = re.sub(r"(\s*\n\s*){2,}", "\n\n", "".join(p.out)).strip()
    parrafos = [x.strip() for x in re.split(r"\n\n|</p>\s*<p>", texto) if re.sub(r"<[^>]+>", "", x).strip()]
    return {"html": "\n".join(f"<p>{re.sub(r'^<p>|</p>$', '', x)}</p>" for x in parrafos),
            "texto": re.sub(r"<[^>]+>", "", texto).strip(),
            "imagenes": p.imagenes, "enlaces": p.enlaces, "quitado": sorted(set(p.quitado))}


PELIGROSO = re.compile(r"<\s*(script|iframe|object|embed|form|style)\b|\son\w+\s*=|javascript:|data:text/html|vbscript:", re.I)


def leer_json(p: Path, defecto=None):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else defecto


def escribir_json(p: Path, d) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.replace(p)   # escritura atómica: una importación interrumpida no deja archivos a medias
