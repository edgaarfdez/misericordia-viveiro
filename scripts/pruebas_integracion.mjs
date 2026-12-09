#!/usr/bin/env node
// Pruebas CMV3 · integración funcional (02 transversal + 16). Recorren módulos REALES a través del orquestador:
// nueva carrera → gestión → avance → entrega → cierre anual → guardar/cargar → temporada siguiente, con repeticiones, avance rápido y suspensión.
// Los artículos, edificios y datos de estas pruebas son FIXTURES inventados para ejercitar el flujo; no son contenido del juego. Uso: node scripts/pruebas_integracion.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const c0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-progresion.js", "manager-patrimonio.js", "manager-reloj.js", "manager-agenda.js", "manager-eventos.js", "manager-instalaciones.js", "manager-plano.js", "manager-reputacion.js", "manager-procesion.js", "manager-orquestador.js", "manager-guardado.js"]);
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
const CTX = { catalogo: { version: "fixture-int", articulos: [art("manto-prueba")] },
  edificios: { items: [{ id: "local", capacidad: 100, precioCents: 1000000, mantenimientoCents: 12000, semanas: 8, anticipoBps: 3000 }] } };
const SEC = [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: 600 }, { id: "hachones", tipo: "hachones", largo: 80, cabeza: 500 }, { id: "cofrades", tipo: "cofrades", largo: 100, cabeza: 380 }, { id: "ecce-homo", tipo: "ecce-homo", largo: 40, cabeza: 250 }, { id: "clemencia", tipo: "clemencia", largo: 40, cabeza: 170 }, { id: "banda", tipo: "banda", largo: 60, cabeza: 60 }];
const INI = { recorrido: REC, secciones: SEC, limites: { separacionMin: 10, separacionMax: 150, avanceMax: 100 }, jornada: "2027-03-25", inicio: { fecha: "2027-03-25", minuto: 1260 } };

const almacen = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, key: i => [...m.keys()][i] ?? null, get length() { return m.size; }, _m: m }; };
function entorno(semilla, falloGuardado) {
  const alm = almacen(), gu = GU.crear({ almacen: alm, ahora: () => 1 }), reg = { guardados: 0, notif: 0, nots: [] };
  const orq = O.crear({ ctx: CTX, guardar: e => { if (falloGuardado && falloGuardado()) return { ok: false }; reg.guardados++; return gu.guardar(e, { ranura: "1", reemplazar: true }); }, notificar: ef => { reg.notif++; reg.nots.push(ef); } });
  return { alm, gu, reg, orq };
}
const paso = (e, tipo, carga) => { const r = X.ejecutar(e, { operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTX); ok(r.ok, `${tipo}: ${r.codigo} ${r.mensaje}`); return r.estado; };
function nuevaCarrera(semilla, caja) {   // nueva carrera: módulos iniciados con los comandos reales
  let e = X.sellar(Object.assign(X.estadoNuevo({ careerId: "carrera-int-01", gameDate: "2027-02-01", semilla: semilla || 7, catalogoVersion: "fixture-int", fondos: { caja: caja === undefined ? 5000000 : caja } }), {}));
  for (const [t, c] of [["iniciar-reloj", {}], ["iniciar-patrimonio", {}], ["iniciar-instalaciones", { reservaInicial: 25 }], ["iniciar-eventos", {}], ["iniciar-reputacion", { dificultad: "normal" }],
    ["establecer-poblacion", { total: 600 }], ["establecer-cuota-inicial", { cuota: 2000 }], ["establecer-confianza", { valor: 60 }], ["iniciar-procesion", INI]]) e = paso(e, t, c);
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
  ok(c.estado.cofrades.ejercicio === ej0 + 1 && c.estado.libro.fondos.caja > caja0, "ejercicio avanzado y cuotas cobradas");
  const ids = c.faltantes.map(f => f.id); ok(ids.includes("reputacion_sin_metricas") && ids.includes("logros_sin_catalogo") && ids.includes("mantenimiento_sin_importes"), "faltantes explícitos: " + ids);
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
  const f = orq.procesion(r.estado, { opId: "proc-final-0001", paso: "finalizar" }); ok(f.ok && f.cerrado === false && f.faltantes.some(x => x.id === "preparacion_desconocida") && f.estado === r.estado, "sin preparación no hay balance");
  const s = orq.procesion(conPronostico(() => true), { opId: "proc-suspende-3", paso: "decidir", opcion: "suspender" }); ok(s.ok && s.faltantes.some(x => x.id === "preparacion_desconocida") && !s.estado.procesion.balance, "suspensión sin preparación: balance pendiente, no inventado");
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
  const { orq } = entorno(); const pobre = nuevaCarrera(7, 50000);   // 500 €: el manto cuesta 1.000 €
  let e = paso(pobre, "cotizar-articulo", { id: "cot-pobre", articuloId: "manto-prueba" });
  const r = orq.ordenar(e, { operationId: "orden-pobre-001", careerId: e.careerId, revisionEsperada: e.revision, tipo: "confirmar-compra", carga: Object.assign({ cotizacionId: "cot-pobre" }, CB) });
  ok(!r.ok && r.codigo === "caja_libre_insuficiente" && r.estado === e, "sin dinero: " + r.codigo);
  let s = nuevaCarrera(); s = copia(s); s.acciones.disponibles = 0; s = X.sellar(s);
  const q = X.ejecutar(s, { operationId: "orden-sin-acc-01", careerId: s.careerId, revisionEsperada: s.revision, tipo: "cotizar-articulo", carga: { id: "cot-sa", articuloId: "manto-prueba" } }, REG, CTX);
  const c = X.ejecutar(q.estado, { operationId: "orden-sin-acc-02", careerId: s.careerId, revisionEsperada: q.estado.revision, tipo: "confirmar-compra", carga: Object.assign({ cotizacionId: "cot-sa" }, CB) }, REG, CTX);
  ok(!c.ok && c.codigo === "acciones_insuficientes" && c.estado === q.estado, "sin acciones: " + c.codigo);
  const base = nuevaCarrera(); const trono = base.inventario.find(x => x.id === "trono-antiguo-ecce"); ok(trono && trono.protegido === true && trono.costePagado === null && trono.origen === "inicial", "el antiguo trono es patrimonio inicial protegido, sin coste");
  const v = X.ejecutar(base, { operationId: "venta-trono-0001", careerId: base.careerId, revisionEsperada: base.revision, tipo: "vender-bien", carga: { id: "trono-antiguo-ecce" } }, REG, CTX); ok(!v.ok && v.estado === base, "no se puede vender patrimonio protegido: " + v.codigo);
  ok(base.libro.fondos.caja === 5000000 && base.acciones.disponibles === 5, "el patrimonio inicial no costó dinero ni acciones");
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

console.log(`\n${total - fallos}/${total} pruebas de integración correctas`);
process.exit(fallos ? 1 : 0);
