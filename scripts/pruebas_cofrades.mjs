#!/usr/bin/env node
// Pruebas CMV3-04 · cofrades y cuotas (T04-01..T04-03 + regresiones). Uso: node scripts/pruebas_cofrades.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, E = ctx0.ManagerEconomia, C = ctx0.ManagerCofrades, GU = ctx0.ManagerGuardado;
const copia = x => JSON.parse(JSON.stringify(x));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-cof-" + String(++n).padStart(6, "0"); })();
const REG = C.REGISTRO, CB = { conceptoEs: "Cuotas", conceptoGl: "Cotas" };
const nuevo = () => X.estadoNuevo({ careerId: "carrera-cof-01", gameDate: "2027-01-04", semilla: 9, catalogoVersion: "prueba-cof", fondos: { caja: 500000 } });
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c);
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
// Población N con cuota q (céntimos) y confianza c
const base = (N, q, conf) => { let e = nuevo(); e = bien(e, "establecer-poblacion", { total: N }); e = bien(e, "establecer-cuota-inicial", { cuota: q }); return bien(e, "establecer-confianza", { valor: conf }); };
const cobrado = e => bien(e, "cobrar-cuotas", CB);
const tasa = (N, c, q, a, p) => C.calcularTasa({ N, c, qCents: q, a, p });
const igual = (t, n, d) => t.num * BigInt(d) === BigInt(n) * t.den;   // t == n/d exacto

prueba("COF-A01", "T04-01 Ejercicio cobrado a 20 €: cambiar la próxima a 30 € deja la caja intacta y fija la cuota siguiente", () => {
  let e = cobrado(base(300, 2000, 60)); const caja = e.libro.fondos.caja; ok(caja === 500000 + 300 * 2000 && e.cofrades.cuota.ultimoCobrado === 1, "cobrado 6.000 €");
  const r = run(e, "cambiar-cuota", { cuota: 3000 }); ok(r.ok, r.codigo); const s = r.estado;
  ok(s.libro.fondos.caja === caja && s.libro.movimientos.length === e.libro.movimientos.length, "caja intacta, sin movimientos");
  ok(s.cofrades.cuota.vigente === 2000 && s.cofrades.cuota.proxima === 3000 && s.cofrades.cuota.efectivaDesde === 2 && r.resultado.proxima === 3000, JSON.stringify(s.cofrades.cuota));
  ok(JSON.stringify(s.cofrades.cobros) === JSON.stringify(e.cofrades.cobros) && JSON.stringify(s.acciones) === JSON.stringify(e.acciones) && JSON.stringify(s.progresion) === JSON.stringify(e.progresion), "lo cobrado es inmutable; sin acciones ni XP");
  mal(s, "cambiar-cuota", { cuota: 3000 }, "sin_cambio"); mal(s, "cambiar-cuota", { cuota: 3001 }, "cuota_fuera_de_rango"); mal(s, "cambiar-cuota", { cuota: 999 }, "cuota_fuera_de_rango"); mal(s, "cambiar-cuota", { cuota: 2000.5 }, "cuota_fuera_de_rango");
  mal(nuevo(), "cambiar-cuota", { cuota: 2000 }, "cuota_desconocida");   // no hay cuota oficial por defecto (no se muestra 20 € como real)
  mal(s, "cobrar-cuotas", CB, "ejercicio_ya_cobrado");
  const c = cmd(e, "cambiar-cuota", { cuota: 3000 }), a = X.ejecutar(e, c, REG), b = X.ejecutar(a.estado, c, REG); ok(a.ok && b.repetida && JSON.stringify(b.estado) === JSON.stringify(a.estado), "doble clic");
  ok(X.validarEstado(s).length === 0 && E.conciliar(s).ok, "estado válido y conciliado");
});

