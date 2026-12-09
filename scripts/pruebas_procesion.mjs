#!/usr/bin/env node
// Pruebas CMV3-12 · procesión. A: recorrido y motor (T12-02, T12-03, T12-04). B: meteorología e incidencias. C: Carlos V (T12-01). D: presentación y balance. Fixtures de secciones/límites NO son datos originales.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-progresion.js", "manager-patrimonio.js", "manager-reloj.js", "manager-agenda.js", "manager-eventos.js", "manager-instalaciones.js", "manager-plano.js", "manager-reputacion.js", "manager-procesion.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, E = ctx0.ManagerEconomia, P = ctx0.ManagerProcesion, REG = P.REGISTRO;
const copia = x => JSON.parse(JSON.stringify(x));
const REC = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/procesion/recorrido-repositorio.json"), "utf8"));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-pro-" + String(++n).padStart(6, "0"); })();
const nuevo = caja => { const e = X.estadoNuevo({ careerId: "carrera-pro-01", gameDate: "2027-03-20", semilla: 5, catalogoVersion: "prueba-pro", fondos: { caja: caja === undefined ? 700000 : caja } }); e.acciones = { disponibles: 5 }; return X.sellar(e); };
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c);
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo + " " + r.mensaje}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
const nrm = s => { const x = copia(s); x.revision = 0; x.operaciones = {}; x.libro.movimientos.forEach(m => { delete m.operationId; delete m.id; }); delete x.checksum; return JSON.stringify(x); };
const SEC = [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: 600 }, { id: "hachones", tipo: "hachones", largo: 80, cabeza: 500 }, { id: "cofrades", tipo: "cofrades", largo: 100, cabeza: 380 }, { id: "ecce-homo", tipo: "ecce-homo", largo: 40, cabeza: 250 }, { id: "clemencia", tipo: "clemencia", largo: 40, cabeza: 170 }, { id: "banda", tipo: "banda", largo: 60, cabeza: 60 }];
const LIM = { separacionMin: 10, separacionMax: 150, avanceMax: 100 };
const INI = { recorrido: REC, secciones: SEC, limites: LIM, jornada: "2027-03-25", inicio: { fecha: "2027-03-25", minuto: 1260 } };
const listo = (o) => bien(nuevo(), "iniciar-procesion", Object.assign({}, INI, o || {}));
const marcha = () => bien(listo(), "iniciar-marcha", {});

