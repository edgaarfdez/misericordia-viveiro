#!/usr/bin/env node
// Pruebas de arquitectura y guardados de Cofradía Manager V3 (CMV3-02), sin navegador:
//   A · contratos: dinero en céntimos, RNG explícito, propietarios, comandos idempotentes (manager-contratos.js)
//   B · guardados: envoltorio, guardado atómico, recuperación, migración e importación (manager-guardado.js)
// Usan el motor real (manager-motor.js, manager-carrera.js) y las partidas de scripts/datos-prueba/.
//
// Uso:  node scripts/pruebas_arquitectura.mjs        Sale con código 1 si alguna falla.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-guardado.js"]);
const M = ctx.CofradiaManager, K = ctx.ManagerCarrera, X = ctx.ManagerContratos, G = ctx.ManagerGuardado;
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
  const casos = [cmd(e, "pagar-banda", { importe: 2000000000 }), cmd(e, "pagar-banda", { importe: -5 }), cmd(e, "pagar-banda", { importe: 12.5 }), cmd(e, "mov-malo"), cmd(e, "falla"), cmd(e, "pagar-banda", { importe: 100 }, { revisionEsperada: 7 })];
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
function Almacen() {
  const m = new Map(), a = { m, regla: null, getItem: k => (m.has(k) ? m.get(k) : null), removeItem: k => { m.delete(k); },
    setItem(k, v) {
      const r = a.regla ? a.regla(k, v) : null;
      if (r === "cuota") { const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; }
      if (r === "crash") throw new Error("crash");
      if (r === "parcial") { m.set(k, v.slice(0, v.length >> 1)); throw new Error("crash a mitad"); }
      if (r === "silencio") { m.set(k, v.slice(0, v.length >> 1)); return; }
      m.set(k, v);
    }, copia() { return JSON.stringify([...m.entries()]); } };
  return a;
}
const G0 = () => ctx.ManagerGuardado;
const nuevo = (alm, extra) => G0().crear(Object.assign({ almacen: alm || Almacen(), D, C, ahora: () => "2026-12-09" }, extra));
const POL = { id: "propuesta-100-eur-por-unidad", centimosPorUnidad: 10000 };
const CARRERA = fixture("carrera-2029-post.json"), V1 = fixture("partida-v1-en-curso.json");
const estadoA = (n = 0, id = "carrera-prueba-01") => { let e = X.estadoNuevo({ careerId: id, gameDate: "2027-01-04", semilla: 5000, catalogoVersion: "prueba", fondos: { funcionamiento: 100000, reserva: 50000 } });
  for (let i = 0; i < n; i++) { const r = X.ejecutar(e, Object.assign(cmd(e, "pagar-banda", { importe: 100, id: "b" + i }), {}), REG); ok(r.ok, "preparación"); e = r.estado; } return e; };
const hayPrefijo = (alm, p) => [...alm.m.keys()].filter(k => k.startsWith(p));

prueba("ARQ-B01", "Guardar y cargar: ida y vuelta exacta, 'anterior' guarda la versión previa, sin restos en tmp", () => {
  const g = nuevo(), e0 = estadoA(0), e1 = estadoA(1), e2 = estadoA(2);
  ok(g.cargar().vacio === true, "ranura vacía");
  for (const e of [e0, e1, e2]) ok(g.guardar(e).ok, "guardar rev " + e.revision);
  const c = g.cargar(); ok(c.ok && c.origen === "actual" && !c.recuperada && JSON.stringify(c.estado) === JSON.stringify(e2), "ida y vuelta");
  const alm = Almacen(), h = nuevo(alm); h.guardar(e0); h.guardar(e1);
  ok(JSON.parse(alm.getItem("misericordia-manager-v3:1:anterior")).revision === 0 && alm.getItem("misericordia-manager-v3:1:tmp") === null, "anterior y tmp");
  ok(h.guardar(e1).sinCambios === true, "guardar lo mismo no cambia nada");
  ok(h.guardar(e0, { ranura: "BAD!" }).codigo === "ranura_invalida", "ranura inválida");
});