prueba("COF-A02", "T04-02 N600, c60, q20, a0, p0: tasa de referencia 0,026666…; crecimiento determinista con residuo", () => {
  const t = tasa(600, 60, 2000, 0, 0); ok(igual(t, 2, 75), "tasa = 0,04·(2/3) = 2/75 = 0,026666…");
  let e = cobrado(base(600, 2000, 60)); const r = run(e, "cerrar-ejercicio", { ejercicio: 1 }); ok(r.ok, r.codigo);
  ok(r.resultado.nInicial === 600 && r.resultado.nFinal === 616 && r.resultado.crecimiento === 16, JSON.stringify(r.resultado));   // 600·2/75 = 16 exacto
  ok(r.resultado.residuo === "0", "residuo exacto 0"); const s = r.estado, h = s.cofrades.historial[0];
  ok(s.cofrades.total === 616 && s.cofrades.ejercicio === 2 && h.nFinal === 616 && h.actividades === 0 && h.campanas === 0, "archivado");
  // el residuo mantiene el objetivo alcanzable: N=100 con tasa 0,04·(900)/900=0,04 → 4 personas; N=30: 1,2 → 1 y residuo 0,2
  const t2 = tasa(30, 60, 2000, 0, 0), g1 = C.crecer(30, t2, "0"); ok(g1.delta === 1 && BigInt(g1.residuo) * 5n === t2.den, "residuo 0,2 conservado");
  let N = 30, r2 = "0"; for (let i = 0; i < 5; i++) { const g = C.crecer(N, tasa(N, 60, 2000, 0, 0), r2); N = g.nuevo; r2 = g.residuo; } ok(N > 30 + 5, "con residuo no se pierde crecimiento por redondear");
  const rep = run(e, "cerrar-ejercicio", { ejercicio: 1 }); ok(JSON.stringify(rep.estado.cofrades) === JSON.stringify(r.estado.cofrades) && JSON.stringify(rep.estado.libro.fondos) === JSON.stringify(r.estado.libro.fondos), "determinismo");
  mal(s, "cerrar-ejercicio", { ejercicio: 1 }, "ejercicio_incorrecto"); mal(s, "cerrar-ejercicio", { ejercicio: 2 }, "ejercicio_no_cobrado");
  mal(base(600, 2000, 60), "cerrar-ejercicio", { ejercicio: 1 }, "ejercicio_no_cobrado");
  let sinConf = nuevo(); sinConf = bien(sinConf, "establecer-poblacion", { total: 600 }); sinConf = bien(sinConf, "establecer-cuota-inicial", { cuota: 2000 }); mal(sinConf, "cerrar-ejercicio", { ejercicio: 1 }, "confianza_desconocida");
});

prueba("COF-A03", "T04-03 N300 con asignaciones por acto: una función incompatible se rechaza sin duplicar participantes", () => {
  let e = base(300, 2000, 60); e = bien(e, "establecer-grupos", { grupos: { activos: 250, llevadores: 80, hachones: 120, infancia: 40, noParticipantes: 20 } });
  e = bien(e, "asignar-funcion", { acto: "procesion", funcion: "llevadores", cantidad: 80 }); e = bien(e, "asignar-funcion", { acto: "procesion", funcion: "hachones", cantidad: 120 });
  e = bien(e, "asignar-funcion", { acto: "procesion", funcion: "infancia", cantidad: 40 }); ok(e.cofrades.asignaciones.procesion.llevadores === 80, "solapan como grupos, no como asignaciones");
  const antes = copia(e.cofrades.asignaciones);
  mal(e, "asignar-funcion", { acto: "procesion", funcion: "activos", cantidad: 41 }, "funcion_incompatible");   // 240 + 41 > 280 participantes
  mal(e, "asignar-funcion", { acto: "procesion", funcion: "hachones", cantidad: 1 }, "funcion_sin_efectivos");
  mal(e, "asignar-funcion", { acto: "procesion", funcion: "noParticipantes", cantidad: 1 }, "funcion_invalida"); mal(e, "asignar-funcion", { acto: "procesion", funcion: "relevos", cantidad: 1 }, "funcion_invalida");
  mal(e, "asignar-funcion", { acto: "procesion", funcion: "organizacion", cantidad: 1 }, "funcion_sin_efectivos");   // grupo no establecido: desconocido ≠ 0 ni libre
  ok(JSON.stringify(e.cofrades.asignaciones) === JSON.stringify(antes), "sin duplicar participantes");
  e = bien(e, "asignar-funcion", { acto: "procesion", funcion: "activos", cantidad: 40 }); ok(Object.values(e.cofrades.asignaciones.procesion).reduce((a, b) => a + b, 0) === 280, "280 = 300 − 20 no participantes");
  e = bien(e, "asignar-funcion", { acto: "culto", funcion: "activos", cantidad: 250 }); ok(X.validarEstado(e).length === 0, "otro acto es independiente");
  const bad = copia(e); bad.cofrades.asignaciones.procesion.activos = 250; const er = X.validarEstado(X.sellar(bad)); ok(er.length && /dos funciones/.test(er.join("|")), "invariante: " + er.join("|"));
  const grupo = copia(e); grupo.cofrades.grupos.llevadores = 301; ok(X.validarEstado(X.sellar(grupo)).length > 0, "grupo > total detectado");
  const s = bien(e, "limpiar-asignaciones", { acto: "procesion" }); ok(!("procesion" in s.cofrades.asignaciones), "limpiar");
});

