"""Marco común de las comprobaciones (scripts/comprobar.py y scripts/pruebas_navegador.py).

Cada prueba se registra con @prueba(...) y declara:
  · id       — identificador estable (aparece en los informes y en docs/pruebas.md)
  · protege  — la funcionalidad, el requisito o el riesgo real que vigila (si no protege nada, no debe existir)
  · nivel    — "bloqueante" (impide publicar), "aviso" (se publica y se avisa) o "informe" (solo mide)
  · motores  — "estatica" o los navegadores en que se ejecuta
  · norma    — criterio WCAG 2.2 u otra referencia, cuando la hay

El inventario de docs/pruebas.md se genera a partir de este registro (python3 scripts/comprobar.py --inventario),
así la documentación no puede desfasarse respecto al código.
"""
import functools, http.server, json, re, sys, tempfile, threading, time, traceback
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PREFIJO = "/misericordia-viveiro/"   # ruta de la web en GitHub Pages (ver SITIO en scripts/paginas.mjs)
MOTORES = ("chromium", "firefox", "webkit")
REGISTRO = []


class Prueba:
    def __init__(s, fn, id, protege, nivel, motores, norma, grupo, reintentos):
        s.fn, s.id, s.protege, s.nivel, s.motores, s.norma, s.grupo, s.reintentos = fn, id, protege, nivel, motores, norma, grupo, reintentos


def prueba(id, protege, nivel="bloqueante", motores=MOTORES, norma="", grupo="", reintentos=0):
    assert nivel in ("bloqueante", "aviso", "informe"), nivel
    assert not any(p.id == id for p in REGISTRO), f"id repetido {id}"
    def deco(fn):
        REGISTRO.append(Prueba(fn, id, protege, nivel, tuple(motores) if not isinstance(motores, str) else (motores,), norma, grupo, reintentos))
        return fn
    return deco


class Fallo(AssertionError):
    pass


class Contexto:
    """Lo que recibe cada prueba: dónde está la web y cómo apuntar problemas."""
    def __init__(s, sitio, motor="estatica"):
        s.sitio, s.motor = Path(sitio), motor
        s.problemas, s.notas = [], []

    def debe(s, cond, msg):
        if not cond: s.problemas.append(msg)
        return bool(cond)

    def nota(s, msg):   # dato medido que interesa ver aunque la prueba pase (aparece en el informe)
        s.notas.append(msg)


EXCEPCIONES = RAIZ / "scripts/pruebas/excepciones.json"
def excepciones():
    """Problemas conocidos y aceptados TEMPORALMENTE, con motivo y fecha de revisión. Mientras no caducan se publican
    como aviso; un problema nuevo (que no encaja con ninguna) sigue bloqueando. Al caducar vuelven a bloquear."""
    from datetime import date
    if not EXCEPCIONES.exists(): return []
    ex = json.loads(EXCEPCIONES.read_text(encoding="utf-8"))
    return [e for e in ex if date.fromisoformat(e["revisar"]) >= date.today()]


def ejecutar(pruebas, crear_contexto, filtro=None, salida=None, motor="estatica"):
    """Ejecuta las pruebas y devuelve (resultados, hay_bloqueo). Un fallo no detiene las demás."""
    res = []; exc = excepciones()
    for p in pruebas:
        if filtro and not re.search(filtro, p.id): continue
        t0 = time.time(); intentos = 0
        while True:
            c = crear_contexto()
            try:
                p.fn(c)
            except Exception as x:   # una excepción dentro de la prueba cuenta como problema, con su primera línea
                c.problemas.append(f"{type(x).__name__}: {str(x).splitlines()[0][:220] if str(x) else ''}")
                if "--depurar" in sys.argv: traceback.print_exc()
            if not c.problemas or intentos >= p.reintentos: break
            intentos += 1
        conocidos = [m for m in c.problemas if any(e["prueba"] == p.id and re.search(e["patron"], m) for e in exc)]
        c.problemas = [m for m in c.problemas if m not in conocidos]
        estado = "ok" if not c.problemas else ("fallo" if p.nivel == "bloqueante" else "aviso")
        if estado == "ok" and conocidos: estado = "conocido"   # solo problemas ya registrados en excepciones.json
        if estado == "ok" and intentos: estado = "inestable"   # pasó al repetir: se publica, pero se avisa
        r = {"id": p.id, "motor": motor, "nivel": p.nivel, "estado": estado, "segundos": round(time.time() - t0, 1),
             "problemas": c.problemas[:40], "conocidos": conocidos[:40], "notas": c.notas[:40], "protege": p.protege, "norma": p.norma}
        res.append(r)
        marca = {"ok": "✔", "fallo": "✘", "aviso": "⚠", "inestable": "≈", "conocido": "◐"}[estado]
        print(f"{marca} {p.id:<12} {motor:<9} {r['segundos']:>5}s  {p.protege[:80]}", flush=True)
        for m in r["problemas"][:12]: print(f"      · {m}")
        for m in r["conocidos"][:12]: print(f"      ◦ conocido: {m}")
        if "--notas" in sys.argv:
            for m in r["notas"][:12]: print(f"      ~ {m}")
    if salida:
        Path(salida).parent.mkdir(parents=True, exist_ok=True)
        Path(salida).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    return res, any(r["estado"] == "fallo" for r in res)