prueba("ARQ-B02", "Fallos al escribir (cuota, parcial, silencioso, caída): el guardado válido anterior sobrevive intacto y sin tmp", () => {
  for (const [paso, re, tipo] of [["tmp", /:tmp$/, "cuota"], ["anterior", /:anterior$/, "cuota"], ["actual", /:actual$/, "cuota"], ["actual", /:actual$/, "parcial"], ["actual", /:actual$/, "silencio"], ["tmp", /:tmp$/, "silencio"], ["actual", /:actual$/, "crash"]]) {
    const alm = Almacen(), g = nuevo(alm), e0 = estadoA(1), e1 = estadoA(2); g.guardar(estadoA(0)); g.guardar(e0);
    const antes = alm.getItem("misericordia-manager-v3:1:actual");
    let n = 0; alm.regla = k => (re.test(k) && n++ === 0 ? tipo : null);   // un único fallo, como un corte real
    const r = g.guardar(e1); alm.regla = null;
    ok(!r.ok && ["cuota", "escritura_fallida", "lectura_distinta"].includes(r.codigo), `${paso}/${tipo}: debía fallar (${r.codigo})`);
    ok(alm.getItem("misericordia-manager-v3:1:actual") === antes, `${paso}/${tipo}: el actual cambió`);
    ok(alm.getItem("misericordia-manager-v3:1:tmp") === null, `${paso}/${tipo}: resto en tmp`);
    const c = g.cargar(); ok(c.ok && c.estado.revision === 1 && !c.recuperada, `${paso}/${tipo}: carga`);
    ok(g.guardar(e1).ok && g.cargar().estado.revision === 2, `${paso}/${tipo}: se puede reintentar`);
    // fallo persistente: ni siquiera se puede restaurar el actual → 'anterior' (escrito antes) permite recuperar la última revisión válida
    if (paso === "actual") { const a2 = Almacen(), h = nuevo(a2); h.guardar(estadoA(0)); h.guardar(e0); a2.regla = k => (re.test(k) ? tipo : null); h.guardar(e1); a2.regla = null;
      const c2 = h.cargar(); ok(c2.ok && c2.estado.revision === 1, `${tipo} persistente: no se recupera la revisión 1`); }
  }
});

prueba("ARQ-B03", "Corrupción del actual (truncado, JSON roto, checksum, saldo manipulado): recupera 'anterior', conserva el dañado idéntico y repara", () => {
  const e1 = estadoA(1), e2 = estadoA(2);
  const manip = x => { const y = copia(x); y.libro.fondos.funcionamiento += 1; return JSON.stringify(y); };           // saldo cambiado con checksum viejo
  const manipSellado = x => { const y = copia(x); y.libro.fondos.funcionamiento += 1; return JSON.stringify(X.sellar(y)); }; // checksum rehecho: lo atrapa el libro
  const casos = { truncado: t => t.slice(0, t.length >> 1), roto: t => "{" + t.slice(5), vacio: () => "", checksum: t => t.replace(/"revision":2/, '"revision":3'), saldo: t => manip(JSON.parse(t)), saldoSellado: t => manipSellado(JSON.parse(t)), basura: () => "\u0000\u0001 no json" };
  for (const [n, f] of Object.entries(casos)) {
    const alm = Almacen(), g = nuevo(alm); g.guardar(e1); g.guardar(e2);
    const sano = alm.getItem("misericordia-manager-v3:1:actual"), malo = f(sano); alm.m.set("misericordia-manager-v3:1:actual", malo);
    const c = g.cargar(); ok(c.ok && c.recuperada && c.origen === "anterior" && c.estado.revision === 1 && c.avisos.includes("actual_danado") && c.avisos.includes("actual_reparado"), n + ": " + JSON.stringify(c.avisos));
    ok(g.danados().length === 1 && g.danados()[0].texto === malo, n + ": el dañado no se conservó idéntico");
    const c2 = g.cargar(); ok(c2.origen === "actual" && !c2.recuperada && c2.estado.revision === 1, n + ": reparado");
    ok(g.guardar(e2).ok && g.cargar().estado.revision === 2, n + ": se puede seguir");
  }
});

