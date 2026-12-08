#!/usr/bin/env node
// Genera las partidas de prueba de Cofradía Manager 2.0 que usan las pruebas en navegador (estados avanzados de carrera,
// jugados por el bot «equilibrada» con semillas fijas). Uso: node scripts/generar_partidas_prueba.mjs
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager, datosCarrera, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";
import { jugarCarrera } from "./estrategias_carrera.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = cargarMotor(BASE, ARCHIVOS_MANAGER), M = ctx.CofradiaManager, K = ctx.ManagerCarrera;
const D = datosManager(BASE), C = datosCarrera(BASE);
const casos = {
  "carrera-2029-post.json": c => c.anio === 2029 && c.etapa === "post" && c.turno === 1,
  "carrera-2031-aniversario.json": c => c.etapa === "aniversario"
};
for (const [nombre, hasta] of Object.entries(casos)) {
  const c = jugarCarrera(M, K, D, C, { estrategia: "equilibrada", semilla: 4242, hasta });
  if (!hasta(c)) throw new Error("no se alcanzó el estado de " + nombre);
  const txt = K.exportar(c).replace(/"guardada":"[^"]*"/, '"guardada":"2026-12-08"');
  K.importar(D, C, txt);
  writeFileSync(join(BASE, "scripts/datos-prueba", nombre), txt);
  console.log(nombre, txt.length, "bytes");
}
