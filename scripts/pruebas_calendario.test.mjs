// Pruebas del calendario perpetuo. Ejecutar: node --test scripts/pruebas_calendario.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { pascua, desfase, generarCalendario, aplicarExcepciones, generarIcs, paraPagina } from "./calendario.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const CFG = JSON.parse(readFileSync(join(BASE, "datos/sitio.json"), "utf8"));
const cal = (hoy = "2026-12-15", ex = []) => generarCalendario({ hoy, cfg: CFG, excepciones: ex });
const de = (lista, regla, fecha) => lista.filter(e => e.regla === regla && (!fecha || e.fecha === fecha));

test("Pascua: fechas conocidas (algoritmo gregoriano)", () => {
  const conocidas = { 2024: "2024-03-31", 2025: "2025-04-20", 2026: "2026-04-05", 2027: "2027-03-28", 2028: "2028-04-16", 2029: "2029-04-01", 2030: "2030-04-21", 2038: "2038-04-25" };
  for (const [y, f] of Object.entries(conocidas)) assert.equal(pascua(+y), f, y);
});

test("Procesión: Jueves Santo a las 23:45, calculado por Pascua", () => {
  assert.equal(de(cal(), "procesion", "2027-03-25")[0].horas[0], "23:45");   // Pascua 2027 = 28 marzo
  assert.equal(de(cal(), "procesion", "2026-04-02").length, 1);             // Pascua 2026 = 5 abril
});

test("Divina Misericordia: sábado anterior al segundo domingo de Pascua", () => {
  assert.equal(de(cal(), "divina-misericordia", "2027-04-03").length, 1);   // Pascua + 6
  assert.equal(de(cal(), "divina-misericordia", "2026-04-11").length, 1);
});

test("Tres Gracias: primer viernes de marzo, cinco misas", () => {
  assert.equal(de(cal(), "tres-gracias", "2027-03-05").length, 1);
  assert.equal(de(cal(), "tres-gracias", "2026-03-06").length, 1);
  assert.equal(de(cal(), "tres-gracias", "2028-03-03").length, 1);
  assert.deepEqual(de(cal(), "tres-gracias", "2027-03-05")[0].horas, ["09:00", "12:00", "17:00", "19:00", "21:00"]);
});

test("Réquiem: primer sábado de noviembre; San Juan: 26 de diciembre", () => {
  assert.equal(de(cal(), "requiem", "2026-11-07").length, 1);
  assert.equal(de(cal(), "requiem", "2027-11-06").length, 1);
  assert.equal(de(cal(), "san-juan", "2026-12-26").length, 1);
});

test("Novena del 6 al 14 de septiembre; el 14 lo absorbe la Exaltación", () => {
  const c = cal();
  for (let d = 6; d <= 13; d++) assert.equal(de(c, "novena", `2026-09-${String(d).padStart(2, "0")}`).length, 1, d);
  assert.equal(de(c, "novena", "2026-09-14").length, 0);
  const ex = de(c, "exaltacion", "2026-09-14")[0];
  assert.equal(ex.horas[0], "19:00");
  assert.ok(ex.absorbe.some(a => a.regla === "novena"));
  assert.equal(de(c, "novena", "2026-09-06")[0].es, "Novena al Santísimo Ecce-Homo · día 1");
});

test("Eucaristía semanal: cada sábado; sin duplicar cuando coincide con otro acto", () => {
  const c = cal();
  const sabados = c.filter(e => e.semanal);
  assert.ok(sabados.every(e => new Date(e.fecha + "T00:00:00Z").getUTCDay() === 6 && e.horas[0] === "19:00"));
  // Divina 2027 cae en sábado 19:00: solo una entrada ese día, la de la Divina, con nota
  const dia = c.filter(e => e.fecha === "2027-04-03");
  assert.equal(dia.length, 1);
  assert.equal(dia[0].regla, "divina-misericordia");
  assert.match(dia[0].nota_es, /Eucaristía semanal/);
  assert.match(dia[0].nota_gl, /Eucaristía semanal/);
});

test("Ningún acto se repite a la misma fecha y hora", () => {
  const vistos = new Set();
  for (const e of cal()) for (const h of e.horas) {
    const k = e.fecha + " " + h;
    assert.ok(!vistos.has(k), "duplicado " + k);
    vistos.add(k);
  }
});

