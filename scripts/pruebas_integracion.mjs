#!/usr/bin/env node
// Pruebas CMV3 · integración funcional (02 transversal + 16). Recorren módulos REALES a través del orquestador:
// nueva carrera → gestión → avance → entrega → cierre anual → guardar/cargar → temporada siguiente, con repeticiones, avance rápido y suspensión.
// Los artículos, edificios y datos de estas pruebas son FIXTURES inventados para ejercitar el flujo; no son contenido del juego. Uso: node scripts/pruebas_integracion.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER , datosManager, datosCarrera } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const c0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-catalogo-eur.js", "manager-contenido-v3.js", "manager-eventos-eur.js", "manager-hitos-eur.js", "manager-migracion.js", "manager-indicadores.js", "manager-progresion.js", "manager-patrimonio.js", "manager-reloj.js", "manager-agenda.js", "manager-eventos.js", "manager-instalaciones.js", "manager-plano.js", "manager-reputacion.js", "manager-procesion.js", "manager-orquestador.js", "manager-guardado.js"]);
const X = c0.ManagerContratos, P = c0.ManagerProcesion, O = c0.ManagerOrquestador, GU = c0.ManagerGuardado, REG = P.REGISTRO;
const REC = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/procesion/recorrido-repositorio.json"), "utf8"));
const copia = x => JSON.parse(JSON.stringify(x));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.stack.split("\n").slice(0, 3).join("\n    ")}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-int-" + String(++n).padStart(6, "0"); })();
const CB = { conceptoEs: "Prueba", conceptoGl: "Proba" };

// ---- Fixtures (identificados) ----
const art = id => ({ id, name: { es: "Artículo " + id, gl: "Artigo " + id }, description: { es: "Fixture", gl: "Fixture" }, category: "enseres", price_cents: 100000, recurring_cents: 2000, requirements: { ninguno: true },
  actions: 1, weeks: 2, capacity: 0, effects: [], unique: false, resalable: true, asset_id: "ASSET_" + id, status: "verificada", espacio: 0, contrato: { anticipoBps: 3000, reembolsoBps: 5000 } });
const CTX = { catalogo: { version: "fixture-int", articulos: [art("manto-prueba"), Object.assign(art("manto-caro"), { price_cents: 99000000 })] },
  edificios: { items: [{ id: "local", capacidad: 100, precioCents: 1000000, mantenimientoCents: 12000, semanas: 8, anticipoBps: 3000 }] } };
const SEC = [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: 600 }, { id: "hachones", tipo: "hachones", largo: 80, cabeza: 500 }, { id: "cofrades", tipo: "cofrades", largo: 100, cabeza: 380 }, { id: "ecce-homo", tipo: "ecce-homo", largo: 40, cabeza: 250 }, { id: "clemencia", tipo: "clemencia", largo: 40, cabeza: 170 }, { id: "banda", tipo: "banda", largo: 60, cabeza: 60 }];
const INI = { recorrido: REC, secciones: SEC, limites: { separacionMin: 10, separacionMax: 150, avanceMax: 100 }, jornada: "2027-03-25", inicio: { fecha: "2027-03-25", minuto: 1260 } };

const almacen = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, key: i => [...m.keys()][i] ?? null, get length() { return m.size; }, _m: m }; };
function entorno(semilla, falloGuardado, ctxX) {
  const alm = almacen(), gu = GU.crear({ almacen: alm, ahora: () => 1 }), reg = { guardados: 0, notif: 0, nots: [] };
  const orq = O.crear({ ctx: ctxX || CTX, guardar: e => { if (falloGuardado && falloGuardado()) return { ok: false }; reg.guardados++; return gu.guardar(e, { ranura: "1", reemplazar: true }); }, notificar: ef => { reg.notif++; reg.nots.push(ef); } });
  return { alm, gu, reg, orq };
}
const paso = (e, tipo, carga) => { const r = X.ejecutar(e, { operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTX); ok(r.ok, `${tipo}: ${r.codigo} ${r.mensaje}`); return r.estado; };
function nuevaCarrera(semilla, caja, sinCuota) {   // nueva carrera: módulos iniciados con los comandos reales
  let e = X.sellar(Object.assign(X.estadoNuevo({ careerId: "carrera-int-01", gameDate: "2027-02-01", semilla: semilla || 7, catalogoVersion: "fixture-int", fondos: { caja: caja === undefined ? 5000000 : caja } }), {}));
  for (const [t, c] of [["iniciar-reloj", {}], ["iniciar-patrimonio", {}], ["iniciar-instalaciones", { reservaInicial: 25 }], ["iniciar-eventos", {}], ["iniciar-reputacion", { dificultad: "normal" }],
    ["establecer-poblacion", { total: 600 }], ["establecer-cuota-inicial", { cuota: 2000 }], ["establecer-confianza", { valor: 60 }], ["iniciar-procesion", INI], ["cobrar-cuotas", { conceptoEs: "Cuotas del ejercicio 1 (inicio de carrera)", conceptoGl: "Cotas do exercicio 1 (inicio de carreira)" }]].filter(x => !(sinCuota && x[0] === "cobrar-cuotas"))) e = paso(e, t, c);   // decisión V3: la cuota se cobra al iniciar el ejercicio, una sola vez
  return e;
}
const proy = O.proyeccion;
const comprarManto = (e, id) => { e = paso(e, "cotizar-articulo", { id, articuloId: "manto-prueba" }); return paso(e, "confirmar-compra", Object.assign({ cotizacionId: id }, CB)); };

prueba("INT-01", "nueva carrera: todos los módulos iniciados, estado válido y sin contenido de prueba en el registro", () => {
  const e = nuevaCarrera(); ok(X.validarEstado(e).length === 0, "estado inválido " + X.validarEstado(e)[0]);
  ok(e.calendario.reloj && e.eventos.v === 1 && e.reputaciones && e.procesion.estado === "listo" && e.cofrades.total === 600 && e.acciones.disponibles === 5, "módulos sin iniciar");
});

prueba("INT-02", "cinco acciones por semana, repuestas una sola vez por lunes; entrega vencida se resuelve sola y solo una vez", () => {
  const { orq } = entorno(); let e = comprarManto(nuevaCarrera(), "cot-manto");
  ok(e.acciones.disponibles === 4 && e.encargos.length === 1 && Object.values(e.tienda.pedidos).length === 1, "compra: una acción y un pedido");
  const caja0 = e.libro.fondos.caja;
  const r = orq.avanzar(e, { opId: "av-uno-0001", semanas: 1 }); ok(r.ok && r.semanasAvanzadas === 1 && !r.parada, "avance semanal " + (r.codigo || ""));
  ok(r.estado.acciones.disponibles === 5 && r.estado.calendario.gameDate === "2027-02-08", "5 acciones el lunes y fecha +7");
  ok(r.estado.tienda.pedidos["cot-manto"].estado === "pendiente", "entrega a 2 semanas aún pendiente");
  const r2 = orq.avanzar(r.estado, { opId: "av-dos-0001", semanas: 2 }); ok(r2.ok && r2.estado.tienda.pedidos["cot-manto"].estado !== "pendiente", "entrega resuelta");
  ok(r2.estado.acciones.disponibles === 5 && r2.estado.libro.fondos.caja < caja0, "pagado el resto del pedido");
  const movs = r2.estado.libro.movimientos.filter(m => /cot-manto/.test(m.operationId + m.concepto)).length;
  const r3 = orq.avanzar(r2.estado, { opId: "av-dos-0001", semanas: 2 }); ok(r3.repetida && r3.estado === r2.estado, "repetir la misma orden no cambia nada");
  ok(r2.estado.libro.movimientos.filter(m => /cot-manto/.test(m.operationId + m.concepto)).length === movs, "no se cobra dos veces");
});

prueba("INT-03", "avanzar 4 semanas equivale a 4 avances semanales (con entrega y obra a mitad de camino)", () => {
  const { orq } = entorno(); let e = comprarManto(nuevaCarrera(), "cot-manto");
  e = paso(e, "contratar-obra", Object.assign({ edificio: "local" }, CB));
  const a = orq.avanzar(e, { opId: "cuatro-de-golpe", semanas: 4 }); ok(a.ok && a.semanasAvanzadas === 4, "4 semanas " + (a.codigo || ""));
  const orq2 = entorno().orq; let b = e; for (let i = 1; i <= 4; i++) { const r = orq2.avanzar(b, { opId: "una-semana-" + i, semanas: 1 }); ok(r.ok, "semana " + i + " " + r.codigo + " " + r.mensaje + JSON.stringify(r.parada)); b = r.estado; }
  if (proy(a.estado) !== proy(b)) { const A = JSON.parse(proy(a.estado)), B = JSON.parse(proy(b)); const dif = []; (function w(x, y, p) { if (x && typeof x === "object" && y && typeof y === "object") { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) w(x[k], y[k], p + "." + k); } else if (JSON.stringify(x) !== JSON.stringify(y)) dif.push(p + ": " + JSON.stringify(x) + " vs " + JSON.stringify(y)); })(A, B, ""); throw new Error("proyección distinta: " + dif.slice(0, 6).join(" | ")); }
  ok(a.estado.calendario.gameDate === "2027-03-01" && b.calendario.gameDate === "2027-03-01", "misma fecha");
});

prueba("INT-04", "decisión obligatoria detiene el avance sin cambiar nada; al aplazarla continúa", () => {
  const { orq } = entorno(); const base = nuevaCarrera(); const s = copia(base); s.eventos.abiertos["evento-prueba"] = { desde: "2027-02-01", aplazadoHasta: null };
  const e = X.sellar(s), r = orq.avanzar(e, { opId: "av-bloq-0001", semanas: 3 });
  ok(r.ok && r.parada && r.parada.motivo === "decision-obligatoria" && r.semanasAvanzadas === 0 && r.estado === e, "debía parar sin avanzar");
  const e2 = paso(e, "aplazar-evento", { id: "evento-prueba", hasta: "2027-02-20" });
  const r2 = orq.avanzar(e2, { opId: "av-bloq-0002", semanas: 4 }); ok(r2.ok && r2.parada && r2.parada.fecha === "2027-02-22" && r2.semanasAvanzadas === 3, "avanza hasta que vence el aplazamiento: " + JSON.stringify(r2.parada) + r2.semanasAvanzadas);
});

prueba("INT-05", "obra: se entrega al vencer, una sola vez, y el contrato queda en el historial", () => {
  const { orq } = entorno(); let e = nuevaCarrera(); e = paso(e, "contratar-obra", Object.assign({ edificio: "local" }, CB));
  const id = Object.keys(e.instalaciones.obras)[0], caja0 = e.libro.fondos.caja;
  const r = orq.avanzar(e, { opId: "av-obra-0001", semanas: 9 }); ok(r.ok && r.semanasAvanzadas === 9, "9 semanas " + (r.codigo || ""));
  ok(r.estado.instalaciones.obras[id].estado !== "en-obra" && r.estado.libro.fondos.caja < caja0, "obra entregada y pagada");
  ok(r.pasos.filter(p => p.tipo === "entregar-obra").length === 1, "entregada una sola vez");
});

