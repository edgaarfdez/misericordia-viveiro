#!/usr/bin/env python3
"""Pruebas de scripts/evangelio.py sin conexión: un servidor local imita a Vatican News.

    python3 scripts/pruebas_evangelio.py

Cada prueba trabaja sobre una copia temporal de datos/evangelio.json; el archivo real no se toca.
"""
import functools
import http.server
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
from datetime import date, timedelta
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CITAS = ["Marcos 1, 1-8", "Lucas 5, 17-26", "Lucas 1, 26-38", "Mateo 11, 28-30", "Mateo 11, 11-15", "Mateo 11, 16-19",
         "Mateo 17, 10-13", "Juan 1, 6-8. 19-28", "Mateo 1, 18-24", "Lucas 1, 5-25"]
RESPUESTAS = {}      # ruta -> (código, tipo, cuerpo)
LLAMADAS = []


def pagina(d: date, cita: str, lit="Lunes de la II semana de Adviento", fecha=None):
    f = fecha or d.strftime("%d/%m/%Y")
    return (f'<html><body><div class="x" id="dataFilter-text">{f}</div><div class="indicazioneLiturgica">{lit}</div>'
            f'<section><h2>Evangelio del Día</h2><p>{cita}</p><p>En aquel tiempo...</p></section></body></html>')


class Falso(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        LLAMADAS.append(self.path)
        r = RESPUESTAS.get(self.path, (404, "text/html", "no"))
        if callable(r):
            r = r()
        codigo, tipo, cuerpo = r
        b = cuerpo.encode() if isinstance(cuerpo, str) else cuerpo
        self.send_response(codigo); self.send_header("Content-Type", tipo); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Falso)
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{srv.server_address[1]}/" + "{a}/{m:02d}/{d:02d}.html"
ruta = lambda d: f"/{d.year}/{d.month:02d}/{d.day:02d}.html"


def servir(desde: date, n=7, **cambios):
    RESPUESTAS.clear(); LLAMADAS.clear()
    for i in range(n):
        d = desde + timedelta(days=i)
        RESPUESTAS[ruta(d)] = (200, "text/html; charset=utf-8", pagina(d, CITAS[i % len(CITAS)]))
    RESPUESTAS.update(cambios)


def ejecutar(ahora: str, archivo: dict | None, *args):
    """Ejecuta evangelio.py en una copia aislada de la web; devuelve (código, estado, archivo resultante)."""
    tmp = Path(tempfile.mkdtemp())
    (tmp / "scripts").mkdir(); (tmp / "datos").mkdir()
    shutil.copy(RAIZ / "scripts" / "evangelio.py", tmp / "scripts")
    shutil.copytree(RAIZ / "datos" / "biblia", tmp / "datos" / "biblia")
    if archivo is not None:
        (tmp / "datos" / "evangelio.json").write_text(archivo if isinstance(archivo, str) else json.dumps(archivo, ensure_ascii=False))
    env = {**os.environ, "EVANGELIO_AHORA": ahora, "EVANGELIO_ESPERA": "0", "EVANGELIO_URL": BASE}
    p = subprocess.run([sys.executable, str(tmp / "scripts" / "evangelio.py"), "--estado", str(tmp / "estado.json"), *args], env=env, capture_output=True, text=True, timeout=120)
    estado = json.loads((tmp / "estado.json").read_text()) if (tmp / "estado.json").exists() else None
    f = tmp / "datos" / "evangelio.json"
    try:
        datos = json.loads(f.read_text()) if f.exists() else None
    except ValueError:
        datos = f.read_text()                               # archivo dañado: se devuelve tal cual
    shutil.rmtree(tmp)
    return p.returncode, estado, datos, p.stderr


fallos = []
def prueba(nombre, cond, detalle=""):
    print(("✔ " if cond else "✘ ") + nombre + ("" if cond else f"  → {detalle}"))
    if not cond:
        fallos.append(nombre)


