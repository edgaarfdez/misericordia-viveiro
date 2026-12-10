// Datos de Cofradía Manager: reúne datos/juegos/manager/*.json (y el recorrido de datos/recorrido.json, la misma
// fuente que el plano de la web) en un único objeto, que valida el propio motor del juego.
// Lo usan scripts/paginas.mjs (para publicarlo en juegos/cofradia-manager/datos.json) y las pruebas.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

export function cargarMotor(base, archivos = ["manager-motor.js"]) {
  const ctx = { console };
  vm.createContext(ctx);
  for (const f of archivos) vm.runInContext(readFileSync(join(base, "secciones/juegos", f), "utf8"), ctx, { filename: f });
  return ctx;
}

export function datosManager(base) {
  const dir = join(base, "datos/juegos/manager");
  const d = { version: 1 };
  for (const f of readdirSync(dir).filter(f => f.endsWith(".json")).sort()) {
    const x = JSON.parse(readFileSync(join(dir, f), "utf8"));
    for (const [k, v] of Object.entries(x)) if (k !== "_ayuda") {
      if (k in d) throw new Error(`datos/juegos/manager/${f}: la clave «${k}» ya está en otro archivo`);
      d[k] = v;
    }
  }
  // Recorrido: los tramos del plano de la web (mismos nombres y puntos), no una copia
  const rec = JSON.parse(readFileSync(join(base, "datos/recorrido.json"), "utf8"));
  d.tramos = rec.tramos.map(t => ({ id: t.id, nombre: { es: t.es, gl: t.gl }, puntos: t.puntos }));
  return d;
}

// Datos del modo carrera: datos/juegos/manager-carrera/*.json (se publican aparte, en carrera.json, y solo se descargan
// al empezar o continuar una carrera)
export function datosCarrera(base) {
  const dir = join(base, "datos/juegos/manager-carrera");
  const c = { version: 2 };
  for (const f of readdirSync(dir).filter(f => f.endsWith(".json")).sort()) {
    const x = JSON.parse(readFileSync(join(dir, f), "utf8"));
    for (const [k, v] of Object.entries(x)) if (k !== "_ayuda") {
      if (k in c) throw new Error(`datos/juegos/manager-carrera/${f}: la clave «${k}» ya está en otro archivo`);
      c[k] = v;
    }
  }
  return c;
}
export const ARCHIVOS_MANAGER = ["manager-motor.js", "manager-calendario.js", "manager-culto.js", "manager-almacen.js", "manager-carrera.js"];

export function validarManager(base) {
  const { CofradiaManager: M } = cargarMotor(base);
  const d = datosManager(base);
  const errores = M.validarDatos(d);
  return { d, errores };
}
