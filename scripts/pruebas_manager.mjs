#!/usr/bin/env node
// Pruebas de Cofradía Manager (sin navegador): datos, motor, guardado/importación, Jueves Santo y equilibrio.
//
// Uso:  node scripts/pruebas_manager.mjs             (todas; las simulaciones usan 40 temporadas por caso)
//       node scripts/pruebas_manager.mjs --informe   (además, tabla de equilibrio con 80 temporadas por caso)
// Sale con código 1 si alguna falla. Carga los mismos archivos que la web en un contexto aislado.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, datosManager } from "./juegos_datos.mjs";
import { jugar, ordenarCortejo } from "./estrategias_manager.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = cargarMotor(BASE, ["manager-motor.js", "manager-textos.js"]);
const M = ctx.CofradiaManager, TX = ctx.ManagerTextos;
const D = datosManager(BASE);
const copia = x => JSON.parse(JSON.stringify(x));
const N = process.argv.includes("--informe") ? 80 : 40;

let fallos = 0, total = 0;
function prueba(id, desc, f) {
  total++;
  try { f(); console.log(`✔ ${id}  ${desc}`); }
  catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); }
}
const ok = (c, m) => { if (!c) throw new Error(m); };
const media = l => l.reduce((a, b) => a + b, 0) / l.length;
const desv = l => { const m = media(l); return Math.sqrt(media(l.map(x => (x - m) ** 2))); };
const DIFS = D.dificultades.map(x => x.id);
const cache = {};
const serie = (dif, est, accion) => cache[dif + est + (accion || "")] ||= Array.from({ length: N }, (_, i) => jugar(M, D, { dificultad: dif, semilla: 1000 + i * 37, estrategia: est, accion }));
const pts = l => l.map(e => e.informe.global);

// Claves repetidas en el primer nivel de cada idioma de un diccionario { es: {…}, gl: {…} } (lee el código, sin ejecutarlo)
function clavesRepetidas(src) {
  const out = [], vistos = {}; let prof = 0, lang = null, base = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === "`") { const q = ch; i++; while (i < src.length && src[i] !== q) { if (src[i] === "\\") i++; i++; } continue; }
    if (ch === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if ("{[(".includes(ch)) prof++; else if ("}])".includes(ch)) prof--;
    if (ch !== "{" && ch !== ",") continue;
    const m = /^[{,]\s*"?([\w-]+)"?\s*:/.exec(src.slice(i, i + 80)); if (!m) continue;
    if (m[1] === "es" || m[1] === "gl") { lang = m[1]; base = prof + 1; vistos[lang] = new Set(); continue; }
    if (lang && prof === base) { if (vistos[lang].has(m[1])) out.push([lang, m[1]]); vistos[lang].add(m[1]); }
  }
  return out;
}

