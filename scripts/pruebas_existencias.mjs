#!/usr/bin/env node
// Pruebas del motor económico V3, subtrabajo C (CMV3-03-03): existencias, ventas y costes sin doble contabilidad (T03-04).
// Uso: node scripts/pruebas_existencias.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, E = ctx0.ManagerEconomia, S = ctx0.ManagerExistencias, GU = ctx0.ManagerGuardado, FIN = ctx0.ManagerFinanciacion;
const copia = x => JSON.parse(JSON.stringify(x));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-stk-" + String(++n).padStart(6, "0"); })();
const REG = S.REGISTRO, CB = { conceptoEs: "Concepto", conceptoGl: "Concepto GL" };
const nuevo = (caja) => X.estadoNuevo({ careerId: "carrera-stk-01", gameDate: "2027-01-04", semilla: 5, catalogoVersion: "prueba-stk", fondos: { caja: caja === undefined ? 1000000 : caja } });
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c);
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
// Diez velas «recibidas y pagadas»: sin stock inicial, una compra de 10 unidades por 5.000 céntimos
const velas = (extra) => { let e = nuevo(); e = bien(e, "registrar-existencias", { id: "velas", unidades: 0, costeTotal: 0 }); return bien(e, "comprar-existencias", Object.assign({ id: "velas", unidades: 10, costeTotal: 5000 }, CB, extra)); };
const stk = (e, id) => S.stockDe(e.economia.existencias[id || "velas"]);

prueba("STK-C01", "T03-04 Diez velas recibidas y pagadas, demanda 15: se venden 10, stock 0, el coste no se vuelve a pagar", () => {
  let e = velas(); const c0 = E.resumen(e); ok(c0.tesoreria === 995000 && stk(e) === 10 && c0.gastosOrdinarios === 5000 && c0.valorExistencias === 5000, JSON.stringify(c0));
  const r = run(e, "vender-existencias", Object.assign({ id: "velas", demanda: 15, precioUnitario: 800 }, CB)); ok(r.ok, r.codigo);
  ok(r.resultado.vendidas === 10 && r.resultado.insatisfecha === 5 && r.resultado.stock === 0 && r.resultado.ingreso === 8000 && r.resultado.costeVentas === 5000 && r.resultado.margen === 3000, JSON.stringify(r.resultado));
  const s = r.estado, R = E.resumen(s);
  ok(stk(s) === 0 && R.tesoreria === 995000 + 8000 && R.gastosOrdinarios === 5000 && R.ingresosOrdinarios === 8000 && R.resultadoOrdinario === 3000, "caja: el coste ya salió al comprar: " + JSON.stringify(R));
  ok(R.margenMerchandising.margen === 3000 && R.margenMerchandising.costeVentas === 5000 && R.valorExistencias === 0, "margen aparte del flujo de caja");
  ok(s.libro.movimientos.length === 2 && s.libro.movimientos.filter(m => m.importe < 0).length === 1, "un solo pago en el libro");
  const otra = run(s, "vender-existencias", Object.assign({ id: "velas", demanda: 15, precioUnitario: 800 }, CB)); ok(otra.ok && otra.resultado.vendidas === 0 && otra.resultado.ingreso === 0 && E.resumen(otra.estado).tesoreria === R.tesoreria && otra.estado.libro.movimientos.length === s.libro.movimientos.length, "sin stock no se cobra mercancía otra vez");
  ok(E.conciliar(s).ok && X.validarEstado(s).length === 0, "conciliado");
});