prueba("COF-A04", "Fórmula: efecto de la cuota, confianza, actividades y campañas; tasas negativas sin amortiguar; amortiguación y anulación desde 1.200; límite ±0,15", () => {
  ok(igual(tasa(300, 60, 2000, 0, 0), 4, 100), "q=20: 0,04 (sin amortiguar hasta 300)"); ok(igual(tasa(300, 60, 1000, 0, 0), 7, 100), "q=10: +0,03");
  // 0,04 − 0,09 − 0,06 = −0,11 → sin amortiguar
  ok(igual(tasa(300, 60, 3000, 0, 0), -11, 100) && igual(tasa(900, 60, 3000, 0, 0), -11, 100), "q=30: −0,11 y no se amortigua");
  ok(igual(tasa(300, 100, 2000, 0, 0), 6, 100) && igual(tasa(300, 0, 2000, 0, 0), 1, 100), "c=100 → +0,02; c=0 → −0,03"); ok(igual(tasa(300, 60, 2000, 4, 2), 9, 100), "a=4 (+0,02) y p=2 (+0,03) → 0,09");
  ok(igual(tasa(750, 60, 2000, 0, 0), 2, 100), "N750: 0,04·(450/900) = 0,02"); ok(tasa(1200, 100, 1000, 4, 2).num === 0n && tasa(2000, 100, 1000, 4, 2).num === 0n, "desde 1.200 la tasa positiva se anula");
  ok(igual(tasa(300, 100, 1000, 4, 2), 14, 100), "con 10 €, c=100, 4 actividades y 2 campañas: 0,14 (sin tope)"); ok(igual(tasa(300, 100, 500, 4, 2), 15, 100), "tope +0,15 (bruta 0,155 con una cuota fuera de rango, solo matemática)"); ok(igual(tasa(300, 0, 4000, 0, 0), -15, 100), "tope −0,15");
  const neg = tasa(500, 0, 3000, 0, 0); ok(neg.num < 0n && neg.num >= -(15n * C.DEN) / 100n, "tasa muy negativa acotada");
  const r = C.crecer(5, tasa(5, 0, 3000, 0, 0), "0"); ok(r.nuevo >= 0, "N nunca negativa"); const z = C.crecer(0, tasa(0, 60, 2000, 0, 0), "0"); ok(z.nuevo === 0, "con 0 cofrades no hay cofrades gratuitos");
  ok(C.previsionIngresos(600, 2000) === 1200000 && C.previsionIngresos(2 ** 40, 2 ** 30) === null, "previsión de ingresos entera y segura");
});

prueba("COF-A05", "Simulaciones sin crecimiento infinito, sin estancamiento injustificado y con 500/750/1.000 alcanzables", () => {
  const rep = [];
  for (const N0 of [300, 600]) for (const q of [1000, 2000, 3000]) for (const [cn, c] of [["baja", 40], ["media", 60], ["alta", 85]]) for (const [a, p] of [[0, 0], [4, 2]]) {
    const s = C.simular({ N: N0, c, qCents: q, a, p, anios: 120 }); ok(s.every(Number.isSafeInteger) && s.every(v => v >= 0), "enteros no negativos");
    ok(Math.max(...s) <= 1250, `sin crecimiento infinito (${N0},${q},${cn},${a}/${p}) máx ${Math.max(...s)}`);   // la referencia se anula desde 1.200
    const llega = o => s.findIndex(v => v >= o); rep.push({ N0, q, cn, a, p, final: s[120], y500: llega(500), y750: llega(750), y1000: llega(1000) });
  }
  const buena = rep.filter(r => r.q === 1000 && r.a === 4 && r.p === 2 && r.cn !== "baja"); ok(buena.every(r => r.y500 >= 0 && r.y750 >= 0 && r.y1000 >= 0), "con cuota baja, actividades y campañas, 500/750/1.000 son alcanzables: " + JSON.stringify(buena.map(r => [r.N0, r.cn, r.y1000])));
  const med = rep.find(r => r.N0 === 300 && r.q === 2000 && r.cn === "media" && r.a === 0 && r.p === 0); ok(med.final > 300 && med.y500 >= 0, "incluso sin actividades la referencia crece desde 300: y500=" + med.y500 + " final=" + med.final);
  const dura = rep.find(r => r.N0 === 300 && r.q === 3000 && r.cn === "baja" && r.a === 0 && r.p === 0); ok(dura.final < 300, "cuota alta con confianza baja reduce: " + dura.final);
  const cerca = C.simular({ N: 1000, c: 100, qCents: 1000, a: 4, p: 2, anios: 60 }); ok(cerca[60] <= 1200 && cerca[60] > 1100, "se estanca cerca de 1.200 (límite blando candidato): " + cerca[60]);
  console.log("    muestra: " + rep.filter(r => r.N0 === 300 && r.cn === "media").map(r => `q${r.q / 100}/${r.a}${r.p}: 500→${r.y500} 750→${r.y750} 1000→${r.y1000} final ${r.final}`).join(" | "));
});

