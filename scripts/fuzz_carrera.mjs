#!/usr/bin/env node
// Auditoría del motor de carrera (pack 24): juega carreras completas con las 12 estrategias, en los 6 escenarios y las 3
// dificultades, y tras CADA llamada al motor comprueba invariantes: estado válido según el validador estricto (el mismo
// que la importación), números finitos, fondos e indicadores en rango, ida y vuelta por exportar/importar sin pérdidas,
// y que la carrera termina (sin bloqueos). Uso: node scripts/fuzz_carrera.mjs [--semillas=2] [--json=salida.json]
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
import { jugarCarrera, ESTRATEGIAS } from "./estrategias_carrera.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || "").split("=")[1];
const SEM = +(arg("semillas") || 2);
const ctx = cargarMotor(BASE, ARCHIVOS_MANAGER), M = ctx.CofradiaManager, K0 = ctx.ManagerCarrera;
const D = datosManager(BASE), C = datosCarrera(BASE);
const problemas = new Map(), anota = (tipo, detalle) => { const l = problemas.get(tipo) || []; if (l.length < 5) l.push(detalle); problemas.set(tipo, l); problemas.get(tipo).n = (problemas.get(tipo).n || 0) + 1; };
let llamadas = 0, caso = "";
function revisar(c, quien) {
  if (!c || typeof c !== "object" || !c.etapa) return;
  llamadas++;
  try { K0.validarEstado(D, C, c); } catch (e) { anota("estado inválido", `${caso} tras ${quien}: ${e.message}`); }
  const malos = [];
  (function rec(o, p) { if (typeof o === "number" && !Number.isFinite(o)) malos.push(p); else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) rec(v, p + "." + k); })(c, "c");
  if (malos.length) anota("número no finito", `${caso} tras ${quien}: ${malos.slice(0, 3)}`);
  for (const [f, v] of Object.entries(c.economia.fondos)) if (v < -0.001) anota("fondo negativo", `${caso} tras ${quien}: ${f}=${v}`);
  for (const [k, v] of Object.entries(c.ind)) if (v < 0 || v > 100) anota("indicador fuera de 0–100", `${caso}: ${k}=${v}`);
  for (const [id, q] of Object.entries(c.equipos)) for (const k of ["experiencia", "formacion", "coordinacion", "fatiga"]) if (q[k] < 0 || q[k] > 100) anota("equipo fuera de rango", `${caso}: ${id}.${k}=${q[k]}`);
  for (const [id, p] of Object.entries(c.patrimonio)) if (p.cond != null && (p.cond < 0 || p.cond > 100)) anota("patrimonio fuera de rango", `${caso}: ${id}=${p.cond}`);
  if (c.hermandad.hermanos <= 0 || c.hermandad.voluntarios < 0) anota("hermandad imposible", `${caso}: ${c.hermandad.hermanos}/${c.hermandad.voluntarios}`);
  if (llamadas % 97 === 0) { const t = K0.exportar(c), b = K0.importar(D, C, t).carrera; if (JSON.stringify(b) !== JSON.stringify(c)) anota("exportar/importar cambia el estado", `${caso} tras ${quien}`); }
}
// K envuelto: cada función que devuelve un estado se revisa
// (el motor está congelado con Object.freeze: se envuelve en un objeto nuevo, no con Proxy)
const K = Object.fromEntries(Object.entries(K0).map(([k, f]) => [k, typeof f !== "function" ? f : (...a) => { const r = f.apply(K0, a); revisar(r && r.estado ? r.estado : r, k); return r; }]));
const ESC = C.escenarios.map(e => e.id), DIF = ["principiante", "experimentado", "mayor"];
const res = [];
const t0 = Date.now();
for (const estrategia of ESTRATEGIAS) for (const escenario of ESC) for (const dificultad of DIF) for (let i = 0; i < SEM; i++) {
  const semilla = 7000 + i * 131; caso = `${estrategia}/${escenario}/${dificultad}/${semilla}`;
  let c;
  try { c = jugarCarrera(M, K, D, C, { estrategia, escenario, dificultad, semilla }); }
  catch (e) { anota("excepción", `${caso}: ${e.message}`); continue; }
  if (c.etapa !== "fin" || !c.final) { anota("carrera sin terminar", `${caso}: etapa ${c.etapa} ${c.anio}`); continue; }
  const docs = ["doc-2027", "doc-2028", "doc-2029", "doc-2030", "doc-2031"].filter(id => c.proyectos[id] && c.proyectos[id].estado === "hecho").length;
  res.push({ estrategia, escenario, dificultad, semilla, final: c.final.global, docs, hermanos: c.hermandad.hermanos, gj: c.gj.miembros, imprudente: c.resultados.some(r => r.imprudente), suspendidas: c.resultados.filter(r => r.suspendida).length, reserva: Math.round(c.economia.fondos.reserva) });
}
const porE = {};
for (const r of res) (porE[r.estrategia] = porE[r.estrategia] || []).push(r.final);
const media = l => l.reduce((a, b) => a + b, 0) / l.length, de = l => Math.sqrt(media(l.map(x => (x - media(l)) ** 2)));
console.log(`${res.length} carreras · ${llamadas} estados revisados · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
for (const [e, l] of Object.entries(porE).sort((a, b) => media(b[1]) - media(a[1]))) console.log(`${e.padEnd(12)} ${media(l).toFixed(1)} ± ${de(l).toFixed(1)}  (mín ${Math.min(...l)}, máx ${Math.max(...l)})`);
const docsHechos = res.filter(r => r.estrategia === "equilibrada" && r.docs === 5).length, eq = res.filter(r => r.estrategia === "equilibrada").length;
console.log(`documental completo con la estrategia equilibrada: ${docsHechos}/${eq}`);
const porEsc = {}; for (const r of res.filter(r => r.estrategia === "equilibrada")) (porEsc[r.escenario] = porEsc[r.escenario] || []).push(r.final);
console.log("equilibrada por escenario:", Object.entries(porEsc).map(([k, l]) => `${k} ${media(l).toFixed(1)}`).join(" · "));
if (problemas.size) { console.log("\nPROBLEMAS"); for (const [k, l] of problemas) console.log(`✘ ${k} (×${l.n}): ${l.join(" | ")}`); }
else console.log("\n✔ Ninguna invariante rota");
if (arg("json")) writeFileSync(arg("json"), JSON.stringify({ res, problemas: Object.fromEntries([...problemas].map(([k, l]) => [k, { n: l.n, ej: l }])) }, null, 1));
process.exit(problemas.size ? 1 : 0);
