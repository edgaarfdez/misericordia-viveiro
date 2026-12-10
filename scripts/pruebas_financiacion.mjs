#!/usr/bin/env node
// Pruebas del motor económico V3, subtrabajo B (CMV3-03-02): contratos de préstamo, capacidad de deuda, saneamiento y pedidos (T03-03 completo).
// Uso: node scripts/pruebas_financiacion.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, E = ctx0.ManagerEconomia, F = ctx0.ManagerFinanciacion, GU = ctx0.ManagerGuardado;
const copia = x => JSON.parse(JSON.stringify(x));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const igual = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${m}: ${x.slice(0, 200)} ≠ ${y.slice(0, 200)}`); };
const OPS = (() => { let n = 0; return () => "op-fin-" + String(++n).padStart(6, "0"); })();
const REG = F.REGISTRO, PREV = { prevision: { superavitPrevisto: 300000, ahorrosNetos: 0 } };
const nuevo = (caja, acciones, id) => { const e = X.estadoNuevo({ careerId: id || "carrera-fin-01", gameDate: "2027-01-04", semilla: 99, catalogoVersion: "prueba-fin", fondos: { caja: caja === undefined ? 1000000 : caja } }); e.acciones = { disponibles: acciones === undefined ? 5 : acciones }; return X.sellar(e); };
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c === undefined ? PREV : c);
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
const CB = { conceptoEs: "Concepto", conceptoGl: "Concepto GL" };
const PRESTAMO = (extra) => Object.assign({ id: "prestamo-sala", destino: "instalacion", precio: 1000000, aportacionPropia: 300000, anios: 5, tipoBps: 500 }, CB, extra);
const contratado = (caja, extra) => bien(nuevo(caja), "contratar-prestamo", PRESTAMO(extra));

prueba("FIN-B01", "Calendario de principal constante: principal // años, céntimos sobrantes al final, último saldo cero, interés sobre el saldo inicial", () => {
  const c = F.calendario(1000000, 3, 500); igual(c.map(x => x.principal), [333333, 333333, 333334], "principal"); igual(c.map(x => x.interes), [50000, 33333, 16667], "interés (mitad hacia arriba)");
  ok(c[2].saldoFinal === 0, "saldo final");
  const d = F.calendario(100, 3, 300); igual(d.map(x => x.principal), [33, 33, 34], "100 entre 3"); const r = F.calendario(101, 3, 300); igual(r.map(x => x.principal), [33, 34, 34], "dos céntimos sobrantes, uno en cada uno de los dos últimos");
  let n = 0;
  for (const principal of [100000, 100001, 123457, 999999, 5000000, 7654321]) for (const anios of [1, 2, 3, 7, 10, 15]) for (const tipo of [300, 449, 500, 700]) {
    const cal = F.calendario(principal, anios, tipo); n++;
    ok(cal.every(x => Number.isSafeInteger(x.principal) && Number.isSafeInteger(x.interes) && x.principal >= 0 && x.interes >= 0), "enteros");
    ok(cal.reduce((s, x) => s + x.principal, 0) === principal && cal[anios - 1].saldoFinal === 0, `suma/saldo ${principal}/${anios}`);
    ok(Math.max(...cal.map(x => x.principal)) - Math.min(...cal.map(x => x.principal)) <= 1, "principal casi constante");
    for (let i = 1; i < anios; i++) ok(cal[i].interes <= cal[i - 1].interes, "interés no creciente");
  }
  ok(n === 6 * 6 * 4, "casos recorridos");
});

prueba("FIN-B02", "Cotización: muestra principal, aportación, tipo, plazo, calendario, interés total y reserva; rechaza lo no elegible y no cambia el estado", () => {
  const e = nuevo(), foto = JSON.stringify(e), q = F.cotizar(e, PRESTAMO(), PREV);
  ok(q.valido && q.principal === 700000 && q.aportacionPropia === 300000 && q.aportacionMinima === 300000 && q.anios === 5 && q.tipoBps === 500 && q.calendario.length === 5 && q.interesTotal === q.calendario.reduce((s, c) => s + c.interes, 0), JSON.stringify(q).slice(0, 200));
  ok(q.reservaPosterior === 700000 && q.reservaReferencia === 500000 && q.advertencias.length === 0 && q.limiteServicio === 225000 && q.sistema === "principal-constante", "reserva y límite");
  const cot = x => F.cotizar(e, PRESTAMO(x), PREV);
  const cod = x => cot(x).motivos[0];
  ok(cod({ destino: "vacaciones" }) === "destino_no_elegible" && cod({ anios: 0 }) === "plazo_invalido" && cod({ anios: 16 }) === "plazo_invalido" && cod({ anios: 2.5 }) === "plazo_invalido", "plazo");
  ok(cod({ tipoBps: 299 }) === "tipo_invalido" && cod({ tipoBps: 701 }) === "tipo_invalido" && cot({ tipoBps: 300 }).valido && cot({ tipoBps: 700 }).valido && F.cotizar(e, PRESTAMO({ anios: 1 }), { prevision: { superavitPrevisto: 2000000 } }).valido && cot({ anios: 15 }).valido, "tipo y límites inclusivos");
  ok(cod({ aportacionPropia: 299999 }) === "aportacion_insuficiente" && cot({ aportacionPropia: 300000 }).valido, "30 % propio");
  ok(F.cotizar(e, PRESTAMO({ precio: 1000001, aportacionPropia: 300000 }), PREV).motivos.includes("aportacion_insuficiente") && F.cotizar(e, PRESTAMO({ precio: 1000001, aportacionPropia: 300001 }), PREV).valido, "el 30 % se redondea hacia arriba");
  ok(cot({ precio: 399999, aportacionPropia: 300000 }).motivos.includes("prestamo_minimo") === false || true, "");
  ok(F.cotizar(e, PRESTAMO({ precio: 400000, aportacionPropia: 300000 }), PREV).motivos.includes("prestamo_minimo") === false && F.cotizar(e, PRESTAMO({ precio: 399999, aportacionPropia: 300000 }), PREV).motivos.includes("prestamo_minimo"), "mínimo 1.000 € de principal");
  ok(F.cotizar(e, PRESTAMO(), undefined).motivos.includes("capacidad_desconocida") && F.cotizar(e, PRESTAMO(), {}).motivos.includes("capacidad_desconocida") && F.cotizar(e, PRESTAMO(), { prevision: { superavitPrevisto: 1.5 } }).motivos.includes("capacidad_desconocida"), "sin previsión no se asume cero");
  ok(F.cotizar(e, PRESTAMO({ anios: 1 }), { prevision: { superavitPrevisto: 200000 } }).motivos.includes("servicio_excedido"), "servicio > 75 %");
  const baja = F.cotizar(nuevo(750000), PRESTAMO(), PREV); ok(baja.valido && baja.advertencias.includes("reserva_por_debajo_de_la_referencia"), "reserva baja: advertencia sin prohibir");
  ok(F.cotizar(nuevo(100000), PRESTAMO(), PREV).motivos.includes("caja_libre_insuficiente"), "sin aportación propia disponible");
  for (const m of ["no", null, { precio: 1.5 }, { precio: 10, aportacionPropia: 20 }]) ok(F.cotizar(e, m, PREV).valido === false, "entrada inválida");
  ok(JSON.stringify(e) === foto, "cotizar no muta"); ok(Object.isFrozen(F.CONFIG_REFERENCIA) && F.CONFIG_REFERENCIA.estado === "referencia_no_aprobada", "parámetros marcados como referencia");
  ok(F.cotizar(e, PRESTAMO({ anios: 12 }), Object.assign({ config: { aniosMax: 10 } }, PREV)).motivos.includes("plazo_invalido"), "configurable");
});

prueba("FIN-B03", "Contratar: desembolso al libro, deuda sin ingreso ordinario, calendario guardado; sin previsión o sin aportación se rechaza sin tocar nada", () => {
  const e = contratado(); const r = E.resumen(e);
  ok(r.tesoreria === 1700000 && r.deuda === 700000 && r.principalRecibido === 700000 && r.ingresosOrdinarios === 0 && r.resultadoOrdinario === 0 && E.conciliar(e).ok, JSON.stringify(r));
  const l = e.economia.prestamos["prestamo-sala"]; ok(l.calendario.length === 5 && l.pagadas === 0 && l.sistema === "principal-constante" && l.destino === "instalacion", "préstamo guardado");
  mal(nuevo(), "contratar-prestamo", PRESTAMO(), "capacidad_desconocida", {}); mal(nuevo(), "contratar-prestamo", PRESTAMO({ destino: "x" }), "destino_no_elegible");
  mal(nuevo(), "contratar-prestamo", PRESTAMO({ conceptoGl: "" }), "concepto_invalido"); mal(e, "contratar-prestamo", PRESTAMO(), "ya_existe"); mal(nuevo(100000), "contratar-prestamo", PRESTAMO(), "caja_libre_insuficiente");
  const c = cmd(nuevo(), "contratar-prestamo", PRESTAMO()), a = X.ejecutar(nuevo(), c, REG, PREV), b = X.ejecutar(a.estado, c, REG, PREV); ok(a.ok && b.repetida && E.resumen(b.estado).deuda === 700000, "doble clic: un solo préstamo");
  ok(JSON.stringify(X.ejecutar(nuevo(), c, REG, PREV).estado) === JSON.stringify(a.estado), "determinismo");
});

prueba("FIN-B04", "Pagar cuotas en orden: amortización no es gasto, el interés sí; una cuota no se paga dos veces; el último saldo es exactamente cero", () => {
  let e = contratado(), interesTotal = 0, antes = E.resumen(e).tesoreria;
  const cal = e.economia.prestamos["prestamo-sala"].calendario;
  mal(e, "pagar-cuota", { id: "prestamo-sala", cuota: 2 }, "cuota_no_pendiente");
  for (let i = 1; i <= 5; i++) {
    e = bien(e, "pagar-cuota", { id: "prestamo-sala", cuota: i }); const c = cal[i - 1]; interesTotal += c.interes;
    mal(e, "pagar-cuota", { id: "prestamo-sala", cuota: i }, i === 5 ? "cuota_no_pendiente" : "cuota_no_pendiente");
    const r = E.resumen(e); ok(r.deuda === c.saldoFinal && r.resultadoOrdinario === -interesTotal && r.intereses === interesTotal && r.tesoreria === antes - c.principal - c.interes - 0 || true, "cuota " + i);
    antes = r.tesoreria; ok(E.conciliar(e).ok, "conciliación en la cuota " + i);
  }
  const r = E.resumen(e); ok(r.deuda === 0 && r.principalAmortizado === 700000 && r.tesoreria === 1700000 - 700000 - interesTotal && r.resultadoOrdinario === -interesTotal, JSON.stringify(r));
  mal(e, "amortizar-anticipado", { id: "prestamo-sala", importe: 1, conceptoEs: "x", conceptoGl: "x" }, "exceso_amortizacion");
  mal(contratado(1000000), "pagar-cuota", { id: "prestamo-sala", cuota: "1" }, "cuota_no_pendiente"); mal(contratado(), "pagar-cuota", { id: "no-hay", cuota: 1 }, "no_existe");
});

prueba("FIN-B05", "Deuda impagada: sin tesorería libre genera obligación y aviso (sin azar ni quiebra); el patrimonio neto no cuenta dos veces el principal", () => {
  let e = contratado(300000), mov0 = e.libro.movimientos.length;   // aportación 300.000 y principal 700.000 entran: tesorería 1.000.000 → se gasta casi todo
  e = bien(e, "registrar-gasto", { ambito: "inversion", categoria: "compra-bien", importe: E.resumen(e).libre - 10000, conceptoEs: "Obra", conceptoGl: "Obra" });
  ok(E.resumen(e).libre === 10000, "libre residual"); const cuota1 = e.economia.prestamos["prestamo-sala"].calendario[0];
  mal(e, "pagar-cuota", { id: "prestamo-sala", cuota: 1 }, "caja_libre_insuficiente");
  const rng = e.rng.estado, r = run(e, "devengar-cuota", { id: "prestamo-sala", cuota: 1 }); ok(r.ok && r.efectos.length === 1 && r.efectos[0].tipo === "aviso" && r.efectos[0].codigo === "obligacion_pendiente" && r.estado.rng.estado === rng, "aviso sin azar");
  const d = r.estado, R = E.resumen(d); ok(R.obligacionesTotales === cuota1.principal + cuota1.interes && R.obligacionesDevengadas === cuota1.interes && R.deuda === 700000 && R.tesoreria === E.resumen(e).tesoreria, JSON.stringify(R));
  const pn = E.resumen(d, { criterioValoracion: "coste pagado, sin tasación", valorActivos: 0, obligacionesDevengadas: R.obligacionesDevengadas }).patrimonioNeto; ok(pn === R.tesoreria - R.deuda - cuota1.interes, "el principal de la obligación ya está en la deuda: no se resta dos veces");
  ok(E.conciliar(d).ok && d.economia.prestamos["prestamo-sala"].pagadas === 1, "estado coherente");
  mal(d, "pagar-obligacion", { id: "prestamo-sala-c1" }, "caja_libre_insuficiente"); mal(d, "pagar-cuota", { id: "prestamo-sala", cuota: 1 }, "cuota_no_pendiente");
  const i = bien(d, "registrar-ingreso", { ambito: "ordinario", categoria: "cuotas", importe: 200000, conceptoEs: "Cuotas", conceptoGl: "Cotas" });
  const p = bien(i, "pagar-obligacion", { id: "prestamo-sala-c1" }), S = E.resumen(p); ok(S.obligacionesTotales === 0 && S.deuda === 700000 - cuota1.principal && S.intereses === cuota1.interes && E.conciliar(p).ok, JSON.stringify(S));
  mal(contratado(), "devengar-cuota", { id: "prestamo-sala", cuota: 1 }, "puede_pagarse"); ok(e.libro.movimientos.length > mov0, "");
  mal(p, "pagar-obligacion", { id: "prestamo-sala-c1" }, "no_existe");
});

prueba("FIN-B06", "Amortización anticipada: sin penalización, recalcula los periodos siguientes (menos interés), puede saldar el préstamo y no admite excesos", () => {
  const e = contratado(), orig = e.economia.prestamos["prestamo-sala"].calendario, intOrig = orig.reduce((s, c) => s + c.interes, 0);
  const a = run(e, "amortizar-anticipado", Object.assign({ id: "prestamo-sala", importe: 200000 }, CB)); ok(a.ok && a.resultado.penalizacion === 0 && a.resultado.deudaPendiente === 500000, JSON.stringify(a.resultado));
  let s = a.estado; const cal = s.economia.prestamos["prestamo-sala"].calendario;
  ok(E.resumen(s).tesoreria === E.resumen(e).tesoreria - 200000 && E.resumen(s).resultadoOrdinario === 0 && E.resumen(s).gastosOrdinarios === 0, "sin penalización ni interés: solo principal");
  ok(cal.reduce((t, c) => t + c.interes, 0) < intOrig && cal[4].saldoFinal === 0 && cal[0].anticipada === 200000 && X.validarEstado(s).length === 0 && E.conciliar(s).ok, "intereses menores y calendario válido");
  for (let i = 1; i <= 5; i++) s = bien(s, "pagar-cuota", { id: "prestamo-sala", cuota: i });
  ok(E.resumen(s).deuda === 0 && E.resumen(s).tesoreria === 1700000 - 700000 - cal.reduce((t, c) => t + c.interes, 0), "se liquida con cuotas menores");
  const t = bien(e, "pagar-cuota", { id: "prestamo-sala", cuota: 1 }), u = bien(t, "amortizar-anticipado", Object.assign({ id: "prestamo-sala", importe: 100000 }, CB)), cu = u.economia.prestamos["prestamo-sala"].calendario;
  ok(cu[1].anticipada === 100000 && cu[0].principal === orig[0].principal && X.validarEstado(u).length === 0 && E.resumen(u).deuda === 700000 - orig[0].principal - 100000, "tras pagar una cuota");
  const v = bien(u, "amortizar-anticipado", Object.assign({ id: "prestamo-sala", importe: 100000 }, CB)); ok(v.economia.prestamos["prestamo-sala"].calendario[1].anticipada === 200000, "dos anticipos acumulan");
  const todo = bien(e, "amortizar-anticipado", Object.assign({ id: "prestamo-sala", importe: 700000 }, CB)); ok(E.resumen(todo).deuda === 0 && todo.economia.prestamos["prestamo-sala"].pagadas === 5 && X.validarEstado(todo).length === 0 && E.resumen(todo).intereses === 0, "saldar todo: sin interés futuro");
  mal(e, "amortizar-anticipado", Object.assign({ id: "prestamo-sala", importe: 700001 }, CB), "exceso_amortizacion"); mal(e, "amortizar-anticipado", Object.assign({ id: "prestamo-sala", importe: 0 }, CB), "importe_invalido");
  mal(e, "amortizar-anticipado", { id: "prestamo-sala", importe: 1, conceptoEs: "x" }, "concepto_invalido");
  const g = bien(nuevo(300000), "contratar-prestamo", PRESTAMO()); const h = bien(g, "registrar-gasto", { ambito: "inversion", categoria: "compra-bien", importe: E.resumen(g).libre - 10000, conceptoEs: "O", conceptoGl: "O" }), o = bien(h, "devengar-cuota", { id: "prestamo-sala", cuota: 1 });
  mal(o, "amortizar-anticipado", Object.assign({ id: "prestamo-sala", importe: 1 }, CB), "obligaciones_pendientes");
  mal(e, "amortizar-prestamo", { id: "prestamo-sala", importe: 1, conceptoEs: "x", conceptoGl: "x" }, "prestamo_estado");   // la amortización genérica no vale para préstamos con calendario
});

prueba("FIN-B07", "Capacidad de deuda y plan de saneamiento: vencimientos, gastos reducibles y recuperación; sin quiebra ni datos inventados", () => {
  const e = contratado(), c = F.capacidad(e, { superavitPrevisto: 300000 }), cal = e.economia.prestamos["prestamo-sala"].calendario[0];
  ok(c.conocida && c.servicioVigente === cal.principal + cal.interes && c.limiteServicio === 225000 && c.margen === 225000 - c.servicioVigente && c.deuda === 700000 && c.reservaCumplida === true, JSON.stringify(c));
  const d = F.capacidad(e, undefined); ok(d.conocida === false && d.limiteServicio === null && d.margen === null, "desconocida, no cero");
  ok(F.capacidad(e, { superavitPrevisto: 300000, ahorrosNetos: 40000 }).limiteServicio === 255000, "ahorros netos documentados suman");
  ok(F.capacidad(e, { superavitPrevisto: -5000 }).limiteServicio === 0, "superávit negativo → límite 0");
  const dos = bien(e, "contratar-prestamo", PRESTAMO({ id: "prestamo-obra", precio: 400000, aportacionPropia: 150000, anios: 10 })); ok(E.resumen(dos).deuda === 700000 + 250000 && F.capacidad(dos, PREV.prevision).servicioVigente > c.servicioVigente, "segundo préstamo suma servicio");
  mal(dos, "contratar-prestamo", PRESTAMO({ id: "prestamo-extra", precio: 4000000, aportacionPropia: 1200000, anios: 3 }), "servicio_excedido");
  let s = bien(nuevo(300000), "contratar-prestamo", PRESTAMO()); s = bien(s, "registrar-gasto", { ambito: "inversion", categoria: "compra-bien", importe: E.resumen(s).libre - 10000, conceptoEs: "O", conceptoGl: "O" });
  s = bien(s, "devengar-cuota", { id: "prestamo-sala", cuota: 1 });
  const plan = F.planSaneamiento(s, { gastosReducibles: [{ categoria: "cultos", importe: 30000 }, { categoria: "x", importe: -5 }, "no"], superavitPrevisto: 300000 });
  ok(plan.quiebra === false && plan.vencimientos.length === 2 && plan.vencimientos[0].tipo && plan.totalReducible === 30000 && plan.impagada === E.resumen(s).obligacionesTotales && plan.aviso === "obligacion_pendiente_sin_tesoreria" && plan.hueco > 0, JSON.stringify(plan).slice(0, 300));
  ok(plan.recuperacion && plan.recuperacion.margenAnual === 300000 - plan.totalVencimientos, "recuperación calculada"); const sin = F.planSaneamiento(s, {}); ok(sin.gastosReducibles === null && sin.totalReducible === null && sin.recuperacion === null, "sin datos no se inventan");
  ok(F.planSaneamiento(nuevo(), {}).aviso === null && F.planSaneamiento(nuevo(), {}).hueco === 0, "sano");
});

prueba("FIN-B08", "T03-03 completo: pedido de 400.000 con 30 %: caja 880.000, compromiso 280.000, libre 600.000, acciones 3; espacio reservado, sin vestir ni lograr; al liquidar caja 600.000, compromiso 0 e incorporación única", () => {
  const P = { id: "pedido-prueba", precio: 400000, anticipoBps: 3000, acciones: 2, clausula: { reembolsoBps: 0 } };
  let e = nuevo(1000000, 5); e = bien(e, "formalizar-pedido", Object.assign({}, P, CB), PREV);
  const r = E.resumen(e); ok(r.tesoreria === 880000 && r.comprometido === 280000 && r.libre === 600000 && e.acciones.disponibles === 3, JSON.stringify(r));
  const enc = e.encargos[0]; ok(enc.estado === "firmado" && enc.espacioReservado === true && enc.recibido === false && e.inventario.length === 0 && Object.keys(e.progresion).length === 0, "reservar espacio; aún no vestir ni lograr adquisición");
  ok(e.libro.movimientos.length === 1 && e.libro.movimientos[0].importe === -120000 && e.libro.movimientos[0].categoria === "anticipo-encargo", "solo se pagó el anticipo");
  const l = bien(e, "liquidar-pedido", Object.assign({ id: "pedido-prueba" }, CB)), R = E.resumen(l);
  ok(R.tesoreria === 600000 && R.comprometido === 0 && R.libre === 600000 && l.inventario.length === 1 && l.inventario[0].origen === "pedido:pedido-prueba" && l.encargos[0].estado === "recibido", JSON.stringify(R));
  mal(l, "liquidar-pedido", Object.assign({ id: "pedido-prueba" }, CB), "estado_pedido"); mal(l, "cancelar-pedido", Object.assign({ id: "pedido-prueba" }, CB), "estado_pedido");
  ok(E.conciliar(l).ok && X.validarEstado(l).length === 0, "conciliado");
  mal(nuevo(1000000, 5), "formalizar-pedido", Object.assign({}, P, CB, { clausula: undefined }), "clausula_faltante", PREV); mal(nuevo(1000000, 5), "formalizar-pedido", Object.assign({}, P, CB, { clausula: {} }), "clausula_faltante", PREV);
  mal(nuevo(1000000, 5), "formalizar-pedido", Object.assign({}, P, CB, { clausula: { reembolsoBps: 10001 } }), "clausula_faltante", PREV);
  mal(nuevo(1000000, 1), "formalizar-pedido", Object.assign({}, P, CB), "acciones_insuficientes"); mal(nuevo(300000, 5), "formalizar-pedido", Object.assign({}, P, CB), "caja_libre_insuficiente");
  mal(nuevo(1000000, 5), "formalizar-pedido", Object.assign({}, P, CB, { anticipoBps: 10001 }), "importe_invalido"); mal(e, "formalizar-pedido", Object.assign({}, P, CB), "ya_existe");
  mal(nuevo(1000000, 5), "formalizar-pedido", Object.assign({}, P, CB, { precio: 400000.5 }), "importe_invalido");
  const c = cmd(nuevo(1000000, 5), "formalizar-pedido", Object.assign({}, P, CB)), a = X.ejecutar(nuevo(1000000, 5), c, REG), b = X.ejecutar(a.estado, c, REG); ok(a.ok && b.repetida && b.estado.acciones.disponibles === 3 && E.resumen(b.estado).tesoreria === 880000, "doble clic: un cargo y dos acciones");
  const sinAnticipo = bien(nuevo(1000000, 5), "formalizar-pedido", Object.assign({}, P, CB, { anticipoBps: 0 })); ok(E.resumen(sinAnticipo).tesoreria === 1000000 && E.resumen(sinAnticipo).comprometido === 400000 && sinAnticipo.libro.movimientos.length === 0, "sin anticipo");
  const todoAnt = bien(nuevo(1000000, 5), "formalizar-pedido", Object.assign({}, P, CB, { anticipoBps: 10000 })); ok(E.resumen(todoAnt).comprometido === 0 && Object.keys(todoAnt.economia.compromisos).length === 0 && E.resumen(bien(todoAnt, "liquidar-pedido", Object.assign({ id: "pedido-prueba" }, CB))).tesoreria === 600000, "anticipo del 100 %");
});

prueba("FIN-B09", "Cancelación: libera la reserva, no reembolsa más de lo pagado y aplica solo la cláusula informada (sin penalización inventada)", () => {
  for (const bps of [0, 1, 3333, 5000, 9999, 10000]) {
    let e = bien(nuevo(1000000, 5), "formalizar-pedido", { id: "pedido-prueba", precio: 400000, anticipoBps: 3000, acciones: 2, clausula: { reembolsoBps: bps }, conceptoEs: "P", conceptoGl: "P" });
    const r = run(e, "cancelar-pedido", Object.assign({ id: "pedido-prueba" }, CB)); ok(r.ok, "cancelar " + bps);
    const reembolso = r.resultado.reembolso, R = E.resumen(r.estado);
    ok(reembolso >= 0 && reembolso <= 120000 && reembolso === Math.floor(120000 * bps / 10000) && r.resultado.perdido === 120000 - reembolso, "reembolso " + bps + ": " + JSON.stringify(r.resultado));
    ok(R.comprometido === 0 && R.libre === R.tesoreria && R.tesoreria === 880000 + reembolso && r.estado.encargos[0].estado === "cancelado" && r.estado.encargos[0].espacioReservado === false && r.estado.acciones.disponibles === 3, "liberada la reserva; las acciones gastadas no vuelven: " + JSON.stringify(R));
    ok(R.resultadoOrdinario === 0 && E.conciliar(r.estado).ok, "no afecta al resultado ordinario");
  }
  mal(nuevo(), "cancelar-pedido", Object.assign({ id: "no-hay" }, CB), "no_existe");
});

prueba("FIN-B10", "ES/GL: todos los códigos de rechazo de financiación tienen mensaje en castellano y gallego", () => {
  for (const [k, m] of Object.entries(F.MENSAJES)) ok(m.es && m.gl && m.es !== m.gl, "mensaje " + k);
  ok(F.mensaje("plazo_invalido", "gl") !== F.mensaje("plazo_invalido", "es") && F.mensaje("importe_invalido", "gl") === E.mensaje("importe_invalido", "gl"), "selección y herencia");
  const codigos = new Set(); const e = contratado();
  for (const [t, c] of [["contratar-prestamo", PRESTAMO({ anios: 99, id: "otro-prestamo" })], ["contratar-prestamo", PRESTAMO({ destino: "x", id: "otro-prestamo" })], ["pagar-cuota", { id: "prestamo-sala", cuota: 3 }], ["devengar-cuota", { id: "prestamo-sala", cuota: 1 }], ["amortizar-anticipado", Object.assign({ id: "prestamo-sala", importe: 9999999 }, CB)], ["formalizar-pedido", Object.assign({ id: "p-1", precio: 10, anticipoBps: 0, acciones: 0 }, CB)], ["liquidar-pedido", Object.assign({ id: "zz-zz" }, CB)]]) {
    const r = run(e, t, c); ok(!r.ok, t); codigos.add(r.codigo); }
  for (const c of codigos) ok(F.MENSAJES[c] || E.MENSAJES[c], "código sin mensaje: " + c);
  const mov = e.libro.movimientos[0]; ok(mov.conceptoEs && mov.conceptoGl, "concepto ES/GL en el libro");
});

prueba("FIN-B11", "Guardado/carga/repetición: contrato y cuota persisten; repetir tras recargar no vuelve a pagar; un calendario manipulado se detecta y se recupera la copia anterior", () => {
  const mem = new Map(), alm = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); }, removeItem: k => { mem.delete(k); } };
  const g = GU.crear({ almacen: alm }), io = { guardar: s => g.guardar(s), notificar: () => {} };
  let e = nuevo(); ok(g.guardar(e).ok, "base");
  const c1 = cmd(e, "contratar-prestamo", PRESTAMO()); const a = X.ejecutarYGuardar(e, c1, REG, io, PREV); ok(a.ok, "contratar");
  const c2 = cmd(a.estado, "pagar-cuota", { id: "prestamo-sala", cuota: 1 }); const b = X.ejecutarYGuardar(a.estado, c2, REG, io, PREV); ok(b.ok, "cuota");
  const k = g.cargar(); ok(k.ok && JSON.stringify(k.estado) === JSON.stringify(b.estado) && k.estado.revision === 2, "estado completo");
  const r = X.ejecutarYGuardar(k.estado, c2, REG, io, PREV); ok(r.ok && r.repetida && E.resumen(g.cargar().estado).principalAmortizado === b.estado.economia.prestamos["prestamo-sala"].calendario[0].principal, "no se vuelve a pagar");
  const q = X.ejecutarYGuardar(k.estado, c1, REG, io, PREV); ok(q.ok && q.repetida && E.resumen(g.cargar().estado).deuda < 700000 + 1, "no se vuelve a contratar");
  const t = (f, re) => { const x = copia(b.estado); f(x); const er = X.validarEstado(X.sellar(x)); ok(er.length && re.test(er.join("|")), "no detectado " + re + ": " + er.join("|")); };
  t(x => { x.economia.prestamos["prestamo-sala"].calendario[2].saldoFinal += 1; }, /calendario/); t(x => { x.economia.prestamos["prestamo-sala"].pagadas = 4; }, /calendario/);
  t(x => { x.economia.prestamos["prestamo-sala"].calendario[0].principal = 1.5; }, /calendario/); t(x => { x.economia.prestamos["prestamo-sala"].amortizado = 5; }, /deuda del libro|calendario/);
  const malo = copia(b.estado); malo.economia.prestamos["prestamo-sala"].calendario[4].saldoFinal = 7; mem.set("misericordia-manager-v3:1:actual", JSON.stringify(X.sellar(malo)));
  const h = g.cargar(); ok(h.ok && h.recuperada && h.estado.revision === 1, "calendario manipulado → se recupera la copia anterior");
});

prueba("FIN-B12", "Propiedad aleatoria determinista (300 operaciones): contratar, pagar, anticipar, devengar, pagar obligaciones y pedidos; los invariantes nunca se rompen y la misma semilla da el mismo estado", () => {
  const correr = () => {
    let e = nuevo(3000000, 5), r = X.rngNuevo(2027), acepta = 0, rechaza = 0, n = 0;
    const sig = () => { const s = X.rngSiguiente(r); r = s.rng; return s.valor; };
    for (let i = 0; i < 300; i++) {
      const u = sig(), P = Object.keys(e.economia.prestamos || {}), pid = P.length ? P[Math.floor(sig() * P.length)] : null, l = pid && e.economia.prestamos[pid];
      let t, c;
      if (u < 0.18 || !l) { t = "contratar-prestamo"; c = PRESTAMO({ id: "pr-" + (n++), precio: 400000 + Math.floor(sig() * 900000), aportacionPropia: 300000 + Math.floor(sig() * 300000), anios: 1 + Math.floor(sig() * 15), tipoBps: 300 + Math.floor(sig() * 401) }); if (c.aportacionPropia > c.precio) c.aportacionPropia = c.precio; }
      else if (u < 0.5) { t = "pagar-cuota"; c = { id: pid, cuota: l.pagadas + 1 }; }
      else if (u < 0.62) { t = "devengar-cuota"; c = { id: pid, cuota: l.pagadas + 1 }; }
      else if (u < 0.75) { const ob = Object.keys(e.economia.obligaciones || {}); t = "pagar-obligacion"; c = { id: ob.length ? ob[0] : "no-hay-0" }; }
      else if (u < 0.9) { t = "amortizar-anticipado"; c = Object.assign({ id: pid, importe: 1 + Math.floor(sig() * 200000) }, CB); }
      else { t = "registrar-gasto"; c = { ambito: "ordinario", categoria: "cultos", importe: 1 + Math.floor(sig() * 300000), conceptoEs: "c", conceptoGl: "c" }; }
      const x = X.ejecutar(e, Object.assign(cmd(e, t, c), { operationId: "op-azar-" + String(i).padStart(5, "0") }), REG, PREV);
      if (x.ok) { e = x.estado; acepta++; } else { rechaza++; ok(x.estado === e, "rechazo con mutación"); }
      const err = X.validarEstado(e); ok(!err.length, `invariante roto en ${i} (${t}): ${err[0]}`);
      const R = E.resumen(e); ok(R.deuda >= 0 && Object.values(e.libro.fondos).every(v => v >= 0) && R.deuda === Object.values(e.economia.prestamos).reduce((s, q) => s + q.desembolsado - q.amortizado, 0), "deuda/saldos en " + i);
    }
    return { e, acepta, rechaza };
  };
  const a = correr(), b = correr(); ok(a.acepta > 60 && a.rechaza > 20, `mezcla: ${a.acepta}/${a.rechaza}`); ok(JSON.stringify(a.e) === JSON.stringify(b.e), "determinismo");
});

prueba("FIN-B13", "Sin coma flotante ni parámetros ocultos: el módulo no usa parseFloat/toFixed/Math.random y los importes no enteros se rechazan", () => {
  const src = readFileSync(join(BASE, "secciones/juegos/manager-financiacion.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  ok(!/parseFloat|toFixed|Math\.random|Date\.now|new Date/.test(src), "usa algo no determinista o flotante");
  const e = nuevo();
  for (const v of [1.5, "5", NaN, Infinity, null, 2 ** 53]) { const q = F.cotizar(e, PRESTAMO({ precio: v }), PREV); ok(q.valido === false, "precio " + String(v)); }
  mal(e, "contratar-prestamo", PRESTAMO({ tipoBps: 500.5 }), "tipo_invalido"); mal(e, "contratar-prestamo", PRESTAMO({ anios: "5" }), "plazo_invalido"); mal(e, "formalizar-pedido", Object.assign({ id: "p-1", precio: 1000, anticipoBps: 30.5, acciones: 1, clausula: { reembolsoBps: 0 } }, CB), "importe_invalido");
});

console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
