#!/usr/bin/env python3
"""D8 (decisión de simulación del 09/12/2026 20:13): adapta los logros compatibles del paquete EUR como «hitos» de la carrera.
NO son los 100 logros originales ACH_001–ACH_100: sin rareza, sin premio y sin XP (no se inventan). Se registran una sola vez por carrera."""
import json, os
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = json.load(open(os.path.join(raiz, "scripts/datos-prueba/eventos-eur/logros.json"), encoding="utf-8"))
ev = json.load(open(os.path.join(raiz, "scripts/datos-prueba/eventos-eur/acontecimientos.json"), encoding="utf-8"))
EXCL_CADENAS = {"x-c03", "x-c09"}   # sus inicios contienen relevos (excluidos en D7)
IND = {"memoria", "coordinacion", "seguridad", "comunicacion", "convivencia"}
out = []
for l in src:
    c = l["condicion"]; h = {"id": l["id"], "nombre": l["nombre"], "adaptado": True, "procedencia": "paquete EUR eur-2026-12-v1 (propuesta, no logro original)", "momento": "cierre_turno"}
    if "cadena" in c:
        if c["cadena"] in EXCL_CADENAS: h.update(evaluable=False, motivo="la cadena contiene relevos y se excluyó en D7")
        else: h.update(evaluable=True, condicion={"bandera": c["cadena"] + "-" + c["final"]})
    elif c["campo"] == "compras": h.update(evaluable=True, condicion={"metrica": "compras", "min": c["valor"]})
    elif c["campo"] == "cash": h.update(evaluable=True, condicion={"metrica": "caja_eur", "min": c["valor"]})   # el origen expresa 100 € por unidad ya convertida: 1000 = 1.000 €
    elif c["campo"] in IND: h.update(evaluable=True, condicion={"metrica": "ind_" + c["campo"], "min": c["valor"]})   # solo cuenta si hay efecto recibido (bonus > 0): el valor base 50 no desbloquea nada
    else: h.update(evaluable=False, motivo="sin modelo de «" + c["campo"] + "» en la simulación")
    out.append(h)
js = "/* GENERADO por scripts/generar_hitos_eur.py (D8). Hitos adaptados del paquete EUR: sin rareza, premio ni XP; NO son los logros originales. No editar a mano. */\n(function (global) {\n  \"use strict\";\n  global.HITOS_V3_EUR = Object.freeze(" + json.dumps({"version": "eur-2026-12-v1", "items": out}, ensure_ascii=False, separators=(",", ":")) + ");\n})(typeof window !== \"undefined\" ? window : globalThis);\n"
open(os.path.join(raiz, "secciones/juegos/manager-hitos-eur.js"), "w", encoding="utf-8").write(js)
print(sum(1 for h in out if h["evaluable"]), "evaluables;", [h["id"] for h in out if not h["evaluable"]])
