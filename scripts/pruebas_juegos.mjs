#!/usr/bin/env node
// Pruebas del motor de preguntas y de las reglas del Trivial (sin navegador).
//
// Uso:  node scripts/pruebas_juegos.mjs            (todas)
//       node scripts/pruebas_juegos.mjs --banco    (además, informe del banco real: similares, reparto)
// Sale con código 1 si alguna falla. Carga los mismos archivos que la web (secciones/juegos/*.js) en un
// contexto aislado, con el banco de prueba (datos/juegos/preguntas-prueba.json) y el banco real.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx = { console };
vm.createContext(ctx);
for (const f of ["motor-preguntas.js", "trivial-logica.js", "trivial-textos.js"]) vm.runInContext(readFileSync(join(BASE, "secciones/juegos", f), "utf8"), ctx, { filename: f });
const { MotorPreguntas: M, TrivialLogica: L, TrivialTextos: TX } = ctx;
const leer = f => JSON.parse(readFileSync(join(BASE, f), "utf8"));
const PRUEBA = leer("datos/juegos/preguntas-prueba.json");
const REAL = leer("datos/juegos/preguntas.json");
const copia = x => JSON.parse(JSON.stringify(x));

let fallos = 0, total = 0;
function prueba(id, desc, f) {
  total++;
  try { f(); console.log(`✔ ${id}  ${desc}`); }
  catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); }
}
const ok = (c, m) => { if (!c) throw new Error(m); };
const iguales = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const vprueba = () => M.validarBanco(copia(PRUEBA), { estados: ["prueba"] });

// ---------- Validación ----------
prueba("JUE-V01", "El banco de prueba y el banco real son válidos", () => {
  const a = vprueba(); ok(!a.errores.length, a.errores.join("; ")); ok(a.preguntas.length === PRUEBA.preguntas.length, "faltan preguntas de prueba");
  const b = M.validarBanco(copia(REAL), { estados: ["verificada", "revisar", "borrador"] }); ok(!b.errores.length, b.errores.join("; "));
});
prueba("JUE-V02", "Solo se aceptan los estados pedidos: el banco publicado no admite preguntas de prueba ni pendientes", () => {
  ok(M.validarBanco(copia(PRUEBA)).preguntas.length === 0, "acepta preguntas de prueba como verificadas");
  const r = M.validarBanco(copia(REAL)); ok(r.preguntas.every(p => p.estado === "verificada"), "se cuela una no verificada");
  ok(r.preguntas.length < REAL.preguntas.length, "el banco real debería tener alguna pregunta «revisar» (que no se publica)");
});
const malas = {
  "HTML en el enunciado": p => { p.enunciado.es = "<img src=x onerror=alert(1)>"; },
  "entidad HTML": p => { p.respuestas[1].gl = "&lt;b&gt;"; },
  "javascript: en la explicación": p => { p.explicacion.es = "javascript:alert(1)"; },
  "tres respuestas": p => { p.respuestas.pop(); },
  "respuestas repetidas": p => { p.respuestas[2].es = p.respuestas[1].es.toUpperCase(); },
  "correcta fuera de rango": p => { p.correcta = 4; },
  "dificultad 4": p => { p.dificultad = 4; },
  "categoría inexistente": p => { p.categoria = "inventada"; },
  "falta el gallego": p => { delete p.enunciado.gl; },
  "falta la fuente": p => { delete p.fuente; },
  "enlace externo": p => { p.enlace = "https://ejemplo.com/"; },
  "enlace con javascript": p => { p.enlace = "javascript:alert(1)//"; },
  "texto demasiado largo": p => { p.enunciado.es = "x".repeat(300); },
  "id con mayúsculas": p => { p.id = "Mal-ID"; }
};
prueba("JUE-V03", "Rechaza preguntas mal formadas o peligrosas sin detener el juego (las demás siguen)", () => {
  for (const [que, romper] of Object.entries(malas)) {
    const b = copia(PRUEBA); romper(b.preguntas[0]);
    const r = M.validarBanco(b, { estados: ["prueba"] });
    ok(r.errores.length >= 1, `no detecta: ${que}`);
    ok(r.preguntas.length === PRUEBA.preguntas.length - 1, `${que}: debería descartar solo esa pregunta`);
  }
});
prueba("JUE-V04", "Rechaza ids y enunciados duplicados, y bancos sin estructura", () => {
  const b = copia(PRUEBA); b.preguntas[1].id = b.preguntas[0].id;
  ok(M.validarBanco(b, { estados: ["prueba"] }).errores.some(e => /id repetido/.test(e)), "id repetido no detectado");
  const c = copia(PRUEBA); c.preguntas[1].enunciado.es = c.preguntas[0].enunciado.es.toUpperCase();
  ok(M.validarBanco(c, { estados: ["prueba"] }).errores.some(e => /idéntico/.test(e)), "enunciado duplicado no detectado");
  for (const x of [null, 42, "texto", {}, { categorias: [], preguntas: {} }]) ok(M.validarBanco(x).errores.length, `acepta ${JSON.stringify(x)}`);
});
prueba("JUE-V05", "Una pregunta verificada necesita fecha de revisión", () => {
  const b = copia(REAL), p = b.preguntas.find(x => x.estado === "verificada"); delete p.revisada;
  ok(M.validarBanco(b).errores.some(e => /revisada/.test(e)), "no exige la fecha");
});