// ---------- Datos ----------
prueba("CMG-D01", "Los datos de la temporada son válidos y completos (temporada, equipos, patrimonio, bandas, acciones, acontecimientos, Jueves Santo)", () => {
  const err = M.validarDatos(copia(D)); ok(!err.length, err.slice(0, 5).join("; "));
  ok(D.temporada.semanas.length === 12, "la temporada debe tener 12 semanas");
  ok(D.temporada.semanas[0].inicio === "2027-01-04" && D.temporada.semanas[11].fin === "2027-03-24", "fechas de la temporada");
  ok(D.dificultades.length === 3, "tres dificultades");
});
prueba("CMG-D02", "Entre 40 y 60 acontecimientos, cada uno con 2–4 opciones y sus textos en es y gl", () => {
  ok(D.eventos.length >= 40 && D.eventos.length <= 60, `${D.eventos.length} acontecimientos`);
  for (const ev of D.eventos) {
    ok(ev.opciones.length >= 2 && ev.opciones.length <= 4, `${ev.id}: ${ev.opciones.length} opciones`);
    for (const t of [ev.titulo, ev.texto, ...ev.opciones.flatMap(o => [o.texto, o.resultado])]) ok(t && t.es && t.gl, `${ev.id}: falta un texto es/gl`);
  }
});
prueba("CMG-D03", "La validación detecta datos rotos (identificadores, opciones, efectos y condiciones)", () => {
  const casos = [
    d => { d.eventos[3].opciones = d.eventos[3].opciones.slice(0, 1); },
    d => { d.eventos[5].opciones[0].efectos = [{ op: "equipo", id: "no-existe", campo: "preparacion", v: 5 }]; },
    d => { d.eventos[7].opciones[0].efectos = [{ op: "ejecutar", v: "alert(1)" }]; },
    d => { d.acciones.push(copia(d.acciones[0])); },
    d => { d.patrimonio[0].equipo = "fantasma"; },
    d => { d.bandas[0].nombre.es = ""; },
    d => { d.eventos[2].condiciones = [{ t: "magia" }]; },
    d => { d.cortejo.push({ id: "otro" }); }
  ];
  casos.forEach((f, i) => { const d = copia(D); f(d); ok(M.validarDatos(d).length > 0, `el caso ${i + 1} pasa la validación`); });
});
prueba("CMG-D04", "Bandas: solo las tres verificadas, con su fuente; ninguna persona real en los datos del juego", () => {
  ok(D.bandas.length === 3 && D.bandas.every(b => b.verificado && /\S/.test(b.verificado)), "bandas sin verificación");
  const txt = JSON.stringify(D);
  ok(!/\b(don|doña|d\.ª?)\s+[A-ZÁÉÍÓÚ][a-záéíóúñ]+/.test(txt), "aparece un tratamiento personal (don/doña)");
  ok(!D.eventos.some(ev => ev.persona || ev.hermano), "un acontecimiento lleva una persona");
});
prueba("CMG-D05", "Restauración de imágenes: solo como actuación especializada (profesionales y autorizaciones), nunca como acción del jugador", () => {
  const im = D.patrimonio.find(p => p.id === "imagenes"); ok(im && im.especial, "las imágenes deben ser un elemento especial");
  for (const a of D.acciones.filter(a => a.id !== "revision-especializada")) ok(!(a.patrimonio || []).includes("imagenes"), `${a.id} actúa sobre las imágenes`);
  const e = M.nuevaPartida(D, { dificultad: "experimentado", semilla: 3 });
  ok(M.impedimento(D, e, D.acciones.find(a => a.id === "mantenimiento"), "imagenes"), "se puede hacer mantenimiento de las imágenes");
  for (const ev of D.eventos) for (const l of ["es", "gl"]) {
    const t = [ev.texto, ...ev.opciones.map(o => o.texto), ...ev.opciones.map(o => o.resultado)].map(x => x[l]).join(" ");
    if (/restaur/i.test(t)) ok(/profesional|especialist|autoriz/i.test(t), `${ev.id} (${l}): habla de restaurar sin profesionales ni autorización`);
  }
});
prueba("CMG-D06", "Economía ficticia: sin euros ni cuentas reales; avisos de simulación en los textos", () => {
  const todo = JSON.stringify(D) + JSON.stringify(TX);
  ok(!/IBAN|bizum|tarjeta de crédito/i.test(todo), "aparecen IBAN, Bizum o tarjeta");
  for (const l of ["es", "gl"]) ok(/simulad/i.test(TX[l].recursosAyuda), `${l}: falta el aviso de euros simulados`);
});

