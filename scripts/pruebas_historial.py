#!/usr/bin/env python3
"""Prueba la lista de objetos antiguos ya revisados (scripts/historico-revisado.txt) con un repositorio de juguete.
Lo que no puede pasar: que la lista tape algo del código actual, un secreto o un objeto que no esté apuntado."""
import importlib.util, subprocess, sys, tempfile
from pathlib import Path

AQUI = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("seg", AQUI / "pruebas_seguridad.py")
seg = importlib.util.module_from_spec(spec); spec.loader.exec_module(seg)

CORREO = "persona" + "@" + "correo-ajeno.es"            # partidos para que este archivo no salte en la auditoría
CLAVE = "AKIA" + "ABCDEFGHIJKLMNOP"


def git(d, *a):
    return subprocess.run(["git", "-c", "user.name=p", "-c", "user.email=p@example.com", "-c", "commit.gpgsign=false", *a],
                          cwd=d, check=True, capture_output=True, text=True).stdout.strip()


def repo(d, antiguo, actual="limpio\n"):
    """main limpio y una rama aparte con el texto `antiguo`; devuelve la huella de ese archivo."""
    git(d, "init", "-q", "-b", "main")
    (d / "datos").mkdir(); (d / "scripts").mkdir()
    (d / "datos/sitio.json").write_text('{"contacto":{"whatsapp":"34600000000"}}')
    (d / ".gitignore").write_text("_site/\n")
    (d / "nota.txt").write_text(actual)
    git(d, "add", "-A"); git(d, "commit", "-qm", "base")
    git(d, "switch", "-qc", "antigua"); (d / "vieja.txt").write_text(antiguo)
    git(d, "add", "-A"); git(d, "commit", "-qm", "vieja")
    sha = git(d, "rev-parse", "HEAD:vieja.txt")
    git(d, "switch", "-q", "main")
    return sha


def pagina(d, texto):
    (d / "pagina.html").write_text(texto); git(d, "add", "-A"); git(d, "commit", "-qm", "página")


def auditar(d, lista=None, solo_candidato=False):
    if lista is not None: (d / "scripts/historico-revisado.txt").write_text(lista)
    seg.RAIZ = d; seg.fallos.clear(); seg.avisos.clear()
    seg.repositorio(solo_candidato=solo_candidato)
    return list(seg.fallos)


casos = []
def caso(nombre, ok):
    casos.append(ok); print(("✔ " if ok else "✘ ") + nombre)


with tempfile.TemporaryDirectory() as t:
    d = Path(t); sha = repo(d, CORREO + "\n")
    caso("sin lista, el correo antiguo falla", any("correo no previsto" in f for f in auditar(d)))
    caso("apuntado en la lista, deja de fallar", not auditar(d, f"# revisado\n{sha}  correo  vieja.txt\n"))
    caso("apuntar otra huella no sirve", any("correo no previsto" in f for f in auditar(d, "0" * 40 + "  correo  x\n")))
    caso("la huella abreviada no sirve", any("lista de revisados" in f for f in auditar(d, sha[:7] + "  correo  x\n")))
    caso("apuntado como teléfono, el correo sigue fallando", any("correo no previsto" in f for f in auditar(d, f"{sha}  telefono  x\n")))
with tempfile.TemporaryDirectory() as t:
    d = Path(t); repo(d, "nada\n", actual=CORREO + "\n")
    actual = git(d, "rev-parse", "HEAD:nota.txt")
    caso("la lista no tapa nada del código actual", any("correo no previsto" in f for f in auditar(d, f"{actual}  correo  nota.txt\n")))
    caso("la comprobación del candidato ignora la lista", any("correo no previsto" in f for f in auditar(d, f"{actual}  correo  nota.txt\n", solo_candidato=True)))
with tempfile.TemporaryDirectory() as t:
    d = Path(t); sha = repo(d, CORREO + "\n" + CLAVE + "\n")
    caso("un secreto en un objeto apuntado sigue fallando", any("clave de AWS" in f for f in auditar(d, f"{sha}  correo  vieja.txt\n")))

with tempfile.TemporaryDirectory() as t:
    # Una huella de Git puede contener nueve cifras seguidas: no es un teléfono. Uno de verdad al lado, sí.
    huella = "ab" + "612" + "345" + "678" + "cd" + "0" * 27
    d = Path(t); repo(d, "nada\n", actual=huella + "  correo  x\n")
    caso("las cifras dentro de una huella no son un teléfono", not auditar(d))
with tempfile.TemporaryDirectory() as t:
    d = Path(t); repo(d, "nada\n", actual="0" * 40 + "  llama al " + "612" + " 345 678\n")
    caso("un teléfono junto a una huella sigue fallando", any("teléfono no previsto" in f for f in auditar(d)))

with tempfile.TemporaryDirectory() as t:
    d = Path(t); repo(d, "nada\n"); pagina(d, "<p>llama al " + "612" + " 345 678</p>\n")
    caso("un teléfono dentro de una página HTML también falla", any("teléfono no previsto" in f for f in auditar(d)))

print(f"\n{sum(casos)}/{len(casos)} pruebas de la lista de revisados")
sys.exit(0 if all(casos) else 1)