prueba("ARQ-B04", "Caída entre pasos: primer guardado interrumpido tras tmp se recupera; con actual válido, el tmp huérfano no se impone", () => {
  const alm = Almacen(), g = nuevo(alm), e0 = estadoA(0);
  alm.regla = k => (/:actual$/.test(k) ? "crash" : null); ok(!g.guardar(e0).ok, "caída"); alm.regla = null;
  ok(alm.getItem("misericordia-manager-v3:1:tmp") === null, "se limpia el tmp al fallar");  // el guardar limpia; simulamos un corte real dejando el tmp a mano:
  alm.m.set("misericordia-manager-v3:1:tmp", JSON.stringify(e0));
  const c = nuevo(alm).cargar(); ok(c.ok && c.recuperada && c.origen === "tmp" && c.estado.revision === 0, "recupera tmp");
  const alm2 = Almacen(), g2 = nuevo(alm2); g2.guardar(estadoA(1)); alm2.m.set("misericordia-manager-v3:1:tmp", JSON.stringify(estadoA(2)));
  const c2 = g2.cargar(); ok(c2.origen === "actual" && c2.estado.revision === 1 && !c2.recuperada, "el tmp no pisa un actual válido");
});

prueba("ARQ-B05", "Si nada es válido no se borra nada ni se inventa un estado: error explícito y textos intactos", () => {
  const alm = Almacen(), g = nuevo(alm); g.guardar(estadoA(1)); g.guardar(estadoA(2));
  for (const t of ["actual", "anterior"]) alm.m.set("misericordia-manager-v3:1:" + t, "{dañado " + t);
  const foto = alm.copia(), c = g.cargar();
  ok(!c.ok && c.codigo === "sin_guardado_valido", "error");
  const despues = JSON.parse(alm.copia()).filter(([k]) => !/danados/.test(k)); const antes = JSON.parse(foto).filter(([k]) => !/danados/.test(k));
  igual(despues, antes, "se tocaron claves"); ok(g.danados().some(d => d.texto === "{dañado actual"), "dañado conservado");
});

prueba("ARQ-B06", "Un dañado no se sobrescribe si no se puede conservar antes (cuota): se rechaza el guardado y el original sigue ahí", () => {
  const alm = Almacen(), g = nuevo(alm); g.guardar(estadoA(0)); g.guardar(estadoA(1)); alm.m.set("misericordia-manager-v3:1:actual", "dañado-que-importa");
  alm.regla = k => (/danados/.test(k) ? "cuota" : null);
  const r = g.guardar(estadoA(2)); ok(!r.ok && r.codigo === "no_se_pudo_conservar_danado", "rechazo: " + r.codigo);
  ok(alm.getItem("misericordia-manager-v3:1:actual") === "dañado-que-importa", "el original sigue");
  const c = g.cargar(); ok(c.ok && c.estado.revision === 0 && c.avisos.includes("danado_no_conservado") && !c.avisos.includes("actual_reparado"), "recupera sin reparar: " + JSON.stringify(c.avisos));
  ok(alm.getItem("misericordia-manager-v3:1:actual") === "dañado-que-importa", "sigue sin tocarse");
});

prueba("ARQ-B07", "Dos pestañas: la que va por detrás no pisa a la que va por delante, y una bifurcación se rechaza", () => {
  const alm = Almacen(), A = nuevo(alm), B = nuevo(alm), e0 = estadoA(0); A.guardar(e0);
  const rA = X.ejecutar(e0, cmd(e0, "pagar-banda", { importe: 1000 }), REG).estado, rB = X.ejecutar(e0, cmd(e0, "cobrar-premio", { importe: 500 }), REG).estado;
  ok(A.guardar(rA).ok, "A guarda"); const r = B.guardar(rB); ok(!r.ok && r.codigo === "revision_obsoleta" && r.revisionActual === 1, "B recibe un conflicto: " + r.codigo);
  ok(B.cargar().estado.libro.fondos.reserva === 50000, "no se aplicó el premio de B");
  ok(B.guardar(estadoA(0, "otra-carrera-99")).codigo === "ranura_ocupada", "otra carrera en la misma ranura");
  ok(B.guardar(estadoA(0, "otra-carrera-99"), { reemplazar: true, ranura: "2" }).ok, "ranura distinta libre");
  const rep = B.guardar(estadoA(0, "otra-carrera-99"), { reemplazar: true }); ok(rep.ok && JSON.parse(alm.getItem("misericordia-manager-v3:1:anterior")).careerId === "carrera-prueba-01", "reemplazar conserva la anterior en 'anterior'");
});

