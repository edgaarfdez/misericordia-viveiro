#!/usr/bin/env python3
"""Prueba de las pruebas: reintroduce a propósito cada problema de seguridad corregido, en una copia temporal
del repositorio, y comprueba que las comprobaciones lo detectan (la publicación quedaría bloqueada).

    python3 scripts/mutaciones_seguridad.py            # todas (unos 6 minutos; necesita Playwright y Pillow)
    python3 scripts/mutaciones_seguridad.py --rapidas  # sin las de navegador
    python3 scripts/mutaciones_seguridad.py --solo-navegador
"""
import io, re, shutil, subprocess, sys, tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PY = sys.executable


def cambiar(ruta, viejo, nuevo, n=1):
    def f(d: Path):
        p = d / ruta; t = p.read_text(encoding="utf-8")
        if viejo not in t: raise SystemExit(f"mutación imposible: no encuentro {viejo[:50]!r} en {ruta}")
        p.write_text(t.replace(viejo, nuevo, n), encoding="utf-8")
    return f


def foto_con_gps(d: Path):
    from PIL import Image
    im = Image.new("RGB", (8, 8), "red"); ex = Image.Exif()
    ex[0x8825] = {1: "N", 2: (43.0, 39.0, 0.0), 3: "W", 4: (7.0, 35.0, 0.0)}
    b = io.BytesIO(); im.save(b, "JPEG", exif=ex.tobytes()); (d / "img/prueba-gps.jpg").write_bytes(b.getvalue())


def secreto_en_historial(d: Path):
    (d / "notas.txt").write_text("token = 'ghp_" + "A1b2C3d4" * 5 + "'\n")
    subprocess.run(["git", "add", "notas.txt"], cwd=d, check=True, capture_output=True)
    subprocess.run(["git", "-c", "user.name=x", "-c", "user.email=x@users.noreply.github.com", "commit", "-qm", "x"], cwd=d, check=True, capture_output=True)
    subprocess.run(["git", "rm", "-q", "notas.txt"], cwd=d, check=True, capture_output=True)   # borrado después: sigue en el historial
    subprocess.run(["git", "-c", "user.name=x", "-c", "user.email=x@users.noreply.github.com", "commit", "-qm", "y"], cwd=d, check=True, capture_output=True)


def archivo_interno(d: Path):
    (d / "img/notas-internas.md").write_text("borrador\n")


WF = ".github/workflows/publicar.yml"
GENERAR = [["node", "scripts/paginas.mjs"], [PY, "scripts/empaquetar.py", "_site"]]

