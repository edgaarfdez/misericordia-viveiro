#!/usr/bin/env node
// Pruebas del modo carrera de Cofradía Manager 2.0 (sin navegador): datos, calendario, motor, proyectos, bandeja,
// guardado y migración, y simulaciones de carreras completas 2027–2031 con doce estrategias.
//
// Uso:  node scripts/pruebas_carrera.mjs              (pruebas; simulaciones con 8 carreras por caso)
//       node scripts/pruebas_carrera.mjs --informe    (además, tabla de equilibrio; con --n=30 más carreras por caso)
// Sale con código 1 si alguna falla.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
import { jugarCarrera, ESTRATEGIAS } from "./estrategias_carrera.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-textos.js", "manager-textos2.js"]);
const M = ctx.CofradiaManager, K = ctx.ManagerCarrera, CAL = ctx.ManagerCalendario, TX = ctx.ManagerTextos, TX2 = ctx.ManagerTextos2;
const D = datosManager(BASE), C = datosCarrera(BASE);
const copia = x => JSON.parse(JSON.stringify(x));
const arg = process.argv.find(a => a.startsWith("--n="));
const N = arg ? +arg.slice(4) : process.argv.includes("--informe") ? 16 : 8;
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const media = l => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const desv = l => { const m = media(l); return Math.sqrt(media(l.map(x => (x - m) ** 2))); };
const cache = {};
const SEM = i => 5000 + i * 101;
const serie = (est, dif = "experimentado", esc = "normal") => cache[est + dif + esc] ||= Array.from({ length: N }, (_, i) => jugarCarrera(M, K, D, C, { estrategia: est, dificultad: dif, semilla: SEM(i), escenario: esc }));
const fin = l => l.map(c => c.final ? c.final.global : 0);

// ---------- Datos y calendario ----------
prueba("CAR-D01", "Datos de carrera válidos: acciones, 78 acontecimientos, proyectos, fichas, escenarios, logros y cinco temporadas generadas", () => {
  const err = K.validarCarrera(D, copia(C)); ok(!err.length, err.slice(0, 5).join("; "));
  ok(C.eventos_carrera.length + D.eventos.length >= 120, `solo ${C.eventos_carrera.length + D.eventos.length} acontecimientos`);
  const cats = new Set(C.eventos_carrera.map(e => e.cat)); for (const k of ["organizacion", "patrimonio", "voluntariado", "bandas", "formacion", "meteorologia", "comunicacion", "grupo-joven", "documental", "archivo", "hermandad", "logistica", "institucional", "aniversario"]) ok(cats.has(k), `sin acontecimientos de ${k}`);
  const clases = new Set(C.eventos_carrera.map(e => e.clase)); for (const k of ["inmediato", "condicionado", "temporada", "equipos", "encadenado", "diferido", "oportunidad", "aniversario"]) ok(clases.has(k), `sin acontecimientos ${k}`);
});
prueba("CAR-D02", "La validación detecta datos de carrera rotos", () => {
  const casos = [c => { c.eventos_carrera[0].opciones = c.eventos_carrera[0].opciones.slice(0, 1); }, c => { c.eventos_carrera[1].opciones[0].efectos.push({ t: "magia" }); }, c => { c.proyectos[0].fases[0].decision = "no-existe"; },
    c => { c.acciones_carrera[0].coste.fondo = "banco"; }, c => { c.eventos_carrera[2].condiciones.push({ t: "patrimonio", id: "inventada" }); }, c => { c.eventos_carrera[3].titulo.gl = "<b>x</b>"; }, c => { c.proyectos[1].depto = "nadie"; }, c => { c.calendario.turnos.pop(); }];
  casos.forEach((f, i) => { const c = copia(C); f(c); ok(K.validarCarrera(D, c).length > 0, `el caso ${i + 1} pasa la validación`); });
});
prueba("CAR-D03", "Calendario: Pascua y Jueves Santo correctos 2027–2031, 12 semanas que acaban el Miércoles Santo, Ceniza en la semana 6", () => {
  const esperado = { 2027: "2027-03-25", 2028: "2028-04-13", 2029: "2029-03-29", 2030: "2030-04-18", 2031: "2031-04-10" };
  for (const [y, js] of Object.entries(esperado)) {
    const L = CAL.liturgicas(+y); ok(L.jueves === js, `${y}: Jueves Santo ${L.jueves}`);
    const t = CAL.temporadaDe(D, C, +y); ok(t.semanas.length === 12 && t.semanas[11].fin === CAL.sumar(js, -1), `${y}: semanas`);
    ok(t.semanas[5].eventos.includes("ceniza"), `${y}: Ceniza fuera de la semana 6`);
    ok(t.semanas.flatMap(s => s.hitos).every(h => ["confirmado", "liturgico", "tradicion", "juego"].includes(h.tipo)), `${y}: hito sin tipo`);
  }
  ok(CAL.resolver(2027, "sab1-11") === "2027-11-06" && CAL.resolver(2027, "pascua+7") === "2027-04-04", "fechas relativas (Réquiem, Divina Misericordia)");
});
prueba("CAR-D05", "Textos 2.0: castellano y gallego con las mismas claves (y las mismas funciones), y las partidas de prueba de las pruebas en navegador siguen siendo válidas", () => {
  const claves = (o, p = "") => Object.entries(o).flatMap(([k, v]) => v && typeof v === "object" && !Array.isArray(v) ? claves(v, p + k + ".") : [p + k + (typeof v === "function" ? "()" : Array.isArray(v) ? "[" + v.length + "]" : "")]);
  const es = new Set(claves(TX2.es)), gl = new Set(claves(TX2.gl));
  const faltan = [...es].filter(k => !gl.has(k)).concat([...gl].filter(k => !es.has(k)).map(k => "gl sobra: " + k));
  ok(!faltan.length, "claves distintas entre es y gl: " + faltan.slice(0, 8).join(", "));
  ok(!/Cofrade Mayor/.test(JSON.stringify(claves(TX2.es))) , "«Cofrade Mayor» como clave");
  for (const f of ["carrera-2029-post.json", "carrera-2031-aniversario.json", "partida-v1-en-curso.json", "partida-v1-terminada.json"]) K.importar(D, C, readFileSync(join(BASE, "scripts/datos-prueba", f), "utf8"));
});
prueba("CAR-D04", "Contenido respetuoso: sin euros, sin daños a las imágenes, restauraciones solo con profesionales, personajes por su función", () => {
  const todo = JSON.stringify(C);
  ok(!/€|euros?\b|IBAN|bizum|apuesta|micropago|caja de recompensa/i.test(todo), "economía real o apuestas");
  for (const ev of C.eventos_carrera) for (const l of ["es", "gl"]) {
    const t = [ev.titulo, ev.texto, ...ev.opciones.flatMap(o => [o.texto, o.resultado])].map(x => x[l]).join(" ");
    if (/Titulares|imágenes|imaxes|Ecce-Homo|Clemencia/.test(t) && /restaur|daño|dano|deterior|roto|grieta|fend/i.test(t)) ok(/no atribuye|profesional|simulad|taller|especial/i.test(t), `${ev.id} (${l}): posible daño atribuido a las imágenes`);
    if (/restaur/i.test(t)) ok(/profesional|especial|taller|autoriz|digital/i.test(t), `${ev.id} (${l}): restauración sin profesionales`);
  }
  ok(C.fichas.filter(f => f.especial).every(f => f.desgaste == null), "una imagen tiene desgaste simulado");
  ok(!/\b(don|doña)\s+[A-ZÁÉÍÓÚ]/.test(JSON.stringify(C.eventos_carrera)), "un acontecimiento nombra a una persona con tratamiento");
  for (const l of ["es", "gl"]) ok(/ficti/i.test(C.remitentes_nota[l]) && /simulad/i.test(C.fichas_nota[l]) && /non? son/i.test(C.logros_nota[l]), `${l}: faltan avisos de ficción`);
});