prueba("PRO-A01", "Grafo de siete tramos de referencia: geometría del repositorio intacta, puente de ida y vuelta distintos, capilla como punto, discrepancias registradas", () => {
  const g = P.crearGrafo(REC); ok(g.aristas.length === 7 && g.aristas.map(a => a.ref).join() === "1,2,3,4,5,6,7" && g.aristas.map(a => a.id).join() === P.ORDEN_ARISTAS.join() && g.gps === false && g.unidad === "plano", "siete aristas de referencia, plano no GPS");
  ok(g.aristas[0].longitud === 0 && g.aristas[0].puntos.length === 1 && P.posicion(g, 0).arista === "salida" && P.posicion(g, 0).x === 344, "la capilla es un punto: sin división por longitud cero");
  ok(g.aristas.every((a, i) => i === 0 || a.inicio === g.aristas[i - 1].inicio + g.aristas[i - 1].longitud) && g.longitud === g.aristas.reduce((s, a) => s + a.longitud, 0), "distancias acumuladas");
  ok(JSON.stringify(g.aristas.map(a => a.puntos)) === JSON.stringify(REC.tramos.map(t => t.puntos)), "polilíneas del repositorio sin modificar"); ok(g.aristas[1].id !== g.aristas[6].id && g.aristas[1].puntos[0][0] === g.aristas[6].puntos[17][0], "puente de ida y de vuelta son aristas lógicas distintas con las mismas coordenadas");
  ok(P.DISCREPANCIAS.some(d => d.arista === "marina" && d.estado === "sin_comprobar_mapa") && P.DISCREPANCIAS.some(d => d.estado === "cotejo_pendiente"), "discrepancias y cotejo pendiente registrados");
  const m = P.posicion(g, g.aristas[1].inicio + Math.round(g.aristas[1].longitud / 2)); ok(m.arista === "puente-ida" && m.x > 295 && m.x < 344 && m.y > 292 && m.y < 1222 && m.rumbo >= 170 && m.rumbo <= 190, "posición interpolada y rumbo hacia el sur"); const fin = P.posicion(g, g.longitud); ok(fin.arista === "puente-vuelta" && fin.x === 344 && fin.y === 292, "fin en la capilla"); ok(P.posicion(g, -5).x === 344 && P.posicion(g, 1e9).y === 292, "acotado");
  ok(P.crearGrafo({ tramos: REC.tramos.slice(1) }) === null && P.crearGrafo(null) === null, "recorrido incompleto rechazado"); const roto = copia(REC); roto.tramos[3].puntos[0] = [1, 1]; ok(P.crearGrafo(roto) === null, "discontinuidad rechazada"); const orden = copia(REC); orden.tramos.splice(2, 0, orden.tramos.splice(3, 1)[0]); ok(P.crearGrafo(orden) === null, "orden de tramos alterado rechazado");
  const e = nuevo(); mal(e, "iniciar-procesion", Object.assign({}, INI, { recorrido: roto }), "recorrido_invalido"); mal(e, "avanzar", { todos: 10 }, "procesion_no_iniciada"); const l = listo(); ok(l.procesion.estado === "listo" && l.procesion.ordenVerificado === false && l.procesion.discrepancias.length === 4 && X.validarEstado(l).length === 0 && X.validarEstado(nuevo()).length === 0, "iniciada; orden NO verificado; válida"); mal(l, "iniciar-procesion", INI, "procesion_iniciada");
});

prueba("PRO-A02", "T12-02 Secciones en distancias distintas: cada icono su posición, sin adelantar ni solapar; separación y ritmo en el motor", () => {
  const e = marcha(), pos = P.posiciones(e); ok(new Set(pos.map(p => p.cabeza)).size === 6 && new Set(pos.map(p => p.x + "," + p.y)).size === 6, "seis posiciones independientes, no agrupadas en un punto"); ok(pos[0].tipo === "cruz-guia" && pos.map(p => p.id).join() === "cruz,hachones,cofrades,ecce-homo,clemencia,banda", "orden conservado (no oficial)");
  const a = bien(e, "avanzar", { todos: 50 }); ok(P.posiciones(a).every((p, i) => p.cabeza === pos[i].cabeza + 50) && a.procesion.secciones[0].cabeza === 650, "avance común conserva separaciones");
  const b = bien(e, "avanzar", { avances: { cruz: 60, hachones: 40, cofrades: 30 } }); ok(b.procesion.secciones[0].cabeza === 660 && b.procesion.secciones[1].cabeza === 540 && b.procesion.secciones[3].cabeza === 250, "avance por sección");
  mal(e, "avanzar", { avances: { hachones: 100 } }, "adelantamiento"); mal(e, "avanzar", { avances: { cofrades: 31 } }, "separacion_minima"); bien(e, "avanzar", { avances: { cofrades: 30 } }); mal(e, "avanzar", { avances: { banda: 100 } }, "solapamiento");
  mal(e, "avanzar", { avances: { cofrades: 60 } }, "solapamiento"); mal(e, "avanzar", { avances: { cruz: 100 } }, "separacion_maxima"); mal(e, "avanzar", { todos: 101 }, "avance_excesivo"); mal(e, "avanzar", { todos: 0 }, "avance_invalido"); mal(e, "avanzar", { todos: 5, avances: { cruz: 1 } }, "avance_invalido"); mal(e, "avanzar", { avances: { nadie: 1 } }, "seccion_inexistente"); mal(e, "avanzar", { avances: { cruz: -1 } }, "avance_invalido");
  mal(listo(), "avanzar", { todos: 5 }, "transicion_invalida"); ok(a.libro.fondos.caja === 700000 && a.acciones.disponibles === 5 && a.libro.movimientos.length === 0, "sin dinero/acciones/XP");
  const k = cmd(e, "avanzar", { todos: 50 }), x = X.ejecutar(e, k, REG), y = X.ejecutar(x.estado, k, REG); ok(y.repetida && y.estado.procesion.secciones[0].cabeza === 650, "doble clic: un solo avance"); ok(nrm(bien(e, "avanzar", { todos: 50 })) === nrm(a), "determinista");
  const g = e.procesion.grafo; let s = e; for (let i = 0; i < 9; i++) s = bien(s, "avanzar", { todos: 100 }); ok(s.procesion.secciones[0].cabeza === 1500 && P.posiciones(s)[0].arista !== "salida", "avanza por varios tramos"); mal(bien(listo({ secciones: SEC.map(x => Object.assign({}, x, { cabeza: x.id === "cruz" ? g.longitud : x.cabeza - 0 })) }), "iniciar-marcha", {}), "avanzar", { avances: { cruz: 1 } }, "fuera_de_ruta");
  mal(nuevo(), "iniciar-procesion", Object.assign({}, INI, { secciones: [SEC[1], SEC[0]] }), "adelantamiento"); mal(nuevo(), "iniciar-procesion", Object.assign({}, INI, { secciones: [SEC[0], Object.assign({}, SEC[1], { id: "cruz" })] }), "secciones_invalidas"); mal(nuevo(), "iniciar-procesion", Object.assign({}, INI, { limites: { separacionMin: 5, separacionMax: 2, avanceMax: 10 } }), "limites_invalidos");
});

