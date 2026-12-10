#!/usr/bin/env node
// Simulación reproducible de la economía de Cofradía Manager 3.0 con el motor real (carrera), sin cambiar valores de juego.
// Uso: node scripts/simular_economia.mjs [--n=10] [--dif=experimentado] [--salida=informes/economia]
// Registra, por temporada y estrategia: tesorería (fondos), cuotas/donaciones/gastos (movimientos), pedidos y deuda.
// Límite: el calendario del motor cubre 2027–2031 (ANIOS en manager-carrera.js); una carrera tiene cinco temporadas.
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
import { jugarCarrera } from "./estrategias_carrera.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const N = +arg("n", 10), DIF = arg("dif", "experimentado"), SAL = join(BASE, arg("salida", "informes/economia"));
// Estrategias del motor que aproximan las tres pedidas (la correspondencia es aproximada y se documenta en el informe)
const MAPA = { conservadora: "largoplazo", equilibrada: "equilibrada", expansionista: "equipos" };
const ctx = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-textos.js", "manager-textos2.js"]);
const M = ctx.CofradiaManager, K = ctx.ManagerCarrera; const D = datosManager(BASE), C = datosCarrera(BASE);
const suma = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
const resumen = {};
for (const [nombre, est] of Object.entries(MAPA)) {
  resumen[nombre] = [];
  for (let i = 0; i < N; i++) {
    const semilla = 7000 + i * 131, anios = [];
    let ultimo = null;
    // Momento "cierre": el primer estado del año siguiente, tras cerrar el anterior (saldo de cierre comparable entre años).
    const snap = c => { if (c.anio !== ultimo) { if (ultimo !== null) anios.push({ ...foto(c), anio: ultimo, momento: "cierre" }); ultimo = c.anio; } return false; };
    const foto = c => { const f = c.economia.fondos, pedidos = c.economia.pedidos || [];
      return { anio: c.anio, tesoreria: suma(f), cuotaBase: c.economia.cuota, pedidosPendientes: pedidos.length, deuda: suma(c.economia.prestamos ? Object.fromEntries(c.economia.prestamos.map((p, k) => [k, p.saldo || 0])) : {}) }; };
    const final = jugarCarrera(M, K, D, C, { estrategia: est, dificultad: DIF, semilla, escenario: "normal", hasta: snap });
    // La carrera termina en el aniversario de 2031 sin cierre anual: esta cifra NO es un saldo de cierre.
    anios.push({ ...foto(final), anio: ultimo, momento: "fin_carrera" });
    resumen[nombre].push({ semilla, anios, final: final.final || null, quiebra: anios.some(a => a.tesoreria < 0) });
  }
}
mkdirSync(SAL, { recursive: true });
const medias = (lista, campo) => lista.reduce((a, b) => a + b, 0) / Math.max(1, lista.length);
let md = `# Simulación económica (motor real, dificultad ${DIF}, ${N} semillas)\n\nComando: \`node scripts/simular_economia.mjs --n=${N} --dif=${DIF}\`\n\n`;
md += `Límite del calendario: el motor cubre 2027–2031 (5 temporadas). Diez temporadas consecutivas exigen ampliar ANIOS; no se ha hecho para conservar los valores.\n\n`;
md += `| Estrategia (motor) | Tesorería de cierre 2030 (comparable) | Tesorería al fin de carrera 2031 (sin cierre, no comparable) | Quiebras (semillas) | Pedidos pendientes medios |\n|---|---|---|---|---|\n`;
for (const [nombre, lista] of Object.entries(resumen)) {
  const fin = lista.map(x => x.anios[x.anios.length - 1]);
  const cierre2030 = lista.map(x => x.anios.find(a => a.anio === 2030 && a.momento === "cierre")).filter(Boolean);
  md += `| ${nombre} (${MAPA[nombre]}) | ${medias(cierre2030.map(f => f.tesoreria)).toFixed(0)} € | ${medias(fin.map(f => f.tesoreria)).toFixed(0)} € | ${lista.filter(x => x.quiebra).length}/${N} | ${medias(fin.map(f => f.pedidosPendientes)).toFixed(1)} |\n`;
}
writeFileSync(join(SAL, "resumen.md"), md); writeFileSync(join(SAL, "datos.json"), JSON.stringify(resumen, null, 1));
console.log(md);
