/* Cofradía Manager V3 · reputación y asamblea (CMV3-11). Sin DOM. Pasa por ManagerContratos; propietario «evaluacion» (porción `reputaciones`).
 * Cuatro ejes independientes 0–100 (confianza, solvencia, reconocimiento cultural, capacidad organizativa); ninguno mide fe. La valoración anual usa pesos 30/25/20/15/10 (otra cosa).
 * RÚBRICA = PROPUESTA TÉCNICA candidata (los criterios internos del Pack 9 no se recuperaron): submétricas normalizadas 0–100 aportadas por el integrador; null = no aplica/desconocida → se excluye y se repondera, nunca se regala 100.
 * Suspensión responsable: no penaliza por no desfilar (se excluye la coordinación del acto, se valora preparación y decisión). Informe anual inmutable y reproducible; asamblea con cargos FICTICIOS; compromisos ≠ pagos.
 * Recuperación: advertencia → saneamiento con ventanas de 26 semanas; la destitución exige ≥2 ventanas completas, proceso explícito Y parámetro `ctx.config.destitucionHabilitada === true` (condiciones exactas originales no disponibles: por defecto NO se habilita). Tormenta, suspensión, mala inversión o acontecimiento no computan como crisis.
 * Final por destitución: terminal (solo lectura); nuevaCarrera conserva perfil/historial y NO hereda caja. Sin dinero, acciones ni XP aquí. Pendiente: criterios originales, elecciones con calendario aprobado, recompensas catalogadas, tarjetas visuales (13). */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, E = () => global.ManagerEconomia;
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/, RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
  const EJES = Object.freeze(["confianza", "solvencia", "reconocimiento_cultural", "capacidad_organizativa"]);
  const PESOS = Object.freeze({ economia: 30, organizacion: 25, cofrades: 20, patrimonio: 15, actividades: 10 });
  const RUBRICA = Object.freeze({ economia: { pagos: 40, conciliacion: 20, reserva: 20, resultado: 20 }, organizacion: { preparacion: 50, coordinacion: 30, decision: 20 }, cofrades: { confianza: 50, participacion: 30, captacion: 20 }, patrimonio: { revisiones: 60, conservacion: 40 }, actividades: { plan: 60, participacion: 40 } });
  const NO_COMPUTABLES = Object.freeze(["suspension", "meteorologia", "evento", "inversion", "ejercicio_aislado", "antiguedad"]);
  const VENTANA = 26, VENTANAS_MIN = 2;
  const MENSAJES = Object.freeze({
    reputacion_no_iniciada: { es: "La reputación aún no está iniciada.", gl: "A reputación aínda non está iniciada." },
    reputacion_iniciada: { es: "La reputación ya está iniciada.", gl: "A reputación xa está iniciada." },
    carrera_terminada: { es: "La carrera ha terminado: solo lectura.", gl: "A carreira rematou: só lectura." },
    dificultad_invalida: { es: "Dificultad no válida.", gl: "Dificultade non válida." },
    ejercicio_invalido: { es: "Ejercicio no válido.", gl: "Exercicio non válido." },
    ejercicio_ya_evaluado: { es: "Ese ejercicio ya está evaluado (informe inmutable).", gl: "Ese exercicio xa está avaliado (informe inmutable)." },
    metricas_invalidas: { es: "Las métricas no son válidas.", gl: "As métricas non son válidas." },
    sin_datos_evaluables: { es: "No hay ninguna categoría evaluable: no se inventa una nota.", gl: "Non hai ningunha categoría avaliable: non se inventa unha nota." },
    ejes_invalidos: { es: "Los ejes o su desglose no son válidos.", gl: "Os eixes ou o seu desglose non son válidos." },
    suspension_ya_registrada: { es: "La suspensión de ese ejercicio ya está registrada.", gl: "A suspensión dese exercicio xa está rexistrada." },
    asamblea_ya_convocada: { es: "Ya hay asamblea en ese ejercicio.", gl: "Xa hai asemblea nese exercicio." },
    asamblea_inexistente: { es: "No hay asamblea en ese ejercicio.", gl: "Non hai asemblea nese exercicio." },
    asamblea_invalida: { es: "La asamblea no es válida.", gl: "A asemblea non é válida." },
    objetivo_inexistente: { es: "No existe ese objetivo.", gl: "Non existe ese obxectivo." },
    objetivo_ya_resuelto: { es: "Ese objetivo ya está resuelto.", gl: "Ese obxectivo xa está resolto." },
    semanas_invalidas: { es: "Número de semanas no válido.", gl: "Número de semanas non válido." },
    causa_no_computable: { es: "Esa causa no cuenta como crisis sostenida.", gl: "Esa causa non conta como crise sostida." },
    condiciones_no_fijadas: { es: "Las condiciones exactas de destitución no están fijadas: no se habilita.", gl: "As condicións exactas de destitución non están fixadas: non se habilita." },
    ventanas_insuficientes: { es: "Faltan ventanas completas de recuperación (mínimo dos de 26 semanas).", gl: "Faltan ventás completas de recuperación (mínimo dúas de 26 semanas)." },
    sin_saneamiento: { es: "No hay proceso de saneamiento en curso.", gl: "Non hai proceso de saneamento en curso." },
    sin_propuesta: { es: "No hay propuesta de destitución pendiente.", gl: "Non hai proposta de destitución pendente." },
    propuesta_existente: { es: "Ya hay una propuesta de destitución.", gl: "Xa hai unha proposta de destitución." },
    confirmacion_requerida: { es: "Hace falta confirmación expresa.", gl: "Fai falta confirmación expresa." },
    solo_avanzada: { es: "Las elecciones solo existen en dificultad avanzada.", gl: "As eleccións só existen en dificultade avanzada." },
    calendario_no_aprobado: { es: "Esa fecha no está en el calendario aprobado de elecciones.", gl: "Esa data non está no calendario aprobado de eleccións." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const no = c => ({ codigo: c, mensaje: (MENSAJES[c] || E().MENSAJES[c] || MENSAJES.carga_invalida).es });
  const idOk = v => typeof v === "string" && RE_ID.test(v);
  const rep = e => e.reputaciones, hay = e => esObj(e.reputaciones) && e.reputaciones.v === 1;
  const fecha = e => e.calendario.gameDate;

  // ---------- Evaluación (pura y reproducible) ----------
  const red = (num, den) => Math.floor((2 * num + den) / (2 * den));   // redondeo al más cercano, mitades hacia arriba
  const valOk = v => v === null || (ENT(v) && v >= 0 && v <= 100);
  function evaluar(componentes, opc) {
    const susp = !!(opc && opc.suspensionResponsable), res = {}; let num = 0, den = 0;
    for (const c of Object.keys(PESOS)) {
      const entrada = (componentes || {})[c] || {}, subs = {}; let n = 0, d = 0;
      for (const [s, w] of Object.entries(RUBRICA[c])) {
        const dato = entrada[s] || { valor: null, bruto: null }; let v = dato.valor;
        const excl = c === "organizacion" && s === "coordinacion" && susp;     // no desfilar por suspensión responsable no es fracaso
        if (excl) v = null;
        subs[s] = { valor: v, bruto: dato.bruto === undefined ? null : dato.bruto, peso: w, aplica: v !== null, motivo: excl ? "suspension_responsable" : v === null ? "sin_datos" : null };
        if (v !== null) { n += w * v * 100; d += w; }
      }
      res[c] = { aplica: d > 0, centesimas: d > 0 ? red(n, d) : null, peso: PESOS[c], subs };
      if (d > 0) { num += PESOS[c] * res[c].centesimas; den += PESOS[c]; }
    }
    return { componentes: res, global: den > 0 ? red(num, den) : null, parcial: Object.values(res).some(x => !x.aplica) || Object.values(res).some(x => Object.values(x.subs).some(s => !s.aplica)) };
  }
  const normaliza = (comp) => { if (!esObj(comp)) return null; const out = {}; for (const c of Object.keys(comp)) { if (!RUBRICA[c] || !esObj(comp[c])) return null; out[c] = {}; for (const s of Object.keys(comp[c])) { const d = comp[c][s]; if (!RUBRICA[c][s] || !esObj(d) || !valOk(d.valor === undefined ? null : d.valor) || (d.bruto !== undefined && d.bruto !== null && !ENT(d.bruto))) return null; out[c][s] = { valor: d.valor === undefined ? null : d.valor, bruto: d.bruto === undefined ? null : d.bruto }; } } return out; };
  function ejesOk(ej) { if (!esObj(ej)) return false; for (const k of Object.keys(ej)) { const x = ej[k]; if (!EJES.includes(k) || !esObj(x) || !ENT(x.valor) || x.valor < 0 || x.valor > 100 || !Array.isArray(x.desglose) || !x.desglose.length || x.desglose.length > 30 || !x.desglose.every(p => esObj(p) && idOk(p.concepto) && ENT(p.puntos)) || x.desglose.reduce((a, p) => a + p.puntos, 0) !== x.valor) return false; } return true; }

  const base = e => (!hay(e) ? no("reputacion_no_iniciada") : rep(e).final ? no("carrera_terminada") : null);
  const nuevaRec = () => ({ estado: "normal", semanasCrisis: 0, ventanasCompletas: 0, semanasTotal: 0, avisos: [], propuesta: null, plan: null });
  const COMANDOS = {
    "iniciar-reputacion": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c) => hay(e) ? no("reputacion_iniciada") : esObj(c) && ["normal", "avanzada"].includes(c.dificultad) ? null : no("dificultad_invalida"),
      calcular: (b, c) => { b.reputaciones = { v: 1, dificultad: c.dificultad, ejes: { confianza: null, solvencia: null, reconocimiento_cultural: null, capacidad_organizativa: null }, historial: [], suspensiones: {}, asambleas: {}, recuperacion: nuevaRec(), elecciones: [], final: null }; return { cambios: { reputaciones: b.reputaciones }, resultado: {} }; } },
    // Suspensión: queda registrada; no mueve ejes, ni crisis, ni dinero, acciones o XP
    "registrar-suspension": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!esObj(c) || !ENT(c.ejercicio) || c.ejercicio < 1 || !idOk(c.motivo) || typeof c.preparacionCorrecta !== "boolean") return no("carga_invalida"); return rep(e).suspensiones[c.ejercicio] ? no("suspension_ya_registrada") : null; },
      calcular: (b, c) => { rep(b).suspensiones[c.ejercicio] = { motivo: c.motivo, preparacionCorrecta: c.preparacionCorrecta, fecha: fecha(b), responsable: c.preparacionCorrecta === true }; return { cambios: { reputaciones: rep(b) }, resultado: { responsable: c.preparacionCorrecta } }; } },
    "evaluar-ejercicio": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!esObj(c) || !ENT(c.ejercicio) || c.ejercicio < 1) return no("ejercicio_invalido"); if (rep(e).historial.some(i => i.ejercicio === c.ejercicio)) return no("ejercicio_ya_evaluado");
        if (c.regla !== undefined && !idOk(c.regla)) return no("carga_invalida"); if (c.faltan !== undefined && (!Array.isArray(c.faltan) || c.faltan.length > 30 || c.faltan.some(x => typeof x !== "string" || x.length > 40 || !/^[a-z]+\.[a-z]+$/.test(x)))) return no("carga_invalida");
        const n = normaliza(c.componentes); if (!n) return no("metricas_invalidas"); if (c.ejes !== undefined && !ejesOk(c.ejes)) return no("ejes_invalidos");
        const s = rep(e).suspensiones[c.ejercicio], ev = evaluar(n, { suspensionResponsable: !!(s && s.responsable) }); return ev.global === null ? no("sin_datos_evaluables") : null; },
      calcular: (b, c) => { const R = rep(b), s = R.suspensiones[c.ejercicio], n = normaliza(c.componentes), ev = evaluar(n, { suspensionResponsable: !!(s && s.responsable) });
        if (c.ejes) for (const k of Object.keys(c.ejes)) R.ejes[k] = c.ejes[k].valor;
        R.historial.push({ ejercicio: c.ejercicio, fecha: fecha(b), dificultad: R.dificultad, global: ev.global, parcial: ev.parcial, suspensionResponsable: !!(s && s.responsable), reglaValoracion: c.regla || null, faltan: Array.isArray(c.faltan) ? c.faltan.slice() : [], componentes: ev.componentes, ejes: copia(R.ejes), desgloseEjes: c.ejes ? copia(c.ejes) : null });
        return { cambios: { reputaciones: R }, resultado: { global: ev.global, parcial: ev.parcial } }; } },
    "convocar-asamblea": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!esObj(c) || !ENT(c.ejercicio) || c.ejercicio < 1 || !Array.isArray(c.cargos) || !c.cargos.length || c.cargos.length > 12 || !Array.isArray(c.compromisos) || c.compromisos.length > 40) return no("asamblea_invalida"); if (rep(e).asambleas[c.ejercicio]) return no("asamblea_ya_convocada");
        const ids = new Set(); for (const g of c.cargos) { if (!esObj(g) || !idOk(g.id) || !Array.isArray(g.objetivos) || !g.objetivos.length || g.objetivos.length > 20) return no("asamblea_invalida"); for (const o of g.objetivos) { if (!esObj(o) || !idOk(o.id) || ids.has(o.id) || !idOk(o.metrica) || !ENT(o.umbral) || !RE_FECHA.test(o.plazo || "") || o.plazo <= fecha(e) || (o.recompensa !== undefined && o.recompensa !== null && !idOk(o.recompensa))) return no("asamblea_invalida"); ids.add(o.id); } }
        const cs = new Set(); for (const k of c.compromisos) { if (!esObj(k) || !idOk(k.id) || cs.has(k.id) || !ENT(k.importeCents) || k.importeCents < 0 || !idOk(k.concepto)) return no("asamblea_invalida"); cs.add(k.id); } return null; },
      calcular: (b, c) => { const R = rep(b); let bal = null; if (E() && b.libro) { const s = E().resumen(b); bal = { tesoreriaCents: s.tesoreria, libreCents: s.libre }; }
        R.asambleas[c.ejercicio] = { ejercicio: c.ejercicio, fecha: fecha(b), balance: bal, cargos: c.cargos.map(g => ({ id: g.id, objetivos: g.objetivos.map(o => ({ id: o.id, metrica: o.metrica, umbral: o.umbral, plazo: o.plazo, recompensa: o.recompensa === undefined ? null : o.recompensa, estado: "abierto", valor: null })) })), compromisos: c.compromisos.map(k => ({ id: k.id, concepto: k.concepto, importeCents: k.importeCents, pagado: false })) };
        return { cambios: { reputaciones: R }, resultado: {} }; } },
    "resolver-objetivo": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!esObj(c) || !ENT(c.ejercicio) || !idOk(c.id) || !ENT(c.valor)) return no("carga_invalida"); const A = rep(e).asambleas[c.ejercicio]; if (!A) return no("asamblea_inexistente"); const o = A.cargos.flatMap(g => g.objetivos).find(x => x.id === c.id); return !o ? no("objetivo_inexistente") : o.estado !== "abierto" ? no("objetivo_ya_resuelto") : null; },
      calcular: (b, c) => { const o = rep(b).asambleas[c.ejercicio].cargos.flatMap(g => g.objetivos).find(x => x.id === c.id); o.valor = c.valor; o.estado = c.valor >= o.umbral ? "cumplido" : "incumplido"; return { cambios: { reputaciones: rep(b) }, resultado: { estado: o.estado, recompensaPendiente: o.estado === "cumplido" && o.recompensa !== null } }; } },
    // Semanas observadas por el integrador; el reloj (09) las produce. Solo cuenta crisis sostenida real
    "registrar-semanas": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!esObj(c) || !ENT(c.semanas) || c.semanas < 1 || c.semanas > 52 || typeof c.enCrisis !== "boolean") return no("semanas_invalidas"); return c.enCrisis && c.causa !== undefined && NO_COMPUTABLES.includes(c.causa) ? no("causa_no_computable") : null; },
      calcular: (b, c) => { const Rc = rep(b).recuperacion; Rc.semanasTotal += c.semanas;
        if (!c.enCrisis) { if (Rc.estado !== "normal") Rc.avisos.push({ tipo: "recuperada", fecha: fecha(b), semanasCrisis: Rc.semanasCrisis }); Rc.estado = "normal"; Rc.semanasCrisis = 0; Rc.ventanasCompletas = 0; Rc.plan = null; Rc.propuesta = null; }
        else { if (Rc.estado === "normal") { Rc.estado = "advertencia"; Rc.avisos.push({ tipo: "advertencia", fecha: fecha(b) }); } Rc.semanasCrisis += c.semanas; Rc.ventanasCompletas = Math.floor(Rc.semanasCrisis / VENTANA);
          if (Rc.semanasCrisis >= VENTANA && Rc.estado === "advertencia") { Rc.estado = "saneamiento"; Rc.plan = { desde: fecha(b), ventana: VENTANA }; Rc.avisos.push({ tipo: "saneamiento", fecha: fecha(b) }); } }
        return { cambios: { reputaciones: rep(b) }, resultado: { estado: Rc.estado, ventanasCompletas: Rc.ventanasCompletas } }; } },
    "proponer-destitucion": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c, ctx) => { const r = base(e); if (r) return r; const Rc = rep(e).recuperacion; if (!(ctx && ctx.config && ctx.config.destitucionHabilitada === true)) return no("condiciones_no_fijadas"); if (Rc.propuesta) return no("propuesta_existente"); if (Rc.estado !== "saneamiento") return no("sin_saneamiento"); return Rc.ventanasCompletas >= VENTANAS_MIN ? null : no("ventanas_insuficientes"); },
      calcular: b => { rep(b).recuperacion.propuesta = { fecha: fecha(b) }; return { cambios: { reputaciones: rep(b) }, resultado: {} }; } },
    "anular-propuesta": { propietario: "evaluacion", escribe: ["reputaciones"], validar: e => base(e) || (rep(e).recuperacion.propuesta ? null : no("sin_propuesta")), calcular: b => { rep(b).recuperacion.propuesta = null; return { cambios: { reputaciones: rep(b) }, resultado: {} }; } },
    "confirmar-destitucion": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c) => { const r = base(e); if (r) return r; if (!rep(e).recuperacion.propuesta) return no("sin_propuesta"); return esObj(c) && c.confirmacion === true ? null : no("confirmacion_requerida"); },
      calcular: b => { rep(b).final = { tipo: "destitucion", fecha: fecha(b), ventanasCompletas: rep(b).recuperacion.ventanasCompletas }; return { cambios: { reputaciones: rep(b) }, resultado: {} }; } },
    // Elecciones: solo dificultad avanzada y fechas del calendario aprobado (que no está en el repositorio: se aporta por ctx)
    "registrar-elecciones": { propietario: "evaluacion", escribe: ["reputaciones"],
      validar: (e, c, ctx) => { const r = base(e); if (r) return r; if (rep(e).dificultad !== "avanzada") return no("solo_avanzada"); if (!esObj(c) || !RE_FECHA.test(c.fecha || "")) return no("carga_invalida"); return ctx && ctx.elecciones && Array.isArray(ctx.elecciones.fechas) && ctx.elecciones.fechas.includes(c.fecha) ? null : no("calendario_no_aprobado"); },
      calcular: (b, c) => { rep(b).elecciones.push({ fecha: c.fecha }); return { cambios: { reputaciones: rep(b) }, resultado: {} }; } }
  };
  // ---------- Lectura pura ----------
  const records = e => { const h = hay(e) ? rep(e).historial : []; if (!h.length) return null; const m = h.reduce((a, i) => (i.global > a.global ? i : a), h[0]); return { mejorGlobal: m.global, ejercicio: m.ejercicio, comoSeObtuvo: { parcial: m.parcial, componentes: Object.fromEntries(Object.entries(m.componentes).map(([k, v]) => [k, v.centesimas])) } }; };
  function tarjetaInforme(e, ejercicio) { if (!hay(e)) return null; const i = rep(e).historial.find(x => x.ejercicio === ejercicio); return i ? { tipo: "informe-gestion", ejercicio: i.ejercicio, dificultad: i.dificultad, global: i.global, parcial: i.parcial, componentes: Object.fromEntries(Object.entries(i.componentes).map(([k, v]) => [k, v.centesimas])) } : null; }
  function compararInformes(a, b) { if (!esObj(a) || !esObj(b) || a.tipo !== "informe-gestion" || b.tipo !== "informe-gestion") return null; const d = {}; for (const k of Object.keys(PESOS)) d[k] = a.componentes[k] === null || b.componentes[k] === null || a.componentes[k] === undefined || b.componentes[k] === undefined ? null : a.componentes[k] - b.componentes[k]; return { global: a.global - b.global, componentes: d }; }
  // Nueva carrera tras final: perfil/historial se conservan en `reputaciones.carrerasAnteriores` y el perfil exportable; la caja NO se hereda
  function nuevaCarrera(e, op) { if (!hay(e) || !rep(e).final) return null; const n = X().estadoNuevo(op); if (n.careerId === e.careerId) throw new Error("careerId debe ser distinto");
    const perfil = global.ManagerProgresion && e.progresion && e.progresion.v === 1 ? global.ManagerProgresion.exportarPerfil(e) : null;
    n.reputaciones = { v: 1, dificultad: rep(e).dificultad, ejes: { confianza: null, solvencia: null, reconocimiento_cultural: null, capacidad_organizativa: null }, historial: [], suspensiones: {}, asambleas: {}, recuperacion: nuevaRec(), elecciones: [], final: null,
      carrerasAnteriores: (rep(e).carrerasAnteriores || []).concat([{ careerId: e.careerId, final: copia(rep(e).final), informes: copia(rep(e).historial) }]) };
    return { estado: X().sellar(n), perfil }; }
  function problemas(e) {
    if (!hay(e)) return []; const R = rep(e), err = []; if (!["normal", "avanzada"].includes(R.dificultad)) err.push("dificultad");
    for (const k of EJES) if (!(R.ejes && (R.ejes[k] === null || (ENT(R.ejes[k]) && R.ejes[k] >= 0 && R.ejes[k] <= 100)))) err.push("eje " + k);
    let ant = 0; for (const i of R.historial) { if (!ENT(i.ejercicio) || i.ejercicio <= ant) err.push("historial desordenado"); ant = i.ejercicio; const ev = evaluar(Object.fromEntries(Object.entries(i.componentes).map(([c, v]) => [c, Object.fromEntries(Object.entries(v.subs).map(([s, d]) => [s, { valor: d.motivo === "suspension_responsable" ? d.valor : d.valor, bruto: d.bruto }]))])), { suspensionResponsable: i.suspensionResponsable }); if (ev.global !== i.global) err.push("informe " + i.ejercicio + " no reproducible"); }
    const Rc = R.recuperacion; if (!esObj(Rc) || !["normal", "advertencia", "saneamiento"].includes(Rc.estado) || !ENT(Rc.semanasCrisis) || Rc.semanasCrisis < 0 || Rc.ventanasCompletas !== Math.floor(Rc.semanasCrisis / VENTANA) || (Rc.propuesta && Rc.estado !== "saneamiento")) err.push("recuperación");
    if (R.final !== null && (!esObj(R.final) || R.final.tipo !== "destitucion" || (R.final.ventanasCompletas || 0) < VENTANAS_MIN)) err.push("final sin ventanas");
    for (const A of Object.values(R.asambleas)) if (A.compromisos.some(k => typeof k.pagado !== "boolean")) err.push("compromisos"); return err; }
  const REGISTRO = Object.freeze(Object.assign({}, (global.ManagerPlano || global.ManagerInstalaciones || {}).REGISTRO || {}, COMANDOS));
  global.ManagerReputacion = Object.freeze({ EJES, PESOS, RUBRICA, NO_COMPUTABLES, VENTANA, VENTANAS_MIN, MENSAJES, COMANDOS: Object.freeze(COMANDOS), REGISTRO, evaluar, records, tarjetaInforme, compararInformes, nuevaCarrera, problemas });
})(typeof window !== "undefined" ? window : globalThis);
