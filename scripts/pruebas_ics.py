#!/usr/bin/env python3
"""Batería de interoperabilidad de los .ics (RFC 5545), con dos analizadores independientes:
 1) la librería icalendar; 2) un analizador propio de líneas y propiedades.
Esto prueba la estructura y la coherencia del archivo. NO prueba la importación real en Apple Calendar,
Google Calendar ni Outlook: eso se verifica a mano (ver docs/netlify/OPERACIONES-MANUALES.md)."""
import re, sys
from pathlib import Path
from datetime import datetime
RAIZ = Path(__file__).resolve().parent.parent
PAQ = Path(sys.argv[1] if len(sys.argv) > 1 else RAIZ / "_site")
ARCHIVOS = [PAQ / "calendario.ics", PAQ / "gl" / "calendario.ics"]
fallos = []
def ok(c, m):
    print(("✔ " if c else "✘ ") + m)
    if not c: fallos.append(m)

def desplegar(texto):
    lineas, actual = [], None
    for l in texto.split("\r\n"):
        if l.startswith(" ") and actual is not None: actual += l[1:]
        else:
            if actual is not None: lineas.append(actual)
            actual = l
    if actual is not None: lineas.append(actual)
    return lineas

def propio(texto):
    """Analizador propio: devuelve lista de componentes con sus propiedades."""
    comps, pila = [], []
    for l in desplegar(texto):
        if not l: continue
        nombre, _, valor = l.partition(":")
        base, *params = nombre.split(";")
        if base == "BEGIN": pila.append({"tipo": valor, "props": {}}); continue
        if base == "END":
            c = pila.pop()
            if pila: pila[-1].setdefault("hijos", []).append(c)
            else: comps.append(c)
            continue
        pila[-1]["props"].setdefault(base, []).append((params, valor))
    return comps

for f in ARCHIVOS:
    print(f"\n== {f.relative_to(PAQ.parent)}")
    if not f.exists(): ok(False, "archivo presente"); continue
    raw = f.read_bytes()
    try: texto = raw.decode("utf-8"); ok(True, "codificación UTF-8 válida")
    except UnicodeDecodeError: ok(False, "codificación UTF-8 válida"); continue
    ok(b"\r\n" in raw and raw.count(b"\n") == raw.count(b"\r\n"), "terminaciones CRLF en todas las líneas")
    ok(raw.endswith(b"\r\n"), "termina con CRLF")
    largas = [l for l in texto.split("\r\n") if len(l.encode("utf-8")) > 75]
    ok(not largas, f"ninguna línea supera 75 octetos (plegado RFC 5545){'' if not largas else ': ' + str(len(largas))}")
    ok(texto.startswith("BEGIN:VCALENDAR") and texto.rstrip().endswith("END:VCALENDAR"), "estructura VCALENDAR completa")
    ok("VERSION:2.0" in texto and "PRODID:" in texto and "CALSCALE:GREGORIAN" in texto, "VERSION, PRODID y CALSCALE presentes")
    ok("METHOD:PUBLISH" in texto, "METHOD:PUBLISH para importación")
    # VTIMEZONE: reglas de horario de verano (UE: último domingo de marzo y octubre)
    ok("BEGIN:VTIMEZONE" in texto and "TZID:Europe/Madrid" in texto, "VTIMEZONE Europe/Madrid definido")
    ok(texto.count("BEGIN:STANDARD") == 1 and texto.count("BEGIN:DAYLIGHT") == 1, "VTIMEZONE con STANDARD y DAYLIGHT")
    ok("RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=3" in texto and "RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10" in texto, "reglas de cambio de hora UE (último domingo de marzo y octubre)")
    comps = propio(texto)
    vevs = [c for c in comps if c["tipo"] == "VCALENDAR"][0].get("hijos", [])
    eventos = [c for c in vevs if c["tipo"] == "VEVENT"]
    ok(len(eventos) > 0, f"{len(eventos)} eventos")
    uids = [c["props"]["UID"][0][1] for c in eventos]
    ok(len(set(uids)) == len(uids), "UID únicos")
    ok(all(re.fullmatch(r".+@misericordiaviveiro\.(com|es)|.+@.+", u) for u in uids), "UID con formato de identificador global")
    ok(all("DTSTAMP" in c["props"] for c in eventos), "DTSTAMP en todos los eventos")
    sin_tz = [c for c in eventos if "DTSTART" in c["props"] and not any(x.startswith("TZID=") for x in c["props"]["DTSTART"][0][0])]
    ok(not sin_tz, "DTSTART con TZID (hora local Europe/Madrid)")
    ok(all("DTEND" in c["props"] or "DURATION" in c["props"] for c in eventos), "todos los eventos tienen DTEND o DURATION")
    # Procesión: la noche del Jueves Santo termina al día siguiente
    proc = [c for c in eventos if "Procesi" in c["props"].get("SUMMARY", [("", "")])[0][1]]
    if proc:
        from datetime import timedelta
        ini = proc[0]["props"]["DTSTART"][0][1]
        d = dict((k, v[0][1]) for k, v in proc[0]["props"].items())
        t0 = datetime.strptime(ini, "%Y%m%dT%H%M%S")
        if "DTEND" in d: t1 = datetime.strptime(d["DTEND"], "%Y%m%dT%H%M%S")
        else:
            m = re.fullmatch(r"PT(?:(\d+)H)?(?:(\d+)M)?", d.get("DURATION", ""))
            t1 = t0 + timedelta(hours=int(m.group(1) or 0), minutes=int(m.group(2) or 0)) if m else t0
        ok(t1.date() == t0.date() + timedelta(days=1) and t1.hour == 3 and t1.minute == 0, f"procesión: {t0:%d/%m %H:%M} → {t1:%d/%m %H:%M} (fin a las 03:00 del día siguiente)")
    ok(not any(c["props"].get("SUMMARY", [("", "")])[0][1].strip() == "" for c in eventos), "todos los eventos tienen título")
    acentos = [c for c in eventos if re.search(r"[áéíóúñÁÉÍÓÚÑ]", c["props"].get("SUMMARY", [("", "")])[0][1])]
    ok(len(acentos) > 0, "caracteres acentuados presentes y codificados en UTF-8")
    # Segundo analizador: icalendar
    try:
        import icalendar
        cal = icalendar.Calendar.from_ical(raw)
        n = len([c for c in cal.walk("VEVENT")])
        ok(n == len(eventos), f"icalendar lee {n} eventos, igual que el analizador propio")
    except ImportError:
        print("(icalendar no instalado: se omite el segundo analizador)")
    except Exception as e:
        ok(False, f"icalendar puede leer el archivo: {e}")
# Coherencia entre idiomas: mismos UID (mismo evento, distinto idioma)
if all(f.exists() for f in ARCHIVOS):
    u_es = sorted(re.findall(r"UID:(\S+)", ARCHIVOS[0].read_text(encoding="utf-8")))
    u_gl = sorted(re.findall(r"UID:(\S+)", ARCHIVOS[1].read_text(encoding="utf-8")))
    ok(u_es == u_gl, "los UID coinciden entre el calendario en castellano y en gallego")
print("\n" + ("✔ Pruebas de ICS superadas (estructura y dos analizadores)" if not fallos else f"✘ {len(fallos)} fallo(s)"))
print("Nota: esto no prueba la importación real en Apple Calendar, Google Calendar ni Outlook.")
sys.exit(1 if fallos else 0)