# Archivo de partida CONGELADO (el publicado el 7-12-2026, días 6 a 13). Antes se leía datos/evangelio.json, que cambia
# cada día: en cuanto la publicación diaria añadió el día 14, las pruebas de respuestas manipuladas para ese día
# fallaban (el día ya estaba y se conservaba), y con ellas la publicación programada (pack 24).
real = json.loads((RAIZ / "scripts" / "datos-prueba" / "evangelio-2026-12-07.json").read_text())
D7 = date(2026, 12, 7)

# 1. Funcionamiento normal: hoy y 6 días más, en hora de Madrid
servir(D7)
c, e, d, err = ejecutar("2026-12-07T00:20:00+01:00", real)
prueba("normal: código 0 y 7 días disponibles desde hoy", c == 0 and all((D7 + timedelta(i)).isoformat() in d["dias"] for i in range(7)), err)
prueba("normal: el texto sale de la Biblia local", d["dias"]["2026-12-13"]["texto"][0].startswith("Hubo un hombre") or len(d["dias"]["2026-12-13"]["texto"][0]) > 50, d["dias"]["2026-12-13"]["texto"][0][:60])
prueba("normal: no se vuelve a pedir el día de hoy si ya estaba", ruta(D7) not in LLAMADAS, LLAMADAS[:3])

# 2. Hora de Madrid: 23:30 UTC del 31-12 ya es 1 de enero en Madrid; cambios de hora de 2027
for utc, esperado in [("2026-12-31T23:30:00+00:00", "2027-01-01"), ("2027-03-28T00:30:00+00:00", "2027-03-28"),
                      ("2027-03-27T23:30:00+00:00", "2027-03-28"), ("2027-10-30T22:30:00+00:00", "2027-10-31"),
                      ("2027-10-31T00:30:00+00:00", "2027-10-31"), ("2027-06-30T22:10:00+00:00", "2027-07-01")]:
    servir(date.fromisoformat(esperado))
    c, e, d, err = ejecutar(utc, None)
    prueba(f"Madrid: {utc} UTC es el día {esperado}", e and e["hoy"] == esperado and e["hay_hoy"], (e or {}).get("hoy"))

# 3. Vatican News caído: se conserva todo lo anterior, sin error bloqueante
RESPUESTAS.clear()
c, e, d, err = ejecutar("2026-12-07T00:20:00+01:00", real)
prueba("caída total: código 0 y archivo intacto", c == 0 and d == real, err[-200:])
prueba("caída total: avisos de días no obtenidos", e and e["fallidos"] and any("no dio" in a for a in e["avisos"]))

# 4. Fallo pasajero (500, luego bien): el reintento lo resuelve
servir(D7)
contador = {"n": 0}
def inestable():
    contador["n"] += 1
    return (500, "text/html", "error") if contador["n"] < 3 else (200, "text/html", pagina(date(2026, 12, 14), "Mateo 1, 18-24"))
RESPUESTAS[ruta(date(2026, 12, 14))] = inestable
c, e, d, err = ejecutar("2026-12-08T00:20:00+01:00", real)
prueba("reintento: un 500 pasajero se recupera", e and "2026-12-14" in e["obtenidos"] and contador["n"] == 3, (e, contador))