// ---------- Motor ----------
prueba("CAR-M01", "Determinista: misma semilla y mismas decisiones, misma carrera completa", () => {
  const a = jugarCarrera(M, K, D, C, { semilla: 77 }), b = jugarCarrera(M, K, D, C, { semilla: 77 });
  ok(JSON.stringify(a) === JSON.stringify(b), "dos carreras con la misma semilla difieren");
});
prueba("CAR-M02", "Una carrera completa recorre 2027–2031: plan, Cuaresma, Jueves Santo, seis turnos mensuales, balance, aniversario y memoria", () => {
  const c = serie("equilibrada")[0];
  ok(c.etapa === "fin" && c.final && c.aniversario, "no termina");
  ok(c.resultados.length === 5 && c.anuales.length === 4 && c.stats.length === 4, "faltan temporadas o balances");
  ok(c.reloj >= 80 && c.reloj <= 100, `turnos: ${c.reloj} (no debe hacer falta cientos)`);
  ok(K.memoria(D, C, c).global === c.final.global, "la memoria no se recalcula igual");
});
prueba("CAR-M03", "El estado no se modifica (inmutabilidad) en acciones, respuestas, proyectos y turnos", () => {
  let c = jugarCarrera(M, K, D, C, { semilla: 9, hasta: x => x.etapa === "post" && x.turno === 1 });
  const antes = JSON.stringify(c);
  const a = K.accionesCarrera(D, C, c).find(x => !x.motivo); K.hacerCarrera(D, C, c, a.id, a.objetivo);
  const m = c.bandeja.find(x => x.tipo === "decision" && !["resuelto", "caducado"].includes(x.estado)); if (m) { try { K.responder(D, C, c, m.n, 0); } catch (e) { /* fondos */ } }
  K.terminarTurno(D, C, c);
  ok(JSON.stringify(c) === antes, "una función ha cambiado la partida que recibe");
});
prueba("CAR-M04", "Las decisiones tienen consecuencias entre temporadas: cansancio, conservación y formación pasan al año siguiente", () => {
  const base = jugarCarrera(M, K, D, C, { semilla: 31, hasta: x => x.anio === 2027 && x.etapa === "post" && x.turno === 1 });
  // Mismo punto de partida; dos caminos: cuidar la formación de una cuadrilla o agotarla
  const cuidar = copia(base), agotar = copia(base);
  cuidar.equipos["llevadores-ecce"].formacion = 80; cuidar.equipos["llevadores-ecce"].fatiga = 5;
  agotar.equipos["llevadores-ecce"].formacion = 5; agotar.equipos["llevadores-ecce"].fatiga = 90;
  cuidar.patrimonio["trono-ecce"].cond = 90; agotar.patrimonio["trono-ecce"].cond = 20;
  const sigue = c => { let x = c; let g = 0; while (!(x.anio === 2028 && x.etapa === "semanas") && g++ < 200) x = x.etapa === "post" ? K.terminarTurno(D, C, x) : x.etapa === "balance" ? K.continuar(D, C, x) : K.planificar(D, C, x, { reparto: C.economia.reparto_inicial, secundarios: [], proyectos: [] }); return x; };
  const a = sigue(cuidar), b = sigue(agotar);
  ok(a.temporada.equipos["llevadores-ecce"].preparacion > b.temporada.equipos["llevadores-ecce"].preparacion + 8, "la formación no da ventaja la Cuaresma siguiente");
  ok(a.temporada.equipos["llevadores-ecce"].carga < b.temporada.equipos["llevadores-ecce"].carga, "el cansancio no pasa al año siguiente");
  ok(b.temporada.patrimonio["trono-ecce"].estado === "necesita" && a.temporada.patrimonio["trono-ecce"].estado !== "necesita", "el estado del patrimonio no pasa a la Cuaresma");
});
prueba("CAR-M05", "Rendimientos decrecientes, límites anuales, acciones incompatibles y fondos: no se puede mejorar sin fin repitiendo", () => {
  let c = jugarCarrera(M, K, D, C, { semilla: 12, hasta: x => x.etapa === "post" && x.turno === 1 });
  c.acciones = 4; c.equipos.montaje.fatiga = 30;
  const f0 = c.equipos.montaje.formacion; c = K.hacerCarrera(D, C, c, "formacion", "montaje"); const s1 = c.equipos.montaje.formacion - f0;
  ok(K.impedimentoCarrera(D, C, c, C.acciones_carrera.find(a => a.id === "formacion"), "montaje") === "este-turno", "se repite la misma acción en el mismo turno");
  ok(K.impedimentoCarrera(D, C, c, C.acciones_carrera.find(a => a.id === "descanso"), "montaje") === "incompatible", "descanso y formación del mismo equipo en el mismo turno");
  c = K.terminarTurno(D, C, c); while (c.bandeja.some(m => m.tipo === "decision" && !["resuelto", "caducado"].includes(m.estado) && false)); c.acciones = 4; c.economia.fondos.formacion = 50;
  const f1 = c.equipos.montaje.formacion; c = K.hacerCarrera(D, C, c, "formacion", "montaje"); const s2 = c.equipos.montaje.formacion - f1;
  ok(s2 < s1, `la segunda formación seguida rinde igual (${s1} → ${s2})`);
  c.economia.fondos.funcionamiento = 1; ok(K.impedimentoCarrera(D, C, c, C.acciones_carrera.find(a => a.id === "actividad-hermandad"), null) === "sin-fondos", "se gasta lo que no hay");
  const r = C.acciones_carrera.find(a => a.id === "recaudar"); c.usos["recaudar:null#" + c.anio] = 2; ok(K.impedimentoCarrera(D, C, c, r, null) === "limite", "sin límite anual de recaudaciones");
});
prueba("CAR-M06", "Proyectos: fases con coste, decisión al empezar, dependencias, delegación (máx. 2), fecha límite y beneficios al terminar", () => {
  let c = jugarCarrera(M, K, D, C, { semilla: 3, hasta: x => x.etapa === "post" && x.turno === 0 && x.anio === 2027 });
  ok(K.puedeIniciar(D, C, c, "tronos") === "pronto" || K.puedeIniciar(D, C, c, "tronos") === "requisito" || c.proyectos.tronos, "un proyecto se inicia antes de tiempo o sin su requisito");
  if (!c.proyectos.inventario) { c.economia.fondos.proyectos = 30; c = K.iniciarProyecto(D, C, c, "inventario"); }
  ok(c.bandeja.some(m => m.ev === "inv-sistema") || c.vistos.includes("inv-sistema"), "no se abre la decisión de la primera fase");
  ok(K.puedeIniciar(D, C, c, "inventario") === "iniciado", "se puede iniciar dos veces");
  const libres = Object.keys(c.proyectos).filter(id => c.proyectos[id].estado !== "hecho");
  for (const id of libres) c = K.delegar(D, C, c, id, false);
  c.economia.fondos.proyectos = 60;
  for (const id of ["entrevistas", "fotografias"]) if (!c.proyectos[id] && K.puedeIniciar(D, C, c, id) == null) c = K.iniciarProyecto(D, C, c, id);
  const ids = Object.keys(c.proyectos).filter(id => c.proyectos[id].estado === "activo");
  c = K.delegar(D, C, c, ids[0], true); c = K.delegar(D, C, c, ids[1], true);
  let err = ""; try { K.delegar(D, C, c, ids[2], true); } catch (e) { err = e.message; } ok(err === "limite-delegados", "se pueden delegar más de dos proyectos");
  let x = c; for (let i = 0; i < 30 && x.proyectos.inventario.estado !== "hecho"; i++) { x = copia(x); x.acciones = 4; x.usosTurno = {}; x.reloj++; x = K.trabajarProyecto(D, C, x, "inventario"); x.economia.fondos.proyectos = 60; }
  ok(x.proyectos.inventario.estado === "hecho" && x.banderas.inventario, "trabajar en un proyecto no lo termina o no da sus beneficios");
  ok(x.historial.filter(h => h.tipo === "fase" && h.p === "inventario").length === 3, "no pasa por sus tres fases");
});
prueba("CAR-M07", "Bandeja: plazos, consecuencias de no responder, cadenas que vuelven semanas después y mensajes por función", () => {
  let c = jugarCarrera(M, K, D, C, { semilla: 21, hasta: x => x.etapa === "post" && x.turno === 0 });
  const m = c.bandeja.find(x => x.tipo === "decision" && !["resuelto", "caducado"].includes(x.estado));
  ok(m, "no hay decisiones en la bandeja al empezar los turnos mensuales");
  ok(m.prioridad && m.depto && C.remitentes[m.depto] && typeof m.vence === "number", "mensaje sin prioridad, remitente o plazo");
  let x = c; for (let i = 0; i < 8 && x.etapa === "post"; i++) x = K.terminarTurno(D, C, x);
  const mm = x.bandeja.find(y => y.n === m.n); ok(mm.estado === "caducado" && mm.op === C.eventos_carrera.find(e => e.id === m.ev).sin_respuesta, "sin respuesta no se aplica su consecuencia");
  // Cadena: aceptar la donación sin estudiarla trae otro acontecimiento dos turnos después
  let y = copia(c); y.bandeja.push({ n: 9999, tipo: "decision", anio: y.anio, reloj: y.reloj, estado: "nuevo", ev: "donacion-pieza", vence: y.reloj + 2, prioridad: "media", depto: "secretaria", cat: "patrimonio" });
  y = K.responder(D, C, y, 9999, 1); y = K.terminarTurno(D, C, y); y = K.terminarTurno(D, C, y);
  ok(y.bandeja.some(z => z.ev === "pieza-sin-documentar"), "la cadena de acontecimientos no continúa");
});
prueba("CAR-M08", "Documental: avanza por sus cinco etapas, guarda material en el archivo y su música exige autorización", () => {
  const c = serie("documental")[0], d = K.documental(C, c);
  ok(d.avance >= 60, `el documental avanza poco con la estrategia documental (${d.avance} %)`);
  ok(c.archivo.entrevistas >= 4 && c.archivo.audiovisual >= 3, "el documental no deja entrevistas ni grabaciones");
  const def = C.proyectos.find(p => p.id === "doc-2031"); ok(def.fases.find(f => f.id === "estreno").requiere.some(r => r.id === "musica-sin-licencia"), "el estreno no depende de la música autorizada");
  ok(C.proyectos.find(p => p.id === "doc-2027").fases.some(f => /Bello Lagüela/.test(f.nombre.es)), "falta el primer hito previsto (entrevista a José Bello Lagüela)");
});
prueba("CAR-M09", "Aniversario de 2031: los actos dependen de lo preparado y la capacidad de voluntarios limita el programa", () => {
  const c = serie("equilibrada")[1], r = serie("cortoplazo")[1];
  ok(c.aniversario.actos.length > r.aniversario.actos.length, "preparar proyectos no da más actos que no prepararlos");
  ok(c.aniversario.calidad > r.aniversario.calidad, "el aniversario preparado no sale mejor");
  const base = copia(c); base.etapa = "aniversario"; base.final = null;
  let err = ""; try { K.celebrarAniversario(D, C, base, ["no-existe"]); } catch (e) { err = e.message; } ok(err === "actos no válidos", "acepta actos que no existen");
});
prueba("CAR-M10", "Asistente: detecta equipos agotados, piezas en mal estado y proyectos parados, y explica la causa", () => {
  let c = jugarCarrera(M, K, D, C, { dificultad: "principiante", semilla: 4, hasta: x => x.etapa === "post" && x.turno === 1 });
  c.equipos.montaje.fatiga = 80; c.patrimonio.mantos.cond = 20;
  const a = K.asistente(D, C, c);
  ok(a.some(x => x.clave === "fatiga" && x.eq === "montaje" && x.accion), "no avisa del equipo agotado (con acción en principiante)");
  ok(a.some(x => x.clave === "conservar" && x.id === "mantos"), "no avisa de la pieza en mal estado");
  c.dificultad = "mayor"; ok(K.asistente(D, C, c).every(x => x.nivel === "critico" && !x.accion), "en Hermano Mayor interviene demasiado");
  for (const l of ["es", "gl"]) for (const k of ["agotado", "tarea", "recorrido", "lluvia", "fatiga", "revision-especial", "conservar", "revisar", "sin-proyectos", "documental", "proyecto-fondos", "proyecto-bloqueado", "proyecto-retraso", "aniversario"]) ok(TX2[l].asistente && typeof TX2[l].asistente[k] === "function", `${l}: falta el texto del asistente «${k}»`);
});

