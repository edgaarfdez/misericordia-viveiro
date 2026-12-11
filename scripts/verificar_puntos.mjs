// Comprobación de puntos de acción por dificultad, con la misma semilla en las tres.
// Temporada (motor de temporada) y Carrera (Cuaresma) usan la misma regla semanal; los turnos mensuales de la carrera tienen su contador.
// Uso: node scripts/verificar_puntos.mjs  (imprime una tabla y sale con código 1 si algo no cuadra)
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
import { jugarCarrera } from "./estrategias_carrera.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-textos.js", "manager-textos2.js"]);
const M = ctx.CofradiaManager, K = ctx.ManagerCarrera;
const D = datosManager(BASE), C = datosCarrera(BASE);
const SEMILLA = 2027;
const costeDe = id => D.acciones.find(y => y.id === id).coste.acciones ?? 1;
const eurosDe = id => D.acciones.find(y => y.id === id).coste.recursos || 0;
const fallos = [];
const check = (cond, msg) => { if (!cond) fallos.push(msg); };
const filas = [];

for (const dif of D.dificultades.map(x => x.id)) {
  const esperadoSemana = D.dificultades.find(d => d.id === dif).acciones;
  const esperadoMes = C.acciones_turno[dif];
  // ---- Temporada ----
  let e = M.nuevaPartida(D, { dificultad: dif, semilla: SEMILLA });
  const inicio = e.acciones;
  while (e.pendientes.length) e = M.resolverEvento(D, e, 0);
  const tras = e.acciones;
  // Misma actividad en las tres dificultades: Formación (coste 2), sobre el primer equipo
  const ID = "formacion", equipo = Object.keys(e.equipos)[0];
  const cand = { id: ID, objetivo: equipo, motivo: M.impedimento(D, e, D.acciones.find(x => x.id === ID), equipo) };
  check(!cand.motivo, `${dif}: ${ID} no está disponible al empezar (${cand.motivo})`);
  let descuento = null, euros = null, bloqueo = null, restaura = null;
  if (!cand.motivo) {
    const r0 = e.recursos, p0 = e.acciones;
    const e2 = M.hacerAccion(D, e, cand.id, cand.objetivo);
    descuento = p0 - e2.acciones; euros = r0 - e2.recursos;
    check(descuento === 2, `${dif}: ${cand.id} (coste 2) descontó ${descuento}`);
    check(euros === eurosDe(cand.id), `${dif}: ${cand.id} cobró ${euros} €, debía ${eurosDe(cand.id)} €`);
    const e1 = { ...e, acciones: 1 };
    bloqueo = M.impedimento(D, e1, D.acciones.find(x => x.id === cand.id), cand.objetivo);
    check(bloqueo === "sin-acciones", `${dif}: con 1 punto ${cand.id} no quedó bloqueada (${bloqueo})`);
    const fin = M.terminarSemana(D, e2);
    restaura = fin.acciones;
    check(restaura === esperadoSemana, `${dif}: la semana siguiente tiene ${restaura} puntos, debía ser ${esperadoSemana}`);
  }
  check(inicio === esperadoSemana, `${dif}: inicio de temporada ${inicio}, debía ${esperadoSemana}`);

  // ---- Carrera (monthly counter and Cuaresma) ----
  const c = jugarCarrera(M, K, D, C, { dificultad: dif, semilla: SEMILLA, hasta: x => x.etapa === "post" && x.turno === 0 });
  check(c.acciones === esperadoMes, `${dif}: turno mensual inicia con ${c.acciones}, debía ${esperadoMes}`);
  const cs = jugarCarrera(M, K, D, C, { dificultad: dif, semilla: SEMILLA, hasta: x => x.etapa === "semanas" });
  check(cs.temporada && cs.temporada.acciones === esperadoSemana, `${dif}: Cuaresma de la carrera empieza con ${cs.temporada && cs.temporada.acciones}, debía ${esperadoSemana}`);

  filas.push({ dif, inicio, tras, descuento, euros, bloqueo, restaura, mes: c.acciones, cuaresma: cs.temporada && cs.temporada.acciones });
}

console.log(`Actividad comprobada: ${"formacion"} (coste 2 puntos, 6 €), semilla ${SEMILLA}`);
console.log("| Dificultad | Inicio semana | Tras acontecimientos | Coste 2 descuenta | Euros cobrados | Con 1 punto | Semana siguiente | Cuaresma (carrera) | Turno mensual |");
console.log("|---|---|---|---|---|---|---|---|---|");
for (const f of filas) console.log(`| ${f.dif} | ${f.inicio} | ${f.tras} | ${f.descuento} | ${f.euros} | ${f.bloqueo} | ${f.restaura} | ${f.cuaresma} | ${f.mes} |`);
if (fallos.length) { console.log("\nFALLOS:\n" + fallos.join("\n")); process.exit(1); }
console.log("\nTodas las comprobaciones cuadran.");