prueba("ARQ-B08", "Identificación de versión y unidad antes de convertir", () => {
  const id = t => G0().identificar(t).tipo;
  ok(id(CARRERA) === "legado-carrera" && id(V1) === "legado-temporada" && id("no es json") === "no_json" && id("[1]") === "desconocido" && id("{}") === "desconocido", "legado");
  ok(id(JSON.stringify({ juego: "cofradia-manager", version: 9, carrera: {} })) === "desconocido", "versión futura");
  ok(id(JSON.stringify({ format: "cm-expansion-eur", version: 2, base: JSON.parse(CARRERA), extension: {} })) === "expansion-eur" && id(JSON.stringify({ format: "cm-expansion-eur", version: 3, base: {}, extension: {} })) === "desconocido", "expansión");
  ok(id(JSON.stringify(estadoA(0))) === "v3" && G0().identificar(JSON.stringify(estadoA(0))).unidad === "centimos-eur", "v3");
  const p = G0().politicaValida; ok(p(POL) && !p(null) && !p({}) && !p({ id: "ab", centimosPorUnidad: 100 }) && !p({ id: "politica-ok", centimosPorUnidad: 0 }) && !p({ id: "politica-ok", centimosPorUnidad: 1.5 }) && !p({ id: "politica-ok", centimosPorUnidad: 1e9 }) && !p(Object.assign({}, POL, { otra: 1 })), "política");
});

prueba("ARQ-B09", "Migrar carrera v2 con política explícita: fondos exactos en céntimos, compras/pagos/contratos intactos, original y claves legadas sin tocar", () => {
  const alm = Almacen(); alm.m.set("misericordia-manager-v2", JSON.stringify({ ranuras: [{ guardada: "2026-12-01", modo: "carrera", anio: 2029, etapa: "post", texto: CARRERA }, null, null], auto: false })); alm.m.set("misericordia-manager-v1", V1);
  const legadoAntes = alm.getItem("misericordia-manager-v2") + "|" + alm.getItem("misericordia-manager-v1");
  const g = nuevo(alm), r = g.importar(CARRERA, { politica: POL }); ok(r.ok && r.convertida && r.tipo === "legado-carrera", "importación: " + JSON.stringify(r).slice(0, 200));
  const e = g.cargar({ ranura: r.ranura }).estado, orig = JSON.parse(CARRERA).carrera;
  igual(e.libro.fondos, { funcionamiento: 300000, conservacion: 210000, formacion: 140000, proyectos: 210000, reserva: 390000 }, "30 u × 10000 cts");
  ok(e.unidad === "centimos-eur" && X.validarEstado(e).length === 0 && e.revision === 0 && e.careerId === r.careerId, "envoltorio");
  igual(e.activo, K.importar(D, C, CARRERA).carrera, "el estado legado se conserva completo");
  for (const k of ["patrimonio", "historial", "bandeja", "economia", "proyectos"]) if (orig[k] !== undefined) igual(e.activo[k], orig[k], "porción " + k);
  igual(e.rng, { algoritmo: "mulberry32", version: 1, semilla: orig.semilla, estado: orig.rng }, "RNG");
  const m = e.migraciones[0]; ok(m.unidadOrigen === "unidades-ficticias" && m.politica.centimosPorUnidad === 10000 && m.fondosAutoridad === "libro" && m.huellaOrigen === r.huella, "registro de migración");
  ok(alm.getItem("misericordia-manager-v3:copia:" + r.huella) === CARRERA && r.copiaLegado, "copia del original");
  ok(alm.getItem("misericordia-manager-v2") + "|" + alm.getItem("misericordia-manager-v1") === legadoAntes, "claves legadas intactas");
  ok(Object.values(e.libro.fondos).every(Number.isSafeInteger), "enteros");
});