# 5. Respuestas manipuladas o incorrectas: se rechazan y se conserva lo anterior
casos = {
    "fecha de otro día": pagina(date(2026, 12, 14), "Juan 1, 1-5", fecha="15/12/2026"),
    "dos fechas en la página": pagina(date(2026, 12, 14), "Juan 1, 1-5").replace("</body>", '<div id="dataFilter-text">14/12/2026</div></body>'),
    "cita que no es un evangelio": pagina(date(2026, 12, 14), "Génesis 1, 1-5"),
    "versículos inexistentes": pagina(date(2026, 12, 14), "Juan 30, 1-5"),
    "demasiados versículos": pagina(date(2026, 12, 14), "Mateo 5, 1-48. 6, 1-34. 7, 1-29"),
    "HTML/script en la cita": pagina(date(2026, 12, 14), "Juan 1, 1-5<script>alert(1)</script>"),
    "enlace en la liturgia": pagina(date(2026, 12, 14), "Juan 1, 1-5", lit="Visita https://malo.example"),
    "dominio en la liturgia": pagina(date(2026, 12, 14), "Juan 1, 1-5", lit="Lunes de Adviento. Más en estafa.com"),
    "teléfono en la liturgia": pagina(date(2026, 12, 14), "Juan 1, 1-5", lit="Llama al 600123456"),
    "caracteres extraños en la liturgia": pagina(date(2026, 12, 14), "Juan 1, 1-5", lit="Lunes ‮ invertido"),
    "sin sección de evangelio": "<html><div id='dataFilter-text'>14/12/2026</div></html>",
}
for nombre, cuerpo in casos.items():
    servir(D7, n=0)
    RESPUESTAS[ruta(date(2026, 12, 14))] = (200, "text/html", cuerpo)
    c, e, d, err = ejecutar("2026-12-08T00:20:00+01:00", real)
    ok = c == 0 and "2026-12-14" in e["fallidos"] and "2026-12-14" not in d["dias"] and all(d["dias"][k] == real["dias"][k] for k in real["dias"] if k >= "2026-12-05")
    prueba(f"manipulada ({nombre}): rechazada", ok, (e or {}).get("fallidos", {}).get("2026-12-14", err[-150:]))
servir(D7, n=0)
RESPUESTAS[ruta(date(2026, 12, 14))] = (200, "application/json", "{}")
c, e, d, err = ejecutar("2026-12-08T00:20:00+01:00", real)
prueba("manipulada (tipo de contenido JSON): rechazada", "2026-12-14" in e["fallidos"])
RESPUESTAS[ruta(date(2026, 12, 14))] = (200, "text/html", "x" * (3 * 1024 * 1024 + 10))
c, e, d, err = ejecutar("2026-12-08T00:20:00+01:00", real)
prueba("manipulada (respuesta de más de 3 MB): rechazada", "2026-12-14" in e["fallidos"] and "grande" in e["fallidos"]["2026-12-14"])

# 6. Un día ya empezado no cambia; un día futuro cambiado se actualiza con aviso
servir(D7, n=0)
RESPUESTAS[ruta(date(2026, 12, 9))] = (200, "text/html", pagina(date(2026, 12, 9), "Juan 3, 16-18"))
c, e, d, err = ejecutar("2026-12-08T00:20:00+01:00", real)
prueba("día futuro corregido por la fuente: se actualiza con aviso", d["dias"]["2026-12-09"]["cita"] == "Juan 3, 16-18" and any("cambió la cita" in a for a in e["avisos"]))
prueba("día ya empezado (hoy): no se vuelve a pedir", ruta(date(2026, 12, 8)) not in LLAMADAS)

# 7. Archivo dañado
servir(D7)
c, e, d, err = ejecutar("2026-12-07T00:20:00+01:00", "{esto no es json")
prueba("archivo ilegible + fuente disponible: se reconstruye", c == 0 and d and "2026-12-07" in d["dias"] and any("ilegible" in a for a in e["avisos"]), err[-200:])
RESPUESTAS.clear()
c, e, d, err = ejecutar("2026-12-07T00:20:00+01:00", "{esto no es json")
prueba("archivo ilegible + fuente caída: error bloqueante (código 2), no se escribe nada", c == 2 and d == "{esto no es json", (c, err[-200:]))
malo = json.loads(json.dumps(real)); malo["dias"]["2026-12-10"]["texto"] = ["<img src=x onerror=alert(1)>"]
c, e, d, err = ejecutar("2026-12-07T00:20:00+01:00", malo)
prueba("entrada manipulada dentro del archivo: se descarta, el resto se conserva", d and "2026-12-10" not in d["dias"] and "2026-12-11" in d["dias"], err[-200:])

