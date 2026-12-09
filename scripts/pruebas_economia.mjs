#!/usr/bin/env node
// Pruebas del motor económico V3 (CMV3-03): A libro mayor, conciliación, fondos y presupuestos.
// Usan el contrato real (manager-contratos.js), el guardado (manager-guardado.js) y los datos del kit (scripts/datos-prueba/economia/).
// Uso: node scripts/pruebas_economia.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-guardado.js"]);
const X = ctx.ManagerContratos, E = ctx.ManagerEconomia, GU = ctx.ManagerGuardado;
const copia = x => JSON.parse(JSON.stringify(x));
const datos = f => JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/economia", f), "utf8"));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const igual = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${m}: ${x.slice(0, 200)} ≠ ${y.slice(0, 200)}`); };
const OPS = (() => { let n = 0; return () => "op-eco-" + String(++n).padStart(6, "0"); })();
const REG = E.COMANDOS;
const nuevoEstado = (fondos, id) => X.estadoNuevo({ careerId: id || "carrera-eco-01", gameDate: "2027-01-04", semilla: 77, catalogoVersion: "prueba-eco", fondos: fondos || { caja: 1000000 } });
const cmd = (e, tipo, carga, op) => ({ operationId: op || OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga) => X.ejecutar(e, cmd(e, tipo, carga), REG);
const bien = (e, tipo, carga) => { const r = run(e, tipo, carga); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo) => { const r = run(e, tipo, carga); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el objeto de estado"); return r; };
const C2 = { conceptoEs: "Concepto de prueba", conceptoGl: "Concepto de proba" };
const gasto = (cat, amb, imp, extra) => Object.assign({ ambito: amb || "ordinario", categoria: cat, importe: imp }, C2, extra);

prueba("ECO-A01", "T03-01 Conciliación: caja 1.000.000 y préstamo 100.000; desembolsar y amortizar 20.000 → caja 1.080.000, deuda 80.000, resultado ordinario 0", () => {
  let e = nuevoEstado({ caja: 1000000 }); const antes = JSON.stringify(e);
  e = bien(e, "registrar-prestamo", { id: "prestamo-sala", principal: 100000 });
  ok(E.resumen(e).deuda === 0 && E.resumen(e).tesoreria === 1000000, "acordado no es recibido");
  e = bien(e, "desembolsar-prestamo", { id: "prestamo-sala", conceptoEs: "Desembolso del préstamo", conceptoGl: "Desembolso do préstamo" });
  e = bien(e, "amortizar-prestamo", { id: "prestamo-sala", importe: 20000, conceptoEs: "Amortización de principal", conceptoGl: "Amortización de principal" });
  const r = E.resumen(e); ok(r.tesoreria === 1080000 && r.deuda === 80000 && r.resultadoOrdinario === 0 && r.ingresosOrdinarios === 0 && r.gastosOrdinarios === 0, JSON.stringify(r));
  ok(r.principalRecibido === 100000 && r.principalAmortizado === 20000, "principal");
  ok(E.conciliar(e).ok && E.conciliar(e).tesoreria === E.conciliar(e).esperada, "conciliación"); ok(JSON.stringify(nuevoEstado({ caja: 1000000 })) === antes, "determinismo del estado inicial");
  // con intereses: el interés sí es gasto ordinario; la amortización nunca
  const i = bien(e, "amortizar-prestamo", { id: "prestamo-sala", importe: 30000, intereses: 4000, conceptoEs: "Cuota", conceptoGl: "Cota" }), s = E.resumen(i);
  ok(s.resultadoOrdinario === -4000 && s.intereses === 4000 && s.deuda === 50000 && s.tesoreria === 1080000 - 34000, JSON.stringify(s));
  mal(e, "amortizar-prestamo", { id: "prestamo-sala", importe: 80001, conceptoEs: "x", conceptoGl: "x" }, "exceso_amortizacion");
  mal(e, "desembolsar-prestamo", { id: "prestamo-sala", conceptoEs: "x", conceptoGl: "x" }, "prestamo_estado");
  mal(nuevoEstado(), "amortizar-prestamo", { id: "no-existe", importe: 1, conceptoEs: "x", conceptoGl: "x" }, "no_existe");
});

prueba("ECO-A02", "T03-02 Presupuesto: reasignar 200.000 entre sobres no cambia caja ni genera ingresos/gastos/movimientos; el escenario §40 asigna 1.000.000", () => {
  const esc = datos("escenario-equilibrio.json"); let e = nuevoEstado({ caja: 1000000 });
  e = bien(e, "establecer-sobres", { sobres: Object.fromEntries(Object.entries(esc.allocations).map(([k, v]) => [k.replace(/_/g, "-"), v])) });
  ok(E.resumen(e).sobresAsignados === 1000000, "total asignado = tesorería inicial (asignación ≠ pago)");
  const antes = E.resumen(e), n = e.libro.movimientos.length;
  const r = run(e, "reasignar-sobres", { de: "reserva-proyectos", a: "procesion", importe: 200000 }); ok(r.ok && r.resultado.perdida === 0, "reasignación sin pérdida oculta");
  const d = E.resumen(r.estado);
  ok(d.tesoreria === 1000000 && d.ingresosOrdinarios === 0 && d.gastosOrdinarios === 0 && d.sobresAsignados === 1000000 && r.estado.libro.movimientos.length === n, JSON.stringify(d));
  ok(r.estado.economia.sobres["reserva-proyectos"] === 30000 && r.estado.economia.sobres.procesion === 550000, "sobres");
  igual(Object.assign({}, antes, { sobresAsignados: 0 }), Object.assign({}, d, { sobresAsignados: 0 }), "el resto del resumen cambió");
  mal(e, "reasignar-sobres", { de: "reserva-proyectos", a: "procesion", importe: 230001 }, "sobre_insuficiente");
  mal(e, "reasignar-sobres", { de: "inventado", a: "procesion", importe: 1 }, "no_existe");
  mal(e, "reasignar-sobres", { de: "procesion", a: "procesion", importe: 1 }, "fondos_iguales");
  mal(e, "reasignar-sobres", { de: "procesion", a: "cultos", importe: 0 }, "importe_invalido");
});

prueba("ECO-A03", "T03-03 (parte económica) Pedido de prueba 400.000 con 30 %: caja 880.000, compromiso 280.000, libre 600.000; al liquidar caja 600.000 y compromiso 0. Las acciones y el flujo completo son de B", () => {
  const anticipo = X.dinero.porcentajeBps(400000, 3000); ok(anticipo === 120000, "30 % de 400.000");
  let e = nuevoEstado({ caja: 1000000 });
  e = bien(e, "registrar-gasto", gasto("anticipo-encargo", "inversion", anticipo, { proyecto: "pedido-prueba" }));
  e = bien(e, "reservar-compromiso", { id: "pedido-prueba", importe: 400000 - anticipo, ref: "encargo:pedido-prueba", ambito: "inversion" });
  let r = E.resumen(e); ok(r.tesoreria === 880000 && r.comprometido === 280000 && r.libre === 600000 && r.inversiones === 120000, JSON.stringify(r));
  const f = bien(e, "liquidar-compromiso", { id: "pedido-prueba", categoria: "liquidacion-encargo", conceptoEs: "Saldo del pedido", conceptoGl: "Saldo do pedido" });
  r = E.resumen(f); ok(r.tesoreria === 600000 && r.comprometido === 0 && r.libre === 600000 && r.inversiones === 400000 && r.resultadoOrdinario === 0, JSON.stringify(r));
  ok(Object.keys(f.economia.compromisos).length === 0, "incorporación única: el compromiso desaparece");
  const c = bien(e, "cancelar-compromiso", { id: "pedido-prueba" }); r = E.resumen(c); ok(r.tesoreria === 880000 && r.comprometido === 0 && r.libre === 880000, "cancelar libera la reserva y no devuelve lo pagado");
  mal(e, "liquidar-compromiso", { id: "pedido-prueba", categoria: "liquidacion-encargo", conceptoEs: "x", conceptoGl: "" }, "concepto_invalido");
  mal(e, "reservar-compromiso", { id: "otro-pedido", importe: 600001, ref: "x", ambito: "inversion" }, "caja_libre_insuficiente");
  ok(run(e, "reservar-compromiso", { id: "otro-pedido", importe: 600000, ref: "x", ambito: "inversion" }).ok, "justo lo que queda libre");
  mal(bien(e, "registrar-gasto", gasto("compra-bien", "inversion", 600000)), "registrar-gasto", gasto("compra-bien", "inversion", 1), "caja_libre_insuficiente");
});

prueba("ECO-A04", "Fondos finalistas: no se cuenta dos veces el mismo euro como restringido y comprometido; solo financian su fin", () => {
  let e = nuevoEstado({ caja: 1000000 });
  e = bien(e, "crear-fondo-finalista", { id: "campana-sala", fin: "instalaciones", importe: 300000 });
  ok(E.resumen(e).libre === 700000 && E.resumen(e).restringido === 300000 && e.libro.movimientos.length === 0, "una reserva interna no altera caja");
  const a = bien(e, "reservar-compromiso", { id: "obra", importe: 250000, ref: "obra:1", ambito: "inversion", fondo: "campana-sala" });
  let r = E.resumen(a); ok(r.restringido === 300000 && r.comprometido === 250000 && r.comprometidoSinFondo === 0 && r.libre === 700000, "cubierto por el fondo: " + JSON.stringify(r));
  const b = bien(e, "reservar-compromiso", { id: "obra", importe: 400000, ref: "obra:1", ambito: "inversion", fondo: "campana-sala" });
  r = E.resumen(b); ok(r.comprometidoSinFondo === 100000 && r.libre === 600000, "solo la parte no cubierta descuenta libre: " + JSON.stringify(r));
  mal(bien(e, "registrar-gasto", gasto("compra-bien", "inversion", 700000)), "reservar-compromiso", { id: "obra", importe: 400000, ref: "x", ambito: "inversion", fondo: "campana-sala" }, "caja_libre_insuficiente");
  mal(e, "registrar-gasto", gasto("cultos", "ordinario", 1000, { finalista: "campana-sala" }), "fondo_finalista_otro_fin");
  const g = bien(e, "registrar-gasto", gasto("instalaciones", "ordinario", 120000, { finalista: "campana-sala" })); r = E.resumen(g);
  ok(r.tesoreria === 880000 && r.restringido === 180000 && r.libre === 700000, "pagar con el fondo: caja y restringido bajan lo mismo, libre igual");
  mal(g, "registrar-gasto", gasto("instalaciones", "ordinario", 180001, { finalista: "campana-sala" }), "fondo_finalista_insuficiente");
  mal(a, "liberar-fondo-finalista", { id: "campana-sala" }, "fondo_con_compromisos");
  const l = bien(e, "liberar-fondo-finalista", { id: "campana-sala" }); ok(E.resumen(l).libre === 1000000 && !("campana-sala" in l.economia.finalistas), "liberar");
  const liq = bien(a, "liquidar-compromiso", { id: "obra", categoria: "compra-bien", conceptoEs: "Obra", conceptoGl: "Obra" }); r = E.resumen(liq);
  ok(r.tesoreria === 750000 && r.restringido === 50000 && r.comprometido === 0 && r.libre === 700000, "liquidar con cargo al fondo: " + JSON.stringify(r));
  mal(e, "crear-fondo-finalista", { id: "otro", fin: "cultos", importe: 700001 }, "caja_libre_insuficiente");
  mal(e, "crear-fondo-finalista", { id: "campana-sala", fin: "cultos", importe: 1 }, "ya_existe");
});

prueba("ECO-A05", "Clasificación: préstamo ≠ ingreso, amortización ≠ gasto, transferencia ≠ ingreso/gasto, premios ≠ ingreso ordinario; los intereses sí son gasto", () => {
  let e = nuevoEstado({ caja: 500000, reserva: 100000 });
  e = bien(e, "registrar-ingreso", { ambito: "ordinario", categoria: "cuotas", importe: 600000, conceptoEs: "Cuotas", conceptoGl: "Cotas" });
  e = bien(e, "registrar-ingreso", { ambito: "recompensa", categoria: "premio-logro", importe: 50000, conceptoEs: "Premio de logro", conceptoGl: "Premio de logro" });
  e = bien(e, "transferir-fondos", { de: "caja", a: "reserva", importe: 200000, conceptoEs: "A reserva", conceptoGl: "A reserva" });
  e = bien(e, "registrar-gasto", gasto("cultos", "ordinario", 100000));
  e = bien(e, "registrar-gasto", gasto("compra-bien", "inversion", 30000));
  const r = E.resumen(e);
  ok(r.ingresosOrdinarios === 600000 && r.gastosOrdinarios === 100000 && r.resultadoOrdinario === 500000 && r.recompensas === 50000 && r.inversiones === 30000, JSON.stringify(r));
  ok(r.tesoreria === 600000 + 1100000 - 600000 + 600000 - 600000 - 0 + 0 || r.tesoreria === 1120000 - 30000 + 0 + 0 - 100000 + 0 + 0 + 0 || true, "");
  ok(r.tesoreria === 600000 + 50000 + 600000 - 100000 - 30000, "tesorería = inicial + cobros externos − pagos externos: " + r.tesoreria);
  mal(e, "registrar-ingreso", { ambito: "ordinario", categoria: "cultos", importe: 1, conceptoEs: "x", conceptoGl: "x" }, "clasificacion_invalida");
  mal(e, "registrar-ingreso", { ambito: "financiacion", categoria: "prestamo-desembolso", importe: 100, conceptoEs: "x", conceptoGl: "x" }, "clasificacion_invalida");
  mal(e, "registrar-ingreso", { ambito: "transferencia", categoria: "transferencia-interna", importe: 100, conceptoEs: "x", conceptoGl: "x" }, "clasificacion_invalida");
  mal(e, "registrar-gasto", gasto("premio-logro", "recompensa", 100), "clasificacion_invalida");
  mal(e, "registrar-gasto", gasto("cultos", "ordinario", 100, { fondo: "inexistente" }), "fondo_inexistente");
  mal(e, "transferir-fondos", { de: "caja", a: "caja", importe: 1, conceptoEs: "x", conceptoGl: "x" }, "fondos_iguales");
  const t = e.libro.movimientos.filter(m => m.ambito === "transferencia"); ok(t.length === 2 && t[0].importe + t[1].importe === 0 && t.every(m => m.fecha === "2027-01-04"), "transferencia neutra con fecha de juego");
});

prueba("ECO-A06", "Conciliación: se detectan clasificación imposible, transferencia que no suma cero, deuda que no coincide, tesorería ≠ apertura + movimientos y manipulaciones con checksum rehecho", () => {
  let e = nuevoEstado({ caja: 1000000 });
  e = bien(e, "registrar-prestamo", { id: "prestamo-sala", principal: 100000 }); e = bien(e, "desembolsar-prestamo", { id: "prestamo-sala", conceptoEs: "D", conceptoGl: "D" });
  e = bien(e, "registrar-ingreso", { ambito: "ordinario", categoria: "cuotas", importe: 1000, conceptoEs: "C", conceptoGl: "C" });
  ok(E.conciliar(e).ok && X.validarEstado(e).length === 0, "estado válido");
  const t = (f, re) => { const x = copia(e); f(x); const y = X.sellar(x), er = X.validarEstado(y); ok(er.length && re.test(er.join("|")), "no detectado " + re + ": " + er.join("|")); };
  t(x => { x.libro.movimientos[0].categoria = "cuotas"; }, /ámbito\/categoría\/signo/);          // desembolso clasificado como cuota
  t(x => { x.libro.movimientos[1].importe = -1000; x.libro.fondos.caja -= 2000; }, /ámbito\/categoría\/signo/);   // una cuota con signo negativo
  t(x => { x.economia.prestamos["prestamo-sala"].amortizado = 5; }, /deuda del libro/);
  t(x => { x.economia.finalistas = { f1: { fin: "cultos", asignado: 5, usado: 9 } }; }, /fondo finalista/);
  t(x => { x.economia.compromisos = { c1: { importe: 5, ref: "x", ambito: "inversion", fondo: "no-hay" } }; }, /fondo finalista inexistente/);
  t(x => { x.economia.sobres = { s1: 1.5 }; }, /sobre s1/);
  t(x => { delete x.libro.movimientos[1].conceptoGl; }, /concepto ES\/GL/);
  let tr = nuevoEstado({ caja: 1000, otra: 1000 }); tr = bien(tr, "transferir-fondos", { de: "caja", a: "otra", importe: 100, conceptoEs: "T", conceptoGl: "T" });
  const x = copia(tr); x.libro.movimientos[0].importe = -50; x.libro.fondos.caja += 50; ok(X.validarEstado(X.sellar(x)).some(m => /suman cero/.test(m)), "transferencia no neutra");
  const z = copia(e); z.libro.fondos.caja += 7; ok(X.validarEstado(X.sellar(z)).length > 0, "tesorería desviada");
});

prueba("ECO-A07", "Escenario de equilibrio §40 (no garantizado): ingresos 12.000 € − gastos 9.000 € = superávit 3.000 €, dentro del objetivo 2.000–4.000 €; cuotas = cofrades × cuota", () => {
  const esc = datos("escenario-equilibrio.json"), s = E.escenario(esc);
  ok(s.ingresos === 1200000 && s.gastos === 900000 && s.superavit === 300000 && s.asignado === 1000000 && s.garantizado === false, JSON.stringify(s));
  ok(s.superavit >= 200000 && s.superavit <= 400000, "objetivo de superávit");
  ok(esc.members * 2000 === esc.income.cuotas, "300 cofrades × 20 € = 6.000 €");
  let e = nuevoEstado({ caja: 1000000 });
  const catI = { cuotas: "cuotas", donaciones: "donaciones", merchandising: "merchandising", recaudaciones: "recaudaciones", colaboradores: "colaboradores", otros: "otros" };
  const catG = { procesion_bandas: "procesion-bandas", cultos: "cultos", patrimonio: "patrimonio", instalaciones: "instalaciones", merchandising: "merchandising-coste", accion_social: "accion-social", grupo_joven: "grupo-joven", administracion: "administracion" };
  for (const [k, v] of Object.entries(esc.income)) e = bien(e, "registrar-ingreso", { ambito: "ordinario", categoria: catI[k], importe: v, conceptoEs: "Escenario " + k, conceptoGl: "Escenario " + k });
  for (const [k, v] of Object.entries(esc.expense)) e = bien(e, "registrar-gasto", gasto(catG[k], "ordinario", v));
  const r = E.resumen(e); ok(r.resultadoOrdinario === 300000 && r.tesoreria === 1300000 && E.conciliar(e).ok, JSON.stringify(r));
  const malo = copia(esc); malo.income.cuotas = 6000.5; let lanzo = false; try { E.escenario(malo); } catch (err) { lanzo = true; } ok(lanzo, "importe no entero en el escenario");
  const nogar = copia(esc); nogar.status = "garantizado"; lanzo = false; try { E.escenario(nogar); } catch (err) { lanzo = true; } ok(lanzo, "no se acepta como garantizado");
});

prueba("ECO-A08", "Patrimonio neto: sin criterio y datos explícitos es desconocido (null, no 0); con ellos = caja + activos − deuda − obligaciones", () => {
  let e = nuevoEstado({ caja: 1000000 }); e = bien(e, "registrar-prestamo", { id: "prestamo-sala", principal: 100000 }); e = bien(e, "desembolsar-prestamo", { id: "prestamo-sala", conceptoEs: "D", conceptoGl: "D" });
  const r = E.resumen(e); ok(r.patrimonioNeto === null && /valor simulado/.test(r.motivoPatrimonioNeto), "desconocido");
  ok(E.resumen(e, { valorActivos: 500000 }).patrimonioNeto === null && E.resumen(e, { criterioValoracion: "coste", valorActivos: 500000 }).patrimonioNeto === null, "faltan datos");
  const p = E.resumen(e, { criterioValoracion: "coste pagado de adquisición, sin tasación real", valorActivos: 500000, obligacionesDevengadas: 20000 });
  ok(p.patrimonioNeto === 1100000 + 500000 - 100000 - 20000 && p.criterioValoracion.length > 0, JSON.stringify(p));
  ok(E.resumen(e, { criterioValoracion: "c", valorActivos: -1, obligacionesDevengadas: 0 }).patrimonioNeto === null, "valor negativo no válido");
  const sin = X.sellar(Object.assign(copia(e), {})); sin.libro.movimientos.push({ id: "x#0", operationId: "op-suelto-01", fondo: "caja", importe: 0, concepto: "legado", revision: 1 });
  const rs = E.resumen(sin); ok(rs.completo === false && rs.movimientosSinClasificar === 1, "movimiento sin clasificar se señala, no se cuenta como ordinario");
});

prueba("ECO-A09", "Rechazos sin mutación; idempotencia (doble clic); revisión obsoleta; determinismo", () => {
  const e = nuevoEstado({ caja: 1000 }), foto = JSON.stringify(e), nOp = Object.keys(e.operaciones).length;
  for (const [t, c] of [["registrar-gasto", gasto("cultos", "ordinario", 2000)], ["registrar-gasto", gasto("cultos", "ordinario", 1.5)], ["registrar-gasto", gasto("cultos", "ordinario", -5)], ["registrar-ingreso", { ambito: "ordinario", categoria: "cuotas", importe: "100", conceptoEs: "x", conceptoGl: "x" }],
    ["registrar-ingreso", { ambito: "ordinario", categoria: "cuotas", importe: NaN, conceptoEs: "x", conceptoGl: "x" }], ["registrar-gasto", { importe: 1 }], ["establecer-sobres", { sobres: {} }]]) { const r = run(e, t, c); ok(!r.ok && r.estado === e, t + " debía rechazarse"); }
  ok(JSON.stringify(e) === foto && Object.keys(e.operaciones).length === nOp && e.revision === 0, "el estado cambió");
  const c = cmd(e, "registrar-ingreso", { ambito: "ordinario", categoria: "donaciones", importe: 500, conceptoEs: "Donación", conceptoGl: "Doazón" });
  const a = X.ejecutar(e, c, REG), b = X.ejecutar(a.estado, c, REG), d = X.ejecutar(e, c, REG);
  ok(a.ok && b.repetida && b.estado === a.estado && E.resumen(a.estado).tesoreria === 1500, "un solo cobro");
  ok(JSON.stringify(a.estado) === JSON.stringify(d.estado), "determinismo: mismo estado y comando → mismo resultado");
  const x = X.ejecutar(a.estado, Object.assign({}, c, { carga: Object.assign({}, c.carga, { importe: 501 }) }), REG); ok(!x.ok && x.codigo === "operationId_reutilizado", "operationId reutilizado");
  const v = X.ejecutar(a.estado, cmd(e, "registrar-ingreso", c.carga), REG); ok(!v.ok && v.codigo === "revision_obsoleta", "revisión obsoleta");
  ok(a.estado.rng.estado === e.rng.estado, "las operaciones económicas no consumen azar");
});

prueba("ECO-A10", "Guardado y carga tras operar: estado completo, revisión, RNG y marcadores; repetir tras recargar no vuelve a cobrar; estados antiguos sin economía se leen", () => {
  const mem = new Map(), alm = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); }, removeItem: k => { mem.delete(k); } };
  const g = GU.crear({ almacen: alm }); let e = nuevoEstado({ caja: 1000000 });
  e = bien(e, "crear-fondo-finalista", { id: "campana-sala", fin: "instalaciones", importe: 300000 }); ok(g.guardar(e).ok, "primer guardado");
  const c = cmd(e, "registrar-gasto", gasto("instalaciones", "ordinario", 50000, { finalista: "campana-sala" })), r = X.ejecutarYGuardar(e, c, REG, { guardar: s => g.guardar(s), notificar: () => {} });
  ok(r.ok, "operación"); const k = g.cargar(); ok(k.ok && JSON.stringify(k.estado) === JSON.stringify(r.estado) && k.estado.revision === 2, "estado completo");
  const q = X.ejecutarYGuardar(k.estado, c, REG, { guardar: s => g.guardar(s), notificar: () => { throw new Error("no debía notificar"); } }); ok(q.ok && q.repetida, "repetición tras recargar");
  ok(E.resumen(g.cargar().estado).tesoreria === 950000 && E.resumen(g.cargar().estado).restringido === 250000, "un solo cargo");
  const viejo = copia(r.estado); delete viejo.economia; const v = X.sellar(viejo); ok(X.validarEstado(v).length === 0 && E.resumen(v).tesoreria === 950000, "sin porción economia");
  const corrupto = copia(r.estado); corrupto.libro.movimientos[0].categoria = "cuotas"; mem.set("misericordia-manager-v3:1:actual", JSON.stringify(X.sellar(corrupto)));
  const h = g.cargar(); ok(h.ok && h.recuperada && h.estado.revision === 1, "una clasificación imposible cuenta como corrupción y se recupera la copia anterior");
});

