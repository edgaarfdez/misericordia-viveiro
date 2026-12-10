#!/usr/bin/env python3
"""Genera el motor que juega la página a partir de los módulos probados y actualiza su hash en la CSP.

Fuente única: secciones/juegos/manager-{motor,calendario,culto,carrera}.js (los mismos que cargan los tests).
El hash CSP cubre el <script> completo que contiene el motor; el hash viejo se identifica por exclusión
(los demás scripts inline de la página son conocidos y no cambian).
Uso: python3 scripts/sincronizar_motor.py              # regenera juegos/cofradia-manager/index.html
     python3 scripts/sincronizar_motor.py --comprobar   # código 1 si el motor jugado no coincide con los módulos
scripts/pruebas_equivalencia.py verifica después el resultado."""
import base64, hashlib, pathlib, re, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent
PAGINA = RAIZ / "juegos/cofradia-manager/index.html"
MODULOS = ["manager-motor.js", "manager-calendario.js", "manager-culto.js", "manager-almacen.js", "manager-carrera.js"]
INI, FIN = "/* Cofradía Manager — Misericordia: motor de simulación", "/* Textos de la interfaz de Cofradía Manager"
def sha(t): return base64.b64encode(hashlib.sha256(t.encode("utf-8")).digest()).decode()
def motor():
    return "".join((RAIZ / "secciones/juegos" / f).read_text(encoding="utf-8") for f in MODULOS)
h = PAGINA.read_text(encoding="utf-8")
i, j = h.index(INI), h.index(FIN)
a = h.rfind("<script>", 0, i) + len("<script>"); b = h.index("</script>", j)
bloque_viejo = h[a:b]
bloque_nuevo = bloque_viejo[:i - a] + motor() + bloque_viejo[j - a:]
if "--comprobar" in sys.argv:
    ok = h[i:j] == motor()
    print(("✔" if ok else "✘"), "motor jugado" + (" al día con los módulos" if ok else " desfasado: ejecuta scripts/sincronizar_motor.py"))
    sys.exit(0 if ok else 1)
csp = re.search(r'Content-Security-Policy"\s+content="([^"]+)"', h).group(1)
sc = re.search(r"script-src([^;]*)", csp).group(1)
hashes = re.findall(r"'sha256-([^']+)'", sc)
otros = {sha(c) for t, c in re.findall(r"<script([^>]*)>(.*?)</script>", h, re.S) if "src" not in t and "ld+json" not in t and INI not in c}
candidatos = [x for x in hashes if x not in otros]
assert len(candidatos) == 1, f"no se identifica el hash del motor entre {hashes}"
viejo, nuevo = candidatos[0], sha(bloque_nuevo)
h = h[:a] + bloque_nuevo + h[b:]
h = h.replace("'sha256-" + viejo + "'", "'sha256-" + nuevo + "'", 1)
PAGINA.write_text(h, encoding="utf-8")
print("motor regenerado; hash CSP:", nuevo[:12])