prueba("STK-C02", "Identidad de stock: inicial + recibidas − vendidas − consumidas = final ≥ 0; el coste se conserva (stock + ventas + consumos = inicial + pagado)", () => {
  let e = nuevo(); e = bien(e, "registrar-existencias", { id: "velas", unidades: 4, costeTotal: 1000 });
  e = bien(e, "comprar-existencias", Object.assign({ id: "velas", unidades: 6, costeTotal: 3001 }, CB)); ok(stk(e) === 10 && e.economia.existencias.velas.costeStock === 4001, "stock y coste");
  e = bien(e, "vender-existencias", Object.assign({ id: "velas", demanda: 3, precioUnitario: 700 }, CB)); ok(e.economia.existencias.velas.costeVentas === 1200 && stk(e) === 7, "coste medio 4001/10×3 = 1200,3 → 1200");
  e = bien(e, "consumir-existencias", { id: "velas", unidades: 2, motivo: "culto" }); const x = e.economia.existencias.velas;
  ok(stk(e) === 5 && x.inicial + x.recibidas - x.vendidas - x.consumidas === 5 && x.costeInicial + x.pagadoTotal === x.costeStock + x.costeVentas + x.costeConsumos, JSON.stringify(x));
  e = bien(e, "vender-existencias", Object.assign({ id: "velas", demanda: 5, precioUnitario: 700 }, CB)); ok(e.economia.existencias.velas.costeStock === 0 && stk(e) === 0, "al vaciar, todo el coste restante sale (sin céntimos huérfanos)");
  ok(E.resumen(e).gastosOrdinarios === 3001 && E.resumen(e).ingresosOrdinarios === 8 * 700 && E.conciliar(e).ok, "el libro solo ve el pago de la compra y los cobros");
  mal(e, "consumir-existencias", { id: "velas", unidades: 1 }, "existencias_insuficientes");
  const c = bien(velas(), "consumir-existencias", { id: "velas", unidades: 10 }); ok(E.resumen(c).tesoreria === 995000 && c.economia.existencias.velas.costeConsumos === 5000, "el consumo no genera pago ni ingreso");
});

prueba("STK-C03", "Sobrantes y demanda: si la demanda es menor que el stock, el resto se conserva y su coste sigue en el valor de existencias", () => {
  let e = velas(); e = bien(e, "vender-existencias", Object.assign({ id: "velas", demanda: 4, precioUnitario: 1000 }, CB));
  const R = E.resumen(e); ok(stk(e) === 6 && R.valorExistencias === 3000 && R.margenMerchandising.ingresoBruto === 4000 && R.margenMerchandising.costeVentas === 2000 && R.margenMerchandising.margen === 2000, JSON.stringify(R));
  const p = E.resumen(e, { criterioValoracion: "coste pagado de existencias, sin tasación", valorActivos: R.valorExistencias, obligacionesDevengadas: 0 }); ok(p.patrimonioNeto === R.tesoreria + 3000, "el stock entra al patrimonio a coste, una sola vez");
});

prueba("STK-C04", "Rechazos sin mutación y entradas límite: importes no enteros, demanda cero, sin caja, ítem inexistente, duplicados", () => {
  const e = velas();
  mal(e, "vender-existencias", Object.assign({ id: "velas", demanda: 0, precioUnitario: 1 }, CB), "importe_invalido"); mal(e, "vender-existencias", Object.assign({ id: "velas", demanda: 1.5, precioUnitario: 1 }, CB), "importe_invalido");
  mal(e, "vender-existencias", Object.assign({ id: "velas", demanda: 1, precioUnitario: "9" }, CB), "importe_invalido"); mal(e, "vender-existencias", Object.assign({ id: "velas", demanda: 2 ** 40, precioUnitario: 2 ** 20 }, CB), "importe_invalido");
  mal(e, "vender-existencias", Object.assign({ id: "no-hay", demanda: 1, precioUnitario: 1 }, CB), "no_existe"); mal(e, "vender-existencias", { id: "velas", demanda: 1, precioUnitario: 1, conceptoEs: "x" }, "concepto_invalido");
  mal(e, "comprar-existencias", Object.assign({ id: "velas", unidades: 1, costeTotal: 99999999 }, CB), "caja_libre_insuficiente"); mal(e, "comprar-existencias", Object.assign({ id: "velas", unidades: 0, costeTotal: 5 }, CB), "importe_invalido");
  mal(e, "comprar-existencias", Object.assign({ id: "velas", unidades: 1, costeTotal: 5.5 }, CB), "importe_invalido"); mal(e, "registrar-existencias", { id: "velas", unidades: 1, costeTotal: 1 }, "ya_existe");
  mal(e, "registrar-existencias", { id: "nuevo-1", unidades: 5 }, "importe_invalido");                        // un coste desconocido no es cero
  mal(e, "registrar-existencias", { id: "nuevo-1", unidades: 0, costeTotal: 10 }, "importe_invalido");
  mal(nuevo(0), "registrar-existencias", { id: "Mal Id", unidades: 1, costeTotal: 0 }, "identificador_invalido");
  const c = cmd(velas(), "vender-existencias", Object.assign({ id: "velas", demanda: 15, precioUnitario: 800 }, CB)), base = velas(), a = X.ejecutar(base, c, REG), b = X.ejecutar(a.estado, c, REG);
  ok(a.ok && b.repetida && E.resumen(b.estado).ingresosOrdinarios === 8000 && b.estado.libro.movimientos.length === a.estado.libro.movimientos.length, "doble clic: un solo cobro");
  ok(JSON.stringify(X.ejecutar(base, c, REG).estado) === JSON.stringify(a.estado), "determinismo");
});