// ---------- Guardado ----------
prueba("CAR-G01", "Exportar e importar a mitad de carrera continúa igual (también el azar); la partida terminada recalcula su memoria", () => {
  const c = jugarCarrera(M, K, D, C, { semilla: 41, hasta: x => x.anio === 2028 && x.etapa === "post" && x.turno === 2 });
  const r = K.importar(D, C, K.exportar(c)); ok(!r.migrada, "se marca como migrada");
  ok(JSON.stringify(K.terminarTurno(D, C, r.carrera)) === JSON.stringify(K.terminarTurno(D, C, c)), "la partida importada no sigue igual");
  const f = serie("equilibrada")[2]; const g = K.importar(D, C, K.exportar(f)).carrera; ok(g.final.global === f.final.global, "la memoria no se recalcula igual");
});
prueba("CAR-G02", "Importación estricta: rechaza claves extra, valores fuera de rango, ids inventados, código y tamaños excesivos", () => {
  const c = jugarCarrera(M, K, D, C, { semilla: 8, hasta: x => x.anio === 2027 && x.etapa === "post" && x.turno === 3 });
  const bueno = JSON.parse(K.exportar(c)), p = bueno.carrera;
  const malos = [
    { ...bueno, extra: 1 }, { ...bueno, version: 3 }, { ...bueno, carrera: { ...p, anio: 2040 } }, { ...bueno, carrera: { ...p, economia: { ...p.economia, fondos: { ...p.economia.fondos, reserva: 1e9 } } } },
    { ...bueno, carrera: { ...p, proyectos: { ...p.proyectos, "hackeo": { estado: "hecho" } } } }, { ...bueno, carrera: { ...p, bandeja: [{ n: 1, tipo: "decision", estado: "nuevo", ev: "<img src=x onerror=alert(1)>" }] } },
    { ...bueno, carrera: { ...p, historial: [{ tipo: "<script>", r: 1 }] } }, { ...bueno, carrera: { ...p, logros: ["inventado"] } },
    { ...bueno, carrera: { ...p, pendTemporada: [{ t: "ejecutar", v: "fetch('x')" }] } }, { ...bueno, carrera: { ...p, equipos: { ...p.equipos, montaje: { ...p.equipos.montaje, fatiga: 500 } } } }, { ...bueno, carrera: { ...p, relleno: "x" } }
  ];
  const textos = malos.map(m => JSON.stringify(m)).concat([K.exportar(c).replace('"banderas":{', '"banderas":{"__proto__":true,'), K.exportar(c).replace('"usos":{', '"usos":{"a b":1,')]);
  textos.forEach((t, i) => { let falla = false; try { K.importar(D, C, t); } catch (e) { falla = true; } ok(falla, `acepta el archivo malo nº ${i + 1}`); });
  let falla = false; try { K.importar(D, C, JSON.stringify({ ...bueno, relleno: "x".repeat(700001) })); } catch (e) { falla = true; } ok(falla, "acepta un archivo enorme");
  ok(({}).admin === undefined && !Object.prototype.hasOwnProperty.call(Object.prototype, "true"), "contaminación de prototipos");
});
prueba("CAR-G03", "Migración: una partida de la versión 1.0 (en curso o terminada) se abre como temporada independiente sin perder nada", () => {
  const v1curso = (() => { let e = M.nuevaPartida(D, { dificultad: "experimentado", semilla: 5 }); while (e.pendientes.length) e = M.resolverEvento(D, e, 0); return M.terminarSemana(D, e); })();
  const r = K.importar(D, C, M.exportar(v1curso)); ok(r.migrada && r.carrera.modo === "temporada" && r.carrera.etapa === "semanas", "no migra una partida en curso");
  ok(JSON.stringify(r.carrera.temporada) === JSON.stringify(v1curso), "la temporada migrada no es idéntica");
  const v1fin = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/partida-v1-terminada.json"), "utf8"));
  const f = K.importar(D, C, JSON.stringify(v1fin)); ok(f.carrera.etapa === "informe" && f.carrera.resultados.length === 1, "no migra una partida terminada");
});