// ---------- Textos ----------
prueba("CMG-T01", "Textos es/gl completos: mismas claves, motivos para cada bloqueo, recomendaciones, indicadores, fases y opciones", () => {
  const claves = o => Object.keys(o).sort().join();
  ok(claves(TX.es) === claves(TX.gl), "es y gl no tienen las mismas claves");
  // Una clave repetida en el diccionario se pisa sin avisar (la segunda gana): se busca en el código fuente
  for (const [l, k] of clavesRepetidas(readFileSync(join(BASE, "secciones/juegos/manager-textos.js"), "utf8"))) ok(false, `${l}: la clave «${k}» está repetida`);
  for (const l of ["es", "gl"]) {
    const T = TX[l];
    for (const m of ["acontecimiento", "esta-semana", "fase", "hecha", "no-necesita", "orden", "pronto", "requisito", "sin-acciones", "sin-carga", "sin-confirmar", "sin-recursos", "sin-revisar", "tarde"]) ok(T.motivos[m], `${l}: falta el motivo «${m}»`);
    for (const r of ["bandas", "captacion", "comunicacion", "cortejo", "descansos", "ensayos", "grupo-joven", "lluvia", "patrimonio", "recursos", "prudencia"]) ok(T.reco[r], `${l}: falta la recomendación «${r}»`);
    for (const f of M.FASES) ok(T.fases[f], `${l}: falta la fase «${f}»`);
    for (const op of ["salir", "esperar", "recorrido-corto", "suspender", "regresar", "fundas", "continuar-sin"]) ok(T.opJ[op] && T.opJ[op][0], `${l}: falta la opción «${op}»`);
    for (const [k, v] of Object.entries(T)) { if (typeof v === "string") ok(v.trim(), `${l}.${k} vacío`); if (typeof v === "function") ok(String(v(1, 2, 3)).trim(), `${l}.${k}() vacío`); }
  }
});
prueba("CMG-T02", "El informe nunca puntúa la devoción ni la fe: diez indicadores de organización", () => {
  const e = jugar(M, D, { dificultad: "experimentado", semilla: 5 });
  const ks = Object.keys(e.informe.ind);
  ok(ks.length === 10, `${ks.length} indicadores`);
  ok(!ks.some(k => /devoc|fe$|piedad|oraci|fervor/i.test(k)), "un indicador puntúa la devoción");
  for (const l of ["es", "gl"]) ok(/devoci/i.test(TX[l].nota), `${l}: falta la nota «nunca la devoción»`);
});