// ---- Cierre anual ----
function hastaFinDeAnio(orq, e) { const r = orq.avanzar(e, { opId: "anio-2027-adv", semanas: 48 }); ok(r.ok && !r.parada, "48 semanas " + (r.codigo || JSON.stringify(r.parada))); return r.estado; }
prueba("INT-06", "cierre anual: cobra cuotas, cierra el ejercicio, informa lo que falta y no repite efectos", () => {
  const { orq } = entorno(); let e = comprarManto(nuevaCarrera(), "cot-manto");
  const antes = orq.cerrarAnio(e, { opId: "cierre-prematuro" }); ok(!antes.ok && antes.codigo === "ejercicio_no_terminado" && antes.estado === e, "no se cierra antes de tiempo");
  e = hastaFinDeAnio(orq, e); ok(e.calendario.reloj.cierres["2027"], "el reloj registró el cierre 2027 una vez");
  const caja0 = e.libro.fondos.caja, inv0 = copia(e.inventario), enc0 = copia(e.encargos), hist0 = e.libro.movimientos.length, ej0 = e.cofrades.ejercicio;
  const c = orq.cerrarAnio(e, { opId: "cierre-2027-01" }); ok(c.ok && c.ejercicioCerrado === ej0, "cierre " + (c.codigo || c.mensaje));
  ok(c.estado.cofrades.ejercicio === ej0 + 1 && Object.keys(c.estado.cofrades.cobros).join() === "1,2", "ejercicio avanzado; cuota cobrada una vez por ejercicio (al inicio), no al cerrar: " + Object.keys(c.estado.cofrades.cobros));
  const ids = c.faltantes.map(f => f.id); ok(ids.includes("reputacion_parcial") && ids.includes("logros_sin_catalogo"), "faltantes explícitos: " + ids); ok(c.estado.reputaciones.historial.length === 1, "reputación evaluada (parcial) con métricas derivadas"); ok(c.estado.instalaciones.devengos["2027"] && c.estado.instalaciones.devengos["2027"].lineas.length >= 1, "mantenimiento devengado una vez con importes definidos");
  ok(JSON.stringify(c.estado.inventario) === JSON.stringify(inv0) && JSON.stringify(c.estado.encargos) === JSON.stringify(enc0) && c.estado.libro.movimientos.length > hist0 && c.estado.libro.movimientos.slice(0, hist0).every((m, i) => m.id === e.libro.movimientos[i].id), "inventario, contratos e historial conservados");
  const rep = orq.cerrarAnio(c.estado, { opId: "cierre-2027-01" }); ok(rep.repetida && rep.estado === c.estado, "misma orden: nada se repite");
  const otra = orq.cerrarAnio(c.estado, { opId: "cierre-2027-02" }); ok(!otra.ok && otra.codigo === "ejercicio_no_terminado", "otra orden: el año siguiente aún no ha terminado");
});

prueba("INT-07", "guardar/cargar a mitad de partida no repite gastos, premios ni decisiones; la temporada siguiente continúa", () => {
  const { orq, gu, reg } = entorno(); let e = comprarManto(nuevaCarrera(), "cot-manto");
  e = hastaFinDeAnio(orq, e); e = orq.cerrarAnio(e, { opId: "cierre-2027-01" }).estado;
  const g = gu.guardar(e, { ranura: "1", reemplazar: true }); ok(g.ok, "guardar");
  const l = gu.cargar({ ranura: "1" }); ok(l.ok && !l.vacio && l.estado.checksum === e.checksum, "cargar idéntico");
  const caja = l.estado.libro.fondos.caja, n = reg.guardados;
  ok(orq.cerrarAnio(l.estado, { opId: "cierre-2027-01" }).repetida === true, "tras cargar, el cierre no se repite");
  ok(orq.avanzar(l.estado, { opId: "anio-2027-adv", semanas: 48 }).repetida === true, "tras cargar, el avance no se repite");
  ok(reg.guardados === n && l.estado.libro.fondos.caja === caja, "sin guardados ni cobros extra");
  const s = orq.avanzar(l.estado, { opId: "temporada-2028-1", semanas: 4 }); ok(s.ok && s.semanasAvanzadas === 4 && s.estado.acciones.disponibles === 5 && s.estado.calendario.gameDate.startsWith("2028-"), "temporada siguiente");
  ok(Object.keys(s.estado.calendario.reloj.cierres).join() === "2027", "no hay cierre de 2028 todavía");
});

prueba("INT-08", "avance rápido (52 semanas en una orden) conserva reglas: acciones ≤ 5, un cierre por año y paradas coherentes", () => {
  const { orq } = entorno(); const e = nuevaCarrera(); const r = orq.avanzar(e, { opId: "rapido-un-anio", semanas: 52 });
  ok(r.ok && r.semanasAvanzadas === 52, "52 semanas " + (r.codigo || JSON.stringify(r.parada))); ok(r.estado.acciones.disponibles === 5 && Object.keys(r.estado.calendario.reloj.cierres).join() === "2027", "5 acciones y un solo cierre");
  const largo = orq.avanzar(e, { opId: "demasiadas-sem", semanas: 53 }); ok(!largo.ok && largo.codigo === "avance_invalido" && largo.estado === e, "límite de avance");
});

// ---- Procesión ----
function conPronostico(pred) {
  for (let sem = 1; sem < 400; sem++) { const e0 = nuevaCarrera(sem), r = X.ejecutar(e0, { operationId: OPS(), careerId: e0.careerId, revisionEsperada: e0.revision, tipo: "generar-pronostico", carga: {} }, REG, CTX); if (r.ok && pred(r.estado.procesion.meteo.pronostico.riesgo)) return r.estado; }
  throw new Error("sin semilla adecuada");
}
prueba("INT-09", "suspensión responsable: se registra sin penalización automática ni gasto; guardar/cargar no la repite", () => {
  const { orq, gu } = entorno(); const e = conPronostico(r => r === "alto" || r === "grave"), rep0 = copia(e.reputaciones), caja0 = e.libro.fondos.caja;
  const r = orq.procesion(e, { opId: "proc-suspende-1", paso: "decidir", opcion: "suspender", preparacion: 80 }); ok(r.ok, "suspender " + (r.codigo || r.mensaje));
  const E = r.estado, ej = String(E.cofrades.ejercicio), sus = E.reputaciones.suspensiones[ej];
  ok(E.procesion.estado === "suspendido" && sus && sus.responsable === true && sus.preparacionCorrecta === true, "suspensión responsable registrada");
  const sinSus = copia(E.reputaciones); delete sinSus.suspensiones; const sinSus0 = copia(rep0); delete sinSus0.suspensiones; ok(JSON.stringify(sinSus) === JSON.stringify(sinSus0), "ninguna penalización automática en reputación");
  ok(E.libro.fondos.caja === caja0 && E.procesion.balance && E.procesion.balance.estadoFinal === "suspendido", "balance cerrado sin coste");
  gu.guardar(E, { ranura: "1", reemplazar: true }); const L = gu.cargar({ ranura: "1" }).estado;
  const rep = orq.procesion(L, { opId: "proc-suspende-1", paso: "decidir", opcion: "suspender", preparacion: 80 }); ok(rep.repetida === true && rep.estado === L, "repetir la suspensión no cambia nada");
  const otra = orq.procesion(L, { opId: "proc-suspende-2", paso: "decidir", opcion: "suspender", preparacion: 80 }); ok(!otra.ok, "no se puede decidir dos veces");
});
prueba("INT-10", "aplazar mueve la jornada sin tocar la fecha de juego; sin preparación medida el balance no se inventa", () => {
  const { orq } = entorno(); const e = conPronostico(() => true), hoy = e.calendario.gameDate;
  const r = orq.procesion(e, { opId: "proc-aplaza-001", paso: "decidir", opcion: "aplazar", nuevaJornada: "2027-04-01" }); ok(r.ok && r.estado.procesion.jornada === "2027-04-01" && r.estado.procesion.meteo.aplazamientos === 1 && r.estado.calendario.gameDate === hoy, "aplazada " + (r.codigo || ""));
  const pasada = entorno().orq.procesion(e, { opId: "proc-aplaza-002", paso: "decidir", opcion: "aplazar", nuevaJornada: "2027-03-26" }); ok(pasada.ok, "otra jornada válida " + pasada.codigo + pasada.mensaje);
  const f = orq.procesion(r.estado, { opId: "proc-final-0001", paso: "finalizar" }); ok(!f.ok && f.codigo === "balance_no_disponible" && f.estado === r.estado, "no hay balance antes de terminar");
  const s = orq.procesion(conPronostico(() => true), { opId: "proc-suspende-3", paso: "decidir", opcion: "suspender" }); ok(s.ok && s.faltantes.some(x => x.id === "preparacion_parcial") && s.estado.procesion.balance && s.estado.procesion.balance.parcial === true && s.estado.procesion.balance.preparacion === null, "suspensión: balance parcial conservado, sin nota inventada");
});

prueba("INT-11", "guardado atómico: si falla no se promueve el estado ni se notifica; si funciona, un guardado y notificación después", () => {
  let fallar = true; const { orq, reg } = entorno(7, () => fallar); const e = comprarManto(nuevaCarrera(), "cot-manto");
  const r = orq.avanzar(e, { opId: "av-atomico-01", semanas: 3 }); ok(!r.ok && r.codigo === "no_guardado" && r.estado === e && reg.notif === 0, "fallo de guardado");
  fallar = false; const r2 = orq.avanzar(e, { opId: "av-atomico-01", semanas: 3 }); ok(r2.ok && reg.guardados === 1 && reg.notif === 1 && r2.estado !== e, "reintento correcto: 1 guardado, 1 notificación");
  ok(reg.nots[0].length >= 0 && reg.nots[0].length !== undefined, "notificación emitida tras guardar");
});

prueba("INT-12", "una orden suelta (ordenar) guarda y notifica; repetida no", () => {
  const { orq, reg } = entorno(); const e = nuevaCarrera(), k = { operationId: "orden-suelta-001", careerId: e.careerId, revisionEsperada: e.revision, tipo: "cotizar-articulo", carga: { id: "cot-x", articuloId: "manto-prueba" } };
  const a = orq.ordenar(e, k); ok(a.ok && reg.guardados === 1, "guardada"); const b = orq.ordenar(a.estado, k); ok(b.ok && b.repetida && reg.guardados === 1, "repetida no vuelve a guardar");
});