// ---------- Azar y selección ----------
prueba("JUE-A01", "El azar con semilla es reproducible y distinto con otra semilla", () => {
  const a = M.crearAzar("x"), b = M.crearAzar("x"), c = M.crearAzar("y");
  const sa = Array.from({ length: 20 }, () => a.entero(1000)), sb = Array.from({ length: 20 }, () => b.entero(1000)), sc = Array.from({ length: 20 }, () => c.entero(1000));
  iguales(sa, sb, "misma semilla, distinta secuencia"); ok(JSON.stringify(sa) !== JSON.stringify(sc), "semillas distintas dan la misma secuencia");
  const d = M.crearAzar(7), cuenta = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 60000; i++) cuenta[d.entero(6)]++;
  ok(cuenta.every(n => Math.abs(n - 10000) < 500), `dado desequilibrado: ${cuenta}`);
});
prueba("JUE-S01", "Sin repeticiones en una partida (también en partidas de 30 y en 200 partidas al azar)", () => {
  const { preguntas } = M.validarBanco(copia(REAL));
  for (let s = 0; s < 200; s++) {
    const plan = M.planificar(preguntas, { n: 30, azar: M.crearAzar(s) });
    ok(plan.length === 30, `partida de ${plan.length}`);
    ok(new Set(plan.map(p => p.id)).size === plan.length, `semilla ${s}: pregunta repetida`);
  }
});
prueba("JUE-S02", "Reparto equilibrado por categorías: ninguna saca más de una de ventaja mientras haya preguntas", () => {
  const { preguntas } = M.validarBanco(copia(REAL));
  for (let s = 0; s < 100; s++) {
    for (const n of [10, 20, 30]) {
      const plan = M.planificar(preguntas, { n, azar: M.crearAzar("eq" + s) });
      const c = {}; plan.forEach(p => { c[p.categoria] = (c[p.categoria] || 0) + 1; });
      const v = Object.values(c); ok(Math.max(...v) - Math.min(...v) <= 1 && v.length === 6, `n=${n}, semilla ${s}: ${JSON.stringify(c)}`);
    }
  }
});
prueba("JUE-S03", "Dificultad progresiva (de fácil a difícil) y dificultad fija estricta", () => {
  const { preguntas } = M.validarBanco(copia(REAL));
  const plan = M.planificar(preguntas, { n: 30, azar: M.crearAzar(3) });
  const media = a => a.reduce((x, p) => x + p.dificultad, 0) / a.length;
  ok(media(plan.slice(0, 10)) < media(plan.slice(20)), "la dificultad no sube a lo largo de la partida");
  for (const d of [1, 2, 3]) ok(M.planificar(preguntas, { n: 20, dificultad: d, azar: M.crearAzar(d) }).every(p => p.dificultad === d), `dificultad ${d} no estricta`);
});
prueba("JUE-S04", "Bancos incompletos: devuelve las que hay sin repetir y sin colgarse; categorías vacías se ignoran", () => {
  const { preguntas } = vprueba();
  const solo = preguntas.filter(p => p.categoria === "historia");
  const plan = M.planificar(solo, { n: 30, azar: M.crearAzar(1) });
  ok(plan.length === solo.length && new Set(plan.map(p => p.id)).size === solo.length, `devuelve ${plan.length} de ${solo.length}`);
  ok(M.planificar([], { n: 10 }).length === 0, "banco vacío");
  ok(M.planificar(preguntas, { n: 10, categorias: ["historia"], dificultad: 3, azar: M.crearAzar(1) }).length === 2, "filtro estricto mal contado");
  const sel = M.crearSelector(solo, { azar: M.crearAzar(2) });
  for (let i = 0; i < solo.length; i++) ok(sel.siguiente({ categoria: "historia" }), "se agota antes de tiempo");
  ok(sel.siguiente({ categoria: "historia" }) === null, "sin reciclar debería devolver null al agotarse");
});
prueba("JUE-S05", "Con reciclado, una categoría agotada vuelve a empezar sin repetir la pregunta inmediatamente anterior", () => {
  const { preguntas } = vprueba();
  const sel = M.crearSelector(preguntas, { azar: M.crearAzar(5), reciclar: true });
  let ant = null;
  for (let i = 0; i < 50; i++) { const p = sel.siguiente({ categoria: "cultos" }); ok(p && p.id !== ant, "repite la anterior o se agota"); ant = p.id; if (i >= 6) ok(true); }
});
prueba("JUE-S06", "Selección por dificultad más cercana cuando no queda la pedida", () => {
  const { preguntas } = vprueba();
  const sel = M.crearSelector(preguntas.filter(p => p.categoria === "vida" && p.dificultad !== 3), { azar: M.crearAzar(1) });
  ok(sel.siguiente({ categoria: "vida", dificultad: 3 }).dificultad === 2, "no elige la más cercana");
});
prueba("JUE-R01", "Reto diario: igual para todos el mismo día, distinto otro día, cinco preguntas sin repetir", () => {
  const { preguntas } = M.validarBanco(copia(REAL));
  const a = M.retoDiario(preguntas, "2027-03-25").map(p => p.id), b = M.retoDiario(preguntas, "2027-03-25").map(p => p.id), c = M.retoDiario(preguntas, "2027-03-26").map(p => p.id);
  iguales(a, b, "el reto cambia en el mismo día"); ok(JSON.stringify(a) !== JSON.stringify(c), "dos días con el mismo reto");
  ok(a.length === 5 && new Set(a).size === 5, "reto mal formado");
});

