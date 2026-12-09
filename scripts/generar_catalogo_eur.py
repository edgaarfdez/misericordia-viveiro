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
# D6 (09/12/2026): el «turno» del esquema de origen es MENSUAL (acciones-carrera.json: «turnos mensuales»); plazo y vida se normalizan explícitamente a MESES DE CALENDARIO, sin multiplicador global a semanas.
# Diferencia documentada: en el origen la Cuaresma no adelantaba pedidos; en V3 el plazo corre por calendario real.
EXCLUIDAS = {"x-a054": "Ensayo de relevos: «cambios de equipo con descansos»; decisión vigente de no incluir relevos de llevadores"}
# D3 (09/12/2026): espacio abstracto por tipo de bien, no por precio. servicio/digital=0, pieza pequeña=1, conjunto=2, voluminoso o mueble=3, lote de consumibles=1 (un lote = una caja; el tamaño del lote se documenta en loteUnidades).
DIGITAL = {"x-a007", "x-a042", "x-a050", "x-a058", "x-a060", "x-a070"}
CONJUNTO = {"x-a003", "x-a021", "x-a022", "x-a025", "x-a026", "x-a027", "x-a028", "x-a029", "x-a033", "x-a036", "x-a039", "x-a040", "x-a043", "x-a046", "x-a047", "x-a020", "x-a057", "x-a013", "x-a014"}
VOLUMINOSO = {"x-a001", "x-a002", "x-a012", "x-a017", "x-a018", "x-a019", "x-a034", "x-a037", "x-a048", "x-a061", "x-a065", "x-a066"}
LOTE = {"x-a004": 100, "x-a005": 200, "x-a035": 50, "x-a067": 20}
def espacio_de(a):
    i = a["id"]
    if a["tipo"] == "servicio" or i in DIGITAL: return 0, "servicio" if a["tipo"] == "servicio" else "digital", None
    if i in LOTE: return 1, "lote", LOTE[i]
    if i in VOLUMINOSO: return 3, "voluminoso", None
    if i in CONJUNTO: return 2, "conjunto", None
    return 1, "pieza", None
PERSISTE = {"formacion", "documental"}   # D6: la formación o documentación adquirida no se pierde al caducar el servicio que la produjo
arts = []
excl = []
for a in adq:
    if a["id"] in EXCLUIDAS: excl.append({"id": a["id"], "nombre": a["nombre"], "motivo": EXCLUIDAS[a["id"]]}); continue
    p = pre[a["id"]]
    assert p["precio_eur"] == a["coste"], a["id"]
    assert a["max_unidades"] == 1 and a["reventa"] == 0 and a["efecto"] == "al_entregar"
    price = int(round(a["coste"] * 100)); rec = int(round(a["mantenimiento_anual"] * 100))
    req = {"ninguno": True} if not a["requiere"] else ({"activo": a["requiere"][0]} if len(a["requiere"]) == 1 else {"all": [{"activo": r} for r in a["requiere"]]})
    esp = espacio_de(a)
    arts.append({"id": a["id"], "name": a["nombre"], "description": a["desc"], "category": a["categoria"], "price_cents": price, "recurring_cents": rec, "requirements": req,
                 "actions": 1, "weeks": a["plazo_turnos"] * 4, "plazoMeses": a["plazo_turnos"], "capacity": 0, "effects": [{"indicador": b["id"], "valor": b["v"]} for b in a["beneficios"]], "unique": True, "resalable": False,
                 "asset_id": "ASSET_" + a["categoria"], "status": "verificada", "espacio": esp[0], "espacioClase": esp[1], "contrato": {"anticipoBps": 3000, "reembolsoBps": 10000, "reembolsoAntesBps": 10000, "reembolsoDespuesBps": 0, "fabricacionDias": 14},
                 "tipo": a["tipo"], "vidaMeses": (a["vida_turnos"] or None), "efectoPersiste": a["tipo"] == "servicio" and a["categoria"] in PERSISTE, **({"loteUnidades": esp[2]} if esp[2] else {}), "procedencia": {"paquete": "cofradia-manager-expansion-euros", "revision": "EUR-2026-12-v1", "id": a["id"], "base": p["fuente"], "clase": p["tipo"], "min_cents": p["min_eur"] * 100, "max_cents": p["max_eur"] * 100}})
cat = {"version": "eur-2026-12-v1", "procedencia": "Paquete EUR de Edgar (72 adquisiciones, 71 ofertadas, no son las 100 originales). Importes de planificación en euros constantes de diciembre de 2026; no son cuentas reales de la Cofradía.", "grupos": {k: {"es": v[0], "gl": v[1]} for k, v in GRUPOS.items()}, "articulos": arts, "excluidas": excl}
out = os.path.join(R, "secciones/juegos/manager-catalogo-eur.js")
open(out, "w", encoding="utf-8").write("/* GENERADO por scripts/generar_catalogo_eur.py — no editar a mano. Catálogo previo de 72 adquisiciones en céntimos enteros (paquete EUR de Edgar, revisión EUR-2026-12-v1).\n * NO es el catálogo original de 100. Decisiones de simulación del 09/12/2026: D3 espacio por tipo, D4 30 % al formalizar y 70 % a la entrega (reembolso íntegro antes de fabricar, nulo después; la fabricación empieza 14 días tras formalizar: parámetro configurable), D6 turnos mensuales = meses de calendario. */\n(typeof window !== \"undefined\" ? window : globalThis).CATALOGO_V3_EUR = Object.freeze(" + json.dumps(cat, ensure_ascii=False, separators=(",", ":")) + ");\n")
print(len(arts), "artículos →", out, os.path.getsize(out), "bytes")