prueba("INT-13", "intentos sin dinero y sin acciones: rechazo sin tocar estado, RNG ni dinero; patrimonio protegido no se vende ni se compra", () => {
  const { orq } = entorno(); const pobre = nuevaCarrera();   // el manto caro (fixture) cuesta 990.000 €, más que la caja
  let e = paso(pobre, "cotizar-articulo", { id: "cot-pobre", articuloId: "manto-caro" });
  const r = orq.ordenar(e, { operationId: "orden-pobre-001", careerId: e.careerId, revisionEsperada: e.revision, tipo: "confirmar-compra", carga: Object.assign({ cotizacionId: "cot-pobre" }, CB) });
  ok(!r.ok && r.codigo === "caja_libre_insuficiente" && r.estado === e, "sin dinero: " + r.codigo);
  let s = nuevaCarrera(); s = copia(s); s.acciones.disponibles = 0; s = X.sellar(s);
  const q = X.ejecutar(s, { operationId: "orden-sin-acc-01", careerId: s.careerId, revisionEsperada: s.revision, tipo: "cotizar-articulo", carga: { id: "cot-sa", articuloId: "manto-prueba" } }, REG, CTX);
  const c = X.ejecutar(q.estado, { operationId: "orden-sin-acc-02", careerId: s.careerId, revisionEsperada: q.estado.revision, tipo: "confirmar-compra", carga: Object.assign({ cotizacionId: "cot-sa" }, CB) }, REG, CTX);
  ok(!c.ok && c.codigo === "acciones_insuficientes" && c.estado === q.estado, "sin acciones: " + c.codigo);
  const base = nuevaCarrera(); const trono = base.inventario.find(x => x.id === "trono-antiguo-ecce"); ok(trono && trono.protegido === true && trono.costePagado === null && trono.origen === "inicial", "el antiguo trono es patrimonio inicial protegido, sin coste");
  const v = X.ejecutar(base, { operationId: "venta-trono-0001", careerId: base.careerId, revisionEsperada: base.revision, tipo: "vender-bien", carga: { id: "trono-antiguo-ecce" } }, REG, CTX); ok(!v.ok && v.estado === base, "no se puede vender patrimonio protegido: " + v.codigo);
  ok(base.libro.fondos.caja === 5000000 + 600 * 2000 && base.acciones.disponibles === 5, "el patrimonio inicial no costó dinero ni acciones");
});

prueba("INT-14", "continuidad después de 2031: seis ejercicios consecutivos, un cierre por año y cofrades sin reiniciarse", () => {
  const { orq } = entorno(); let e = nuevaCarrera(); const ej0 = e.cofrades.ejercicio;
  for (let a = 2027; a <= 2032; a++) {
    const av = orq.avanzar(e, { opId: "avance-anio-" + a, semanas: a === 2027 ? 48 : 52 }); ok(av.ok && !av.parada, a + " avance " + (av.codigo || JSON.stringify(av.parada))); e = av.estado;
    if (!e.calendario.reloj.cierres[String(a)]) { const mas = orq.avanzar(e, { opId: "avance-extra-" + a, semanas: 1 }); ok(mas.ok, "semana extra"); e = mas.estado; }
    if (e.calendario.reloj.cierres[String(a)]) { const c = orq.cerrarAnio(e, { opId: "cierre-anual-" + a }); ok(c.ok && c.ejercicioCerrado === ej0 + (a - 2027), a + " cierre " + (c.codigo || c.mensaje || "")); e = c.estado; }
    else throw new Error("sin cierre de reloj para " + a + " en " + e.calendario.gameDate);
  }
  ok(e.cofrades.ejercicio === ej0 + 6 && Object.keys(e.calendario.reloj.cierres).join() === "2027,2028,2029,2030,2031,2032", "seis cierres: " + Object.keys(e.calendario.reloj.cierres));
  ok(X.validarEstado(e).length === 0 && e.acciones.disponibles <= 5, "estado válido");
});

prueba("INT-15", "guardar/cargar conserva RNG, deuda, inventario y contratos; reanudar la procesión en marcha continúa en el mismo tramo", () => {
  const { orq, gu } = entorno(); let e = comprarManto(nuevaCarrera(), "cot-manto"); e = paso(e, "generar-pronostico", {}); e = paso(e, "decidir", { opcion: "salir", confirmarRiesgo: true }); e = paso(e, "iniciar-marcha", {}); e = paso(e, "avanzar", { todos: 50 });
  gu.guardar(e, { ranura: "1", reemplazar: true }); const L = gu.cargar({ ranura: "1" }).estado;
  ok(JSON.stringify(L.rng) === JSON.stringify(e.rng) && JSON.stringify(L.inventario) === JSON.stringify(e.inventario) && JSON.stringify(L.encargos) === JSON.stringify(e.encargos) && JSON.stringify(L.economia) === JSON.stringify(e.economia), "RNG, inventario, contratos y deuda intactos");
  ok(L.procesion.estado === "en-marcha" && L.procesion.secciones[0].cabeza === e.procesion.secciones[0].cabeza, "tramo conservado"); const a = paso(L, "avanzar", { todos: 10 }), b = paso(e, "avanzar", { todos: 10 }); ok(a.procesion.secciones[0].cabeza === b.procesion.secciones[0].cabeza, "reanudar = continuar sin guardar");
});

