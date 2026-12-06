#!/usr/bin/env python3
"""Prepara el evangelio de hoy y de los próximos días en datos/evangelio.json.

- La CITA y el día litúrgico se toman de Vatican News (Palabra del día).
- El TEXTO es el de la Biblia de Torres Amat (1836, dominio público), que va
  incluida en la propia web (datos/biblia/). Así el evangelio aparece entero
  en la web sin depender del texto de ninguna otra página.

Lo ejecuta cada noche .github/workflows/evangelio.yml. A mano:
    python3 scripts/evangelio.py                    # hoy y 6 días más
    python3 scripts/evangelio.py --cita 2026-12-07 "Lucas 5, 17-26" "Memoria de San Ambrosio"
"""
import html
import json
import re
import sys
import urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "datos" / "evangelio.json"
BIBLIA = RAIZ / "datos" / "biblia"
URL = "https://www.vaticannews.va/es/evangelio-de-hoy/{a}/{m:02d}/{d:02d}.html"
LIBROS = {"mateo": "matthew", "mt": "matthew", "marcos": "mark", "mc": "mark", "mr": "mark",
          "lucas": "luke", "lc": "luke", "juan": "john", "jn": "john"}
DIAS_ANTES, DIAS_DESPUES = 3, 6


# ---------- citas: "Lucas 5, 17-26", "Juan 1, 1-5. 9-14", "Marcos 14, 1–15, 47" ----------
def tramos(cita: str):
    cita = cita.replace("–", "-").replace("—", "-").replace(" ", " ").strip().rstrip(".")
    m = re.match(r"(?:san\s+)?([A-Za-zÁÉÍÓÚáéíóú]+)\.?\s+(\d+)\s*,\s*(.+)$", cita, re.I)
    if not m:
        raise ValueError(f"cita no reconocida: {cita!r}")
    libro = LIBROS.get(m.group(1).lower())
    if not libro:
        raise ValueError(f"no es un evangelio: {cita!r}")
    cap, resto, out = int(m.group(2)), m.group(3), []
    for parte in re.split(r"\s*[.;]\s*", resto):
        parte = re.sub(r"(\d+)[a-d]\b", r"\1", parte.strip())
        if not parte:
            continue
        n = re.match(r"^(\d+)\s*,\s*(.+)$", parte)          # cambia de capítulo: "6, 1-4"
        if n:
            cap, parte = int(n.group(1)), n.group(2)
        a = re.match(r"^(\d+)(?:\s*-\s*(\d+)(?:\s*,\s*(\d+))?)?$", parte)
        if not a:
            raise ValueError(f"tramo no reconocido {parte!r} en {cita!r}")
        v1 = int(a.group(1))
        if a.group(3):                                      # "1-15, 47": hasta otro capítulo
            out.append((cap, v1, int(a.group(2)), int(a.group(3))))
            cap = int(a.group(2))
        else:
            out.append((cap, v1, cap, int(a.group(2) or v1)))
    return libro, out


def texto(cita: str) -> list[str]:
    libro, segs = tramos(cita)
    versos = json.loads((BIBLIA / libro / "verses.json").read_text(encoding="utf-8"))
    frases = json.loads((BIBLIA / libro / "torres-amat.json").read_text(encoding="utf-8"))
    parrafos = []
    for c1, v1, c2, v2 in segs:
        trozo = [t for (c, v), t in zip(versos, frases) if (c1, v1) <= (c, v) <= (c2, v2) and t]
        if not trozo:
            raise ValueError(f"sin texto para {cita!r}")
        parrafos.append(" ".join(trozo))
    return parrafos


# ---------- Vatican News: día litúrgico y cita del evangelio ----------
def limpiar(t: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t))).strip()