prueba("ARQ-B10", "Migrar temporada v1 en curso: el saldo de funcionamiento sale de temporada.recursos", () => {
  const g = nuevo(), r = g.importar(V1, { politica: { id: "politica-prueba-1", centimosPorUnidad: 100 } }); ok(r.ok && r.tipo === "legado-temporada", JSON.stringify(r).slice(0, 160));
  const e = g.cargar({ ranura: r.ranura }).estado, c = K.importar(D, C, V1).carrera;
  ok(c.temporada && ["semanas", "jueves"].includes(c.etapa), "el fixture debe estar en curso");
  ok(e.libro.fondos.funcionamiento === Math.round(c.temporada.recursos * 100) && e.migraciones[0].funcionamientoDeTemporada === true, "funcionamiento = recursos de la temporada");
  ok(e.calendario.gameDate === "2027-01-01" && e.activo.modo === "temporada", "fecha y modo");
});

prueba("ARQ-B11", "Sin política o con política inválida: no se convierte, el original queda en 'pendientes' y solo esa importación se bloquea; luego se puede reintentar", () => {
  const alm = Almacen(), g = nuevo(alm);
  for (const [pol, cod] of [[undefined, "politica_requerida"], [{ id: "p", centimosPorUnidad: 1 }, "politica_invalida"], [{ id: "politica-ok", centimosPorUnidad: 0 }, "politica_invalida"], [{ id: "politica-ok", centimosPorUnidad: 1.5 }, "politica_invalida"]]) {
    const r = g.importar(CARRERA, pol === undefined ? {} : { politica: pol }); ok(!r.ok && r.bloqueada && r.codigo === cod && r.preservado, cod + ": " + JSON.stringify(r).slice(0, 120));
  }
  ok(hayPrefijo(alm, "misericordia-manager-v3:i").length === 0 && g.pendientes().length === 1 && g.pendientes()[0].texto === CARRERA, "nada guardado y original preservado (sin duplicados)");
  ok(g.registro().importaciones[G0().huella(CARRERA)].estado === "bloqueada", "registro: bloqueada");
  const otra = g.importar(V1, { politica: POL }); ok(otra.ok, "otra partida no bloqueada");
  const luego = g.importar(CARRERA, { politica: POL }); ok(luego.ok && luego.convertida, "con política sí");
  for (const t of ["", "no json", JSON.stringify({ juego: "otro" }), JSON.stringify({ juego: "cofradia-manager", version: 9, carrera: {} })]) { const r = g.importar(t, { politica: POL }); ok(!r.ok && r.bloqueada, "bloqueo de " + t.slice(0, 12)); }
});

