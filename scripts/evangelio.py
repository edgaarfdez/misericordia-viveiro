#!/usr/bin/env python3
"""Prepara el evangelio de hoy y de los próximos días en datos/evangelio.json.

- La CITA y el día litúrgico se toman de Vatican News (Palabra del día).
- El TEXTO es siempre el de la Biblia de Torres Amat (1836, dominio público), incluida en la web
  (datos/biblia/). Nunca se copia texto de fuera: una respuesta manipulada, como mucho, podría señalar
  un pasaje real equivocado, y aun así tiene que superar todas las validaciones.

Lo ejecuta cada noche .github/workflows/publicar.yml. A mano:
    python3 scripts/evangelio.py                         # hoy y 6 días más (fechas de Europe/Madrid)
    python3 scripts/evangelio.py --estado estado.json    # además, deja un informe para la tarea
    python3 scripts/evangelio.py --solo-comprobar        # consulta y valida, pero no guarda nada
    python3 scripts/evangelio.py --comprobar-archivo     # valida datos/evangelio.json (sale con 2 si está dañado)
    python3 scripts/evangelio.py --cita 2026-12-07 "Lucas 5, 17-26" "Memoria de San Ambrosio"

Salida: 0 = correcto (aunque haya avisos, que van al informe); 2 = error bloqueante (archivo dañado
e irrecuperable). Un fallo de Vatican News NUNCA es bloqueante: se conserva lo que ya había.

Pruebas: EVANGELIO_AHORA="2027-03-28T00:30:00+01:00" fija la hora; EVANGELIO_ESPERA="0" quita las
esperas entre reintentos; EVANGELIO_URL cambia la dirección base (para servidores de prueba).
"""
import html
import json
import os
import re
import sys
import tempfile
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "datos" / "evangelio.json"
BIBLIA = RAIZ / "datos" / "biblia"
MADRID = ZoneInfo("Europe/Madrid")
URL = os.environ.get("EVANGELIO_URL", "https://www.vaticannews.va/es/evangelio-de-hoy/{a}/{m:02d}/{d:02d}.html")
LIBROS = {"mateo": "matthew", "mt": "matthew", "marcos": "mark", "mc": "mark", "mr": "mark",
          "lucas": "luke", "lc": "luke", "juan": "john", "jn": "john"}
DIAS_ANTES, DIAS_DESPUES = 3, 6
MAX_BYTES = 3 * 1024 * 1024          # una página de Vatican News pesa unos cientos de KB
MAX_VERSICULOS = 80                  # la lectura más larga del leccionario (Pasión) ronda los 70
INTENTOS = 3
ESPERA = float(os.environ.get("EVANGELIO_ESPERA", "15"))   # segundos; se duplica en cada reintento


class Temporal(Exception):
    """Fallo pasajero (red, 5xx, 429): merece reintento."""


# ---------- fecha de Madrid (con horario de verano/invierno) ----------
def ahora() -> datetime:
    fija = os.environ.get("EVANGELIO_AHORA")
    return datetime.fromisoformat(fija).astimezone(MADRID) if fija else datetime.now(MADRID)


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


def _biblia(libro):
    versos = [tuple(x) for x in json.loads((BIBLIA / libro / "verses.json").read_text(encoding="utf-8"))]
    frases = json.loads((BIBLIA / libro / "torres-amat.json").read_text(encoding="utf-8"))
    if len(versos) != len(frases):
        raise ValueError(f"Biblia local dañada en {libro}")
    return versos, frases


def texto(cita: str) -> list[str]:
    """Texto de la Biblia local. Exige que cada versículo inicial y final exista de verdad."""
    libro, segs = tramos(cita)
    versos, frases = _biblia(libro)
    existentes, total, parrafos = set(versos), 0, []
    for c1, v1, c2, v2 in segs:
        if (c1, v1) not in existentes or (c2, v2) not in existentes or (c1, v1) > (c2, v2):
            raise ValueError(f"versículos inexistentes o al revés en {cita!r}")
        trozo = [t for (c, v), t in zip(versos, frases) if (c1, v1) <= (c, v) <= (c2, v2) and t]
        total += len(trozo)
        if not trozo:
            raise ValueError(f"sin texto para {cita!r}")
        parrafos.append(" ".join(trozo))
    if total > MAX_VERSICULOS:
        raise ValueError(f"{total} versículos en {cita!r}: demasiados para una lectura del día")
    return parrafos


