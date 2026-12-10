#!/usr/bin/env python3
"""¿Hace falta publicar en esta ejecución programada?

GitHub retrasa o descarta a veces las tareas programadas. Por eso «Publicar web» se programa muchas veces
al día y este paso decide en segundos si hace falta: si la web publicada ya se generó hoy (día de Madrid)
y tiene el Evangelio de hoy y 6 días más, no se vuelve a publicar. Basta con que una ejecución del día
llegue a correr. Si no se puede leer la web publicada, se publica (ante la duda, publicar).

    python3 scripts/decidir_publicacion.py --url https://…/ --evento schedule

Escribe seguir=true|false y motivo=… en GITHUB_OUTPUT (si existe) y en la salida.
"""
import argparse, json, os, sys, urllib.request, uuid
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
from evangelio import ahora   # hora de Madrid (admite EVANGELIO_AHORA para pruebas)


def decidir(url: str, evento: str, leer=None):
    if evento != "schedule":
        return True, f"ejecución por {evento}: siempre se publica"
    hoy = ahora().date()
    try:
        if leer is None:
            pet = urllib.request.Request(url.rstrip("/") + f"/version.json?nocache={uuid.uuid4().hex}", headers={"Cache-Control": "no-cache"})
            with urllib.request.urlopen(pet, timeout=20) as r:
                v = json.loads(r.read(200_000))
        else:
            v = leer()
        generado = datetime.fromisoformat(v["generado"]).astimezone(ZoneInfo("Europe/Madrid")).date()
        hasta = date.fromisoformat(v["evangelio_hasta"])
    except Exception as e:
        return True, f"no se pudo leer la versión publicada ({type(e).__name__}): se publica"
    if generado == hoy and hasta >= hoy + timedelta(days=6):
        return False, f"ya publicada hoy ({hoy}) con Evangelio hasta {hasta}: no hace falta repetir"
    if generado != hoy:
        return True, f"la versión publicada es del {generado}, hoy es {hoy}: se publica"
    return True, f"publicada hoy pero el Evangelio solo llega al {hasta}: se reintenta"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--evento", required=True)
    a = ap.parse_args()
    seguir, motivo = decidir(a.url, a.evento)
    print(("Publicar: " if seguir else "No publicar: ") + motivo)
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"seguir={'true' if seguir else 'false'}\nmotivo={motivo}\n")
