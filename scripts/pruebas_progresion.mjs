#!/usr/bin/env node
// Pruebas CMV3-06 · logros y niveles (T06-01..03 + regresiones). Uso: node scripts/pruebas_progresion.mjs
// Los logros de estas pruebas son FIXTURES inventados: los ACH_001–ACH_100 originales no están recuperados.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-progresion.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, E = ctx0.ManagerEconomia, P = ctx0.ManagerProgresion, GU = ctx0.ManagerGuardado;
const copia = x => JSON.parse(JSON.stringify(x));
const DATOS = join(BASE, "scripts/datos-prueba/progresion");
const niveles = JSON.parse(readFileSync(join(DATOS, "niveles.json"), "utf8")), rarezas = JSON.parse(readFileSync(join(DATOS, "recompensas-rareza.json"), "utf8")), originales = JSON.parse(readFileSync(join(DATOS, "logros-originales.json"), "utf8"));
const ausencias = readFileSync(join(DATOS, "ausencias-logros.csv"), "utf8").trim().split("\n").slice(1).map(l => l.split(","));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-pro-" + String(++n).padStart(6, "0"); })();
const REG = P.REGISTRO, CFG = { fuentesXp: { proyecto: { max: 2000 } } };
const nuevo = (caja, id) => X.estadoNuevo({ careerId: id || "carrera-pro-01", gameDate: "2027-03-01", semilla: 4, catalogoVersion: "prueba-pro", fondos: { caja: caja === undefined ? 100000 : caja } });
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c || { config: CFG });
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
const xp = (e, id, n) => bien(e, "otorgar-xp", { fuenteId: id, tipo: "proyecto", cantidad: n });
const ach = (n, o) => Object.assign({ id: "ACH_" + String(n).padStart(3, "0"), name: { es: "Logro de prueba " + n, gl: "Logro de proba " + n }, description: { es: "Fixture", gl: "Fixture" }, rarity: "comun", reward_cents: 10000, xp: 25,
  condition: { metrica: { clave: "entregas", min: 3 } }, evaluation_moment: "entrega", unlock_scope: "carrera", reward_scope: "carrera", requires: [], icon: "ICON_" + n, test_positive: "T+", test_negative: "T-", test_persistence: "TP", test_duplicate: "TD" }, o || {});
const cat = entries => ({ version: "fixture-v1", entries });
const ev = (e, momento, metricas, entries) => run(e, "evaluar-logros", { momento }, { config: CFG, catalogoLogros: cat(entries), metricas });
const premios = e => e.libro.movimientos.filter(m => m.ambito === "recompensa").reduce((s, m) => s + m.importe, 0);

prueba("PRO-A01", "T06-01 XP justo bajo el umbral + XP para dos niveles: dos niveles en orden, premio una sola vez", () => {
  let e = xp(nuevo(), "proyecto:uno", 429); ok(e.progresion.nivel === 4 && e.progresion.xp === 429 && premios(e) === 0, "429 XP: nivel 4, sin premio");
  const r = run(e, "otorgar-xp", { fuenteId: "proyecto:dos", tipo: "proyecto", cantidad: 121 }); ok(r.ok, r.codigo); const s = r.estado;
  ok(JSON.stringify(r.resultado.subidos) === "[5,6]" && s.progresion.nivel === 6 && s.progresion.xp === 550, JSON.stringify(r.resultado));
  ok(premios(s) === 15000 && s.libro.fondos.caja === 100000 + 15000 && s.libro.movimientos.filter(m => m.categoria === "premio-nivel").length === 1 && s.libro.movimientos.at(-1).proyecto === "nivel:5", "premio del nivel 5 una vez (150 €)");
  mal(s, "otorgar-xp", { fuenteId: "proyecto:dos", tipo: "proyecto", cantidad: 121 }, "fuente_duplicada"); const k = cmd(e, "otorgar-xp", { fuenteId: "proyecto:tres", tipo: "proyecto", cantidad: 5 }), a = X.ejecutar(e, k, REG, { config: CFG }), b = X.ejecutar(a.estado, k, REG, { config: CFG }); ok(b.repetida && b.estado.progresion.xp === 434, "doble clic: XP una vez");
  // varios niveles de golpe, en orden y con todos sus premios (niveles 5 y 10)
  const m = xp(xp(nuevo(), "proyecto:uno", 429), "proyecto:gran", 701); ok(m.progresion.nivel === 10 && m.progresion.xp === 1130 && premios(m) === 15000 + 30000, "niveles 5..10: premios 150 € + 300 €");
  const ord = m.libro.movimientos.filter(x => x.categoria === "premio-nivel").map(x => x.proyecto); ok(JSON.stringify(ord) === JSON.stringify(["nivel:5", "nivel:10"]), "orden " + ord);
  ok(X.validarEstado(m).length === 0 && E.conciliar(m).ok, "estado válido"); ok(m.progresion.xp >= s.progresion.xp, "la XP nunca baja");
  mal(nuevo(), "otorgar-xp", { fuenteId: "proyecto:uno", tipo: "proyecto", cantidad: 2001 }, "xp_invalida"); mal(nuevo(), "otorgar-xp", { fuenteId: "proyecto:uno", tipo: "proyecto", cantidad: 0 }, "xp_invalida"); mal(nuevo(), "otorgar-xp", { fuenteId: "proyecto:uno", tipo: "proyecto", cantidad: 1.5 }, "xp_invalida");
  mal(nuevo(), "otorgar-xp", { fuenteId: "regalo:uno", tipo: "regalo", cantidad: 10 }, "fuente_xp_no_autorizada"); mal(nuevo(), "otorgar-xp", { fuenteId: "proyecto:uno", tipo: "proyecto", cantidad: 10 }, "fuente_xp_no_autorizada", { config: {} });
});

