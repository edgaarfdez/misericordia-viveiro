#!/usr/bin/env node
// Migra a V3 un lote de partidas 2.0 (p. ej. generadas con el motor auténtico de la 2.0) y comprueba en cada una: el original no se toca,
// carrera V3 nueva con política 1 unidad = 100 €, dinero entero, sin XP al importar, procedencia y esquema guardados, reimportar no duplica,
// exportar → importar la carrera V3 da el mismo estado, guardar/recargar idéntico y la carrera continúa. Uso: node scripts/pruebas_migracion_lote.mjs <carpeta>
import { readFileSync, readdirSync } from "node:fs"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url"; import vm from "node:vm";
const BASE = join(dirname(fileURLToPath(import.meta.url)), ".."), DIR = process.argv[2];
const MODS = ["manager-motor", "manager-calendario", "manager-carrera", "manager-contratos", "manager-economia", "manager-financiacion", "manager-existencias", "manager-cofrades", "manager-tienda", "manager-progresion", "manager-patrimonio", "manager-reloj", "manager-agenda", "manager-eventos", "manager-instalaciones", "manager-plano", "manager-reputacion", "manager-procesion", "manager-orquestador", "manager-guardado", "manager-catalogo-eur", "manager-contenido-v3", "manager-eventos-eur", "manager-hitos-eur", "manager-migracion", "manager-indicadores"];
const g = { console }; g.window = g; vm.createContext(g); for (const m of MODS) vm.runInContext(readFileSync(join(BASE, "secciones/juegos", m + ".js"), "utf8"), g, { filename: m });
const V2 = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/datos-v2.json"), "utf8")), REC = JSON.parse(readFileSync(join(BASE, "scripts/datos-prueba/procesion/recorrido-repositorio.json"), "utf8")), C3 = g.CONTENIDO_V3, X = g.ManagerContratos, MG = g.ManagerMigracion;
const CTX = { catalogo: g.CATALOGO_V3_EUR, edificios: C3.edificios, actividades: C3.actividades, eventos: g.EVENTOS_V3_EUR, hitos: g.HITOS_V3_EUR, procesion: { secciones: C3.procesion.secciones }, config: { fuentesXp: { "gestion-anual": { max: 500 } }, indicadorBase: 50, actividadesMax: 4, probEventoSemana: 0.15, contextualesPorSemana: 1 } }; CTX.espacioLibre = e => g.ManagerInstalaciones.espacioLibre(e, CTX);
const almacen = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; };
let nop = 0; const REG = g.ManagerProcesion.REGISTRO, paso = (e, tipo, carga) => { const r = X.ejecutar(e, { operationId: "mig-" + String(++nop).padStart(6, "0"), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTX); if (!r.ok) throw new Error(tipo + ": " + r.codigo); return r.estado; };
let ok = 0, mal = 0, preservadas = 0; const errores = [];
for (const f of readdirSync(DIR).filter(x => x.endsWith(".json")).sort()) {
  const txt = readFileSync(join(DIR, f), "utf8"), alm = almacen(); alm.setItem("misericordia-manager-v2", txt);
  const gu = g.ManagerGuardado.crear({ almacen: alm, ahora: () => 1, D: V2.D, C: V2.C });
  try {
    const r = gu.importar(txt, { politica: MG.POLITICA, ranura: "mig" });
    if (!r.ok) { if (r.preservado || r.bloqueada) { preservadas++; errores.push(f + ": preservada sin convertir (" + r.codigo + ")"); continue; } throw new Error("importar: " + r.codigo); }
    const mig = gu.cargar({ ranura: "mig" }).estado, m = MG.construir(mig, { X, catalogoVersion: g.CATALOGO_V3_EUR.version, recorrido: REC, secciones: C3.procesion.secciones, limites: C3.procesion.limites, paso });
    if (!m.ok) throw new Error("construir: " + m.codigo);
    const c = JSON.parse(txt).carrera, suma = Object.values(c.economia.fondos).reduce((a, b) => a + b, 0), e = m.estado;
    const chk = (cond, msg) => { if (!cond) throw new Error(msg); };
    chk(alm.getItem("misericordia-manager-v2") === txt, "original 2.0 modificado");
    chk(Number.isSafeInteger(m.resumen.cajaCentimos) && m.resumen.cajaCentimos === Math.round(suma * 10000), "dinero ≠ fondos × 100 €");
    chk(e.cofrades.total === c.hermandad.hermanos, "hermanos"); chk(!e.progresion || !(e.progresion.xp > 0), "XP al importar");
    chk(e.migraciones[0].esquemaDestino === 3 && e.migraciones[0].huellaOrigen && e.migraciones[0].politica.centimosPorUnidad === 10000, "procedencia/esquema");
    const r2 = gu.importar(txt, { politica: MG.POLITICA, ranura: "mig" }); chk(r2.repetida || JSON.stringify(gu.cargar({ ranura: "mig" }).estado) === JSON.stringify(mig), "reimportar cambia");
    const gv = g.ManagerGuardado.crear({ almacen: alm, ahora: () => 2 }); gv.guardar(e, { ranura: "carrera", reemplazar: true }); const cg = gv.cargar({ ranura: "carrera" }); chk(cg.ok && cg.estado.checksum === e.checksum, "recargar");
    { const t2 = JSON.stringify(cg.estado), gi = g.ManagerGuardado.crear({ almacen: almacen(), ahora: () => 3 }), im = gi.importar(t2, { ranura: "importada" }); chk(im.ok && !im.convertida && gi.cargar({ ranura: "importada" }).estado.checksum === e.checksum, "exportar → importar la carrera V3: " + im.codigo); chk(gi.importar(t2, { ranura: "importada" }).repetida, "importar dos veces no duplica"); }   // lo mismo que hace «Exportar partida»
    const orq = g.ManagerOrquestador.crear({ ctx: CTX, guardar: () => ({ ok: true }), notificar: () => {} }); const a = orq.avanzar(cg.estado, { opId: "mig-av-00001", semanas: 4 }); chk(a.ok && a.estado.calendario.gameDate > e.calendario.gameDate, "no continúa: " + a.codigo);
    ok++;
  } catch (x) { mal++; errores.push(f + ": " + x.message); }
}
errores.forEach(x => console.log((x.includes("preservada") ? "· " : "✘ ") + x));
console.log(`${ok} migradas y verificadas · ${preservadas} preservadas sin convertir · ${mal} fallos`); process.exit(mal ? 1 : 0);
