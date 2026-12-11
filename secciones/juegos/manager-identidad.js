/* Cofradía Manager V3 · identidad de Viveiro (CMV3-14). Módulo de LECTURA/diagnóstico sin DOM: no escribe en el estado de juego, no mueve dinero, acciones, XP ni RNG.
 * Reglas: crédito/autor NO es permiso; foto del museo NO prueba reutilización; sin imagen autorizada → representación neutral rotulada (nunca una falsa fotografía);
 * solo la Misericordia es jugable (otras entidades: contexto, sin cuentas/cofrades/presupuesto/conflictos inventados); un horario histórico no se traslada a otro año;
 * programa «completo» solo si los diez días tienen acto con hora y confirmación (null permanece null); enciclopedia: material previo ≠ fichas verificadas. */
(function (global) {
  "use strict";
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const txt = x => typeof x === "string" && x.trim().length > 0;
  const AGENDA = () => global.ManagerAgenda;
  const JORNADAS = Object.freeze(["viernes-dolores", "sabado-pasion", "domingo-ramos", "lunes-santo", "martes-santo", "miercoles-santo", "jueves-santo", "viernes-santo", "sabado-santo", "domingo-resurreccion"]);
  const DELTA_PASCUA = Object.freeze({ "viernes-dolores": -9, "sabado-pasion": -8, "domingo-ramos": -7, "lunes-santo": -6, "martes-santo": -5, "miercoles-santo": -4, "jueves-santo": -3, "viernes-santo": -2, "sabado-santo": -1, "domingo-resurreccion": 0 });
  // Estados de derechos de datos/derechos.json que SÍ permiten reutilizar; «comunicada» está pendiente de documentar; «desconocidos»/«no_verificados» no.
  const DERECHOS_VALIDOS = Object.freeze(["documentada", "dominio-publico", "licencia", "propia"]);
  const CAMPOS_RECURSO = Object.freeze(["id", "name", "description", "represented", "source", "date", "author", "rights", "authorization", "planned_path", "format", "resolution", "usage", "alt_es", "alt_gl", "status", "fallback"]);
  const LUGARES = Object.freeze(["capilla-misericordia", "casa-hermandad", "almacen", "carpa-procesional", "iglesias", "concello", "xunta-cofradias", "puerta-carlos-v", "puente", "plaza-mayor", "teatro-pastor-diaz"]);
  const OBJETIVO_FICHAS = 100, FICHAS_MUSEO = 52, HITOS_MUSEO = 35;
  const MENSAJES = Object.freeze({
    neutral: { es: "Imagen no disponible: representación neutral (no es una fotografía).", gl: "Imaxe non dispoñible: representación neutral (non é unha fotografía)." },
    temporada: { es: "Una fotografía histórica no ilustra una temporada ficticia.", gl: "Unha fotografía histórica non ilustra unha tempada ficticia." },
    entidad: { es: "Ficha informativa: sin cuentas, cofrades ni funciones jugables.", gl: "Ficha informativa: sen contas, cofrades nin funcións xogables." },
    simulado: { es: "Fecha simulada derivada del calendario; no es un anuncio oficial.", gl: "Data simulada derivada do calendario; non é un anuncio oficial." }
  });
  const msg = (k, i) => MENSAJES[k][i === "gl" ? "gl" : "es"];
  const erroneo = (codigo, mensaje) => ({ ok: false, codigo, mensaje });

  // Selección de recurso: jamás marca «autorizada» sin base de derechos verificable; no muta la entrada.
  function seleccionarRecurso(r, o) {
    const idioma = o && o.idioma === "gl" ? "gl" : "es";
    if (!esObj(r) || !txt(r.id)) return erroneo("recurso_invalido", "recurso sin identificador");
    if (o && o.temporadaFicticia === true && r.historico === true) return Object.assign(erroneo("foto_historica_en_temporada_ficticia", msg("temporada", idioma)), { autorizado: false, uso: "neutral", alternativa: neutral(r, idioma) });
    const motivos = [];
    if (!DERECHOS_VALIDOS.includes(r.rights)) motivos.push("derechos_no_verificados");
    if (r.authorization !== "autorizada") motivos.push("sin_autorizacion_registrada");
    if (!txt(r.source)) motivos.push("sin_fuente");
    if (!txt(r.planned_path)) motivos.push("sin_ruta");
    const autorizado = motivos.length === 0;
    return { ok: true, id: r.id, autorizado, motivos, uso: autorizado ? "original" : "neutral", alternativa: autorizado ? null : neutral(r, idioma), bloqueaMotor: false };
  }
  const neutral = (r, idioma) => ({ tipo: "neutral_rotulado", esFotografia: false, generadaComoFoto: false, rotulo: msg("neutral", idioma), alt: idioma === "gl" ? (r.alt_gl || null) : (r.alt_es || null), altPendiente: !(idioma === "gl" ? r.alt_gl : r.alt_es) });

  function validarInventario(lista) {
    const problemas = [], ids = new Set();
    if (!Array.isArray(lista) || !lista.length) return { ok: false, problemas: ["inventario_vacio"], autorizados: 0, pendientes: 0 };
    let aut = 0;
    lista.forEach((r, i) => {
      if (!esObj(r)) return problemas.push(i + ":no_objeto");
      for (const c of CAMPOS_RECURSO) if (!(c in r)) problemas.push((r.id || i) + ":falta_" + c);
      if (ids.has(r.id)) problemas.push(r.id + ":duplicado"); ids.add(r.id);
      if (r.authorization === "autorizada" && !DERECHOS_VALIDOS.includes(r.rights)) problemas.push(r.id + ":autorizada_sin_derechos");
      if (seleccionarRecurso(r).autorizado) aut++;
    });
    return { ok: problemas.length === 0, problemas, autorizados: aut, pendientes: lista.length - aut, sinAltGl: lista.filter(r => !txt(r.alt_gl)).length };
  }

  // Entidades: solo la Misericordia es jugable; null permanece null (desconocido ≠ 0).
  function validarEntidades(lista) {
    const problemas = [];
    if (!Array.isArray(lista) || lista.length !== 8) problemas.push("se_esperan_8_entidades");
    const jugables = (lista || []).filter(x => x && x.playable === true);
    if (jugables.length !== 1 || jugables[0].name_usage !== "Cofradía de la Misericordia") problemas.push("solo_la_misericordia_jugable");
    (lista || []).forEach(x => { if (x.playable !== true && (x.members !== null || x.budget_cents !== null)) problemas.push(x.id + ":datos_inventados"); if (x.name_legal_complete !== null && !txt(x.name_legal_complete)) problemas.push(x.id + ":denominacion_invalida"); });
    return { ok: problemas.length === 0, problemas };
  }
  function fichaEntidad(lista, id, idioma) {
    const x = Array.isArray(lista) ? lista.find(e => e && e.id === id) : null;
    if (!x) return erroneo("entidad_desconocida", "entidad no registrada");
    return { ok: true, id: x.id, nombreUso: x.name_usage, nombreJuridico: x.name_legal_complete, nombreJuridicoPendiente: x.name_legal_complete === null, jugable: x.playable === true,
      cuentas: x.playable === true ? "las_del_juego" : null, hermanos: x.members, presupuestoCents: x.budget_cents, conflictos: [], escudo: x.coat_asset, fuente: x.source, aviso: x.playable === true ? null : msg("entidad", idioma) };
  }

  // Fecha civil de un acto: la hora ≥ 24:00 (tras medianoche) pasa al día civil siguiente; se conserva la jornada litúrgica.
  function sumarDia(f, n) { const d = new Date(f + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function fechaCivil(jornadaFecha, hora) {
    if (typeof jornadaFecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(jornadaFecha) || (hora !== null && !/^\d{1,2}:\d{2}$/.test(String(hora)))) return null;
    if (hora === null) return { jornada: jornadaFecha, civil: null, hora: null };
    const [h, m] = hora.split(":").map(Number); if (m > 59 || h > 47) return null;
    return { jornada: jornadaFecha, civil: h >= 24 ? sumarDia(jornadaFecha, 1) : jornadaFecha, hora: String(h % 24).padStart(2, "0") + ":" + String(m).padStart(2, "0"), tras_medianoche: h >= 24 };
  }

  // Programa del año: fechas calculadas por la agenda; actos documentados solo de ese año; todo lo demás null/pendiente. No traslada 2026 → 2027.
  function programa(anio, datos, idioma) {
    if (!AGENDA() || !Number.isSafeInteger(anio)) return erroneo("programa_no_disponible", "agenda o año no válidos");
    const ag = AGENDA().agendaAnio(anio, datos), pascua = AGENDA().movibles(anio).find(x => x.id === "pascua").fecha;
    const actos = JORNADAS.map(j => {
      const fechaJ = sumarDia(pascua, DELTA_PASCUA[j]);
      const doc = ag.entradas.filter(e => e.tipo === "historico" && e.fecha === fechaJ);
      return { jornada: j, fecha: fechaJ, actos: doc.map(e => Object.assign({ id: e.id, lugar: e.lugar, anioReferencia: anio }, fechaCivil(e.fecha, e.hora), { confirmacion: e.confirmacion, organizador: null, itinerario: null, imagen: null })) };
    });
    const simulado = ag.programa === "futuro_pendiente";
    return { ok: true, anio, estado: simulado ? "simulado_pendiente" : "historico_documentado", oficial: false, aviso: simulado ? msg("simulado", idioma) : null, jornadas: actos, completo: programaCompleto(actos) };
  }
  // «Completo» exige un acto con hora y confirmación en cada uno de los diez días; nunca por la mera existencia de las jornadas.
  const programaCompleto = actos => actos.length === 10 && actos.every(j => j.actos.length > 0 && j.actos.every(a => a.hora !== null && txt(a.confirmacion) && !/pendiente|simulad/.test(a.confirmacion)));

  // Enciclopedia: 52 fichas de museo + 35 hitos son material PREVIO; solo cuentan las fichas verificadas una a una con cita.
  function estadoEnciclopedia(fichas) {
    const lista = Array.isArray(fichas) ? fichas : [];
    const verificadas = lista.filter(f => esObj(f) && f.verificada === true && txt(f.fuente) && txt(f.cita));
    return { objetivo: OBJETIVO_FICHAS, materialPrevio: FICHAS_MUSEO + HITOS_MUSEO, verificadas: verificadas.length, faltan: Math.max(0, OBJETIVO_FICHAS - verificadas.length), completa: verificadas.length >= OBJETIVO_FICHAS, titularesDuplicados: lista.length - new Set(lista.map(f => f && f.titular)).size };
  }
  const lugares = () => LUGARES.map(id => ({ id, tipo: "punto_documental", interior: "recreacion_abstracta_sin_planos", nombreGl: null }));

  function problemas(e) { return []; }
  global.ManagerIdentidad = Object.freeze({ JORNADAS, DERECHOS_VALIDOS, CAMPOS_RECURSO, LUGARES, OBJETIVO_FICHAS, MENSAJES, seleccionarRecurso, validarInventario, validarEntidades, fichaEntidad, fechaCivil, programa, estadoEnciclopedia, lugares, problemas });
})(typeof window !== "undefined" ? window : globalThis);