prueba("STK-C05", "Invariantes: el stock negativo, el coste que no se conserva y los pagos/cobros que no coinciden con el libro se detectan aunque el checksum se rehaga", () => {
  const e = bien(velas(), "vender-existencias", Object.assign({ id: "velas", demanda: 4, precioUnitario: 1000 }, CB));
  ok(X.validarEstado(e).length === 0, "válido");
  const t = (f, re) => { const x = copia(e); f(x); const er = X.validarEstado(X.sellar(x)); ok(er.length && re.test(er.join("|")), "no detectado " + re + ": " + er.join("|")); };
  t(x => { x.economia.existencias.velas.vendidas = 11; }, /stock negativo/); t(x => { x.economia.existencias.velas.costeStock += 1; }, /coste no se conserva/);
  t(x => { x.economia.existencias.velas.pagadoTotal = 9999; x.economia.existencias.velas.costeStock += 4999; }, /pagos del libro/); t(x => { x.economia.existencias.velas.ingresosBrutos = 1; x.economia.existencias.velas.costeVentas = 2001 - 1000; }, /cobros del libro|coste no se conserva/);
  t(x => { x.economia.existencias.velas.recibidas = 1.5; }, /existencias velas/);
  t(x => { x.economia.existencias.velas.inicial = 0; x.economia.existencias.velas.vendidas = 10; x.economia.existencias.velas.recibidas = 10; x.economia.existencias.velas.costeStock = 99; }, /coste sin unidades|coste no se conserva|cobros/);
});

