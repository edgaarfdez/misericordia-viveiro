#!/usr/bin/env python3
"""Copia de seguridad completa y verificable de la web (todo el historial de Git en un solo archivo).

    python3 scripts/copia_seguridad.py crear              # crea copias/misericordia-viveiro-AAAA-MM-DD.bundle (+ .sha256 y .txt)
    python3 scripts/copia_seguridad.py verificar ARCHIVO  # comprueba la huella, la integridad y que se puede restaurar y generar

Qué contiene: todo el repositorio con su historial (textos, datos, fotos originales, scripts, tareas de GitHub,
documentación), es decir, todo lo necesario para volver a publicar la web desde cero. No contiene lo que vive fuera del
repositorio (configuración de GitHub, issues, dominio): eso está en docs/guia-responsable.md, «Copia de seguridad».

Verificar NO se fía de nada: comprueba la huella sha256, deja que Git valide el paquete, lo clona en una carpeta
temporal, comprueba que el commit es el anotado y regenera y comprueba la web en esa copia.
"""
import hashlib, json, subprocess, sys, tempfile, shutil
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def git(*a, cwd=RAIZ):
    return subprocess.run(["git", *a], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


def sha256(p: Path):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""): h.update(b)
    return h.hexdigest()


def crear(destino: Path):
    destino.mkdir(parents=True, exist_ok=True)
    if git("status", "--porcelain"): print("AVISO: hay cambios sin guardar en Git; la copia contiene solo lo guardado (commits).")
    hoy = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    b = destino / f"misericordia-viveiro-{hoy}.bundle"
    git("bundle", "create", str(b), "--all")
    datos = {"creada": datetime.now(timezone.utc).isoformat(timespec="seconds"), "repositorio": "edgaarfdez/misericordia-viveiro",
             "rama_principal": "main", "commit_main": git("rev-parse", "main"), "ramas": git("branch", "--format=%(refname:short)").split(),
             "commits": int(git("rev-list", "--all", "--count")), "archivos_en_main": len(git("ls-tree", "-r", "--name-only", "main").splitlines()),
             "bundle": b.name, "bytes": b.stat().st_size, "sha256": sha256(b)}
    (destino / (b.name + ".sha256")).write_text(f"{datos['sha256']}  {b.name}\n")
    (destino / (b.name + ".txt")).write_text(
        "Copia de seguridad de la web de la Cofradía de la Misericordia de Viveiro\n\n" + json.dumps(datos, ensure_ascii=False, indent=2) +
        "\n\nRestaurar: docs/guia-responsable.md, apartado «Copia de seguridad y restauración».\n"
        f"Verificar: python3 scripts/copia_seguridad.py verificar {b.name}\n", encoding="utf-8")
    print(f"✔ {b} · {datos['bytes'] / 1e6:.1f} MB · main {datos['commit_main'][:7]} · sha256 {datos['sha256'][:16]}…")
    return b


def verificar(b: Path):
    ok = True
    def mal(m):
        nonlocal ok; ok = False; print("✘", m)
    sumf = b.with_name(b.name + ".sha256"); txt = b.with_name(b.name + ".txt")
    if sumf.exists():
        esperado = sumf.read_text().split()[0]
        (print("✔ huella sha256 correcta") if sha256(b) == esperado else mal("la huella sha256 no coincide: el archivo está dañado o alterado"))
    else: mal(f"falta {sumf.name}")
    info = {}
    if txt.exists():
        t = txt.read_text(encoding="utf-8"); info = json.loads(t[t.index("{"):t.rindex("}") + 1])
    try:
        git("bundle", "verify", str(b.resolve())); print("✔ Git valida el paquete (historial completo, sin objetos que falten)")
    except subprocess.CalledProcessError as x: mal("git bundle verify: " + x.stderr[-300:])
    tmp = Path(tempfile.mkdtemp()) / "web"
    try:
        subprocess.run(["git", "clone", "-q", "--branch", "main", str(b.resolve()), str(tmp)], check=True, capture_output=True)
        c = git("rev-parse", "HEAD", cwd=tmp)
        (print(f"✔ restaurada en una carpeta temporal; main = {c[:7]}") if not info or c == info.get("commit_main") else mal(f"main restaurado {c[:7]} ≠ anotado {info.get('commit_main', '')[:7]}"))
        r = subprocess.run(["node", "scripts/paginas.mjs"], cwd=tmp, capture_output=True, text=True)
        (print("✔ la copia restaurada genera las páginas") if r.returncode == 0 else mal("no genera las páginas: " + r.stderr[-300:]))
        r = subprocess.run([sys.executable, "scripts/comprobar.py", "--sin-navegador"], cwd=tmp, capture_output=True, text=True)
        (print("✔ la copia restaurada pasa las comprobaciones sin navegador") if r.returncode == 0 else mal("la copia restaurada no pasa las comprobaciones:\n" + r.stdout[-600:]))
        n = len(git("ls-files", cwd=tmp).splitlines())
        print(f"  {n} archivos en main · {git('rev-list', '--all', '--count', cwd=tmp)} commits en el historial")
    except subprocess.CalledProcessError as x: mal("no se pudo restaurar: " + (x.stderr or b"")[-300:].decode(errors="replace") if isinstance(x.stderr, bytes) else str(x))
    finally: shutil.rmtree(tmp.parent, ignore_errors=True)
    print("\n" + ("✔ Copia verificada: se puede restaurar la web completa a partir de este archivo." if ok else "✘ La copia NO es fiable."))
    return ok


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["crear"]: crear(Path(a[a.index("--destino") + 1]) if "--destino" in a else RAIZ / "copias")
    elif a[:1] == ["verificar"] and len(a) > 1: sys.exit(0 if verificar(Path(a[1])) else 1)
    else: print(__doc__); sys.exit(2)
