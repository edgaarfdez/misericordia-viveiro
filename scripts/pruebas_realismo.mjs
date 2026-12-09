#!/usr/bin/env node
// Pruebas CMV3-15 · realismo adicional (T15-01..03): vistas de lectura que no mutan el estado real.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const c0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-progresion.js", "manager-patrimonio.js", "manager-reloj.js", "manager-agenda.js", "manager-eventos.js", "manager-instalaciones.js", "manager-plano.js", "manager-reputacion.js", "manager-procesion.js", "manager-identidad.js", "manager-realismo.js", "manager-guardado.js"]);
const X = c0.ManagerContratos, R = c0.ManagerRealismo, REG = c0.ManagerProcesion.REGISTRO;
const D = join(BASE, "scripts/datos-prueba/realismo"), IDEAS = JSON.parse(readFileSync(join(D, "priorizacion-ideas.json"), "utf8"));
let fallos = 0, total = 0, n = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const J = x => JSON.stringify(x);
const nuevo = (fecha) => { const e = X.estadoNuevo({ careerId: "carrera-rea-01", gameDate: fecha || "2027-02-01", semilla: 15, catalogoVersion: "prueba-rea", fondos: { caja: 1000000 } }); e.acciones = { disponibles: 5 }; return X.sellar(e); };
const art = { id: "manto-prueba", name: { es: "Manto", gl: "Manto" }, description: { es: "Fixture", gl: "Fixture" }, category: "enseres", price_cents: 250000, recurring_cents: 2000, requirements: { ninguno: true }, actions: 1, weeks: 2, capacity: 0, effects: [], unique: false, resalable: true, asset_id: "ASSET_m", status: "verificada", espacio: 0, contrato: { anticipoBps: 3000, reembolsoBps: 5000 } };
const CTX = { catalogo: { version: "cat-v1", articulos: [art] } };
const bien = (e, tipo, carga) => { const r = X.ejecutar(e, { operationId: "op-rea-" + String(++n).padStart(6, "0"), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTX); if (!r.ok) throw new Error(`${tipo}: ${r.codigo}`); return r.estado; };
const comprado = (fecha) => { let e = nuevo(fecha); e = bien(e, "cotizar-articulo", { id: "cot-uno", articuloId: "manto-prueba" }); return bien(e, "confirmar-compra", { cotizacionId: "cot-uno", conceptoEs: "Compra", conceptoGl: "Compra GL" }); };

prueba("REA-01", "T15-01 Factura: emitir el recibo dos veces no genera pago, acción ni cambio de estado", () => {
  const e = comprado(), antes = J(e), caja = e.libro.fondos.caja, mov = e.libro.movimientos.length;
  const r1 = R.documento(e, "recibo", "cot-uno", { idioma: "es" }), r2 = R.documento(e, "recibo", "cot-uno", { idioma: "es" });
  ok(r1.ok && J(r1) === J(r2) && r1.docId === "SIM-RECIBO-cot-uno" && r1.importes.pagadoCents === 75000 && r1.importes.pendienteCents === 175000 && r1.generaMovimiento === false, "recibo determinista con importes del libro");
  ok(r1.nif === null && r1.firma === null && r1.sello === null && r1.rotulo === "Documento de simulación" && r1.proveedor === "ficticio", "rótulo de simulación; sin NIF, firma ni sello");
  ok(J(e) === antes && e.libro.fondos.caja === caja && e.libro.movimientos.length === mov && e.acciones.disponibles === 4, "sin nuevo pago, movimiento ni acciones duplicadas");
  for (const t of ["factura", "contrato"]) ok(R.documento(e, t, "cot-uno", { idioma: "gl" }).ok, t + " emitible"); ok(R.documento(e, "factura", "cot-uno", { idioma: "gl" }).idioma === "gl", "idioma del documento");
  ok(R.documento(e, "recibo", "no-existe").codigo === "pedido_inexistente" && R.documento(e, "nota", "cot-uno").codigo === "tipo_invalido" && J(e) === antes, "rechazos sin mutar");
  const sinPago = J(nuevo()); ok(R.documento(nuevo(), "recibo", "x").ok === false, "sin pedido no hay recibo"); const re = JSON.parse(J(e)); ok(J(R.documento(re, "recibo", "cot-uno")) === J(r1), "regenerable tras guardar/cargar sin pago"); void sinPago;
});

prueba("REA-02", "T15-02 Consumibles: las existencias sobrantes se conservan al pasar de temporada, sin negativos ni pagos", () => {
  let e = nuevo("2027-12-20"); e = bien(e, "registrar-existencias", { id: "velas", unidades: 100, costeTotal: 10000 }); e = bien(e, "consumir-existencias", { id: "velas", unidades: 30, conceptoEs: "Consumo", conceptoGl: "Consumo GL" }); e = bien(e, "iniciar-reloj", {});
  const antes = JSON.parse(J(e)); ok(R.stocks(e).velas === 70, "stock 70 antes");
  let f = e, vueltas = 0; while (f.calendario.gameDate < "2028-01-10" && vueltas++ < 8) f = bien(f, "avanzar-calendario", { modo: "fecha", fecha: "2028-01-10" });
  ok(f.calendario.gameDate >= "2028-01-10" && f.calendario.reloj.cierres["2027"], "se pasó el cierre anual 2027");
  const c = R.conservacion(antes, f); ok(c.ok && c.stocks.velas === 70 && c.movimientosNuevos === 0 && c.negativos.length === 0, "70 unidades conservadas, sin pago ni negativos: " + J(c));
  ok(f.libro.fondos.caja === antes.libro.fondos.caja, "caja intacta al cerrar el año");
  const roto = JSON.parse(J(f)); roto.economia.existencias.velas.consumidas = 500; ok(!R.conservacion(antes, roto).ok && R.conservacion(antes, roto).negativos.includes("velas"), "se detectan negativos y pérdidas");
});

prueba("REA-03", "T15-03 Cronología: un acto/pedido simulado en 2031 queda en ficción, separado de la historia real", () => {
  const e = comprado("2031-03-01"), antes = J(e);
  const a = R.album(e, [{ id: "efem-1", fecha: "1950-04-01", documentado: true, fuente: "libro" }, { id: "efem-2", fecha: "2031-04-01", documentado: false, fuente: "x" }, { id: "efem-3", fecha: "2031-04-02", documentado: true }], "es");
  ok(a.separados && a.reescribeHistoria === false && a.ficcion.length >= 2 && a.ficcion.every(x => x.origen === "simulado" && x.aviso) && a.ficcion.some(x => String(x.fecha).startsWith("2031")), "lo de 2031 es ficción");
  ok(a.historia.length === 1 && a.historia[0].ref === "efem-1" && a.historia.every(x => x.origen === "historico") && !a.historia.some(x => String(x.fecha).startsWith("2031")), "historia solo documentada con fuente; nada de 2031");
  ok(J(e) === antes && J(R.album(e, [], "es")) === J(R.album(e, [], "es")) && R.album(e, null, "gl").ficcion[0].aviso !== a.ficcion[0].aviso, "no muta, determinista, ES/GL");
});

prueba("REA-04", "Comparación de presupuestos: total/plazo/mantenimiento; proveedor ficticio explícito; sin inventar el horizonte", () => {
  const o = (id, p, pl, m) => ({ id, precioCents: p, plazoSemanas: pl, mantenimientoCents: m, proveedorFicticio: true });
  const a = [o("a", 100000, 4, 5000), o("b", 90000, 6, 20000), o("c", 90000, 2, 20000)];
  const s = R.comparar(a); ok(s.ok && s.horizonteDefinido === false && s.ordenado[0].id === "c" && s.ordenado[0].totalCents === null, "sin horizonte: orden por precio y plazo, total null");
  const t = R.comparar(a, { periodosMantenimiento: 4 }); ok(t.horizonteDefinido && t.masBarato === "a" && t.ordenado.find(x => x.id === "b").totalCents === 170000, "con horizonte: coste total");
  ok(R.comparar([o("a", 1, 1, 1)]).codigo === "pocas_ofertas" && R.comparar([o("a", 1, 1, 1), Object.assign(o("b", 1, 1, 1), { proveedorFicticio: false })]).codigo === "proveedor_no_ficticio" && R.comparar([o("a", 1, 1, 1), o("a", 2, 2, 2)]).codigo === "oferta_invalida" && R.comparar([o("a", -1, 1, 1), o("b", 1, 1, 1)]).codigo === "oferta_invalida", "rechazos");
});

prueba("REA-05", "Ideas del §23: 40 conservadas, clasificación propuesta (6 V3.0, 31 V3.1, 3 V3.2), sin números M inventados ni aprobaciones", () => {
  const r = R.ideas(IDEAS); ok(r.ok && r.total === 40 && r.v30.length === 6 && r.v31.length === 31 && r.v32.length === 3 && r.medidasNumeradasRecuperadas === 0 && r.aprobadas === 0, "40 ideas: " + r.problemas.slice(0, 2));
  const nombres = IDEAS.filter(i => r.v30.includes(i.id)).map(i => i.idea).join("|"); ok(/Existencias sobrantes/.test(nombres) && /Inventario de consumibles/.test(nombres) && /Jueves Santo/.test(nombres), "las V3.0 incluyen consumibles/sobrantes/Jueves Santo");
  const mal = IDEAS.map(i => Object.assign({}, i)); mal[0].original_measure_id = 77; mal[1].approval_status = "aprobada"; mal[2].id = mal[3].id; ok(R.ideas(mal).problemas.length >= 3 && !R.ideas([]).ok, "medida inventada, aprobación falsa y duplicado detectados");
  ok(J(IDEAS) === J(JSON.parse(readFileSync(join(D, "priorizacion-ideas.json"), "utf8"))), "no se modifica el registro");
});
console.log(`\n${total - fallos}/${total} pruebas correctas`); process.exit(fallos ? 1 : 0);