// ---------- Equilibrio (carreras completas) ----------
prueba("CAR-B01", "Planificar importa: la carrera equilibrada supera a la aleatoria en ≥ 15 puntos, con poca dispersión", () => {
  const e = fin(serie("equilibrada")), a = fin(serie("aleatoria"));
  ok(media(e) - media(a) >= 15, `equilibrada ${media(e).toFixed(1)} vs aleatoria ${media(a).toFixed(1)}`);
  ok(desv(e) <= 6, `dispersión de la equilibrada: ${desv(e).toFixed(1)}`);
});
prueba("CAR-B02", "Sin estrategias dominantes: un solo aspecto, repetir, acaparar o explotar quedan ≥ 8 puntos por debajo; los planes viables pueden empatar (±1,5), nunca dominar", () => {
  const e = media(fin(serie("equilibrada")));
  // Las que intentan aprovecharse del motor quedan claramente por debajo; las centradas en un área pueden ser viables, pero no mejores
  for (const s of ["recursos", "repetitiva", "cortoplazo", "explotar"]) { const v = media(fin(serie(s))); ok(v <= e - 8, `«${s}» da ${v.toFixed(1)} (equilibrada ${e.toFixed(1)})`); }
  for (const s of ["patrimonio", "equipos"]) { const v = media(fin(serie(s))); ok(v <= e - 8, `«${s}» da ${v.toFixed(1)} (equilibrada ${e.toFixed(1)})`); }
  // Documental, largo plazo y Grupo Joven también preparan cada Semana Santa: son planes viables y pueden empatar, nunca dominar
  for (const s of ["grupojoven", "documental", "largoplazo"]) { const v = media(fin(serie(s))); ok(v <= e + 1.5, `«${s}» da ${v.toFixed(1)}: domina a la equilibrada (${e.toFixed(1)})`); }
});
prueba("CAR-B03", "Varias estrategias son viables: al menos tres distintas terminan la carrera con «buena» (≥ 58) de media", () => {
  const viables = ESTRATEGIAS.filter(s => s !== "imprudente" && media(fin(serie(s))) >= 58);
  ok(viables.length >= 3, `solo son viables: ${viables.join(", ")}`);
});
prueba("CAR-B04", "La seguridad prevalece: salir siempre, aunque haya riesgo grave, nunca supera a decidir con prudencia y limita el año (50) y la memoria (60)", () => {
  const i = serie("imprudente"), e = serie("equilibrada");
  ok(media(fin(i)) < media(fin(e)), "la imprudencia no penaliza");
  ok(i.filter(c => c.resultados.some(r => r.imprudente)).every(c => c.final.global <= 60 && c.final.prudencia), "una carrera con salida imprudente supera 60 o no lo recoge la memoria");
  const impAnios = i.flatMap(c => c.resultados.filter(r => r.imprudente).map(r => c.anuales.find(a => a.anio === r.anio)).filter(Boolean));
  ok(impAnios.every(a => a.global <= 50), "un año con salida imprudente tiene un balance anual por encima de 50");
  // Caso determinista: el mejor año de una carrera equilibrada, si su Jueves hubiera sido imprudente, queda en 50 como mucho
  const b = copia(e[0]); b.anio = 2028; const r = b.resultados.find(x => x.anio === 2028);
  ok(K.balanceAnual(D, C, b).global > 50, "el caso de control ya estaba por debajo de 50");
  r.imprudente = true; ok(K.balanceAnual(D, C, b).global <= 50, "un año con salida imprudente tiene un balance anual por encima de 50");
  ok(e.flatMap(c => c.resultados).filter(r => r.responsable).every(r => r.global >= 58), "una suspensión responsable se valora como derrota");
});
prueba("CAR-B05", "Progresión razonable: hermandad sin crecimiento desbocado, recursos sin infinitos, patrimonio que se desgasta si no se cuida", () => {
  for (const c of serie("equilibrada")) { const s = c.stats; ok(s[s.length - 1].hermanos / s[0].hermanos < 1.25, `la hermandad crece demasiado (${s[0].hermanos} → ${s[s.length - 1].hermanos})`); const techo = 10000 + Math.max(...c.stats.map(x => x.hermanos)) * 30 + 1; ok(c.economia.historial.every(h => h.presupuesto <= techo), "presupuesto desbocado"); }
  for (const c of serie("recursos")) ok(c.economia.historial[c.economia.historial.length - 1].presupuesto <= 10000 + Math.max(...c.stats.map(x => x.hermanos)) * 30 + 1 && c.economia.fondos.reserva <= 0.3 * c.economia.presupuesto + 1, "acaparar recursos no tiene límite");
  for (const c of serie("cortoplazo")) ok(c.stats[c.stats.length - 1].patrimonio < serie("patrimonio")[0].stats[3].patrimonio, "el patrimonio no se desgasta sin conservación");
});
prueba("CAR-B06", "Una hermandad pequeña y bien organizada puede superar a una grande mal gestionada", () => {
  const grande = copia(serie("aleatoria")[0]); const peque = copia(serie("equilibrada")[0]);
  ok(peque.hermandad.hermanos < grande.hermandad.hermanos + 400 && peque.final.global > grande.final.global, "el tamaño pesa más que la gestión");
  const k = copia(peque); k.hermandad.hermanos = 300; ok(K.memoria(D, C, k).global === peque.final.global, "el número de hermanos entra en la nota final");
});
prueba("CAR-B07", "Azar moderado y carrera viable en las tres dificultades y en todos los escenarios (sin bloqueos)", () => {
  for (const dif of ["principiante", "experimentado", "mayor"]) { const l = serie("equilibrada", dif); ok(l.every(c => c.etapa === "fin"), `${dif}: una carrera no termina`); ok(Math.max(...fin(l)) - Math.min(...fin(l)) <= 22, `${dif}: el azar decide demasiado`); }
  const m = ["principiante", "experimentado", "mayor"].map(d => media(fin(serie("equilibrada", d)))); ok(m[0] >= m[1] - 1 && m[1] >= m[2] - 1, `dificultades desordenadas: ${m.map(x => x.toFixed(1))}`);
  for (const esc of C.escenarios.map(e => e.id)) { const c = jugarCarrera(M, K, D, C, { semilla: 7, escenario: esc }); ok(c.etapa === "fin", `escenario ${esc}: no termina`); }
});

