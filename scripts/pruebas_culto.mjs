#!/usr/bin/env node
// Pruebas CMV3 · culto, relaciones con hermandades y procesiones (ManagerCulto). Hermandades vecinas y acontecimientos son FICTICIOS/simulados.
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor } from "./juegos_datos.mjs";
const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const C = cargarMotor(BASE, ["manager-culto.js"]).ManagerCulto;
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const estado = (o = {}) => C.crearEstado({ anio: 2030, caja: 5000, acciones: 10, hermanos: 100, prestigio: 40, semilla: 7, ...o });
const bien = r => { ok(r.ok, `debía aceptarse: ${r.codigo} ${r.mensaje || ""}`); return r.estado; };
const mal = (r, codigo) => ok(!r.ok && r.codigo === codigo, `esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`);

prueba("CUL-01", "Estado inicial válido y rechazo de datos incorrectos", () => {
  const e = estado();
  ok(e.caja === 5000 && e.relaciones.length === 3 && e.revision === 0, "estado inicial incorrecto");
  ok(e.relaciones.every(r => r.simulada === true), "las hermandades deben ser simuladas");
  ok(C.crearEstado({ anio: 2030, prestigio: 150 }).ok === false, "prestigio fuera de rango debía rechazarse");
});

prueba("CUL-02", "Los actos sin fuente documentada no se programan como reales", () => {
  const e = estado();
  mal(C.programarActo(e, { actoId: "requiem", fecha: "2030-03-01" }), "fuente_pendiente");
  const ok1 = bien(C.programarActo(e, { actoId: "requiem", fecha: "2030-03-01", simulado: true }));
  ok(ok1.actos[0].simulado === true && ok1.caja === 4800 && ok1.acciones === 9, "coste o marca simulada incorrectos");
});

prueba("CUL-03", "Fechas fuera de la temporada, repetidas y límites anuales", () => {
  const e = estado();
  mal(C.programarActo(e, { actoId: "besapies", fecha: "2031-03-01", simulado: true }), "fecha_invalida");
  mal(C.programarActo(e, { actoId: "besapies", fecha: "2030-02-30", simulado: true }), "fecha_invalida");
  const a = bien(C.programarActo(e, { actoId: "besapies", fecha: "2030-03-01", simulado: true }));
  mal(C.programarActo(a, { actoId: "besapies", fecha: "2030-03-01", simulado: true }), "acto_repetido");
  mal(C.programarActo(a, { actoId: "besapies", fecha: "2030-03-02", simulado: true }), "limite_anual");
});

prueba("CUL-04", "Economía: nunca caja ni acciones negativas", () => {
  const pobre = estado({ caja: 100, acciones: 0 });
  mal(C.programarActo(pobre, { actoId: "besapies", fecha: "2030-03-01", simulado: true }), "sin_caja");
  const sinAcc = estado({ caja: 5000, acciones: 0 });
  mal(C.programarActo(sinAcc, { actoId: "besapies", fecha: "2030-03-01", simulado: true }), "sin_acciones");
});

prueba("CUL-05", "Ejecutar un acto registra asistencia y sube prestigio de forma determinista", () => {
  const e = bien(C.programarActo(estado(), { actoId: "misa", fecha: "2030-03-03" }));
  const r1 = bien(C.ejecutarActo(e, { actoId: "misa", fecha: "2030-03-03" }));
  ok(r1.actos[0].ejecutado && r1.actos[0].asistencia > 0, "asistencia no registrada");
  ok(r1.actos[0].asistencia === C.ejecutarActo(e, { actoId: "misa", fecha: "2030-03-03" }).estado.actos[0].asistencia, "no determinista");
  mal(C.ejecutarActo(r1, { actoId: "misa", fecha: "2030-03-03" }), "acto_desconocido");
});

prueba("CUL-06", "Mantos según el momento litúrgico y actos limitados por momento", () => {
  ok(C.mantoPara("pascua").manto === "manto-clemencia-verano", "manto pascual");
  ok(C.mantoPara("cuaresma").manto === "manto-clemencia-invierno", "manto cuaresmal");
  ok(C.mantoPara("momento-falso") === null, "momento inexistente");
  const ordinario = C.actosPosibles(estado(), "ordinario");
  ok(ordinario.find(a => a.id === "besapies").bloqueos.includes("momento"), "besapiés no debe ser posible fuera de cuaresma/semana santa");
  ok(!ordinario.find(a => a.id === "requiem").bloqueos.includes("momento"), "réquiem sí es posible en tiempo ordinario");
});

prueba("CUL-07", "Relaciones: invitar, colaborar y evolución de la confianza", () => {
  let e = estado();
  mal(C.colaborar(e, "hv-a", "besapies"), "confianza_insuficiente");
  e = bien(C.representar(e, "hv-b"));
  ok(e.relaciones.find(r => r.id === "hv-b").confianza === 48, "representar debe subir la confianza");
  e = bien(C.invitar(e, "hv-a"));
  mal(C.invitar({ ...e, acciones: 0 }, "hv-a"), "sin_acciones");
  mal(C.invitar(e, "hv-z"), "hermandad_desconocida");
  ok(e.relaciones.find(r => r.id === "hv-a").confianza >= 30 - 2, "la invitación no debe hundir la relación");
});