prueba("STK-C06", "Reventa de bienes ficticios: solo sobre el coste pagado, con porcentaje configurado ≤ 100 %; sin configuración, protegidos o sin coste conocido no se vende; un descuento no crea arbitraje", () => {
  const P = { id: "pedido-prueba", precio: 400000, anticipoBps: 3000, acciones: 2, clausula: { reembolsoBps: 0 } };
  let e = X.estadoNuevo({ careerId: "carrera-stk-01", gameDate: "2027-01-04", semilla: 5, catalogoVersion: "p", fondos: { caja: 1000000 } }); e.acciones = { disponibles: 5 }; e = X.sellar(e);
  e = bien(e, "formalizar-pedido", Object.assign({}, P, CB), undefined); e = bien(e, "liquidar-pedido", Object.assign({ id: "pedido-prueba" }, CB));
  ok(e.inventario[0].costePagado === 400000, "el bien recuerda lo pagado");
  const V = { id: "bien-pedido-prueba", conceptoEs: "Reventa", conceptoGl: "Reventa" };
  mal(e, "vender-bien", V, "reventa_no_disponible"); mal(e, "vender-bien", V, "reventa_no_disponible", { config: {} }); mal(e, "vender-bien", V, "reventa_no_disponible", { config: { reventaBps: 10001 } }); mal(e, "vender-bien", V, "reventa_no_disponible", { config: { reventaBps: 50.5 } });
  const antes = E.resumen(e).tesoreria, r = run(e, "vender-bien", V, { config: { reventaBps: 5000 } }); ok(r.ok && r.resultado.ingreso === 200000 && r.estado.inventario.length === 0 && E.resumen(r.estado).tesoreria === antes + 200000, JSON.stringify(r.resultado));
  ok(r.estado.libro.movimientos.at(-1).categoria === "venta-bien" && E.resumen(r.estado).resultadoOrdinario === 0, "no es ingreso ordinario");
  mal(r.estado, "vender-bien", V, "no_existe", { config: { reventaBps: 5000 } });
  for (const bps of [0, 1, 5000, 10000]) { const z = run(e, "vender-bien", V, { config: { reventaBps: bps } }); ok(z.ok && z.resultado.ingreso <= z.resultado.costePagado, "reventa ≤ coste pagado con " + bps); }
  const prot = copia(e); prot.inventario[0].protegido = true; mal(X.sellar(prot), "vender-bien", V, "bien_protegido", { config: { reventaBps: 5000 } });
  const sinCoste = copia(e); delete sinCoste.inventario[0].costePagado; mal(X.sellar(sinCoste), "vender-bien", V, "coste_desconocido", { config: { reventaBps: 5000 } });
  // con descuento: lo pagado es el coste real, no el precio de lista → sin ganancia por comprar barato y vender a lista
  let d = X.estadoNuevo({ careerId: "carrera-stk-01", gameDate: "2027-01-04", semilla: 5, catalogoVersion: "p", fondos: { caja: 1000000 } }); d.acciones = { disponibles: 5 }; d = X.sellar(d);
  d = bien(d, "formalizar-pedido", Object.assign({}, P, CB, { precio: 240000 })); d = bien(d, "liquidar-pedido", Object.assign({ id: "pedido-prueba" }, CB));
  const caja0 = E.resumen(d).tesoreria, dv = run(d, "vender-bien", V, { config: { reventaBps: 10000 } }); ok(dv.ok && E.resumen(dv.estado).tesoreria === caja0 + 240000 && dv.resultado.ingreso === 240000, "con descuento se revende a lo pagado, no a la lista");
  ok(1000000 - 240000 + 240000 === E.resumen(dv.estado).tesoreria, "ciclo comprar-vender sin ganancia ni pérdida al 100 %");
});

prueba("STK-C07", "Guardado y carga: existencias y ventas persisten; repetir tras recargar no vuelve a cobrar ni a pagar; un contador manipulado provoca recuperación", () => {
  const mem = new Map(), alm = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); }, removeItem: k => { mem.delete(k); } };
  const g = GU.crear({ almacen: alm }), io = { guardar: s => g.guardar(s), notificar: () => {} }; let e = velas(); ok(g.guardar(e).ok, "base");
  const c = cmd(e, "vender-existencias", Object.assign({ id: "velas", demanda: 15, precioUnitario: 800 }, CB)); const a = X.ejecutarYGuardar(e, c, REG, io); ok(a.ok, "venta");
  const k = g.cargar(); ok(k.ok && JSON.stringify(k.estado) === JSON.stringify(a.estado) && k.estado.revision === e.revision + 1, "estado completo");
  const r = X.ejecutarYGuardar(k.estado, c, REG, io); ok(r.ok && r.repetida && E.resumen(g.cargar().estado).ingresosOrdinarios === 8000, "una sola venta");
  const malo = copia(a.estado); malo.economia.existencias.velas.ingresosBrutos = 80000; mem.set("misericordia-manager-v3:1:actual", JSON.stringify(X.sellar(malo)));
  const h = g.cargar(); ok(h.ok && h.recuperada && h.estado.revision === e.revision, "contador manipulado → se recupera la copia anterior");
});