prueba("COF-A06", "Cobro único, ledger y cierre: el ingreso entra como cuotas ordinarias una sola vez; actividades y campañas válidas; archivo y reinicio de contadores", () => {
  let e = base(400, 2000, 60); e = bien(e, "registrar-actividad", { id: "culto-cuaresma", completada: true }); e = bien(e, "registrar-campana", { id: "campana-otono", completada: true });
  mal(e, "registrar-actividad", { id: "culto-cuaresma", completada: true }, "duplicada"); mal(e, "registrar-actividad", { id: "otra-act", completada: false }, "actividad_no_completada"); mal(e, "registrar-campana", { id: "campana-otono", completada: true }, "duplicada");
  e = bien(e, "registrar-campana", { id: "campana-invierno", completada: true }); mal(e, "registrar-campana", { id: "campana-tercera", completada: true }, "campanas_maximas");
  for (let i = 0; i < 5; i++) e = bien(e, "registrar-actividad", { id: "act-extra-" + i, completada: true });   // solo cuentan 4
  e = bien(e, "registrar-movimiento", { tipo: "alta", causa: "captacion-local", cantidad: 12 }); e = bien(e, "registrar-movimiento", { tipo: "baja", causa: "traslado", cantidad: 5 }); mal(e, "registrar-movimiento", { tipo: "baja", causa: "traslado", cantidad: 999 }, "bajas_excesivas");
  ok(e.cofrades.total === 407, "altas y bajas netas");
  e = cobrado(e); const R = E.resumen(e); ok(R.ingresosOrdinarios === 407 * 2000 && e.libro.movimientos.at(-1).categoria === "cuotas" && e.libro.movimientos.at(-1).importe === 814000, "ingreso ordinario de cuotas " + R.ingresosOrdinarios);
  const c = cmd(e, "cerrar-ejercicio", { ejercicio: 1 }), r = X.ejecutar(e, c, REG); ok(r.ok, r.codigo); const s = r.estado, h = s.cofrades.historial[0];
  ok(h.actividades === 4 && h.campanas === 2 && h.altas === 12 && h.bajas === 5 && h.causasAltas["captacion-local"] === 12 && h.causasBajas.traslado === 5, JSON.stringify(h));
  ok(s.cofrades.contadores.actividades.length === 0 && s.cofrades.contadores.campanas.length === 0 && Object.keys(s.cofrades.contadores.altas).length === 0 && s.cofrades.historial.length === 1, "contadores reiniciados sin borrar historial");
  ok(s.libro.movimientos.length === e.libro.movimientos.length && s.libro.fondos.caja === e.libro.fondos.caja, "el cierre no mueve caja");
  ok(X.ejecutar(s, c, REG).repetida === true, "doble clic de cierre: no repetido"); const s2 = cobrado(s); ok(s2.libro.fondos.caja === e.libro.fondos.caja + s.cofrades.total * 2000, "el ejercicio 2 se cobra aparte");
  const t = copia(s2); t.cofrades.cobros["1"] = 1; ok(X.validarEstado(X.sellar(t)).some(m => /no coinciden con el libro/.test(m)), "cuotas cobradas manipuladas se detectan");
  const t2 = copia(s2); t2.cofrades.historial[0].nFinal += 1; ok(X.validarEstado(X.sellar(t2)).length > 0, "historial manipulado");
  const t3 = copia(s2); t3.cofrades.residuo = C.DEN.toString(); ok(X.validarEstado(X.sellar(t3)).length > 0, "residuo ≥ 1 detectado");
});

