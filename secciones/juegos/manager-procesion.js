/* Cofradía Manager V3 · procesión (CMV3-12). Sin DOM ni renderer: estado independiente de SVG/canvas/zoom (sustituible por 3D). Pasa por ManagerContratos; propietario «procesional» (porción `procesion`).
 * A · Recorrido y motor: grafo de aristas con longitud de plano (NO GPS), siete tramos de referencia, secciones con posición propia (cabeza/largo) sobre la ruta, separación mínima/máxima, sin adelantamientos ni solapes,
 *     estados listo/en-marcha/pausa/maniobra/retorno/suspendido/finalizado con transiciones explícitas, reloj procesional en minutos (cruza medianoche en la MISMA jornada), terminal = solo balance.
 * Datos pendientes (no inventados): orden oficial completo del cortejo (se marca `ordenVerificado:false`), cotejo con mapa/itinerario oficial (discrepancias registradas, polilínea sin cambiar), ruta 2027 no confirmada.
 * No existen relevos de llevadores. Sin recompensas por velocidad o riesgo. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, E = () => global.ManagerEconomia;
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/, RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
  const TIPOS = Object.freeze(["cruz-guia", "hachones", "cofrades", "infantiles", "ecce-homo", "clemencia", "banda"]);
  const ESTADOS = Object.freeze(["listo", "en-marcha", "pausa", "maniobra", "retorno", "suspendido", "finalizado"]);
  const TERMINALES = Object.freeze(["suspendido", "finalizado"]);
  // Correspondencia aristas del repositorio ↔ siete tramos de referencia del encargo; las etiquetas discrepantes se registran, no se «corrigen»
  const ARISTAS = Object.freeze({ salida: { id: "salida", ref: 1 }, puente: { id: "puente-ida", ref: 2 }, marina: { id: "marina", ref: 3 }, cervantes: { id: "cervantes", ref: 4 }, plaza: { id: "plaza", ref: 5 }, puerta: { id: "puerta", ref: 6 }, regreso: { id: "puente-vuelta", ref: 7 } });
  const ORDEN_ARISTAS = Object.freeze(["salida", "puente-ida", "marina", "cervantes", "plaza", "puerta", "puente-vuelta"]);
  const DISCREPANCIAS = Object.freeze([
    { arista: "marina", repositorio: "Travesía da Mariña", referencia: "Avenida de Galicia", estado: "sin_comprobar_mapa" },
    { arista: "cervantes", repositorio: "Avenida Cervantes", referencia: "Cervantes y Margarita Pardo de Cela", estado: "sin_comprobar_mapa" },
    { arista: "plaza", repositorio: "Plaza Mayor y calle María Sarmiento", referencia: "Plaza Mayor (María Sarmiento y Carlos V en el tramo 6)", estado: "sin_comprobar_mapa" },
    { arista: "*", repositorio: "recorrido-repositorio.json", referencia: "itinerario 4 oficial", estado: "cotejo_pendiente", nota: "No afirmar ruta 2027 confirmada" }]);
  const MENSAJES = Object.freeze({
    procesion_no_iniciada: { es: "La procesión aún no está iniciada.", gl: "A procesión aínda non está iniciada." },
    procesion_iniciada: { es: "La procesión ya está iniciada.", gl: "A procesión xa está iniciada." },
    procesion_terminal: { es: "La procesión terminó: solo se consulta el balance, no se reinicia.", gl: "A procesión rematou: só se consulta o balance, non se reinicia." },
    recorrido_invalido: { es: "El recorrido no es válido.", gl: "O percorrido non é válido." },
    secciones_invalidas: { es: "Las secciones del cortejo no son válidas.", gl: "As seccións do cortexo non son válidas." },
    limites_invalidos: { es: "Los límites de ritmo o separación no son válidos.", gl: "Os límites de ritmo ou separación non son válidos." },
    jornada_invalida: { es: "La jornada o la hora no son válidas.", gl: "A xornada ou a hora non son válidas." },
    transicion_invalida: { es: "Esa transición de estado no está permitida.", gl: "Esa transición de estado non está permitida." },
    avance_invalido: { es: "El avance no es válido.", gl: "O avance non é válido." },
    avance_excesivo: { es: "El avance supera el ritmo máximo permitido.", gl: "O avance supera o ritmo máximo permitido." },
    fuera_de_ruta: { es: "El avance sale de la ruta.", gl: "O avance sae da ruta." },
    adelantamiento: { es: "Una sección no puede adelantar a otra.", gl: "Unha sección non pode adiantar a outra." },
    solapamiento: { es: "Las secciones se solaparían.", gl: "As seccións sobreporíanse." },
    separacion_minima: { es: "Se rompería la separación mínima entre secciones.", gl: "Rompería a separación mínima entre seccións." },
    separacion_maxima: { es: "El cortejo se estiraría más de lo permitido.", gl: "O cortexo estiraríase máis do permitido." },
    seccion_inexistente: { es: "No existe esa sección.", gl: "Non existe esa sección." },
    no_en_puerta: { es: "La cabeza aún no ha llegado al tramo de vuelta.", gl: "A cabeza aínda non chegou ao tramo de volta." },
    no_en_capilla: { es: "La cabeza aún no ha llegado a la capilla.", gl: "A cabeza aínda non chegou á capela." },
    minutos_invalidos: { es: "Minutos no válidos.", gl: "Minutos non válidos." },
    sin_pronostico: { es: "Primero hay que consultar el pronóstico simulado.", gl: "Primeiro hai que consultar o pronóstico simulado." },
    pronostico_existente: { es: "Ya hay un pronóstico para esta jornada.", gl: "Xa hai un pronóstico para esta xornada." },
    decision_pendiente: { es: "Falta decidir: salir, aplazar o suspender.", gl: "Falta decidir: saír, aprazar ou suspender." },
    decision_tomada: { es: "La decisión ya está tomada.", gl: "A decisión xa está tomada." },
    decision_invalida: { es: "Decisión no válida.", gl: "Decisión non válida." },
    confirmacion_riesgo: { es: "Con riesgo alto hay que confirmar expresamente la salida (y no es una decisión premiada).", gl: "Con risco alto hai que confirmar expresamente a saída (e non é unha decisión premiada)." },
    jornada_aplazada_invalida: { es: "La nueva jornada debe ser posterior.", gl: "A nova xornada debe ser posterior." },
    catalogo_incidencias_ausente: { es: "No hay catálogo de incidencias: no se inventa ninguna.", gl: "Non hai catálogo de incidencias: non se inventa ningunha." },
    tramo_ya_comprobado: { es: "Ese tramo ya se comprobó.", gl: "Ese tramo xa se comprobou." },
    incidencia_inexistente: { es: "No existe esa incidencia.", gl: "Non existe esa incidencia." },
    incidencia_estado: { es: "La incidencia no está en un estado que lo permita.", gl: "A incidencia non está nun estado que o permita." },
    opcion_invalida: { es: "Opción de resolución no válida.", gl: "Opción de resolución non válida." },
    paso_invalido: { es: "Ese paso no existe en el cortejo.", gl: "Ese paso non existe no cortexo." },
    maniobra_requerida: { es: "Hay que estar en maniobra para ese movimiento.", gl: "Hai que estar en manobra para ese movemento." },
    fuera_de_zona_carlos_v: { es: "El paso aún no ha llegado a la zona de Carlos V.", gl: "O paso aínda non chegou á zona de Carlos V." },
    subfase_fuera_de_orden: { es: "Esa no es la siguiente subfase.", gl: "Esa non é a seguinte subfase." },
    subfase_ya_completada: { es: "Esa subfase ya está hecha: no se repite.", gl: "Esa subfase xa está feita: non se repite." },
    animacion_incompleta: { es: "La subfase actual aún no ha terminado.", gl: "A subfase actual aínda non rematou." },
    progreso_invalido: { es: "El progreso debe avanzar sin pasar de 100.", gl: "O progreso debe avanzar sen pasar de 100." },
    paso_completado: { es: "El paso ya volvió a hombros.", gl: "O paso xa volveu a ombros." },
    arco_ocupado: { es: "El arco está ocupado por otro paso: solo pasa uno a la vez.", gl: "O arco está ocupado por outro paso: só pasa un á vez." },
    orden_arco: { es: "Antes debe cruzar el paso que va delante.", gl: "Antes debe cruzar o paso que vai diante." },
    maniobra_en_curso: { es: "Hay un paso a mitad de la maniobra de Carlos V.", gl: "Hai un paso a metade da manobra de Carlos V." },
    pasos_pendientes: { es: "Un paso no ha terminado su maniobra: no se puede iniciar el retorno.", gl: "Un paso non rematou a súa manobra: non se pode iniciar o retorno." },
    balance_ya_registrado: { es: "El balance de la procesión ya está registrado.", gl: "O balance da procesión xa está rexistrado." },
    balance_no_disponible: { es: "El balance solo se cierra con la procesión terminada o suspendida.", gl: "O balance só se pecha coa procesión rematada ou suspendida." },
    sin_cambio: { es: "No hay ningún cambio que aplicar.", gl: "Non hai ningún cambio que aplicar." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const no = (c, extra) => ({ codigo: c, mensaje: (MENSAJES[c] || E().MENSAJES[c] || MENSAJES.carga_invalida).es + (extra ? " (" + extra + ")" : "") });
  const idOk = v => typeof v === "string" && RE_ID.test(v);
  const pr = e => e.procesion, hay = e => esObj(e.procesion) && e.procesion.v === 1;

  // ---------- Geometría (pura) ----------
  const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const largoPol = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += segLen(pts[i - 1], pts[i]); return s; };
  // Construye el grafo desde el JSON del repositorio SIN modificar las polilíneas
  function crearGrafo(rec) {
    if (!esObj(rec) || !Array.isArray(rec.tramos) || rec.tramos.length !== ORDEN_ARISTAS.length) return null; const aristas = []; let acum = 0;
    for (let i = 0; i < rec.tramos.length; i++) { const t = rec.tramos[i], m = ARISTAS[t && t.id]; if (!m || m.id !== ORDEN_ARISTAS[i] || !Array.isArray(t.puntos) || !t.puntos.length || !t.puntos.every(p => Array.isArray(p) && p.length === 2 && ENT(p[0]) && ENT(p[1]))) return null;
      const long = Math.round(largoPol(t.puntos)); aristas.push({ id: m.id, ref: m.ref, es: String(t.es || ""), gl: String(t.gl || ""), puntos: copia(t.puntos), longitud: long, inicio: acum, hito: Array.isArray(t.hito) ? copia(t.hito) : null, foto: typeof t.foto === "string" ? t.foto : null }); acum += long; }
    for (let i = 1; i < aristas.length; i++) { const a = aristas[i - 1].puntos, b = aristas[i].puntos; if (a[a.length - 1][0] !== b[0][0] || a[a.length - 1][1] !== b[0][1]) return null; }
    return { aristas, longitud: acum, unidad: "plano", gps: false };
  }
  const aristaEn = (g, d) => { if (d <= 0) return g.aristas[0]; for (const a of g.aristas) if (a.longitud > 0 && d >= a.inicio && d <= a.inicio + a.longitud) return a; return g.aristas[0]; };   // el punto de salida (longitud 0) no se divide
  function posicion(g, d) {
    const dd = Math.max(0, Math.min(g.longitud, d)), a = aristaEn(g, dd); if (a.longitud === 0) return { arista: a.id, ref: a.ref, x: a.puntos[0][0], y: a.puntos[0][1], rumbo: 0 };
    const raw = largoPol(a.puntos), objetivo = (dd - a.inicio) / a.longitud * raw; let acc = 0;
    for (let i = 1; i < a.puntos.length; i++) { const l = segLen(a.puntos[i - 1], a.puntos[i]); if (acc + l >= objetivo || i === a.puntos.length - 1) { const t = l === 0 ? 0 : Math.min(1, Math.max(0, (objetivo - acc) / l)), p = a.puntos[i - 1], q = a.puntos[i];
      return { arista: a.id, ref: a.ref, x: Math.round((p[0] + (q[0] - p[0]) * t) * 100) / 100, y: Math.round((p[1] + (q[1] - p[1]) * t) * 100) / 100, rumbo: (Math.round(Math.atan2(q[0] - p[0], -(q[1] - p[1])) * 180 / Math.PI) + 360) % 360 }; } acc += l; }
    return { arista: a.id, ref: a.ref, x: a.puntos[0][0], y: a.puntos[0][1], rumbo: 0 };
  }
  const posiciones = e => (hay(e) ? pr(e).secciones.map(s => Object.assign({ id: s.id, tipo: s.tipo, cabeza: s.cabeza, cola: s.cabeza - s.largo }, posicion(pr(e).grafo, s.cabeza))) : []);

  // ---------- Reglas de separación (puras) ----------
  function revisar(secs, L, lim, estricto) {   // devuelve null o código
    for (const s of secs) if (s.cabeza < 0 || s.cabeza > L) return "fuera_de_ruta";
    for (let i = 0; i + 1 < secs.length; i++) { const a = secs[i], b = secs[i + 1], hueco = (a.cabeza - a.largo) - b.cabeza; if (b.cabeza >= a.cabeza) return "adelantamiento"; if (hueco < 0) return "solapamiento"; if (hueco < lim.separacionMin) return "separacion_minima"; if (estricto && lim.separacionMax !== null && hueco > lim.separacionMax) return "separacion_maxima"; }
    return null;
  }
  const limOk = l => esObj(l) && ENT(l.separacionMin) && l.separacionMin >= 0 && ENT(l.avanceMax) && l.avanceMax >= 1 && (l.separacionMax === null || (ENT(l.separacionMax) && l.separacionMax >= l.separacionMin));
  const secOk = (s, L) => esObj(s) && idOk(s.id) && TIPOS.includes(s.tipo) && ENT(s.largo) && s.largo >= 0 && s.largo <= 2000 && ENT(s.cabeza) && s.cabeza >= 0 && s.cabeza <= L;
  function sumarDias(f, n) { const d = new Date(f + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  const relojOk = r => esObj(r) && RE_FECHA.test(r.fecha || "") && ENT(r.minuto) && r.minuto >= 0 && r.minuto < 1440;

  const base = e => (!hay(e) ? no("procesion_no_iniciada") : TERMINALES.includes(pr(e).estado) ? no("procesion_terminal") : null);
  const TRANS = { "iniciar-marcha": [["listo"], "en-marcha"], pausar: [["en-marcha"], "pausa"], reanudar: [["pausa"], "en-marcha"], "entrar-maniobra": [["en-marcha"], "maniobra"], "salir-maniobra": [["maniobra"], "en-marcha"], "iniciar-retorno": [["en-marcha"], "retorno"], finalizar: [["retorno"], "finalizado"] };
  const COMANDOS = {
    "iniciar-procesion": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { if (hay(e)) return no("procesion_iniciada"); if (!esObj(c)) return no("carga_invalida"); const g = crearGrafo(c.recorrido); if (!g) return no("recorrido_invalido"); if (!limOk(c.limites)) return no("limites_invalidos");
        if (!RE_FECHA.test(c.jornada || "") || !esObj(c.inicio) || !relojOk(c.inicio) || (c.inicio.fecha !== c.jornada && c.inicio.fecha !== sumarDias(c.jornada, 1))) return no("jornada_invalida"); if (!Array.isArray(c.secciones) || !c.secciones.length || c.secciones.length > 40) return no("secciones_invalidas");
        const ids = new Set(); for (const s of c.secciones) { if (!secOk(s, g.longitud) || ids.has(s.id)) return no("secciones_invalidas"); ids.add(s.id); } const f = revisar(c.secciones, g.longitud, c.limites, false); return f ? no(f) : null; },
      calcular: (b, c) => { b.procesion = { v: 1, estado: "listo", jornada: c.jornada, inicio: copia(c.inicio), reloj: copia(c.inicio), grafo: crearGrafo(c.recorrido), limites: copia(c.limites), ordenVerificado: c.ordenVerificado === true, discrepancias: copia(DISCREPANCIAS),
        secciones: c.secciones.map(s => ({ id: s.id, tipo: s.tipo, largo: s.largo, cabeza: s.cabeza })), hitos: {}, meteo: { pronostico: null, decision: null, aplazamientos: 0 }, incidencias: [], incidenciaAbierta: null, chequeos: {}, pasos: {}, arco: { ocupadoPor: null }, presentacion: { movimientoReducido: false, cinematica: false, efectos: false }, balance: null, historial: [{ estado: "listo", minuto: c.inicio.minuto, fecha: c.inicio.fecha }] }; return { cambios: { procesion: b.procesion }, resultado: { longitud: pr(b).grafo.longitud } }; } },
    // Jueves Santo del año siguiente: misma ruta, cortejo y límites; solo cuando la jornada anterior tiene balance cerrado. La anterior se archiva (máx. 30).
    "renovar-procesion": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { if (!hay(e)) return no("procesion_no_iniciada"); const P = pr(e); if (!P.balance) return no("balance_no_disponible"); if (!esObj(c) || !RE_FECHA.test(c.jornada || "") || c.jornada <= P.jornada || c.jornada.slice(0, 4) === P.jornada.slice(0, 4) || !esObj(c.inicio) || !relojOk(c.inicio) || (c.inicio.fecha !== c.jornada && c.inicio.fecha !== sumarDias(c.jornada, 1))) return no("jornada_invalida");
        if (!Array.isArray(c.secciones) || !c.secciones.length || c.secciones.length > 40) return no("secciones_invalidas"); const ids = new Set(); for (const x of c.secciones) { if (!secOk(x, P.grafo.longitud) || ids.has(x.id)) return no("secciones_invalidas"); ids.add(x.id); } const f = revisar(c.secciones, P.grafo.longitud, P.limites, false); return f ? no(f) : null; },
      calcular: (b, c) => { const P = pr(b), ant = (P.anteriores || []).concat([{ jornada: P.jornada, estado: P.estado, decision: copia(P.meteo.decision), balance: copia(P.balance), aplazamientos: P.meteo.aplazamientos }]).slice(-30);
        b.procesion = { v: 1, estado: "listo", jornada: c.jornada, inicio: copia(c.inicio), reloj: copia(c.inicio), grafo: copia(P.grafo), limites: copia(P.limites), ordenVerificado: P.ordenVerificado, discrepancias: copia(P.discrepancias),
          secciones: c.secciones.map(x => ({ id: x.id, tipo: x.tipo, largo: x.largo, cabeza: x.cabeza })), hitos: {}, meteo: { pronostico: null, decision: null, aplazamientos: 0 }, incidencias: [], incidenciaAbierta: null, chequeos: {}, pasos: {}, arco: { ocupadoPor: null }, presentacion: copia(P.presentacion), balance: null, anteriores: ant, historial: [{ estado: "listo", minuto: c.inicio.minuto, fecha: c.inicio.fecha }] };
        return { cambios: { procesion: b.procesion }, resultado: { jornada: c.jornada, anteriores: ant.length } }; } },
    avanzar: { propietario: "procesional", escribe: ["procesion"],   // `todos` = misma distancia para todo el cortejo; `avances` = distancias por sección
      validar: (e, c) => { const r = base(e); if (r) return r; const P = pr(e); if (!["en-marcha", "retorno"].includes(P.estado)) return no("transicion_invalida", P.estado); if (P.incidenciaAbierta) return no("transicion_invalida", "incidencia"); if (!esObj(c) || ((c.todos === undefined) === (c.avances === undefined))) return no("avance_invalido");
        const mov = {}; if (c.todos !== undefined) { if (!ENT(c.todos) || c.todos < 1) return no("avance_invalido"); for (const s of P.secciones) mov[s.id] = c.todos; } else { if (!esObj(c.avances) || !Object.keys(c.avances).length) return no("avance_invalido"); for (const [k, v] of Object.entries(c.avances)) { if (!P.secciones.some(s => s.id === k)) return no("seccion_inexistente"); if (!ENT(v) || v < 0) return no("avance_invalido"); mov[k] = v; } }
        if (Object.values(mov).some(v => v > P.limites.avanceMax)) return no("avance_excesivo"); const nuevas = P.secciones.map(s => Object.assign({}, s, { cabeza: s.cabeza + (mov[s.id] || 0) })); const f = revisar(nuevas, P.grafo.longitud, P.limites, true); return f ? no(f) : null; },
      calcular: (b, c) => { const P = pr(b); for (const s of P.secciones) s.cabeza += c.todos !== undefined ? c.todos : (c.avances[s.id] || 0); return { cambios: { procesion: P }, resultado: { cabeza: P.secciones[0].cabeza } }; } },
    "avanzar-reloj": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { const r = base(e); if (r) return r; return esObj(c) && ENT(c.minutos) && c.minutos >= 1 && c.minutos <= 240 ? null : no("minutos_invalidos"); },
      calcular: (b, c) => { const R = pr(b).reloj, t = R.minuto + c.minutos; R.fecha = sumarDias(R.fecha, Math.floor(t / 1440)); R.minuto = t % 1440; return { cambios: { procesion: pr(b) }, resultado: { fecha: R.fecha, minuto: R.minuto, jornada: pr(b).jornada } }; } }
  };
  for (const [nombre, [desde, hacia]] of Object.entries(TRANS)) COMANDOS[nombre] = { propietario: "procesional", escribe: ["procesion"],
    validar: (e, c) => { const r = base(e); if (r) return r; const P = pr(e); if (!desde.includes(P.estado)) return no("transicion_invalida", P.estado + "→" + hacia); if (nombre === "iniciar-marcha" && P.meteo.pronostico !== null && !(P.meteo.decision && P.meteo.decision.opcion === "salir")) return no("decision_pendiente"); if (P.incidenciaAbierta) return no("transicion_invalida", "incidencia");
      if (nombre === "iniciar-retorno") { const ini = P.grafo.aristas.find(a => a.id === "puente-vuelta").inicio; if (P.secciones[0].cabeza < ini) return no("no_en_puerta"); } if (nombre === "finalizar" && P.secciones[0].cabeza < P.grafo.longitud) return no("no_en_capilla"); return null; },
    calcular: b => { const P = pr(b); P.estado = hacia; P.historial.push({ estado: hacia, minuto: P.reloj.minuto, fecha: P.reloj.fecha }); return { cambios: { procesion: P }, resultado: { estado: hacia } }; } };
  COMANDOS.suspender = { propietario: "procesional", escribe: ["procesion"], validar: e => base(e), calcular: b => { const P = pr(b); P.estado = "suspendido"; P.historial.push({ estado: "suspendido", minuto: P.reloj.minuto, fecha: P.reloj.fecha }); return { cambios: { procesion: P }, resultado: { estado: "suspendido", penalizacion: false } }; } };
  // Reabrir una procesión terminal no la reinicia: solo se ofrece el balance
  COMANDOS["reabrir-procesion"] = { propietario: "procesional", escribe: ["procesion"], validar: e => (!hay(e) ? no("procesion_no_iniciada") : no(TERMINALES.includes(pr(e).estado) ? "procesion_terminal" : "transicion_invalida")), calcular: b => ({ cambios: {}, resultado: {} }) };
  // ---------- B · Meteorología simulada, decisión e incidencias ----------
  // Umbrales de riesgo ORIGINALES pendientes: propuesta técnica no aprobada, sustituible por ctx.config.meteo
  const METEO_REFERENCIA = Object.freeze({ estado: "propuesta_no_aprobada", medio: 30, alto: 55, grave: 80 });
  const meteoCfg = ctx => Object.assign({}, METEO_REFERENCIA, (ctx && ctx.config && ctx.config.meteo) || {});
  const riesgoDe = (pct, k) => (pct >= k.grave ? "grave" : pct >= k.alto ? "alto" : pct >= k.medio ? "medio" : "bajo");
  const probIncidencia = prep => Math.max(0, 40 - Math.floor(prep * 40 / 100));   // propuesta: con preparación 100 no hay incidencia inevitable
  const incOpc = o => esObj(o) && idOk(o.id) && ENT(o.costeCents) && o.costeCents >= 0;
  const catalogoInc = ctx => (ctx && esObj(ctx.incidencias) && Array.isArray(ctx.incidencias.tipos) && ctx.incidencias.tipos.length && ctx.incidencias.tipos.every(t => esObj(t) && idOk(t.id) && Array.isArray(t.opciones) && t.opciones.length && t.opciones.every(incOpc)) ? ctx.incidencias.tipos : null);
  const incDe = (P, id) => P.incidencias.find(i => i.id === id) || null;
  Object.assign(COMANDOS, {
    "generar-pronostico": { propietario: "procesional", escribe: ["procesion"],
      validar: e => { const r = base(e); if (r) return r; const P = pr(e); if (P.estado !== "listo") return no("transicion_invalida", P.estado); return P.meteo.pronostico ? no("pronostico_existente") : null; },
      calcular: (b, c, api, ctx) => { const P = pr(b), k = meteoCfg(ctx), pct = Math.floor(api.rng() * 101), inc = 5 + Math.floor(api.rng() * 16), riesgo = riesgoDe(pct, k);
        P.meteo.pronostico = { simulado: true, fuente: "simulacion", probabilidadPct: pct, incertidumbrePct: inc, riesgo, costeOportunidad: { aplazar: "fecha_alternativa_sin_garantia", suspender: "sin_procesion_este_ejercicio", salir: "riesgo_" + riesgo } };
        return { cambios: { procesion: P }, resultado: copia(P.meteo.pronostico) }; } },
    decidir: { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { const r = base(e); if (r) return r; const P = pr(e); if (P.estado !== "listo") return no("transicion_invalida", P.estado); if (!P.meteo.pronostico) return no("sin_pronostico"); if (P.meteo.decision) return no("decision_tomada"); if (!esObj(c) || !["salir", "aplazar", "suspender"].includes(c.opcion)) return no("decision_invalida");
        if (c.opcion === "salir" && ["alto", "grave"].includes(P.meteo.pronostico.riesgo) && c.confirmarRiesgo !== true) return no("confirmacion_riesgo"); if (c.opcion === "aplazar" && !(RE_FECHA.test(c.nuevaJornada || "") && c.nuevaJornada > P.jornada)) return no("jornada_aplazada_invalida"); return null; },
      calcular: (b, c) => { const P = pr(b), pron = P.meteo.pronostico, riesgo = pron.riesgo, insegura = c.opcion === "salir" && ["alto", "grave"].includes(riesgo);
        if (c.opcion === "aplazar") { P.jornada = c.nuevaJornada; P.inicio.fecha = c.nuevaJornada; P.reloj = { fecha: c.nuevaJornada, minuto: P.inicio.minuto }; P.meteo.aplazamientos += 1; P.meteo.pronostico = null; P.meteo.decision = null; P.historial.push({ estado: "aplazada", minuto: P.reloj.minuto, fecha: P.reloj.fecha }); return { cambios: { procesion: P }, resultado: { opcion: "aplazar", jornada: c.nuevaJornada } }; }
        P.meteo.decision = { opcion: c.opcion, riesgo, premiable: !insegura, responsable: c.opcion === "suspender" && ["alto", "grave"].includes(riesgo) };
        if (c.opcion === "suspender") { P.estado = "suspendido"; P.historial.push({ estado: "suspendido", minuto: P.reloj.minuto, fecha: P.reloj.fecha }); }
        return { cambios: { procesion: P }, resultado: copia(P.meteo.decision) }; } },
    "comprobar-incidencia": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c, ctx) => { const r = base(e); if (r) return r; const P = pr(e); if (!["en-marcha", "retorno"].includes(P.estado) || P.incidenciaAbierta) return no("transicion_invalida", P.estado); if (!esObj(c) || !ORDEN_ARISTAS.includes(c.arista) || !ENT(c.preparacion) || c.preparacion < 0 || c.preparacion > 100) return no("carga_invalida"); if (P.chequeos[c.arista]) return no("tramo_ya_comprobado"); return catalogoInc(ctx) ? null : no("catalogo_incidencias_ausente"); },
      calcular: (b, c, api, ctx) => { const P = pr(b), cat = catalogoInc(ctx); P.chequeos[c.arista] = true; const hay = Math.floor(api.rng() * 100) < probIncidencia(c.preparacion);
        if (!hay) return { cambios: { procesion: P }, resultado: { incidencia: null } };
        const t = cat[Math.min(cat.length - 1, Math.floor(api.rng() * cat.length))], id = "inc-" + (P.incidencias.length + 1);
        P.incidencias.push({ id, arista: c.arista, tipo: t.id, estado: "abierta", opciones: copia(t.opciones), previo: P.estado, opcion: null, costeCents: 0 }); P.incidenciaAbierta = id; P.estado = "pausa"; P.historial.push({ estado: "incidencia", minuto: P.reloj.minuto, fecha: P.reloj.fecha });
        return { cambios: { procesion: P }, resultado: { incidencia: id, tipo: t.id } }; } },
    "reconocer-incidencia": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!esObj(c) || !idOk(c.id)) return no("carga_invalida"); const i = incDe(pr(e), c.id); return !i ? no("incidencia_inexistente") : i.estado !== "abierta" ? no("incidencia_estado") : null; },
      calcular: (b, c) => { incDe(pr(b), c.id).estado = "reconocida"; return { cambios: { procesion: pr(b) }, resultado: {} }; } },
    "resolver-incidencia": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!esObj(c) || !idOk(c.id) || !idOk(c.opcion)) return no("carga_invalida"); const i = incDe(pr(e), c.id); if (!i) return no("incidencia_inexistente"); if (i.estado !== "reconocida") return no("incidencia_estado"); const o = i.opciones.find(x => x.id === c.opcion); if (!o) return no("opcion_invalida"); return o.costeCents > 0 && E().resumen(e).libre < o.costeCents ? no("caja_libre_insuficiente") : null; },
      calcular: (b, c) => { const i = incDe(pr(b), c.id), o = i.opciones.find(x => x.id === c.opcion); i.estado = "resuelta"; i.opcion = o.id; i.costeCents = o.costeCents;
        const mov = o.costeCents > 0 ? [Object.assign({ fondo: E().fondoDe(c), importe: -o.costeCents }, E().meta({ ambito: "ordinario", categoria: "procesion-bandas", proyecto: "procesion:" + c.id, conceptoEs: "Resolución de incidencia en la procesión", conceptoGl: "Resolución de incidencia na procesión" }))] : [];
        return { cambios: { procesion: pr(b) }, movimientos: mov, resultado: { costeCents: o.costeCents } }; } },
    "volver-marcha": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!esObj(c) || !idOk(c.id)) return no("carga_invalida"); const i = incDe(pr(e), c.id); return !i ? no("incidencia_inexistente") : i.estado !== "resuelta" || pr(e).incidenciaAbierta !== i.id ? no("incidencia_estado") : null; },
      calcular: (b, c) => { const P = pr(b), i = incDe(P, c.id); P.incidenciaAbierta = null; P.estado = i.previo; P.historial.push({ estado: i.previo, minuto: P.reloj.minuto, fecha: P.reloj.fecha }); return { cambios: { procesion: P }, resultado: { estado: i.previo } }; } }
  });
  // ---------- C · Máquina de Carlos V (sin relevos de llevadores) ----------
  // Ecce-Homo: llegada segura → ruedas → columna bajada → cruce del arco → salida despejada → hombros. Clemencia: llegada → ruedas → cruce → salida despejada → hombros.
  const SUBFASES = Object.freeze({ "ecce-homo": Object.freeze(["llegada-segura", "ruedas", "columna-bajada", "cruce-arco", "salida-despejada", "hombros"]), clemencia: Object.freeze(["llegada-segura", "ruedas", "cruce-arco", "salida-despejada", "hombros"]) });
  const PASOS = Object.freeze(Object.keys(SUBFASES));
  const pasoEst = (P, t) => P.pasos[t] || { idx: -1, progreso: 0, completado: false };
  const pasoSec = (P, t) => P.secciones.findIndex(x => x.tipo === t);
  const enCurso = P => PASOS.some(t => P.pasos[t] && !P.pasos[t].completado);
  const salidaIdx = t => SUBFASES[t].indexOf("salida-despejada");
  const salirManiobra0 = COMANDOS["salir-maniobra"], retorno0 = COMANDOS["iniciar-retorno"];
  COMANDOS["salir-maniobra"] = Object.assign({}, salirManiobra0, { validar: (e, c) => salirManiobra0.validar(e, c) || (enCurso(pr(e)) ? no("maniobra_en_curso") : null) });
  COMANDOS["iniciar-retorno"] = Object.assign({}, retorno0, { validar: (e, c) => retorno0.validar(e, c) || (enCurso(pr(e)) ? no("pasos_pendientes") : null) });
  Object.assign(COMANDOS, {
    "avanzar-subfase": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { const r = base(e); if (r) return r; const P = pr(e); if (!esObj(c) || !PASOS.includes(c.paso) || pasoSec(P, c.paso) < 0) return no("paso_invalido"); if (P.estado !== "maniobra") return no("maniobra_requerida"); if (P.incidenciaAbierta) return no("transicion_invalida", "incidencia");
        const st = pasoEst(P, c.paso), lista = SUBFASES[c.paso]; if (st.completado) return no("paso_completado"); const sig = lista[st.idx + 1]; if (c.subfase !== undefined) { const j = lista.indexOf(c.subfase); if (j < 0) return no("carga_invalida"); if (j <= st.idx) return no("subfase_ya_completada"); if (j !== st.idx + 1) return no("subfase_fuera_de_orden"); }
        if (st.idx >= 0 && st.progreso < 100) return no("animacion_incompleta");
        if (sig === "llegada-segura") { const pu = P.grafo.aristas.find(a => a.id === "puerta"); if (P.secciones[pasoSec(P, c.paso)].cabeza < pu.inicio) return no("fuera_de_zona_carlos_v"); }
        if (sig === "cruce-arco") { if (P.arco.ocupadoPor !== null) return no("arco_ocupado"); for (let i = 0; i < pasoSec(P, c.paso); i++) { const t = P.secciones[i].tipo; if (PASOS.includes(t) && !(pasoEst(P, t).idx >= salidaIdx(t))) return no("orden_arco"); } } return null; },
      calcular: (b, c) => { const P = pr(b), st = Object.assign({ idx: -1, progreso: 0, completado: false }, P.pasos[c.paso]), sig = SUBFASES[c.paso][st.idx + 1]; st.idx += 1; st.progreso = 0; if (sig === "cruce-arco") P.arco.ocupadoPor = c.paso; if (sig === "salida-despejada") P.arco.ocupadoPor = null; P.pasos[c.paso] = st;
        return { cambios: { procesion: P }, resultado: { paso: c.paso, subfase: sig } }; } },
    "avanzar-animacion": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { const r = base(e); if (r) return r; const P = pr(e); if (!esObj(c) || !PASOS.includes(c.paso) || pasoSec(P, c.paso) < 0) return no("paso_invalido"); const st = pasoEst(P, c.paso); if (st.idx < 0) return no("subfase_fuera_de_orden"); if (st.completado) return no("paso_completado"); return ENT(c.progreso) && c.progreso > st.progreso && c.progreso <= 100 ? null : no("progreso_invalido"); },
      calcular: (b, c) => { const P = pr(b), st = P.pasos[c.paso]; st.progreso = c.progreso; if (c.progreso === 100 && st.idx === SUBFASES[c.paso].length - 1) { st.completado = true; if (P.arco.ocupadoPor === c.paso) P.arco.ocupadoPor = null; }
        return { cambios: { procesion: P }, resultado: { paso: c.paso, subfase: SUBFASES[c.paso][st.idx], progreso: st.progreso, completado: st.completado } }; } }
  });
  // ---------- D · Presentación, recursos, balance único y reanudación ----------
  // Preferencias de presentación: no tocan el estado lógico. Cinemática opcional y saltable; efectos básicos desactivados por defecto; no hay música.
  const PREF = ["movimientoReducido", "cinematica", "efectos"];
  Object.assign(COMANDOS, {
    "ajustar-presentacion": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { if (!hay(e)) return no("procesion_no_iniciada"); if (!esObj(c) || !Object.keys(c).length || !Object.keys(c).every(k => PREF.includes(k) && typeof c[k] === "boolean")) return no("carga_invalida"); return Object.keys(c).every(k => pr(e).presentacion[k] === c[k]) ? no("sin_cambio") : null; },
      calcular: (b, c) => { Object.assign(pr(b).presentacion, c); return { cambios: { procesion: pr(b) }, resultado: copia(pr(b).presentacion) }; } },
    // Balance final: UNA sola operación, solo con la procesión terminada; no recompensa velocidad ni riesgo y no mueve dinero (los gastos ya se registraron al resolver incidencias)
    "cerrar-balance": { propietario: "procesional", escribe: ["procesion"],
      validar: (e, c) => { if (!hay(e)) return no("procesion_no_iniciada"); const P = pr(e); if (P.balance) return no("balance_ya_registrado"); if (!TERMINALES.includes(P.estado)) return no("balance_no_disponible"); return esObj(c) && ((ENT(c.preparacion) && c.preparacion >= 0 && c.preparacion <= 100) || (c.preparacion === null && esObj(c.tareas))) ? null : no("carga_invalida"); },   // preparacion null = informe parcial (decisión V3): no se inventa una nota
      calcular: (b, c) => { const P = pr(b), inc = P.incidencias, ini = P.inicio, fin = P.reloj, dias = (Date.parse(fin.fecha + "T00:00:00Z") - Date.parse(ini.fecha + "T00:00:00Z")) / 86400000;
        P.balance = { estadoFinal: P.estado, preparacion: c.preparacion, parcial: c.preparacion === null, tareas: esObj(c.tareas) ? copia(c.tareas) : null, decision: P.meteo.decision ? copia(P.meteo.decision) : null, aplazamientos: P.meteo.aplazamientos, incidencias: { total: inc.length, resueltas: inc.filter(i => i.estado === "resuelta").length, costeCents: inc.reduce((a, i) => a + i.costeCents, 0) },
          carlosV: Object.fromEntries(PASOS.filter(t => pasoSec(P, t) >= 0).map(t => [t, pasoEst(P, t).completado ? "completado" : pasoEst(P, t).idx >= 0 ? "incompleto" : "no_realizado"])), duracionMinutos: dias * 1440 + fin.minuto - ini.minuto, jornada: P.jornada, recompensaPorVelocidad: 0, recompensaPorRiesgo: 0,
          premiable: P.estado === "finalizado" ? !P.meteo.decision || P.meteo.decision.premiable === true : false };
        return { cambios: { procesion: P }, resultado: copia(P.balance) }; } }
  });
  const T_TIPO = { es: { "cruz-guia": "la cruz guía", hachones: "los hachones", cofrades: "los cofrades", infantiles: "la sección infantil", "ecce-homo": "el Ecce-Homo", clemencia: "la Clemencia", banda: "la banda" }, gl: { "cruz-guia": "a cruz guía", hachones: "os hachóns", cofrades: "os confrades", infantiles: "a sección infantil", "ecce-homo": "o Ecce-Homo", clemencia: "a Clemencia", banda: "a banda" } };
  const T_EST = { es: { listo: "lista", "en-marcha": "en marcha", pausa: "en pausa", maniobra: "en maniobra", retorno: "de regreso", suspendido: "suspendida", finalizado: "finalizada" }, gl: { listo: "lista", "en-marcha": "en marcha", pausa: "en pausa", maniobra: "en manobra", retorno: "de regreso", suspendido: "suspendida", finalizado: "finalizada" } };
  // Mapa accesible: la misma información que el plano, como texto (lector de pantalla), sin depender del renderer ni del zoom
  function descripcionAccesible(e, idioma) { if (!hay(e)) return []; const l = idioma === "gl" ? "gl" : "es", P = pr(e), out = [(l === "gl" ? "Procesión " : "Procesión ") + T_EST[l][P.estado] + "."];
    for (const s of posiciones(e)) { const a = P.grafo.aristas.find(x => x.id === s.arista); out.push(T_TIPO[l][s.tipo].charAt(0).toUpperCase() + T_TIPO[l][s.tipo].slice(1) + (l === "gl" ? " está en " : " está en ") + a[l] + " (" + (l === "gl" ? "tramo " : "tramo ") + a.ref + "), " + s.cabeza + (l === "gl" ? " unidades da saída." : " unidades de la salida.")); }
    if (P.incidenciaAbierta) out.push(l === "gl" ? "Hai unha incidencia aberta que hai que recoñecer e resolver." : "Hay una incidencia abierta que hay que reconocer y resolver."); return out; }
  // Recursos: nada de miniaturas ni escudos sin autorización; alternativa neutral etiquetada; las fotos solo si la ubicación está verificada (aquí no lo está)
  function recursos(e) { if (!hay(e)) return null; const P = pr(e); return { iconos: TIPOS.map(t => ({ tipo: t, icono: "neutral-" + t, neutral: true, autorizado: false, ocultaPosicion: false })), miniaturas: { cristo: { estado: "pendiente_autorizacion", neutral: true }, virgen: { estado: "pendiente_autorizacion", neutral: true } }, escudosBandas: { estado: "pendiente_autorizacion", neutral: true },
    fotos: P.grafo.aristas.filter(a => a.foto).map(a => ({ arista: a.id, foto: a.foto, ubicacionVerificada: false, usable: false })), musica: false, efectos: P.presentacion.efectos, cinematica: { activa: P.presentacion.cinematica, saltable: true } }; }
  const capas = e => { if (!hay(e)) return null; const P = pr(e); return { publico: { acompana: P.estado === "retorno" && P.secciones[0].cabeza >= P.grafo.aristas.find(a => a.id === "puente-vuelta").inicio }, luces: { capa: true }, bloqueaControles: false }; };
  // Animación: con movimiento reducido son pasos estáticos con el MISMO estado lógico
  const animacion = (e, paso) => { if (!hay(e) || !SUBFASES[paso]) return null; const st = pasoEst(pr(e), paso); return { paso, subfase: st.idx >= 0 ? SUBFASES[paso][st.idx] : null, progreso: st.progreso, modo: pr(e).presentacion.movimientoReducido ? "estatica" : "animada" }; };
  const EXTENSION_CONTROL_DIRECTO = Object.freeze({ estado: "no_implementado", entrada: ["teclado", "raton", "tactil"], futuro: ["levantas con barra espaciadora", "movimiento", "giros", "roles"], nota: "Contrato de extensión: el control directo debe producir los mismos comandos validados por el motor; no hay modo 3D obligatorio." });
  // ---------- Lectura pura ----------
  const balance = e => (hay(e) && pr(e).balance ? copia(pr(e).balance) : null);
  function problemas(e) {
    if (!hay(e)) return []; const P = pr(e), err = []; if (!ESTADOS.includes(P.estado)) err.push("estado"); if (P.incidenciaAbierta !== null && !(incDe(P, P.incidenciaAbierta) && ["abierta", "reconocida", "resuelta"].includes(incDe(P, P.incidenciaAbierta).estado))) err.push("incidencia abierta"); if (P.incidencias.filter(i => i.estado !== "resuelta").length > 1) err.push("varias incidencias abiertas"); if (P.meteo.decision && !P.meteo.pronostico) err.push("decisión sin pronóstico");
    let ocupa = null; for (const [t, st] of Object.entries(P.pasos)) { const L = SUBFASES[t]; if (!L || !ENT(st.idx) || st.idx < -1 || st.idx >= L.length || !ENT(st.progreso) || st.progreso < 0 || st.progreso > 100 || (st.completado && !(st.idx === L.length - 1 && st.progreso === 100))) err.push("paso " + t); else if (L[st.idx] === "cruce-arco") { if (ocupa) err.push("arco con dos pasos"); ocupa = t; } } if ((P.arco.ocupadoPor || null) !== ocupa) err.push("arco inconsistente");
    const g = crearGrafo({ tramos: P.grafo && P.grafo.aristas ? P.grafo.aristas.map(a => ({ id: Object.keys(ARISTAS).find(k => ARISTAS[k].id === a.id), es: a.es, gl: a.gl, puntos: a.puntos, hito: a.hito, foto: a.foto })) : [] });
    if (!g || g.longitud !== P.grafo.longitud || g.aristas.some((a, i) => a.longitud !== P.grafo.aristas[i].longitud || a.inicio !== P.grafo.aristas[i].inicio)) return ["grafo"]; if (!limOk(P.limites)) err.push("límites"); if (!relojOk(P.reloj) || !relojOk(P.inicio) || P.reloj.fecha < P.inicio.fecha || (P.reloj.fecha === P.inicio.fecha && P.reloj.minuto < P.inicio.minuto)) err.push("reloj");
    const ids = new Set(); for (const s of P.secciones) { if (!secOk(s, g.longitud) || ids.has(s.id)) err.push("sección " + s.id); ids.add(s.id); } if (!err.length) { const f = revisar(P.secciones, g.longitud, P.limites, false); if (f) err.push("secciones: " + f); }
    if (!esObj(P.presentacion) || PREF.some(k => typeof P.presentacion[k] !== "boolean")) err.push("presentación"); if (P.balance && (P.balance.estadoFinal !== P.estado || P.balance.recompensaPorVelocidad !== 0 || P.balance.recompensaPorRiesgo !== 0)) err.push("balance");
    if (P.estado === "finalizado" && P.secciones[0].cabeza < g.longitud) err.push("finalizada sin llegar"); if (P.balance && !TERMINALES.includes(P.estado)) err.push("balance sin terminar"); return err; }
  const REGISTRO = Object.freeze(Object.assign({}, (global.ManagerReputacion || global.ManagerPlano || global.ManagerInstalaciones || {}).REGISTRO || {}, COMANDOS));
  global.ManagerProcesion = Object.freeze({ TIPOS, ESTADOS, TERMINALES, ORDEN_ARISTAS, DISCREPANCIAS, METEO_REFERENCIA, probIncidencia, SUBFASES, PASOS, EXTENSION_CONTROL_DIRECTO, MENSAJES, COMANDOS: Object.freeze(COMANDOS), REGISTRO, crearGrafo, posicion, posiciones, revisar, balance, descripcionAccesible, recursos, capas, animacion, problemas });
})(typeof window !== "undefined" ? window : globalThis);
