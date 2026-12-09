#!/usr/bin/env node
// Pruebas CMV3-09-A · reloj, cola de vencimientos, avance rápido y acciones semanales (T09-01, T09-02, T09-03). Fixtures de prueba, no datos originales.
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-progresion.js", "manager-patrimonio.js", "manager-reloj.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, R = ctx0.ManagerReloj, CAL = ctx0.ManagerCalendario, REG = R.REGISTRO;
const copia = x => JSON.parse(JSON.stringify(x));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-rel-" + String(++n).padStart(6, "0"); })();
const nuevo = (fecha, acc) => { const e = X.estadoNuevo({ careerId: "carrera-rel-01", gameDate: fecha || "2027-01-04", semilla: 11, catalogoVersion: "prueba-rel", fondos: { caja: 1000000 } }); e.acciones = { disponibles: acc === undefined ? 5 : acc }; return X.sellar(e); };
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c);
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
const base = (f, acc) => bien(nuevo(f, acc), "iniciar-reloj", {});
const nrm = s => { const x = copia(s); x.revision = 0; x.operaciones = {}; x.libro.movimientos.forEach(m => { delete m.operationId; delete m.id; }); delete x.checksum; return JSON.stringify(x); };
const adv = (e, modo, n) => bien(e, "avanzar-calendario", modo === "fecha" ? { modo, fecha: n } : { modo, n });
const art = { id: "manto-a", name: { es: "Artículo", gl: "Artigo" }, description: { es: "Fixture", gl: "Fixture" }, category: "vestimenta", price_cents: 100000, recurring_cents: 0, requirements: { ninguno: true }, actions: 1, weeks: 3, capacity: 0, effects: [], unique: false, resalable: true, asset_id: "ASSET_a", status: "verificada", espacio: 0, contrato: { anticipoBps: 3000, reembolsoBps: 5000 } };
const CT = { catalogo: { version: "cat-rel-v1", articulos: [art] }, config: { reventaBps: 5000 } };
const conPedido = e => { let s = bien(e, "cotizar-articulo", { id: "cot-uno", articuloId: "manto-a" }, CT); return bien(s, "confirmar-compra", { cotizacionId: "cot-uno", conceptoEs: "C", conceptoGl: "C" }, CT); };

prueba("REL-A01", "T09-01 Avanzar 4 semanas equivale a 4×1 con misma semilla (estado y RNG idénticos), sin duplicar acciones", () => {
  const e = base("2027-01-06", 1); const a = adv(e, "semanas", 4); let b = e; for (let i = 0; i < 4; i++) b = adv(b, "semanas", 1);
  ok(nrm(a) === nrm(b) && JSON.stringify(a.rng) === JSON.stringify(e.rng) && a.calendario.gameDate === "2027-02-03" && a.acciones.disponibles === 5, "equivalencia sin vencimientos");
  ok(a.revision === e.revision + 1 && b.revision === e.revision + 4, "una operación frente a cuatro");
  const p = conPedido(e); ok(p.tienda.pedidos["cot-uno"].fechaEntrega === "2027-01-27", "pedido a 3 semanas"); const A = adv(p, "semanas", 4); ok(A.calendario.gameDate === "2027-01-27", "4 semanas se detienen en el vencimiento");
  const r = run(p, "avanzar-calendario", { modo: "semanas", n: 4 }).resultado; ok(r.parado.tipo === "entrega" && r.parado.fecha === "2027-01-27" && r.hasta === "2027-01-27" && r.solicitado === "2027-02-03", "fecha exacta y qué se pedía");
  let B = p; B = adv(B, "semanas", 1); B = adv(B, "semanas", 1); B = adv(B, "semanas", 1); ok(B.calendario.gameDate === "2027-01-27" && nrm(B) === nrm(A), "4×1 coincide con el avance único hasta la parada");
  const m = adv(p, "vencimiento"); ok(m.calendario.gameDate === "2027-01-27", "hasta el siguiente vencimiento"); mal(e, "avanzar-calendario", { modo: "vencimiento" }, "sin_vencimientos");
  const seguir = adv(A, "semanas", 1); ok(seguir.calendario.gameDate === "2027-02-03" && run(A, "avanzar-calendario", { modo: "semanas", n: 1 }).resultado.vencidos === 1, "tras la parada continúa y cuenta el vencimiento sin resolver");
  const q = copia(e); q.patrimonio = { v: 1, iniciado: false, fichas: {}, vestidor: {}, restauraciones: {}, exposiciones: {}, prestamos: { "p-a": { direccion: "salida", entidad: "museo-uno", desde: "2027-01-06", retorno: "2027-01-12" } }, revisiones: { ultimaLote: null, porPieza: {} }, donaciones: {}, avisos: {}, tercerPaso: null };
  ok(R.vencimientos(X.sellar(q)).map(x => x.tipo + x.fecha).join() === "retorno-prestamo2027-01-12", "otros vencimientos de la cola");
});