prueba("PRO-A03", "Estados con transiciones explícitas; T12-03 terminal: reabrir no reinicia, solo balance", () => {
  let e = listo(); mal(e, "pausar", {}, "transicion_invalida"); mal(e, "finalizar", {}, "transicion_invalida"); e = bien(e, "iniciar-marcha", {}); mal(e, "iniciar-marcha", {}, "transicion_invalida"); const p = bien(e, "pausar", {}); mal(p, "avanzar", { todos: 10 }, "transicion_invalida"); const r = bien(p, "reanudar", {}); ok(r.procesion.estado === "en-marcha", "pausa y reanudación");
  const m = bien(e, "entrar-maniobra", {}); mal(m, "avanzar", { todos: 10 }, "transicion_invalida"); mal(m, "pausar", {}, "transicion_invalida"); ok(bien(m, "salir-maniobra", {}).procesion.estado === "en-marcha", "maniobra");
  mal(e, "iniciar-retorno", {}, "no_en_puerta"); const g = e.procesion.grafo, pv = g.aristas[6].inicio; let s = bien(listo({ secciones: SEC.map((x, i) => Object.assign({}, x, { cabeza: pv + 20 + (SEC.length - i) * 120 })) }), "iniciar-marcha", {}); s = bien(s, "iniciar-retorno", {}); ok(s.procesion.estado === "retorno", "retorno con la cabeza en el puente de vuelta"); mal(s, "finalizar", {}, "no_en_capilla");
  const f0 = listo({ secciones: [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: g.longitud - 100 }] }); let f = bien(bien(f0, "iniciar-marcha", {}), "iniciar-retorno", {}); f = bien(f, "avanzar", { todos: 100 }); f = bien(f, "finalizar", {}); ok(f.procesion.estado === "finalizado" && X.validarEstado(f).length === 0, "finalizada");
  const susp = bien(marcha(), "suspender", {}); ok(susp.procesion.estado === "suspendido" && bien(listo(), "suspender", {}).procesion.estado === "suspendido", "suspender desde listo o en marcha");
  for (const t of [f, susp]) { const r1 = mal(t, "reabrir-procesion", {}, "procesion_terminal"); for (const [c, d] of [["iniciar-marcha", {}], ["avanzar", { todos: 5 }], ["reanudar", {}], ["suspender", {}], ["avanzar-reloj", { minutos: 5 }]]) mal(t, c, d, "procesion_terminal"); ok(X.validarEstado(t).length === 0 && P.balance(t) === null, "terminal intacta; sin balance aún"); }
  mal(listo(), "reabrir-procesion", {}, "transicion_invalida"); mal(nuevo(), "reabrir-procesion", {}, "procesion_no_iniciada"); ok(bien(marcha(), "suspender", {}).libro.fondos.caja === 700000, "suspensión sin coste");
  const roto = copia(f); roto.procesion.secciones[0].cabeza = 5; ok(X.validarEstado(X.sellar(roto)).length > 0, "finalizada sin llegar ⇒ inválida");
});