prueba("PRO-A02", "T06-02 Premio aplicado: cargar o importar la misma carrera, reevaluar o repetir no cobra otra vez", () => {
  const L = [ach(1), ach(2, { requires: ["ACH_001"] })]; let e = xp(nuevo(), "proyecto:uno", 429); const r = ev(e, "entrega", { entregas: 5 }, L); ok(r.ok && JSON.stringify(r.resultado.otorgados) === '["ACH_001","ACH_002"]', JSON.stringify(r.resultado)); e = r.estado;
  const caja = e.libro.fondos.caja, xp0 = e.progresion.xp; ok(premios(e) === 20000 + 15000 && xp0 === 429 + 50, "dos logros comunes (200 € y 50 XP) y el premio del nivel 5 (150 €) al cruzarlo");
  const again = ev(e, "entrega", { entregas: 99 }, L); ok(again.ok && again.resultado.otorgados.length === 0 && again.estado.libro.fondos.caja === caja && again.estado.progresion.xp === xp0, "reevaluar no vuelve a pagar");
  const mem = new Map(), alm = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); }, removeItem: k => { mem.delete(k); } }, g = GU.crear({ almacen: alm }); ok(g.guardar(e).ok, "guardar");
  const c1 = g.cargar(), c2 = g.cargar(); ok(c1.ok && c2.ok && c1.estado.libro.fondos.caja === caja && c2.estado.progresion.xp === xp0 && premios(c2.estado) === 35000, "cargar dos veces");
  const texto = JSON.stringify(e), i1 = g.importar(texto, { ranura: "ranura-a" }), i2 = g.importar(texto, { ranura: "ranura-a" }); ok(i1.ok && i2.ok && i2.repetida === true, "importación repetida");
  ok(g.cargar({ ranura: "ranura-a" }).estado.libro.fondos.caja === caja, "la importación no cobró");
  const per = P.exportarPerfil(e); ok(!JSON.stringify(per).match(/caja|libro|importe/) && per.logros.join() === "ACH_001,ACH_002", "perfil sin dinero"); const otra = nuevo(1000, "carrera-pro-02"); const p = run(otra, "importar-perfil", { perfil: per }); ok(p.ok && p.estado.libro.fondos.caja === 1000 && p.estado.progresion.xp === 0 && Object.keys(p.estado.progresion.logros).length === 0 && Object.keys(p.estado.progresion.reconocimientos).length === 2, "el perfil reconoce sin pagar ni heredar");
  const q = run(p.estado, "importar-perfil", { perfil: per }); ok(q.ok && q.resultado.nuevos === 0, "perfil repetido: sin efecto"); mal(otra, "importar-perfil", { perfil: { v: 1, logros: ["ACH_101"] } }, "perfil_invalido"); mal(otra, "importar-perfil", { perfil: { v: 2, logros: [] } }, "perfil_invalido");
  const reinicio = nuevo(5000, "carrera-pro-03"); ok(reinicio.libro.fondos.caja === 5000 && !("v" in reinicio.progresion), "una carrera nueva no hereda caja, XP ni premios");
  ok(premios(ev(p.estado, "entrega", { entregas: 5 }, L).estado) === 20000, "en la carrera nueva el premio se gana de nuevo, una vez, sin dinero heredado");
});

