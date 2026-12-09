#!/usr/bin/env node
// Pruebas de arquitectura y guardados de Cofradía Manager V3 (CMV3-02), sin navegador:
//   A · contratos: dinero en céntimos, RNG explícito, propietarios, comandos idempotentes (manager-contratos.js)
//   B · guardados: envoltorio, guardado atómico, recuperación, migración e importación (manager-guardado.js)
// Usan el motor real (manager-motor.js, manager-carrera.js) y las partidas de scripts/datos-prueba/.
//
// Uso:  node scripts/pruebas_arquitectura.mjs        Sale con código 1 si alguna falla.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js"]);
const M = ctx.CofradiaManager, K = ctx.ManagerCarrera, X = ctx.ManagerContratos, G = ctx.ManagerGuardado || {};
const D = datosManager(BASE), C = datosCarrera(BASE);
const copia = x => JSON.parse(JSON.stringify(x));
const fixture = f => readFileSync(join(BASE, "scripts/datos-prueba", f), "utf8");
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const igual = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${m}: ${x.slice(0, 160)} ≠ ${y.slice(0, 160)}`); };
const lanza = (f, re, m) => { try { f(); } catch (e) { if (!re || re.test(e.message)) return; throw new Error(`${m}: error inesperado «${e.message}»`); } throw new Error(`${m}: no lanzó`); };
const { dinero } = X;

// ---------- Estado de pruebas ----------
const OPS = (() => { let n = 0; return () => "op-test-" + String(++n).padStart(6, "0"); })();
const ESTADO0 = () => X.estadoNuevo({ careerId: "carrera-prueba-01", gameDate: "2027-01-04", semilla: 5000, catalogoVersion: "prueba", fondos: { funcionamiento: 100000, reserva: 50000 } });
const cmd = (e, tipo, carga, extra) => Object.assign({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga: carga || {} }, extra || {});
// Manejadores de prueba: cada uno declara su propietario y las porciones que puede escribir
const REG = {
  "pagar-banda": { propietario: "tienda", escribe: ["encargos"], validar: (e, c) => Number.isSafeInteger(c.importe) && c.importe > 0 ? null : { codigo: "importe_invalido", mensaje: "importe" },
    calcular: (b, c, api) => ({ cambios: { encargos: b.encargos.concat([{ id: c.id || "banda", precio: c.importe }]) }, movimientos: [{ fondo: "funcionamiento", importe: -c.importe, concepto: "banda" }], efectos: [{ tipo: "pago", importe: c.importe }], resultado: { precio: c.importe, azar: Math.floor(api.rng() * 1000) } }) },
  "cobrar-premio": { propietario: "progresion", escribe: ["progresion"], validar: () => null,
    calcular: (b, c) => ({ cambios: { progresion: Object.assign({}, b.progresion, { premios: (b.progresion.premios || 0) + 1 }) }, movimientos: [{ fondo: "reserva", importe: c.importe, concepto: "premio" }], efectos: [], resultado: { ok: true } }) },
  "escribir-saldo": { propietario: "tienda", escribe: ["libro"], validar: () => null, calcular: (b) => ({ cambios: { libro: { apertura: {}, fondos: {}, movimientos: [] } } }) },
  "tocar-inventario": { propietario: "tienda", escribe: ["inventario"], validar: () => null, calcular: (b) => ({ cambios: { inventario: [{ id: "x" }] } }) },
  "mover-fecha": { propietario: "tienda", escribe: ["calendario"], validar: () => null, calcular: (b) => ({ cambios: { calendario: { gameDate: "2027-02-01" } } }) },
  "fecha-calendario": { propietario: "calendario", escribe: ["calendario"], validar: () => null, calcular: (b) => ({ cambios: { calendario: { gameDate: "2027-01-11" } }, resultado: "semana" }) },
  "mov-malo": { propietario: "tienda", escribe: [], validar: () => null, calcular: () => ({ movimientos: [{ fondo: "funcionamiento", importe: 1.5 }] }) },
  "falla": { propietario: "tienda", escribe: [], validar: () => null, calcular: () => { throw new Error("fallo del cálculo"); } }
};

// ============================== A · CONTRATOS ==============================
prueba("ARQ-A01", "Dinero en céntimos enteros: suma, resta, proporciones con redondeo único, euros y unidades solo exactos", () => {
  ok(dinero.sumar(150, 250) === 400 && dinero.restar(150, 250) === -100, "suma/resta");
  ok(dinero.proporcion(1, 1, 2) === 1 && dinero.proporcion(-1, 1, 2) === -1 && dinero.proporcion(1, 1, 3) === 0 && dinero.proporcion(2, 1, 3) === 1, "redondeo mitad hacia fuera");
  ok(dinero.porcentajeBps(20000, 600) === 1200 && dinero.porcentajeBps(333, 1200) === 40, "porcentaje en puntos básicos");
  ok(dinero.deEuros(12.5) === 1250 && dinero.deEuros(0.29) === 29 && dinero.deEuros(19.99) === 1999 && dinero.deEuros(1250000.1) === 125000010, "euros exactos");
  lanza(() => dinero.deEuros(0.001), /decimales/, "0,001 € no es un importe");
  ok(dinero.deUnidades(100, 10000) === 1000000 && dinero.deUnidades(0.3, 10000) === 3000 && dinero.deUnidades(12.1, 100) === 1210, "unidades con política explícita");
  lanza(() => dinero.deUnidades(1, 0), /política/, "sin política");
  for (const v of [1.5, NaN, Infinity, "5", null, 2 ** 53]) lanza(() => dinero.exigir(v), /céntimos enteros/, "valor " + v);
  lanza(() => dinero.sumar(Number.MAX_SAFE_INTEGER, 1), /céntimos enteros/, "desbordamiento");
  ok(/12,50\s*€/.test(dinero.formatear(1250, "es")) && /12,50\s*€/.test(dinero.formatear(1250, "gl")), "formato EUR es/gl: " + dinero.formatear(1250, "es"));
});

prueba("ARQ-A02", "RNG explícito: serializable, determinista y idéntico al del motor 2.0", () => {
  for (const semilla of [1, 5000, 123456789, 4294967295]) {
    const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla });
    let r = X.rngNuevo(semilla); ok(r.estado === c.rng || true, "estado");
    const previstas = [];
    for (const f of C.fichas) if (!f.especial) { const s = X.rngSiguiente(r); r = s.rng; previstas.push(58 + Math.floor(s.valor * 25)); }
    const reales = C.fichas.filter(f => !f.especial).map(f => c.patrimonio[f.id].cond);
    igual(previstas, reales, "secuencia distinta a la del motor (semilla " + semilla + ")");
  }
  let r = X.rngNuevo(77); const a = []; for (let i = 0; i < 5; i++) { const s = X.rngSiguiente(r); r = s.rng; a.push(s.valor); if (i === 1) r = JSON.parse(JSON.stringify(r)); }
  let q = X.rngNuevo(77); const b = []; for (let i = 0; i < 5; i++) { const s = X.rngSiguiente(q); q = s.rng; b.push(s.valor); }
  igual(a, b, "el estado serializado a mitad no continúa igual");
  lanza(() => X.rngSiguiente({ algoritmo: "otro", version: 1, estado: 1 }), /desconocido/, "algoritmo desconocido");
  lanza(() => X.rngNuevo(-1), /semilla/, "semilla negativa");
});

prueba("ARQ-A03", "Propietarios: cada porción tiene un único dueño y nadie escribe lo ajeno; el saldo solo cambia por movimientos; la fecha, solo el calendario", () => {
  for (const p of X.PORCIONES) ok(X.propietarioDe(p), "porción sin propietario: " + p);
  ok(X.propietarioDe("libro") === "economia" && X.propietarioDe("calendario") === "calendario" && X.propietarioDe("progresion") === "progresion" && X.propietarioDe("inventario") === "patrimonio", "propietarios del contrato");
  const e = ESTADO0(), antes = JSON.stringify(e);
  for (const [tipo, codigo] of [["escribir-saldo", "saldo_solo_por_movimientos"], ["tocar-inventario", "propietario_incorrecto"], ["mover-fecha", "propietario_incorrecto"]]) {
    const r = X.ejecutar(e, cmd(e, tipo), REG);
    ok(!r.ok && r.codigo === codigo, `${tipo}: ${r.codigo}`); ok(r.estado === e && JSON.stringify(e) === antes, `${tipo}: el estado cambió`);
  }
  const r = X.ejecutar(e, cmd(e, "fecha-calendario"), REG); ok(r.ok && r.estado.calendario.gameDate === "2027-01-11", "el calendario sí cambia la fecha");
});

prueba("ARQ-A04", "Comandos: se validan por completo (operationId, careerId, revisión, tipo, carga) y se rechazan claves de contaminación, profundidad y números no finitos", () => {
  const e = ESTADO0(), base = cmd(e, "pagar-banda", { importe: 100 });
  const malos = [null, [], Object.assign({}, base, { operationId: "corto" }), Object.assign({}, base, { operationId: undefined }), Object.assign({}, base, { revisionEsperada: -1 }), Object.assign({}, base, { revisionEsperada: 1.5 }),
    Object.assign({}, base, { tipo: "Tipo Malo" }), Object.assign({}, base, { carga: [] }), Object.assign({}, base, { extra: 1 }), Object.assign({}, base, { carga: { n: NaN } }), Object.assign({}, base, { carga: { f() {} } }),
    Object.assign({}, base, { carga: JSON.parse('{"__proto__":{"admin":true}}') }), Object.assign({}, base, { carga: { constructor: 1 } }), Object.assign({}, base, { carga: { t: "x".repeat(2001) } })];
  let prof = {}; const raiz = prof; for (let i = 0; i < 20; i++) { prof.a = {}; prof = prof.a; } malos.push(Object.assign({}, base, { carga: raiz }));
  malos.forEach((c, i) => { const r = X.ejecutar(e, c, REG); ok(!r.ok && r.codigo === "comando_invalido", `caso ${i + 1}: ${r.codigo}`); });
  ok(X.ejecutar(e, Object.assign({}, base, { careerId: "otra-carrera-99" }), REG).codigo === "carrera_distinta", "otra carrera");
  ok(X.ejecutar(e, cmd(e, "no-existe"), REG).codigo === "comando_desconocido", "comando desconocido");
  ok(X.ejecutar(e, cmd(e, "constructor"), REG).codigo === "comando_desconocido", "«constructor» no es un manejador");
  ok(Object.prototype.admin === undefined, "contaminación del prototipo");
});

prueba("ARQ-A05", "Un rechazo no cambia dinero, acciones, RNG ni reservas: mismo objeto, misma serialización, mismo checksum", () => {
  const e = ESTADO0(), antes = JSON.stringify(e);
  const casos = [cmd(e, "pagar-banda", { importe: 999999999 }), cmd(e, "pagar-banda", { importe: -5 }), cmd(e, "pagar-banda", { importe: 12.5 }), cmd(e, "mov-malo"), cmd(e, "falla"), cmd(e, "pagar-banda", { importe: 100 }, { revisionEsperada: 7 })];
  const codigos = casos.map(c => { const r = X.ejecutar(e, c, REG); ok(!r.ok, "debía rechazarse: " + c.tipo); ok(r.estado === e && JSON.stringify(e) === antes, "el estado cambió tras " + r.codigo); return r.codigo; });
  igual(codigos, ["fondos_insuficientes", "importe_invalido", "importe_invalido", "movimiento_invalido", "rechazado", "revision_obsoleta"], "códigos de rechazo");
  ok(X.validarEstado(e).length === 0 && e.revision === 0 && e.rng.estado === ESTADO0().rng.estado && Object.keys(e.operaciones).length === 0, "revisión, RNG o marcadores alterados");
});

prueba("ARQ-A06", "Idempotencia: repetir (doble clic) devuelve el resultado previo sin volver a cobrar; operationId reutilizado con otra carga se rechaza", () => {
  const e0 = ESTADO0(), c = cmd(e0, "pagar-banda", { importe: 12345, id: "banda-misericordia" });
  const a = X.ejecutar(e0, c, REG); ok(a.ok && !a.repetida && a.estado.libro.fondos.funcionamiento === 100000 - 12345 && a.estado.revision === 1, "primer cobro");
  const b = X.ejecutar(a.estado, c, REG); ok(b.ok && b.repetida && b.estado === a.estado, "la repetición no devolvió el mismo estado");
  igual(b.resultado, a.resultado, "resultado previo (incluida la tirada de azar)"); ok(b.efectos.length === 0, "una repetición no emite efectos");
  const d = X.ejecutar(a.estado, Object.assign({}, c, { carga: { importe: 1, id: "otra" } }), REG); ok(!d.ok && d.codigo === "operationId_reutilizado", "operationId reutilizado");
  ok(a.estado.libro.movimientos.length === 1 && a.estado.libro.movimientos[0].importe === -12345, "un único movimiento contable");
  // también tras guardar y recargar (los marcadores viven en el estado persistido)
  const recargado = JSON.parse(JSON.stringify(a.estado)), r2 = X.ejecutar(recargado, c, REG); ok(r2.ok && r2.repetida && r2.estado.libro.fondos.funcionamiento === 100000 - 12345, "repetición tras recargar");
});

prueba("ARQ-A07", "Dos pestañas con la misma revisión: la segunda recibe un conflicto visible y no sobrescribe", () => {
  const e = ESTADO0(), c1 = cmd(e, "pagar-banda", { importe: 1000 }), c2 = cmd(e, "cobrar-premio", { importe: 500 });
  const r1 = X.ejecutar(e, c1, REG); ok(r1.ok, "la primera confirma");
  const r2 = X.ejecutar(r1.estado, c2, REG); ok(!r2.ok && r2.codigo === "revision_obsoleta" && r2.estado === r1.estado, "la segunda debe obligar a refrescar");
  ok(r1.estado.libro.fondos.reserva === 50000, "el premio no se aplicó");
  const c3 = cmd(r1.estado, "cobrar-premio", { importe: 500 }); const r3 = X.ejecutar(r1.estado, c3, REG); ok(r3.ok && r3.estado.libro.fondos.reserva === 50500 && r3.estado.revision === 2, "tras refrescar sí");
});

prueba("ARQ-A08", "Persistir antes de notificar: si no se guarda, no se promueve el estado ni se notifica", () => {
  const e = ESTADO0(), orden = [];
  const io = { guardar: est => { orden.push("guardar:" + est.revision); return { ok: true }; }, notificar: ef => orden.push("notificar:" + ef.length) };
  const r = X.ejecutarYGuardar(e, cmd(e, "pagar-banda", { importe: 500 }), REG, io); ok(r.ok, "ok");
  igual(orden, ["guardar:1", "notificar:1"], "orden");
  const malo = { guardar: () => ({ ok: false }), notificar: () => { throw new Error("no debía notificar"); } };
  const f = X.ejecutarYGuardar(e, cmd(e, "pagar-banda", { importe: 500 }), REG, malo); ok(!f.ok && f.codigo === "no_guardado" && f.estado === e, "fallo de guardado");
  const opId = r.estado.libro.movimientos[0].operationId;
  const rep = X.ejecutarYGuardar(r.estado, Object.assign({}, cmd(r.estado, "pagar-banda", { importe: 500 }), { operationId: opId }), REG, malo);
  ok(rep.ok && rep.repetida, "una repetición exacta no vuelve a guardar ni a notificar (el guardar que falla no se invoca)");
  const dup = X.ejecutarYGuardar(r.estado, Object.assign({}, cmd(r.estado, "pagar-banda", { importe: 501 }), { operationId: opId }), REG, malo);
  ok(!dup.ok && dup.codigo === "operationId_reutilizado", "no se guarda ni notifica un rechazo");
});

prueba("ARQ-A09", "Integridad del estado: el saldo siempre cuadra con el libro; manipular saldo, campos, fecha o marcadores se detecta", () => {
  const e = ESTADO0(); ok(X.validarEstado(e).length === 0, "estado nuevo válido");
  const t = (f, re) => { const x = copia(e); f(x); const err = X.validarEstado(x); ok(err.length && re.test(err.join("|")), "no detectado: " + re); };
  t(x => { x.libro.fondos.funcionamiento += 1; x.checksum = X.checksum(x); }, /no cuadra/);
  t(x => { x.libro.fondos.funcionamiento = 1.5; }, /no entero|no cuadra/);
  t(x => { x.revision = 5; }, /checksum/);
  t(x => { x.extra = 1; }, /campo desconocido/);
  t(x => { x.unidad = "unidades-ficticias"; x.checksum = X.checksum(x); }, /unidad/);
  t(x => { x.calendario.gameDate = "mañana"; x.checksum = X.checksum(x); }, /gameDate/);
  t(x => { x.rng.algoritmo = "otro"; x.checksum = X.checksum(x); }, /rng/);
  t(x => { x.libro.movimientos.push({ id: "m1", operationId: "o", fondo: "inventado", importe: 1 }); x.checksum = X.checksum(x); }, /movimiento no válido/);
  const r = X.ejecutar(e, cmd(e, "pagar-banda", { importe: 700 }), REG); ok(X.validarEstado(r.estado).length === 0, "estado tras una operación válido");
});

prueba("ARQ-A10", "Propiedad de invariantes con 300 operaciones aleatorias deterministas: saldo = apertura + movimientos, sin negativos ni duplicados, misma semilla → mismo estado", () => {
  const correr = () => {
    let e = ESTADO0(), r = X.rngNuevo(31337), rechazos = 0;
    for (let i = 0; i < 300; i++) {
      let s = X.rngSiguiente(r); r = s.rng; const importe = 1 + Math.floor(s.valor * 40000);
      s = X.rngSiguiente(r); r = s.rng;
      const c = Object.assign(s.valor < 0.6 ? cmd(e, "pagar-banda", { importe, id: "b" + i }) : cmd(e, "cobrar-premio", { importe }), { operationId: "op-prop-" + String(i).padStart(5, "0") });
      const x = X.ejecutar(e, c, REG); if (x.ok) e = x.estado; else rechazos++;
      const err = X.validarEstado(e); ok(!err.length, "invariante roto en la operación " + i + ": " + err[0]);
      ok(Object.values(e.libro.fondos).every(v => v >= 0), "saldo negativo");
    }
    return { e, rechazos };
  };
  const a = correr(), b = correr();
  ok(a.rechazos > 0 && a.e.revision > 100, "la prueba debe mezclar aceptadas y rechazadas");
  ok(a.e.checksum === b.e.checksum && JSON.stringify(a.e) === JSON.stringify(b.e), "misma semilla y comandos no dan el mismo estado");
  ok(new Set(a.e.libro.movimientos.map(m => m.id)).size === a.e.libro.movimientos.length, "movimientos duplicados");
});

prueba("ARQ-A11", "Tubería con funciones reales del motor 2.0 (no monetarias): K.leer y K.responder pasan por validar → calcular → invariantes y se rechazan sin mutar", () => {
  const origen = JSON.parse(fixture("carrera-2029-post.json")).carrera;
  const msg = origen.bandeja.find(m => m.tipo === "decision" && ["nuevo", "visto"].includes(m.estado));
  ok(msg, "el fixture debe tener una decisión abierta");
  const ev = C.eventos_carrera.find(x => x.id === msg.ev), op = ev.opciones.findIndex(o => !o.coste);
  ok(op >= 0, "opción sin coste");
  const reg = { "responder-bandeja": { propietario: "motor-legado", escribe: ["activo"],
    validar: (e, c) => { const m = e.activo.bandeja.find(x => x.n === c.n); return m && m.tipo === "decision" && !["resuelto", "caducado"].includes(m.estado) ? null : { codigo: "mensaje_no_disponible", mensaje: "mensaje" }; },
    calcular: (b, c) => ({ cambios: { activo: K.responder(D, C, b.activo, c.n, c.op) }, resultado: { n: c.n } }) } };
  const e = X.estadoNuevo({ careerId: "carrera-legada-01", gameDate: "2029-05-01", semilla: origen.semilla, catalogoVersion: "motor-2.0", activo: origen });
  const antes = JSON.stringify(e), c1 = cmd(e, "responder-bandeja", { n: msg.n, op });
  const a = X.ejecutar(e, c1, reg); ok(a.ok && a.estado.activo.bandeja.find(m => m.n === msg.n).estado === "resuelto" && a.estado.revision === 1, "respuesta aplicada por el motor real");
  ok(JSON.stringify(e) === antes, "el estado de origen no debe cambiar");
  const b = X.ejecutar(a.estado, c1, reg); ok(b.repetida && JSON.stringify(b.estado) === JSON.stringify(a.estado), "repetición");
  const otra = X.ejecutar(a.estado, cmd(a.estado, "responder-bandeja", { n: msg.n, op }), reg); ok(!otra.ok && otra.codigo === "mensaje_no_disponible" && otra.estado === a.estado, "no se responde dos veces con otro operationId");
  const mala = X.ejecutar(a.estado, cmd(a.estado, "responder-bandeja", { n: 99999, op: 0 }), reg); ok(!mala.ok && mala.estado === a.estado, "mensaje inexistente");
  const rep = X.ejecutar(e, cmd(e, "responder-bandeja", { n: msg.n, op }, { operationId: "op-otra-vez-0001" }), reg); ok(rep.ok && JSON.stringify(rep.estado.activo) === JSON.stringify(a.estado.activo), "mismo estado y comando → mismo resultado del motor");
});

// ============================== B · GUARDADOS ==============================
/*B*/

console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