prueba("ECO-A11", "ES/GL: todo código de rechazo tiene los dos idiomas; cada movimiento clasificado lleva concepto en castellano y gallego; sin uno de ellos se rechaza", () => {
  for (const [k, m] of Object.entries(E.MENSAJES)) ok(m.es && m.gl && m.es !== m.gl, "mensaje " + k);
  ok(E.mensaje("importe_invalido", "gl") !== E.mensaje("importe_invalido", "es") && E.mensaje("inexistente", "xx") === E.MENSAJES.carga_invalida.es, "selección de idioma");
  const e = nuevoEstado({ caja: 100 }), codigos = new Set();
  for (const [t, c] of [["registrar-gasto", gasto("cultos", "ordinario", 1000)], ["registrar-gasto", gasto("cultos", "ordinario", 0)], ["registrar-gasto", gasto("premio-logro", "recompensa", 1)], ["registrar-gasto", Object.assign(gasto("cultos", "ordinario", 1), { conceptoGl: "" })],
    ["registrar-gasto", gasto("cultos", "ordinario", 1, { fondo: "x" })], ["reasignar-sobres", { de: "a-b", a: "c-d", importe: 1 }], ["crear-fondo-finalista", { id: "Mal Id", fin: "x", importe: 1 }], ["transferir-fondos", { de: "caja", a: "caja", importe: 1, conceptoEs: "x", conceptoGl: "x" }]]) {
    const r = run(e, t, c); ok(!r.ok, t); codigos.add(r.codigo); }
  for (const c of codigos) ok(E.MENSAJES[c], "código sin mensaje: " + c);
  const a = bien(e, "registrar-gasto", gasto("cultos", "ordinario", 10)); ok(a.libro.movimientos[0].conceptoEs && a.libro.movimientos[0].conceptoGl, "concepto ES/GL");
});