prueba("PRO-A04", "T12-04 Medianoche: 25 mar 23:59 + 2 min = 26 mar 00:01, misma jornada procesional; guardado, determinismo, ES/GL y sin relevos", () => {
  const e = listo({ inicio: { fecha: "2027-03-25", minuto: 1439 } }); const a = bien(e, "avanzar-reloj", { minutos: 2 }); ok(a.procesion.reloj.fecha === "2027-03-26" && a.procesion.reloj.minuto === 1 && a.procesion.jornada === "2027-03-25", "cruza la medianoche en la misma jornada");
  const b = bien(a, "avanzar-reloj", { minutos: 240 }); ok(b.procesion.reloj.minuto === 241 && b.procesion.reloj.fecha === "2027-03-26", "sigue en el día 26"); const c = bien(listo({ inicio: { fecha: "2027-03-31", minuto: 1430 } , jornada: "2027-03-31" }), "avanzar-reloj", { minutos: 20 }); ok(c.procesion.reloj.fecha === "2027-04-01" && c.procesion.reloj.minuto === 10, "cambio de mes");
  mal(e, "avanzar-reloj", { minutos: 0 }, "minutos_invalidos"); mal(e, "avanzar-reloj", { minutos: 241 }, "minutos_invalidos"); mal(e, "avanzar-reloj", { minutos: 1.5 }, "minutos_invalidos"); mal(nuevo(), "iniciar-procesion", Object.assign({}, INI, { inicio: { fecha: "2027-03-27", minuto: 0 } }), "jornada_invalida"); mal(nuevo(), "iniciar-procesion", Object.assign({}, INI, { inicio: { fecha: "2027-03-25", minuto: 1440 } }), "jornada_invalida"); ok(listo({ inicio: { fecha: "2027-03-26", minuto: 30 } }).procesion.reloj.fecha === "2027-03-26", "inicio ya tras medianoche permitido");
  ok(a.calendario.gameDate === "2027-03-20" && a.libro.fondos.caja === 700000 && a.acciones.disponibles === 5, "el reloj procesional no mueve el calendario, dinero ni acciones"); const k = cmd(e, "avanzar-reloj", { minutos: 2 }), x = X.ejecutar(e, k, REG), y = X.ejecutar(x.estado, k, REG); ok(y.repetida && y.estado.procesion.reloj.minuto === 1, "doble clic: una vez");
  const js = JSON.parse(JSON.stringify(a)); ok(X.validarEstado(js).length === 0 && X.sellar(js).checksum === a.checksum, "guardado/carga"); const roto = copia(a); roto.procesion.reloj = { fecha: "2027-03-24", minuto: 5 }; ok(X.validarEstado(X.sellar(roto)).length > 0, "reloj anterior al inicio ⇒ inválido"); ok(nrm(bien(e, "avanzar-reloj", { minutos: 2 })) === nrm(a), "determinista");
  ok(Object.values(P.MENSAJES).every(m => m.es && m.gl), "ES/GL"); const todo = JSON.stringify([Object.keys(P.COMANDOS), P.MENSAJES, a.procesion]); ok(!/relevo/i.test(todo), "no existen relevos de llevadores"); ok(!JSON.stringify(a.procesion).match(/"gps":true/), "plano esquemático");
});
/*@@TESTS*/
console.log(`\n${total - fallos}/${total} pruebas correctas`); process.exit(fallos ? 1 : 0);