def validar(e: dict) -> dict:
    """Valida una entrada completa del archivo (lo que llega de fuera es entrada no fiable)."""
    if not isinstance(e, dict) or set(e) != {"liturgia", "cita", "texto"}:
        raise ValueError("estructura de la entrada no válida")
    lit, cita, txt = e["liturgia"], e["cita"], e["texto"]
    # Liturgia: solo letras, cifras y puntuación corriente; nada que parezca un enlace, un dominio o un teléfono
    if (not isinstance(lit, str) or len(lit) > 160 or not re.fullmatch(r"[\w\s.,;:()'’ªº«»\-–—]*", lit)
            or re.search(r"https?:|www\.|\b[\w-]+\.(?:com|net|org|es|eu|info|io|va|ly|me|app|xyz|top|site|link|gal)\b|\d{5,}|_", lit, re.I)):
        raise ValueError(f"liturgia no válida: {lit!r:.80}")
    if not isinstance(cita, str) or len(cita) > 60 or not re.match(r"^(?:san\s+)?[A-Za-zÁÉÍÓÚáéíóú]+\.?\s+\d+\s*,\s*[\d\s,.;a-d\-–]+$", cita, re.I):
        raise ValueError(f"cita no válida: {cita!r:.80}")
    if not isinstance(txt, list) or not 1 <= len(txt) <= 40 or not all(isinstance(v, str) and 0 < len(v) <= 12000 and "<" not in v for v in txt):
        raise ValueError("texto del evangelio no válido")
    if txt != texto(cita):                                  # el texto tiene que ser EXACTAMENTE el de la Biblia local
        raise ValueError(f"el texto no coincide con la Biblia local para {cita!r}")
    return e


# ---------- Vatican News ----------
def limpiar(t: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t))).strip()


def descargar(url: str) -> str:
    if not url.startswith("https://") and not os.environ.get("EVANGELIO_URL"):
        raise ValueError("solo se admite HTTPS")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (web Cofradia de la Misericordia de Viveiro)"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            if r.status != 200:
                raise Temporal(f"HTTP {r.status}")
            tipo = r.headers.get("Content-Type", "")
            if "html" not in tipo:
                raise ValueError(f"tipo de contenido inesperado: {tipo!r}")
            datos = r.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as e:
        if e.code >= 500 or e.code == 429:
            raise Temporal(f"HTTP {e.code}")
        raise ValueError(f"HTTP {e.code}")                    # 404: la página de ese día aún no existe
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        raise Temporal(f"red: {e}")
    if len(datos) > MAX_BYTES:
        raise ValueError("respuesta demasiado grande")
    return datos.decode("utf-8", "replace")


def vatican(dia: date, obtener=descargar) -> tuple[str, str]:
    pagina = obtener(URL.format(a=dia.year, m=dia.month, d=dia.day))
    # La página debe declarar la MISMA fecha que se pidió (evita guardar la lectura de otro día)
    f = re.findall(r'id="dataFilter-text"[^>]*>\s*(\d{2})/(\d{2})/(\d{4})', pagina)
    if len(f) != 1 or (int(f[0][2]), int(f[0][1]), int(f[0][0])) != (dia.year, dia.month, dia.day):
        raise ValueError(f"la página no declara la fecha {dia.isoformat()}")
    lit = re.search(r'class="indicazioneLiturgica"[^>]*>(.*?)</div>', pagina, re.S)
    sec = re.search(r"<h2>\s*Evangelio del D(?:í|i|&iacute;)a\s*</h2>(.*?)</section>", pagina, re.S | re.I)
    if not sec:
        raise ValueError("no aparece la sección del evangelio")
    ps = [limpiar(p) for p in re.findall(r"<p[^>]*>(.*?)</p>", sec.group(1), re.S)]
    cita = next((p for p in ps[:4] if re.match(r"^(?:san\s+)?[A-Za-zÁÉÍÓÚáéíóú]+\.?\s+\d+\s*,", p)), None)
    if not cita:
        raise ValueError("no aparece la cita")
    return (limpiar(lit.group(1))[:160] if lit else ""), cita


def consultar(dia: date, obtener=descargar) -> dict:
    """Consulta un día con reintentos ante fallos pasajeros. Devuelve la entrada ya validada."""
    for intento in range(INTENTOS):
        try:
            lit, cita = vatican(dia, obtener)
            return validar({"liturgia": lit, "cita": cita, "texto": texto(cita)})
        except Temporal as e:
            if intento == INTENTOS - 1:
                raise ValueError(f"{e} tras {INTENTOS} intentos")
            time.sleep(ESPERA * (2 ** intento))


# ---------- archivo ----------
def cargar() -> tuple[dict, str | None]:
    """Lee y valida el archivo. Devuelve (días válidos, problema o None)."""
    if not SALIDA.exists():
        return {}, "no existe datos/evangelio.json"
    try:
        datos = json.loads(SALIDA.read_text(encoding="utf-8"))
        dias = datos["dias"]
        assert isinstance(dias, dict)
    except Exception as e:
        return {}, f"datos/evangelio.json ilegible: {e}"
    buenos, malos = {}, []
    for k, v in dias.items():
        try:
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", k):
                raise ValueError("fecha no válida")
            date.fromisoformat(k)
            buenos[k] = validar(v)
        except Exception as e:
            malos.append(f"{k}: {e}")
    return buenos, ("; ".join(malos) or None)