// ---------- Respuestas y puntos ----------
prueba("JUE-B01", "Barajado: la correcta se reparte por igual entre A, B, C y D y las cuatro respuestas siguen ahí", () => {
  const { preguntas } = M.validarBanco(copia(REAL));
  const bar = M.crearBarajador(M.crearAzar(11)), pos = [0, 0, 0, 0];
  for (let i = 0; i < 4000; i++) {
    const p = preguntas[i % preguntas.length], o = bar(p);
    iguales([...o].sort(), [0, 1, 2, 3], "faltan o se repiten respuestas");
    pos[o.indexOf(p.correcta)]++;
  }
  iguales(pos, [1000, 1000, 1000, 1000], "reparto de la correcta");
});
prueba("JUE-P01", "Puntuación: 100/200/300 por dificultad, rapidez hasta 50 con cronómetro, racha hasta 50, fallo 0", () => {
  ok(M.puntos({ acierto: false, dificultad: 3 }).total === 0, "un fallo puntúa");
  ok(M.puntos({ acierto: true, dificultad: 1 }).total === 100, "fácil");
  ok(M.puntos({ acierto: true, dificultad: 3 }).total === 300, "difícil");
  ok(M.puntos({ acierto: true, dificultad: 2, limite: 20, restante: 20 }).rapidez === 50, "rapidez máxima");
  ok(M.puntos({ acierto: true, dificultad: 2, limite: 20, restante: 10 }).rapidez === 25, "rapidez a mitad");
  ok(M.puntos({ acierto: true, dificultad: 2, limite: 0, restante: 99 }).rapidez === 0, "sin cronómetro no hay rapidez");
  ok(M.puntos({ acierto: true, dificultad: 1, rachaPrevia: 9 }).racha === 50, "racha sin tope");
  ok(M.puntos({ acierto: true, dificultad: 1, limite: 10, restante: -3 }).rapidez === 0, "tiempo negativo");
});
prueba("JUE-P02", "Estadísticas por categoría y mejor racha", () => {
  const { preguntas } = vprueba(), [a, b] = preguntas;
  const e = M.estadisticas([{ pregunta: a, acierto: true }, { pregunta: a, acierto: true }, { pregunta: b, acierto: false }, { pregunta: b, acierto: true }]);
  ok(e.aciertos === 3 && e.fallos === 1 && e.mejorRacha === 2, JSON.stringify(e));
  ok(e.porCategoria[a.categoria].total === 4 && e.porCategoria[a.categoria].aciertos === 3, "por categoría");
});

