#!/usr/bin/env node
// Registro persistente de temporada: cierre de dos años con el motor real, una entrada por año, exportación/importación
// sin duplicar, y rechazo de duplicados. Sale con código 1 si falla algo.
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
import { jugarCarrera } from "./estrategias_carrera.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-textos.js", "manager-textos2.js"]);
const M = ctx.CofradiaManager, K = ctx.ManagerCarrera; const D = datosManager(BASE), C = datosCarrera(BASE);
let fallos = 0;
const prueba = (id, desc, f) => { try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } };
const ok = (c, m) => { if (!c) throw new Error(m); };
const valida = x => { try { K.validarEstado(D, C, x); return null; } catch (e) { return e.message; } };
// Juega hasta que se hayan cerrado dos temporadas (se detiene justo después del segundo cierre)
const c2 = jugarCarrera(M, K, D, C, { estrategia: "equilibrada", dificultad: "experimentado", semilla: 7001, hasta: c => (c.temporadas || []).length >= 2 });
prueba("TEM-01", "Dos cierres de temporada: una entrada por año, con los campos del registro", () => {
  ok(Array.isArray(c2.temporadas) && c2.temporadas.length === 2, `esperaba 2 entradas y hay ${c2.temporadas && c2.temporadas.length}`);
  const anios = c2.temporadas.map(t => t.anio); ok(new Set(anios).size === 2, "años duplicados");
  for (const t of c2.temporadas) for (const k of ["cofrades", "ingresos", "gastos", "tesoreria", "patrimonio", "restauraciones", "instalaciones", "cultos", "procesiones", "donaciones", "relaciones", "prestigio", "confianza", "objetivos", "hitos"]) ok(k in t, `falta ${k}`);
  ok(c2.temporadas[0].cofrades.final !== null, "cofrades finales sin dato");
  ok(c2.temporadas[0].restauraciones === null, "restauraciones debería ser «Sin datos» (no existe en el estado)");
});
prueba("TEM-02", "Exportación e importación: la copia validada conserva las entradas y no las duplica", () => {
  const copia = JSON.parse(JSON.stringify(c2));
  const err = valida(copia);
  ok(!err, `la copia no valida: ${err}`);
  ok(copia.temporadas.length === 2, "la importación cambió el número de entradas");
});
prueba("TEM-03", "Un duplicado de un año se rechaza en la validación", () => {
  const copia = JSON.parse(JSON.stringify(c2)); copia.temporadas.push(copia.temporadas[0]);
  const err = valida(copia);
  ok(err && err.includes("duplicadas"), `el duplicado no se detectó (${err})`);
});
prueba("TEM-04", "Partida antigua sin el campo: sigue siendo válida y sin registro («Sin datos»)", () => {
  const antigua = JSON.parse(JSON.stringify(c2)); delete antigua.temporadas;
  const err = valida(antigua);
  ok(!err, `la partida antigua no valida: ${err}`);
});
console.log(fallos ? `✘ ${fallos} fallos` : "✔ todas las pruebas de temporadas correctas");
process.exit(fallos ? 1 : 0);
