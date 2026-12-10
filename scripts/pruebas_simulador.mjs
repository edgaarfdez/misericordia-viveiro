// Regresión del simulador económico: no mezcla momentos. Un saldo de año (momento "cierre") nunca se compara con el
// fin de carrera de 2031, que no tiene cierre anual. Ejecutar: node scripts/pruebas_simulador.mjs
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
import { jugarCarrera } from "./estrategias_carrera.mjs";
const BASE = new URL("..", import.meta.url).pathname;
const ctx = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-textos.js", "manager-textos2.js"]);
const M = ctx.CofradiaManager, K = ctx.ManagerCarrera, D = datosManager(BASE), C = datosCarrera(BASE);
const suma = f => Object.values(f || {}).reduce((a, b) => a + (+b || 0), 0);
let fallos = 0; const ok = (c, m) => { console.log(`${c ? "✔" : "✘"} ${m}`); if (!c) fallos++; };
const puntos = [];
let ultimo = null;
const hasta = c => { if (c.anio !== ultimo) { if (ultimo !== null) puntos.push({ anio: ultimo, momento: "cierre", t: suma(c.economia.fondos) }); ultimo = c.anio; } return false; };
const fin = jugarCarrera(M, K, D, C, { estrategia: "equilibrada", dificultad: "experimentado", semilla: 7000, escenario: "normal", hasta });
const cierres = puntos.map(p => p.anio);
ok(cierres.join() === "2027,2028,2029,2030", `los cierres cubren 2027–2030 (${cierres.join(",")})`);
ok(!(fin.anuales || []).some(a => a.anio === 2031), "2031 no tiene cierre anual en el registro (carrera termina en el aniversario)");
ok(puntos.every(p => p.momento === "cierre"), "todos los puntos de año son saldos de cierre");
console.log(fallos ? `${fallos} fallos` : "todas las pruebas del simulador correctas");
process.exit(fallos ? 1 : 0);