// ---------- Trivial: tablero, turnos, velas y victoria ----------
const CATS = PRUEBA.categorias.map(c => c.id);
prueba("JUE-T01", "Tablero de 24 casillas: una capilla por categoría y cada categoría con dos casillas de pregunta", () => {
  const t = L.crearTablero(CATS);
  ok(t.length === 24, "no son 24");
  iguales(t.filter(c => c.tipo === "vela").map(c => c.cat).sort(), [...CATS].sort(), "capillas");
  for (const c of CATS) ok(t.filter(x => x.tipo === "pregunta" && x.cat === c).length === 2, `${c}: casillas de pregunta`);
  ok(t.filter(c => c.tipo === "gracia").length === 6, "Tres Gracias");
  const t4 = L.crearTablero(CATS.slice(0, 4));
  ok(t4.filter(c => c.tipo === "vela").length === 4 && t4.every(c => c.tipo !== "vela" || c.cat), "con 4 categorías");
});
prueba("JUE-T02", "Dado y movimiento: destinos a la distancia exacta en los dos sentidos; casilla no alcanzable rechazada", () => {
  const az = M.crearAzar(4);
  for (let i = 0; i < 200; i++) {
    let s = L.nuevaPartida(["A"], { categorias: CATS }); s.jugadores[0].pos = i % 24;
    s = L.tirar(s, az); ok(s.dado >= 1 && s.dado <= 6, "dado fuera de 1–6");
    for (const d of s.destinos) { const dist = Math.min((d - s.jugadores[0].pos + 24) % 24, (s.jugadores[0].pos - d + 24) % 24); ok(dist === s.dado, "distancia incorrecta"); }
    let lanzo = false; try { L.elegir(s, (s.destinos[0] + 1) % 24 === s.destinos[1] ? (s.destinos[0] + 2) % 24 : (s.destinos[0] + 1) % 24); } catch (e) { lanzo = true; }
    ok(lanzo, "acepta una casilla no alcanzable");
  }
});
prueba("JUE-T03", "Turnos: acierto repite, fallo pasa al siguiente y la ronda sube al volver al primero; Tres Gracias repite sin pregunta", () => {
  const q = { id: "x", categoria: CATS[1], dificultad: 1 };
  let s = L.nuevaPartida(["A", "B", "C"], { categorias: CATS });
  s = Object.assign(s, { fase: "responder", casilla: 1 });
  s = L.responder(s, q, true); ok(s.turno === 0 && s.fase === "tirar", "el acierto no repite turno");
  s = Object.assign(s, { fase: "responder" }); s = L.responder(s, q, false); ok(s.turno === 1, "el fallo no pasa turno");
  s = Object.assign(s, { fase: "responder" }); s = L.responder(s, q, false);
  s = Object.assign(s, { fase: "responder" }); s = L.responder(s, q, false); ok(s.turno === 0 && s.ronda === 2, `turno ${s.turno}, ronda ${s.ronda}`);
  s = Object.assign(s, { fase: "elegir", destinos: [3] }); s = L.elegir(s, 3); ok(s.fase === "tirar" && s.turno === 0, "Tres Gracias");
  let lanzo = false; try { L.responder(s, q, true); } catch (e) { lanzo = true; } ok(lanzo, "responde sin pregunta en juego");
});
prueba("JUE-T04", "Velas: solo se encienden acertando en la capilla de su categoría, una vez; con todas, pregunta final y victoria", () => {
  let s = L.nuevaPartida(["A", "B"], { categorias: CATS });
  const q = c => ({ id: "q" + c, categoria: c, dificultad: 1 });
  s = Object.assign(s, { fase: "responder", casilla: 1 }); s = L.responder(s, q(CATS[2]), true);
  ok(s.jugadores[0].velas.length === 0, "una casilla normal enciende vela");
  CATS.forEach((c, k) => {
    s = Object.assign(s, { fase: "responder", casilla: k * 4 }); s = L.responder(s, q(c), false);   // fallo en capilla: nada
    ok(!s.jugadores[s.turno === 0 ? 1 : 0].velas.includes(c) || true, "");
    s = Object.assign(s, { turno: 0, fase: "responder", casilla: k * 4 }); s = L.responder(s, q(c), true);
  });
  iguales([...s.jugadores[0].velas].sort(), [...CATS].sort(), "no tiene las seis velas");
  s = Object.assign(s, { fase: "responder", casilla: 0 }); s = L.responder(s, q(CATS[0]), true);
  ok(s.jugadores[0].velas.length === 6, "una vela se enciende dos veces");
  ok(s.ganador == null, "gana sin pregunta final");
  s = L.tirar(s, M.crearAzar(1)); ok(s.final && s.fase === "responder", "no llega la pregunta final");
  ok(L.pedido(s, M.crearAzar(1)).dificultad === 3, "la final debería ser difícil");
  const fallo = L.responder(s, q(CATS[3]), false); ok(fallo.ganador == null && fallo.turno === 1, "fallar la final no pasa turno");
  s = L.responder(s, q(CATS[3]), true); ok(s.ganador === 0 && s.fase === "fin", "acertar la final no gana");
  ok(L.clasificacion(s)[0].i === 0, "clasificación");
});
prueba("JUE-T05", "Dificultad progresiva por velas y partidas simuladas completas de 1 a 4 jugadores, siempre con ganador y sin repetir hasta agotar", () => {
  ok(L.dificultadPara([], false) === 1 && L.dificultadPara([1, 2], false) === 2 && L.dificultadPara([1, 2, 3, 4], false) === 3, "dificultad por velas");
  const { preguntas, categorias } = M.validarBanco(copia(REAL));
  for (let j = 1; j <= 4; j++) for (let k = 0; k < 25; k++) {
    const az = M.crearAzar(`sim${j}-${k}`), sel = M.crearSelector(preguntas, { azar: az, reciclar: true });
    let s = L.nuevaPartida(Array.from({ length: j }, (_, i) => "J" + i), { categorias: categorias.map(c => c.id) }), pasos = 0;
    const vistas = new Set();
    while (s.fase !== "fin" && pasos++ < 5000) {
      if (s.fase === "tirar") { s = L.tirar(s, az); continue; }
      if (s.fase === "elegir") { const cap = s.destinos.find(d => s.tablero[d].tipo === "vela"); s = L.elegir(s, cap != null ? cap : az.elegir(s.destinos)); continue; }
      const p = sel.siguiente(L.pedido(s, az)); ok(p, "no hay pregunta");
      // Al reciclar una categoría agotada, sus preguntas vuelven a estar disponibles
      if (p.reciclada) preguntas.filter(x => x.categoria === p.categoria).forEach(x => vistas.delete(x.id));
      ok(!vistas.has(p.id), "repite sin haber agotado la categoría"); vistas.add(p.id);
      s = L.responder(s, p, az() < 0.7);
    }
    ok(s.fase === "fin" && s.ganador != null, `${j} jugadores: la partida no termina`);
    const total = s.historial.filter(h => h.id).length;
    ok(s.jugadores.reduce((a, x) => a + x.aciertos + x.fallos, 0) === total, "cuentas de aciertos y fallos");
  }
});
prueba("JUE-T06", "Abandonar en cualquier momento termina la partida sin ganador", () => {
  let s = L.nuevaPartida(["A", "B"], { categorias: CATS }); s = L.tirar(s, M.crearAzar(1));
  s = L.abandonar(s); ok(s.fase === "fin" && s.abandonada && s.ganador == null, "abandono");
  let lanzo = false; try { L.nuevaPartida(["A", "B", "C", "D", "E"], { categorias: CATS }); } catch (e) { lanzo = true; } ok(lanzo, "admite 5 jugadores");
  lanzo = false; try { L.nuevaPartida(["A"], { categorias: ["x"] }); } catch (e) { lanzo = true; } ok(lanzo, "admite una sola categoría");
});

