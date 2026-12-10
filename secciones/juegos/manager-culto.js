/* Cofradía Manager V3 · dimensión religiosa, social y procesional (CMV3-culto). Sin DOM, sin red, sin dependencias.
 * Global: ManagerCulto.
 *
 * Contiene: cultos y actos religiosos (ordinarios, extraordinarios, besapiés/besamanos, misa réquiem, Tres Gracias),
 * calendario litúrgico y mantos por momento, relaciones con otras hermandades, procesiones ordinarias y extraordinarias.
 *
 * Reglas de honestidad:
 *  - Toda fecha, horario o recorrido oficial NO documentado queda como `pendiente_fuente`; nunca se inventa.
 *  - Todo acontecimiento que genera el juego lleva `simulado: true`. Las hermandades vecinas son ficticias («simulada»).
 *  - Los actos con `fuente: "pendiente"` (réquiem, Tres Gracias, cultos) solo pueden programarse como simulados.
 *
 * Reglas de economía: el dinero es un entero en euros que sale SOLO por `caja`; cada operación valida antes de cambiar
 * el estado, devuelve un estado nuevo (inmutable) y nunca deja caja, acciones ni prestigio fuera de rango.
 * Sin recompensas aleatorias ni atajos: el azar, si lo hay, es un hash determinista de la semilla y el año.
 */