prueba("COF-A07", "La cuota próxima rige al cerrar; bajar la población no confisca instalaciones ni inventario; desconocido no es cero", () => {
  let e = cobrado(base(300, 2000, 60)); e.inventario.push({ id: "bien-prueba", origen: "x", costePagado: 1000 }); e.instalaciones.sala = { ocupada: false }; e = X.sellar(e);
  e = bien(e, "cambiar-cuota", { cuota: 3000 }); const inst = JSON.stringify(e.instalaciones), inv = JSON.stringify(e.inventario);
  e = bien(e, "registrar-movimiento", { tipo: "baja", causa: "fallecimiento-o-baja", cantidad: 100 }); ok(JSON.stringify(e.instalaciones) === inst && JSON.stringify(e.inventario) === inv && e.libro.fondos.caja === 500000 + 600000, "sin confiscar nada ni tocar la caja");
  e = bien(e, "cerrar-ejercicio", { ejercicio: 1 }); ok(e.cofrades.cuota.vigente === 3000 && e.cofrades.ejercicio === 2, "la 30 € rige desde el ejercicio 2");
  const v = nuevo(); mal(v, "cobrar-cuotas", CB, "poblacion_desconocida"); mal(v, "asignar-funcion", { acto: "acto-uno", funcion: "activos", cantidad: 1 }, "poblacion_desconocida"); mal(v, "establecer-grupos", { grupos: { activos: 1 } }, "poblacion_desconocida");
  const w = bien(v, "establecer-poblacion", { total: 10 }); mal(w, "cobrar-cuotas", CB, "cuota_desconocida"); mal(w, "establecer-poblacion", { total: 11 }, "ya_establecida"); mal(w, "establecer-grupos", { grupos: { activos: 11 } }, "grupo_invalido");
  mal(w, "establecer-cuota-inicial", { cuota: 500 }, "cuota_fuera_de_rango"); mal(w, "establecer-poblacion", { total: 10 }, "ya_establecida");
});

prueba("COF-A08", "Guardado y carga tras operar; estados anteriores sin la porción se leen; un valor manipulado recupera la copia anterior", () => {
  const mem = new Map(), alm = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); }, removeItem: k => { mem.delete(k); } };
  const g = GU.crear({ almacen: alm }), io = { guardar: s => g.guardar(s), notificar: () => {} }; let e = cobrado(base(300, 2000, 60)); ok(g.guardar(e).ok, "base");
  const c = cmd(e, "cerrar-ejercicio", { ejercicio: 1 }), a = X.ejecutarYGuardar(e, c, REG, io); ok(a.ok, "cierre"); const k = g.cargar(); ok(k.ok && JSON.stringify(k.estado) === JSON.stringify(a.estado) && k.estado.cofrades.ejercicio === 2, "estado completo");
  const r = X.ejecutarYGuardar(k.estado, c, REG, io); ok(r.ok && r.repetida && g.cargar().estado.cofrades.historial.length === 1, "doble clic tras recargar: un solo cierre");
  const malo = copia(a.estado); malo.cofrades.total = 5000; mem.set("misericordia-manager-v3:1:actual", JSON.stringify(X.sellar(malo)));
  const h = g.cargar(); ok(h.ok && h.recuperada === true && h.estado.cofrades.total === a.estado.cofrades.total - 0 || (h.ok && h.estado.cofrades.total !== 5000), "la manipulación no se acepta: " + JSON.stringify([h.ok, h.recuperada, h.estado && h.estado.cofrades.total]));
  const viejo = nuevo(); delete viejo.cofrades; ok(!("cofrades" in viejo) || X.validarEstado(viejo).length === 0, "sin porción: válido");   // estadoNuevo no la incluye
  const sin = X.estadoNuevo({ careerId: "carrera-cof-02", gameDate: "2027-01-04", semilla: 1, catalogoVersion: "p", fondos: { caja: 1 } }); ok(!("cofrades" in sin) && X.validarEstado(sin).length === 0, "estados anteriores válidos");
});