prueba("PRO-A03", "T06-03 Catálogo ausente: un ACH sin condición no se evalúa, no se inventa condición ni se paga", () => {
  ok(ausencias.length === 100 && new Set(ausencias.map(f => f[0])).size === 100 && ausencias.every((f, i) => f[0] === "ACH_" + String(i + 1).padStart(3, "0") && f[1] === "no_recuperado" && f[2] === ""), "registro de ausencias: 100 ids, ninguno con condición");
  ok(originales.status === "no_recuperado" && originales.entries.length === 0, "no hay logros originales");
  const sin = ausencias.map(f => ({ id: f[0], name: null, condition: null, rarity: "comun" })), e = nuevo(); const r = ev(e, "entrega", { entregas: 99 }, sin); ok(r.ok && r.resultado.otorgados.length === 0 && r.resultado.sinCondicion === 100, JSON.stringify(r.resultado));
  ok(r.estado.libro.fondos.caja === e.libro.fondos.caja && r.estado.libro.movimientos.length === 0 && JSON.stringify(r.estado.progresion) === JSON.stringify(e.progresion), "ni dinero ni XP ni marcadores");
  for (const quitar of ["condition", "name", "icon", "evaluation_moment", "test_duplicate"]) { const a = ach(7); a[quitar] = null; ok(P.faltantes(a).includes(quitar), "falta " + quitar); const r2 = ev(e, "entrega", { entregas: 99 }, [a]); ok(r2.ok && r2.resultado.otorgados.length === 0, "incompleto: no se evalúa"); }
  const mal1 = ach(8, { reward_cents: 99999 }); ok(P.faltantes(mal1).includes("reward_cents") && ev(e, "entrega", { entregas: 99 }, [mal1]).resultado.otorgados.length === 0, "una recompensa distinta de la aprobada no se paga");
  mal(e, "evaluar-logros", { momento: "render" }, "momento_invalido"); mal(e, "evaluar-logros", { momento: "entrega" }, "catalogo_logros_ausente", { config: CFG });
  const v = P.validarCatalogoLogros(cat(sin)); ok(v.completo === false && v.completas === 0 && v.total === 100, "catálogo parcial nunca completo");
});

prueba("PRO-A04", "Tablas aprobadas: 100 umbrales por fórmula, nivel 100 = 34.155 XP, premios 46.500 € + 17.950 € = 64.450 € y 9.800 XP; no son ingreso ordinario", () => {
  const t = P.tablaNiveles(); ok(t.length === 100 && niveles.length === 100, "100 niveles");
  for (let i = 0; i < 100; i++) { ok(t[i].nivel === niveles[i].level && t[i].xpTotal === niveles[i].xp_total && t[i].premio === niveles[i].reward_cents, "nivel " + (i + 1)); if (i) ok(t[i].xpTotal > t[i - 1].xpTotal, "creciente"); }
  ok(P.xpNivel(100) === 34155 && P.xpNivel(1) === 0 && P.xpNivel(2) === 100 && P.xpNivel(3) === 205 && P.xpNivel(5) === 430, "puntos conocidos");
  ok(P.sumaPremiosNiveles() === 1795000 && P.sumaPremiosLogros() === 4650000 && P.sumaXpLogros() === 9800 && P.sumaPremiosNiveles() + P.sumaPremiosLogros() === 6445000, "totales aprobados");
  for (const r of rarezas) { const x = P.RAREZAS[r.id]; ok(x.cantidad === r.count && x.premio === r.reward_cents && x.xp === r.xp, "rareza " + r.id); } ok(Object.values(P.RAREZAS).reduce((s, r) => s + r.cantidad, 0) === 100, "40+30+20+10");
  const a = E.auditarRecompensas(P.sumaPremiosLogros(), P.sumaPremiosNiveles()); ok(a.total === 6445000 && a.ambito === "recompensa" && a.cuentaComoIngresoOrdinario === false && a.recortado === false, "auditoría de recompensas");
  const x = P.auditarXp(); ok(x.faltan === 24355 && x.nivel100Alcanzable === false, "faltan 24.355 XP: nivel 100 no se declara alcanzable");
  ok(P.nivelDe(0) === 1 && P.nivelDe(99) === 1 && P.nivelDe(100) === 2 && P.nivelDe(34154) === 99 && P.nivelDe(34155) === 100 && P.nivelDe(10 ** 9) === 100, "nivelDe");
  let e = nuevo(), n = 0; for (const paso of [34154, 1]) e = xp2(e, "proyecto:p" + (n++), paso);
  function xp2(s, id, c) { let r = s; for (let q = c; q > 0; q -= 2000) r = xp(r, id + "-" + q, Math.min(2000, q)); return r; }
  ok(e.progresion.nivel === 100 && premios(e) === 1795000 && E.resumen(e).ingresosOrdinarios === 0 && X.validarEstado(e).length === 0, "al llegar al 100 se cobran los once premios (17.950 €) sin tocar el ingreso ordinario");
  const mas = xp(e, "proyecto:mas", 10); ok(mas.progresion.nivel === 100 && premios(mas) === 1795000, "pasado el 100 no se paga más");
});