(function (global) {
  "use strict";
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

  const MENSAJES = Object.freeze({
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." },
    acto_desconocido: { es: "Ese acto no existe en el catálogo.", gl: "Ese acto non existe no catálogo." },
    fecha_invalida: { es: "La fecha no es válida para esta temporada.", gl: "A data non é válida para esta tempada." },
    fuente_pendiente: { es: "Esta fecha no está documentada: solo puede programarse como acto simulado.", gl: "Esta data non está documentada: só pode programarse como acto simulado." },
    acto_repetido: { es: "Ese acto ya está programado en esa fecha.", gl: "Ese acto xa está programado nesa data." },
    limite_anual: { es: "Se alcanzó el máximo anual de este acto.", gl: "Alcanzouse o máximo anual deste acto." },
    sin_caja: { es: "No hay fondos suficientes.", gl: "Non hai fondos suficientes." },
    sin_acciones: { es: "No hay acciones suficientes este mes.", gl: "Non hai accións suficientes este mes." },
    hermandad_desconocida: { es: "Esa hermandad no existe en la partida.", gl: "Esa irmandade non existe na partida." },
    confianza_insuficiente: { es: "La relación aún no es lo bastante sólida para esta petición.", gl: "A relación aínda non é o bastante sólida para esta petición." },
    decision_invalida: { es: "Esa decisión no está disponible.", gl: "Esa decisión non está dispoñible." },
    extra_no_disponible: { es: "No hay un acontecimiento que justifique una procesión extraordinaria.", gl: "Non hai un acontecemento que xustifique unha procesión extraordinaria." },
    extra_cooldown: { es: "Todavía no ha pasado el intervalo mínimo desde la última procesión extraordinaria.", gl: "Aínda non pasou o intervalo mínimo desde a última procesión extraordinaria." },
    extra_prestigio: { es: "El prestigio no alcanza el mínimo exigido.", gl: "O prestixio non alcanza o mínimo esixido." },
    extra_denegada: { es: "La autorización simulada ha sido denegada.", gl: "A autorización simulada foi denegada." },
    procesion_ya_hay: { es: "Ya hay una procesión preparada este año.", gl: "Xa hai unha procesión preparada este ano." },
    procesion_no_hay: { es: "No hay una procesión preparada que ejecutar.", gl: "Non hai unha procesión preparada que executar." },
    participantes_fuera: { es: "El número de participantes no es válido.", gl: "O número de participantes non é válido." },
    enseres_invalidos: { es: "Los enseres seleccionados no son válidos.", gl: "Os enseres seleccionados non son válidos." }
  });
  const no = (codigo, extra) => ({ ok: false, codigo, mensaje: MENSAJES[codigo] ? MENSAJES[codigo].es + (extra ? " " + extra : "") : MENSAJES.carga_invalida.es });

  // Momentos litúrgicos y mantos. El manto de cada momento es una elección de cuidado (ids del catálogo de patrimonio).
  const MOMENTOS = Object.freeze({
    ordinario: { manto: "manto-clemencia-invierno", nombre: { es: "Tiempo ordinario", gl: "Tempo ordinario" } },
    adviento: { manto: "manto-clemencia-invierno", nombre: { es: "Adviento", gl: "Advento" } },
    cuaresma: { manto: "manto-clemencia-invierno", nombre: { es: "Cuaresma", gl: "Coresma" } },
    "semana-santa": { manto: "manto-clemencia-invierno", nombre: { es: "Semana Santa", gl: "Semana Santa" } },
    pascua: { manto: "manto-clemencia-verano", nombre: { es: "Tiempo pascual", gl: "Tempo pascual" } }
  });

  // Catálogo de actos. `fuente: "documentada"` solo para lo que el repo ya fija; el resto va como pendiente.
  // Costes y asistencias son parámetros de juego (simulados), no datos históricos.
  const ACTOS = Object.freeze({
    misa: { id: "misa", tipo: "culto", nombre: { es: "Eucaristía ordinaria", gl: "Eucaristía ordinaria" }, fuente: "documentada", costeEur: 0, acciones: 0, maxAnio: 52, asistenciaBase: 20, prestigio: 0 },
    besapies: { id: "besapies", tipo: "besapies", nombre: { es: "Besapiés", gl: "Bicapés" }, fuente: "pendiente", costeEur: 150, acciones: 1, maxAnio: 1, asistenciaBase: 35, prestigio: 2, momentos: ["cuaresma", "semana-santa"] },
    besamanos: { id: "besamanos", tipo: "besamanos", nombre: { es: "Besamanos", gl: "Bicamáns" }, fuente: "pendiente", costeEur: 120, acciones: 1, maxAnio: 1, asistenciaBase: 30, prestigio: 2, momentos: ["semana-santa"] },
    requiem: { id: "requiem", tipo: "requiem", nombre: { es: "Misa réquiem", gl: "Misa de réquiem" }, fuente: "pendiente", costeEur: 200, acciones: 1, maxAnio: 2, asistenciaBase: 25, prestigio: 3, momentos: ["ordinario", "adviento", "cuaresma"] },
    tresGracias: { id: "tresGracias", tipo: "tres-gracias", nombre: { es: "Tres Gracias", gl: "Tres Grazas" }, fuente: "pendiente", costeEur: 180, acciones: 1, maxAnio: 1, asistenciaBase: 40, prestigio: 3, momentos: ["cuaresma", "semana-santa"] }
  });

  // Procesiones extraordinarias: solo con un acontecimiento verdaderamente importante, por intervalo largo.
  const EXTRAORDINARIAS = Object.freeze({
    "ano-santo": { id: "ano-santo", motivo: { es: "Año santo", gl: "Ano santo" }, prestigioMin: 60, costeEur: 1200, cooldownAnios: 8 },
    aniversario: { id: "aniversario", motivo: { es: "Aniversario relevante", gl: "Aniversario relevante" }, prestigioMin: 50, costeEur: 800, cooldownAnios: 6 },
    coronacion: { id: "coronacion", motivo: { es: "Coronación", gl: "Coroación" }, prestigioMin: 65, costeEur: 1000, cooldownAnios: 10 },
    condecoracion: { id: "condecoracion", motivo: { es: "Condecoración", gl: "Condecoración" }, prestigioMin: 55, costeEur: 600, cooldownAnios: 6 },
    "invitacion-magna": { id: "invitacion-magna", motivo: { es: "Invitación a procesión magna", gl: "Invitación a procesión magna" }, prestigioMin: 70, costeEur: 900, cooldownAnios: 8 }
  });
  const MARGEN_AUTORIZACION = 10;       // prestigio extra necesario para que la autorización simulada se conceda
  const MIN_PARTICIPANTES = 20;
  const ENSERES = Object.freeze(["cruz-guia", "hachones", "ecce-homo", "clemencia", "estandarte", "cirios", "trono"]);

  // Relaciones con cofradías reales de Viveiro (denominaciones verificadas: docs/cofradia-manager/relaciones-fuentes.md).
  // Los identificadores se conservan para que las partidas guardadas sigan vinculadas. La confianza y las invitaciones son SIMULACIÓN.
  const RELACIONES_BASE = Object.freeze([
    { id: "hv-a", nombre: "Cofradía del Santísimo Cristo de la Piedad", confianza: 30 },
    { id: "hv-b", nombre: "Hermandad del Prendimiento", confianza: 45 },
    { id: "hv-c", nombre: "Hermandad de las Siete Palabras", confianza: 20 }
  ]);
  const ESTADO_RELACION = c => (c >= 75 ? "vinculada" : c >= 55 ? "colaboradora" : c >= 30 ? "cordial" : "distante");
  const DECISIONES = Object.freeze({
    "ofrecer-ayuda": { coste: 100, confianza: 10, prestigio: 0 },
    ignorar: { coste: 0, confianza: -6, prestigio: 0 },
    "rivalidad-ruta": { coste: 0, confianza: -15, prestigio: 1 }
  });

  // Hash determinista (sin RNG de estado): 0..99 a partir de cadenas.
  function azarDet(texto) { let h = 2166136261; for (const ch of String(texto)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h % 100; }

  function crearEstado({ anio, caja = 1000, acciones = 2, hermanos = 100, prestigio = 40, semilla = 1 } = {}) {
    if (!ENT(anio) || !ENT(caja) || caja < 0 || !ENT(acciones) || acciones < 0 || !ENT(hermanos) || hermanos < 0 || !ENT(prestigio) || prestigio < 0 || prestigio > 100)
      return no("carga_invalida");
    return {
      revision: 0, semilla, anio, caja, acciones, hermanos, prestigio,
      actos: [], procesiones: [], extraordinarias: [], eventosImportantes: [],
      relaciones: RELACIONES_BASE.map(r => ({ id: r.id, nombre: r.nombre, confianza: r.confianza, estado: ESTADO_RELACION(r.confianza), simulada: true })),
      historial: []
    };
  }

  const aplicar = (e, cambios, nota) => {
    const n = copia(e);
    Object.assign(n, cambios);
    n.revision = e.revision + 1;
    if (nota) n.historial.push({ revision: n.revision, ...nota });
    return { ok: true, estado: n };
  };
  const gastar = (e, eur, acc) => {
    if (e.caja < eur) return no("sin_caja");
    if (e.acciones < acc) return no("sin_acciones");
    return null;
  };

  // Calendario: fecha del acto. Solo se aceptan fechas del año de la partida y válidas.
  function fechaValida(e, fecha) {
    if (typeof fecha !== "string" || !RE_FECHA.test(fecha)) return false;
    const d = new Date(fecha + "T00:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === fecha && Number(fecha.slice(0, 4)) === e.anio;
  }

  // Mantos: el manto del momento litúrgico (sin coste extra; cambiar de manto cuesta una acción).
  function mantoPara(momento) { const m = MOMENTOS[momento]; return m ? { momento, manto: m.manto, nombre: m.nombre } : null; }

  // Actos: lista con razón de bloqueo para cada uno.
  function actosPosibles(e, momento = "ordinario") {
    return Object.values(ACTOS).map(a => {
      const bloqueos = [];
      if (a.momentos && !a.momentos.includes(momento)) bloqueos.push("momento");
      const veces = e.actos.filter(x => x.actoId === a.id).length;
      if (veces >= a.maxAnio) bloqueos.push("limite_anual");
      if (e.caja < a.costeEur) bloqueos.push("sin_caja");
      if (e.acciones < a.acciones) bloqueos.push("sin_acciones");
      return { id: a.id, tipo: a.tipo, fuente: a.fuente, simulado: a.fuente !== "documentada", costeEur: a.costeEur, acciones: a.acciones, bloqueos };
    });
  }

  // Programar un acto. Los actos sin fuente documentada se programan SIEMPRE como simulados.
  function programarActo(e, { actoId, fecha, simulado = false } = {}) {
    const a = ACTOS[actoId];
    if (!a) return no("acto_desconocido");
    if (!fechaValida(e, fecha)) return no("fecha_invalida");
    if (a.fuente !== "documentada" && !simulado) return no("fuente_pendiente");
    if (e.actos.some(x => x.actoId === actoId && x.fecha === fecha)) return no("acto_repetido");
    if (e.actos.filter(x => x.actoId === actoId).length >= a.maxAnio) return no("limite_anual");
    const falta = gastar(e, a.costeEur, a.acciones);
    if (falta) return falta;
    const acto = { actoId, fecha, coste: a.costeEur, simulado: a.fuente !== "documentada", ejecutado: false };
    return aplicar(e, { caja: e.caja - a.costeEur, acciones: e.acciones - a.acciones, actos: [...e.actos, acto] },
      { tipo: "acto-programado", actoId, fecha });
  }

  // Ejecutar un acto: asistencia y participación según hermanos, prestigio y la semilla (determinista).
  function ejecutarActo(e, { actoId, fecha } = {}) {
    const idx = e.actos.findIndex(x => x.actoId === actoId && x.fecha === fecha && !x.ejecutado);
    if (idx < 0) return no("acto_desconocido");
    const a = ACTOS[actoId];
    const asistencia = Math.round(a.asistenciaBase * (0.6 + e.prestigio / 250) * (1 + azarDet(actoId + fecha) / 400));
    const participacion = clamp(Math.round(asistencia / Math.max(1, a.asistenciaBase) * 60), 0, 100);
    const actos = copia(e.actos); actos[idx] = { ...actos[idx], ejecutado: true, asistencia, participacion };
    const prestigio = clamp(e.prestigio + a.prestigio, 0, 100);
    return aplicar({ ...e, actos }, { prestigio }, { tipo: "acto-ejecutado", actoId, fecha, asistencia });
  }

  // Relaciones institucionales.
  const relacion = (e, id) => e.relaciones.find(r => r.id === id) || null;
  const conRelacion = (e, id, fn) => {
    const r = relacion(e, id);
    if (!r) return no("hermandad_desconocida");
    const rel = copia(e.relaciones);
    const nuevo = fn(r);
    rel[rel.indexOf(rel.find(x => x.id === id))] = { ...nuevo, estado: ESTADO_RELACION(nuevo.confianza) };
    return rel;
  };
  function invitar(e, id) {
    const r = relacion(e, id);
    if (!r) return no("hermandad_desconocida");
    if (e.acciones < 1) return no("sin_acciones");
    const acepta = r.confianza >= 30 || azarDet(id + e.anio) < 30;
    const rel = conRelacion(e, id, x => ({ ...x, confianza: clamp(x.confianza + (acepta ? 4 : -2), 0, 100) }));
    return aplicar({ ...e, relaciones: rel, acciones: e.acciones - 1 }, {}, { tipo: "invitacion", id, aceptada: acepta });
  }
  function colaborar(e, id, actoId) {
    const r = relacion(e, id);
    if (!r) return no("hermandad_desconocida");
    if (!ACTOS[actoId]) return no("acto_desconocido");
    if (r.confianza < 50) return no("confianza_insuficiente");
    const coste = Math.ceil(ACTOS[actoId].costeEur / 2);
    const falta = gastar(e, coste, 1);
    if (falta) return falta;
    const rel = conRelacion(e, id, x => ({ ...x, confianza: clamp(x.confianza + 5, 0, 100) }));
    return aplicar({ ...e, relaciones: rel, caja: e.caja - coste, acciones: e.acciones - 1, prestigio: clamp(e.prestigio + 2, 0, 100) },
      {}, { tipo: "colaboracion", id, actoId });
  }
  function representar(e, id) {
    const r = relacion(e, id);
    if (!r) return no("hermandad_desconocida");
    const falta = gastar(e, 0, 1);
    if (falta) return falta;
    const rel = conRelacion(e, id, x => ({ ...x, confianza: clamp(x.confianza + 3, 0, 100) }));
    return aplicar({ ...e, relaciones: rel, acciones: e.acciones - 1, prestigio: clamp(e.prestigio + 1, 0, 100) }, {}, { tipo: "representacion", id });
  }
  function decidir(e, id, decision) {
    const r = relacion(e, id);
    if (!r) return no("hermandad_desconocida");
    const d = DECISIONES[decision];
    if (!d) return no("decision_invalida");
    const falta = gastar(e, d.coste, 0);
    if (falta) return falta;
    const rel = conRelacion(e, id, x => ({ ...x, confianza: clamp(x.confianza + d.confianza, 0, 100) }));
    return aplicar({ ...e, relaciones: rel, caja: e.caja - d.coste, prestigio: clamp(e.prestigio + d.prestigio, 0, 100) }, {}, { tipo: "decision", id, decision });
  }

  // Acontecimientos importantes: los marca el juego (p. ej. año santo simulado). Nunca se inventan fechas reales.
  function registrarAcontecimiento(e, tipo) {
    if (!EXTRAORDINARIAS[tipo]) return no("extra_no_disponible");
    if (e.eventosImportantes.includes(tipo)) return no("acto_repetido");
    return aplicar({ ...e, eventosImportantes: [...e.eventosImportantes, tipo] }, {}, { tipo: "acontecimiento", evento: tipo, simulado: true });
  }

  // Procesión extraordinaria: solo con acontecimiento, prestigio, intervalo y autorización simulada.
  function solicitarExtraordinaria(e, tipo) {
    const x = EXTRAORDINARIAS[tipo];
    if (!x) return no("extra_no_disponible");
    if (!e.eventosImportantes.includes(tipo)) return no("extra_no_disponible");
    const ultima = e.extraordinarias.length ? Math.max(...e.extraordinarias.map(q => q.anio)) : null;
    if (ultima !== null && e.anio - ultima < x.cooldownAnios) return no("extra_cooldown");
    if (e.prestigio < x.prestigioMin) return no("extra_prestigio");
    const falta = gastar(e, x.costeEur, 1);
    if (falta) return falta;
    if (e.prestigio < x.prestigioMin + MARGEN_AUTORIZACION) {
      // La denegación consume la acción pero no el coste.
      return aplicar({ ...e, acciones: e.acciones - 1 }, {}, { tipo: "extra-denegada", evento: tipo });
    }
    const extra = { tipo, anio: e.anio, coste: x.costeEur, ejecutada: false, simulada: true };
    return aplicar({ ...e, caja: e.caja - x.costeEur, acciones: e.acciones - 1, extraordinarias: [...e.extraordinarias, extra], prestigio: clamp(e.prestigio + 5, 0, 100) },
      {}, { tipo: "extra-concedida", evento: tipo });
  }

  // Procesión (ordinaria o extraordinaria ya concedida): preparar, ejecutar, evaluar.
  function prepararProcesion(e, { tipo = "ordinaria", enseres = [], participantes = 0, presupuestoEur = 0 } = {}) {
    if (e.procesiones.some(p => p.anio === e.anio && p.estado !== "evaluada")) return no("procesion_ya_hay");
    if (tipo !== "ordinaria" && !e.extraordinarias.some(x => x.tipo === tipo && x.anio === e.anio && !x.ejecutada)) return no("extra_no_disponible");
    if (!ENT(participantes) || participantes < MIN_PARTICIPANTES || participantes > e.hermanos) return no("participantes_fuera");
    if (!Array.isArray(enseres) || new Set(enseres).size !== enseres.length || enseres.some(s => !ENSERES.includes(s))) return no("enseres_invalidos");
    if (!ENT(presupuestoEur) || presupuestoEur < 0) return no("carga_invalida");
    const falta = gastar(e, presupuestoEur, 0);
    if (falta) return falta;
    const p = { anio: e.anio, tipo, enseres: [...enseres], participantes, presupuestoEur, estado: "preparada", incidencia: null };
    return aplicar({ ...e, caja: e.caja - presupuestoEur, procesiones: [...e.procesiones, p] }, {}, { tipo: "procesion-preparada", clase: tipo });
  }
  function ejecutarProcesion(e) {
    const idx = e.procesiones.findIndex(p => p.anio === e.anio && p.estado === "preparada");
    if (idx < 0) return no("procesion_no_hay");
    const p = e.procesiones[idx];
    const ideal = Math.max(1, Math.min(e.hermanos, 60));
    const cobertura = clamp(Math.round(p.participantes / ideal * 100), 0, 100);
    const incidencia = azarDet("proc" + e.anio + e.semilla) < 25 ? "retraso-tramo" : null;
    const calidad = clamp(Math.round(cobertura * 0.6 + p.enseres.length * 5 - (incidencia ? 10 : 0)), 0, 100);
    const procesiones = copia(e.procesiones); procesiones[idx] = { ...p, estado: "ejecutada", calidad, incidencia };
    const extras = copia(e.extraordinarias).map(x => (x.anio === e.anio && x.tipo === p.tipo ? { ...x, ejecutada: true } : x));
    return aplicar({ ...e, procesiones, extraordinarias: extras }, {}, { tipo: "procesion-ejecutada", calidad, incidencia });
  }
  function evaluarProcesion(e) {
    const idx = e.procesiones.findIndex(p => p.anio === e.anio && p.estado === "ejecutada");
    if (idx < 0) return no("procesion_no_hay");
    const p = e.procesiones[idx];
    const dPrestigio = p.calidad >= 70 ? 4 : p.calidad >= 45 ? 2 : p.calidad >= 25 ? 0 : -3;
    const procesiones = copia(e.procesiones); procesiones[idx] = { ...p, estado: "evaluada" };
    return aplicar({ ...e, procesiones, prestigio: clamp(e.prestigio + dPrestigio, 0, 100) }, {}, { tipo: "procesion-evaluada", dPrestigio });
  }

  global.ManagerCulto = Object.freeze({
    MENSAJES, MOMENTOS, ACTOS, EXTRAORDINARIAS, ENSERES, DECISIONES, RELACIONES_BASE, MIN_PARTICIPANTES,
    crearEstado, mantoPara, actosPosibles, programarActo, ejecutarActo,
    invitar, colaborar, representar, decidir,
    registrarAcontecimiento, solicitarExtraordinaria,
    prepararProcesion, ejecutarProcesion, evaluarProcesion
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
