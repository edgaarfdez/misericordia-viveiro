#!/usr/bin/env node
// Pruebas CMV3-09-B · actos, fechas móviles, cierre anual y documental 2031. Las actividades y fases de prueba son FIXTURES, no catálogo ni parámetros originales.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-progresion.js", "manager-patrimonio.js", "manager-reloj.js", "manager-agenda.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, E = ctx0.ManagerEconomia, AG = ctx0.ManagerAgenda, REG = AG.REGISTRO;
const copia = x => JSON.parse(JSON.stringify(x));
const HIST = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/agenda/agenda-documental-parcial.json"), "utf8"));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-age-" + String(++n).padStart(6, "0"); })();
const nuevo = (fecha, acc, caja) => { const e = X.estadoNuevo({ careerId: "carrera-age-01", gameDate: fecha || "2027-01-04", semilla: 5, catalogoVersion: "prueba-age", fondos: { caja: caja === undefined ? 1000000 : caja } }); e.acciones = { disponibles: acc === undefined ? 5 : acc }; return X.sellar(e); };
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c);
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
const base = (f, a, c) => bien(bien(bien(nuevo(f, a, c), "iniciar-reloj", {}), "iniciar-agenda", {}), "registrar-documental", { fases: ["doc-guion", "doc-rodaje", "doc-montaje"] });
const CB = { conceptoEs: "Actividad", conceptoGl: "Actividade" };
const CT = { actividades: { items: [
  { id: "besapies", tipo: "besapies", costeCents: 20000, acciones: 1, categoria: "cultos" }, { id: "accion-social", tipo: "accion-social", costeCents: 50000, acciones: 2, categoria: "accion-social" },
  { id: "grupo-joven", tipo: "grupo-joven", costeCents: 0, acciones: 1, categoria: "grupo-joven" }, { id: "exposicion", tipo: "exposicion", costeCents: null, acciones: 1, categoria: "patrimonio" },
  { id: "colaboracion", tipo: "colaboracion-cultural", costeCents: 30000, acciones: null, categoria: "administracion" }, { id: "raro", tipo: "extraordinaria", costeCents: 100, acciones: 1, categoria: "inventada" }] } };
const nrm = s => { const x = copia(s); x.revision = 0; x.operaciones = {}; x.libro.movimientos.forEach(m => { delete m.operationId; delete m.id; }); delete x.checksum; return JSON.stringify(x); };

prueba("AGE-A01", "Fechas móviles: Dolores Pascua−9, Jueves Santo Pascua−3, Misericordia Pascua+7; bisiestos; solo reglas con fuente", () => {
  const f = (a, id) => AG.movibles(a).find(x => x.id === id).fecha; ok(f(2027, "pascua") === "2027-03-28" && f(2027, "jueves-santo") === "2027-03-25" && f(2027, "viernes-dolores") === "2027-03-19" && f(2027, "domingo-misericordia") === "2027-04-04", "2027");
  ok(f(2028, "pascua") === "2028-04-16" && f(2028, "domingo-misericordia") === "2028-04-23" && f(2031, "pascua") === "2031-04-13" && f(2031, "jueves-santo") === "2031-04-10", "2028 bisiesto y 2031");
  ok(f(2026, "viernes-dolores") === "2026-03-27" && f(2026, "viernes-santo") === "2026-04-03", "coincide con los horarios históricos 2026 documentados");
  for (let y = 2027; y <= 2060; y++) { const m = AG.movibles(y); ok(new Date(f(y, "pascua") + "T00:00:00Z").getUTCDay() === 0 && new Date(f(y, "jueves-santo") + "T00:00:00Z").getUTCDay() === 4 && new Date(f(y, "viernes-dolores") + "T00:00:00Z").getUTCDay() === 5 && m.every(x => x.tipo === "calculada"), "día de la semana en " + y); }
  const a = AG.agendaAnio(2027, HIST); ok(a.entradas.filter(x => x.tipo === "pendiente_fuente").map(x => x.id).sort().join() === "cultos,novena" && a.entradas.filter(x => x.tipo === "pendiente_fuente").every(x => x.fecha === null), "novena y cultos sin fecha inventada"); ok(a.entradas.some(x => x.id === "tres-gracias" && x.fecha === "2027-03-05" && x.tipo === "prevista") && a.entradas.some(x => x.id === "requiem" && x.fecha === "2027-11-06" && x.tipo === "prevista"), "Tres Gracias y réquiem: fecha prevista por su patrón documentado (no oficial)");
});