prueba("PRO-A05", "Logros con catálogo fixture: positivo, negativo, momento, requisitos, circularidad y datos desconocidos", () => {
  const e = nuevo(); const L = [ach(1), ach(2, { evaluation_moment: "cierre" }), ach(3, { rarity: "legendario", reward_cents: 250000, xp: 400, requires: ["ACH_001"], condition: { all: [{ metrica: { clave: "entregas", min: 3 } }, { metrica: { clave: "actos", min: 2 } }] } })];
  const neg = ev(e, "entrega", { entregas: 2 }, L); ok(neg.resultado.otorgados.length === 0 && premios(neg.estado) === 0, "negativo: no cumple");
  const pos = ev(e, "entrega", { entregas: 3, actos: 2 }, L); ok(JSON.stringify(pos.resultado.otorgados) === '["ACH_001","ACH_003"]' || JSON.stringify(pos.resultado.otorgados) === '["ACH_001"]', "positivo " + JSON.stringify(pos.resultado.otorgados));
  const ord = pos.resultado.otorgados; ok(ord.includes("ACH_001") && !ord.includes("ACH_002"), "ACH_002 es de otro momento");
  const desc = ev(e, "entrega", { entregas: 3 }, L); ok(!desc.resultado.otorgados.includes("ACH_003") && desc.resultado.desconocidos === 1, "dato desconocido no cumple");
  const pre = ev(e, "entrega", { entregas: 3, actos: 2 }, [L[2]]); ok(pre.resultado.otorgados.length === 0, "sin el prerrequisito no se concede");
  ok(P.faltantes(ach(9, { requires: ["ACH_009"] })).includes("requires"), "no depende de sí mismo"); const cir = P.validarCatalogoLogros(cat([ach(1, { requires: ["ACH_002"] }), ach(2, { requires: ["ACH_001"] })])); ok(cir.problemas.some(p => /circulares/.test(p)), "circularidad detectada");
  ok(P.validarCatalogoLogros(cat([ach(1), ach(1)])).problemas.some(p => /duplicado/.test(p)) && P.validarCatalogoLogros(cat([ach(1, { requires: ["ACH_050"] })])).problemas.some(p => /no está en el catálogo/.test(p)), "duplicados y dependencias ausentes");
  const exc = Array.from({ length: 41 }, (_, i) => ach(i + 1)); ok(P.validarCatalogoLogros(cat(exc)).problemas.some(p => /más logros comun/.test(p)), "más de 40 comunes");
  for (const mala of [{ eval: "1" }, { metrica: { clave: "x", min: 0 } }, { all: [] }, { metrica: { clave: "Mal Clave", min: 1 } }, { any: [{ all: [{ any: [{ all: [{ any: [{ all: [{ any: [{ metrica: { clave: "xx", min: 1 } }] }] }] }] }] }] }] }]) ok(!P.condicionValida(mala), "condición no válida");
  const tras = ev(e, "cierre", { entregas: 0 }, L); ok(tras.ok && premios(tras.estado) === 0, "cierre sin datos");
  const cumpl = ev(ev(e, "entrega", { entregas: 3, actos: 2 }, L).estado, "cierre", { entregas: 3 }, L); ok(cumpl.resultado.otorgados.join() === "ACH_002", "ACH_002 en el cierre");
});

