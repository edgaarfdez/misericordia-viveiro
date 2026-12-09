#!/usr/bin/env node
// Simulación de varias temporadas completas de Cofradía Manager 3.0 con el contenido PÚBLICO (catálogo EUR, eventos, hitos,
// recorrido de Carlos V) y la misma inicialización que la interfaz. Un jugador automático avanza semana a semana, decide los
// acontecimientos, compra, programa actividades, sale en procesión (o la suspende si el riesgo es alto) y cierra cada ejercicio.
// Comprueba en cada paso: problemas() del motor vacío, céntimos enteros y finitos, XP sin duplicar, guardado → carga idéntico,
// calendario que avanza y nada que deje al jugador sin poder continuar. Uso: node scripts/simulacion_temporadas.mjs [semillas] [años]
import { readFileSync } from "node:fs"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url"; import vm from "node:vm";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODS = ["manager-motor", "manager-calendario", "manager-carrera", "manager-contratos", "manager-economia", "manager-financiacion", "manager-existencias", "manager-cofrades", "manager-tienda", "manager-progresion", "manager-patrimonio", "manager-reloj", "manager-agenda", "manager-eventos", "manager-instalaciones", "manager-plano", "manager-reputacion", "manager-procesion", "manager-orquestador", "manager-guardado", "manager-catalogo-eur", "manager-contenido-v3", "manager-eventos-eur", "manager-hitos-eur", "manager-migracion", "manager-indicadores"];
const SEMILLAS = Number(process.argv[2] || 4), ANIOS = Number(process.argv[3] || 4);
const REC = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/procesion/recorrido-repositorio.json"), "utf8"));
let fallos = 0; const nota = []; const ok = (c, m) => { if (!c) { fallos++; nota.push("✘ " + m); } };
function partida(semilla) {
  const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
  for (const m of MODS) vm.runInContext(readFileSync(join(BASE, "secciones/juegos", m + ".js"), "utf8"), g, { filename: m });
  const X = g.ManagerContratos, REG = g.ManagerProcesion.REGISTRO, C3 = g.CONTENIDO_V3;
  const mapa = new Map(); const alm = { getItem: k => (mapa.has(k) ? mapa.get(k) : null), setItem: (k, v) => mapa.set(k, String(v)), removeItem: k => mapa.delete(k), key: i => [...mapa.keys()][i], get length() { return mapa.size; } };
  const GU = g.ManagerGuardado.crear({ almacen: alm, ahora: () => 1 });
  const CTX = { catalogo: g.CATALOGO_V3_EUR, edificios: C3.edificios, actividades: C3.actividades, eventos: g.EVENTOS_V3_EUR, hitos: g.HITOS_V3_EUR, procesion: { secciones: C3.procesion.secciones }, ordinario: C3.ordinario, config: { fuentesXp: { "gestion-anual": { max: 500 } }, indicadorBase: 50, actividadesMax: 4, probEventoSemana: 0.15, contextualesPorSemana: 1 } };
  CTX.espacioLibre = e => g.ManagerInstalaciones.espacioLibre(e, CTX);
  let n = 0; const op = p => p + "-" + String(++n).padStart(5, "0");
  const orq = g.ManagerOrquestador.crear({ ctx: CTX, guardar: e => GU.guardar(e, { ranura: "carrera", reemplazar: true }), notificar: () => {} });
  const paso = (e, tipo, carga) => { const r = X.ejecutar(e, { operationId: op("ini"), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTX); if (!r.ok) throw new Error(tipo + ": " + r.codigo); return r.estado; };
  let e = X.sellar(X.estadoNuevo({ careerId: "sim-" + semilla, gameDate: "2027-02-01", semilla, catalogoVersion: g.CATALOGO_V3_EUR.version, fondos: { caja: 1000000 } }));
  const INI = { recorrido: REC, secciones: C3.procesion.secciones, limites: C3.procesion.limites, jornada: "2027-03-25", inicio: { fecha: "2027-03-25", minuto: 1260 } };
  for (const [tp, c] of [["iniciar-reloj", {}], ["iniciar-patrimonio", {}], ["iniciar-instalaciones", { reservaInicial: 25 }], ["iniciar-eventos", {}], ["iniciar-agenda", {}], ["iniciar-reputacion", { dificultad: "normal" }], ["establecer-poblacion", { total: 600 }], ["establecer-cuota-inicial", { cuota: 2000 }], ["establecer-confianza", { valor: 60 }], ["iniciar-procesion", INI], ["cobrar-cuotas", { conceptoEs: "Cuotas 1", conceptoGl: "Cotas 1" }]]) e = paso(e, tp, c);
  const cmd = (tipo, carga) => ({ operationId: op(tipo.slice(0, 4)), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
  const ord = (tipo, carga) => { const r = orq.ordenar(e, cmd(tipo, carga)); if (r.estado) e = r.estado; return r; };
  const est = { semilla, semanas: 0, eventos: 0, compras: 0, actividades: 0, procesiones: 0, suspensiones: 0, cierres: 0, paradas: {}, rechazos: {}, cajaMin: Infinity, xpPorFuente: {} };
  const comprobar = (donde) => {
    const p = X.problemas ? X.problemas(e, REG, CTX) : []; ok(!p || !p.length, `semilla ${semilla} ${donde}: problemas del motor ${JSON.stringify(p).slice(0, 200)}`);
    for (const [f, v] of Object.entries(e.libro.fondos)) ok(Number.isSafeInteger(v), `semilla ${semilla} ${donde}: fondo ${f} no entero (${v})`);
    est.cajaMin = Math.min(est.cajaMin, e.libro.fondos.caja);
    const txt = JSON.stringify(e); ok(!/NaN|Infinity|null,null,null/.test(txt.replace(/"[^"]*"/g, "")), `semilla ${semilla} ${donde}: NaN/Infinity en el estado`);
  };
  const fin = (ANIOS + 2027) + "-02-01";
  let guardia = 0;
  while (e.calendario.gameDate < fin && guardia++ < 4000) {
    const hoy = e.calendario.gameDate, P = e.procesion;
    // Procesión: pronóstico, salida o suspensión, cortejo y balance
    if (P && P.estado === "listo" && hoy >= P.jornada.slice(0, 10) && !P.meteo.decision) {
      if (!P.meteo.pronostico) ord("generar-pronostico", {});
      const pr = e.procesion.meteo.pronostico, alto = pr && ["alto", "grave"].includes(pr.riesgo);
      const r = orq.procesion(e, { opId: op("proc"), paso: "decidir", opcion: alto ? "suspender" : "salir", confirmarRiesgo: false }); if (r.estado) e = r.estado;
      if (r.ok) alto ? est.suspensiones++ : est.procesiones++; else est.rechazos["procesion:" + r.codigo] = (est.rechazos["procesion:" + r.codigo] || 0) + 1;
      continue;
    }
    if (P && P.estado === "listo" && P.meteo.decision && P.meteo.decision.opcion === "salir") { const r = ord("iniciar-marcha", {}); if (!r.ok) { ok(false, `semilla ${semilla}: no puede iniciar la marcha ${r.codigo}`); break; } continue; }
    if (P && ["en-marcha", "retorno"].includes(P.estado)) {   // como la interfaz: avanzar hasta la meta (puerta de Carlos V, puente, capilla) y entonces la transición
      const ar = id => P.grafo.aristas.find(a => a.id === id), PS = g.ManagerProcesion.PASOS, pend = P.secciones.filter(x => PS.includes(x.tipo) && !(P.pasos[x.tipo] && P.pasos[x.tipo].completado));
      let falta, tr;
      if (P.estado === "en-marcha" && pend.length) { falta = Math.max(0, ar("puerta").inicio - pend[0].cabeza); tr = "entrar-maniobra"; }
      else if (P.estado === "en-marcha") { falta = Math.max(0, ar("puente-vuelta").inicio - P.secciones[0].cabeza); tr = "iniciar-retorno"; }
      else { falta = Math.max(0, P.grafo.longitud - P.secciones[0].cabeza); tr = "finalizar"; }
      const r = falta > 0 ? ord("avanzar", { todos: Math.min(falta, Math.min(50, P.limites.avanceMax || 50)) }) : ord(tr, {});
      if (!r.ok) { ok(false, `semilla ${semilla}: cortejo detenido en ${P.estado} (${falta > 0 ? "avanzar" : tr}: ${r.codigo} ${r.mensaje || ""})`); break; } continue; }
    if (P && P.estado === "maniobra") { let hecho = false;   // Carlos V: subfases y animación de cada paso, como los botones de la interfaz
      for (const x of P.secciones.filter(z => g.ManagerProcesion.PASOS.includes(z.tipo))) { const st = P.pasos[x.tipo] || { idx: -1, progreso: 0, completado: false }, lista = g.ManagerProcesion.SUBFASES[x.tipo], sig = lista[st.idx + 1]; if (st.completado) continue;
        const r = st.idx >= 0 && st.progreso < 100 ? ord("avanzar-animacion", { paso: x.tipo, progreso: 100 }) : sig ? ord("avanzar-subfase", { paso: x.tipo, subfase: sig }) : null; if (r && r.ok) { hecho = true; break; } }
      if (!hecho) { const r = ord("salir-maniobra", {}); if (!r.ok) { ok(false, `semilla ${semilla}: maniobra sin salida ${r.codigo}`); break; } } continue; }
    if (P && ["finalizado", "suspendido"].includes(P.estado) && !P.balance) { const r = orq.procesion(e, { opId: op("bal"), paso: "finalizar" }); if (r.estado) e = r.estado; continue; }
    // Acontecimientos abiertos: primera opción que se pueda pagar
    const dec = orq.decisionesPendientes(e);
    if (dec.length) { const id = dec[0], ev = (CTX.eventos.items || []).find(x => x.id === id); let hecho = false;
      for (const o of (ev ? ev.options : [])) { const r = ord("elegir-opcion", { id, opcion: o.id, conceptoEs: ev.name.es.slice(0, 80), conceptoGl: ev.name.gl.slice(0, 80) }); if (r.ok) { hecho = true; est.eventos++; break; } est.rechazos["evento:" + r.codigo] = (est.rechazos["evento:" + r.codigo] || 0) + 1; }
      if (!hecho) { ok(false, `semilla ${semilla} ${hoy}: acontecimiento ${id} sin opción posible → el jugador queda bloqueado`); break; }
      continue; }
    // Cierre e inicio de ejercicio
    const R0 = e.calendario.reloj, anioEj = R0 ? Number(R0.inicio.slice(0, 4)) + e.cofrades.ejercicio - 1 : null;
    if (R0 && R0.cierres[String(anioEj)]) {
      const xp0 = e.progresion && e.progresion.xp || 0, r = orq.cerrarAnio(e, { opId: op("cier") }); if (r.estado) e = r.estado; ok(r.ok, `semilla ${semilla}: cierre ${anioEj} ${r.codigo} ${r.mensaje}`); if (!r.ok) break; est.cierres++;
      const r2 = orq.cerrarAnio(e, { opId: op("cier") }); ok(!r2.ok || (r2.estado.progresion && r2.estado.progresion.xp || 0) === (e.progresion && e.progresion.xp || 0), `semilla ${semilla}: cerrar dos veces cambia la XP`);
      comprobar("cierre " + anioEj);
      const c = GU.cargar({ ranura: "carrera" }); ok(c.ok && c.estado && c.estado.checksum === e.checksum, `semilla ${semilla}: guardado ≠ estado tras cierre ${anioEj}`);
      continue;
    }
    // Gestión: una compra asequible de vez en cuando y una actividad por trimestre
    { const A = e.calendario.agenda || (e.agenda) || null, prog = A && A.programadas ? A.programadas : (e.calendario.agenda && e.calendario.agenda.programadas) || {};
      for (const [k, x] of Object.entries(prog)) if (x.estado === "programada" && x.fecha <= hoy) { const r = ord("realizar-actividad", { clave: k }); if (r.ok) est.actividades++; }
      const y = Number(hoy.slice(0, 4)), CAL = g.ManagerCalendario.liturgicas(y);
      for (const [id, regla] of [["tres-gracias", "tresGracias"], ["requiem", "requiem"]]) { const f = CAL[regla]; if (f >= hoy && !Object.values(prog).some(x => x.actividadId === id && x.fecha === f)) { const r = ord("programar-actividad", { actividadId: id, fecha: f, conceptoEs: "Culto", conceptoGl: "Culto" }); if (r.ok) est.cultos = (est.cultos || 0) + 1; } }
      if (est.semanas % 20 === 5) { const r = ord("programar-actividad", { actividadId: "campana-captacion", fecha: hoy, conceptoEs: "Campaña", conceptoGl: "Campaña" }); if (r.ok) est.campanas = (est.campanas || 0) + 1; }
      if (est.semanas % 13 === 8) { const r = ord("programar-actividad", { actividadId: "grupo-joven", fecha: hoy, conceptoEs: "GJ", conceptoGl: "GJ" }); if (r.ok) est.gj = (est.gj || 0) + 1; } }
    if (est.semanas % 4 === 2) { const libre = g.ManagerEconomia.resumen(e).libre; const cands = CTX.catalogo.articulos.filter(x => x.price_cents > 0 && x.price_cents < libre / 3 && !(e.inventario || []).some(i => i.articuloId === x.id));
      const a = cands[(est.semanas * 7 + semilla) % Math.max(1, cands.length)];
      if (a) { const id = "cot-" + String(++n).padStart(5, "0"), q = ord("cotizar-articulo", { id, articuloId: a.id });
        if (q.ok) { const r = ord("confirmar-compra", { cotizacionId: id, conceptoEs: "Encargo: " + a.name.es.slice(0, 60), conceptoGl: "Encargo: " + a.name.gl.slice(0, 60) }); if (r.ok) { est.compras++; est.gasto = (est.gasto || 0) + a.price_cents; } else est.rechazos["compra:" + r.codigo] = (est.rechazos["compra:" + r.codigo] || 0) + 1; }
        else est.rechazos["cotizar:" + q.codigo] = (est.rechazos["cotizar:" + q.codigo] || 0) + 1; } }
    const fecha0 = e.calendario.gameDate, rv = orq.avanzar(e, { opId: op("av"), semanas: 1 }); if (rv.estado) e = rv.estado;
    if (!rv.ok) { ok(false, `semilla ${semilla} ${fecha0}: avanzar falla ${rv.codigo} ${rv.mensaje}`); break; }
    if (rv.parada) est.paradas[rv.parada.motivo] = (est.paradas[rv.parada.motivo] || 0) + 1;
    if (!rv.parada) ok(e.calendario.gameDate > fecha0, `semilla ${semilla} ${fecha0}: el calendario no avanza sin parada`);
    est.semanas++;
    if (est.semanas % 13 === 0) comprobar("semana " + est.semanas);
  }
  const jornadas = (e.procesion.anteriores || []).length + (e.procesion.balance ? 1 : 0);
  ok(jornadas >= ANIOS - 1, `semilla ${semilla}: solo ${jornadas} Jueves Santo resueltos en ${ANIOS} años (debe haber uno por año)`);
  ok(e.calendario.gameDate >= fin, `semilla ${semilla}: la partida se detuvo en ${e.calendario.gameDate} (objetivo ${fin})`);
  for (const [k, v] of Object.entries(e.progresion && e.progresion.xpFuentes || {})) est.xpPorFuente[k.replace(/-\d+$/, "")] = (est.xpPorFuente[k.replace(/-\d+$/, "")] || 0) + 1;
  est.cofradesSerie = (e.cofrades.historial || []).map(h => h.nFinal).join(">"); est.fecha = e.calendario.gameDate; est.caja = e.libro.fondos.caja; est.cofrades = e.cofrades.total; est.xp = e.progresion && e.progresion.xp; est.nivel = e.progresion && e.progresion.nivel; est.hitos = Object.keys(e.progresion && e.progresion.hitos || {}).length;
  est.valoraciones = (e.reputaciones.historial || []).map(h => h.global + (h.parcial ? "p" : ""));
  return est;
}
for (let s = 1; s <= SEMILLAS; s++) { try { console.log(JSON.stringify(partida(1000 + s * 7919))); } catch (x) { fallos++; nota.push("✘ semilla " + s + ": excepción " + x.message); } }
nota.forEach(x => console.log(x)); console.log(fallos ? `✘ ${fallos} problema(s)` : `✔ ${SEMILLAS} partidas de ${ANIOS} años sin problemas`); process.exit(fallos ? 1 : 0);