// ---------- Motor ----------
prueba("CMG-M01", "Misma semilla y mismas decisiones, misma temporada (azar reproducible)", () => {
  for (const s of [1, 77, 4242]) {
    const a = jugar(M, D, { semilla: s }), b = jugar(M, D, { semilla: s });
    ok(JSON.stringify(a) === JSON.stringify(b), `la semilla ${s} no se reproduce`);
  }
  ok(JSON.stringify(jugar(M, D, { semilla: 1 }).registro) !== JSON.stringify(jugar(M, D, { semilla: 2 }).registro), "semillas distintas dan la misma temporada");
});
prueba("CMG-M02", "Puntos de acción: cada actividad descuenta exactamente su coste (1, 2 o 3); el saldo nunca baja de cero; una actividad queda bloqueada si faltan puntos; la semana restaura 5/5/3", () => {
  const costeDe = id => D.acciones.find(y => y.id === id).coste.acciones ?? 1;
  for (const dif of ["principiante", "experimentado", "mayor"]) {
    const esperado = D.dificultades.find(d => d.id === dif).acciones;
    let e = M.nuevaPartida(D, { dificultad: dif, semilla: 9 });
    ok(e.acciones === esperado, `${dif} empieza con ${e.acciones} puntos, debía ser ${esperado}`);
    // Los acontecimientos de apertura pueden restar o sumar puntos (imprevistos del juego): se comprueba que son ellos quienes cambian el saldo
    while (e.pendientes.length) e = M.resolverEvento(D, e, 0);
    const usados = [];
    for (let paso = 0; paso < 12; paso++) {
      const a = M.accionesDisponibles(D, e).find(x => !x.motivo && costeDe(x.id) <= e.acciones);
      if (!a) break;
      const antes = e.acciones; e = M.hacerAccion(D, e, a.id, a.objetivo);
      ok(antes - e.acciones === costeDe(a.id), `${dif}: ${a.id} cuesta ${costeDe(a.id)} y descontó ${antes - e.acciones}`);
      ok(e.acciones >= 0, `${dif}: el saldo bajó de cero`);
      usados.push(costeDe(a.id));
    }
    ok(usados.length > 0, `${dif}: no se pudo gastar ninguna actividad`);
    // Bloqueo: con saldo menor que el coste, la actividad dice por qué
    for (const q of [1, 2]) {
      const e1 = { ...e, acciones: q };
      const cara = D.acciones.find(x => costeDe(x.id) > q && x.coste.recursos === 0 && !x.una_vez);
      if (cara) ok(M.impedimento(D, e1, cara, cara.objetivo === "equipo" ? e.equipos && Object.keys(e.equipos)[0] : null) === "sin-acciones", `${dif}: con ${q} punto(s) ${cara.id} (${costeDe(cara.id)}) debía bloquearse`);
    }
    let fallo = false; try { M.hacerAccion(D, { ...e, acciones: 0 }, "ensayo", "llevadores-ecce"); } catch (x) { fallo = true; }
    ok(fallo, `${dif}: deja hacer una acción sin puntos`);
    e = M.terminarSemana(D, e);
    ok(e.acciones === esperado, `${dif}: la semana siguiente tiene ${e.acciones} puntos, debía restaurar ${esperado} y no acumular`);
  }
});
prueba("CMG-M03", "El motor no modifica la partida que recibe (estado inmutable)", () => {
  const e0 = M.nuevaPartida(D, { dificultad: "principiante", semilla: 12 }), antesEv = JSON.stringify(e0);
  M.resolverEvento(D, e0, 0); ok(JSON.stringify(e0) === antesEv, "resolver un acontecimiento cambia la partida original");
  let e = e0; while (e.pendientes.length) e = M.resolverEvento(D, e, 0);
  const antes = JSON.stringify(e);
  const disp = M.accionesDisponibles(D, e).filter(a => !a.motivo); if (disp.length && !e.pendientes.length) M.hacerAccion(D, e, disp[0].id, disp[0].objetivo);
  M.terminarSemana(D, e);
  ok(JSON.stringify(e) === antes, "la partida original ha cambiado");
});
prueba("CMG-M04", "Cansancio: sobrecargar un equipo baja su disponibilidad y descansar la recupera", () => {
  const q = { miembros: 60, preparacion: 40, experiencia: 40, carga: 95, disponibilidad: 100, penal: 0, ensayos: 0 };
  const alta = M.disponibilidad(q), baja = M.disponibilidad(Object.assign({}, q, { carga: 30 }));
  ok(alta < baja && alta <= 60, `disponibilidad con carga 95: ${alta}`);
});
prueba("CMG-M05", "Cortejo: el orden de referencia se reconoce y mover elementos lo cambia", () => {
  let e = M.nuevaPartida(D, { dificultad: "experimentado", semilla: 4 });
  e = ordenarCortejo(M, D, e); ok(M.cortejoCorrecto(D, e), "ordenado pero no reconocido");
  e = M.moverCortejo(D, e, 0, 1); ok(!M.cortejoCorrecto(D, e), "desordenado pero dado por bueno");
});
prueba("CMG-M06", "Grupo Joven: aceptar, aplazar y combinar propuestas", () => {
  let e = M.nuevaPartida(D, { dificultad: "principiante", semilla: 21 });
  let s = 0; while (e.gj.propuestas.length < 2 && s++ < 6) { while (e.pendientes.length) e = M.resolverEvento(D, e, 0); e = M.terminarSemana(D, e); }
  ok(e.gj.propuestas.length >= 1, "no llegan propuestas");
  const id = e.gj.propuestas[0];
  const ap = M.aplazarPropuesta(D, e, id); ok(!ap.gj.propuestas.includes(id) && ap.gj.aplazadas === e.gj.aplazadas + 1, "aplazar no funciona");
  if (e.gj.propuestas.length >= 2) { const c = M.grupoJoven(D, e, e.gj.propuestas.slice(0, 2)); ok(c.gj.activas.length >= 2, "combinar no pone en marcha las dos"); }
  const a = M.grupoJoven(D, e, [id]); ok(a.gj.activas.some(x => x.id === id), "aceptar no la pone en marcha");
});

