#!/usr/bin/env python3
"""Equivalencia: el motor que juega la página (inline en juegos/cofradia-manager/index.html) contiene,
en el mismo orden y sin cambios, las líneas de los módulos que prueban los tests. Si falla, el juego y los tests divergen.
Deuda técnica: el motor inline se mantiene copiado, no generado (ver PROGRESO.md)."""
import difflib, sys, pathlib
BASE = pathlib.Path(__file__).resolve().parent.parent
MODULOS = ["manager-motor.js", "manager-calendario.js", "manager-carrera.js"]
html = (BASE / "juegos/cofradia-manager/index.html").read_text(encoding="utf-8")
ini = html.index("/* Cofradía Manager — Misericordia: motor de simulación")
fin = html.index("</script>", ini)
norm = lambda s: [l.strip() for l in s.splitlines() if l.strip()]
inline = norm(html[ini:fin])
mods = []
for f in MODULOS:
    mods += norm((BASE / "secciones/juegos" / f).read_text(encoding="utf-8"))
sm = difflib.SequenceMatcher(None, mods, inline, autojunk=False)
bloques = [b for b in sm.get_matching_blocks()]
faltan = sum(1 for _ in mods) - sum(b.size for b in bloques)
ok = faltan == 0
print(("✔" if ok else "✘"), f"líneas de módulos presentes en el motor jugado: {len(mods)-faltan}/{len(mods)}")
# CSP: cada script inline ejecutable (no JSON-LD) debe tener su hash en script-src.
import re, hashlib, base64
csp_ok = True
csp = re.search(r'Content-Security-Policy"\s+content="([^"]+)"', html).group(1)
hashes = set(re.findall(r"'sha256-([^']+)'", re.search(r"script-src([^;]*)", csp).group(1)))
for attrs, cuerpo in re.findall(r"<script([^>]*)>(.*?)</script>", html, re.S):
    if "src" in attrs or "ld+json" in attrs:
        continue
    h = base64.b64encode(hashlib.sha256(cuerpo.encode("utf-8")).digest()).decode()
    if h not in hashes:
        csp_ok = False
        print("✘ CSP: falta hash de script inline", h)
print(("✔" if csp_ok else "✘"), "CSP: todos los scripts inline ejecutables tienen hash")
sys.exit(0 if (ok and csp_ok) else 1)