prueba("CUL-08", "Decisiones con consecuencias reales en relaciones, caja y prestigio", () => {
  let e = estado();
  const d = bien(C.decidir(e, "hv-c", "ofrecer-ayuda"));
  const c = d.relaciones.find(r => r.id === "hv-c");
  ok(c.confianza === 30 && c.estado === "cordial" && d.caja === 4900, "ofrecer ayuda debía costar 100 y subir confianza");
  const r = bien(C.decidir(e, "hv-b", "rivalidad-ruta"));
  ok(r.prestigio === 41 && r.relaciones.find(x => x.id === "hv-b").confianza === 30, "rivalidad: prestigio +1, confianza -15");
  mal(C.decidir(e, "hv-b", "inventada"), "decision_invalida");
});

prueba("CUL-09", "Colaboración cuesta la mitad del acto y exige confianza", () => {
  let e = estado({ caja: 5000, acciones: 5 });
  e = bien(C.decidir(e, "hv-b", "ofrecer-ayuda")); // 45+10=55
  e = bien(C.decidir(e, "hv-b", "ofrecer-ayuda")); // 65
  const r = bien(C.colaborar(e, "hv-b", "requiem"));
  ok(r.caja === e.caja - 100 && r.prestigio === e.prestigio + 2, "colaboración: mitad de coste y +2 prestigio");
});

prueba("CUL-10", "Procesión extraordinaria: solo con acontecimiento, prestigio, autorización e intervalo", () => {
  let e = estado({ prestigio: 60 });
  mal(C.solicitarExtraordinaria(e, "ano-santo"), "extra_no_disponible");
  e = bien(C.registrarAcontecimiento(e, "ano-santo"));
  mal(C.solicitarExtraordinaria(bien(C.registrarAcontecimiento(estado({ prestigio: 40 }), "ano-santo")), "ano-santo"), "extra_prestigio");
  const denegada = bien(C.solicitarExtraordinaria(e, "ano-santo")); // 60 < 60+10 → denegada, sin coste
  ok(denegada.caja === e.caja && denegada.extraordinarias.length === 0, "denegada no debe cobrar ni registrar");
  const alta = bien(C.registrarAcontecimiento(estado({ prestigio: 75 }), "ano-santo"));
  const conc = bien(C.solicitarExtraordinaria(alta, "ano-santo"));
  ok(conc.extraordinarias.length === 1 && conc.caja === alta.caja - 1200 && conc.prestigio === 80, "concedida: coste y prestigio");
});

prueba("CUL-11", "Las extraordinarias respetan el intervalo entre años", () => {
  let e = bien(C.registrarAcontecimiento(estado({ prestigio: 90, caja: 9000, acciones: 20 }), "aniversario"));
  e = bien(C.solicitarExtraordinaria(e, "aniversario")); // 2030
  e = { ...e, anio: e.anio + 3 };
  mal(C.solicitarExtraordinaria(e, "aniversario"), "extra_cooldown");
});

prueba("CUL-12", "Procesión ordinaria: preparar, ejecutar y evaluar con consecuencias", () => {
  let e = estado({ caja: 5000, prestigio: 40 });
  mal(C.prepararProcesion(e, { participantes: 10, presupuestoEur: 100 }), "participantes_fuera");
  mal(C.prepararProcesion(e, { participantes: 40, enseres: ["cruz-guia", "cruz-guia"] }), "enseres_invalidos");
  mal(C.prepararProcesion(e, { participantes: 40, enseres: ["inventado"] }), "enseres_invalidos");
  e = bien(C.prepararProcesion(e, { participantes: 50, enseres: ["cruz-guia", "hachones", "trono"], presupuestoEur: 300 }));
  mal(C.prepararProcesion(e, { participantes: 50 }), "procesion_ya_hay");
  e = bien(C.ejecutarProcesion(e));
  const p = e.procesiones[0];
  ok(p.estado === "ejecutada" && p.calidad >= 0 && p.calidad <= 100, "calidad fuera de rango");
  const f = bien(C.evaluarProcesion(e));
  ok(f.procesiones[0].estado === "evaluada" && f.prestigio >= 0 && f.prestigio <= 100, "evaluación incorrecta");
});

prueba("CUL-13", "Procesión extraordinaria exige concesión previa y se marca ejecutada", () => {
  let e = bien(C.registrarAcontecimiento(estado({ prestigio: 80, caja: 9000 }), "condecoracion"));
  mal(C.prepararProcesion(e, { tipo: "condecoracion", participantes: 40 }), "extra_no_disponible");
  e = bien(C.solicitarExtraordinaria(e, "condecoracion"));
  e = bien(C.prepararProcesion(e, { tipo: "condecoracion", participantes: 40, enseres: ["estandarte"] }));
  e = bien(C.ejecutarProcesion(e));
  ok(e.extraordinarias[0].ejecutada === true, "la extraordinaria debe quedar ejecutada");
});

prueba("CUL-14", "Ejecutar o evaluar sin procesión preparada se rechaza", () => {
  mal(C.ejecutarProcesion(estado()), "procesion_no_hay");
  mal(C.evaluarProcesion(estado()), "procesion_no_hay");
});

prueba("CUL-15", "Nada se modifica si la operación se rechaza (inmutabilidad)", () => {
  const e = estado({ caja: 10 });
  const antes = JSON.stringify(e);
  C.programarActo(e, { actoId: "requiem", fecha: "2030-03-01", simulado: true });
  ok(JSON.stringify(e) === antes, "el estado de entrada fue modificado");
});

console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
if (fallos) process.exit(1);
