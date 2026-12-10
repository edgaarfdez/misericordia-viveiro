#!/usr/bin/env python3
"""Verifica la web PÚBLICA, sin fiarse del verde de GitHub Actions.

    # tras un despliegue: lo servido debe ser exactamente lo que se acaba de publicar
    python3 scripts/verificar_publicacion.py --url https://edgaarfdez.github.io/misericordia-viveiro/ \
        --commit <sha> --sha256 <huella de datos/evangelio.json> [--espera 600] [--informe verificacion.json]

    # vigilancia: que el Evangelio servido sea válido y traiga el día de hoy (hora de Madrid)
    python3 scripts/verificar_publicacion.py --url https://edgaarfdez.github.io/misericordia-viveiro/ --solo-evangelio

Cada petición lleva un parámetro distinto para saltarse la caché de GitHub Pages (unos 10 minutos).
Salida: 0 = correcto; 1 = la web pública no sirve lo esperado (o no responde) tras el tiempo de espera.
"""
import argparse
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from evangelio import validar, ahora  # noqa: E402  (misma validación y misma hora de Madrid que el script nocturno)

ap = argparse.ArgumentParser()
ap.add_argument("--url", required=True)
ap.add_argument("--commit")
ap.add_argument("--sha256")
ap.add_argument("--manifiesto", help="huella del paquete publicado: exige que cada página servida sea idéntica a la publicada")
ap.add_argument("--dias", type=int, default=0, help="exige este número de días consecutivos a partir de hoy")
ap.add_argument("--revisar-textos", action="store_true", help="comprueba las huellas de los textos de la versión pública")
ap.add_argument("--solo-evangelio", action="store_true")
ap.add_argument("--espera", type=int, default=600, help="segundos máximos esperando a que la CDN sirva lo nuevo")
ap.add_argument("--informe")
a = ap.parse_args()
base = a.url.rstrip("/") + "/"


def pedir(ruta: str) -> tuple[int, bytes, dict]:
    url = f"{base}{ruta}{'&' if '?' in ruta else '?'}nocache={uuid.uuid4().hex}"
    req = urllib.request.Request(url, headers={"User-Agent": "verificacion-publicacion", "Cache-Control": "no-cache"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, r.read(5 * 1024 * 1024), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, b"", dict(e.headers or {})
    except Exception as e:
        return 0, str(e).encode(), {}


def comprobar() -> tuple[list[str], list[str], dict]:
    errores, avisos, datos = [], [], {}
    fecha = ahora().date()
    hoy = fecha.isoformat()
    # 1. Evangelio servido: JSON válido, cada entrada válida y (si se indicó) idéntico byte a byte a lo publicado
    st, cuerpo, _ = pedir("datos/evangelio.json")
    if st != 200:
        return [f"datos/evangelio.json respondió {st}"], avisos, datos
    huella = hashlib.sha256(cuerpo).hexdigest()
    datos["evangelio_sha256_servido"] = huella
    try:
        dias = json.loads(cuerpo)["dias"]
        for k, v in dias.items():
            validar(v)
    except Exception as e:
        return [f"el Evangelio servido no es válido: {str(e)[:150]}"], avisos, datos
    datos["evangelio_dias"] = sorted(dias)
    datos["hoy_madrid"] = hoy
    datos["hay_hoy"] = hoy in dias
    if a.sha256 and huella != a.sha256:
        errores.append(f"el Evangelio servido ({huella[:12]}) no es el publicado ({a.sha256[:12]})")
    if not datos["hay_hoy"]:
        (errores if a.solo_evangelio else avisos).append(f"la web pública no tiene el Evangelio de hoy ({hoy}); último: {max(dias) if dias else 'ninguno'}")
    faltan = [(fecha + timedelta(days=n)).isoformat() for n in range(a.dias)
              if (fecha + timedelta(days=n)).isoformat() not in dias]
    if faltan:
        errores.append(f"faltan días del Evangelio: {', '.join(faltan)}")
    # 2. Versión servida: el commit recién desplegado
    if not a.solo_evangelio:
        st, cuerpo, _ = pedir("version.json")
        try:
            v = json.loads(cuerpo) if st == 200 else {}
        except ValueError:
            v = {}
        if not isinstance(v, dict):
            v = {}
        datos["commit_servido"] = v.get("commit")
        if a.commit and v.get("commit") != a.commit:
            errores.append(f"version.json sirve el commit {str(v.get('commit'))[:7]}, se esperaba {a.commit[:7]}")
        # 2b. Cada página y archivo de texto servido, idéntico byte a byte al publicado (detecta cambios no autorizados)
        if a.manifiesto and v.get("manifiesto_sha256") != a.manifiesto:
            errores.append(f"version.json sirve el paquete {str(v.get('manifiesto_sha256'))[:12]}, se esperaba {a.manifiesto[:12]}")
        elif a.manifiesto or (a.revisar_textos and not errores):
            textos = v.get("textos")
            if not isinstance(textos, dict) or not textos:
                errores.append("version.json no contiene el inventario de textos")
            else:
                distintos = []
                for ruta, h in sorted(textos.items()):
                    st, cuerpo, _ = pedir(ruta)
                    if st != 200 or hashlib.sha256(cuerpo).hexdigest() != h:
                        distintos.append(f"{ruta} (HTTP {st})")
                datos["archivos_verificados"] = len(textos) - len(distintos)
                if distintos:
                    errores.append(f"{len(distintos)} archivo(s) servidos no coinciden con lo publicado: {', '.join(distintos[:5])}")
        # 3. La portada responde y lleva su política de seguridad
        st, cuerpo, _ = pedir("")
        if st != 200 or b"Content-Security-Policy" not in cuerpo or b"evCuerpo" not in cuerpo:
            errores.append(f"la portada no responde bien (HTTP {st})")
    return errores, avisos, datos


inicio = time.monotonic()
intento = 0
while True:
    intento += 1
    errores, avisos, datos = comprobar()
    print(f"Intento {intento}: {'correcto' if not errores else '; '.join(errores)}")
    if not errores or time.monotonic() - inicio >= a.espera:
        break
    time.sleep(min(30, max(5, a.espera // 20)))

resultado = {"correcto": not errores, "errores": errores, "avisos": avisos, "intentos": intento,
             "segundos": round(time.monotonic() - inicio), "url": base, **datos}
for x in avisos:
    print(f"AVISO: {x}")
if a.informe:
    Path(a.informe).write_text(json.dumps(resultado, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
if os.environ.get("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"], "a") as f:
        f.write(f"resultado={json.dumps(resultado, ensure_ascii=False)}\n")
print(("✔ La web pública sirve lo esperado" if not errores else "✘ La web pública NO sirve lo esperado") + f" ({resultado['segundos']} s)")
sys.exit(0 if not errores else 1)
