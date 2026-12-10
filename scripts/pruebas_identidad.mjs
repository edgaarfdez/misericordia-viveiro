#!/usr/bin/env node
// Pruebas CMV3-14 · identidad de Viveiro (T14-01..03). Módulo de lectura: se comprueba que NO muta el estado de juego.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const c0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-progresion.js", "manager-patrimonio.js", "manager-reloj.js", "manager-agenda.js", "manager-identidad.js", "manager-guardado.js"]);
const X = c0.ManagerContratos, V = c0.ManagerIdentidad;
const D = join(BASE, "scripts/datos-prueba/identidad"), rd = f => JSON.parse(readFileSync(join(D, f), "utf8"));
const COF = rd("cofradias.json"), REC = rd("recursos-pendientes.json"), P26 = rd("programa-2026.json");
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const estado = () => { const e = X.estadoNuevo({ careerId: "carrera-viv-01", gameDate: "2027-02-01", semilla: 14, catalogoVersion: "prueba-viv", fondos: { caja: 500000 } }); e.acciones = { disponibles: 4 }; return X.sellar(e); };
const J = x => JSON.stringify(x);
const foto = { id: "ASSET_X", name: "Foto", description: "d", represented: "Ecce-Homo", source: "museo", date: null, author: "Autor Conocido", rights: "desconocidos", authorization: "pendiente", planned_path: "assets/x", format: null, resolution: null, usage: ["consulta"], alt_es: "Ecce-Homo", alt_gl: null, status: "pendiente_identificar_y_preparar", fallback: "neutral" };

prueba("VIV-01", "T14-01 Derechos: foto con autor y sin licencia no se marca autorizada, da alternativa neutral y no muta estado ni entrada", () => {
  const e = estado(), antes = J(e), f0 = J(foto);
  const r = V.seleccionarRecurso(foto, { idioma: "es" }); ok(r.ok && r.autorizado === false && r.uso === "neutral" && r.motivos.includes("derechos_no_verificados") && r.alternativa.esFotografia === false && r.alternativa.generadaComoFoto === false && r.bloqueaMotor === false, "neutral, no autorizada, no bloquea el motor");
  ok(J(e) === antes && J(foto) === f0 && e.libro.fondos.caja === 500000 && e.acciones.disponibles === 4, "sin mutación de estado/entrada, sin dinero/acciones/XP");
  ok(J(V.seleccionarRecurso(foto, { idioma: "es" })) === J(r), "determinista y repetible (doble clic)"); const g = V.seleccionarRecurso(foto, { idioma: "gl" }); ok(g.alternativa.rotulo !== r.alternativa.rotulo && g.alternativa.altPendiente === true, "ES/GL; alt GL pendiente marcado");
  const con = Object.assign({}, foto, { rights: "documentada", authorization: "autorizada" }); ok(V.seleccionarRecurso(con).autorizado === true, "con derechos y autorización documentados sí");
  ok(V.seleccionarRecurso(Object.assign({}, con, { rights: "desconocidos" })).autorizado === false && V.seleccionarRecurso(Object.assign({}, con, { source: null })).autorizado === false && V.seleccionarRecurso(Object.assign({}, foto, { authorization: "autorizada" })).autorizado === false, "autorización declarada sin derechos/fuente no basta; crédito ≠ permiso");
  const h = V.seleccionarRecurso(Object.assign({}, con, { historico: true }), { temporadaFicticia: true }); ok(h.ok === false && h.codigo === "foto_historica_en_temporada_ficticia" && h.alternativa.tipo === "neutral_rotulado", "foto histórica no ilustra temporada ficticia"); ok(V.seleccionarRecurso({}).codigo === "recurso_invalido" && V.seleccionarRecurso(null).ok === false, "rechazos");
});

prueba("VIV-02", "T14-02 Historia: la hora 2026 documentada no se traslada a 2027; la agenda 2027 es simulada/pendiente, no oficial", () => {
  const p26 = V.programa(2026, P26, "es"); ok(p26.estado === "historico_documentado" && p26.jornadas[0].fecha === "2026-03-27" && p26.jornadas[0].actos[0].hora === "21:00" && p26.jornadas[0].actos[0].lugar === "Iglesia de San Francisco" && p26.jornadas[0].actos[0].anioReferencia === 2026, "Viernes de Dolores 2026 21:00 San Francisco documentado");
  const p27 = V.programa(2027, P26, "es"); ok(p27.estado === "simulado_pendiente" && p27.oficial === false && p27.aviso && p27.jornadas[0].fecha === "2027-03-19" && p27.jornadas.every(j => j.actos.length === 0) && p27.jornadas.length === 10 && p27.jornadas[9].fecha === "2027-03-28", "2027: fechas por calendario, sin actos ni horas copiadas");
  ok(V.programa(2027, P26, "gl").aviso !== p27.aviso, "aviso ES/GL"); ok(p26.completo === false && p27.completo === false, "nunca «completo» con horas ausentes (10 jornadas ≠ programa completo)"); ok(J(V.programa(2027, P26, "es")) === J(p27), "determinista");
  ok(V.programa(2027, { reference_year: 2026, future_schedule_confirmed: true, entries: P26.entries }, "es").estado !== undefined && V.programa("x", P26).ok === false, "año inválido rechazado");
  const c = V.fechaCivil("2027-03-26", "25:30"); ok(c.civil === "2027-03-27" && c.jornada === "2027-03-26" && c.hora === "01:30" && c.tras_medianoche === true && V.fechaCivil("2027-03-26", "21:00").civil === "2027-03-26" && V.fechaCivil("2027-03-26", null).civil === null && V.fechaCivil("x", "21:00") === null && V.fechaCivil("2027-03-26", "99:99") === null, "tras medianoche: fecha civil correcta + jornada litúrgica; null permanece null");
  const completo = V.programa(2026, { reference_year: 2026, entries: Array.from({ length: 10 }, (_, i) => ({ id: "a" + i, date: ["2026-03-27", "2026-03-28", "2026-03-29", "2026-03-30", "2026-03-31", "2026-04-01", "2026-04-02", "2026-04-03", "2026-04-04", "2026-04-05"][i], local_time: "20:00", place: "x", confirmation: "documentado_2026" })) }, "es"); ok(completo.completo === true, "solo con los diez días con hora y confirmación (fixture sintético, no dato real)");
});