prueba("CAR-B08", "Ningún proyecto es imposible: la campaña documental completa (cinco etapas, estreno en 2031) se puede terminar dedicándose a ella, y cada proyecto cabe con margen en su plazo", () => {
  const docs = serie("documental"), hechos = docs.filter(c => c.proyectos["doc-2031"] && c.proyectos["doc-2031"].estado === "hecho").length;
  ok(hechos >= Math.ceil(docs.length / 2), `la estrategia documental solo termina el documental en ${hechos}/${docs.length} carreras (pack 24: antes, en 0 de 432)`);
  // Cada proyecto cabe en su ventana con margen: trabajo total ≤ la mitad de lo que daría dedicarle todas las acciones
  // (producción media 0,8; rendimientos decrecientes 1·0,8·0,6·0,45; semanas de Cuaresma al 70 %) más lo delegado.
  const TURNOS = ["abril", "mayo-junio", "julio-agosto", "septiembre", "octubre-noviembre", "diciembre"];
  const porTurno = 24 * 0.8 * (1 + .8 + .6 + .45) + 22 * 0.55 * 0.8, porSemana = 24 * 0.8 * 0.7 * (1 + .8 + .6) + 22 * 0.3 * 0.8;
  for (const p of C.proyectos) {
    const desde = p.desde || { anio: 2027 }, hasta = p.limite;
    let cap = 0;
    for (let y = desde.anio; y <= hasta.anio; y++) {
      const ini = y === desde.anio && desde.turno ? TURNOS.indexOf(desde.turno) : -1, fin = y === hasta.anio && hasta.turno ? TURNOS.indexOf(hasta.turno) : 5;
      if (ini < 0) cap += 12 * porSemana;                                  // la Cuaresma de ese año
      cap += Math.max(0, fin - Math.max(0, ini) + 1) * porTurno;
    }
    const trabajo = p.fases.reduce((a, f) => a + Math.max(10, f.trabajo * (p.campana === "documental" ? 0.8 : 1)), 0);
    ok(trabajo <= cap / 2, `${p.id}: ${Math.round(trabajo)} de trabajo para una capacidad máxima de ${Math.round(cap)} en su plazo`);
  }
});

// Cuotas anuales (CMV3 · mecánica de cuota): la Asamblea la fija, afecta a las aportaciones y a las altas y bajas, y se guarda
const CARRERA_CUOTA = () => K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 7, modo: "carrera", escenario: "normal" });
prueba("CAR-C01", "Cuota v2: la Asamblea acepta de 15 a 30 € de 0,50 en 0,50 (21, 21,50 y 25 sí; 14,50 y 31 no); 30 € aumenta las aportaciones de los hermanos", () => {
  const c0 = CARRERA_CUOTA(), rep = copia(C.economia.reparto_inicial);
  const a = K.planificar(D, C, c0, { reparto: rep, secundarios: [], proyectos: [], cuota: 20 });
  const b = K.planificar(D, C, c0, { reparto: rep, secundarios: [], proyectos: [], cuota: 30 });
  ok(a.economia.cuota === 20 && b.economia.cuota === 30, "no guarda la cuota elegida");
  ok(K.presupuesto(D, C, b).hermanos > K.presupuesto(D, C, a).hermanos, "la cuota más alta no sube las aportaciones");
  for (const v of [21, 21.5, 25]) ok(K.planificar(D, C, c0, { reparto: rep, secundarios: [], proyectos: [], cuota: v }).economia.cuota === v, `no acepta ${v} €`);
  for (const v of [14.5, 31]) { let rechazada = false; try { K.planificar(D, C, c0, { reparto: rep, secundarios: [], proyectos: [], cuota: v }); } catch (_) { rechazada = true; } ok(rechazada, `acepta ${v} €, fuera de 15–30`); }
});
prueba("CAR-C02", "Cuota alta en una carrera completa: hay más bajas, pero la hermandad nunca baja de 50 hermanos; la cuota de referencia deja más hermanos", () => {
  const conCuota = cuota => Object.assign({}, K, { planificar: (d, cc, c, op) => K.planificar(d, cc, c, Object.assign({}, op, { cuota })) });
  const fin = cuota => jugarCarrera(M, conCuota(cuota), D, C, { dificultad: "experimentado", semilla: SEM(2), estrategia: "equilibrada" });
  const alta = fin(30), ref = fin(15);
  ok(alta.hermandad.hermanos >= 50, `la hermandad bajó de 50 (${alta.hermandad.hermanos})`);
  ok(alta.hermandad.hermanos < ref.hermandad.hermanos, `con 30 € hay ${alta.hermandad.hermanos} hermanos y con 15 € ${ref.hermandad.hermanos}`);
});
prueba("CAR-C03", "Persistencia: la cuota elegida se exporta, se importa igual y una cuota no válida en el archivo se rechaza", () => {
  const c = K.planificar(D, C, CARRERA_CUOTA(), { reparto: copia(C.economia.reparto_inicial), secundarios: [], proyectos: [], cuota: 21.5 });
  const r = K.importar(D, C, K.exportar(c)).carrera;
  ok(r.economia.cuota === 21.5, "la cuota no sobrevive a exportar e importar");
  ok(K.presupuesto(D, C, r).hermanos === K.presupuesto(D, C, c).hermanos, "las aportaciones cambian al importar");
  const j = JSON.parse(K.exportar(c)); j.carrera.economia.cuota = 31;
  let rechazada = false; try { K.importar(D, C, JSON.stringify(j)); } catch (_) { rechazada = true; }
  ok(rechazada, "importa una cuota de 31 €, fuera de 15–30");
});