prueba("STK-C08", "ES/GL y sin coma flotante: todos los mensajes existen en ambos idiomas; el módulo no usa parseFloat/toFixed/Math.random", () => {
  for (const [k, m] of Object.entries(S.MENSAJES)) ok(m.es && m.gl && m.es !== m.gl, "mensaje " + k);
  ok(S.mensaje("existencias_insuficientes", "gl") !== S.mensaje("existencias_insuficientes", "es") && S.mensaje("bien_protegido", "gl") === S.MENSAJES.bien_protegido.gl, "herencia y selección");
  const e = velas(), codigos = new Set();
  for (const [t, c, cfg] of [["consumir-existencias", { id: "velas", unidades: 99 }], ["vender-existencias", { id: "x-x", demanda: 1, precioUnitario: 1, conceptoEs: "a", conceptoGl: "b" }], ["vender-bien", { id: "nada", conceptoEs: "a", conceptoGl: "b" }, { config: { reventaBps: 100 } }], ["registrar-existencias", { id: "velas", unidades: 1, costeTotal: 1 }]]) {
    const r = run(e, t, c, cfg); ok(!r.ok, t); codigos.add(r.codigo); }
  for (const c of codigos) ok(S.MENSAJES[c] || FIN.MENSAJES[c] || E.MENSAJES[c], "código sin mensaje: " + c);
  ok(e.libro.movimientos[0].conceptoEs && e.libro.movimientos[0].conceptoGl, "concepto ES/GL");
  const src = readFileSync(join(BASE, "secciones/juegos/manager-existencias.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""); ok(!/parseFloat|toFixed|Math\.random|Date\.now|new Date/.test(src), "flotante o no determinista");
});

prueba("STK-C09", "Propiedad aleatoria determinista (300 operaciones): comprar, vender, consumir; stock nunca negativo, coste conservado, libro conciliado y misma semilla → mismo estado", () => {
  const correr = () => {
    let e = nuevo(2000000), r = X.rngNuevo(31), acepta = 0, rechaza = 0; const sig = () => { const s = X.rngSiguiente(r); r = s.rng; return s.valor; };
    for (const [n, c] of [["velas", { id: "velas", unidades: 7, costeTotal: 3333 }], ["libros", { id: "libros", unidades: 0, costeTotal: 0 }]]) e = X.ejecutar(e, Object.assign(cmd(e, "registrar-existencias", c), { operationId: "op-stk-ini-" + n }), REG).estado;
    for (let i = 0; i < 300; i++) {
      const id = sig() < 0.5 ? "velas" : "libros", u = sig(); let t, c;
      if (u < 0.3) { t = "comprar-existencias"; c = Object.assign({ id, unidades: 1 + Math.floor(sig() * 20), costeTotal: 1 + Math.floor(sig() * 9000) }, CB); }
      else if (u < 0.8) { t = "vender-existencias"; c = Object.assign({ id, demanda: 1 + Math.floor(sig() * 25), precioUnitario: 1 + Math.floor(sig() * 1500) }, CB); }
      else { t = "consumir-existencias"; c = { id, unidades: 1 + Math.floor(sig() * 8) }; }
      const x = X.ejecutar(e, Object.assign(cmd(e, t, c), { operationId: "op-stk-az-" + String(i).padStart(5, "0") }), REG);
      if (x.ok) { e = x.estado; acepta++; } else { rechaza++; ok(x.estado === e, "rechazo con mutación"); }
      const er = X.validarEstado(e); ok(!er.length, `invariante roto en ${i} (${t}): ${er[0]}`);
      for (const q of Object.values(e.economia.existencias)) ok(S.stockDe(q) >= 0 && q.costeInicial + q.pagadoTotal === q.costeStock + q.costeVentas + q.costeConsumos, "identidades en " + i);
    }
    const R = E.resumen(e); ok(R.tesoreria === 2000000 + R.ingresosOrdinarios - R.gastosOrdinarios && R.margenMerchandising.margen === R.margenMerchandising.ingresoBruto - R.margenMerchandising.costeVentas, "tesorería = inicial + cobros − pagos");
    return { e, acepta, rechaza };
  };
  const a = correr(), b = correr(); ok(a.acepta > 100 && a.rechaza >= 1, `mezcla ${a.acepta}/${a.rechaza}`); ok(JSON.stringify(a.e) === JSON.stringify(b.e), "determinismo");
});

console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
