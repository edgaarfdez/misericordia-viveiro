/* Cofradía Manager V3 · agenda de actos, fechas móviles y documental 2031 (CMV3-09-B). Sin DOM. Se guarda en calendario.agenda (propietario «calendario»).
 * Fechas litúrgicas calculadas solo las que fija la especificación: Viernes de Dolores Pascua−9, Jueves Santo Pascua−3, Domingo de la Misericordia Pascua+7 (más Ramos, Viernes y Sábado Santo, Pascua).
 * Tres Gracias, novena, réquiem y cultos NO tienen regla con fuente: se listan como pendiente_fuente sin fecha (las reglas del motor 2.0 no se convierten en confirmadas).
 * Los horarios históricos (p. ej. 2026) se muestran como históricos; nunca se trasladan a 2027, y el programa futuro no confirmado queda pendiente.
 * Actividades (besapiés, acción social, Grupo Joven…) son DATOS (ctx.actividades): coste, acciones y categoría desconocidos → actividad pendiente, no se contrata gratis.
 * Documental 2031: se conservan los ids de fase recibidos; cada coste se asigna a una fase o al pedido vinculado, nunca a ambos; queda archivado al pasar 2031 (lo hace el reloj al cerrar 2031).
 * Sin resolver (sin datos originales): programa completo futuro, duración 45–60 min (sesiones humanas), mapeo de la ampliación de 20 tareas. */