test("Todo acto tiene nombre en castellano y gallego", () => {
  for (const e of cal()) assert.ok(e.es && e.gl, e.id + " " + e.fecha);
});

test("Zona horaria Europe/Madrid: desfase de verano e invierno", () => {
  assert.equal(desfase("2027-03-25"), "+01:00");   // Jueves Santo, antes del cambio
  assert.equal(desfase("2027-03-28"), "+02:00");   // último domingo de marzo
  assert.equal(desfase("2027-04-03"), "+02:00");
  assert.equal(desfase("2027-10-24"), "+02:00");   // último domingo de octubre: 31 de octubre es el cambio
  assert.equal(desfase("2027-10-31"), "+01:00");
});

test("Excepciones: cancelar, modificar, mover y añadir sin tocar las reglas", () => {
  const base = cal();
  const ex = [
    { fecha: "2026-09-08", regla: "novena", accion: "cancelar" },
    { fecha: "2027-03-05", regla: "tres-gracias", accion: "modificar", horas: ["10:00", "12:00", "17:00", "19:00", "21:00"] },
    { fecha: "2026-11-07", regla: "requiem", accion: "mover", fecha_nueva: "2026-11-14" },
    { fecha: "2026-10-31", accion: "anadir", hora: "18:00", es: "Acto de prueba", gl: "Acto de proba" }
  ];
  const c = cal("2026-12-15", ex);
  assert.equal(de(c, "novena", "2026-09-08").length, 0);
  assert.equal(de(base, "novena", "2026-09-08").length, 1, "la regla base no cambia");
  assert.equal(de(c, "tres-gracias", "2027-03-05")[0].horas[0], "10:00");
  assert.equal(de(c, "requiem", "2026-11-07").length, 0);
  assert.equal(de(c, "requiem", "2026-11-14").length, 1);
  assert.ok(c.some(e => e.regla === "extra" && e.fecha === "2026-10-31" && e.horas[0] === "18:00"));
});

test("Excepciones con error explícito: fecha inexistente, regla desconocida, hora ocupada", () => {
  assert.throws(() => cal("2026-12-15", [{ fecha: "2026-09-09", regla: "exaltacion", accion: "cancelar" }]), /no hay ningún acto/);
  assert.throws(() => cal("2026-12-15", [{ fecha: "2026-05-05", accion: "cancelar" }]), /no hay ningún acto/);
  assert.throws(() => cal("2026-12-15", [{ fecha: "2026-09-08", regla: "inventada", accion: "cancelar" }]), /desconocida/);
  assert.throws(() => cal("2026-12-15", [{ fecha: "2026-09-06", accion: "anadir", hora: "19:00", es: "x", gl: "x" }]), /ya hay un acto/);
});

test("La ventana es de tres años a partir del año en curso", () => {
  const c = cal("2026-12-15");
  assert.equal(c[0].fecha.slice(0, 4), "2026");
  assert.equal(c.at(-1).fecha.slice(0, 4), "2028");
  const c2 = cal("2027-01-02");
  assert.equal(c2[0].fecha.slice(0, 4), "2027");
});

test("paraPagina conserva lo necesario y el orden", () => {
  const p = paraPagina(cal());
  assert.ok(p.every(e => Array.isArray(e.horas) && e.fecha && e.es && e.gl));
  assert.ok(p.every((e, i) => i === 0 || p[i - 1].fecha <= e.fecha));
});

test("ICS: un VEVENT por hora, huso Europe/Madrid, textos en cada idioma", () => {
  const c = cal();
  const total = c.reduce((n, e) => n + e.horas.length, 0);
  const ics = generarIcs(c, "gl", { dtstamp: "20261215T000000Z", lugarSede: ["Capilla", "Capela"], nombre: "Cultos" });
  assert.equal(ics.split("BEGIN:VEVENT").length - 1, total);
  assert.match(ics, /TZID=Europe\/Madrid/);
  assert.match(ics, /SUMMARY:Procesión da Misericordia/);
  assert.match(ics, /Divina Misericordia/);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR") && ics.trimEnd().endsWith("END:VCALENDAR"));
  for (const linea of ics.split("\r\n")) assert.ok(Buffer.byteLength(linea) <= 75, "línea demasiado larga");
});