const PREV = { prevision: { superavitPrevisto: 300000, ahorrosNetos: 0 } }, CTXP = Object.assign({}, CTX, PREV);
const pasoC = (e, tipo, carga, c) => { const r = X.ejecutar(e, { operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, c || CTXP); ok(r.ok, `${tipo}: ${r.codigo} ${r.mensaje}`); return r.estado; };
const pasoCErr = (e, tipo, carga, c) => X.ejecutar(e, { operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, c || CTXP);
const PRESTAMO = { id: "prestamo-sala", destino: "instalacion", precio: 1000000, aportacionPropia: 300000, anios: 5, tipoBps: 500, conceptoEs: "Préstamo", conceptoGl: "Préstamo" };
prueba("INT-16", "préstamo nuevo: firma, primer vencimiento a un año, calendario fechado, principal e intereses separados y pagos anuales sin repetir", () => {
  const { orq } = entorno(7, null, CTXP); let e = pasoC(nuevaCarrera(), "contratar-prestamo", PRESTAMO); const l0 = e.economia.prestamos["prestamo-sala"];
  ok(l0.firma === "2027-02-01" && l0.primerVencimiento === "2028-02-01" && l0.calendario.length === 5 && l0.calendario.every((c, i) => c.fecha === (2028 + i) + "-02-01"), "contrato fechado");
  const snap = JSON.stringify(l0.calendario.map(c => [c.principal, c.interes]));
  let r = orq.avanzar(e, { opId: "prestamo-av-0001", semanas: 52 }); ok(r.ok && !r.parada, "52 semanas"); r = orq.avanzar(r.estado, { opId: "prestamo-av-0002", semanas: 2 }); ok(r.ok, "otras 2"); const E2 = r.estado, l1 = E2.economia.prestamos["prestamo-sala"];
  ok(l1.pagadas === 1 && l1.amortizado === l0.calendario[0].principal && JSON.stringify(l1.calendario.map(c => [c.principal, c.interes])) === snap, "primer pago en su fecha y contrato sin recalcular");
  const mv = E2.libro.movimientos.filter(m => /prestamo-sala/.test(m.concepto + m.conceptoEs) || m.categoria === "prestamo-amortizacion" || m.categoria === "intereses"); ok(mv.some(m => m.categoria === "prestamo-amortizacion") && mv.some(m => m.categoria === "intereses"), "principal e intereses en movimientos distintos");
  const rep = orq.avanzar(E2, { opId: "prestamo-av-0002", semanas: 2 }); ok(rep.repetida && rep.estado === E2, "repetir no paga dos veces");
  const F = c0.ManagerFinanciacion; ok(F.fechaVto("2028-02-29", 1) === "2029-02-28" && F.fechaVto("2028-02-29", 4) === "2032-02-29", "29 de febrero: último día de febrero cuando corresponde");
});
prueba("INT-17", "impago: sin dinero se registra obligación pendiente y el calendario sigue; no hay financiación automática", () => {
  const { orq } = entorno(7, null, CTXP); let e = pasoC(nuevaCarrera(), "contratar-prestamo", PRESTAMO); const libre = c0.ManagerEconomia.resumen(e).libre;
  e = pasoC(e, "registrar-gasto", { ambito: "ordinario", categoria: "administracion", importe: libre - 1000, conceptoEs: "Gasto de prueba", conceptoGl: "Gasto de proba" });
  let r = orq.avanzar(e, { opId: "impago-av-0001", semanas: 52 }); r = orq.avanzar(r.estado, { opId: "impago-av-0002", semanas: 2 }); ok(r.ok && !r.parada, "no se detiene: " + JSON.stringify(r.parada)); const E2 = r.estado;
  ok(r.impagos.length === 1 && Object.values(E2.economia.obligaciones).some(o => o.tipo === "cuota-prestamo"), "obligación pendiente registrada");
  ok(E2.libro.fondos.caja >= 1000 && E2.economia.prestamos["prestamo-sala"].pagadas === 1, "sin préstamo automático; el calendario avanza a la cuota 2");
  const r3 = orq.avanzar(E2, { opId: "impago-av-0003", semanas: 52 }); ok(r3.ok, "sigue avanzando");
});
prueba("INT-18", "piezas: propia cedida vuelve conservando identidad; ajena recibida se retira sin venta ni ingreso; devolución idempotente y persistente", () => {
  const { orq, gu } = entorno(7, null, Object.assign({}, CTX, { espacioLibre: 10 })); const CX = Object.assign({}, CTX, { espacioLibre: 10 }); let e = nuevaCarrera();
  e = pasoC(e, "recibir-donacion", { id: "don-propia", nombre: { es: "Manto donado (FIXTURE)", gl: "Manto doado (FIXTURE)" }, tipo: "manto", espacio: 1, compatibleCon: [] }, CX);
  e = pasoC(e, "prestar-pieza", { pieza: "don-propia", entidad: "museo-prueba", retorno: "2027-02-15" }, CX);
  e = pasoC(e, "recibir-prestamo", { id: "pieza-ajena", nombre: { es: "Pieza ajena (FIXTURE)", gl: "Peza allea (FIXTURE)" }, tipo: "manto", espacio: 1, entidad: "museo-prueba", retorno: "2027-02-15" }, CX);
  const v = X.ejecutar(e, { operationId: "venta-ajena-001", careerId: e.careerId, revisionEsperada: e.revision, tipo: "vender-bien", carga: { id: "pieza-ajena" } }, REG, CX); ok(!v.ok, "una pieza ajena no se vende");
  const caja = e.libro.fondos.caja, hist0 = e.patrimonio.historial ? e.patrimonio.historial.length : 0;
  const r = orq.avanzar(e, { opId: "pieza-av-0001", semanas: 3 }); ok(r.ok && !r.parada, "avance " + (r.codigo || JSON.stringify(r.parada))); const E2 = r.estado;
  const propia = E2.inventario.find(x => x.id === "don-propia"); ok(propia && propia.prestado === false && propia.origen === "donacion" && !E2.patrimonio.prestamos["don-propia"], "propia: vuelve disponible con su identidad");
  ok(!E2.inventario.some(x => x.id === "pieza-ajena") && !E2.patrimonio.prestamos["pieza-ajena"] && E2.libro.fondos.caja === caja, "ajena: retirada sin ingresos ni venta");
  gu.guardar(E2, { ranura: "1", reemplazar: true }); const L = gu.cargar({ ranura: "1" }).estado; const rep = orq.avanzar(L, { opId: "pieza-av-0001", semanas: 3 }); ok(rep.repetida && JSON.stringify(L.inventario) === JSON.stringify(E2.inventario), "idempotente tras guardar/cargar");
  // cesión de una donación pendiente: espacio reservado desde la salida y retorno al vencer
  let c = nuevaCarrera(); c = pasoC(c, "recibir-donacion", { id: "don-cedida", nombre: { es: "Donación (FIXTURE)", gl: "Doazón (FIXTURE)" }, tipo: "manto", espacio: 3, compatibleCon: [] }, Object.assign({}, CTX, { espacioLibre: 0 }));
  const libre0 = c0.ManagerInstalaciones.espacio(c, CTX).libre; c = pasoC(c, "ceder-donacion", { id: "don-cedida", entidad: "museo-prueba", retorno: "2027-02-10" }, CX);
  ok(c0.ManagerInstalaciones.espacio(c, CTX).libre === libre0 - 3, "el espacio queda reservado desde la salida");
  const rc = entorno(8, null, CX).orq.avanzar(c, { opId: "cesion-av-0001", semanas: 2 }); if (process.env.DBG) console.log(JSON.stringify({ ok: rc.ok, c: rc.codigo, m: rc.detalle, e: rc.errores, p: rc.parada, i: rc.incidencias, d: rc.estado.patrimonio.donaciones["don-cedida"], f: rc.faltantes, g: rc.estado.calendario.gameDate })); ok(rc.ok && rc.estado.inventario.some(x => x.id === "don-cedida") && rc.estado.patrimonio.donaciones["don-cedida"].estado === "recibida", "al vencer la cesión la pieza vuelve al inventario");
});
prueba("INT-19", "mantenimiento: solo importes definidos, una vez por año, lo desconocido queda pendiente y no se interpreta como cero", () => {
  const { orq } = entorno(); let e = comprarManto(nuevaCarrera(), "cot-manto"); const av = orq.avanzar(e, { opId: "mant-av-0001", semanas: 48 }); e = av.estado;
  const c = orq.cerrarAnio(e, { opId: "mant-cierre-01" }); ok(c.ok, "cierre"); const d = c.estado.instalaciones.devengos["2027"];
  ok(d && d.lineas.every(l => Number.isSafeInteger(l.importe)) && d.total === d.lineas.reduce((s, l) => s + l.importe, 0), "solo líneas con importe definido");
  ok(d.desconocidos.length === 0 && !c.faltantes.some(f => f.id === "mantenimiento_importes_desconocidos"), "D1: el edificio inicial conserva sus gastos existentes y no genera pendiente ni línea nueva: " + d.desconocidos);
  { const { orq: o2 } = entorno(5); let e2 = comprarManto(nuevaCarrera(), "cot-manto"); e2 = o2.avanzar(e2, { opId: "mant-av-0002", semanas: 48 }).estado; const I = JSON.parse(JSON.stringify(e2.instalaciones)); I.edificios.local = { capacidad: 100, estado: "activo", mantenimientoCents: null, desde: "2027-01-04" }; I.principal = "local"; I.edificios.inicial.estado = "sustituido"; e2.instalaciones = I;
    const c2 = o2.cerrarAnio(e2, { opId: "mant-cierre-02" }); ok(c2.ok && c2.estado.instalaciones.devengos["2027"].desconocidos.includes("edificio:local") && c2.faltantes.some(f => f.id === "mantenimiento_importes_desconocidos"), "un edificio activo sin importe sigue como pendiente (no se supone 0)"); }
  const gastos = c.estado.libro.movimientos.filter(m => m.categoria === "mantenimiento"); ok(gastos.length === (d.total > 0 ? 1 : 0) && (gastos[0] ? gastos[0].importe === -d.total : true), "se devenga una sola vez");
});
prueba("INT-20", "suspender conserva gastos y obligaciones: no se devuelven ni se borran, y no hay penalización", () => {
  const { orq } = entorno(); let e = conPronostico(r => r === "alto" || r === "grave"); const caja0 = e.libro.fondos.caja, tienda = JSON.stringify(e.tienda), enc = JSON.stringify(e.economia);
  const r = orq.procesion(e, { opId: "susp-gastos-01", paso: "decidir", opcion: "suspender" }); ok(r.ok, "suspender"); const E2 = r.estado;
  ok(E2.libro.fondos.caja === caja0 && JSON.stringify(E2.tienda) === tienda && JSON.stringify(E2.economia) === enc, "gastos y contratos intactos");
  const b = E2.procesion.balance; ok(b && b.decision && b.decision.opcion === "suspender" && b.incidencias && b.parcial === true && b.tareas && b.tareas.tareas.length === 5, "balance conserva decisión, incidencias, preparación (parcial) y tareas");
  ok(E2.reputaciones.suspensiones[String(E2.cofrades.ejercicio)].responsable === true, "suspensión responsable registrada sin penalización");
});

prueba("INT-21", "partidas antiguas: préstamo sin firma ni calendario fechado no se recalcula, se avisa; sin devengos previos el cierre funciona; cuota sin cobrar bloquea el cierre sin cobro retroactivo", () => {
  const { orq } = entorno(7, null, CTXP); let e = pasoC(nuevaCarrera(), "contratar-prestamo", PRESTAMO); const v = copia(e), l = v.economia.prestamos["prestamo-sala"];
  delete l.firma; delete l.primerVencimiento; l.calendario.forEach(c => delete c.fecha); delete v.instalaciones.devengos; const viejo = X.sellar ? X.sellar(v) : v;
  const cal0 = JSON.stringify(l.calendario), r = orq.avanzar(viejo, { opId: "viejo-av-00001", semanas: 2 });
  ok(r.ok && r.faltantes.some(f => f.id === "prestamo_antiguo_sin_calendario_fechado") && JSON.stringify(r.estado.economia.prestamos["prestamo-sala"].calendario) === cal0, "aviso y contrato intacto: " + (r.codigo || ""));
  const orq2 = entorno(9, null, CTXP).orq; const t = orq2.avanzar(nuevaCarrera(7, undefined, true), { opId: "viejo-av-00002", semanas: 52 }); const t2 = orq2.avanzar(t.estado, { opId: "viejo-av-00003", semanas: 2 });
  const caja = t2.estado.libro.fondos.caja; let t3 = t2; for (let i = 0; i < 6 && !t3.estado.calendario.reloj.cierres["2027"]; i++) t3 = orq2.avanzar(t3.estado, { opId: "viejo-av-1000" + i, semanas: 1 }); const c = orq2.cerrarAnio(t3.estado, { opId: "viejo-cierre-01" });
  ok(c.faltantes.some(f => f.id === "cuota_ejercicio_sin_cobrar") && c.incidencias.some(i => i.codigo === "cuota_ejercicio_sin_cobrar") && c.estado.cofrades.ejercicio === t3.estado.cofrades.ejercicio, "cuota sin cobrar: incidencia y cierre bloqueado");
  ok(!c.estado.libro.movimientos.some(m => m.categoria === "cuotas" && m.fecha > "2027-12-01"), "sin cobro retroactivo al cerrar");
});

prueba("INT-22", "catálogo EUR (71 ofertadas + 1 excluida): espacio por tipo, encargo 30/70 con fase de fabricación, meses de calendario, entrega, cancelación, mantenimiento una vez y sin doble clic", () => {
  const T = c0.ManagerTienda, I = c0.ManagerInstalaciones, CAT = c0.CATALOGO_V3_EUR, CX = Object.assign({}, CTXP, { catalogo: CAT }); CX.espacioLibre = e => I.espacioLibre(e, CX);
  ok(CAT.articulos.length === 71 && CAT.excluidas.length === 1 && CAT.excluidas[0].id === "x-a054" && new Set(CAT.articulos.map(a => a.id)).size === 71 && CAT.articulos.every(a => T.ofertable(a).ok && T.CATEGORIAS.includes(a.category)), "71 ofertables y 1 excluida por la decisión de no incluir relevos");
  ok(CAT.articulos.every(a => Number.isSafeInteger(a.price_cents) && a.price_cents > 0 && Number.isSafeInteger(a.recurring_cents)) && CAT.articulos.find(a => a.id === "x-a046").price_cents === 480000, "céntimos enteros (p. ej. faroles 4.800 €)");
  ok(CAT.articulos.every(a => [0, 1, 2, 3].includes(a.espacio) && (a.tipo !== "servicio" || a.espacio === 0)) && CAT.articulos.filter(a => a.espacio > 0).length >= 30 && CAT.articulos.filter(a => a.espacioClase === "lote").every(a => a.espacio === 1 && a.loteUnidades > 0), "D3: espacio por tipo (servicios 0, lotes 1 con tamaño documentado), no cero en todo el catálogo");
  ok(CAT.articulos.every(a => a.contrato.anticipoBps === 3000 && a.contrato.reembolsoAntesBps === 10000 && a.contrato.reembolsoDespuesBps === 0) && CAT.articulos.filter(a => a.tipo === "servicio").every(a => a.vidaMeses === 8) && CAT.articulos.filter(a => a.tipo === "equipo").every(a => a.vidaMeses === null), "D4 30/70 y D6 vida de servicios en meses");
  ok(CAT.articulos.filter(a => a.tipo === "servicio" && ["formacion", "documental"].includes(a.category)).every(a => a.efectoPersiste === true) && CAT.articulos.filter(a => a.tipo === "servicio" && !["formacion", "documental"].includes(a.category)).every(a => a.efectoPersiste === false), "la formación y la documentación no se pierden al caducar el servicio");
  ok(T.sumarMeses("2027-01-31", 1) === "2027-02-28" && T.sumarMeses("2027-12-15", 2) === "2028-02-15" && T.sumarMeses("2028-01-31", 1) === "2028-02-29", "meses de calendario con ajuste a fin de mes");
  const { orq } = entorno(7, null, CX); let e = nuevaCarrera(); const caja0 = e.libro.fondos.caja, acc0 = e.acciones.disponibles;
  ok(T.ficha(e, CAT.articulos.find(a => a.id === "x-a005"), CX).bloqueos.some(b => b.codigo === "requisito_no_cumplido"), "x-a005 bloqueado hasta recibir x-a001");
  e = pasoC(e, "cotizar-articulo", { id: "cot-esc", articuloId: "x-a001" }, CX); const q = e.tienda.cotizaciones["cot-esc"]; ok(q.plazoMeses === 1 && q.fabricacionDias === 14 && q.reembolsoAntesBps === 10000 && q.reembolsoDespuesBps === 0 && q.espacio === 3, "la cotización muestra las condiciones antes de confirmar");
  const cmdC = { operationId: "compra-esc-0001", careerId: e.careerId, revisionEsperada: e.revision, tipo: "confirmar-compra", carga: Object.assign({ cotizacionId: "cot-esc" }, CB) };
  const r1 = orq.ordenar(e, cmdC); ok(r1.ok, "encargar: " + r1.codigo + r1.mensaje); const r2 = orq.ordenar(r1.estado, cmdC); ok(r2.repetida && r2.estado.libro.fondos.caja === caja0 - 5970, "doble clic: un solo cobro");
  ok(r1.estado.libro.fondos.caja === caja0 - 5970 && r1.estado.acciones.disponibles === acc0 - 1 && !r1.estado.inventario.some(x => x.articuloId === "x-a001"), "30 % al formalizar (59,70 €), 1 acción; aún no utilizable");
  ok(r1.estado.economia.compromisos["cot-esc"].importe === 13930 && r1.estado.tienda.pedidos["cot-esc"].contrato.inicioFabricacion === "2027-02-15" && r1.estado.tienda.pedidos["cot-esc"].fechaEntrega === "2027-03-01" && T.faseDe(r1.estado.tienda.pedidos["cot-esc"], "2027-02-10") === "formalizado" && T.faseDe(r1.estado.tienda.pedidos["cot-esc"], "2027-02-15") === "en-fabricacion", "70 % reservado desde el inicio; fabricación desde 14 días; entrega a 1 mes de calendario");
  const sin = orq.avanzar(r1.estado, { opId: "ent-esc-av-000", semanas: 3 }); ok(sin.ok && !sin.estado.inventario.some(x => x.articuloId === "x-a001") && sin.estado.libro.fondos.caja === caja0 - 5970, "sin entregar no se cobra el resto");
  const av = orq.avanzar(sin.estado, { opId: "ent-esc-av-001", semanas: 1 }); const it = av.estado.inventario.find(x => x.articuloId === "x-a001"); ok(av.ok && it && it.entregado === "2027-03-01" && it.caduca === null && av.estado.libro.fondos.caja === caja0 - 19900, "entrega el 01/03, 70 % restante cobrado en la entrega: " + (av.codigo || ""));
  ok(T.ficha(av.estado, CAT.articulos.find(a => a.id === "x-a005"), CX).bloqueos.length === 0, "x-a005 desbloqueado");
  const dup = pasoCErr(av.estado, "cotizar-articulo", { id: "cot-esc2", articuloId: "x-a001" }, CX); ok(!dup.ok && /ya_adquirido|articulo/.test(dup.codigo), "único: no se repite la compra (" + dup.codigo + ")");
  // cancelación: antes de fabricar devuelve el adelanto; después no, y se libera el saldo
  const orden = (st, id, art) => { const a = pasoC(st, "cotizar-articulo", { id, articuloId: art }, CX); return pasoC(a, "confirmar-compra", Object.assign({ cotizacionId: id }, CB), CX); };
  let ca = orden(nuevaCarrera(), "cot-can-a", "x-a003"); const cajaA = ca.libro.fondos.caja; ca = pasoC(ca, "cancelar-compra", Object.assign({ id: "cot-can-a" }, CB), CX); ok(ca.libro.fondos.caja === nuevaCarrera().libro.fondos.caja && !ca.economia.compromisos["cot-can-a"] && ca.tienda.pedidos["cot-can-a"].faseAlCancelar === "formalizado", "antes de fabricar: adelanto devuelto y saldo liberado");
  let cb = orden(nuevaCarrera(), "cot-can-b", "x-a003"); cb = entorno(7, null, CX).orq.avanzar(cb, { opId: "can-av-000001", semanas: 3 }).estado; const cajaB = cb.libro.fondos.caja; cb = pasoC(cb, "cancelar-compra", Object.assign({ id: "cot-can-b" }, CB), CX); ok(cb.libro.fondos.caja === cajaB && !cb.economia.compromisos["cot-can-b"] && cb.tienda.pedidos["cot-can-b"].faseAlCancelar === "en-fabricacion", "tras empezar la fabricación: sin reembolso, saldo no ejecutado liberado y nada cobrado");
  // espacio: la reserva histórica (25 de 40) deja 15 unidades; los pedidos reservan espacio desde el inicio
  let es = nuevaCarrera(); const vol = CAT.articulos.filter(a => a.espacio === 3 && a.requirements.ninguno === true).slice(0, 6); ok(vol.length === 6, "hay 6 voluminosos sin requisito");
  for (let i = 0; i < 5; i++) es = orden(es, "cot-vol-" + i, vol[i].id); const libreAntes = I.espacio(es, CX); ok(libreAntes.pedidosReservados === 15, "cinco voluminosos reservan 15 unidades");
  const rest = entorno(7, null, CX).orq.avanzar(es, { opId: "esp-av-000001", semanas: 1 }).estado; const sinEsp = pasoCErr(pasoC(rest, "cotizar-articulo", { id: "cot-vol-5", articuloId: vol[5].id }, CX), "confirmar-compra", Object.assign({ cotizacionId: "cot-vol-5" }, CB), CX); ok(!sinEsp.ok && sinEsp.codigo === "sin_espacio", "sin espacio libre no se encarga: " + sinEsp.codigo);
  let f = av.estado; for (let i = 0; i < 6 && !f.calendario.reloj.cierres["2027"]; i++) f = orq.avanzar(f, { opId: "ent-esc-av-10" + i, semanas: i ? 1 : 44 }).estado;
  const c = orq.cerrarAnio(f, { opId: "esc-cierre-0001" }); ok(c.ok, "cierre " + (c.codigo || "")); const d = c.estado.instalaciones.devengos["2027"], l = d.lineas.find(x => /x-a001/.test(JSON.stringify(x)));
  ok(l && l.importe === 597, "mantenimiento conocido del artículo: 5,97 € una vez (no se prorratea: la regla del 2 % afecta solo a instalaciones): " + JSON.stringify(d.lineas));
  ok(c.estado.libro.movimientos.filter(m => m.categoria === "mantenimiento").length === 1, "un solo gasto de mantenimiento"); const c2 = orq.cerrarAnio(c.estado, { opId: "esc-cierre-0001" }); ok(c2.repetida, "cierre repetido sin efectos");
});
prueba("INT-23", "D1 obras normales: precios y plazos documentados, 30/70, base obligatoria de la ampliación, mantenimiento 2 % prorrateado, sustituido sin doble cobro", () => {
  const CON = c0.CONTENIDO_V3, CX = Object.assign({}, CTXP, { edificios: CON.edificios, actividades: CON.actividades }), I = CON.edificios.items.find(x => x.id === "local");
  ok(I.precioCents === 1500000 && I.mantenimientoCents === 30000 && I.semanas === 12 && CON.edificios.items.map(x => x.semanas).join() === "8,12,16,24,32", "2 % de 15.000 € = 300 €/año; plazos 8/12/16/24/32");
  const { orq } = entorno(3, null, CX); let e = nuevaCarrera(3, 20000000), caja0 = e.libro.fondos.caja;
  ok(!pasoCErr(e, "contratar-obra", Object.assign({ edificio: "ampliado" }, CB), CX).ok, "la ampliación exige el almacén activo"); ok(!pasoCErr(e, "contratar-obra", Object.assign({ edificio: "inicial" }, CB), CX).ok, "el nivel inicial no se compra");
  e = pasoC(e, "contratar-obra", Object.assign({ edificio: "local" }, CB), CX); ok(e.libro.fondos.caja === caja0 - 450000, "30 % al formalizar (4.500 €)");
  ok(!pasoCErr(e, "contratar-obra", Object.assign({ edificio: "almacen" }, CB), CX).ok, "una sola obra en marcha");
  let av = orq.avanzar(e, { opId: "obra-av-0001", semanas: 11 }); ok(av.ok && av.estado.instalaciones.principal === "inicial" && av.estado.libro.fondos.caja === caja0 - 450000, "a las 11 semanas aún no se entrega ni se cobra el resto");
  av = orq.avanzar(av.estado, { opId: "obra-av-0002", semanas: 1 }); const f = av.estado; ok(av.ok && f.instalaciones.principal === "local" && f.libro.fondos.caja === caja0 - 1500000 && f.instalaciones.edificios.inicial.estado === "sustituido", "al entregar: 70 % restante y local activo: " + f.instalaciones.principal);
  const hasta = f.instalaciones.edificios.local.desde; ok(hasta === "2027-04-26", "entrega a las 12 semanas del 01/02: " + hasta);
  let g = f; for (let i = 0; i < 3 && !g.calendario.reloj.cierres["2027"]; i++) g = orq.avanzar(g, { opId: "obra-av-1" + i, semanas: i ? 1 : 40 }).estado;
  const c = orq.cerrarAnio(g, { opId: "obra-cierre-001" }); ok(c.ok, "cierre " + c.codigo); const d = c.estado.instalaciones.devengos["2027"], l = d.lineas.filter(x => x.origen === "edificio:local");
  const dias = Math.round((Date.UTC(2028, 0, 1) - Date.UTC(2027, 3, 26)) / 86400000); ok(l.length === 1 && l[0].importe === Math.round(30000 * dias / 365) && d.lineas.every(x => x.origen !== "edificio:inicial"), "mantenimiento prorrateado desde la entrega (" + dias + " días): " + JSON.stringify(d.lineas));
  ok(c.estado.libro.movimientos.filter(m => m.categoria === "mantenimiento").length === 1 && d.desconocidos.length === 0, "un solo gasto y sin pendientes");
  const c2 = orq.cerrarAnio(c.estado, { opId: "obra-cierre-001" }); ok(c2.repetida, "cierre repetido sin efectos");
  // sustitución: almacén tras local; el local cesa en la fecha y la suma anual nunca excede un año de cada uno
  let h = pasoC(f, "contratar-obra", Object.assign({ edificio: "almacen" }, CB), CX); const orq3 = entorno(3, null, CX).orq, hv = orq3.avanzar(h, { opId: "obra-av-2001", semanas: 16 }); h = hv.estado; ok(h.instalaciones.principal === "almacen" && h.instalaciones.edificios.local.estado === "sustituido" && JSON.stringify(h.instalaciones.edificios).length > 0 && h.instalaciones.edificios.local.estado === "sustituido" && h.instalaciones.edificios.local.hasta === h.instalaciones.edificios.almacen.desde, "el local cesa el día en que entra el almacén: " + JSON.stringify(h.instalaciones.edificios));
  let k = pasoC(h, "contratar-obra", Object.assign({ edificio: "ampliado" }, CB), CX); ok(k.instalaciones.obras[Object.keys(k.instalaciones.obras).pop()].modo === "ampliacion" && k.instalaciones.obras[Object.keys(k.instalaciones.obras).pop()].mantenimientoCents === 80000, "ampliación: 800 € totales = almacén 600 + incremento 200");
  ok(X.validarEstado(k).length === 0, "estado válido");
});
prueba("INT-24", "D2 actividades: coste y acciones, límites por temporada y mes, imagen/conflicto, acción social variable, exposición con espacio, participación sin abuso", () => {
  const CON = c0.CONTENIDO_V3, CX = Object.assign({}, CTXP, { edificios: CON.edificios, actividades: CON.actividades }), prog = (e, id, fecha, extra) => pasoCErr(e, "programar-actividad", Object.assign({ actividadId: id, fecha }, CB, extra || {}), CX);
  ok(CON.actividades.items.every(a => c0.ManagerAgenda.completa(a)), "las seis actividades son completas"); let e = paso(nuevaCarrera(4, 20000000), "iniciar-agenda", {}); const caja0 = e.libro.fondos.caja, acc0 = e.acciones.disponibles;
  let r = prog(e, "besapies", "2027-03-05"); ok(r.ok && r.estado.libro.fondos.caja === caja0 - 15000 && r.estado.acciones.disponibles === acc0 - 1, "besapiés: 150 € y 1 acción " + r.codigo + " " + r.mensaje); e = r.estado;
  r = prog(e, "besapies", "2027-04-05"); ok(!r.ok && r.codigo === "limite_temporada", "máximo uno por temporada: " + r.codigo);
  r = prog(e, "besamanos", "2027-03-05"); ok(!r.ok && r.codigo === "conflicto_calendario", "conflicto de calendario con otro acto de imagen: " + r.codigo);
  r = prog(e, "besamanos", "2027-03-12"); ok(r.ok, "besamanos otro día"); e = r.estado;
  const rep = prog(e, "besamanos", "2027-03-12"); ok(!rep.ok, "repetir la misma orden no se acepta");
  r = prog(e, "grupo-joven", "2027-03-20"); ok(r.ok && r.estado.libro.fondos.caja === e.libro.fondos.caja - 7500, "Grupo Joven 75 €"); e = r.estado; r = prog(e, "grupo-joven", "2027-03-27"); ok(!r.ok && r.codigo === "limite_mensual", "una al mes: " + r.codigo);
  r = prog(e, "accion-social", "2027-03-22", { costeCents: 2000 }); ok(!r.ok && r.codigo === "coste_fuera_de_rango", "acción social < 50 €: " + r.codigo); r = prog(e, "accion-social", "2027-03-22", { costeCents: 60000 }); ok(!r.ok, "acción social > 500 €");
  r = prog(e, "accion-social", "2027-03-22", { costeCents: 12345 }); ok(r.ok && r.estado.libro.fondos.caja === e.libro.fondos.caja - 12345, "acción social elegida por el jugador (123,45 €)"); e = r.estado;
  r = prog(e, "exposicion-basica", "2027-05-10"); ok(!r.ok && ["sin_piezas", "espacio_incompatible"].includes(r.codigo), "exposición exige piezas y espacio compatible: " + r.codigo);
  // realizar: cuenta para participación, una sola vez, sin XP/reputación por repetir
  const { orq } = entorno(4, null, CX); let g = orq.avanzar(e, { opId: "act-av-0001", semanas: 8 }).estado; const clave = Object.keys(g.calendario.agenda.programadas).find(k => /^besapies/.test(k));
  r = prog(g, "colaboracion-cultural", "2027-06-01"); ok(r.ok && r.estado.acciones.disponibles === g.acciones.disponibles - 2, "colaboración cultural: 2 acciones"); const re = pasoC(g, "realizar-actividad", { clave }, CX); ok(re.cofrades.contadores.actividades.length === 1 && re.libro.fondos.caja === g.libro.fondos.caja, "realizar cuenta como participación sin cobrar otra vez");
  ok(!pasoCErr(re, "realizar-actividad", { clave }, CX).ok, "no se realiza dos veces"); ok(X.validarEstado(re).length === 0, "estado válido");
});
prueba("INT-25", "D5 indicadores derivados: solo recibidos y activos, servicio caduca (formación no), tope +12, coordinación a reputación sin reaplicar al cargar", () => {
  const CAT = c0.CATALOGO_V3_EUR, IND = c0.ManagerIndicadores, CX = Object.assign({}, CTXP, { catalogo: CAT }), conEf = (ind, f) => CAT.articulos.filter(a => a.effects.some(x => x.indicador === ind) && f(a));
  let e = nuevaCarrera(); ok(IND.IDS.every(i => IND.calcular(e, CX)[i].valor === 50 && IND.calcular(e, CX)[i].bonus === 0), "sin recibir nada: valor inicial de simulación 50 y sin bonus (los pedidos no cuentan)");
  const svc = CAT.articulos.find(a => a.tipo === "servicio" && !a.efectoPersiste && a.effects.length), ind = svc.effects[0].indicador, ent = (a, f, c) => ({ id: "bien-" + a.id, origen: "pedido:" + a.id, costePagado: 1, articuloId: a.id, entregado: f, caduca: c, efectoPersiste: a.efectoPersiste === true });
  const x = JSON.parse(JSON.stringify(e)); x.inventario.push(ent(svc, "2027-02-01", c0.ManagerTienda.sumarMeses("2027-02-01", 8))); ok(IND.calcular(x, CX)[ind].bonus === svc.effects[0].valor, "servicio recibido: efecto activo");
  x.calendario.gameDate = "2027-10-01"; ok(IND.calcular(x, CX)[ind].bonus === 0 && IND.calcular(x, CX)[ind].caducados.length === 1, "al vencer a los 8 meses de calendario deja de aportar (sin renovar ni cobrar)");
  const fm = CAT.articulos.find(a => a.tipo === "servicio" && a.efectoPersiste && a.effects.length), y = JSON.parse(JSON.stringify(e)); y.inventario.push(ent(fm, "2027-02-01", "2027-10-01")); y.calendario.gameDate = "2028-03-01"; ok(IND.calcular(y, CX)[fm.effects[0].indicador].bonus === fm.effects[0].valor, "la formación/documentación adquirida no se pierde al caducar el servicio");
  const todos = conEf("coordinacion", () => true), z = JSON.parse(JSON.stringify(e)); for (const a of todos) z.inventario.push(ent(a, "2027-02-01", null)); const bruto = IND.calcular(z, CX).coordinacion.bruto; ok(bruto > 12 && IND.calcular(z, CX).coordinacion.bonus === 12 && IND.calcular(z, CX).coordinacion.valor === 62, "tope +12 por indicador (bruto " + bruto + ")");
  const { orq } = entorno(5, null, CX); ok(!orq.derivarMetricas(e).componentes.organizacion || !orq.derivarMetricas(e).componentes.organizacion.coordinacion, "sin mejoras no se inventa coordinación");
  const dm = orq.derivarMetricas(z); ok(dm.componentes.organizacion.coordinacion.valor === 62 && !dm.faltan.includes("organizacion.coordinacion"), "con mejoras activas alimenta la rúbrica de organización · coordinación"); ok(JSON.stringify(IND.calcular(z, CX)) === JSON.stringify(IND.calcular(JSON.parse(JSON.stringify(z)), CX)), "cálculo puro: cargar o repetir no reaplica");
});
prueba("INT-26", "D8 XP anual: 5 × valoración, tope 500, una vez por ejercicio, nunca con valoración incompleta; simulación de tiempo hasta el nivel 100", () => {
  const cfg = Object.assign({}, CTXP.config || {}, { fuentesXp: { "gestion-anual": { max: 500 } } }), completa = v => () => ({ economia: { pagos: { valor: v, bruto: v }, reserva: { valor: v, bruto: v }, resultado: { valor: v, bruto: v } }, cofrades: { participacion: { valor: v, bruto: v }, captacion: { valor: v, bruto: v } }, patrimonio: { revisiones: { valor: v, bruto: v }, conservacion: { valor: v, bruto: v } }, actividades: { plan: { valor: v, bruto: v }, participacion: { valor: v, bruto: v } }, organizacion: { coordinacion: { valor: v, bruto: v }, decision: { valor: v, bruto: v }, preparacion: { valor: v, bruto: v } } });
  const cierre = (ctxX, op) => { const { orq } = entorno(11, null, ctxX); let e = nuevaCarrera(11); e = orq.avanzar(e, { opId: op + "-av", semanas: 48 }).estado; for (let i = 0; i < 3 && !e.calendario.reloj.cierres["2027"] && e.calendario.gameDate < "2027-12-30"; i++) e = orq.avanzar(e, { opId: op + "-a" + i, semanas: 1 }).estado; return { orq, r: orq.cerrarAnio(e, { opId: op + "-cierre" }) }; };
  const a = cierre(Object.assign({}, CTXP, { config: cfg }), "xp-a"); ok(a.r.ok && (a.r.estado.progresion.xp || 0) === 0 && a.r.faltantes.some(f => f.id === "xp_anual_valoracion_incompleta"), "valoración incompleta: no se concede XP y se avisa");
  const b = cierre(Object.assign({}, CTXP, { config: cfg, metricasExtra: completa(80) }), "xp-b"); const ev = b.r.estado.reputaciones.historial[0]; ok(b.r.ok && ev.parcial === false, "valoración completa: " + JSON.stringify(ev && ev.parcial));
  const esperado = Math.min(500, Math.round(5 * ev.global)); ok(b.r.estado.progresion.xp === esperado && b.r.estado.progresion.xpFuentes["gestion-anual-1"] === esperado && esperado > 0, "XP = 5 × " + ev.global + " = " + esperado);
  const b2 = b.orq.cerrarAnio(b.r.estado, { opId: "xp-b-cierre" }); ok(b2.repetida && b2.estado.progresion.xp === esperado, "repetir el cierre no concede otra vez");
  const b3 = b.orq.cerrarAnio(b.r.estado, { opId: "xp-b-cierre-otro" }); ok(b3.estado.progresion.xp === esperado, "otro opId para el mismo ejercicio tampoco duplica");
  // sin concesiones retroactivas: una carrera cargada sin XP anual no recibe XP al migrar (la concesión solo ocurre al cerrar un ejercicio)
  const c = cierre(Object.assign({}, CTXP, { config: Object.assign({}, cfg, { fuentesXp: {} }), metricasExtra: completa(80) }), "xp-c"); ok((c.r.estado.progresion.xp || 0) === 0, "sin fuente autorizada no hay XP");
  // simulación: años hasta el nivel 100 con XP anual constante (sin logros originales recuperados) y con el máximo teórico de los logros del diseño (9.800 XP)
  const xpNivel = n => 100 * (n - 1) + 5 * (n - 1) * (n - 2) / 2, anios = (xpAnual, base) => Math.ceil((xpNivel(100) - base) / xpAnual);
  ok(xpNivel(100) === 34155, "nivel 100 = 34.155 XP"); const tabla = [100, 90, 80, 70, 60].map(v => [v, Math.min(500, Math.round(5 * v)), anios(Math.min(500, Math.round(5 * v)), 0), anios(Math.min(500, Math.round(5 * v)), 9800)]);
  ok(tabla[0][2] === 69 && tabla[0][3] === 49, "con valoración 100: " + tabla[0][2] + " años sin logros; " + tabla[0][3] + " con los 9.800 XP de logros; tabla " + JSON.stringify(tabla));
  console.log("  [simulación D8] valoración → XP/año → años a nivel 100 (sin logros / con 9.800 XP de logros): " + JSON.stringify(tabla));
});
prueba("INT-30", "D9 provisional: valoración parcial con lista de métricas que faltan, regla versionada guardada y sin consecuencias irreversibles ni XP", () => {
  const cfg = Object.assign({}, CTXP.config || {}, { fuentesXp: { "gestion-anual": { max: 500 } } });
  const cierre = (ctxX, op) => { const { orq } = entorno(11, null, ctxX); let e = nuevaCarrera(11); e = orq.avanzar(e, { opId: op + "-av", semanas: 48 }).estado; for (let i = 0; i < 60 && !e.calendario.reloj.cierres["2027"]; i++) e = orq.avanzar(e, { opId: op + "-sem-" + i, semanas: 1 }).estado; return { orq, r: orq.cerrarAnio(e, { opId: op + "-cierre" }) }; };
  const { orq, r } = cierre(Object.assign({}, CTXP, { config: cfg }), "d9"), e = r.estado;
  const dm = orq.derivarMetricas(e); ok(dm.regla === "d9-provisional-1" && orq.REGLA_D9 === dm.regla, "la regla D9 lleva versión");
  ok(dm.faltan.includes("cofrades.captacion") && dm.faltan.includes("patrimonio.conservacion"), "lo que no tiene dato se enumera como falta (sin inventar)");
  ok(r.ok, "el cierre no se bloquea por D9: " + r.codigo + " " + r.mensaje);
  const h = (r.estado.reputaciones.historial || []).find(x => x.ejercicio === 1); ok(h && h.parcial === true && h.reglaValoracion === "d9-provisional-1" && Array.isArray(h.faltan) && h.faltan.length > 0, "queda registrada como valoración parcial con regla y faltantes");
  ok((r.estado.progresion.xp || 0) === 0 && !r.estado.reputaciones.propuestaDestitucion, "sin XP anual ni consecuencias irreversibles por valoración parcial");
  const r2 = orq.cerrarAnio(r.estado, { opId: "d9-cierre" }); ok(JSON.stringify(r2.estado.reputaciones.historial) === JSON.stringify(r.estado.reputaciones.historial), "repetir el cierre no duplica ni cambia la valoración");
});
prueba("INT-27", "D7 acontecimientos adaptados: contrato válido, exclusiones, EUR→céntimos una vez, cadenas, sorteo determinista, indicadores y banderas", () => {
  const B = c0.EVENTOS_V3_EUR, EV = c0.ManagerEventos; ok(B && B.items.length === 70 && B.excluidos.length === 10, "70 adaptados y 10 excluidos: " + (B && B.items.length) + "/" + (B && B.excluidos.length));
  ok(B.items.every(x => EV.faltantes(x).length === 0 && x.adaptado === true), "todas cumplen el contrato del motor: " + B.items.filter(x => EV.faltantes(x).length).map(x => x.id + ":" + EV.faltantes(x)).slice(0, 3));
  const ex = new Set(B.excluidos.map(x => x.id)); ok(["x-c03-cierre", "x-c03-inicio", "x-c09-inicio", "x-e012", "x-e029"].every(i => ex.has(i)), "relevos excluidos");
  ok(B.items.every(x => x.options.every(o => o.effects.every(f => f.tipo !== "programar" || !ex.has(f.id)))), "ninguna cadena apunta a un evento excluido");
  ok(B.items.flatMap(x => x.options).every(o => o.cost_cents % 10000 === 0 && o.cost_cents <= 60000), "importes = euros ×100 convertidos una sola vez (100–600 €)");
  const eb = EV.estadoBanco({ eventos: B }); ok(eb.adaptados === 70 && eb.completo === false && eb.recuperados.contextual === 0, "no se presentan como el banco original: recuperados " + JSON.stringify(eb.recuperados));
  const ctx = Object.assign({}, CTXP, { eventos: B, config: Object.assign({}, CTXP.config || {}, { contextualesPorSemana: 1, probEventoSemana: 1 }) }), { orq } = entorno(31, null, ctx);
  let e = nuevaCarrera(31); e = X.ejecutar(e, { operationId: "ev-ini-000", careerId: e.careerId, revisionEsperada: e.revision, tipo: "iniciar-eventos", carga: {} }, REG, ctx).estado;
  const a1 = orq.avanzar(e, { opId: "ev-av-0001", semanas: 4 }); ok(a1.ok && a1.parada && a1.parada.motivo === "decision-obligatoria" && a1.parada.eventos.length === 1, "el sorteo abre un acontecimiento que obliga a decidir: " + JSON.stringify(a1.parada));
  const a2 = entorno(31, null, ctx).orq.avanzar(e, { opId: "ev-av-0001", semanas: 4 }); ok(JSON.stringify(a2.estado.eventos.abiertos) === JSON.stringify(a1.estado.eventos.abiertos), "misma semilla → mismo sorteo");
  const id = a1.parada.eventos[0], it = B.items.find(x => x.id === id), cond = it.conditions.length === 0 || it.conditions.every(c => c.valor === false);
  ok(it.clase === "oportunidad" && cond, "solo se sortean oportunidades con condiciones cumplidas: " + id);
  const o = it.options[0], r = X.ejecutar(a1.estado, { operationId: "ev-el-00001", careerId: e.careerId, revisionEsperada: a1.estado.revision, tipo: "elegir-opcion", carga: { id, opcion: o.id, conceptoEs: "Decisión", conceptoGl: "Decisión", fondo: "caja" } }, REG, ctx);
  ok(r.ok || r.codigo === "caja_libre_insuficiente" || r.codigo === "fondo_inexistente", "decidir: " + (r.ok ? "ok" : r.codigo));
  if (r.ok) { const S = r.estado.eventos, ind = c0.ManagerIndicadores.calcular(r.estado, ctx); const dInd = o.effects.filter(f => f.tipo === "indicador"); for (const f of dInd) ok(S.indicadores[f.id] === f.delta && ind[f.id].bonus === Math.min(12, f.delta), "indicador " + f.id + " +" + f.delta + " aplicado una vez"); const pr = o.effects.filter(f => f.tipo === "programar"); for (const f of pr) ok(S.programados[f.id] && S.programados[f.id].fecha > r.estado.calendario.gameDate, "cadena programada " + f.id + " a " + f.meses + " mes(es)");
    const rep = X.ejecutar(r.estado, { operationId: "ev-el-00001", careerId: e.careerId, revisionEsperada: r.estado.revision, tipo: "elegir-opcion", carga: { id, opcion: o.id, conceptoEs: "Decisión", conceptoGl: "Decisión", fondo: "caja" } }, REG, ctx); ok(rep.repetida || !rep.ok, "repetir la decisión no reaplica efectos");
    ok(EV.problemas(r.estado).length === 0, "estado coherente: " + EV.problemas(r.estado)); }
  const b2 = Object.assign({}, B.items.find(x => x.clase === "oportunidad"), { conditions: [{ id: "x-chain-busy", valor: false }] }); ok(EV.bloqueos(Object.assign({}, e, { eventos: Object.assign({}, e.eventos, { banderas: { "x-chain-busy": true } }) }), b2, ctx).some(b => b.codigo === "condicion_no_cumplida"), "condición de bandera bloquea mientras una cadena está activa");
});
prueba("INT-28", "D8 hitos adaptados: sin rareza/premio/XP, una vez por carrera, indicadores solo con efecto recibido, cadenas excluidas no evaluables", () => {
  const H = c0.HITOS_V3_EUR, PR = c0.ManagerProgresion; ok(H.items.length === 32 && H.items.filter(h => h.evaluable).length === 29, "32 adaptados, 29 evaluables");
  ok(H.items.every(h => h.adaptado === true && !("rarity" in h) && !("xp" in h) && !("reward_cents" in h)), "sin rareza, premio ni XP inventados");
  ok(["x-l20", "x-l23", "x-l29"].every(i => H.items.find(h => h.id === i).evaluable === false && H.items.find(h => h.id === i).motivo), "fatiga y cadenas con relevos: no evaluables y con motivo");
  const ctx = Object.assign({}, CTXP, { hitos: H }); let e = nuevaCarrera(41); ok(PR.hitosNuevos(e, ctx).length === 0, "carrera nueva: ningún hito regalado: " + PR.hitosNuevos(e, ctx));
  const e4 = copia(e); e4.cofrades.historial = [{ ejercicio: 1 }]; ok(PR.hitosNuevos(e4, ctx).includes("x-l05"), "con un ejercicio cerrado la reserva de la caja sí se reconoce");
  const e2 = copia(e); e2.eventos = Object.assign({}, e2.eventos, { banderas: { "x-c01-completo": true } }); e2.eventos.v = 1; ok(JSON.stringify(PR.hitosNuevos(e2, ctx)) === JSON.stringify(["x-l21"]), "la bandera de cadena completa desbloquea su hito");
  const e3 = copia(e); e3.eventos = Object.assign({ v: 1, indicadores: { memoria: 6 }, programados: {}, abiertos: {}, usos: {}, temporadas: {}, avisos: {}, pendientes: {}, banderas: {}, extraordinario: { ultimaAnio: null, invitaciones: {} }, historial: [] }); const n3 = PR.hitosNuevos(e3, ctx); ok(n3.includes("x-l08") && !n3.includes("x-l09"), "memoria 56 con efecto recibido: x-l08 sí, x-l09 no: " + n3);
  const r = X.ejecutar(e3, { operationId: "hit-reg-0001", careerId: e3.careerId, revisionEsperada: e3.revision, tipo: "registrar-hitos", carga: {} }, REG, ctx); ok(r.ok && r.estado.progresion.hitos["x-l08"], "se registra"); const xp0 = (r.estado.progresion.xp || 0); ok(xp0 === 0, "sin XP");
  const r2 = X.ejecutar(r.estado, { operationId: "hit-reg-0002", careerId: e3.careerId, revisionEsperada: r.estado.revision, tipo: "registrar-hitos", carga: {} }, REG, ctx); ok(!r2.ok && r2.codigo === "sin_hitos_nuevos", "no se registra dos veces");
  const rst = r.estado; rst.eventos.indicadores.memoria = 0; ok(PR.estadoHitos(rst, ctx).find(h => h.id === "x-l08").logrado === true, "un hito logrado persiste aunque la métrica baje");
});
const construirOpts = () => ({ X, catalogoVersion: "fixture-int", recorrido: REC, secciones: [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: 600 }, { id: "hachones", tipo: "hachones", largo: 80, cabeza: 500 }, { id: "cofrades", tipo: "cofrades", largo: 100, cabeza: 380 }, { id: "ecce-homo", tipo: "ecce-homo", largo: 40, cabeza: 250 }, { id: "clemencia", tipo: "clemencia", largo: 40, cabeza: 170 }, { id: "banda", tipo: "banda", largo: 60, cabeza: 60 }], limites: { separacionMin: 10, separacionMax: 150, avanceMax: 100 },
  paso: (e, tipo, carga) => { const r = X.ejecutar(e, { operationId: "mig-" + tipo, careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTXP); if (!r.ok) throw new Error(tipo + ": " + r.codigo); return r.estado; } });
prueba("INT-29", "Migración 2.0 → carrera V3: conserva el original, política explícita, carrera nueva jugable, sin sobrescribir, repetible", () => {
  const MG = c0.ManagerMigracion, orig = readFileSync(join(BASE, "scripts/datos-prueba/carrera-2029-post.json"), "utf8"), alm = almacen(), gu = GU.crear({ almacen: alm, ahora: () => 1, D: datosManager(BASE), C: datosCarrera(BASE) });
  const sin = gu.importar(orig, { ranura: "mig-origen" }); ok(!sin.ok && sin.bloqueada && sin.codigo === "politica_requerida" && sin.preservado, "sin política explícita: bloqueada y preservada");
  const r = gu.importar(orig, { politica: MG.POLITICA, ranura: "mig-origen" }); ok(r.ok && r.convertida, "importa: " + JSON.stringify(r).slice(0, 120));
  const mig = gu.cargar({ ranura: "mig-origen" }).estado, antes = JSON.stringify(mig);
  const dev = construirOpts(); const m = MG.construir(mig, dev); ok(m.ok, "construye: " + JSON.stringify(m).slice(0, 160)); const e = m.estado;
  const c = JSON.parse(orig).carrera, sumaU = Object.values(c.economia.fondos).reduce((a, b) => a + b, 0);
  ok(m.resumen.hermanos === c.hermandad.hermanos && e.cofrades.total === c.hermandad.hermanos, "hermanos trasladados: " + e.cofrades.total);
  ok(m.resumen.cajaCentimos === sumaU * 10000, "dinero = suma de fondos × 100 € por unidad: " + m.resumen.cajaCentimos); ok(e.calendario.gameDate === "2030-02-01" && e.calendario.reloj, "carrera nueva en febrero de 2030 con reloj: " + e.calendario.gameDate);
  ok(e.migraciones[0].id === "legado-a-carrera-v3" && e.migraciones[0].politica.centimosPorUnidad === 10000 && e.activo && e.activo.anio === 2029, "nota de migración y estado 2.0 conservado");
  ok(JSON.stringify(gu.cargar({ ranura: "mig-origen" }).estado) === antes && alm.getItem("misericordia-manager-v2") === null, "el estado migrado y el almacén 2.0 no se tocan");
  const { orq } = entorno(51, null, Object.assign({}, CTXP)); const a = orq.avanzar(e, { opId: "mig-av-0001", semanas: 6 }); ok(a.ok && a.estado.calendario.gameDate > e.calendario.gameDate, "la carrera migrada avanza: " + a.estado.calendario.gameDate);
  const m2 = MG.construir(mig, dev); ok(m2.ok && m2.estado.careerId === e.careerId && m2.estado.checksum === e.checksum, "repetir da la misma carrera (determinista)");
  ok(!MG.viable({}).ok && !MG.construir({ migraciones: [] }, dev).ok, "origen no migrable rechazado");
});
prueba("INT-31", "Batería sintética de partidas 2.0: nueva, avanzada, fondos separados, decimales, saldo cero, negativo, año avanzado, sin opcionales, campos extra, duplicada, texto dañado y versión incompatible", () => {
  const MG = c0.ManagerMigracion, base = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/carrera-2029-post.json"), "utf8")), dev = construirOpts();
  const clon = f => { const x = copia(base); f(x.carrera, x); return JSON.stringify(x); };
  const casos = {
    avanzada: JSON.stringify(base),
    nueva: clon(c => { c.anio = 2027; for (const k of Object.keys(c.economia.fondos)) c.economia.fondos[k] = 10; c.hermandad.hermanos = 300; }),
    "fondos separados": clon(c => { c.economia.fondos = { funcionamiento: 1, conservacion: 2, formacion: 3, proyectos: 4, reserva: 5 }; }),
    "saldo cero": clon(c => { for (const k of Object.keys(c.economia.fondos)) c.economia.fondos[k] = 0; }),
    "anio avanzado": clon(c => { c.anio = 2031; }),
    "sin opcionales": clon(c => { delete c.aniversario; delete c.final; }),
    "faltan obligatorios": clon(c => { delete c.bandeja; }),
    "campos extra": clon((c, x) => { c.campoDesconocido = { a: 1 }; x.extraRaiz = "hola"; }),
    decimales: clon(c => { c.economia.fondos.reserva = 10.5; }),
    negativo: clon(c => { c.economia.fondos.reserva = -3; })
  };
  const huecos = [];
  let nr = 0; for (const [nombre, txt] of Object.entries(casos)) { const RA = "mig-b" + (nr++);
    const alm = almacen(), gu = GU.crear({ almacen: alm, ahora: () => 1, D: datosManager(BASE), C: datosCarrera(BASE) });
    const antesAlm = JSON.stringify([...Array(alm.length || 0)]);
    const r = gu.importar(txt, { politica: MG.POLITICA, ranura: RA });
    if (!r.ok) { ok(r.preservado || r.bloqueada, nombre + ": si no se convierte, se conserva aparte (" + (r.codigo || r.mensaje) + ")"); huecos.push(nombre + "→preservada:" + (r.codigo || "")); continue; }
    const mig = gu.cargar({ ranura: RA }).estado, m = MG.construir(mig, dev);
    ok(m.ok, nombre + ": construye carrera V3 (" + JSON.stringify(m).slice(0, 100) + ")");
    const c = JSON.parse(txt).carrera, suma = Object.values(c.economia.fondos).reduce((x, y) => x + y, 0);
    if (/decimales|negativo|saldo/.test(nombre)) huecos.push("[" + nombre + ": caja " + m.resumen.cajaCentimos + " cts]"); ok(Number.isSafeInteger(m.resumen.cajaCentimos) && (Number.isInteger(suma) ? m.resumen.cajaCentimos === suma * 10000 : true), nombre + ": dinero entero en céntimos (" + m.resumen.cajaCentimos + ")");
    const m2 = MG.construir(mig, dev); ok(m2.ok && m2.estado.checksum === m.estado.checksum, nombre + ": idempotente");
    const r2 = gu.importar(txt, { politica: MG.POLITICA, ranura: RA }); ok(r2.repetida || (r2.ok && JSON.stringify(gu.cargar({ ranura: RA }).estado) === JSON.stringify(mig)), nombre + ": reimportar no duplica ni cambia");
    const carr = m.estado, g2 = GU.crear({ almacen: alm, ahora: () => 2 }); g2.guardar(carr, { ranura: "carrera", reemplazar: true }); const rec = g2.cargar({ ranura: "carrera" }); ok(rec.ok && rec.estado.checksum === carr.checksum, nombre + ": guardar y recargar idéntico");
    const { orq } = entorno(51, null, Object.assign({}, CTXP)); const a = orq.avanzar(rec.estado, { opId: "bat-av-" + RA, semanas: 2 }); ok(a.ok, nombre + ": continúa jugando");
    ok(carr.progresion === undefined || (carr.progresion.xp || 0) === 0, nombre + ": no concede XP al importar"); ok(carr.migraciones[0].tipoOrigen && carr.migraciones[0].huellaOrigen && carr.migraciones[0].esquemaDestino === 3, nombre + ": procedencia y esquema guardados");
    huecos.push(nombre + "→ok");
  }
  const dup = GU.crear({ almacen: almacen(), ahora: () => 1, D: datosManager(BASE), C: datosCarrera(BASE) }); const d1 = dup.importar(casos.avanzada, { politica: MG.POLITICA }), d2 = dup.importar(casos.avanzada, { politica: MG.POLITICA }); ok(d1.ok && (d2.repetida || d2.ok), "duplicada: segunda importación reconocida");
  const malos = { "texto dañado": "{no es json", "versión incompatible": JSON.stringify({ juego: "cofradia-manager", version: 99, carrera: {} }) };
  for (const [n, txt] of Object.entries(malos)) { const alm = almacen(), gu = GU.crear({ almacen: alm, ahora: () => 1, D: datosManager(BASE), C: datosCarrera(BASE) }); const r = gu.importar(txt, { politica: MG.POLITICA }); ok(!r.ok && (r.preservado || r.bloqueada || r.codigo), n + ": no se importa y no se pierde el texto (" + (r.codigo || r.mensaje) + ")"); huecos.push(n + "→rechazada"); }
  console.log("   batería:", huecos.join(" | "));
});
prueba("INT-32", "Jueves Santo cada año: renovar exige balance cerrado, usa el Jueves Santo litúrgico, archiva la jornada anterior y no se repite", () => {
  const { orq } = entorno(11, null, Object.assign({}, CTXP)); let e = nuevaCarrera(11), n = 0; const op = () => "rp-" + String(++n).padStart(4, "0");
  const secc = e.procesion.secciones.map(x => ({ id: x.id, tipo: x.tipo, largo: x.largo, cabeza: x.cabeza })), cmd = (tipo, carga) => ({ operationId: op(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
  const sin = X.ejecutar(e, cmd("renovar-procesion", { jornada: "2028-04-13", inicio: { fecha: "2028-04-13", minuto: 1260 }, secciones: secc }), REG, CTXP); ok(!sin.ok && sin.codigo === "balance_no_disponible", "sin balance no se renueva: " + sin.codigo);
  let r = orq.ordenar(e, cmd("generar-pronostico", {})); e = r.estado; r = orq.procesion(e, { opId: op(), paso: "decidir", opcion: "suspender" }); ok(r.ok && r.estado.procesion.balance, "suspendida con balance"); e = r.estado;
  const mismoAnio = X.ejecutar(e, cmd("renovar-procesion", { jornada: "2027-12-01", inicio: { fecha: "2027-12-01", minuto: 1260 }, secciones: secc }), REG, CTXP); ok(!mismoAnio.ok, "no se renueva dentro del mismo año");
  const ctxP = Object.assign({}, CTXP, { procesion: { secciones: secc } }), o2 = entorno(11, null, ctxP).orq;
  e = o2.avanzar(e, { opId: op(), semanas: 48 }).estado; for (let i = 0; i < 60 && !e.calendario.reloj.cierres["2027"]; i++) e = o2.avanzar(e, { opId: op(), semanas: 1 }).estado;
  const c = o2.cerrarAnio(e, { opId: "rp-cierre" }); ok(c.ok, "cierre: " + c.codigo); const P = c.estado.procesion;
  ok(P.estado === "listo" && P.jornada === "2028-04-13" && P.balance === null && P.anteriores.length === 1 && P.anteriores[0].jornada === "2027-03-25" && P.anteriores[0].balance, "nueva jornada 13/04/2028 y la de 2027 archivada con su balance");
  ok(P.secciones.every((x, i) => x.cabeza === secc[i].cabeza), "el cortejo vuelve a su posición inicial");
  const c2 = o2.cerrarAnio(c.estado, { opId: "rp-cierre" }); ok(c2.repetida && c2.estado.procesion.anteriores.length === 1, "repetir el cierre no renueva dos veces");
  const g = GU.crear({ almacen: almacen(), ahora: () => 1 }); g.guardar(c.estado, { ranura: "carrera", reemplazar: true }); const cg = g.cargar({ ranura: "carrera" }); ok(cg.ok && cg.estado.checksum === c.estado.checksum, "guardar y cargar con la jornada renovada");
});

console.log(`\n${total - fallos}/${total} pruebas de integración correctas`);
process.exit(fallos ? 1 : 0);