(function (global) {
  "use strict";
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/, RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
  const R = () => global.ManagerReloj, E = () => global.ManagerEconomia, CAL = () => global.ManagerCalendario;
  const TIPOS = Object.freeze(["besapies", "besamanos", "accion-social", "grupo-joven", "exposicion", "colaboracion-cultural", "campana-captacion", "culto", "extraordinaria"]);
  const PENDIENTES_FUENTE = Object.freeze(["tres-gracias", "novena", "requiem", "cultos"]);
  const MENSAJES = Object.freeze({
    agenda_no_iniciada: { es: "La agenda aún no está iniciada (falta el reloj).", gl: "A axenda aínda non está iniciada (falta o reloxo)." },
    actividad_desconocida: { es: "No existe esa actividad en los datos.", gl: "Non existe esa actividade nos datos." },
    actividad_pendiente: { es: "La actividad está pendiente: faltan coste, acciones o categoría originales.", gl: "A actividade está pendente: faltan custo, accións ou categoría orixinais." },
    fecha_pasada: { es: "La fecha no puede ser anterior a la actual.", gl: "A data non pode ser anterior á actual." },
    actividad_futura: { es: "La actividad aún no ha llegado a su fecha.", gl: "A actividade aínda non chegou á súa data." },
    actividad_repetida: { es: "Esa actividad ya está programada para esa fecha.", gl: "Esa actividade xa está programada para esa data." },
    sin_programar: { es: "No hay una actividad programada con ese identificador.", gl: "Non hai unha actividade programada con ese identificador." },
    actividad_no_pendiente: { es: "La actividad ya no está programada.", gl: "A actividade xa non está programada." },
    documental_iniciado: { es: "El documental ya está registrado.", gl: "O documental xa está rexistrado." },
    documental_no_iniciado: { es: "El documental no está registrado.", gl: "O documental non está rexistrado." },
    documental_archivado: { es: "El documental ya está archivado.", gl: "O documental xa está arquivado." },
    fases_invalidas: { es: "Las fases del documental no son válidas.", gl: "As fases do documental non son válidas." },
    coste_duplicado: { es: "Ese coste ya está asignado: una fase o el pedido vinculado, nunca ambos.", gl: "Ese custo xa está asignado: unha fase ou o pedido vinculado, nunca ambos." },
    destino_invalido: { es: "La fase o el pedido indicado no existe.", gl: "A fase ou o pedido indicado non existe." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const no = c => ({ codigo: c, mensaje: (MENSAJES[c] || E().MENSAJES[c] || MENSAJES.carga_invalida).es });
  const real = f => typeof f === "string" && RE_FECHA.test(f) && R().sumarDias(f, 0) === f;
  const idOk = v => typeof v === "string" && RE_ID.test(v);
  const vacia = () => ({ v: 1, programadas: {}, documental: null });
  const ag = e => e.calendario.agenda;
  const bilingue = c => E().texto(c.conceptoEs, 80) && E().texto(c.conceptoGl, 80);

  // Fechas móviles de un año, solo las de regla aprobada o litúrgica estándar derivadas de la Pascua
  function movibles(anio) {
    const p = CAL().pascua(anio), d = n => R().sumarDias(p, n);
    return [{ id: "viernes-dolores", delta: -9 }, { id: "domingo-ramos", delta: -7 }, { id: "jueves-santo", delta: -3 }, { id: "viernes-santo", delta: -2 }, { id: "sabado-santo", delta: -1 }, { id: "pascua", delta: 0 }, { id: "domingo-misericordia", delta: 7 }]
      .map(x => ({ id: x.id, fecha: d(x.delta), tipo: "calculada", confirmacion: "calculada_liturgica" }));
  }
  // Agenda de un año: calculadas + históricas (de los datos, solo de ese año) + pendientes sin fuente. Nunca traslada un horario histórico a otro año.
  function agendaAnio(anio, datos) {
    const lista = movibles(anio);
    if (esObj(datos) && Array.isArray(datos.entries)) for (const x of datos.entries) if (typeof x.date === "string" && Number(x.date.slice(0, 4)) === anio) lista.push({ id: x.id, fecha: x.date, hora: x.local_time || null, lugar: x.place || null, tipo: "historico", confirmacion: x.confirmation });
    for (const id of PENDIENTES_FUENTE) lista.push({ id, fecha: null, tipo: "pendiente_fuente", confirmacion: "sin_regla_con_fuente" });
    const futuro = !(esObj(datos) && datos.reference_year === anio) && anio > (esObj(datos) && ENT(datos.reference_year) ? datos.reference_year : 0) && !(esObj(datos) && datos.future_schedule_confirmed === true);
    return { anio, programa: futuro ? "futuro_pendiente" : "historico_documentado", entradas: lista.sort((a, b) => (a.fecha === null) - (b.fecha === null) || (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.id < b.id ? -1 : 1)) };
  }
  const catalogo = ctx => (ctx && esObj(ctx.actividades) && Array.isArray(ctx.actividades.items) ? ctx.actividades.items : []);
  const actividad = (ctx, id) => catalogo(ctx).find(a => a && a.id === id) || null;
  const completa = a => esObj(a) && TIPOS.includes(a.tipo) && ENT(a.costeCents) && a.costeCents >= 0 && ENT(a.acciones) && a.acciones >= 0 && a.acciones <= 3 && E().CATEGORIAS && E().CATEGORIAS.ordinario.gasto.includes(a.categoria);
  const clave = (id, f) => id + "@" + f;

  const COMANDOS = {
    "iniciar-agenda": { propietario: "calendario", escribe: ["calendario"],
      validar: e => (!e.calendario.reloj ? no("agenda_no_iniciada") : ag(e) ? no("documental_iniciado") : null),
      calcular: b => { b.calendario.agenda = vacia(); return { cambios: { calendario: b.calendario }, resultado: {} }; } },
    // Programar una actividad del catálogo: paga su coste en la fecha de juego actual y consume sus acciones; sin datos originales queda pendiente
    "programar-actividad": { propietario: ["calendario", "planificador", "economia"], escribe: ["calendario", "acciones"],
      validar: (e, c, ctx) => { if (!ag(e)) return no("agenda_no_iniciada"); if (!esObj(c) || !idOk(c.actividadId) || !real(c.fecha) || !bilingue(c)) return no("carga_invalida"); const a = actividad(ctx, c.actividadId); if (!a) return no("actividad_desconocida"); if (!completa(a)) return no("actividad_pendiente");
        if (c.fecha < e.calendario.gameDate) return no("fecha_pasada"); if (ag(e).programadas[clave(a.id, c.fecha)]) return no("actividad_repetida"); if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente");
        if (e.acciones.disponibles < a.acciones) return no("acciones_insuficientes"); return E().resumen(e).libre < a.costeCents ? no("caja_libre_insuficiente") : null; },
      calcular: (b, c, api, ctx) => { const a = actividad(ctx, c.actividadId), A = ag(b); A.programadas[clave(a.id, c.fecha)] = { actividadId: a.id, tipo: a.tipo, fecha: c.fecha, estado: "programada", costePagado: a.costeCents, acciones: a.acciones }; b.acciones.disponibles -= a.acciones;
        const mov = a.costeCents > 0 ? [Object.assign({ fondo: E().fondoDe(c), importe: -a.costeCents }, E().meta({ ambito: "ordinario", categoria: a.categoria, proyecto: "actividad:" + clave(a.id, c.fecha), conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))] : [];
        return { cambios: { calendario: b.calendario, acciones: b.acciones }, movimientos: mov, resultado: { clave: clave(a.id, c.fecha) } }; } },
    "realizar-actividad": { propietario: "calendario", escribe: ["calendario"],   // la ejecución no cobra otra vez: el coste ya se pagó al programar
      validar: (e, c) => { if (!ag(e)) return no("agenda_no_iniciada"); const x = esObj(c) && typeof c.clave === "string" ? ag(e).programadas[c.clave] : null; if (!x) return no("sin_programar"); if (x.estado !== "programada") return no("actividad_no_pendiente"); return x.fecha > e.calendario.gameDate ? no("actividad_futura") : null; },
      calcular: (b, c) => { ag(b).programadas[c.clave].estado = "realizada"; return { cambios: { calendario: b.calendario }, resultado: {} }; } },
    "registrar-documental": { propietario: "calendario", escribe: ["calendario"],   // conserva los ids de fase recibidos; no se inventan fases
      validar: (e, c) => { if (!ag(e)) return no("agenda_no_iniciada"); if (ag(e).documental) return no("documental_iniciado"); return esObj(c) && Array.isArray(c.fases) && c.fases.length >= 1 && c.fases.length <= 40 && c.fases.every(idOk) && new Set(c.fases).size === c.fases.length ? null : no("fases_invalidas"); },
      calcular: (b, c) => { ag(b).documental = { fases: c.fases.slice(), costes: {}, archivado: false, fechaArchivo: null }; return { cambios: { calendario: b.calendario }, resultado: { fases: c.fases.length } }; } },
    // Un coste (p. ej. de un contrato audiovisual) va a una fase o al pedido vinculado, nunca a ambos
    "asignar-coste-documental": { propietario: "calendario", escribe: ["calendario"],
      validar: (e, c) => { const A = ag(e); if (!A) return no("agenda_no_iniciada"); if (!A.documental) return no("documental_no_iniciado"); if (A.documental.archivado) return no("documental_archivado"); if (!esObj(c) || !idOk(c.costeId) || (c.fase === undefined) === (c.pedido === undefined)) return no(esObj(c) && idOk(c.costeId) && c.fase !== undefined && c.pedido !== undefined ? "coste_duplicado" : "carga_invalida");
        if (A.documental.costes[c.costeId]) return no("coste_duplicado"); if (c.fase !== undefined) return A.documental.fases.includes(c.fase) ? null : no("destino_invalido"); return e.tienda && esObj(e.tienda.pedidos) && e.tienda.pedidos[c.pedido] ? null : no("destino_invalido"); },
      calcular: (b, c) => { ag(b).documental.costes[c.costeId] = c.fase !== undefined ? { destino: "fase", ref: c.fase } : { destino: "pedido", ref: c.pedido }; return { cambios: { calendario: b.calendario }, resultado: {} }; } }
  };
  function problemas(e) {
    const err = [], A = ag(e); if (!A) return err; if (!esObj(A) || A.v !== 1 || !esObj(A.programadas)) return ["agenda"]; if (!e.calendario.reloj) err.push("agenda sin reloj");
    for (const [k, x] of Object.entries(A.programadas)) { if (!esObj(x) || k !== clave(x.actividadId, x.fecha) || !real(x.fecha) || !["programada", "realizada"].includes(x.estado) || !ENT(x.costePagado) || x.costePagado < 0) { err.push("actividad " + k); continue; }
      const pagado = e.libro.movimientos.filter(m => m.proyecto === "actividad:" + k).reduce((s, m) => s - m.importe, 0); if (pagado !== x.costePagado) err.push("lo pagado de " + k + " no coincide con el libro"); }
    const D = A.documental; if (D !== null) { if (!esObj(D) || !Array.isArray(D.fases) || !esObj(D.costes) || typeof D.archivado !== "boolean") err.push("documental"); else {
      for (const [id, x] of Object.entries(D.costes)) if (!esObj(x) || !["fase", "pedido"].includes(x.destino) || (x.destino === "fase" && !D.fases.includes(x.ref))) err.push("coste " + id);
      const r = e.calendario.reloj; if (r && r.cierres && r.cierres["2031"] && !D.archivado) err.push("el documental debe estar archivado tras 2031"); if (D.archivado && !(r && r.cierres && r.cierres["2031"])) err.push("archivado antes de pasar 2031"); } }
    return err;
  }
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerReloj ? global.ManagerReloj.REGISTRO : {}, COMANDOS));
  global.ManagerAgenda = Object.freeze({ TIPOS, PENDIENTES_FUENTE, MENSAJES, COMANDOS: Object.freeze(COMANDOS), REGISTRO, movibles, agendaAnio, completa, problemas });
})(typeof window !== "undefined" ? window : globalThis);