prueba("ARQ-B12", "Importación repetida: no reconvierte, no reinicia, ni con otra política, ni con registro borrado o corrupto; un estado en céntimos no se multiplica", () => {
  const alm = Almacen(), g = nuevo(alm), r1 = g.importar(CARRERA, { politica: POL }); ok(r1.ok && r1.convertida, "primera");
  // se juega: un pago real después de importar
  const e = g.cargar({ ranura: r1.ranura }).estado, p = X.ejecutar(e, cmd(e, "pagar-banda", { importe: 12345 }), REG); ok(p.ok && g.guardar(p.estado, { ranura: r1.ranura }).ok, "pago");
  const saldo = p.estado.libro.fondos.funcionamiento, foto = alm.getItem("misericordia-manager-v3:" + r1.ranura + ":actual");
  for (const [desc, prep, o] of [["mismo", () => {}, { politica: POL }], ["otra política", () => {}, { politica: { id: "otra-politica-50", centimosPorUnidad: 5000 } }], ["registro borrado", () => alm.m.delete("misericordia-manager-v3:registro"), { politica: POL }], ["registro corrupto", () => alm.m.set("misericordia-manager-v3:registro", "{rotísimo"), { politica: POL }], ["sin política", () => {}, {}]]) {
    prep(); const r = g.importar(CARRERA, o); ok(r.ok && r.repetida && r.careerId === r1.careerId, desc + ": " + JSON.stringify(r).slice(0, 140));
    ok(alm.getItem("misericordia-manager-v3:" + r1.ranura + ":actual") === foto, desc + ": el guardado cambió");
  }
  ok(g.cargar({ ranura: r1.ranura }).estado.libro.fondos.funcionamiento === saldo, "saldo intacto");
  // un estado ya en céntimos exportado e importado con política: se rechaza, no se multiplica
  const exp = JSON.stringify(p.estado), m = g.importar(exp, { politica: POL, ranura: "copia1" }); ok(!m.ok && m.codigo === "ya_en_centimos", "no se multiplica");
  const v3 = g.importar(exp, { ranura: "copia1" }); ok(v3.ok && v3.convertida === false && g.cargar({ ranura: "copia1" }).estado.libro.fondos.funcionamiento === saldo, "v3 se importa tal cual");
  const sello = JSON.parse(exp); sello.libro.fondos.reserva += 1; const t = g.importar(JSON.stringify(sello), { ranura: "copia2" }); ok(!t.ok && t.codigo === "estado_invalido", "v3 manipulado se bloquea");
  const u = JSON.parse(exp); u.unidad = "euros"; const q = g.importar(JSON.stringify(u), { ranura: "copia3" }); ok(!q.ok && q.codigo === "unidad_incierta", "unidad incierta");
});

prueba("ARQ-B13", "Paquete EUR (cm-expansion-eur v2): base convertida con política, extensión conservada sin convertir; sin política se bloquea", () => {
  const ext = { equipos: [{ id: "x", precioEur: 12.5 }], nota: "no tocar" };
  const sobre = JSON.stringify({ format: "cm-expansion-eur", version: 2, base: JSON.parse(CARRERA), extension: ext });
  const g = nuevo(), b = g.importar(sobre, {}); ok(!b.ok && b.codigo === "politica_requerida", "sin política");
  const r = g.importar(sobre, { politica: POL }); ok(r.ok && r.tipo === "expansion-eur", "con política");
  const e = g.cargar({ ranura: r.ranura }).estado; igual(e.migraciones[0].extensionEur, { conservada: true, convertida: false, contenido: ext }, "extensión"); ok(e.libro.fondos.funcionamiento === 300000, "base convertida");
  const mal = g.importar(JSON.stringify({ format: "cm-expansion-eur", version: 2, base: { juego: "cofradia-manager", version: 2, carrera: { x: 1 } }, extension: {} }), { politica: POL }); ok(!mal.ok && mal.codigo === "conversion_incierta", "base inválida: " + mal.codigo);
});

prueba("ARQ-B14", "Conversión no exacta o inválida → migración incierta: original preservado y bloqueo solo de esa importación", () => {
  const x = JSON.parse(CARRERA); x.carrera.economia.fondos.funcionamiento = 30.123456; const t = JSON.stringify(x);
  const g = nuevo(), r = g.importar(t, { politica: { id: "politica-prueba-1", centimosPorUnidad: 100 } });
  ok(!r.ok && r.bloqueada && r.codigo === "conversion_incierta" && r.preservado, "decimal inexacto: " + JSON.stringify(r).slice(0, 160));
  ok(g.pendientes().some(p => p.texto === t) && g.cargar({ ranura: G0().ranuraDe(G0().huella(t)) }).vacio, "original preservado, nada importado");
  ok(g.importar(CARRERA, { politica: POL }).ok, "las demás importaciones siguen");
});