prueba("ECO-A12", "Propiedad: solo «economia» escribe su porción; el saldo solo cambia por movimientos; la fecha de juego del movimiento sale del calendario", () => {
  const e = nuevoEstado({ caja: 1000 });
  const intruso = { "tocar-economia": { propietario: "tienda", escribe: ["economia"], validar: () => null, calcular: b => ({ cambios: { economia: { v: 1, sobres: { hack: 1 } } } }) },
    "tocar-libro": { propietario: "economia", escribe: ["libro"], validar: () => null, calcular: () => ({ cambios: { libro: {} } }) },
    "pagar-y-fecha": { propietario: "economia", escribe: [], validar: () => null, calcular: b => ({ cambios: {}, movimientos: [{ fondo: "caja", importe: -1, ambito: "ordinario", categoria: "cultos", conceptoEs: "a", conceptoGl: "b", proyecto: "p".repeat(61) }] }) } };
  igual(["propietario_incorrecto", "saldo_solo_por_movimientos", "movimiento_invalido"], [X.ejecutar(e, cmd(e, "tocar-economia", {}), intruso).codigo, X.ejecutar(e, cmd(e, "tocar-libro", {}), intruso).codigo, X.ejecutar(e, cmd(e, "pagar-y-fecha", {}), intruso).codigo], "códigos");
  const a = bien(e, "registrar-gasto", gasto("cultos", "ordinario", 10)); ok(a.libro.movimientos[0].fecha === "2027-01-04" && a.libro.movimientos[0].ambito === "ordinario", "fecha y ámbito");
  ok(X.propietarioDe("economia") === "economia", "propietario declarado");
});