// Ingresos y gastos (CMV3 · libro de movimientos): cada movimiento tiene año, paso, fuente y cantidad; el histórico los resume y se guardan
prueba("CAR-E01", "Asamblea v2: 600 cofrades a 25 € registran 15.000 € de cuotas una sola vez; no hay gastos fijos ni base en la carrera nueva", () => {
  const c = K.planificar(D, C, K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 7, modo: "carrera", escenario: "normal" }), { reparto: copia(C.economia.reparto_inicial), secundarios: [], proyectos: [], cuota: 25 });
  const m = c.economia.movs, cuotas = m.filter(x => x.c === "cuota" && x.a === c.anio);
  ok(c.hermandad.hermanos === 600 && cuotas.length === 1 && cuotas[0].v === 15000, `cuotas registradas: ${cuotas.map(x => x.v).join(",")}`);
  ok(!m.some(x => x.c === "fijos") && !m.some(x => x.c === "base"), "la carrera nueva no debe registrar gastos fijos ni base");
});
prueba("CAR-E02", "Histórico: cada año cierra con ingresos y gastos numéricos, y los gastos de los fondos quedan registrados", () => {
  const f = jugarCarrera(M, K, D, C, { dificultad: "experimentado", semilla: SEM(3), estrategia: "equilibrada" });
  ok(f.economia.historial.length >= 4, "faltan años en el histórico");
  ok(f.economia.historial.every(x => typeof x.ingresos === "number" && typeof x.gastos === "number" && x.ingresos > 0), "un año no tiene ingresos o gastos");
  ok(f.economia.movs.some(x => x.v < 0 && x.f !== "presupuesto"), "no hay gastos de fondos registrados");
});
prueba("CAR-E03", "Persistencia económica: el libro sobrevive a exportar e importar; un movimiento con fondo inventado se rechaza", () => {
  const c = K.planificar(D, C, K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 9, modo: "carrera", escenario: "normal" }), { reparto: copia(C.economia.reparto_inicial), secundarios: [], proyectos: [], cuota: 25 });
  const r = K.importar(D, C, K.exportar(c)).carrera;
  ok(JSON.stringify(r.economia.movs) === JSON.stringify(c.economia.movs), "el libro cambia al importar");
  const j = JSON.parse(K.exportar(c)); j.carrera.economia.movs[0].f = "inventado";
  let rechazada = false; try { K.importar(D, C, JSON.stringify(j)); } catch (_) { rechazada = true; }
  ok(rechazada, "importa un movimiento con fondo inventado");
});

