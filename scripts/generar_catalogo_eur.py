#!/usr/bin/env python3
"""Convierte las 72 adquisiciones del paquete EUR (revisión EUR-2026-12-v1) al formato de artículo de la tienda V3.
Entrada: scripts/datos-prueba/catalogo-eur/{adquisiciones,precios-eur}.json (copias del paquete de Edgar).
Salida:  secciones/juegos/manager-catalogo-eur.js  (window.CATALOGO_V3_EUR)
NO son las 100 adquisiciones originales: es un banco previo (72) reutilizado por autorización expresa, con su procedencia y ids x-aNNN."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(R, "scripts/datos-prueba/catalogo-eur")
adq = json.load(open(os.path.join(D, "adquisiciones.json"), encoding="utf-8"))
pre = {p["id"]: p for p in json.load(open(os.path.join(D, "precios-eur.json"), encoding="utf-8"))["estimaciones"]}
GRUPOS = {"archivo": ("Archivo", "Arquivo"), "documental": ("Documental", "Documental"), "logistica": ("Logística", "Loxística"), "seguridad": ("Seguridad", "Seguridade"), "textil": ("Textil", "Téxtil"),
          "patrimonio": ("Patrimonio", "Patrimonio"), "formacion": ("Formación", "Formación"), "comunicacion": ("Comunicación", "Comunicación"), "hermandad": ("Hermandad", "Confraría")}
SEMANAS_POR_TURNO = 4   # propuesta técnica: el «turno» del paquete es mensual
arts = []
for a in adq:
    p = pre[a["id"]]
    assert p["precio_eur"] == a["coste"], a["id"]
    assert a["max_unidades"] == 1 and a["reventa"] == 0 and a["efecto"] == "al_entregar"
    price = int(round(a["coste"] * 100)); rec = int(round(a["mantenimiento_anual"] * 100))
    req = {"ninguno": True} if not a["requiere"] else ({"activo": a["requiere"][0]} if len(a["requiere"]) == 1 else {"all": [{"activo": r} for r in a["requiere"]]})
    arts.append({"id": a["id"], "name": a["nombre"], "description": a["desc"], "category": a["categoria"], "price_cents": price, "recurring_cents": rec, "requirements": req,
                 "actions": 1, "weeks": a["plazo_turnos"] * SEMANAS_POR_TURNO, "capacity": 0, "effects": [{"indicador": b["id"], "valor": b["v"]} for b in a["beneficios"]], "unique": True, "resalable": False,
                 "asset_id": "ASSET_" + a["categoria"], "status": "verificada", "espacio": 0, "contrato": {"anticipoBps": 10000, "reembolsoBps": 0},
                 "tipo": a["tipo"], "vidaTurnos": a["vida_turnos"], "procedencia": {"paquete": "cofradia-manager-expansion-euros", "revision": "EUR-2026-12-v1", "id": a["id"], "base": p["fuente"], "clase": p["tipo"], "min_cents": p["min_eur"] * 100, "max_cents": p["max_eur"] * 100}})
cat = {"version": "eur-2026-12-v1", "procedencia": "Paquete EUR de Edgar (72 adquisiciones, no son las 100 originales). Importes de planificación en euros constantes de diciembre de 2026; no son cuentas reales de la Cofradía.", "grupos": {k: {"es": v[0], "gl": v[1]} for k, v in GRUPOS.items()}, "articulos": arts}
out = os.path.join(R, "secciones/juegos/manager-catalogo-eur.js")
open(out, "w", encoding="utf-8").write("/* GENERADO por scripts/generar_catalogo_eur.py — no editar a mano. Catálogo previo de 72 adquisiciones en céntimos enteros (paquete EUR de Edgar, revisión EUR-2026-12-v1).\n * NO es el catálogo original de 100. Propuestas técnicas (no aprobadas): 1 turno = 4 semanas, 1 acción por encargo, pago íntegro al encargar sin reembolso, espacio 0 (sin dato de ocupación). */\n(typeof window !== \"undefined\" ? window : globalThis).CATALOGO_V3_EUR = Object.freeze(" + json.dumps(cat, ensure_ascii=False, separators=(",", ":")) + ");\n")
print(len(arts), "artículos →", out, os.path.getsize(out), "bytes")