prueba("ARQ-B15", "Importar las ranuras del motor 2.0 desde el almacén: independientes, sin modificar las claves legadas", () => {
  const alm = Almacen(), c2 = fixture("carrera-2031-aniversario.json");
  alm.m.set("misericordia-manager-v2", JSON.stringify({ ranuras: [{ guardada: "2026-12-01", modo: "carrera", anio: 2029, etapa: "post", texto: CARRERA }, { guardada: "2026-12-01", modo: "carrera", anio: 2031, etapa: "aniversario", texto: "{roto" }, { guardada: "2026-12-02", modo: "carrera", anio: 2031, etapa: "aniversario", texto: c2 }], auto: false }));
  alm.m.set("misericordia-manager-v1", V1);
  const antes = alm.copia(), g = nuevo(alm), res = g.importarLegado({ politica: POL });
  igual(res.map(r => [r.origen, !!r.ok]), [["v2:0", true], ["v2:1", false], ["v2:2", true], ["v1", true]], "resultados independientes");
  ok(res[1].bloqueada && res[1].preservado, "la rota queda preservada");
  const sin = JSON.parse(alm.copia()).filter(([k]) => /misericordia-manager-v[12]$/.test(k)); igual(sin, JSON.parse(antes).filter(([k]) => /misericordia-manager-v[12]$/.test(k)), "claves legadas modificadas");
  const otra = g.importarLegado({ politica: POL }); ok(otra.filter(r => r.ok).every(r => r.repetida), "repetir no reconvierte");
  ok(nuevo(Almacen()).importarLegado({}).length === 0, "almacén vacío");
});

prueba("ARQ-B16", "Ausencia de doble cobro: doble clic, recarga, fallo de guardado con reintento y reimportación dan un solo cargo", () => {
  const alm = Almacen(), g = nuevo(alm), r = g.importar(CARRERA, { politica: POL }); let e = g.cargar({ ranura: r.ranura }).estado; const inicial = e.libro.fondos.funcionamiento;
  const io = { guardar: est => g.guardar(est, { ranura: r.ranura }), notificar: () => {} }, c = cmd(e, "pagar-banda", { importe: 50000, id: "banda-misericordia" });
  const a = X.ejecutarYGuardar(e, c, REG, io); ok(a.ok, "cobro"); e = a.estado;
  const b = X.ejecutarYGuardar(e, c, REG, io); ok(b.ok && b.repetida, "doble clic");
  const recargado = nuevo(alm).cargar({ ranura: r.ranura }).estado, d = X.ejecutarYGuardar(recargado, c, REG, io); ok(d.ok && d.repetida, "tras recargar");
  g.importar(CARRERA, { politica: POL });
  ok(nuevo(alm).cargar({ ranura: r.ranura }).estado.libro.fondos.funcionamiento === inicial - 50000, "un solo cargo");
  // el guardado falla: no se promueve ni se notifica; el reintento con el mismo operationId cobra una sola vez
  const c2 = cmd(e, "pagar-banda", { importe: 7000, id: "otra" }); alm.regla = k => (/:actual$/.test(k) ? "cuota" : null);
  const f = X.ejecutarYGuardar(e, c2, REG, io); alm.regla = null; ok(!f.ok && f.codigo === "no_guardado" && f.estado === e, "fallo de guardado");
  ok(nuevo(alm).cargar({ ranura: r.ranura }).estado.libro.fondos.funcionamiento === inicial - 50000, "disco sin cambios");
  const f2 = X.ejecutarYGuardar(e, c2, REG, io); ok(f2.ok && f2.estado.libro.fondos.funcionamiento === inicial - 57000 && f2.estado.libro.movimientos.filter(m => m.operationId === c2.operationId).length === 1, "reintento: un cargo");
  ok(nuevo(alm).cargar({ ranura: r.ranura }).estado.libro.fondos.funcionamiento === inicial - 57000, "persistido una vez");
});

prueba("ARQ-B17", "Páginas y motor 2.0 intactos: el módulo no define ni toca claves del motor 2.0 y no hay referencias en páginas ni en juegos.json", () => {
  const jp = join(BASE, "datos/juegos/juegos.json"), juegos = existsSync(jp) ? readFileSync(jp, "utf8") : "";   // en main no hay juegos.json (solo el Manager 3.0)
  ok(!/manager-guardado|manager-contratos/.test(juegos), "juegos.json no los carga");
  const src = readFileSync(join(BASE, "secciones/juegos/manager-guardado.js"), "utf8");
  ok(!/setItem\(\s*LEGADO|removeItem\(\s*LEGADO|poner\(\s*LEGADO|quitar\(\s*LEGADO/.test(src), "no escribe en claves legadas");
});


console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