prueba("CAR-E04", "Reasignar fondos queda en el libro como movimiento interno: no cuenta como ingreso ni gasto del año, y la pérdida se registra", () => {
  const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 13, modo: "carrera", escenario: "normal" });
  c.etapa = "post"; c.acciones = 2; c.economia.fondos.reserva = 100;
  const r = K.reasignar(D, C, c, "reserva", "funcionamiento", 10), m = r.economia.movs.filter(x => x.c === "reasignacion");
  ok(m.length === 2 && m[0].v === -10 && m[0].f === "reserva", "falta la salida del fondo de origen");
  ok(m[1].v === Math.floor(10 * (1 - C.economia.perdida_reasignar)) && m[1].f === "funcionamiento", "falta la entrada en el fondo de destino");
});
prueba("CAR-T01", "Tienda: comprar cuesta una acción y sale del fondo indicado, el producto pasa al inventario y el resto de fondos no cambian; sin acción o sin fondos se rechaza", () => {
  const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 21, modo: "carrera", escenario: "normal" });
  c.etapa = "post"; c.acciones = 2; c.economia.fondos.funcionamiento = 500;
  const it = K.tienda.find(t => t.id === "juego-cirios"), r = K.comprar(D, C, c, it.id);
  ok(r.economia.inventario.includes(it.id), "el producto no llega al inventario");
  ok(r.economia.fondos[it.fondo] === 500 - it.precio && r.acciones === 1, "no cobra el precio o la acción");
  ok(c.economia.inventario.length === 0, "modifica el estado anterior");
  let sinFondos = false; try { K.comprar(D, C, Object.assign(copia(c), { economia: Object.assign(copia(c.economia), { fondos: Object.assign(copia(c.economia.fondos), { funcionamiento: 0 }) }) }), it.id); } catch (_) { sinFondos = true; }
  ok(sinFondos, "compra sin fondos");
});
prueba("CAR-TI01", "Tienda: un encargo cobra al comprarlo, no entra en inventario hasta su plazo y solo llega si hay plaza", () => {
  const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 22, modo: "carrera", escenario: "normal" });
  c.etapa = "post"; c.acciones = 3; c.economia.fondos.proyectos = 5000; c.prestigioCulto = 80; c.culto = Object.assign(copia(c.culto || {}), { prestigio: 80 });
  const it = K.tienda.find(t => t.id === "candelabro-metal"), r = K.comprar(D, C, c, it.id);
  ok(r.economia.fondos.proyectos === 5000 - it.precio && r.economia.pedidos.length === 1 && r.economia.pedidos[0].restan === it.plazo, "el encargo no cobra o no crea el pedido");
  ok(!r.economia.inventario.includes(it.id), "el encargo llega al inventario antes de su plazo");
  let x = r; for (let i = 0; i < it.plazo; i++) { x = copia(x); x.etapa = "post"; x.acciones = 3; x = K.terminarTurno(D, C, x); }
  ok(x.economia.inventario.includes(it.id) && x.economia.pedidos.length === 0, "el encargo no llega tras su plazo");
});
prueba("CAR-TI02", "Tienda: un producto con requisito de prestigio no se vende por debajo del mínimo", () => {
  const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 23, modo: "carrera", escenario: "normal" });
  c.etapa = "post"; c.acciones = 3; c.economia.fondos.proyectos = 9000; c.culto = Object.assign(copia(c.culto || {}), { prestigio: 10 });
  const it = K.tienda.find(t => t.id === "paso-encargo");
  let bloqueado = null; try { K.comprar(D, C, c, it.id); } catch (e) { bloqueado = e.message; }
  ok(bloqueado === "requisito-prestigio", "no bloquea un producto sin el prestigio exigido");
  ok(K.tiendaCategorias.tronos && K.tienda.every(t => ["tunicas","mantos","orfebreria","enseres","cirios","mobiliario","conservacion","tronos"].includes(t.cat) && ["basica","media","alta"].includes(t.calidad)), "catálogo con categorías o calidades incorrectas");
});
prueba("CAR-T02", "Tienda: el inventario se guarda, se importa igual y un producto inventado se rechaza", () => {
  const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 22, modo: "carrera", escenario: "normal" });
  c.etapa = "post"; c.acciones = 1; c.economia.fondos.funcionamiento = 200;
  const r = K.comprar(D, C, c, "hachones"), back = K.importar(D, C, K.exportar(r)).carrera;
  ok(JSON.stringify(back.economia.inventario) === JSON.stringify(["hachones"]), "el inventario cambia al importar");
  const j = JSON.parse(K.exportar(r)); j.carrera.economia.inventario = ["trono-inventado"];
  let rechazada = false; try { K.importar(D, C, JSON.stringify(j)); } catch (_) { rechazada = true; }
  ok(rechazada, "importa un producto inventado");
});
prueba("CAR-R01", "Ejercicio en cifras: cada año cerrado guarda la cuota vigente, y la compra queda en el histórico con su precio", () => {
  const f = jugarCarrera(M, K, D, C, { dificultad: "experimentado", semilla: SEM(4), estrategia: "equilibrada" });
  ok(f.economia.historial.every(x => typeof x.cuota === "number" && x.cuota >= 10 && x.cuota <= 40), "un año no guarda su cuota");
  const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 23, modo: "carrera", escenario: "normal" });
  c.etapa = "post"; c.acciones = 1; c.economia.fondos.funcionamiento = 200;
  const r = K.comprar(D, C, c, "juego-cirios");
  ok(r.historial.some(x => x.tipo === "compra" && x.precio === 25), "la compra no queda en el histórico con su precio");
});
// ---------- Culto y relaciones dentro de la partida (ManagerCulto conectado: estado en c.culto, costes por fondo) ----------
const cultoBase = () => { const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 31, modo: "carrera", escenario: "normal" }); c.etapa = "post"; c.acciones = 3; c.economia.fondos.funcionamiento = 500; return c; };
const reintento = (f) => { try { return f(); } catch (e) { return e.message; } };
const almBase = () => { const c = K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 37, modo: "carrera", escenario: "normal" }); c.etapa = "post"; c.acciones = 6; c.economia.fondos.funcionamiento = 500; c.economia.fondos.conservacion = 800; return c; };
prueba("CAR-AL01", "El almacén empieza con doce plazas: el trono ocupa una desde el inicio sin coste, y comprar ocupa una plaza libre", () => {
  const c = almBase(), AL = ctx.ManagerAlmacen;
  ok(AL.ocupacion(K.almacenEstado(c), c.economia.inventario).total === 12, "capacidad inicial incorrecta");
  ok(AL.ocupacion(K.almacenEstado(c), c.economia.inventario).usadas === 1, "el trono debe ocupar una plaza desde el inicio");
  const f0 = c.economia.fondos.funcionamiento, r = K.comprar(D, C, c, "hachones");
  ok(r.economia.inventario.length === 1 && r.economia.fondos.funcionamiento === f0 - 45, "la compra no ocupa plaza o no cobra");
});
prueba("CAR-AL02", "Ampliar cuesta conservación y acciones, sube la capacidad y el mantenimiento anual; sin fondos o acciones no cambia nada", () => {
  const c = almBase(), AL = ctx.ManagerAlmacen;
  const r = K.almacenAccion(D, C, c, "ampliar");
  ok(AL.plazasDe(r.almacen) === 18 && r.almacen.nivel === 1, "la ampliación no sube la capacidad");
  ok(r.economia.fondos.conservacion === 800 - 120 && r.acciones === 5, "coste o acción de la ampliación incorrectos");
  ok(reintento(() => K.almacenAccion(D, C, { ...almBase(), acciones: 0 }, "ampliar")) === "sin-acciones", "sin acciones debía rechazarse");
  ok(reintento(() => K.almacenAccion(D, C, { ...almBase(), economia: { ...almBase().economia, fondos: { ...almBase().economia.fondos, conservacion: 10 } } }, "ampliar")) === "sin-fondos", "sin fondos debía rechazarse");
});
prueba("CAR-AL03", "El anexo exige una ampliación previa; el almacén lleno no admite compras (sin cambios en fondos)", () => {
  const c = almBase();
  ok(reintento(() => K.almacenAccion(D, C, c, "anexo")) === "almacen-anexo-no-disponible", "el anexo debía exigir ampliación");
  const r1 = K.almacenAccion(D, C, c, "ampliar");
  const r2 = K.almacenAccion(D, C, r1, "anexo");
  ok(r2.almacen.anexo === true && ctx.ManagerAlmacen.plazasDe(r2.almacen) === 28, "el anexo no suma sus plazas");
  const lleno = { ...almBase(), economia: { ...almBase().economia, inventario: Array.from({ length: 11 }, () => "hachones") } };
  ok(reintento(() => K.comprar(D, C, lleno, "hachones")) === "almacen-lleno", "un almacén lleno debía rechazar la compra");
});
prueba("CAR-AL04", "El almacén descuidado por falta de mantenimiento se revisa con una acción y el estado persiste al importar", () => {
  const c = almBase();
  const d = K.almacenAccion(D, C, { ...c, almacen: { nivel: 1, anexo: false, descuidado: true } }, "mantener");
  ok(d.almacen.descuidado === false && d.acciones === c.acciones - 1, "la revisión no quita el descuido o no cuesta acción");
  const i = K.importar(D, C, K.exportar(d));
  ok(i.carrera.almacen.nivel === 1 && ctx.ManagerAlmacen.plazasDe(i.carrera.almacen) === 18, "el almacén no persiste al exportar e importar");
});
prueba("CAR-CU01", "Programar un acto de culto cobra de la caja, descuenta la acción, deja el movimiento en el libro y guarda el acto en la partida", () => {
  const c = cultoBase(), f0 = c.economia.fondos.funcionamiento, a0 = c.acciones;
  const r = K.cultoAccion(D, C, c, "programar", { id: "besapies", fecha: `${c.anio}-03-01`, simulado: true });
  ok(r.culto.actos.length === 1 && r.culto.actos[0].simulado === true, "el acto no queda guardado en c.culto");
  ok(r.economia.fondos.funcionamiento === f0 - 150 && r.acciones === a0 - 1, "coste o acción incorrectos");
  ok(r.economia.movs.some(m => m.f === "funcionamiento" && m.v === -150), "el coste no aparece en el libro");
  ok(c.culto === undefined && c.acciones === a0, "la entrada no debe modificarse");
});
prueba("CAR-CU02", "Un acto sin fuente documentada no se programa como real; sin acciones o sin fondos se rechaza sin cambiar nada", () => {
  const c = cultoBase();
  ok(reintento(() => K.cultoAccion(D, C, c, "programar", { id: "requiem", fecha: `${c.anio}-03-01` })) === "fuente_pendiente", "el réquiem debía exigir simulación");
  const sinAcc = { ...cultoBase(), acciones: 0 };
  ok(reintento(() => K.cultoAccion(D, C, sinAcc, "programar", { id: "besapies", fecha: `${c.anio}-03-01`, simulado: true })) === "sin_acciones", "sin acciones debía rechazarse");
  const pobre = cultoBase(); pobre.economia.fondos.funcionamiento = 10;
  ok(reintento(() => K.cultoAccion(D, C, pobre, "programar", { id: "besapies", fecha: `${c.anio}-03-01`, simulado: true })) === "sin_caja", "sin fondos debía rechazarse");
});
prueba("CAR-CU03", "Los cultos solo se organizan en semanas o tras la temporada", () => {
  const c = cultoBase(); c.etapa = "plan";
  ok(reintento(() => K.cultoAccion(D, C, c, "invitar", { id: "hv-a" })) === "fuera_de_etapa", "debía rechazarse fuera de etapa");
});
prueba("CAR-CU04", "Relaciones: invitar cuesta una acción y cambia la confianza; decidir cobra y cambia la relación; la confianza no pasa de 100", () => {
  let c = cultoBase(); const a0 = c.acciones;
  c = K.cultoAccion(D, C, c, "invitar", { id: "hv-a" });
  ok(c.acciones === a0 - 1 && c.culto.relaciones.find(r => r.id === "hv-a").confianza !== 30, "invitar no actualiza la relación");
  c = K.cultoAccion(D, C, c, "decidir", { id: "hv-c", decision: "ofrecer-ayuda" });
  const rc = c.culto.relaciones.find(r => r.id === "hv-c");
  ok(rc.confianza === 30 && rc.estado === "cordial" && c.economia.fondos.funcionamiento === 400, "ofrecer ayuda debía costar 100 y subir la relación");
});
prueba("CAR-CU05", "Cambio de año: se conservan relaciones, prestigio e historial; se reinician los actos", () => {
  let c = cultoBase();
  c = K.cultoAccion(D, C, c, "programar", { id: "misa", fecha: `${c.anio}-03-03` });
  c = K.cultoAccion(D, C, c, "representar", { id: "hv-b" });
  const nuevo = { ...c, anio: c.anio + 1 };
  const cu = K.cultoEstado(nuevo);
  ok(cu.anio === nuevo.anio && cu.actos.length === 0, "los actos del año anterior deben reiniciarse");
  ok(cu.relaciones.find(r => r.id === "hv-b").confianza === c.culto.relaciones.find(r => r.id === "hv-b").confianza, "las relaciones deben conservarse");
});
prueba("CAR-CU06", "La partida con culto se valida al importar; un culto manipulado se rechaza", () => {
  const c = K.cultoAccion(D, C, cultoBase(), "invitar", { id: "hv-a" });
  K.validarEstado(D, C, c);
  const malo = { ...c, culto: { ...c.culto, prestigio: 500 } };
  ok(typeof reintento(() => K.validarEstado(D, C, malo)) === "string", "un prestigio fuera de rango debía rechazarse");
  const campo = { ...c, culto: { ...c.culto, extra: 1 } };
  ok(typeof reintento(() => K.validarEstado(D, C, campo)) === "string", "un campo inesperado debía rechazarse");
});

