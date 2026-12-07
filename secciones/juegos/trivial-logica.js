/* Trivial de la Misericordia: reglas de la partida clásica (sin DOM).
 *
 * Tablero propio: un camino circular de 24 casillas en seis tramos, uno por categoría. Cada tramo empieza en
 * una «capilla» (casilla de vela de su categoría), sigue con dos casillas de preguntas de otras categorías y
 * acaba en una casilla de «Tres Gracias» (vuelve a tirar). Gana quien enciende las seis velas del candelabro
 * (una por categoría, acertando en su capilla) y después acierta la pregunta final.
 *
 * Todo el estado es un objeto plano y todas las acciones son funciones puras de ese estado (más el azar con
 * semilla del motor), para poder probar turnos, piezas y victoria sin navegador.
 * Depende de MotorPreguntas (motor-preguntas.js).
 */
(function (global) {
  "use strict";
  const M = global.MotorPreguntas;
  const CASILLAS = 24, TRAMO = 4;

  // Casillas del tablero para la lista de categorías activas (las que tienen preguntas)
  function crearTablero(categorias) {
    const n = categorias.length, t = [];
    for (let k = 0; k < 6; k++) {
      const c = i => categorias[i % n];
      t.push({ tipo: "vela", cat: k < n ? categorias[k] : null });
      t.push({ tipo: "pregunta", cat: c(k + 2) });
      t.push({ tipo: "pregunta", cat: c(k + 4) });
      t.push({ tipo: "gracia", cat: null });
    }
    // Sin categoría para una capilla (banco con menos de seis categorías): se convierte en casilla de pregunta libre
    return t.map(x => (x.tipo === "vela" && !x.cat ? { tipo: "pregunta", cat: null } : x));
  }

  // Dificultad según el progreso: 0–1 velas → fácil; 2–3 → media; 4 o más y pregunta final → difícil
  const dificultadPara = (velas, final) => final ? 3 : velas.length >= 4 ? 3 : velas.length >= 2 ? 2 : 1;

  /* Nueva partida. jugadores: lista de alias (1 a 4). opciones.categorias: ids de categorías con preguntas
   * (el orden fija el tablero). opciones.azar: generador del motor. */
  function nuevaPartida(jugadores, opciones) {
    const op = opciones || {};
    if (!Array.isArray(jugadores) || jugadores.length < 1 || jugadores.length > 4) throw new Error("de 1 a 4 jugadores");
    if (!op.categorias || op.categorias.length < 2) throw new Error("hacen falta al menos dos categorías con preguntas");
    return {
      fase: "tirar",                      // tirar → elegir → responder → (tirar | siguiente jugador) … → fin
      tablero: crearTablero(op.categorias.slice(0, 6)),
      categorias: op.categorias.slice(0, 6),
      jugadores: jugadores.map((alias, i) => ({ alias: String(alias).slice(0, 16), n: i + 1, pos: (i * 6) % CASILLAS, velas: [], aciertos: 0, fallos: 0, puntos: 0, racha: 0, mejorRacha: 0, porCat: {} })),
      turno: 0, ronda: 1, dado: null, destinos: [], casilla: null, pregunta: null, final: false,
      ganador: null, historial: []
    };
  }

  const actual = s => s.jugadores[s.turno];
  const mover = (pos, pasos) => ((pos + pasos) % CASILLAS + CASILLAS) % CASILLAS;

  function tirar(s, azar) {
    if (s.fase !== "tirar") throw new Error("ahora no toca tirar");
    const j = actual(s);
    // Con las seis velas encendidas no se tira: toca la pregunta final
    if (j.velas.length === s.categorias.length) return Object.assign({}, s, { fase: "responder", final: true, casilla: null, dado: null, destinos: [] });
    const dado = 1 + azar.entero(6);
    const destinos = [...new Set([mover(j.pos, dado), mover(j.pos, -dado)])];
    return Object.assign({}, s, { fase: "elegir", dado, destinos });
  }

  function elegir(s, destino) {
    if (s.fase !== "elegir" || !s.destinos.includes(destino)) throw new Error("casilla no alcanzable");
    const jugadores = s.jugadores.map((j, i) => i === s.turno ? Object.assign({}, j, { pos: destino }) : j);
    const casilla = s.tablero[destino];
    if (casilla.tipo === "gracia") return Object.assign({}, s, { jugadores, fase: "tirar", casilla: destino, destinos: [], historial: s.historial.concat({ j: s.turno, tipo: "gracia" }) });
    return Object.assign({}, s, { jugadores, fase: "responder", casilla: destino, destinos: [], final: false });
  }

  // Qué pregunta pedir al motor en la fase «responder»: categoría de la casilla (o, si es libre, una al azar entre
  // las que aún no tiene; en la final, cualquiera) y dificultad según el progreso del jugador
  function pedido(s, azar) {
    const j = actual(s);
    if (s.final) return { categoria: azar.elegir(s.categorias), dificultad: 3 };
    const c = s.tablero[s.casilla];
    const libres = s.categorias.filter(x => !j.velas.includes(x));
    return { categoria: c.cat || azar.elegir(libres.length ? libres : s.categorias), dificultad: dificultadPara(j.velas, false) };
  }

  /* Resultado de la respuesta. Acierto: puntos, vela si la casilla es la capilla de una categoría aún apagada,
   * y el mismo jugador vuelve a tirar. Fallo: pasa el turno. Acierto en la final: gana la partida. */
  function responder(s, pregunta, acierto, extra) {
    if (s.fase !== "responder") throw new Error("no hay pregunta en juego");
    const e = extra || {};
    const j = Object.assign({}, actual(s));
    const pc = Object.assign({}, j.porCat), c = pregunta.categoria;
    pc[c] = { total: ((pc[c] || {}).total || 0) + 1, aciertos: ((pc[c] || {}).aciertos || 0) + (acierto ? 1 : 0) };
    j.porCat = pc;
    const pts = M.puntos({ acierto, dificultad: pregunta.dificultad, limite: e.limite || 0, restante: e.restante || 0, rachaPrevia: j.racha });
    j.puntos += pts.total;
    let vela = null, ganador = s.ganador;
    if (acierto) {
      j.aciertos++; j.racha++; j.mejorRacha = Math.max(j.mejorRacha, j.racha);
      const casilla = s.casilla != null ? s.tablero[s.casilla] : null;
      if (!s.final && casilla && casilla.tipo === "vela" && !j.velas.includes(casilla.cat)) { j.velas = j.velas.concat(casilla.cat); vela = casilla.cat; }
      if (s.final) ganador = s.turno;
    } else { j.fallos++; j.racha = 0; }
    const jugadores = s.jugadores.map((x, i) => i === s.turno ? j : x);
    const historial = s.historial.concat({ j: s.turno, id: pregunta.id, cat: c, acierto, vela, final: s.final, puntos: pts.total });
    if (ganador != null) return Object.assign({}, s, { jugadores, historial, ganador, fase: "fin", pregunta: null });
    let turno = s.turno, ronda = s.ronda;
    if (!acierto) { turno = (s.turno + 1) % s.jugadores.length; if (turno === 0) ronda++; }
    return Object.assign({}, s, { jugadores, historial, turno, ronda, fase: "tirar", pregunta: null, final: false, casilla: s.casilla, ultima: { acierto, vela, puntos: pts } });
  }

  // Terminar voluntariamente: clasificación por velas, después por puntos (sin ganador declarado)
  function abandonar(s) { return Object.assign({}, s, { fase: "fin", abandonada: true }); }
  function clasificacion(s) {
    return s.jugadores.map((j, i) => Object.assign({ i }, j)).sort((a, b) => (b.i === s.ganador) - (a.i === s.ganador) || b.velas.length - a.velas.length || b.puntos - a.puntos || a.i - b.i);
  }

  global.TrivialLogica = Object.freeze({ CASILLAS, TRAMO, crearTablero, dificultadPara, nuevaPartida, tirar, elegir, pedido, responder, abandonar, clasificacion, actual });
})(typeof window !== "undefined" ? window : globalThis);