MUTACIONES = [
    # (descripción, mutación, órdenes; la última debe fallar con el texto esperado)
    ("atributo style= en la plantilla", cambiar("plantilla.html", '<main id="contenido"', '<main style="color:red" id="contenido"'), GENERAR[:1], "No se permiten atributos style"),
    ("manejador onclick= en la plantilla", cambiar("plantilla.html", '<main id="contenido"', '<main onclick="alert(1)" id="contenido"'), [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--estatico", "_site"]], "manejador en línea onclick"),
    ("enlace javascript:", cambiar("plantilla.html", '<main id="contenido"', '<main id="contenido"><a href="javascript:alert(1)">x</a>'), [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--estatico", "_site"]], "protocolo no permitido «javascript:»"),
    ("enlace a dominio no revisado en pestaña nueva", cambiar("plantilla.html", '<main id="contenido"', '<main id="contenido"><a href="https://malo.example/" target="_blank">x</a>'), [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--estatico", "_site"]], "sin rel=noopener"),
    ("innerHTML sin pasar por html()", cambiar("plantilla.html", ".innerHTML = html(", ".innerHTML = ("), [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--estatico", "_site"]], "innerHTML sin pasar por html()"),
    ("'unsafe-inline' en la CSP", cambiar("scripts/paginas.mjs", '`style-src ${huellasCSS.join(" ")}`', '`style-src \'unsafe-inline\'`'), [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--estatico", "_site"]], "style-src incluye fuentes no permitidas"),
    ("todo www.youtube.com en script-src", cambiar("scripts/paginas.mjs", "https://www.youtube.com/iframe_api https://www.youtube.com/s/player/`", "https://www.youtube.com`"), [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--estatico", "_site"]], "script-src incluye fuentes no permitidas"),
    ("imagen por http:// (contenido mixto)", cambiar("plantilla.html", '<main id="contenido"', '<main id="contenido"><img src="http://malo.example/x.png" alt="">'), [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--estatico", "_site"]], "protocolo no permitido «http:»"),
    ("foto con coordenadas GPS", foto_con_gps, [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--estatico", "_site"]], "EXIF con GPS"),
    ("archivo interno dentro de img/ (se publicaría)", archivo_interno, GENERAR, "tipo de archivo no permitido"),
    ("acción sin fijar por SHA", cambiar(WF, "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1", "actions/checkout@v4"), [[PY, "scripts/pruebas_seguridad.py", "--repositorio"]], "acción sin fijar por SHA"),
    ("expresión ${{ }} con datos del evento dentro de run:", cambiar(WF, "run: python scripts/pruebas_evangelio.py", "run: echo \"${{ github.event.pull_request.title }}\""), [[PY, "scripts/pruebas_seguridad.py", "--repositorio"]], "expresión ${{ }} dentro de run:"),
    ("checkout que guarda el token en disco", cambiar(WF, "persist-credentials: false   # el token", "persist-credentials: true   # el token"), [[PY, "scripts/pruebas_seguridad.py", "--repositorio"]], "persist-credentials: false"),
    ("permiso de escritura de más", cambiar(WF, "    permissions:\n      contents: read\n    outputs:", "    permissions:\n      contents: write\n    outputs:"), [[PY, "scripts/pruebas_seguridad.py", "--repositorio"]], "pide contents: write no previsto"),
    ("pull_request_target", cambiar(WF, "  pull_request:", "  pull_request_target:"), [[PY, "scripts/pruebas_seguridad.py", "--repositorio"]], "usa pull_request_target"),
    ("token de GitHub en el historial (aunque se borre después)", secreto_en_historial, [[PY, "scripts/pruebas_seguridad.py", "--repositorio"]], "posible token de GitHub"),
    ("liturgia del Evangelio con un dominio", cambiar("datos/evangelio.json", '"liturgia": "Tercer Domingo de Adviento"', '"liturgia": "Tercer Domingo. Más en estafa.com"'), [[PY, "scripts/evangelio.py", "--comprobar-archivo"]], "liturgia no válida"),
]
NAVEGADOR = [
    ("%-codificación inválida en la dirección rompe el JavaScript", cambiar("plantilla.html", "const decodificar = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };", "const decodificar = s => decodeURIComponent(s);"),
     [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--navegador", "_site"]], "URI malformed"),
    ("dato de noticia sin escapar (XSS)", cambiar("plantilla.html", "<h3>${esc(t.t)}</h3>", "<h3>${t.t}</h3>"),
     [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--navegador", "_site"]], "manejadores on* inyectados"),   # la CSP impide que se ejecute; se detecta igual
    ("idioma de localStorage sin validar", cambiar("plantilla.html", 'if (guardado !== "es" && guardado !== "gl") guardado = null;', ""),
     [*GENERAR, [PY, "scripts/pruebas_seguridad.py", "--navegador", "_site"]], "idioma inválido aceptado"),
]


def main():
    lista = NAVEGADOR if "--solo-navegador" in sys.argv else MUTACIONES + ([] if "--rapidas" in sys.argv else NAVEGADOR)
    malas = 0
    for desc, mutar, ordenes, esperado in lista:
        tmp = Path(tempfile.mkdtemp()) / "web"
        shutil.copytree(RAIZ, tmp, ignore=shutil.ignore_patterns("_site", "__pycache__", "node_modules"), symlinks=True)
        mutar(tmp)
        salida, codigo = "", 0
        for o in ordenes:
            r = subprocess.run(o, cwd=tmp, capture_output=True, text=True)
            salida += r.stdout + r.stderr; codigo = r.returncode
            if codigo: break
        detectada = codigo != 0 and esperado in salida
        malas += not detectada
        print(f"{'✔ detectada' if detectada else '✘ NO DETECTADA'} · {desc}" + ("" if detectada else f"\n    código {codigo}; salida: {salida[-300:]}"))
        shutil.rmtree(tmp.parent, ignore_errors=True)
    print(f"\n{len(lista) - malas}/{len(lista)} mutaciones detectadas")
    sys.exit(1 if malas else 0)


if __name__ == "__main__":
    main()
