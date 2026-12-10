#!/usr/bin/env node
// Une los catálogos del motor 2.0 (datos/juegos/manager y manager-carrera) en un solo JSON {D,C} para validar partidas 2.0 al migrarlas en el navegador.
import { writeFileSync } from "node:fs"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
import { datosManager, datosCarrera } from "./juegos_datos.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const s = JSON.stringify({ D: datosManager(BASE), C: datosCarrera(BASE) }); writeFileSync(join(BASE, "scripts/datos-prueba/datos-v2.json"), s); console.log("datos-v2.json", s.length, "bytes");