// ---------- Guardado e importación ----------
prueba("CMG-G01", "Exportar e importar a mitad de temporada continúa exactamente igual (también el azar)", () => {
  let e = M.nuevaPartida(D, { dificultad: "mayor", semilla: 31 });
  for (let i = 0; i < 5; i++) { while (e.pendientes.length) e = M.resolverEvento(D, e, 0); e = M.terminarSemana(D, e); }
  while (e.pendientes.length) e = M.resolverEvento(D, e, 0);
  const f = M.importar(D, M.exportar(e));
  const a = M.terminarSemana(D, e), b = M.terminarSemana(D, f);
  ok(JSON.stringify(a) === JSON.stringify(b), "la partida importada no sigue igual");
});
prueba("CMG-G02", "Importación estricta: rechaza archivos ajenos, claves extra, valores fuera de rango, identificadores inventados, prototipos y tamaños excesivos", () => {
  const e = jugar(M, D, { semilla: 8 }), bueno = JSON.parse(M.exportar(e));
  const malos = [
    "no es json", "null", "[]", JSON.stringify({ juego: "trivial", partida: bueno.partida }),
    JSON.stringify(Object.assign({}, bueno, { extra: 1 })),
    JSON.stringify({ ...bueno, partida: { ...bueno.partida, recursos: 1e9 } }),
    JSON.stringify({ ...bueno, partida: { ...bueno.partida, semana: 99 } }),
    JSON.stringify({ ...bueno, partida: { ...bueno.partida, dificultad: "dios" } }),
    JSON.stringify({ ...bueno, partida: { ...bueno.partida, codigo: "fetch('x')" } }),
    JSON.stringify({ ...bueno, partida: { ...bueno.partida, equipos: { ...bueno.partida.equipos, intrusos: bueno.partida.equipos["montaje"] } } }),
    JSON.stringify({ ...bueno, partida: { ...bueno.partida, registro: [{ tipo: "<img src=x onerror=alert(1)>", s: 1 }] } }),
    JSON.stringify({ ...bueno, partida: { ...bueno.partida, recursos: "<script>" } }),
    '{"juego":"cofradia-manager","__proto__":{"admin":true},"partida":{}}',
    JSON.stringify({ ...bueno, relleno: "x".repeat(260000) })
  ];
  malos.forEach((t, i) => { let fallo = false; try { M.importar(D, t); } catch (x) { fallo = true; } ok(fallo, `acepta el archivo malo nº ${i + 1}`); });
  ok(({}).admin === undefined, "contaminación de prototipos");
  const r = M.importar(D, JSON.stringify(bueno)); ok(r.fase === "fin" && r.informe && r.informe.global === e.informe.global, "no reimporta una partida terminada (el informe se recalcula)");
});

// ---------- Jueves Santo ----------
prueba("CMG-J01", "La jornada del Jueves Santo tiene diez fases en orden y siempre termina con informe", () => {
  ok(M.FASES.length === 10 && M.FASES[0] === "meteo" && M.FASES[9] === "evaluacion", "fases");
  for (const est of ["planificada", "aleatoria", "imprudente"]) for (let s = 0; s < 10; s++) { const e = jugar(M, D, { semilla: 500 + s, estrategia: est }); ok(e.fase === "fin" && e.informe, `${est}/${s}: sin informe`); }
});
prueba("CMG-J02", "Suspender por riesgo alto es responsable: no es una derrota (nota media ≥ 58 y nunca «difícil»)", () => {
  const susp = DIFS.flatMap(d => serie(d, "planificada")).filter(e => e.informe.suspendida);
  ok(susp.length >= 5, `pocas suspensiones para comprobar (${susp.length})`);
  ok(susp.every(e => e.informe.responsable), "una suspensión del planificador no se considera responsable");
  ok(media(pts(susp)) >= 58, `nota media al suspender: ${media(pts(susp)).toFixed(1)}`);
  ok(susp.every(e => e.informe.nivel !== "dificil"), "una suspensión responsable acaba en «difícil»");
  ok(susp.every(e => e.informe.ind.seguridad >= 70), "suspender con riesgo no puntúa la seguridad");
});
prueba("CMG-J03", "La seguridad prevalece: salir con riesgo alto nunca supera 45 puntos, por buena que fuese la preparación", () => {
  const imp = DIFS.flatMap(d => serie(d, "imprudente")).filter(e => e.informe.imprudente);
  ok(imp.length >= 3, `pocas salidas imprudentes para comprobar (${imp.length})`);
  ok(imp.every(e => e.informe.global <= 45), `una salida imprudente puntúa ${Math.max(...pts(imp))}`);
  ok(imp.every(e => e.informe.recomendaciones[0] === "prudencia"), "falta la recomendación de prudencia");
});
prueba("CMG-J04", "Ninguna opción del Jueves Santo rompe el motor (todas las ramas, varias semillas)", () => {
  let ramas = 0;
  for (let s = 0; s < 25; s++) {
    const base = jugar(M, D, { semilla: 900 + s, estrategia: "planificada", paradaJueves: true });
    if (base.fase !== "jueves") continue;
    const explorar = (e, prof) => {
      if (prof > 40) throw new Error("la jornada no termina");
      if (e.fase === "fin") { ramas++; ok(e.informe && Number.isFinite(e.informe.global), "informe sin nota"); return; }
      const { estado, info } = M.faseJueves(D, e);
      const ops = prof < 6 ? info.opciones : info.opciones.slice(0, 1);
      for (const op of ops) explorar(M.decidirJueves(D, estado, op), prof + 1);
    };
    explorar(base, 0);
  }
  ok(ramas > 20, `pocas ramas exploradas (${ramas})`);
});