prueba("REL-A02", "T09-02 Semana Santa con 2 acciones: avanzar días no repone; solo al cruzar el lunes y una vez", () => {
  const pascua = CAL.pascua(2027); ok(pascua === "2027-03-28" || (pascua && pascua.m === 3 && pascua.d === 28) || JSON.stringify(pascua).includes("28"), "Pascua 2027 = 28 de marzo (" + JSON.stringify(pascua) + ")");
  let e = base("2027-03-24", 2); ok(e.acciones.disponibles === 2, "arranca con 2");
  for (const d of ["2027-03-25", "2027-03-26", "2027-03-27", "2027-03-28"]) { e = adv(e, "dias", 1); ok(e.calendario.gameDate === d && e.acciones.disponibles === 2, "sin reposición en " + d); }
  const lun = adv(e, "dias", 1); ok(lun.calendario.gameDate === "2027-03-29" && lun.acciones.disponibles === 5, "el lunes repone hasta el máximo (no suma)"); const mar = adv(lun, "dias", 1); ok(mar.acciones.disponibles === 5 && mar.calendario.reloj.semana === "2027-03-29", "sin reposición el martes");
  const gastadas = copia(lun); gastadas.acciones.disponibles = 1; const g = adv(X.sellar(gastadas), "dias", 5); ok(g.acciones.disponibles === 1, "dentro de la misma semana no se repone");
  const dos = adv(base("2027-03-24", 0), "semanas", 2); ok(dos.acciones.disponibles === 5, "sin acumulación tras varias semanas");
  mal(base("2027-03-24", 2), "avanzar-calendario", { modo: "dias", n: 1.5 }, "avance_invalido"); const ctx = { config: { accionesSemana: 4 } }; ok(bien(base("2027-03-24", 1), "avanzar-calendario", { modo: "dias", n: 6 }, ctx).acciones.disponibles === 4, "máximo semanal por parámetro");
});

prueba("REL-A03", "T09-03 31 de diciembre con proyecto pagado: un solo cierre anual, sin mover dinero ni repagar", () => {
  let e = base("2027-12-29", 3); const pagado = copia(e); pagado.libro.fondos.caja = 900000; pagado.libro.apertura.caja = 900000 + 0; e = X.sellar(pagado); const caja = e.libro.fondos.caja, mov = e.libro.movimientos.length;
  const k = cmd(e, "avanzar-calendario", { modo: "dias", n: 3 }), a = X.ejecutar(e, k, REG), b = X.ejecutar(a.estado, k, REG);
  ok(a.ok && a.resultado.cierres.join() === "2027" && a.estado.calendario.gameDate === "2028-01-01" && Object.keys(a.estado.calendario.reloj.cierres).join() === "2027", "cierre de 2027 al cruzar");
  ok(b.repetida && b.estado === a.estado, "repetir la misma operación no cierra otra vez"); ok(a.estado.libro.fondos.caja === caja && a.estado.libro.movimientos.length === mov, "sin dinero ni pagos");
  ok(a.estado.calendario.reloj.cierres["2027"].fondos.caja === caja && a.estado.calendario.reloj.cierres["2027"].fecha === "2027-12-31", "instantánea del año");
  const sig = adv(a.estado, "semanas", 3); ok(Object.keys(sig.calendario.reloj.cierres).join() === "2027", "sin segundo cierre del mismo año"); const pas = adv(adv(sig, "fecha", "2028-12-31"), "dias", 1); ok(Object.keys(pas.calendario.reloj.cierres).join() === "2027,2028", "el año siguiente cierra una vez");
  mal(a.estado, "avanzar-calendario", { modo: "fecha", fecha: "2027-12-31" }, "fecha_no_posterior"); mal(a.estado, "avanzar-calendario", { modo: "fecha", fecha: "2028-01-01" }, "fecha_no_posterior");
  const roto = copia(a.estado); delete roto.calendario.reloj.cierres["2027"]; ok(X.validarEstado(X.sellar(roto)).length > 0, "perder un cierre rompe el invariante");
  ok(X.validarEstado(a.estado).length === 0, "estado válido");
});