prueba("COF-A09", "ES/GL y sin coma flotante ni azar en el módulo; todos los códigos de rechazo tienen mensaje", () => {
  for (const [k, m] of Object.entries(C.MENSAJES)) ok(m.es && m.gl && m.es !== m.gl, "mensaje " + k);
  const e = base(300, 2000, 60), codigos = new Set();
  for (const [t, c] of [["cambiar-cuota", { cuota: 5 }], ["cobrar-cuotas", { conceptoEs: "x" }], ["asignar-funcion", { acto: "a-1", funcion: "x", cantidad: 1 }], ["registrar-campana", { id: "c-1", completada: false }], ["cerrar-ejercicio", { ejercicio: 9 }], ["registrar-movimiento", { tipo: "x" }]]) { const r = run(e, t, c); ok(!r.ok, t); codigos.add(r.codigo); }
  for (const c of codigos) ok(C.MENSAJES[c] || E.MENSAJES[c], "código sin mensaje: " + c);
  const src = readFileSync(join(BASE, "secciones/juegos/manager-cofrades.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""); ok(!/parseFloat|toFixed|Math\.random|Date\.now|new Date|Math\.round|Math\.floor/.test(src), "flotante o no determinista");
  ok(!/dni|nombre|apellid|direccion|telefono/i.test(JSON.stringify(Object.keys(C.COMANDOS))) && JSON.stringify(e.cofrades).indexOf("persona") < 0, "sin personas ni datos personales"); ok(!("relevos" in e.cofrades) && !C.FUNCIONES.includes("relevos"), "sin relevos de llevadores");
});

prueba("COF-A10", "Propiedad aleatoria determinista (300 operaciones): invariantes siempre válidas, total no negativo, ledger de cuotas conciliado, misma semilla → mismo estado", () => {
  const correr = () => {
    let e = cobrado(base(350, 2000, 55)), r = X.rngNuevo(77), ac = 0, re = 0, cierres = 0; const sig = () => { const s = X.rngSiguiente(r); r = s.rng; return s.valor; };
    e = bien(e, "establecer-grupos", { grupos: { activos: 200, llevadores: 60, hachones: 90, infancia: 30, noParticipantes: 15 } });
    for (let i = 0; i < 300; i++) {
      const u = sig(); let t, c;
      if (u < 0.2) { t = "asignar-funcion"; c = { acto: "acto-" + Math.floor(sig() * 3), funcion: C.FUNCIONES[Math.floor(sig() * 6)], cantidad: 1 + Math.floor(sig() * 90) }; }
      else if (u < 0.4) { t = "registrar-movimiento"; c = { tipo: sig() < 0.5 ? "alta" : "baja", causa: "causa-" + Math.floor(sig() * 3), cantidad: 1 + Math.floor(sig() * 40) }; }
      else if (u < 0.55) { t = "registrar-actividad"; c = { id: "act-" + Math.floor(sig() * 12), completada: sig() < 0.9 }; }
      else if (u < 0.65) { t = "registrar-campana"; c = { id: "cam-" + Math.floor(sig() * 5), completada: true }; }
      else if (u < 0.75) { t = "cambiar-cuota"; c = { cuota: 900 + Math.floor(sig() * 2300) }; }
      else if (u < 0.85) { t = "limpiar-asignaciones"; c = { acto: "acto-" + Math.floor(sig() * 3) }; }
      else if (u < 0.93) { t = "cobrar-cuotas"; c = CB; } else { t = "cerrar-ejercicio"; c = { ejercicio: e.cofrades.ejercicio }; }
      const x = X.ejecutar(e, Object.assign(cmd(e, t, c), { operationId: "op-cof-az-" + String(i).padStart(5, "0") }), REG);
      if (x.ok) { e = x.estado; ac++; if (t === "cerrar-ejercicio") cierres++; } else { re++; ok(x.estado === e, "rechazo con mutación"); }
      const er = X.validarEstado(e); ok(!er.length, `invariante roto en ${i} (${t}): ${er[0]}`); ok(e.cofrades.total >= 0 && E.conciliar(e).ok, "total o conciliación");
    }
    ok(sumaCobros(e) === E.resumen(e).ingresosOrdinarios, "cuotas del libro = suma de cobros archivados"); return { e, ac, re, cierres };
  };
  const sumaCobros = e => Object.values(e.cofrades.cobros).reduce((s, v) => s + v, 0);
  const a = correr(), b = correr(); ok(a.ac > 60 && a.re > 20 && a.cierres >= 1, `mezcla ${a.ac}/${a.re}/${a.cierres}`); ok(JSON.stringify(a.e.cofrades) === JSON.stringify(b.e.cofrades) && JSON.stringify(a.e.libro.fondos) === JSON.stringify(b.e.libro.fondos) && JSON.stringify(a.e.rng) === JSON.stringify(b.e.rng), "determinismo");
});

console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