def guardar(dias: dict, hoy: date):
    """Escritura atómica: se escribe un temporal, se valida y solo entonces sustituye al archivo."""
    viejo = (hoy - timedelta(days=DIAS_ANTES)).isoformat()
    dias = {k: v for k, v in sorted(dias.items()) if k >= viejo}
    datos = {"texto": "Biblia de Torres Amat (1836), dominio público", "dias": dias}
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=SALIDA.parent, prefix=".evangelio-", suffix=".json")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(json.dumps(datos, ensure_ascii=False, indent=1) + "\n")
    comprobado = json.loads(Path(tmp).read_text(encoding="utf-8"))
    for k, v in comprobado["dias"].items():
        validar(v)
    os.replace(tmp, SALIDA)


def actualizar(obtener=descargar, escribir=True) -> dict:
    momento = ahora()
    hoy = momento.date()
    dias, problema = cargar()
    estado = {"ahora": momento.isoformat(), "hoy": hoy.isoformat(), "obtenidos": [], "fallidos": {}, "avisos": [], "cambios": False, "bloqueante": None}
    if problema:
        estado["avisos"].append(f"archivo existente con problemas, se descartan las entradas no válidas: {problema}")
    antes = json.dumps(dias, sort_keys=True)
    for i in range(DIAS_DESPUES + 1):
        dia = hoy + timedelta(days=i)
        k = dia.isoformat()
        if k in dias and dia <= hoy:
            continue                                        # un día ya empezado no se vuelve a pedir ni se cambia
        try:
            nuevo = consultar(dia, obtener)
        except Exception as e:
            estado["fallidos"][k] = str(e)[:200]
            continue
        if k in dias and dias[k]["cita"] != nuevo["cita"]:
            estado["avisos"].append(f"{k}: Vatican News cambió la cita ({dias[k]['cita']} → {nuevo['cita']})")
        dias[k] = nuevo
        estado["obtenidos"].append(k)
    futuros = sorted(k for k in dias if k >= hoy.isoformat())
    estado["hay_hoy"] = hoy.isoformat() in dias
    estado["hasta"] = futuros[-1] if futuros else None
    estado["dias_por_delante"] = (date.fromisoformat(futuros[-1]) - hoy).days if futuros else -1
    if not estado["hay_hoy"]:
        estado["avisos"].append("falta el evangelio de hoy: la web mostrará el último disponible con su fecha")
    if estado["dias_por_delante"] < 3:
        estado["avisos"].append(f"solo quedan {max(estado['dias_por_delante'], 0)} días de evangelio por delante")
    if estado["fallidos"]:
        estado["avisos"].append(f"Vatican News no dio {len(estado['fallidos'])} día(s): " + ", ".join(sorted(estado["fallidos"])))
    estado["cambios"] = json.dumps(dias, sort_keys=True) != antes or bool(problema)
    if escribir and estado["cambios"]:
        if not dias:
            estado["bloqueante"] = "no hay ningún evangelio válido que guardar"
        else:
            guardar(dias, hoy)
    return estado


def main() -> int:
    args = sys.argv[1:]
    if args[:1] == ["--cita"] and len(args) >= 3:              # entrada manual
        d, cita = args[1], args[2]
        date.fromisoformat(d)
        dias, _ = cargar()
        dias[d] = validar({"liturgia": args[3] if len(args) > 3 else "", "cita": cita, "texto": texto(cita)})
        guardar(dias, ahora().date())
        print(f"{d}: {cita}")
        return 0
    if args[:1] == ["--comprobar-archivo"]:
        dias, problema = cargar()
        if problema or not dias:
            print(f"ERROR: {problema or 'sin días'}", file=sys.stderr)
            return 2
        print(f"datos/evangelio.json válido: {len(dias)} días, del {min(dias)} al {max(dias)}")
        return 0
    estado = actualizar(escribir="--solo-comprobar" not in args)
    if "--estado" in args:
        Path(args[args.index("--estado") + 1]).write_text(json.dumps(estado, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for k in estado["obtenidos"]:
        print(f"{k}: obtenido")
    for k, m in estado["fallidos"].items():
        print(f"{k}: sin datos ({m})", file=sys.stderr)
    for a in estado["avisos"]:
        print(f"AVISO: {a}", file=sys.stderr)
    if estado["bloqueante"]:
        print(f"ERROR: {estado['bloqueante']}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