prueba("REL-A04", "Calendario gregoriano sin final automático: bisiestos, 2031 y 2126, por fecha y no por 52 semanas", () => {
  ok(adv(base("2028-02-28"), "dias", 2).calendario.gameDate === "2028-03-01" && adv(base("2027-02-28"), "dias", 2).calendario.gameDate === "2027-03-02", "bisiesto 2028 sí, 2027 no"); ok(adv(base("2100-02-28"), "dias", 1).calendario.gameDate === "2100-03-01", "2100 no es bisiesto");
  for (const y of [2031, 2126]) { const e = adv(base(y + "-12-30"), "dias", 5); ok(e.calendario.gameDate === (y + 1) + "-01-04" && e.calendario.reloj.cierres[String(y)] && X.validarEstado(e).length === 0, "el juego continúa tras " + y); }
  let e = base("2027-01-04"); let lun = 0; const fin = "2028-01-03"; for (let d = "2027-01-04"; d < fin; d = R.sumarDias(d, 7)) lun++; const a = adv(e, "fecha", fin); ok(a.calendario.gameDate === fin && a.acciones.disponibles === 5 && R.sumarDias("2027-01-04", 52 * 7) === "2028-01-03", "52 semanas exactas aquí, pero se programa por fecha (" + lun + " lunes)");
  ok(adv(base("2028-01-03", 0), "dias", 363).calendario.gameDate === "2028-12-31" && adv(base("2028-01-03", 0), "dias", 366).calendario.gameDate === "2029-01-03", "año bisiesto de 366 días");
  ok(R.lunesDe("2027-03-28") === "2027-03-22" && R.diaSemana("2027-03-29") === 1, "semana de lunes a domingo");
});

prueba("REL-A05", "Rechazos sin mutar; reloj no iniciado; ES/GL; determinismo; guardado y carga", () => {
  const e = base(); mal(nuevo(), "avanzar-calendario", { modo: "dias", n: 1 }, "reloj_no_iniciado"); mal(e, "iniciar-reloj", {}, "reloj_iniciado");
  mal(e, "avanzar-calendario", null, "comando_invalido"); for (const c of [{}, { modo: "horas", n: 1 }, { modo: "dias", n: 0 }, { modo: "dias", n: -3 }, { modo: "fecha", fecha: "2027-02-30" }, { modo: "fecha", fecha: 5 }]) mal(e, "avanzar-calendario", c, "avance_invalido"); mal(e, "avanzar-calendario", { modo: "dias", n: 367 }, "avance_excesivo");
  const rot = copia(e); rot.acciones.disponibles = null; mal(X.sellar(rot), "avanzar-calendario", { modo: "dias", n: 1 }, "acciones_invalidas");
  ok(Object.values(R.MENSAJES).every(m => m.es && m.gl), "mensajes ES/GL"); ok(nrm(adv(e, "semanas", 9)) === nrm(adv(base(), "semanas", 9)), "determinista");
  const s = adv(e, "semanas", 6), g = JSON.parse(JSON.stringify(s)); ok(X.checksum ? X.sellar(g).checksum === s.checksum : true, "viaja por JSON sin cambios"); ok(X.validarEstado(g).length === 0 && adv(g, "dias", 3).calendario.gameDate === adv(s, "dias", 3).calendario.gameDate, "guardado/carga y continuar");
  const viejo = nuevo(); ok(!("reloj" in viejo.calendario) && X.validarEstado(viejo).length === 0, "estados anteriores sin reloj siguen siendo válidos");
  const x = base(); const k = cmd(x, "avanzar-calendario", { modo: "dias", n: 10 }), a = X.ejecutar(x, k, REG), b = X.ejecutar(a.estado, k, REG); ok(b.repetida && b.estado.calendario.gameDate === "2027-01-14", "doble clic: un solo avance");
});

console.log(`\n${total - fallos}/${total} pruebas correctas`);
process.exit(fallos ? 1 : 0);