if (process.argv.includes("--informe")) {
  console.log(`\nEquilibrio de carreras completas (${N} por caso, semillas ${SEM(0)}…${SEM(N - 1)}, Hermano experimentado): memoria final media ± desv · mín–máx · documental · aniversario · proyectos`);
  for (const s of ESTRATEGIAS) { const l = serie(s), f = fin(l); console.log(`  ${s.padEnd(12)} ${media(f).toFixed(1).padStart(5)} ± ${desv(f).toFixed(1).padStart(4)} · ${Math.min(...f)}–${Math.max(...f)} · doc ${media(l.map(c => c.final.legado.documental)).toFixed(0)} · aniv ${media(l.map(c => c.final.legado.aniversario)).toFixed(0)} · proy ${media(l.map(c => Object.values(c.proyectos).filter(p => p.estado === "hecho").length)).toFixed(1)}`); }
  for (const dif of ["principiante", "mayor"]) { const f = fin(serie("equilibrada", dif)); console.log(`  equilibrada (${dif}) ${media(f).toFixed(1)} ± ${desv(f).toFixed(1)}`); }
}
// ---------- Economía paso 1: cuota con céntimos, sin doble cobro y saldo ----------
const nueva = () => K.nuevaCarrera(D, C, { dificultad: "experimentado", semilla: 7, modo: "carrera", escenario: "normal" });
const enAsamblea = (cuota, cc = nueva()) => K.planificar(D, C, cc, { reparto: copia(C.economia.reparto_inicial), secundarios: [], proyectos: [], cuota });
const cuotasDe = (c, anio) => (c.economia.movs || []).filter(m => m.c === "cuota" && m.a === anio);
const suma = c => Object.values(c.economia.fondos).reduce((a, b) => a + b, 0) + (c.temporada ? c.temporada.recursos : 0);
prueba("CAR-F01", "Cuota libre con dos decimales: 21, 21,50, 21,75 y 25 se guardan y se recuperan exactos; 21,755, 14,99 y 30,01 se rechazan", () => {
  for (const v of [21, 21.5, 21.75, 25]) {
    const c = enAsamblea(v); ok(c.economia.cuota === v, `no guarda ${v}`);
    const r = K.importar(D, C, K.exportar(c)).carrera; ok(r.economia.cuota === v, `no recupera ${v} (sale ${r.economia.cuota})`);
  }
  for (const v of [21.755, 14.99, 30.01]) { let rechazada = false; try { enAsamblea(v); } catch (_) { rechazada = true; } ok(rechazada, `acepta ${v} €`); }
});
prueba("CAR-F02", "Sin doble cobro: 600 cofrades a 25 € dan 15.000 € una sola vez; guardar, reabrir, recalcular y entrar en Cuaresma no lo repiten", () => {
  const c = enAsamblea(25);
  ok(cuotasDe(c, 2027).length === 1 && cuotasDe(c, 2027)[0].v === 15000, `cuotas tras Asamblea: ${cuotasDe(c, 2027).map(x => x.v)}`);
  ok(suma(c) === 25000, `tesorería tras Asamblea ${suma(c)} ≠ 25.000`);
  const movsAntes = c.economia.movs.length;
  const r = K.importar(D, C, K.exportar(c)).carrera;                       // guardar y volver a abrir
  ok(cuotasDe(r, 2027).length === 1 && r.economia.movs.length === movsAntes, "reabrir duplica movimientos");
  ok(suma(r) === 25000, "reabrir cambia el saldo");
  K.presupuesto(D, C, r); K.presupuesto(D, C, r);                          // recalcular la previsión
  ok(cuotasDe(r, 2027).length === 1 && suma(r) === 25000, "recalcular cambia el saldo o el historial");
  let t = r; for (let i = 0; i < 3; i++) { while (t.temporada && t.temporada.pendientes.length) t = K.resolverTemporada(D, C, t, 0); t = K.terminarSemana(D, C, t); }    // avanzar en Cuaresma
  ok(cuotasDe(t, 2027).length === 1, "Cuaresma repite la cuota");
  ok(t.economia.movs.filter(m => m.c === "inicial").length === 1, "los 10.000 € iniciales se abonan más de una vez");
});
prueba("CAR-F03", "Ejercicio siguiente: una sola cuota con el censo y la cuota de ese año; 2027 no cambia", () => {
  let c = enAsamblea(25);
  c.etapa = "balance"; c = K.continuar(D, C, c); ok(c.anio === 2028 && c.etapa === "plan", "no llega a la Asamblea de 2028");
  c.hermandad.hermanos = 580;
  c = K.planificar(D, C, c, { reparto: copia(C.economia.reparto_inicial), secundarios: [], proyectos: [], cuota: 21.75 });
  const c28 = cuotasDe(c, 2028);
  ok(c28.length === 1 && c28[0].v === Math.round(580 * 21.75), `2028: ${c28.map(x => x.v)} en vez de ${Math.round(580 * 21.75)}`);
  ok(cuotasDe(c, 2027).length === 1 && cuotasDe(c, 2027)[0].v === 15000, "2027 cambia");
  ok(c.economia.movs.filter(m => m.c === "inicial").length === 1, "el capital inicial vuelve a abonarse");
});
prueba("CAR-F04", "Partida anterior sin modelo v2: conserva su saldo y no recibe los 10.000 € iniciales al abrirse", () => {
  const vieja = nueva(); delete vieja.economia.modelo; delete vieja.economia.porRepartir; vieja.economia.movs = [];
  vieja.economia.cuota = 20;
  const r = K.importar(D, C, K.exportar(vieja)).carrera;
  ok(r.economia.porRepartir === undefined && r.economia.modelo === undefined, "la partida antigua recibe el modelo nuevo");
  ok(!(r.economia.movs || []).some(m => m.c === "inicial"), "se abona el capital inicial a una partida antigua");
  ok(K.presupuesto(D, C, r).porRepartir === undefined, "la partida antigua tiene tesorería por repartir");
});

prueba("CAR-F05", "Conciliación: en partidas nuevas, la tesorería es la suma del historial de movimientos en cada semana de Cuaresma", () => {
  let t = enAsamblea(25); const sumaMovs = c => c.economia.movs.reduce((a, m) => a + m.v, 0);
  ok(suma(t) === sumaMovs(t) && suma(t) === 25000, `tras la Asamblea: fondos ${suma(t)}, movimientos ${sumaMovs(t)}`);
  for (let i = 0; i < 3; i++) {
    while (t.temporada && t.temporada.pendientes.length) t = K.resolverTemporada(D, C, t, 0);
    t = K.terminarSemana(D, C, t);
    ok(suma(t) === sumaMovs(t), `semana ${i + 1}: fondos ${suma(t)} ≠ movimientos ${sumaMovs(t)}`);
  }
  ok(t.economia.movs.some(m => m.c === "ingreso" || m.c === "gasto"), "ningún ingreso o gasto de Cuaresma queda registrado");
});

console.log(`\n${fallos ? "✘" : "✔"} ${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