prueba("VIV-03", "T14-03 Entidades: ocho registradas, solo la Misericordia jugable; las otras sin cuentas, hermanos, presupuesto ni conflictos", () => {
  const e = estado(), antes = J(e); ok(V.validarEntidades(COF).ok, "8 entidades válidas: " + V.validarEntidades(COF).problemas); ok(COF.filter(x => x.playable).map(x => x.id).join() === "VIV_08", "solo VIV_08 jugable");
  for (const x of COF.filter(x => !x.playable)) { const f = V.fichaEntidad(COF, x.id, "es"); ok(f.ok && f.jugable === false && f.cuentas === null && f.hermanos === null && f.presupuestoCents === null && f.conflictos.length === 0 && f.nombreJuridico === null && f.nombreJuridicoPendiente === true && f.aviso, x.id + " sin datos inventados"); }
  ok(V.fichaEntidad(COF, "VIV_01", "gl").aviso !== V.fichaEntidad(COF, "VIV_01", "es").aviso && V.fichaEntidad(COF, "VIV_08").jugable === true && V.fichaEntidad(COF, "VIV_99").codigo === "entidad_desconocida", "ES/GL; jugable; desconocida rechazada");
  ok(J(e) === antes && J(COF) === J(JSON.parse(readFileSync(join(D, "cofradias.json"), "utf8"))), "abrir ficha no muta estado ni datos");
  const mal = COF.map(x => Object.assign({}, x)); mal[0].members = 120; ok(!V.validarEntidades(mal).ok && !V.validarEntidades(COF.map((x, i) => Object.assign({}, x, { playable: i < 2 }))).ok && !V.validarEntidades(COF.slice(1)).ok, "se detectan hermanos inventados, 2 jugables y falta de entidades");
});

prueba("VIV-04", "Inventario de 35 recursos: ninguno autorizado, alternativa neutral; enciclopedia: 87 previas no son 100 verificadas; entorno documental", () => {
  const v = V.validarInventario(REC); ok(v.ok && REC.length === 35 && v.autorizados === 0 && v.pendientes === 35 && v.sinAltGl === 35, "35 pendientes, ninguna foto marcada autorizada: " + v.problemas.slice(0, 2));
  ok(REC.every(r => V.seleccionarRecurso(r).uso === "neutral"), "todas con neutral hasta verificar"); const dup = REC.concat([REC[0]]); ok(!V.validarInventario(dup).ok && !V.validarInventario([]).ok && !V.validarInventario([Object.assign({}, REC[0], { authorization: "autorizada" })]).ok, "duplicado, vacío y autorización sin derechos detectados");
  const en = V.estadoEnciclopedia([]); ok(en.materialPrevio === 87 && en.verificadas === 0 && en.faltan === 100 && en.completa === false, "87 de material previo ≠ verificadas");
  const f = Array.from({ length: 3 }, (_, i) => ({ titular: "t" + i, verificada: true, fuente: "f", cita: "c" })).concat([{ titular: "t0", verificada: true, fuente: "f" }, { titular: "x", verificada: false, fuente: "f", cita: "c" }]); const e2 = V.estadoEnciclopedia(f); ok(e2.verificadas === 3 && e2.titularesDuplicados === 1 && e2.faltan === 97, "solo cuentan verificadas con fuente y cita; duplicados detectados");
  ok(V.lugares().length === 11 && V.lugares().every(l => l.interior === "recreacion_abstracta_sin_planos" && l.nombreGl === null), "lugares como puntos documentales; interiores abstractos; nombre GL pendiente"); ok(V.JORNADAS.length === 10 && V.problemas({}).length === 0, "diez jornadas");
});

prueba("VIV-05", "Guardado/carga: estado idéntico y checksum válido tras usar el módulo; no escribe porciones", () => {
  const e = estado(), texto = J(e), antes = e.checksum; V.seleccionarRecurso(foto); V.programa(2027, P26); V.fichaEntidad(COF, "VIV_03");
  const re = JSON.parse(texto); ok(J(e) === texto && X.sellar(JSON.parse(texto)).checksum === antes && re.checksum === antes && J(re.rng) === J(e.rng) && re.revision === e.revision, "idéntico, revisión y RNG intactos");
  ok(!("identidad" in e) && X.PORCIONES.every(p => p !== "identidad"), "el módulo no crea porción de estado");
});
console.log(`\n${total - fallos}/${total} pruebas correctas`); process.exit(fallos ? 1 : 0);
