#!/usr/bin/env python3
"""D7 (decisión de simulación del 09/12/2026 20:13): adapta los acontecimientos compatibles del paquete EUR al contrato del motor de eventos V3.
No se presenta como «los 44 originales»: son 80 fichas de expansión (44 oportunidades + 36 encadenados) propuestas, de las que se excluyen las incompatibles.
Mantiene ids y procedencia; convierte EUR → céntimos una sola vez (coste.v ya está en euros); no inventa fechas ni entidades."""
import json, re, os, sys
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = json.load(open(os.path.join(raiz, "scripts/datos-prueba/eventos-eur/acontecimientos.json"), encoding="utf-8"))
VERSION = "eur-2026-12-v1"
RELEVOS = re.compile(r"relev|remuda", re.I)
FONDO_CAT = {"proyectos": "patrimonio", "funcionamiento": "administracion"}   # decisión de adaptación: categoría ordinaria del libro; no cambia importes
excl = {}
def txt(e): return json.dumps({k: e[k] for k in ("titulo", "texto", "opciones")}, ensure_ascii=False)
for e in src:
    if RELEVOS.search(txt(e)): excl[e["id"]] = "relevos: contenido incompatible con la regla vigente (sin relevos)"
vistos = {}
for e in src:
    t = (e["titulo"]["es"] + "|" + e["texto"]["es"]).lower()
    if e["id"] in excl or e["clase"] != "oportunidad": continue   # las etapas de cadenas distintas comparten texto pero tienen ids, banderas y destinos propios: no son duplicados
    if t in vistos: excl[e["id"]] = "duplicado de " + vistos[t]
    else: vistos[t] = e["id"]
# cadenas: un encadenado solo es alcanzable si algún evento no excluido lo programa
def alcanzables():
    ok = set(e["id"] for e in src if e["id"] not in excl and e["clase"] == "oportunidad")
    cambio = True
    while cambio:
        cambio = False
        for e in src:
            if e["id"] in ok:
                for o in e["opciones"]:
                    for f in o["efectos"]:
                        if f["t"] == "evento" and f["id"] not in excl and f["id"] not in ok: ok.add(f["id"]); cambio = True
    return ok
ok = alcanzables()
for e in src:
    if e["id"] not in excl and e["id"] not in ok: excl[e["id"]] = "encadenado inalcanzable (su origen está excluido)"
items = []
for e in src:
    if e["id"] in excl: continue
    ops = []
    for i, o in enumerate(e["opciones"]):
        ef = []
        for f in o["efectos"]:
            if f["t"] == "ind": ef.append({"tipo": "indicador", "id": f["id"], "delta": f["v"]})
            elif f["t"] == "bandera": ef.append({"tipo": "bandera", "id": f["id"], "valor": bool(f.get("valor", True))})
            elif f["t"] == "evento":
                if f["id"] in excl: continue
                ef.append({"tipo": "programar", "id": f["id"], "meses": f["turnos"]})   # origen «turnos» = meses naturales (D6)
        for f in (e.get("extension_guardas") or {}).get(str(i), []): ef.append({"tipo": "bandera", "id": f["id"], "valor": True})
        c = o.get("coste")
        op = {"id": "o" + str(i + 1), "label": o["texto"], "result": o["resultado"], "cost_cents": (c["v"] * 100 if c else 0), "effects": ef, "deferred": []}
        if c: op["cost_category"] = FONDO_CAT[c["fondo"]]; op["fondoOrigen"] = c["fondo"]
        ops.append(op)
    items.append({"id": e["id"], "category": "contextual", "clase": e["clase"], "tematica": e["cat"], "remitente": e["remitente"], "requirements": {"ninguno": True},
        "conditions": [{"id": c["id"], "valor": bool(c["valor"])} for c in e["condiciones"]], "weight": e["peso"], "activation": {"modo": "manual"}, "period": {"desde": "01-01", "hasta": "12-31"},
        "cost_cents": 0, "actions": 0, "options": ops, "consequences": [], "frequency": {"importante": False}, "cooldown": 0, "unique": not e["repite"], "links": [], "persistence": {"multianual": False},
        "name": e["titulo"], "description": e["texto"], "asset_id": "sin-imagen", "adaptado": True, "procedencia": "paquete EUR " + VERSION + " (propuesta, no banco original)"})
assert all(len(o["effects"]) <= 8 for i in items for o in i["options"])
salida = {"version": VERSION, "items": items, "excluidos": [{"id": k, "motivo": v} for k, v in sorted(excl.items())]}
js = "/* GENERADO por scripts/generar_eventos_eur.py (D7). Adaptación de acontecimientos de expansión EUR: propuesta de simulación, NO el banco original de 44. No editar a mano. */\n(function (global) {\n  \"use strict\";\n  global.EVENTOS_V3_EUR = Object.freeze(" + json.dumps(salida, ensure_ascii=False, separators=(",", ":")) + ");\n})(typeof window !== \"undefined\" ? window : globalThis);\n"
open(os.path.join(raiz, "secciones/juegos/manager-eventos-eur.js"), "w", encoding="utf-8").write(js)
print(len(items), "adaptados;", len(excl), "excluidos:", json.dumps(salida["excluidos"], ensure_ascii=False)[:600])