def resumen(res):
    n = {k: sum(1 for r in res if r["estado"] == k) for k in ("ok", "fallo", "aviso", "inestable", "conocido")}
    return f"{n['ok']} correctas · {n['fallo']} fallos bloqueantes · {n['aviso']} avisos · {n['conocido']} con problemas conocidos · {n['inestable']} inestables"


def servidor(sitio):
    """Sirve la web bajo /misericordia-viveiro/ y responde 404.html en direcciones inexistentes, como GitHub Pages."""
    sitio = Path(sitio)
    tmp = Path(tempfile.mkdtemp()); (tmp / PREFIJO.strip("/")).symlink_to(sitio.resolve())
    class H(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json", ".xml": "application/xml"}
        def log_message(self, *a): pass
        def send_error(self, code, message=None, explain=None):
            if code != 404: return super().send_error(code, message, explain)
            b = (sitio / "404.html").read_bytes()
            self.send_response(404); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(tmp)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_address[1]}{PREFIJO}", srv


# Comprobaciones que ninguna máquina puede hacer bien: el inventario las lista junto a las automáticas
MANUALES = [
    ("MAN-01", "Lectores de pantalla reales", "NVDA + Firefox y JAWS + Chrome en Windows; VoiceOver + Safari en macOS e iPhone; TalkBack + Chrome en Android. Recorrer Inicio, menú, visor, plano y Evangelio: que se anuncie el cambio de sección, el título del diálogo, el estado del botón del vídeo y el paso del plano.", "Antes de cada cambio de diseño o de estructura, y una vez al año"),
    ("MAN-02", "Calidad de los textos alternativos y de las traducciones", "Que cada descripción de foto diga lo que aporta la imagen (no «foto 3») y que el gallego lo revise una persona nativa.", "Cada vez que se añadan fotos o textos"),
    ("MAN-03", "Control por voz (Voice Control, Voice Access)", "Decir «pulsar ES», «pulsar Menú», «pulsar Pausar vídeo»: el nombre accesible debe coincidir con lo visible.", "Antes de cada cambio de controles"),
    ("MAN-04", "Uso real en móviles de gama baja y con conexión lenta", "Abrir Inicio con datos móviles en un Android barato: que la portada aparezca pronto y el vídeo no bloquee el desplazamiento.", "Antes de Semana Santa"),
    ("MAN-05", "Tamaño de letra del sistema", "Android con «Tamaño de fuente» al máximo e iPhone con zoom de pantalla: que nada se corte ni se superponga.", "Una vez al año"),
    ("MAN-06", "Modo de alto contraste de Windows (colores forzados)", "Edge con un tema de contraste: iconos, botones y bordes visibles; el plano distinguible.", "Una vez al año"),
    ("MAN-07", "Comprensión y descubribilidad de la pausa del vídeo, también en iPhone", "Pedir a 2-3 personas (una mayor) que paren el vídeo sin ayuda, en un ordenador y en un iPhone (el toque en Safari real no se puede automatizar aquí); anotar si lo consiguen y cuánto tardan.", "Tras cambiar el vídeo o su control"),
    ("MAN-08", "Calendario en aplicaciones reales", "Abrir el .ics en Google Calendar, Apple Calendar y Outlook: hora correcta (Madrid), repetición semanal y días sin culto.", "Cuando cambie el horario de culto"),
    ("MAN-09", "Exactitud del contenido", "Fechas de la agenda, hora de la procesión y datos de contacto, revisados por la Junta de Gobierno.", "Cada vez que cambien"),
    ("MAN-10", "Cofradía Manager con lector de pantalla y en Safari/Firefox reales", "Jugar una temporada corta (principiante) con VoiceOver en iPhone y NVDA + Firefox: que se anuncien las acciones hechas, el motivo de las bloqueadas, cada acontecimiento y cada fase del Jueves Santo; guardar, exportar e importar en Safari. Revisar con la Junta que ningún texto parezca un dato real de la Cofradía.", "Antes de publicar el juego y cada vez que cambien sus datos"),
]