prueba("AGE-A02", "Agenda: horarios históricos 2026 documentados; no se trasladan a 2027; programa futuro pendiente", () => {
  const a26 = AG.agendaAnio(2026, HIST), a27 = AG.agendaAnio(2027, HIST);
  ok(a26.programa === "historico_documentado" && a26.entradas.filter(x => x.tipo === "historico").map(x => x.id).sort().join() === "HIST_2026_desenclavo,HIST_2026_dolores", "2026 con sus dos entradas"); const d = a26.entradas.find(x => x.id === "HIST_2026_dolores"); ok(d.fecha === "2026-03-27" && d.hora === "21:00" && d.confirmacion === "historico_2026_no_2027", "dato histórico sin cambios");
  ok(a27.programa === "futuro_pendiente" && !a27.entradas.some(x => x.tipo === "historico"), "2027: ninguna entrada histórica; programa futuro pendiente"); ok(JSON.stringify(HIST) === JSON.stringify(copia(HIST)) && AG.agendaAnio(2028, HIST).programa === "futuro_pendiente" && AG.agendaAnio(2027).programa === "futuro_pendiente", "sin datos tampoco se inventa");
});

prueba("AGE-A03", "Actividades: se programan desde datos; sin coste/acciones/categoría originales quedan pendientes; paga una vez y consume acciones", () => {
  const e = base(), caja = e.libro.fondos.caja; mal(nuevo(), "programar-actividad", Object.assign({ actividadId: "besapies", fecha: "2027-04-02" }, CB), "agenda_no_iniciada", CT);
  mal(e, "programar-actividad", Object.assign({ actividadId: "besapies", fecha: "2027-04-02" }, CB), "actividad_desconocida"); mal(e, "programar-actividad", Object.assign({ actividadId: "otra", fecha: "2027-04-02" }, CB), "actividad_desconocida", CT);
  for (const id of ["exposicion", "colaboracion", "raro"]) mal(e, "programar-actividad", Object.assign({ actividadId: id, fecha: "2027-04-02" }, CB), "actividad_pendiente", CT);
  mal(e, "programar-actividad", Object.assign({ actividadId: "besapies", fecha: "2027-01-03" }, CB), "fecha_pasada", CT); mal(e, "programar-actividad", Object.assign({ actividadId: "besapies", fecha: "2027-02-30" }, CB), "carga_invalida", CT);
  const s = bien(e, "programar-actividad", Object.assign({ actividadId: "besapies", fecha: "2027-04-02" }, CB), CT); ok(s.libro.fondos.caja === caja - 20000 && s.acciones.disponibles === 4 && s.calendario.agenda.programadas["besapies@2027-04-02"].estado === "programada" && s.libro.movimientos[0].categoria === "cultos", "pago y acciones");
  mal(s, "programar-actividad", Object.assign({ actividadId: "besapies", fecha: "2027-04-02" }, CB), "actividad_repetida", CT); const k = cmd(e, "programar-actividad", Object.assign({ actividadId: "accion-social", fecha: "2027-05-01" }, CB)), a = X.ejecutar(e, k, REG, CT), b = X.ejecutar(a.estado, k, REG, CT); ok(b.repetida && b.estado.libro.fondos.caja === caja - 50000, "doble clic: un solo cargo");
  const g = bien(e, "programar-actividad", Object.assign({ actividadId: "grupo-joven", fecha: "2027-02-01" }, CB), CT); ok(g.libro.movimientos.length === 0 && g.acciones.disponibles === 4, "coste 0 conocido: sin movimiento");
  mal(base("2027-01-04", 1), "programar-actividad", Object.assign({ actividadId: "accion-social", fecha: "2027-05-01" }, CB), "acciones_insuficientes", CT); mal(base("2027-01-04", 5, 10000), "programar-actividad", Object.assign({ actividadId: "besapies", fecha: "2027-04-02" }, CB), "caja_libre_insuficiente", CT);
  const r = bien(bien(s, "avanzar-calendario", { modo: "fecha", fecha: "2027-04-02" }), "realizar-actividad", { clave: "besapies@2027-04-02" }); ok(r.calendario.agenda.programadas["besapies@2027-04-02"].estado === "realizada", "realizada"); mal(r, "realizar-actividad", { clave: "besapies@2027-04-02" }, "actividad_no_pendiente"); mal(s, "realizar-actividad", { clave: "besapies@2027-04-02" }, "actividad_futura"); mal(s, "realizar-actividad", { clave: "no" }, "sin_programar");
  ok(X.validarEstado(s).length === 0 && E.conciliar(s).ok && X.validarEstado(r).length === 0, "estados válidos"); ok(AG.completa(CT.actividades.items[0]) && !AG.completa(CT.actividades.items[3]), "datos completos frente a pendientes");
  ok(!("acciones_semanales" in s) && E.resumen(s).gastosOrdinarios === 20000, "sin trámite repetitivo ni gasto extra");
});

