/* Cofradía Manager V3 — orquestador de comandos y avance temporal (CMV3 integración, bloque 02 transversal).
 *
 * No añade estado propio ni reglas de juego: encadena los comandos YA existentes del REGISTRO con operationId
 * deterministas, de modo que cada efecto se aplica una sola vez (la idempotencia la da ManagerContratos.ejecutar).
 *   avanzar      → n semanas = n avances semanales; resuelve vencimientos y se detiene ante decisiones obligatorias.
 *   cerrarAnio   → cobro + cierre de cofrades, reputación, logros (solo con datos reales) y lista de reglas que faltan.
 *   procesion    → decidir / aplazar / suspender / finalizar con reputación y balance.
 * Guardado: una sola escritura al final de cada orden (atómica: si falla, no se promueve el estado ni se notifica).
 * Lo que depende de reglas o catálogos ausentes NO se inventa: se devuelve en `faltantes`. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, R = () => global.ManagerReloj;
  const esObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const ENT = Number.isSafeInteger;
  const RE_BASE = /^[A-Za-z0-9][A-Za-z0-9:_.-]{5,59}$/;
  const MAX_SEMANAS = 52, MAX_PASOS = 400;
  const copia = v => JSON.parse(JSON.stringify(v));
  const anioDe = f => Number(String(f).slice(0, 4));

  // Reglas esenciales que el repositorio no define todavía (se informan, no se rellenan).
  const REGLAS_AUSENTES = Object.freeze({
    prestamo_antiguo_sin_calendario_fechado: "Hay préstamos anteriores sin fechas de vencimiento: se conservan sin recalcular y no se pagan solos.",
    mantenimiento_importes_desconocidos: "Hay costes de mantenimiento sin importe definido: permanecen pendientes (no se interpretan como cero).",
    reputacion_parcial: "La evaluación de reputación es parcial: faltan métricas derivables de operaciones registradas.",
    reputacion_sin_metricas: "No hay ninguna métrica derivable de operaciones registradas: no se evalúa la reputación.",
    logros_sin_catalogo: "No hay catálogo de logros: no se evalúan logros ni niveles (el catálogo original sigue pendiente).",
    cuotas_sin_poblacion_o_cuota: "Faltan población o cuota vigente para cobrar y cerrar el ejercicio de cofrades.",
    confianza_desconocida: "La confianza de los cofrades es desconocida: no se cierra el ejercicio.",
    cuota_ejercicio_sin_cobrar: "INCIDENCIA: el ejercicio no tiene la cuota cobrada (partida anterior o historial ambiguo). Se preserva el saldo, no se cobra con efecto retroactivo y el cierre queda bloqueado hasta decidirlo.",
    gasto_ordinario_sin_caja: "No hubo dinero libre para algún gasto ordinario del año: revisa la economía.",
    procesion_sin_balance: "El Jueves Santo anterior no tiene balance cerrado: ciérralo para preparar el del año siguiente.",
    preparacion_parcial: "La preparación procesional es parcial: hay tareas pendientes o no evaluables; el balance no inventa una nota."
  });


  function crear(cfg) {
    cfg = cfg || {};
    const registro = cfg.registro || (global.ManagerProcesion && global.ManagerProcesion.REGISTRO);
    if (!registro) throw new Error("falta el registro de comandos");
    const ctx = cfg.ctx || {}, guardar = cfg.guardar || null, notificar = cfg.notificar || null;

    // Sesión de una orden: estado en memoria, efectos acumulados y pasos ejecutados.
    function sesion(estado, base) {
      const s = { ini: estado, est: estado, base, efectos: [], pasos: [], faltantes: [], impagos: [], incidencias: [], nuevos: 0, n: 0 };
      s.run = (tipo, carga, etiqueta) => {
        const id = base + "." + (etiqueta || String(++s.n));
        const r = X().ejecutar(s.est, { operationId: id, careerId: s.est.careerId, revisionEsperada: s.est.revision, tipo, carga }, registro, ctx);
        s.pasos.push({ tipo, ok: !!r.ok, repetida: !!r.repetida, codigo: r.ok ? null : r.codigo });
        if (r.ok && !r.repetida) { s.est = r.estado; s.efectos.push.apply(s.efectos, r.efectos || []); s.nuevos++; }
        return r;
      };
      s.falta = k => { if (!s.faltantes.includes(k)) s.faltantes.push(k); };
      return s;
    }
    function fin(s, extra) {
      if (s.nuevos > 0 && guardar) {
        const g = guardar(s.est);
        if (!g || g.ok !== true) return Object.assign({ ok: false, codigo: "no_guardado", mensaje: "no se pudo guardar; se conserva el estado anterior", estado: s.ini, faltantes: s.faltantes }, { detalle: g && (g.codigo || g.mensaje) || null, errores: g && g.errores || null });
      }
      if (s.nuevos > 0 && notificar) notificar(s.efectos.slice(), { orden: s.base, pasos: s.pasos.filter(p => p.ok && !p.repetida).map(p => p.tipo) });
      return Object.assign({ ok: true, repetida: s.nuevos === 0, estado: s.est, pasos: s.pasos, faltantes: s.faltantes.map(k => ({ id: k, mensaje: REGLAS_AUSENTES[k] })), impagos: s.impagos.slice(), incidencias: s.incidencias.slice() }, extra || {});
    }
    const fallo = (s, codigo, mensaje, extra) => Object.assign({ ok: false, codigo, mensaje, estado: s.ini, pasos: s.pasos, faltantes: [] }, extra || {});
    const baseOk = id => typeof id === "string" && RE_BASE.test(id);

    // ---- Una orden suelta (con guardado y notificación) --------------------------------------
    function ordenar(estado, comando) {
      const io = { guardar: guardar || (() => ({ ok: true })), notificar: notificar ? ((ef, res) => notificar(ef || [], { orden: comando.operationId, resultado: res })) : null };
      return X().ejecutarYGuardar(estado, comando, registro, io, ctx);
    }

    // ---- Decisiones obligatorias: eventos abiertos sin aplazar --------------------------------
    function decisionesPendientes(e) {
      const S = e.eventos, hoy = e.calendario.gameDate, v = [];
      if (esObj(S) && esObj(S.abiertos)) for (const [id, a] of Object.entries(S.abiertos)) if (a.aplazadoHasta === null || a.aplazadoHasta <= hoy) v.push(id);
      return v.sort();
    }

    // ---- Resolver vencimientos que ya han llegado -----------------------------------------------
    const CONCEPTO = (es, gl, id) => ({ conceptoEs: es + " " + id, conceptoGl: gl + " " + id });
    function resolverVencidos(s) {
      const vistos = new Set(); let bloqueo = null, hubo = true, guarda = 0;
      while (hubo && !bloqueo && guarda++ < 50) {
        hubo = false;
        const hoy = s.est.calendario.gameDate;
        const due = R().vencimientos(s.est).filter(x => x.fecha <= hoy);
        for (const v of due) {
          const clave = v.tipo + ":" + v.id; if (vistos.has(clave)) continue; vistos.add(clave);
          let tipo, carga;
          if (v.tipo === "entrega") { tipo = "entregar-pedido"; carga = Object.assign({ id: v.id }, CONCEPTO("Entrega del pedido", "Entrega do pedido", v.id)); }
          else if (v.tipo === "restauracion") { tipo = "finalizar-restauracion"; carga = { pieza: v.id }; }
          else if (v.tipo === "tercer-paso") { tipo = "cerrar-fase-tercer-paso"; carga = { fase: v.id }; }
          else if (v.tipo === "retorno-prestamo") { tipo = "devolver-prestamo"; carga = { pieza: v.id }; }
          else if (v.tipo === "evento-diferido") { tipo = "aplicar-diferidos"; carga = CONCEPTO("Consecuencias diferidas", "Consecuencias diferidas", hoy); }
          else if (v.tipo === "obra") { tipo = "entregar-obra"; carga = Object.assign({ obra: v.id }, CONCEPTO("Entrega de la obra", "Entrega da obra", v.id)); }
          else if (v.tipo === "retorno-cesion") { tipo = "cerrar-cesion"; carga = { id: v.id }; }
          else if (v.tipo === "cuota-prestamo") {   // principal e intereses separados; si falta dinero: obligación pendiente y aviso, sin detener el calendario
            const [pid, n] = v.id.split("#"), cp = Object.assign({ id: pid, cuota: Number(n) }, CONCEPTO("Cuota del préstamo", "Cota do préstamo", v.id.replace("#", " c")));
            let r1 = s.run("pagar-cuota", cp); if (!r1.ok && r1.codigo === "caja_libre_insuficiente") { r1 = s.run("devengar-cuota", cp); s.impagos.push(v.id); }
            if (!r1.ok) { bloqueo = { motivo: "vencimiento-no-resuelto", tipo: v.tipo, id: v.id, fecha: v.fecha, codigo: r1.codigo }; break; } hubo = true; continue;
          }
          else { bloqueo = { motivo: "vencimiento-sin-regla", tipo: v.tipo, id: v.id, fecha: v.fecha }; break; }
          const r = s.run(tipo, carga);
          if (!r.ok) { bloqueo = { motivo: "vencimiento-no-resuelto", tipo: v.tipo, id: v.id, fecha: v.fecha, codigo: r.codigo }; break; }
          hubo = true;
          if (v.tipo === "obra") { const rv = s.run("verificar-obra", { obra: v.id }); if (!rv.ok) s.falta("obra_entregada_sin_verificar"); }   // al entregar se verifica y pasa a ser el edificio activo (cesa el mantenimiento del sustituido)
          if (v.tipo === "evento-diferido") break;   // aplicar-diferidos resuelve todos los vencidos a la vez
        }
      }
      return bloqueo;
    }

    // Efecto de la entrega sobre progresión: solo con catálogo real
    function logros(s, momento) {
      if (!ctx || !esObj(ctx.catalogoLogros) || !Array.isArray(ctx.catalogoLogros.entries)) { s.falta("logros_sin_catalogo"); return null; }
      return s.run("evaluar-logros", { momento, fondo: "caja" });
    }

    // ---- Avance temporal: n semanas = n avances semanales ----------------------------------------
    function avanzar(estado, o) {
      o = o || {};
      if (!baseOk(o.opId)) return { ok: false, codigo: "operationId_invalido", mensaje: "operationId no válido", estado };
      if (!ENT(o.semanas) || o.semanas < 1 || o.semanas > MAX_SEMANAS) return { ok: false, codigo: "avance_invalido", mensaje: "semanas fuera de rango", estado };
      if (!estado.calendario || !estado.calendario.reloj) return { ok: false, codigo: "reloj_no_iniciado", mensaje: "reloj no iniciado", estado };
      if (estado.operaciones[o.opId + ".1.0"]) return { ok: true, repetida: true, estado, pasos: [], faltantes: [], semanasAvanzadas: 0, parada: null };   // la orden ya se aplicó
      const s = sesion(estado, o.opId); let parada = null, hechas = 0;
      if (Object.values(estado.economia && estado.economia.prestamos || {}).some(l => !l.firma)) s.falta("prestamo_antiguo_sin_calendario_fechado");
      for (let w = 1; w <= o.semanas && !parada; w++) {
        const dec = o.bloquear === false ? [] : decisionesPendientes(s.est);
        if (dec.length) { parada = { motivo: "decision-obligatoria", eventos: dec, fecha: s.est.calendario.gameDate }; break; }
        const bloqueoIni = resolverVencidos(s); if (bloqueoIni) { parada = bloqueoIni; break; }
        const meta = R().sumarDias(s.est.calendario.gameDate, 7);
        let k = 0;
        while (s.est.calendario.gameDate < meta && !parada) {
          if (++s.n > MAX_PASOS) { parada = { motivo: "limite-de-pasos" }; break; }
          const r = s.run("avanzar-calendario", { modo: "fecha", fecha: meta }, w + "." + (k++));
          if (!r.ok) return fallo(s, r.codigo, r.mensaje);
          const bl = resolverVencidos(s); if (bl) { parada = bl; break; }
          const dec2 = o.bloquear === false ? [] : decisionesPendientes(s.est);
          if (dec2.length && s.est.calendario.gameDate < meta) { parada = { motivo: "decision-obligatoria", eventos: dec2, fecha: s.est.calendario.gameDate }; break; }
        }
        if (!parada) hechas++;
        if (!parada && hechas) logros(s, "entrega");
        if (!parada) { eventosSemana(s); hitosSemana(s); }
      }
      return fin(s, { semanasAvanzadas: hechas, parada });
    }

    // ---- Preparación procesional y métricas: derivadas de operaciones realmente registradas (decisión V3) ----
    // D7: al cerrar cada semana se abren los acontecimientos programados y, si hay banco y probabilidad configurada, se sortea uno (RNG guardado → determinista). Nunca se decide por el jugador.
    function hitosSemana(s) { if (!ctx || !ctx.hitos || !Array.isArray(ctx.hitos.items)) return; const r = s.run("registrar-hitos", {}); if (!r.ok && r.codigo !== "sin_hitos_nuevos") s.falta("hitos_" + r.codigo); }
    function eventosSemana(s) {
      const S = s.est.eventos; if (!esObj(S) || !("v" in S) || !ctx || !ctx.eventos || !Array.isArray(ctx.eventos.items) || !ctx.eventos.items.length) return;
      const p = ctx.config && typeof ctx.config.probEventoSemana === "number" ? ctx.config.probEventoSemana : 0;
      const r1 = s.run("abrir-programados", {}); if (!r1.ok && r1.codigo !== "sin_programados") s.falta("abrir_programados_" + r1.codigo);
      if (p > 0 && !decisionesPendientes(s.est).length) { const r2 = s.run("sortear-evento", { prob: p }); if (!r2.ok && r2.codigo !== "sin_candidatos") s.falta("sorteo_evento_" + r2.codigo); }
    }
    function preparacion(e) {
      const P = e.procesion, c = e.cofrades, ped = e.tienda && esObj(e.tienda.pedidos) ? Object.values(e.tienda.pedidos) : [], tareas = [];
      const asign = c && esObj(c.asignaciones) ? Object.values(c.asignaciones).some(a => esObj(a) && Object.values(a).some(v => v > 0)) : false;
      tareas.push({ id: "participantes", estado: asign ? "resuelto" : "pendiente", fuente: "cofrades.asignaciones" });
      tareas.push({ id: "bandas", estado: "no_evaluable", fuente: "sin modelo de bandas verificado" });
      tareas.push({ id: "patrimonio", estado: e.patrimonio && esObj(e.patrimonio.vestidor) && Object.keys(e.patrimonio.vestidor).length ? "resuelto" : "pendiente", fuente: "patrimonio.vestidor" });
      tareas.push({ id: "logistica", estado: !ped.length ? "no_evaluable" : ped.some(x => x.estado === "pendiente") ? "pendiente" : "resuelto", fuente: "tienda.pedidos" });
      tareas.push({ id: "recorrido", estado: P && P.ordenVerificado === true ? "resuelto" : "pendiente", fuente: "procesion.ordenVerificado" });
      const ev = tareas.filter(t => t.estado !== "no_evaluable"), res = tareas.filter(t => t.estado === "resuelto").length;
      const completa = tareas.every(t => t.estado !== "no_evaluable" && t.estado !== "pendiente");
      return { tareas, resueltas: res, pendientes: tareas.filter(t => t.estado === "pendiente").length, noEvaluables: tareas.length - ev.length, porcentaje: completa ? Math.round(100 * res / tareas.length) : null, parcial: !completa };
    }
    // Componentes de la rúbrica candidata (configurable) que SÍ se pueden derivar; el resto se omite (sin datos), nunca se rellena.
    const REGLA_D9 = "d9-provisional-1";
    function derivarMetricas(e) {
      const comp = {}, proc = {}, R0 = e.calendario.reloj, anio = R0 ? anioDe(R0.inicio) + e.cofrades.ejercicio - 1 : null;
      const mv = e.libro.movimientos, pagos = mv.filter(m => m.categoria === "prestamo-amortizacion" && String(m.fecha || "").startsWith(String(anio))).length;
      const imp = Object.values(e.economia && e.economia.obligaciones || {}).filter(o => o.tipo === "cuota-prestamo").length;
      if (pagos + imp > 0) { (comp.economia = comp.economia || {}).pagos = { valor: Math.round(100 * pagos / (pagos + imp)), bruto: pagos }; proc["economia.pagos"] = "pagos de préstamo del ejercicio frente a cuotas impagadas pendientes"; }
      if (mv.length) { const sin = mv.filter(m => m.ambito === undefined && m.categoria === undefined).length; (comp.economia = comp.economia || {}).conciliacion = { valor: Math.round(100 * (mv.length - sin) / mv.length), bruto: mv.length - sin }; proc["economia.conciliacion"] = "movimientos clasificados / movimientos del libro"; }
      const pr = preparacion(e); if (pr.porcentaje !== null) { (comp.organizacion = comp.organizacion || {}).preparacion = { valor: pr.porcentaje, bruto: pr.resueltas }; proc["organizacion.preparacion"] = "tareas de preparación resueltas / tareas"; }
      const d = e.procesion && e.procesion.meteo && e.procesion.meteo.decision; if (d && anio !== null && String(e.procesion.jornada).startsWith(String(anio))) { (comp.organizacion = comp.organizacion || {}).decision = { valor: d.premiable === true ? 100 : 0, bruto: null }; proc["organizacion.decision"] = "decisión meteorológica registrada (premiable sí/no)"; }
      { const hc = e.cofrades && Array.isArray(e.cofrades.historial) ? e.cofrades.historial[e.cofrades.historial.length - 1] : null, mx = ctx && ctx.config && ENT(ctx.config.actividadesMax) && ctx.config.actividadesMax > 0 ? ctx.config.actividadesMax : 4;
        if (hc && ENT(hc.actividades)) { (comp.actividades = comp.actividades || {}).participacion = { valor: Math.min(100, Math.round(100 * hc.actividades / mx)), bruto: hc.actividades }; proc["actividades.participacion"] = "actividades realizadas del ejercicio (tope de la fórmula de crecimiento) / máximo " + mx; } }   // D2: las actividades cuentan para la evaluación anual sin superar el límite
      if (global.ManagerIndicadores) { const ind = global.ManagerIndicadores.calcular(e, ctx); if (ind.coordinacion.fuentes.length) { (comp.organizacion = comp.organizacion || {}).coordinacion = { valor: ind.coordinacion.valor, bruto: ind.coordinacion.bonus }; proc["organizacion.coordinacion"] = "indicador de simulación 50/100 más mejoras activas de adquisiciones (tope +12)"; } }   // D5: solo con mejoras recibidas y activas
      // D9 (regla provisional y configurable, versión REGLA_D9): solo con movimientos clasificados del ejercicio; si no hay datos, el componente falta y la valoración es parcial.
      { const cfg = (ctx && ctx.config && ctx.config.reglaD9) || {}, objBps = ENT(cfg.reservaObjetivoBps) && cfg.reservaObjetivoBps > 0 ? cfg.reservaObjetivoBps : 2500;   // reserva objetivo = 25 % del gasto ordinario anual
        if (anio !== null && cfg.activa !== false) {
          let ing = 0, gas = 0; for (const m of mv) if (m.ambito === "ordinario" && String(m.fecha || "").startsWith(String(anio))) { if (m.importe > 0) ing += m.importe; else gas -= m.importe; }
          if (gas > 0) {
            (comp.economia = comp.economia || {}).resultado = { valor: ing >= gas ? 100 : Math.max(0, Math.round(100 * (ing * 1) / gas)), bruto: ing - gas }; proc["economia.resultado"] = "D9 provisional: ingresos ordinarios / gastos ordinarios del ejercicio (100 si cubren el gasto)";
            const libre = global.ManagerEconomia && global.ManagerEconomia.resumen ? global.ManagerEconomia.resumen(e).libre : null;
            if (ENT(libre)) { comp.economia.reserva = { valor: Math.max(0, Math.min(100, Math.round(10000 * libre / (gas * objBps / 100) ))), bruto: libre }; proc["economia.reserva"] = "D9 provisional: caja libre / (" + (objBps / 100) + " % del gasto ordinario anual)"; }
          } } }
      if (ENT(e.cofrades.confianza)) { (comp.cofrades = comp.cofrades || {}).confianza = { valor: e.cofrades.confianza, bruto: e.cofrades.confianza }; proc["cofrades.confianza"] = "confianza registrada de los cofrades"; }
      if (ctx && typeof ctx.metricasExtra === "function") { const ex = ctx.metricasExtra(e) || {}; for (const [a, o] of Object.entries(ex)) for (const [b, v] of Object.entries(o || {})) { comp[a] = comp[a] || {}; if (!comp[a][b]) { comp[a][b] = v; proc[a + "." + b] = "métrica aportada por un módulo adicional"; } } }   // métricas de módulos aún no integrados: solo rellenan huecos
      return { regla: REGLA_D9, componentes: comp, procedencia: proc, faltan: ["economia.reserva", "economia.resultado", "organizacion.coordinacion", "cofrades.participacion", "cofrades.captacion", "patrimonio.revisiones", "patrimonio.conservacion", "actividades.plan", "actividades.participacion"].filter(k => { const [a, b] = k.split("."); return !(comp[a] && comp[a][b]); }) };
    }

    // ---- Cuota al inicio del ejercicio (decisión V3): una sola vez; no se cobra al cerrar ----
    function iniciarEjercicio(estado, o) {
      o = o || {}; if (!baseOk(o.opId)) return { ok: false, codigo: "operationId_invalido", mensaje: "operationId no válido", estado };
      const c = estado.cofrades; if (!esObj(c) || c.total === null || c.cuota.vigente === null) { const s0 = sesion(estado, o.opId); s0.falta("cuotas_sin_poblacion_o_cuota"); return fin(s0, { cobrado: false }); }
      const s = sesion(estado, o.opId); if (c.cuota.ultimoCobrado === c.ejercicio) return fin(s, { cobrado: false });
      const r = s.run("cobrar-cuotas", CONCEPTO("Cuotas del ejercicio " + c.ejercicio + " (inicio de ejercicio)", "Cotas do exercicio " + c.ejercicio + " (inicio de exercicio)", ""), "e.1"); if (!r.ok) return fallo(s, r.codigo, r.mensaje);
      return fin(s, { cobrado: true, ejercicio: c.ejercicio });
    }

    // ---- Cierre anual ----------------------------------------------------------------------------
    function ejercicioTerminado(e) {
      const R0 = e.calendario.reloj, c = e.cofrades; if (!R0 || !esObj(c)) return null;
      const anio = anioDe(R0.inicio) + c.ejercicio - 1;
      return R0.cierres[String(anio)] ? { anio, ejercicio: c.ejercicio } : { anio, ejercicio: c.ejercicio, pendiente: true };
    }
    function cerrarAnio(estado, o) {
      o = o || {};
      if (!baseOk(o.opId)) return { ok: false, codigo: "operationId_invalido", mensaje: "operationId no válido", estado };
      if (Object.keys(estado.operaciones).some(k => k.indexOf(o.opId + ".c.") === 0)) return { ok: true, repetida: true, estado, pasos: [], faltantes: [], impagos: [], incidencias: [] };
      const info = ejercicioTerminado(estado);
      if (!info) return { ok: false, codigo: "sin_datos", mensaje: "faltan reloj o cofrades", estado };
      if (info.pendiente) return { ok: false, codigo: "ejercicio_no_terminado", mensaje: "el ejercicio " + info.ejercicio + " (" + info.anio + ") aún no ha terminado", estado };
      const s = sesion(estado, o.opId), c = s.est.cofrades, ej = c.ejercicio; let cerrado = false;
      // 1) Cofrades: la cuota del ejercicio ya se cobró al inicio. Sin cobro previo registrado NO se cobra con efecto retroactivo: incidencia y cierre bloqueado.
      if (c.total === null || c.cuota.vigente === null) s.falta("cuotas_sin_poblacion_o_cuota");
      else if (c.cuota.ultimoCobrado !== ej) { s.falta("cuota_ejercicio_sin_cobrar"); s.incidencias.push({ codigo: "cuota_ejercicio_sin_cobrar", ejercicio: ej }); }
      else if (c.confianza === null) s.falta("confianza_desconocida");
      else { const r = s.run("cerrar-ejercicio", { ejercicio: ej }, "c.2"); if (!r.ok) return fallo(s, r.codigo, r.mensaje); cerrado = true; }
      // 2) Mantenimiento del año cerrado: solo importes definidos; sin tesorería queda como obligación pendiente (no bloquea)
      if (s.est.instalaciones && s.est.instalaciones.v === 1) {
        const dv = s.est.instalaciones.devengos || {};
        if (!dv[String(info.anio)]) { const r = s.run("devengar-mantenimiento", Object.assign({ anio: info.anio }, CONCEPTO("Mantenimiento del ejercicio " + info.anio, "Mantemento do exercicio " + info.anio, "")), "c.4"); if (!r.ok) return fallo(s, r.codigo, r.mensaje); if (r.resultado && r.resultado.desconocidos) s.falta("mantenimiento_importes_desconocidos"); if (r.resultado && r.resultado.pendiente) s.incidencias.push({ codigo: "mantenimiento_pendiente", anio: info.anio, importe: r.resultado.pendiente }); }
        for (const [y, d] of Object.entries(s.est.instalaciones.devengos || {})) if (d.pendiente > 0 && Number(y) < info.anio) { const r = s.run("pagar-mantenimiento", Object.assign({ anio: Number(y) }, CONCEPTO("Mantenimiento pendiente de " + y, "Mantemento pendente de " + y, "")), "c.5." + y); if (!r.ok && r.codigo !== "caja_libre_insuficiente") return fallo(s, r.codigo, r.mensaje); }
      }
      // 2b) Presupuesto ordinario del ejercicio (referencia §40, regla provisional y configurable por ctx.ordinario): una vez por año; ingresos antes que gastos
      if (cerrado && ctx && esObj(ctx.ordinario) && Array.isArray(ctx.ordinario.gastos)) {
        const O = ctx.ordinario, tag = "ordinario:" + info.anio, ya = s.est.libro.movimientos.some(m => m.proyecto === tag);
        if (!ya) { const sub = ENT(O.subidaGastosBps) ? O.subidaGastosBps : 0, k = Math.max(0, ej - 1); let fac = 10000; for (let i = 0; i < k; i++) fac = Math.round(fac * (10000 + sub) / 10000);
          let i = 0; for (const [cat, imp, es, gl] of O.ingresos || []) { const r = s.run("registrar-ingreso", { importe: imp, ambito: "ordinario", categoria: cat, proyecto: tag, conceptoEs: es + " " + info.anio, conceptoGl: gl + " " + info.anio }, "c.o" + (i++)); if (!r.ok) return fallo(s, r.codigo, r.mensaje); }
          for (const [cat, imp, es, gl] of O.gastos) { const importe = Math.round(imp * fac / 10000), r = s.run("registrar-gasto", { importe, ambito: "ordinario", categoria: cat, proyecto: tag, conceptoEs: es + " " + info.anio, conceptoGl: gl + " " + info.anio }, "c.o" + (i++));
            if (!r.ok) { if (r.codigo !== "caja_libre_insuficiente") return fallo(s, r.codigo, r.mensaje); s.incidencias.push({ codigo: "gasto_ordinario_sin_caja", anio: info.anio, categoria: cat, importe }); s.falta("gasto_ordinario_sin_caja"); } } }
      }
      // 3) Reputación: rúbrica candidata con las métricas derivables (evaluación parcial si faltan)
      if (cerrado) { const dm = derivarMetricas(s.est);
        if (Object.keys(dm.componentes).length) { const r = s.run("evaluar-ejercicio", { ejercicio: ej, componentes: dm.componentes, regla: REGLA_D9, faltan: dm.faltan }, "c.3"); if (!r.ok && r.codigo !== "ejercicio_ya_evaluado") return fallo(s, r.codigo, r.mensaje); s.falta("reputacion_parcial"); } else s.falta("reputacion_sin_metricas"); }
      // 3b) XP anual (D8, 09/12/2026): 5 × puntuación anual de gestión, máx. 500 por ejercicio, una sola concesión por carrera y ejercicio; nunca con valoración incompleta ni retroactiva
      if (cerrado && s.est.reputaciones && s.est.progresion && ctx && ctx.config && ctx.config.fuentesXp && ctx.config.fuentesXp["gestion-anual"]) {
        const ev = (s.est.reputaciones.historial || []).find(x => x.ejercicio === ej);
        if (!ev || ev.parcial !== false || ev.global === null) s.falta("xp_anual_valoracion_incompleta");
        else { const xp = Math.min(500, Math.round(5 * ev.global)), fid = "gestion-anual-" + ej; if (xp >= 1 && !(fid in (s.est.progresion.xpFuentes || {}))) { const r = s.run("otorgar-xp", { tipo: "gestion-anual", fuenteId: fid, cantidad: xp, fondo: "caja", conceptoEs: "XP anual", conceptoGl: "XP anual" }, "c.3x"); if (!r.ok) return fallo(s, r.codigo, r.mensaje); } }
      }
      // 4) Progresión: solo con catálogo
      const lg = logros(s, "cierre"); if (lg && !lg.ok) return fallo(s, lg.codigo, lg.mensaje);
      // 5) Siguiente ejercicio: la cuota nueva se cobra UNA vez al inicio
      if (cerrado) { const c2 = s.est.cofrades; if (c2.cuota.vigente !== null && c2.cuota.ultimoCobrado !== c2.ejercicio) { const r = s.run("cobrar-cuotas", CONCEPTO("Cuotas del ejercicio " + c2.ejercicio + " (inicio de ejercicio)", "Cotas do exercicio " + c2.ejercicio + " (inicio de exercicio)", ""), "c.6"); if (!r.ok) return fallo(s, r.codigo, r.mensaje); } }
      // 6) Jueves Santo del año siguiente (misma ruta y cortejo del contenido): solo si la jornada anterior tiene balance; si no, se avisa
      if (cerrado && esObj(s.est.procesion) && s.est.procesion.v && ctx && ctx.procesion && Array.isArray(ctx.procesion.secciones) && global.ManagerCalendario) {
        const P = s.est.procesion, sig = info.anio + 1, js = global.ManagerCalendario.liturgicas(sig).jueves;
        if (anioDe(P.jornada) < sig) { if (!P.balance) s.falta("procesion_sin_balance"); else { const r = s.run("renovar-procesion", { jornada: js, inicio: { fecha: js, minuto: P.inicio.minuto }, secciones: ctx.procesion.secciones }, "c.7"); if (!r.ok) return fallo(s, r.codigo, r.mensaje); } }
      }
      return fin(s, { ejercicioCerrado: cerrado ? ej : null, anio: info.anio });
    }

    // ---- Procesión ↔ calendario, reputación y balance ------------------------------------------
    function procesion(estado, o) {
      o = o || {};
      if (!baseOk(o.opId)) return { ok: false, codigo: "operationId_invalido", mensaje: "operationId no válido", estado };
      const P = estado.procesion; if (!esObj(P) || !P.v) return { ok: false, codigo: "procesion_no_iniciada", mensaje: "procesión no iniciada", estado };
      const s = sesion(estado, o.opId);
      const balance = etq => { const pr = preparacion(s.est); if (pr.parcial) s.falta("preparacion_parcial"); const rb = s.run("cerrar-balance", { preparacion: ENT(o.preparacion) ? o.preparacion : pr.porcentaje, tareas: pr }, etq); return rb; };
      if (o.paso === "decidir") {
        const hoy = estado.calendario.gameDate;
        if (o.opcion === "aplazar" && o.nuevaJornada && o.nuevaJornada < hoy) return fallo(s, "jornada_en_pasado", "la nueva jornada es anterior a hoy");
        const carga = { opcion: o.opcion }; if (o.nuevaJornada !== undefined) carga.nuevaJornada = o.nuevaJornada; if (o.confirmarRiesgo !== undefined) carga.confirmarRiesgo = o.confirmarRiesgo;
        const r = s.run("decidir", carga, "p.1"); if (!r.ok) return fallo(s, r.codigo, r.mensaje);
        if (o.opcion === "suspender") {   // sin penalización por sí misma; los gastos y obligaciones ya contraídos se conservan (no se devuelven ni se borran)
          const dec = r.resultado, ej = s.est.cofrades && s.est.cofrades.ejercicio || 1;
          const rs = s.run("registrar-suspension", { ejercicio: ej, motivo: "meteo-" + dec.riesgo, preparacionCorrecta: o.preparacionCorrecta !== undefined ? o.preparacionCorrecta === true : dec.responsable === true }, "p.2");
          if (!rs.ok) return fallo(s, rs.codigo, rs.mensaje);
          const rb = balance("p.3"); if (!rb.ok) return fallo(s, rb.codigo, rb.mensaje);
        }
        return fin(s, { decision: r.resultado });
      }
      if (o.paso === "finalizar") { const rb = balance("p.3"); if (!rb.ok) return fallo(s, rb.codigo, rb.mensaje); return fin(s, { cerrado: true, parcial: s.est.procesion.balance.parcial }); }
      return fallo(s, "paso_invalido", "paso de procesión no reconocido");
    }

    return Object.freeze({ ordenar, avanzar, cerrarAnio, iniciarEjercicio, procesion, decisionesPendientes, preparacion, derivarMetricas, REGLA_D9 });
  }

  // Proyección de juego: lo que debe ser igual entre rutas equivalentes (sin registro de operaciones ni checksum).
  function proyeccion(e) {
    const c = JSON.parse(JSON.stringify(e)); delete c.operaciones; delete c.checksum; delete c.revision; delete c.rng;
    if (c.libro && Array.isArray(c.libro.movimientos)) c.libro.movimientos = c.libro.movimientos.map(m => { const k = Object.assign({}, m); delete k.id; delete k.operationId; delete k.revision; return k; });
    return JSON.stringify(c);
  }

  global.ManagerOrquestador = Object.freeze({ crear, proyeccion, REGLAS_AUSENTES, MAX_SEMANAS });
})(typeof window !== "undefined" ? window : globalThis);