prueba("PRO-A06", "Avance parcial sin cobro, objetivos destacados (máx. 3) y tarjeta de resultados sin nombres ni garantía anti trampas", () => {
  const e = xp(nuevo(), "proyecto:uno", 100), L = [ach(1, { condition: { metrica: { clave: "entregas", min: 4 } } }), ach(2, { condition: { all: [{ metrica: { clave: "entregas", min: 4 } }, { metrica: { clave: "actos", min: 10 } }] } }), ach(3), ach(4, { condition: { any: [{ metrica: { clave: "a1", min: 2 } }, { metrica: { clave: "a2", min: 8 } }] } })];
  ok(P.avanceCond(L[0].condition, { entregas: 1 }) === 2500 && P.avanceCond(L[1].condition, { entregas: 4, actos: 5 }) === 5000 && P.avanceCond(L[3].condition, { a1: 1, a2: 6 }) === 7500 && P.avanceCond(L[0].condition, {}) === 0 && P.avanceCond(L[0].condition, { entregas: 99 }) === 10000, "avance en puntos básicos");
  const o = P.objetivosDestacados(e, cat(L), { entregas: 3, a1: 1, actos: 1 }, 3); ok(o.length === 3 && o[0].avanceBps >= o[1].avanceBps && o[1].avanceBps >= o[2].avanceBps, JSON.stringify(o.map(x => [x.id, x.avanceBps])));
  ok(e.libro.movimientos.length === 0, "calcular el avance no cobra"); const t = P.tarjetaResultados(e); ok(/^CMV3\|n2\|x100\|l0\|[0-9a-f]+$/.test(t.codigo) && /trampas/.test(t.aviso) && !/careerId|carrera/.test(JSON.stringify(t)), t.codigo);
  ok(P.tarjetaResultados(e).codigo === t.codigo, "determinista");
});

prueba("PRO-A07", "Invariantes: XP duplicada o alterada, nivel falso, premios que no cuadran con el libro, más logros de los aprobados y reconocimientos corruptos se detectan", () => {
  let e = xp(nuevo(), "proyecto:uno", 431); e = ev(e, "entrega", { entregas: 3 }, [ach(1)]).estado; ok(X.validarEstado(e).length === 0 && e.progresion.nivel === 5, "base válida");
  const t = (f, re) => { const x = copia(e); f(x); const er = X.validarEstado(X.sellar(x)); ok(er.length && re.test(er.join("|")), "no detectado " + re + ": " + er.join("|")); };
  t(x => { x.progresion.xp += 100; }, /suma de sus fuentes/); t(x => { x.progresion.xpFuentes["proyecto:uno"] = 1; }, /suma de sus fuentes/); t(x => { x.progresion.nivel = 9; }, /nivel no corresponde/); t(x => { delete x.progresion.premiosNivel["5"]; }, /premio del nivel 5/);
  t(x => { x.progresion.premiosNivel["5"] = 99; }, /premio del nivel 5|no coincide con el libro/); t(x => { x.libro.movimientos = x.libro.movimientos.filter(m => m.categoria !== "premio-logro"); x.libro.fondos.caja -= 10000; }, /no coincide con el libro/);
  t(x => { x.progresion.logros.ACH_001.premio = 20000; }, /no válido/); t(x => { x.progresion.logros.ACH_002 = { rareza: "comun", premio: 10000, xp: 25, fecha: "2027-03-01" }; }, /no está contabilizada|no coincide/); t(x => { x.progresion.reconocimientos.ACH_500 = true; }, /reconocimiento/);
  t(x => { delete x.progresion.xpFuentes["logro:ach_001"]; x.progresion.xp -= 25; }, /no está contabilizada/); t(x => { x.progresion.premiosNivel["7"] = 5; }, /inexistente|premio del nivel/);
  const sobre = copia(e); for (let i = 1; i <= 41; i++) sobre.progresion.logros["ACH_" + String(i).padStart(3, "0")] = { rareza: "comun", premio: 10000, xp: 25, fecha: "x" }; ok(X.validarEstado(X.sellar(sobre)).some(m => /más logros comun/.test(m)), "más de 40 comunes");
  const viejo = nuevo(); ok(JSON.stringify(viejo.progresion) === "{}" && X.validarEstado(viejo).length === 0, "estados anteriores con progresion vacía siguen siendo válidos");
});