# 8. --comprobar-archivo
tmpd = Path(tempfile.mkdtemp()); (tmpd / "scripts").mkdir(); (tmpd / "datos").mkdir()
shutil.copy(RAIZ / "scripts" / "evangelio.py", tmpd / "scripts"); shutil.copytree(RAIZ / "datos" / "biblia", tmpd / "datos" / "biblia")
(tmpd / "datos" / "evangelio.json").write_text(json.dumps(malo))
r = subprocess.run([sys.executable, str(tmpd / "scripts" / "evangelio.py"), "--comprobar-archivo"], capture_output=True, text=True)
prueba("--comprobar-archivo detecta un archivo con entradas manipuladas (código 2)", r.returncode == 2, r.stdout + r.stderr)
(tmpd / "datos" / "evangelio.json").write_text(json.dumps(real))
r = subprocess.run([sys.executable, str(tmpd / "scripts" / "evangelio.py"), "--comprobar-archivo"], capture_output=True, text=True)
prueba("--comprobar-archivo acepta el archivo real", r.returncode == 0, r.stderr)
shutil.rmtree(tmpd)

# 9. Tareas programadas: ¿hace falta publicar? (GitHub retrasa o descarta algunas; se programan muchas al día)
import importlib, os as _os
sys.path.insert(0, str(RAIZ / "scripts"))
for nombre, ahora_, gen, hasta, evento, esperado in [
    ("ya publicada hoy con la semana completa: no se repite", "2026-12-07T09:00:00+01:00", "2026-12-07T00:20:00+00:00", "2026-12-13", "schedule", False),
    ("publicada justo tras la medianoche de Madrid: cuenta como hoy", "2026-12-07T08:00:00+01:00", "2026-12-06T23:10:00+00:00", "2026-12-13", "schedule", False),
    ("la publicada es de ayer: se publica", "2026-12-07T09:00:00+01:00", "2026-12-06T17:58:00+00:00", "2026-12-13", "schedule", True),
    ("publicada hoy con la semana incompleta: se reintenta", "2026-12-07T09:00:00+01:00", "2026-12-07T01:00:00+00:00", "2026-12-10", "schedule", True),
    ("día del cambio de hora (28-03-2027): fecha de Madrid correcta", "2027-03-28T12:00:00+02:00", "2027-03-27T23:30:00+00:00", "2027-04-03", "schedule", False),
    ("push o ejecución manual: siempre se publica", "2026-12-07T09:00:00+01:00", "2026-12-07T00:20:00+00:00", "2026-12-13", "push", True)]:
    _os.environ["EVANGELIO_AHORA"] = ahora_
    import evangelio as _ev, decidir_publicacion as _d; importlib.reload(_ev); importlib.reload(_d)
    s_, m_ = _d.decidir("x", evento, leer=lambda: {"generado": gen, "evangelio_hasta": hasta})
    prueba("decidir: " + nombre, s_ == esperado, m_)
s_, m_ = _d.decidir("x", "schedule", leer=lambda: (_ for _ in ()).throw(OSError("caída")))
prueba("decidir: web publicada ilegible: se publica (ante la duda, publicar)", s_ is True, m_)
from datetime import datetime, timezone as _tz
prueba("retraso de una tarea programada: «17 22 * * *» que arranca a las 03:32 del día siguiente = 315 min", _d.retraso("17 22 * * *", datetime(2026, 12, 7, 3, 32, tzinfo=_tz.utc)) == 315)
prueba("retraso: elige la hora programada más reciente (02:47 para las 04:14 = 87 min)", _d.retraso("47 2,5,8,11,14,17,20 * * *", datetime(2026, 12, 7, 4, 14, tzinfo=_tz.utc)) == 87)
prueba("retraso: expresión que no entiende → None, sin romper", _d.retraso("*/5 * * * *", datetime(2026, 12, 7, 4, 14, tzinfo=_tz.utc)) is None)
_os.environ.pop("EVANGELIO_AHORA", None)

print(f"\n{'✔ Todas las pruebas del Evangelio superadas' if not fallos else f'✘ {len(fallos)} prueba(s) fallida(s)'}")
sys.exit(1 if fallos else 0)