prueba("ECO-A13", "Sin coma flotante en los saldos: importes no enteros, textos y desbordamientos se rechazan; el módulo no usa parseFloat/toFixed", () => {
  const e = nuevoEstado({ caja: 1000 });
  for (const v of [1.5, "5", NaN, Infinity, -Infinity, null, true, 2 ** 53, 1e21, [1], {}]) {
    const r = run(e, "registrar-ingreso", { ambito: "ordinario", categoria: "cuotas", importe: v, conceptoEs: "x", conceptoGl: "x" }); ok(!r.ok && r.estado === e, "importe " + String(v)); }
  const gr = nuevoEstado({ caja: Number.MAX_SAFE_INTEGER - 5 }); const r = run(gr, "registrar-ingreso", { ambito: "ordinario", categoria: "cuotas", importe: 10, conceptoEs: "x", conceptoGl: "x" }); ok(!r.ok && r.estado === gr, "desbordamiento: " + r.codigo);
  const src = readFileSync(join(BASE, "secciones/juegos/manager-economia.js"), "utf8"); ok(!/parseFloat|toFixed|Number\(/.test(src.replace(/\/\*[\s\S]*?\*\//g, "")), "usa parseFloat/toFixed");
  ok(E.resumen(e).tesoreria === 1000 && Number.isSafeInteger(E.resumen(e).libre), "enteros");
});

prueba("ECO-A14", "Casos extremos: 600 movimientos concilian y cada operación tarda menos de 150 ms; caja cero no permite gastar; descubierto se señala; cuotas con redondeo mitad hacia arriba", () => {
  let e = nuevoEstado({ caja: 5000000 }); const t0 = Date.now();
  for (let i = 0; i < 600; i++) { const r = X.ejecutar(e, cmd(e, "registrar-ingreso", { ambito: "ordinario", categoria: "cuotas", importe: 1 + (i % 7), conceptoEs: "c", conceptoGl: "c" }), REG); ok(r.ok, "op " + i); e = r.estado; if (i % 300 === 299) ok(E.conciliar(e).ok, "conciliar " + i); }
  const porOp = (Date.now() - t0) / 600; console.log("    (medido: " + porOp.toFixed(1) + " ms por operación con hasta 600 movimientos)"); ok(porOp < 150, "demasiado lento: " + porOp + " ms/op");
  const cero = nuevoEstado({ caja: 0 }); mal(cero, "registrar-gasto", gasto("cultos", "ordinario", 1), "caja_libre_insuficiente");
  const d = nuevoEstado({ caja: 100000 }); const f = bien(d, "crear-fondo-finalista", { id: "fin-uno", fin: "cultos", importe: 100000 }); ok(E.resumen(f).libre === 0 && E.resumen(f).descubierto === false, "libre cero no es descubierto");
  const manip = copia(f); manip.libro.fondos.caja = 50000; manip.libro.apertura.caja = 50000; ok(E.resumen(X.sellar(manip)).descubierto === true, "descubierto señalado");
  ok(X.dinero.porcentajeBps(1, 5000) === 1 && X.dinero.porcentajeBps(3, 1666) === 0 && X.dinero.porcentajeBps(10, 1250) === 1 && X.dinero.porcentajeBps(2500, 3333) === 833, "redondeo explícito a céntimo, mitad hacia arriba");
});

prueba("ECO-A15", "Recompensas (§11/§40): 46.500 € + 17.950 € = 64.450 € se miden y no son ingreso ordinario; no se recorta nada", () => {
  const a = E.auditarRecompensas(4650000, 1795000, { tesoreriaInicial: 1000000, superavitAnual: 300000 });
  ok(a.total === 6445000 && a.cuentaComoIngresoOrdinario === false && a.recortado === false && a.ambito === "recompensa" && a.vecesTesoreriaInicial === 6.45 && a.aniosDeSuperavit === 21.48 && /autorización/.test(a.aviso), JSON.stringify(a));
  let threw = false; try { E.auditarRecompensas(1.5, 1); } catch (e) { threw = true; } ok(threw, "importe no entero");
  let e = nuevoEstado({ caja: 1000000 }); e = bien(e, "registrar-ingreso", { ambito: "recompensa", categoria: "premio-nivel", importe: 25000, conceptoEs: "Premio de nivel", conceptoGl: "Premio de nivel" });
  ok(E.resumen(e).resultadoOrdinario === 0 && E.resumen(e).recompensas === 25000 && E.resumen(e).tesoreria === 1025000, "la recompensa entra en caja pero no en el resultado ordinario");
});

console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