prueba("AGE-A04", "Documental 2031: fases conservadas, coste a fase o pedido (nunca ambos) y archivado al pasar 2031", () => {
  let e = base(); ok(e.calendario.agenda.documental.fases.join() === "doc-guion,doc-rodaje,doc-montaje", "ids conservados"); mal(e, "registrar-documental", { fases: ["otra"] }, "documental_iniciado"); mal(bien(bien(nuevo(), "iniciar-reloj", {}), "iniciar-agenda", {}), "registrar-documental", { fases: ["a", "a"] }, "fases_invalidas");
  mal(bien(bien(nuevo(), "iniciar-reloj", {}), "iniciar-agenda", {}), "asignar-coste-documental", { costeId: "audio-1", fase: "x" }, "documental_no_iniciado");
  e = bien(e, "asignar-coste-documental", { costeId: "audio-1", fase: "doc-rodaje" }); mal(e, "asignar-coste-documental", { costeId: "audio-1", fase: "doc-guion" }, "coste_duplicado"); mal(e, "asignar-coste-documental", { costeId: "audio-1", pedido: "ped-uno" }, "coste_duplicado");
  mal(e, "asignar-coste-documental", { costeId: "audio-2", fase: "doc-rodaje", pedido: "ped-uno" }, "coste_duplicado"); mal(e, "asignar-coste-documental", { costeId: "audio-2" }, "carga_invalida"); mal(e, "asignar-coste-documental", { costeId: "audio-2", fase: "inexistente" }, "destino_invalido"); mal(e, "asignar-coste-documental", { costeId: "audio-2", pedido: "ped-uno" }, "destino_invalido");
  ok(Object.keys(e.calendario.agenda.documental.costes).length === 1, "un coste, un destino");
  let s = bien(base("2031-12-30"), "asignar-coste-documental", { costeId: "audio-1", fase: "doc-montaje" }); s = bien(s, "avanzar-calendario", { modo: "dias", n: 1 }); ok(s.calendario.agenda.documental.archivado === false && X.validarEstado(s).length === 0, "31 dic 2031 aún no archivado");
  const a = bien(s, "avanzar-calendario", { modo: "dias", n: 3 }); ok(a.calendario.agenda.documental.archivado === true && a.calendario.agenda.documental.fechaArchivo === "2032-01-01" && a.calendario.gameDate === "2032-01-03" && Object.keys(a.calendario.reloj.cierres).join() === "2031" && X.validarEstado(a).length === 0, "archivado al pasar 2031");
  mal(a, "asignar-coste-documental", { costeId: "audio-9", fase: "doc-guion" }, "documental_archivado"); ok(bien(a, "avanzar-calendario", { modo: "semanas", n: 20 }).calendario.agenda.documental.fechaArchivo === "2032-01-01" && a.libro.movimientos.length === 0, "no se rearchiva ni se mueve dinero");
  const roto = copia(a); roto.calendario.agenda.documental.archivado = false; ok(X.validarEstado(X.sellar(roto)).length > 0, "sin archivar tras 2031 rompe el invariante"); const t = copia(s); t.calendario.agenda.documental.archivado = true; ok(X.validarEstado(X.sellar(t)).length > 0, "archivado antes de tiempo rompe el invariante");
});

prueba("AGE-A05", "Compatibilidad: estados sin agenda/reloj, guardado y carga, ES/GL, determinismo", () => {
  const v = nuevo(); ok(X.validarEstado(v).length === 0 && !("agenda" in v.calendario), "estado anterior válido"); const r = bien(nuevo(), "iniciar-reloj", {}); ok(X.validarEstado(r).length === 0, "reloj sin agenda válido");
  ok(Object.values(AG.MENSAJES).every(m => m.es && m.gl) && AG.TIPOS.includes("besamanos") && AG.TIPOS.includes("campana-captacion"), "mensajes ES/GL y tipos"); const a = base(), b = base(); ok(nrm(a) === nrm(b), "determinista");
  const s = bien(a, "programar-actividad", Object.assign({ actividadId: "besapies", fecha: "2027-04-02" }, CB), CT), g = JSON.parse(JSON.stringify(s)); ok(X.validarEstado(g).length === 0 && X.sellar(g).checksum === s.checksum, "viaja por JSON"); ok(bien(g, "avanzar-calendario", { modo: "semanas", n: 2 }).calendario.agenda.programadas["besapies@2027-04-02"], "se continúa tras cargar");
  mal(g, "iniciar-agenda", {}, "documental_iniciado"); const h = copia(s); h.calendario.agenda.programadas["besapies@2027-04-02"].costePagado = 1; ok(X.validarEstado(X.sellar(h)).length > 0, "alterar lo pagado rompe la coherencia con el libro");
});

console.log(`\n${total - fallos}/${total} pruebas correctas`);
process.exit(fallos ? 1 : 0);
