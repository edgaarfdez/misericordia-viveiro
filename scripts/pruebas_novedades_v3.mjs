#!/usr/bin/env node
// Novedades aprobadas de la 3.0 con el contenido PÚBLICO: cultos con fecha prevista (Tres Gracias, réquiem), campaña de captación, efecto de la cuota,
// presupuesto ordinario anual (§40, provisional), cinco mantos simulados y encargo personalizado → vestidor sin coste, procesión extraordinaria
// del 25.º aniversario (hito real verificado) con requisitos estrictos. Uso: node scripts/pruebas_novedades_v3.mjs
import { readFileSync } from "node:fs"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url"; import vm from "node:vm";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODS = ["manager-motor", "manager-calendario", "manager-carrera", "manager-contratos", "manager-economia", "manager-financiacion", "manager-existencias", "manager-cofrades", "manager-tienda", "manager-progresion", "manager-patrimonio", "manager-reloj", "manager-agenda", "manager-eventos", "manager-instalaciones", "manager-plano", "manager-reputacion", "manager-procesion", "manager-orquestador", "manager-guardado", "manager-catalogo-eur", "manager-contenido-v3", "manager-eventos-eur", "manager-hitos-eur", "manager-migracion", "manager-indicadores"];
const REC = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/procesion/recorrido-repositorio.json"), "utf8"));
let total = 0, fallos = 0; const prueba = (id, d, f) => { total++; try { f(); console.log(`✔ ${id}  ${d}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${d}\n    ${e.message}`); } };
const ok = (c, m) => { if (!c) throw new Error(m); };
function mundo(semilla, sinEventos) {
  const g = { console }; g.window = g; vm.createContext(g); for (const m of MODS) vm.runInContext(readFileSync(join(BASE, "secciones/juegos", m + ".js"), "utf8"), g, { filename: m });
  const X = g.ManagerContratos, REG = g.ManagerProcesion.REGISTRO, C3 = g.CONTENIDO_V3;
  const CTX = { catalogo: Object.assign({}, g.CATALOGO_V3_EUR, { articulos: g.CATALOGO_V3_EUR.articulos.concat(C3.textiles.articulos) }), edificios: C3.edificios, actividades: C3.actividades, hitos: g.HITOS_V3_EUR, procesion: { secciones: C3.procesion.secciones }, ordinario: C3.ordinario, hitosReales: C3.hitosReales,
    config: { fuentesXp: { "gestion-anual": { max: 500 } }, indicadorBase: 50, actividadesMax: 4, probEventoSemana: 0, contextualesPorSemana: 0, extraordinaria: C3.extraordinaria } };
  if (!sinEventos) CTX.eventos = g.EVENTOS_V3_EUR; CTX.espacioLibre = e => g.ManagerInstalaciones.espacioLibre(e, CTX);
  let n = 0; const op = p => p + "-" + String(++n).padStart(5, "0");
  const orq = g.ManagerOrquestador.crear({ ctx: CTX, guardar: () => ({ ok: true }), notificar: () => {} });
  const paso = (e, tipo, carga) => { const r = X.ejecutar(e, { operationId: op("ini"), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTX); if (!r.ok) throw new Error(tipo + ": " + r.codigo); return r.estado; };
  let e = X.sellar(X.estadoNuevo({ careerId: "carrera-nov-" + semilla, gameDate: "2027-02-01", semilla, catalogoVersion: g.CATALOGO_V3_EUR.version, fondos: { caja: 1000000 } }));
  const INI = { recorrido: REC, secciones: C3.procesion.secciones, limites: C3.procesion.limites, jornada: "2027-03-25", inicio: { fecha: "2027-03-25", minuto: 1260 } };
  for (const [tp, c] of [["iniciar-reloj", {}], ["iniciar-patrimonio", {}], ["iniciar-instalaciones", { reservaInicial: 25 }], ["iniciar-eventos", {}], ["iniciar-agenda", {}], ["iniciar-reputacion", { dificultad: "normal" }], ["establecer-poblacion", { total: 600 }], ["establecer-cuota-inicial", { cuota: 2000 }], ["establecer-confianza", { valor: 60 }], ["iniciar-procesion", INI], ["cobrar-cuotas", { conceptoEs: "Cuotas 1", conceptoGl: "Cotas 1" }]]) e = paso(e, tp, c);
  const W = { g, X, CTX, orq, op, get e() { return e; }, set e(v) { e = v; } };
  W.ord = (tipo, carga) => { const r = orq.ordenar(e, { operationId: op(tipo.slice(0, 4)), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }); if (r.estado) e = r.estado; return r; };
  W.avanzar = s => { const r = orq.avanzar(e, { opId: op("av"), semanas: s }); if (r.estado) e = r.estado; return r; };
  W.hasta = f => { for (let i = 0; i < 300 && e.calendario.gameDate < f; i++) { const d = orq.decisionesPendientes(e); if (d.length) { for (const id of d) { const ev = (CTX.eventos.items || []).find(x => x.id === id); for (const o of ev.options) if (W.ord("elegir-opcion", { id, opcion: o.id, conceptoEs: "Ev", conceptoGl: "Ev" }).ok) break; } continue; }
    const P = e.procesion; if (P && P.estado === "listo" && e.calendario.gameDate >= P.jornada && !P.meteo.decision) { if (!P.meteo.pronostico) W.ord("generar-pronostico", {}); const r = orq.procesion(e, { opId: op("pr"), paso: "decidir", opcion: "suspender" }); e = r.estado; continue; }
    const R0 = e.calendario.reloj, a = Number(R0.inicio.slice(0, 4)) + e.cofrades.ejercicio - 1; if (R0.cierres[String(a)]) { const r = orq.cerrarAnio(e, { opId: op("ci") }); if (!r.ok) throw new Error("cierre " + r.codigo); e = r.estado; W.ultimoCierre = r; continue; } W.avanzar(1); } };
  return W;
}
prueba("NOV-01", "Tres Gracias y réquiem: solo en su fecha prevista (1.er viernes de marzo / 1.er sábado de noviembre), sin coste extra, cuentan como participación una vez", () => {
  const W = mundo(1, true), C = W.g.ManagerCalendario.liturgicas(2027);
  ok(C.tresGracias === "2027-03-05" && C.requiem === "2027-11-06", "fechas previstas 2027: " + C.tresGracias + " " + C.requiem);
  const mal = W.ord("programar-actividad", { actividadId: "tres-gracias", fecha: "2027-03-06", conceptoEs: "c", conceptoGl: "c" }); ok(!mal.ok && mal.codigo === "fecha_no_prevista", "otra fecha se rechaza: " + mal.codigo);
  const caja = W.e.libro.fondos.caja, acc = W.e.acciones.disponibles, r = W.ord("programar-actividad", { actividadId: "tres-gracias", fecha: C.tresGracias, conceptoEs: "c", conceptoGl: "c" }); ok(r.ok && W.e.libro.fondos.caja === caja && W.e.acciones.disponibles === acc - 1, "0 € y 1 acción");
  ok(!W.ord("programar-actividad", { actividadId: "tres-gracias", fecha: C.tresGracias, conceptoEs: "c", conceptoGl: "c" }).ok, "una sola vez por temporada");
  W.hasta("2027-03-08"); const k = Object.keys(W.e.calendario.agenda.programadas).find(x => x.startsWith("tres-gracias")); ok(W.ord("realizar-actividad", { clave: k }).ok && W.e.cofrades.contadores.actividades.length === 1, "realizada: cuenta como actividad");
  ok(!W.ord("realizar-actividad", { clave: k }).ok && W.e.cofrades.contadores.actividades.length === 1, "repetir no suma");
  const ag = W.g.ManagerAgenda.agendaAnio(2027, null); ok(ag.entradas.some(x => x.id === "requiem" && x.fecha === "2027-11-06" && x.tipo === "prevista"), "la agenda lista el réquiem como fecha prevista");
});
prueba("NOV-02", "Captación: la campaña cuenta en el término de campañas (máx. 2) y la cuota cambia la previsión de cofrades en el sentido aprobado", () => {
  const W = mundo(2, true); for (let i = 0; i < 3; i++) { const r = W.ord("programar-actividad", { actividadId: "campana-captacion", fecha: "2027-02-0" + (1 + i), conceptoEs: "c", conceptoGl: "c" }); if (i < 2) ok(r.ok, "campaña " + i + ": " + r.codigo); else ok(!r.ok && r.codigo === "limite_temporada", "tercera: límite"); }
  W.hasta("2027-02-08"); for (const k of Object.keys(W.e.calendario.agenda.programadas)) W.ord("realizar-actividad", { clave: k }); ok(W.e.cofrades.contadores.campanas.length === 2 && W.e.cofrades.contadores.actividades.length === 0, "2 campañas, no actividades");
  const S = W.g.ManagerCofrades.simular, d = q => S({ N: 600, c: 60, qCents: q, a: 0, p: 2, anios: 1 })[1] - 600; ok(d(1000) > d(2000) && d(2000) > d(3000) && d(3000) < 0, "cuota baja atrae, alta hace perder: " + [d(1000), d(2000), d(3000)]);
  ok(S({ N: 600, c: 60, qCents: 2000, a: 0, p: 2, anios: 1 })[1] > S({ N: 600, c: 60, qCents: 2000, a: 0, p: 0, anios: 1 })[1], "las campañas suman cofrades");
});
prueba("NOV-03", "Presupuesto ordinario (§40, provisional): una vez por ejercicio al cerrar, ingresos y gastos clasificados, gastos +2 % el año siguiente, sin duplicar al repetir", () => {
  const W = mundo(3, true); W.hasta("2028-01-10"); const tag = "ordinario:2027", mv = W.e.libro.movimientos.filter(m => m.proyecto === tag);
  ok(mv.length === 8 && mv.filter(m => m.importe > 0).reduce((a, m) => a + m.importe, 0) === 440000 && -mv.filter(m => m.importe < 0).reduce((a, m) => a + m.importe, 0) === 610000, "2027: +4.400 € −6.100 €");
  const r2 = W.orq.cerrarAnio(W.e, { opId: "repetir" }); ok(r2.estado.libro.movimientos.filter(m => m.proyecto === tag).length === 8, "no se duplica");
  W.hasta("2029-01-10"); const g28 = -W.e.libro.movimientos.filter(m => m.proyecto === "ordinario:2028" && m.importe < 0).reduce((a, m) => a + m.importe, 0); ok(g28 === 622200, "2028: gastos +2 % = " + g28);
});
prueba("NOV-04", "Cinco mantos simulados y encargo personalizado: 30/70 y plazo; al recibirlo llega al vestidor y cambiar de manto cuesta 0 € y 0 acciones", () => {
  const W = mundo(4, true), M = W.CTX.catalogo.articulos.filter(a => a.pieza && a.pieza.tipo === "manto" && !a.encargo); ok(M.length === 5, "5 mantos: " + M.length);
  const enc = W.CTX.catalogo.articulos.filter(a => a.encargo); ok(enc.length === 18 && enc.every(a => a.contrato.anticipoBps === 3000), "18 combinaciones de encargo 30/70");
  const compra = id => { const cid = "cot-" + id.slice(-12); const q = W.ord("cotizar-articulo", { id: cid, articuloId: id }); ok(q.ok, "cotizar " + q.codigo); const r = W.ord("confirmar-compra", { cotizacionId: cid, conceptoEs: "m", conceptoGl: "m" }); ok(r.ok, "comprar " + r.codigo); };
  const caja = W.e.libro.fondos.caja; compra("manto-sim-2"); ok(caja - W.e.libro.fondos.caja === 54000, "adelanto 30 % de 1.800 €");
  compra("enc-manto-raso-morado-liso"); W.hasta("2027-04-10");
  const piezas = W.e.inventario.filter(x => x.tipo === "manto"); ok(piezas.length === 2 && piezas.every(x => x.compatibleCon.includes("clemencia")), "dos mantos recibidos en el vestidor");
  const c0 = W.e.libro.fondos.caja, a0 = W.e.acciones.disponibles; ok(W.ord("vestir-imagen", { imagen: "clemencia", pieza: piezas[0].id }).ok && W.ord("vestir-imagen", { imagen: "clemencia", pieza: piezas[1].id }).ok, "vestir y cambiar"); ok(W.e.libro.fondos.caja === c0 && W.e.acciones.disponibles === a0, "sin coste");
  ok(!W.ord("vestir-imagen", { imagen: "ecce-homo", pieza: piezas[0].id }).ok, "no compatible con el Ecce-Homo");
  ok(W.e.inventario.some(x => x.id === "antiguo-trono-ecce" || /antiguo/.test(x.id)) && !W.CTX.catalogo.articulos.some(a => /antiguo/i.test(a.name.es)), "el antiguo trono es patrimonio inicial y no se vende en la tienda");
});
prueba("NOV-05", "Procesión extraordinaria: solo con el hito real (25.º aniversario, 2031), requisitos estrictos, rechazar sin penalización y acto con coste solo tras aceptar", () => {
  const W = mundo(5, true); let r = W.ord("solicitar-extraordinaria", { hito: "aniversario-25" }); ok(!r.ok && r.codigo === "fuera_de_anio", "2027: no existe la oportunidad (" + r.codigo + ")");
  ok(!W.ord("programar-actividad", { actividadId: "procesion-extraordinaria", fecha: "2027-05-01", conceptoEs: "x", conceptoGl: "x" }).ok, "no se puede programar sin invitación");
  ok(!W.ord("solicitar-extraordinaria", { hito: "coronacion-inventada" }).ok, "sin hito verificado no hay oferta");
  W.hasta("2031-05-05"); ok(W.e.cofrades.total >= 650, "cofrades en 2031: " + W.e.cofrades.total);
  r = W.ord("solicitar-extraordinaria", { hito: "aniversario-25" }); ok(!r.ok && r.codigo === "capacidad_insuficiente", "sin capacidad organizativa (coordinación 50 < 55, indicador D5): " + r.codigo);
  const e3 = JSON.parse(JSON.stringify(W.e)); e3.cofrades.grupos.organizacion = 60; W.e = W.X.sellar(e3);
  r = W.ord("solicitar-extraordinaria", { hito: "aniversario-25" }); ok(r.ok, "con requisitos: oferta " + r.codigo + " " + r.mensaje);
  const antes = JSON.stringify(W.e.libro), rr = W.ord("responder-invitacion", { hito: "aniversario-25", aceptar: true }); ok(rr.ok && JSON.stringify(W.e.libro) === antes, "aceptar no da dinero ni recompensa");
  const caja = W.e.libro.fondos.caja, p = W.ord("programar-actividad", { actividadId: "procesion-extraordinaria", fecha: "2031-06-01", conceptoEs: "x", conceptoGl: "x" }); ok(p.ok && caja - W.e.libro.fondos.caja === 300000, "acto con coste provisional 3.000 €: " + p.codigo);
  ok(!W.ord("solicitar-extraordinaria", { hito: "aniversario-25" }).ok, "no se repite");
});
console.log(`\n${total - fallos}/${total} pruebas de novedades correctas`); process.exit(fallos ? 1 : 0);