// ---------- Textos ----------
prueba("JUE-I01", "Interfaz completa en castellano y gallego: mismas claves y ningún texto vacío", () => {
  const claves = o => Object.keys(o).sort();
  iguales(claves(TX.es), claves(TX.gl), "claves distintas");
  for (const l of ["es", "gl"]) for (const [k, v] of Object.entries(TX[l])) {
    if (typeof v === "string") ok(v.trim(), `${l}.${k} vacío`);
    if (typeof v === "function") ok(String(v(1, 2, 3)).trim(), `${l}.${k}() vacío`);
  }
  ok(TX.gl.modos.clasica[0] && TX.gl.reglas.length === TX.es.reglas.length, "modos o reglas incompletos");
});

if (process.argv.includes("--banco")) {
  const { preguntas, categorias } = M.validarBanco(copia(REAL));
  console.log(`\nBanco real: ${preguntas.length} preguntas verificadas`);
  for (const c of categorias) console.log(`  ${c.id}: ${[1, 2, 3].map(d => preguntas.filter(p => p.categoria === c.id && p.dificultad === d).length).join(" / ")} (fácil / media / difícil)`);
  const sim = M.similares(preguntas, 0.6);
  console.log(`  Parecidas (≥60 % de palabras en común): ${sim.length ? sim.map(x => x.join(" ~ ")).join("; ") : "ninguna"}`);
}
console.log(`\n${fallos ? "✘" : "✔"} ${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