def vatican(dia: date) -> tuple[str, str]:
    req = urllib.request.Request(URL.format(a=dia.year, m=dia.month, d=dia.day),
                                 headers={"User-Agent": "Mozilla/5.0 (web cofradia misericordia viveiro)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        pagina = r.read().decode("utf-8", "replace")
    # Comprobar que la página corresponde de verdad a ese día (evita guardar una lectura de otra fecha)
    f = re.search(r'id="dataFilter-text"[^>]*>\s*(\d{2})/(\d{2})/(\d{4})', pagina)
    if not f or (int(f.group(3)), int(f.group(2)), int(f.group(1))) != (dia.year, dia.month, dia.day):
        raise ValueError(f"la página no es la del {dia.isoformat()}")
    lit = re.search(r'class="indicazioneLiturgica"[^>]*>(.*?)</div>', pagina, re.S)
    sec = re.search(r"<h2>\s*Evangelio del D(?:í|i|&iacute;)a\s*</h2>(.*?)</section>", pagina, re.S | re.I)
    if not sec:
        raise ValueError("no aparece la sección del evangelio")
    ps = [limpiar(p) for p in re.findall(r"<p[^>]*>(.*?)</p>", sec.group(1), re.S)]
    cita = next((p for p in ps[:4] if re.match(r"^(?:san\s+)?[A-Za-zÁÉÍÓÚáéíóú]+\.?\s+\d+\s*,", p)), None)
    if not cita:
        raise ValueError("no aparece la cita")
    return (limpiar(lit.group(1)) if lit else ""), cita


def guardar(dias: dict, hoy: date):
    viejo = (hoy - timedelta(days=DIAS_ANTES)).isoformat()
    dias = {k: v for k, v in sorted(dias.items()) if k >= viejo}
    datos = {"texto": "Biblia de Torres Amat (1836), dominio público", "dias": dias}
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def validar(e: dict) -> dict:
    """Los datos que llegan de fuera se tratan como entrada no fiable: solo texto, formato y tamaño razonables."""
    lit, cita, txt = e.get("liturgia", ""), e.get("cita", ""), e.get("texto", [])
    if not isinstance(lit, str) or len(lit) > 160 or re.search(r"[<>]", lit):
        raise ValueError(f"liturgia no válida: {lit!r:.80}")
    if not isinstance(cita, str) or len(cita) > 60 or not re.match(r"^(?:san\s+)?[A-Za-zÁÉÍÓÚáéíóú]+\.?\s+\d+\s*,\s*[\d\s,.;a-d-]+$", cita, re.I):
        raise ValueError(f"cita no válida: {cita!r:.80}")
    if not isinstance(txt, list) or not 1 <= len(txt) <= 200 or not all(isinstance(v, str) and 0 < len(v) <= 2000 and "<" not in v for v in txt):
        raise ValueError("texto del evangelio no válido")
    return e


def cargar() -> dict:
    try:
        return json.loads(SALIDA.read_text(encoding="utf-8")).get("dias", {})
    except Exception:
        return {}


def main() -> int:
    hoy = datetime.now(ZoneInfo("Europe/Madrid")).date()
    dias = cargar()
    if len(sys.argv) >= 4 and sys.argv[1] == "--cita":       # entrada manual
        d, cita = sys.argv[2], sys.argv[3]
        lit = sys.argv[4] if len(sys.argv) > 4 else ""
        dias[d] = validar({"liturgia": lit, "cita": cita, "texto": texto(cita)})
        guardar(dias, hoy)
        print(f"{d}: {cita}")
        return 0

    fallos = 0
    for i in range(DIAS_DESPUES + 1):
        dia = hoy + timedelta(days=i)
        try:
            lit, cita = vatican(dia)
            dias[dia.isoformat()] = validar({"liturgia": lit, "cita": cita, "texto": texto(cita)})
            print(f"{dia}: {cita} · {lit}")
        except Exception as e:
            fallos += 1
            print(f"{dia}: sin datos ({e})", file=sys.stderr)
    guardar(dias, hoy)
    return 0 if hoy.isoformat() in dias else 1


if __name__ == "__main__":
    sys.exit(main())