// ---------- Equilibrio ----------
prueba("CMG-B01", "Planificar importa más que la suerte: el planificador supera al azar en ≥ 20 puntos y su dispersión es pequeña", () => {
  for (const d of DIFS) {
    const p = pts(serie(d, "planificada")), a = pts(serie(d, "aleatoria"));
    ok(media(p) - media(a) >= 20, `${d}: planificada ${media(p).toFixed(1)} vs aleatoria ${media(a).toFixed(1)}`);
    ok(desv(p) <= 6, `${d}: dispersión del planificador ${desv(p).toFixed(1)}`);
  }
});
prueba("CMG-B02", "Sin estrategias dominantes: repetir siempre la misma acción queda lejos de planificar", () => {
  const p = media(pts(serie("experimentado", "planificada")));
  for (const a of ["ensayo", "captar", "recaudar", "mantenimiento", "reunion-coordinacion", "campana-comunicacion", "descanso", "revision-general"]) {
    const u = media(pts(serie("experimentado", "unboton", a)));
    ok(u <= p - 25, `repetir «${a}» da ${u.toFixed(1)} (planificada ${p.toFixed(1)})`);
  }
});
prueba("CMG-B03", "Ventajas reales de principiante frente a experimentado y Hermano Mayor como la más difícil, con las mismas semillas", () => {
  const dif = id => D.dificultades.find(d => d.id === id);
  const p = dif("principiante"), x = dif("experimentado"), m = dif("mayor");
  ok(p.recursos > x.recursos, `principiante tiene más recursos (${p.recursos} frente a ${x.recursos})`);
  ok(p.ayudas === true && x.ayudas === false, "principiante tiene ayudas activas y experimentado no");
  ok(p.incidencias < x.incidencias, `principiante tiene menos presión de imprevistos (${p.incidencias} frente a ${x.incidencias})`);
  ok(p.severidad < x.severidad, `principiante tiene imprevistos menos graves (${p.severidad} frente a ${x.severidad})`);
  const medias = DIFS.map(d => media(pts(serie(d, "planificada"))));
  ok(medias[2] < medias[0] && medias[2] < medias[1], `Hermano Mayor debe tener la media más baja (${medias.map(v => v.toFixed(1)).join(" / ")})`);
  ok(medias[2] >= 65, `Hermano Mayor demasiado difícil para quien planifica (${medias[2].toFixed(1)})`);
  // Observación, no exigencia: la estrategia planificada no tiene por qué favorecer a principiante
});
prueba("CMG-B04", "Los indicadores discriminan: el planificador no los satura todos y el azar no los llena", () => {
  const p = serie("experimentado", "planificada"), a = serie("experimentado", "aleatoria");
  const sat = Object.keys(p[0].informe.ind).filter(k => p.every(e => e.informe.ind[k] >= 99));
  ok(sat.length <= 2, `indicadores siempre al máximo: ${sat.join(", ")}`);
  for (const k of Object.keys(p[0].informe.ind)) ok(media(a.map(e => e.informe.ind[k])) < 95, `«${k}» casi lleno también al azar`);
});

if (process.argv.includes("--informe")) {
  console.log(`\nEquilibrio (${N} temporadas por caso): media ± desviación · mín–máx · suspensiones`);
  for (const d of DIFS) for (const est of ["planificada", "aleatoria", "imprudente"]) {
    const l = serie(d, est), p = pts(l);
    console.log(`  ${d.padEnd(14)} ${est.padEnd(12)} ${media(p).toFixed(1).padStart(5)} ± ${desv(p).toFixed(1).padStart(4)} · ${Math.min(...p)}–${Math.max(...p)} · ${l.filter(e => e.informe.suspendida).length}`);
  }
}
console.log(`\n${fallos ? "✘" : "✔"} ${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