prueba("PRO-A08", "Guardado: el estado completo persiste, el doble clic tras recargar no repite, y una XP manipulada en disco no se acepta", () => {
  const mem = new Map(), alm = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); }, removeItem: k => { mem.delete(k); } }, g = GU.crear({ almacen: alm }), io = { guardar: s => g.guardar(s), notificar: () => {} };
  let e = nuevo(); ok(g.guardar(e).ok, "base"); const k = cmd(e, "otorgar-xp", { fuenteId: "proyecto:uno", tipo: "proyecto", cantidad: 1130 }), a = X.ejecutarYGuardar(e, k, REG, io, { config: CFG }); ok(a.ok && premios(a.estado) === 45000, "XP y premios");
  const L = g.cargar(); ok(L.ok && JSON.stringify(L.estado) === JSON.stringify(a.estado), "estado completo"); const r = X.ejecutarYGuardar(L.estado, k, REG, io, { config: CFG }); ok(r.ok && r.repetida && g.cargar().estado.progresion.xp === 1130 && premios(g.cargar().estado) === 45000, "doble clic tras recargar");
  const malo = copia(a.estado); malo.progresion.xp = 34155; mem.set("misericordia-manager-v3:1:actual", JSON.stringify(X.sellar(malo))); const h = g.cargar(); ok(!h.ok || h.estado.progresion.xp === 1130 || h.recuperada, "XP manipulada: " + JSON.stringify([h.ok, h.recuperada, h.estado && h.estado.progresion.xp]));
});

prueba("PRO-A09", "ES/GL, sin flotantes ni azar y propiedad aleatoria determinista (250 operaciones): invariantes, premios = libro, ninguna operación repite un cobro", () => {
  for (const [k, m] of Object.entries(P.MENSAJES)) ok(m.es && m.gl && m.es !== m.gl, "mensaje " + k);
  const src = readFileSync(join(BASE, "secciones/juegos/manager-progresion.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""); ok(!/parseFloat|toFixed|Math\.random|Date\.now|new Date|Math\.round|Math\.floor|\beval\b/.test(src), "flotante, azar o eval");
  const L = Array.from({ length: 12 }, (_, i) => ach(i + 1, { condition: { metrica: { clave: "m" + (i % 4), min: 1 + (i % 5) } }, evaluation_moment: ["entrega", "cierre", "acto", "hito"][i % 4], requires: i > 7 ? ["ACH_00" + (i - 7)] : [], rarity: i % 3 ? "comun" : "raro", reward_cents: i % 3 ? 10000 : 25000, xp: i % 3 ? 25 : 60 }));
  const correr = () => {
    let e = nuevo(), r = X.rngNuevo(21), ac = 0, re = 0, premiosAntes = 0; const sig = () => { const s = X.rngSiguiente(r); r = s.rng; return s.valor; }, met = { m0: 0, m1: 0, m2: 0, m3: 0 };
    for (let i = 0; i < 250; i++) {
      const u = sig(); let t, c, ctx = { config: CFG, catalogoLogros: cat(L), metricas: copia(met) };
      if (u < 0.45) { t = "otorgar-xp"; c = { fuenteId: "proyecto:f" + Math.floor(sig() * 60), tipo: "proyecto", cantidad: 1 + Math.floor(sig() * 600) }; }
      else if (u < 0.9) { for (const k of Object.keys(met)) if (sig() < 0.3) met[k] += 1; ctx.metricas = copia(met); t = "evaluar-logros"; c = { momento: P.MOMENTOS[Math.floor(sig() * 4)] }; }
      else { t = "importar-perfil"; c = { perfil: { v: 1, logros: ["ACH_0" + String(10 + Math.floor(sig() * 80))] } }; }
      const x = X.ejecutar(e, Object.assign(cmd(e, t, c), { operationId: "op-pro-az-" + String(i).padStart(5, "0") }), REG, ctx);
      if (x.ok) { e = x.estado; ac++; } else { re++; ok(x.estado === e, "rechazo con mutación"); }
      const er = X.validarEstado(e); ok(!er.length, `invariante roto en ${i} (${t}): ${er[0]}`); ok(E.conciliar(e).ok && premios(e) >= premiosAntes, "premios o conciliación");
      ok(premios(e) <= P.sumaPremiosLogros() + P.sumaPremiosNiveles(), "nunca más de lo aprobado"); premiosAntes = premios(e);
    }
    return { e, ac, re };
  };
  const a = correr(), b = correr(); ok(a.ac > 80 && a.re >= 1, `mezcla ${a.ac}/${a.re}`); const nm = s => JSON.stringify([s.progresion, s.libro.fondos, s.rng]); ok(nm(a.e) === nm(b.e), "determinismo");
  ok(Object.keys(a.e.progresion.logros).length > 0 && a.e.progresion.xp > 0, "la simulación llegó a conceder cosas: logros " + Object.keys(a.e.progresion.logros).length + ", XP " + a.e.progresion.xp);
});

console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
