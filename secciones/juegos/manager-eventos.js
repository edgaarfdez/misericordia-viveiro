/* Cofradía Manager V3 · acontecimientos (CMV3-10). Sin DOM. Porción «eventos» (propietario «despachador»); costes y efectos pasan por movimientos, acciones y banderas.
 * El BANCO de 44 acontecimientos (8 iniciales, 24 inesperados, 8 contextuales, 4 extraordinarios) NO está recuperado: el motor solo trabaja con el banco que recibe en
 * ctx.eventos (datos que cumplen el contrato). No se inventan IDs ni se importan los 80 previos; las pruebas usan fixtures explícitos. estadoBanco() dice qué falta.
 * Reglas: requisitos tri-estado (desconocido ⇒ no elegible), ventana de fecha, cooldown en semanas, únicos, enlaces de exclusión, tope de inesperados importantes por temporada (2),
 * cuota semanal de avisos contextuales solo si se configura. Una opción por evento y operación; el evento se puede aplazar sin penalización.
 * Efectos diferidos: fecha y efecto único; sobreviven al cierre, al avance rápido y a guardar/cargar; el reloj los incluye en la cola de vencimientos (tipo evento-diferido).
 * Extraordinarias: hito verificado (fuente, año, confirmación) → separación mínima → caja, cofrades y organización; todos los parámetros vienen de config (si faltan, bloqueado).
 * Crónica Cofrade: plantillas locales ES/GL sobre hechos guardados; solo texto plano; sin personas reales ni noticias sobre entidades reales.
 * Sin resolver: banco original, efectos sobre confianza/cuotas/XP (de sus módulos), conservación patrimonial y participación para extraordinarias, imágenes. */
(function (global) {
  "use strict";
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/, RE_FECHA = /^\d{4}-\d{2}-\d{2}$/, RE_MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const E = () => global.ManagerEconomia, T = () => global.ManagerTienda, R = () => global.ManagerReloj;
  const CATEGORIAS = Object.freeze(["inicial", "inesperado", "contextual", "extraordinario"]);
  const ESPERADOS = Object.freeze({ inicial: 8, inesperado: 24, contextual: 8, extraordinario: 4 });
  const MAX_IMPORTANTES = 2, MAX_HIST = 200, MAX_APLAZO = 366;
  const MENSAJES = Object.freeze({
    eventos_no_iniciados: { es: "Los acontecimientos aún no están iniciados.", gl: "Os acontecementos aínda non están iniciados." },
    eventos_iniciados: { es: "Los acontecimientos ya están iniciados.", gl: "Os acontecementos xa están iniciados." },
    evento_desconocido: { es: "No existe ese acontecimiento en el banco.", gl: "Non existe ese acontecemento no banco." },
    evento_invalido: { es: "El acontecimiento no cumple el contrato de datos.", gl: "O acontecemento non cumpre o contrato de datos." },
    no_elegible: { es: "El acontecimiento no es elegible ahora.", gl: "O acontecemento non é elixible agora." },
    sin_candidatos: { es: "No hay candidatos aptos.", gl: "Non hai candidatos aptos." },
    problema_ya_elegido: { es: "El problema inicial ya está elegido.", gl: "O problema inicial xa está elixido." },
    evento_cerrado: { es: "El acontecimiento no está abierto.", gl: "O acontecemento non está aberto." },
    evento_aplazado: { es: "El acontecimiento está aplazado.", gl: "O acontecemento está aprazado." },
    opcion_invalida: { es: "La opción no existe en este acontecimiento.", gl: "A opción non existe neste acontecemento." },
    aplazo_invalido: { es: "Fecha de aplazamiento no válida.", gl: "Data de aprazamento non válida." },
    sin_diferidos: { es: "No hay efectos diferidos que aplicar hoy.", gl: "Non hai efectos diferidos que aplicar hoxe." },
    sin_hito_verificado: { es: "No hay un hito real verificado: no hay oferta extraordinaria.", gl: "Non hai un fito real verificado: non hai oferta extraordinaria." },
    fuera_de_anio: { es: "La oportunidad solo existe en el año del aniversario.", gl: "A oportunidade só existe no ano do aniversario." },
    parametros_pendientes: { es: "Faltan parámetros de las extraordinarias: bloqueado.", gl: "Faltan parámetros das extraordinarias: bloqueado." },
    separacion_insuficiente: { es: "Falta separación temporal desde la última extraordinaria.", gl: "Falta separación temporal desde a última extraordinaria." },
    capacidad_insuficiente: { es: "Caja, participación u organización insuficientes para la extraordinaria.", gl: "Caixa, participación ou organización insuficientes para a extraordinaria." },
    capacidad_desconocida: { es: "Se desconoce la participación u organización: no se ofrece.", gl: "Descóñecese a participación ou organización: non se ofrece." },
    invitacion_inexistente: { es: "No hay una invitación abierta para ese hito.", gl: "Non hai unha invitación aberta para ese fito." },
    invitacion_abierta: { es: "Ya hay una invitación para ese hito.", gl: "Xa hai unha invitación para ese fito." },
    acciones_insuficientes: { es: "No hay acciones suficientes.", gl: "Non hai accións suficientes." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const no = c => ({ codigo: c, mensaje: (MENSAJES[c] || E().MENSAJES[c] || MENSAJES.carga_invalida).es });
  const opOk = v => typeof v === "string" && /^[a-z][a-z0-9_-]{0,39}$/.test(v);
  const idOk = v => typeof v === "string" && RE_ID.test(v);
  const real = f => typeof f === "string" && RE_FECHA.test(f) && R().sumarDias(f, 0) === f;
  const anioDe = f => Number(f.slice(0, 4));
  const bil = o => esObj(o) && typeof o.es === "string" && o.es.length > 0 && o.es.length <= 160 && typeof o.gl === "string" && o.gl.length > 0 && o.gl.length <= 160;
  const vacia = () => ({ v: 1, indicadores: {}, programados: {}, abiertos: {}, usos: {}, temporadas: {}, avisos: {}, pendientes: {}, banderas: {}, problemaInicial: null, extraordinario: { ultimaAnio: null, invitaciones: {} }, historial: [] });
  const ev0 = e => Object.assign(vacia(), e.eventos);

  // ---------- Contrato de datos ----------
  const IND_IDS = ["memoria", "coordinacion", "seguridad", "comunicacion", "convivencia"];
  const efectoValido = x => esObj(x) && ((x.tipo === "dinero" && ENT(x.importe) && x.importe !== 0 && (x.importe > 0 ? E().CATEGORIAS.ordinario.ingreso : E().CATEGORIAS.ordinario.gasto).includes(x.categoria)) || (x.tipo === "acciones" && ENT(x.delta) && x.delta !== 0 && Math.abs(x.delta) <= 3) || (x.tipo === "bandera" && idOk(x.id) && (x.valor === undefined || typeof x.valor === "boolean")) || (x.tipo === "indicador" && IND_IDS.includes(x.id) && ENT(x.delta) && x.delta !== 0 && Math.abs(x.delta) <= 10) || (x.tipo === "programar" && idOk(x.id) && ENT(x.meses) && x.meses >= 1 && x.meses <= 24));
  const efectosValidos = a => Array.isArray(a) && a.length <= 8 && a.every(efectoValido);
  const costeValido = (c, cat) => ENT(c) && c >= 0 && (c === 0 || E().CATEGORIAS.ordinario.gasto.includes(cat));
  const opcionValida = o => esObj(o) && opOk(o.id) && bil(o.label) && costeValido(o.cost_cents, o.cost_category) && efectosValidos(o.effects) && Array.isArray(o.deferred) && o.deferred.length <= 4 && o.deferred.every(d => esObj(d) && ENT(d.semanas) && d.semanas >= 1 && d.semanas <= 520 && efectosValidos(d.effects) && d.effects.length > 0);
  // Campos que faltan o son inválidos (vacío = cumple el contrato)
  function faltantes(ev) {
    const f = []; if (!esObj(ev)) return ["evento"]; const m = (c, k) => { if (!c) f.push(k); };
    m(idOk(ev.id), "id"); m(CATEGORIAS.includes(ev.category), "category"); m(ev.requirements === null || ev.requirements === undefined ? false : T().requisitoValido(ev.requirements), "requirements"); m(esObj(ev.activation) && ["manual", "fecha", "estado"].includes(ev.activation.modo), "activation");
    m(esObj(ev.period) && RE_MD.test(ev.period.desde || "") && RE_MD.test(ev.period.hasta || ""), "period"); m(costeValido(ev.cost_cents, ev.cost_category), "cost_cents"); m(ENT(ev.actions) && ev.actions >= 0 && ev.actions <= 3, "actions");
    m(Array.isArray(ev.options) && ev.options.length >= 1 && ev.options.length <= 4 && ev.options.every(opcionValida) && new Set(ev.options.map(o => o.id)).size === ev.options.length, "options"); m(Array.isArray(ev.consequences), "consequences");
    m(esObj(ev.frequency) && typeof ev.frequency.importante === "boolean", "frequency"); m(ENT(ev.cooldown) && ev.cooldown >= 0, "cooldown"); m(typeof ev.unique === "boolean", "unique");
    m(Array.isArray(ev.links) && ev.links.length <= 10 && ev.links.every(l => esObj(l) && ["excluye", "requiere", "dispara"].includes(l.tipo) && idOk(l.id)), "links"); m(esObj(ev.persistence) && typeof ev.persistence.multianual === "boolean", "persistence");
    m(ev.conditions === undefined || (Array.isArray(ev.conditions) && ev.conditions.length <= 4 && ev.conditions.every(c => esObj(c) && idOk(c.id) && typeof c.valor === "boolean")), "conditions"); m(ev.weight === undefined || (ENT(ev.weight) && ev.weight >= 0 && ev.weight <= 100), "weight");
    m(bil(ev.name), "name"); m(bil(ev.description), "description"); m(typeof ev.asset_id === "string" && ev.asset_id.length > 0, "asset_id"); return f;
  }
  const banco = ctx => (ctx && esObj(ctx.eventos) && Array.isArray(ctx.eventos.items) ? ctx.eventos.items : []);
  const evento = (ctx, id) => banco(ctx).find(x => x && x.id === id) || null;
  // Qué hay recuperado del banco (los fixtures no cuentan como banco público)
  function estadoBanco(ctx) {
    const rec = { inicial: 0, inesperado: 0, contextual: 0, extraordinario: 0 }; for (const x of banco(ctx)) if (faltantes(x).length === 0 && x.fixture !== true && x.adaptado !== true) rec[x.category]++;
    const faltan = CATEGORIAS.filter(c => rec[c] !== ESPERADOS[c]); return { esperados: ESPERADOS, recuperados: rec, adaptados: banco(ctx).filter(x => x && x.adaptado === true && faltantes(x).length === 0).length, completo: faltan.length === 0, faltan };
  }

  // ---------- Elegibilidad ----------
  const MD = f => f.slice(5);
  const enVentana = (md, p) => (p.desde <= p.hasta ? md >= p.desde && md <= p.hasta : md >= p.desde || md <= p.hasta);   // admite ventanas que cruzan el fin de año
  function contexto(e, ctx) { const rec = new Set(e.inventario.filter(b => typeof b.articuloId === "string").map(b => b.articuloId)); return { nivel: e.progresion && ENT(e.progresion.nivel) ? e.progresion.nivel : null, cantidades: e.tienda && e.tienda.adquiridos ? e.tienda.adquiridos : {}, recibidos: rec, capacidad: ctx && ctx.capacidad, cofrades: e.cofrades && ENT(e.cofrades.total) ? e.cofrades.total : null }; }
  const esImportante = ev => ev.category === "inesperado" && ev.frequency.importante === true;
  function bloqueos(e, ev, ctx) {
    const b = [], S = ev0(e), hoy = e.calendario.gameDate; if (faltantes(ev).length) return [{ codigo: "evento_invalido", faltan: faltantes(ev) }];
    if (ev.category === "extraordinario") b.push({ codigo: "solo_por_hito" });
    if (S.abiertos[ev.id]) b.push({ codigo: "ya_abierto" });
    if (!enVentana(MD(hoy), ev.period)) b.push({ codigo: "fuera_de_ventana" });
    const r = T().evaluar(ev.requirements, contexto(e, ctx)); if (r === false) b.push({ codigo: "requisito_no_cumplido" }); else if (r === null) b.push({ codigo: "requisito_desconocido" });
    for (const c of ev.conditions || []) if ((S.banderas[c.id] === true) !== c.valor) b.push({ codigo: "condicion_no_cumplida", con: c.id });
    const u = S.usos[ev.id]; if (u) { if (ev.unique) b.push({ codigo: "unico_usado" }); else if ((Date.parse(hoy) - Date.parse(u.ultima)) / 86400000 < ev.cooldown * 7) b.push({ codigo: "cooldown" }); }
    if (esImportante(ev)) { const tope = ctx && ctx.config && ENT(ctx.config.importantesPorTemporada) && ctx.config.importantesPorTemporada >= 0 ? Math.min(ctx.config.importantesPorTemporada, MAX_IMPORTANTES) : MAX_IMPORTANTES; const t = S.temporadas[String(anioDe(hoy))]; if ((t ? t.importantes : 0) + Object.keys(S.abiertos).filter(k => { const o = evento(ctx, k); return o && esImportante(o); }).length >= tope) b.push({ codigo: "cupo_importantes" }); }
    if (ev.category === "contextual" && ctx && ctx.config && ENT(ctx.config.contextualesPorSemana)) { const sem = R().lunesDe(hoy); if ((S.avisos[sem] || 0) >= ctx.config.contextualesPorSemana) b.push({ codigo: "cupo_avisos" }); }
    for (const l of ev.links) { if (l.tipo === "excluye" && (S.abiertos[l.id] || (S.usos[l.id] && S.temporadas[String(anioDe(hoy))] && (S.temporadas[String(anioDe(hoy))].ids || []).includes(l.id)))) b.push({ codigo: "excluido_por_enlace", con: l.id }); if (l.tipo === "requiere" && !S.usos[l.id]) b.push({ codigo: "requiere_previo", con: l.id }); }
    return b;
  }
  const elegibles = (e, ctx, cat) => banco(ctx).filter(x => faltantes(x).length === 0 && (!cat || x.category === cat) && bloqueos(e, x, ctx).length === 0).map(x => x.id).sort();

  // ---------- Efectos ----------
  const metaDe = (ev, c, cat, nota) => E().meta({ ambito: "ordinario", categoria: cat, proyecto: "evento:" + ev, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl });
  // Aplica efectos a un borrador: devuelve movimientos y aplica acciones/banderas. null si no se puede (sin fondos o acciones)
  function aplicar(b, ev, efectos, c, libre) {
    const movs = []; let acc = b.acciones.disponibles, salida = 0;
    for (const x of efectos) { if (x.tipo === "dinero") { if (x.importe < 0) salida -= x.importe; movs.push(Object.assign({ fondo: E().fondoDe(c), importe: x.importe }, metaDe(ev, c, x.categoria))); } else if (x.tipo === "acciones") acc += x.delta; else if (x.tipo === "indicador") { const S = b.eventos; S.indicadores[x.id] = Math.max(-12, Math.min(12, (S.indicadores[x.id] || 0) + x.delta)); } else if (x.tipo === "programar") { const S = b.eventos, f = global.ManagerTienda.sumarMeses(b.calendario.gameDate, x.meses); if (!S.programados[x.id] && !S.abiertos[x.id]) S.programados[x.id] = { fecha: f, origen: ev }; } else b.eventos.banderas[x.id] = x.valor !== false; }
    if (acc < 0 || salida > libre) return null; b.acciones.disponibles = acc; return movs;
  }
  const guardarHist = (S, fila) => { S.historial.push(fila); if (S.historial.length > MAX_HIST) S.historial.splice(0, S.historial.length - MAX_HIST); };
  const debidos = (e, ctx) => { const S = ev0(e), hoy = e.calendario.gameDate; return Object.entries(S.programados).filter(([id, p]) => p.fecha <= hoy && !S.abiertos[id] && evento(ctx, id) && faltantes(evento(ctx, id)).length === 0).map(([id]) => id).sort(); };
  const candidatosSorteo = (e, ctx) => banco(ctx).filter(x => x && x.category === "contextual" && ENT(x.weight) && x.weight > 0 && faltantes(x).length === 0 && bloqueos(e, x, ctx).length === 0).sort((a, b) => (a.id < b.id ? -1 : 1));
  const COMANDOS = {
    "iniciar-eventos": { propietario: "despachador", escribe: ["eventos"], validar: e => ("v" in e.eventos ? no("eventos_iniciados") : null), calcular: b => { b.eventos = vacia(); return { cambios: { eventos: b.eventos }, resultado: {} }; } },
    "activar-evento": { propietario: "despachador", escribe: ["eventos"],
      validar: (e, c, ctx) => { if (!("v" in e.eventos)) return no("eventos_no_iniciados"); if (!esObj(c) || !idOk(c.id)) return no("carga_invalida"); const ev = evento(ctx, c.id); if (!ev) return no("evento_desconocido"); if (faltantes(ev).length) return no("evento_invalido"); return bloqueos(e, ev, ctx).length ? no("no_elegible") : null; },
      calcular: (b, c, api, ctx) => { const S = b.eventos, ev = evento(ctx, c.id); S.abiertos[ev.id] = { desde: b.calendario.gameDate, aplazadoHasta: null };
        if (ev.category === "contextual") { const sem = R().lunesDe(b.calendario.gameDate); S.avisos[sem] = (S.avisos[sem] || 0) + 1; } guardarHist(S, { fecha: b.calendario.gameDate, tipo: "abierto", id: ev.id, revision: b.revision + 1 }); return { cambios: { eventos: S }, resultado: {} }; } },
    // El problema inicial se sortea entre candidatos aptos con el RNG guardado: misma semilla → misma selección; no se resortea al cargar
    "elegir-problema-inicial": { propietario: "despachador", escribe: ["eventos"],
      validar: (e, c, ctx) => { if (!("v" in e.eventos)) return no("eventos_no_iniciados"); if (e.eventos.problemaInicial) return no("problema_ya_elegido"); return candidatosIniciales(e, ctx).length ? null : no("sin_candidatos"); },
      calcular: (b, c, api, ctx) => { const cand = candidatosIniciales(b, ctx), id = cand[Math.min(cand.length - 1, Math.floor(api.rng() * cand.length))], S = b.eventos; S.problemaInicial = id; S.abiertos[id] = { desde: b.calendario.gameDate, aplazadoHasta: null }; guardarHist(S, { fecha: b.calendario.gameDate, tipo: "problema-inicial", id, revision: b.revision + 1 }); return { cambios: { eventos: S }, resultado: { id } }; } },
    // D7: abre los acontecimientos programados por una elección anterior cuya fecha ha llegado (cadenas); sin RNG
    "abrir-programados": { propietario: "despachador", escribe: ["eventos"],
      validar: (e, c, ctx) => { if (!("v" in e.eventos)) return no("eventos_no_iniciados"); return debidos(e, ctx).length ? null : no("sin_programados"); },
      calcular: (b, c, api, ctx) => { const S = b.eventos, ids = debidos(b, ctx); for (const id of ids) { S.abiertos[id] = { desde: b.calendario.gameDate, aplazadoHasta: null }; delete S.programados[id]; guardarHist(S, { fecha: b.calendario.gameDate, tipo: "abierto-programado", id, revision: b.revision + 1 }); } return { cambios: { eventos: S }, resultado: { abiertos: ids } }; } },
    // D7: sorteo determinista (RNG guardado) de una oportunidad entre las elegibles con peso; respeta el cupo semanal de avisos
    "sortear-evento": { propietario: "despachador", escribe: ["eventos"],
      validar: (e, c, ctx) => { if (!("v" in e.eventos)) return no("eventos_no_iniciados"); return candidatosSorteo(e, ctx).length ? null : no("sin_candidatos"); },
      calcular: (b, c, api, ctx) => { if (esObj(c) && typeof c.prob === "number" && api.rng() >= c.prob) return { cambios: { eventos: b.eventos }, resultado: { id: null } }; const cand = candidatosSorteo(b, ctx), tot = cand.reduce((s, x) => s + x.weight, 0); let r = api.rng() * tot, el = cand[cand.length - 1]; for (const x of cand) { if (r < x.weight) { el = x; break; } r -= x.weight; }
        const S = b.eventos, sem = R().lunesDe(b.calendario.gameDate); S.abiertos[el.id] = { desde: b.calendario.gameDate, aplazadoHasta: null }; S.avisos[sem] = (S.avisos[sem] || 0) + 1; guardarHist(S, { fecha: b.calendario.gameDate, tipo: "sorteado", id: el.id, revision: b.revision + 1 }); return { cambios: { eventos: S }, resultado: { id: el.id } }; } },
    "aplazar-evento": { propietario: "despachador", escribe: ["eventos"],   // aplazar no penaliza: sirve para no bloquear al jugador
      validar: (e, c) => { const S = ev0(e); if (!esObj(c) || !idOk(c.id)) return no("carga_invalida"); if (!S.abiertos[c.id]) return no("evento_cerrado"); if (!real(c.hasta) || c.hasta <= e.calendario.gameDate || (Date.parse(c.hasta) - Date.parse(e.calendario.gameDate)) / 86400000 > MAX_APLAZO) return no("aplazo_invalido"); return null; },
      calcular: (b, c) => { b.eventos.abiertos[c.id].aplazadoHasta = c.hasta; return { cambios: { eventos: b.eventos }, resultado: {} }; } },
    // Una sola opción por evento y operación; coste, acciones y efectos inmediatos en la misma transacción; los diferidos quedan guardados con su fecha
    "elegir-opcion": { propietario: ["despachador", "economia", "planificador"], escribe: ["eventos", "acciones"],
      validar: (e, c, ctx) => { const S = ev0(e); if (!("v" in e.eventos)) return no("eventos_no_iniciados"); if (!esObj(c) || !idOk(c.id) || !opOk(c.opcion) || !E().texto(c.conceptoEs, 80) || !E().texto(c.conceptoGl, 80)) return no("carga_invalida"); const a = S.abiertos[c.id]; if (!a) return no("evento_cerrado");
        if (a.aplazadoHasta && e.calendario.gameDate < a.aplazadoHasta) return no("evento_aplazado"); const ev = evento(ctx, c.id); if (!ev || faltantes(ev).length) return no("evento_invalido"); const o = ev.options.find(x => x.id === c.opcion); if (!o) return no("opcion_invalida");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente"); if (e.acciones.disponibles < ev.actions) return no("acciones_insuficientes");
        const gasto = ev.cost_cents + o.cost_cents + o.effects.filter(x => x.tipo === "dinero" && x.importe < 0).reduce((s, x) => s - x.importe, 0); if (E().resumen(e).libre < gasto) return no("caja_libre_insuficiente");
        const acc = e.acciones.disponibles - ev.actions + o.effects.filter(x => x.tipo === "acciones").reduce((s, x) => s + x.delta, 0); return acc < 0 ? no("acciones_insuficientes") : null; },
      calcular: (b, c, api, ctx) => { const S = b.eventos, ev = evento(ctx, c.id), o = ev.options.find(x => x.id === c.opcion), hoy = b.calendario.gameDate, movs = []; b.acciones.disponibles -= ev.actions;
        if (ev.cost_cents > 0) movs.push(Object.assign({ fondo: E().fondoDe(c), importe: -ev.cost_cents }, metaDe(ev.id, c, ev.cost_category))); if (o.cost_cents > 0) movs.push(Object.assign({ fondo: E().fondoDe(c), importe: -o.cost_cents }, metaDe(ev.id, c, o.cost_category)));
        const inm = aplicar(b, ev.id, o.effects, c, Infinity); movs.push(...inm);
        o.deferred.forEach((d, i) => { S.pendientes[ev.id + "#" + (S.usos[ev.id] ? S.usos[ev.id].n : 0) + "." + i] = { evento: ev.id, opcion: o.id, fechaAplicar: R().sumarDias(hoy, d.semanas * 7), efectos: copia(d.effects), estado: "pendiente", fechaAplicada: null }; });
        const u = S.usos[ev.id] || { n: 0, ultima: hoy, decisiones: [], neto: 0 }; u.n++; u.ultima = hoy; u.decisiones.push({ fecha: hoy, opcion: o.id }); if (u.decisiones.length > 50) u.decisiones.shift(); u.neto += movs.reduce((s, m) => s + m.importe, 0); S.usos[ev.id] = u;
        const año = String(anioDe(hoy)), t = S.temporadas[año] || { importantes: 0, ids: [] }; if (esImportante(ev)) t.importantes++; t.ids.push(ev.id); S.temporadas[año] = t; delete S.abiertos[ev.id]; guardarHist(S, { fecha: hoy, tipo: "decidido", id: ev.id, opcion: o.id, revision: b.revision + 1 });
        return { cambios: { eventos: S, acciones: b.acciones }, movimientos: movs, resultado: { opcion: o.id, diferidos: o.deferred.length } }; } },
    // Aplica UNA vez cada efecto diferido vencido (por fecha e id); sin fondos o acciones se rechaza todo y quedan pendientes (no se inventa crédito)
    "aplicar-diferidos": { propietario: ["despachador", "economia", "planificador"], escribe: ["eventos", "acciones"],
      validar: (e, c) => { const S = ev0(e); if (!("v" in e.eventos)) return no("eventos_no_iniciados"); const due = vencidos(S, e.calendario.gameDate); if (!due.length) return no("sin_diferidos"); const salida = due.reduce((s, [, p]) => s + p.efectos.filter(x => x.tipo === "dinero" && x.importe < 0).reduce((q, x) => q - x.importe, 0), 0);
        const acc = e.acciones.disponibles + due.reduce((s, [, p]) => s + p.efectos.filter(x => x.tipo === "acciones").reduce((q, x) => q + x.delta, 0), 0); if (!esObj(c) || !E().texto(c.conceptoEs, 80) || !E().texto(c.conceptoGl, 80)) return no("carga_invalida");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente"); if (E().resumen(e).libre < salida) return no("caja_libre_insuficiente"); return acc < 0 ? no("acciones_insuficientes") : null; },
      calcular: (b, c) => { const S = b.eventos, hoy = b.calendario.gameDate, movs = []; const due = vencidos(S, hoy);
        for (const [k, p] of due) { const m = aplicar(b, p.evento, p.efectos, c, Infinity); movs.push(...m); p.estado = "aplicado"; p.fechaAplicada = hoy; if (S.usos[p.evento]) S.usos[p.evento].neto += m.reduce((s, x) => s + x.importe, 0); guardarHist(S, { fecha: hoy, tipo: "efecto-aplicado", id: p.evento, opcion: p.opcion, revision: b.revision + 1 }); }
        return { cambios: { eventos: S, acciones: b.acciones }, movimientos: movs, resultado: { aplicados: due.length } }; } },
    "solicitar-extraordinaria": { propietario: "despachador", escribe: ["eventos"],
      validar: (e, c, ctx) => { const S = ev0(e); if (!("v" in e.eventos)) return no("eventos_no_iniciados"); if (!esObj(c) || !idOk(c.hito)) return no("carga_invalida"); const h = hito(ctx, c.hito); if (!h) return no("sin_hito_verificado"); if (S.extraordinario.invitaciones[c.hito]) return no("invitacion_abierta");
        const k = ctx && ctx.config && esObj(ctx.config.extraordinaria) ? ctx.config.extraordinaria : null; if (!k || !ENT(k.separacionTemporadas) || !ENT(k.cajaMinCents) || !ENT(k.cofradesMin) || !ENT(k.organizacionMin)) return no("parametros_pendientes");
        const ult = S.extraordinario.ultimaAnio; if (ult !== null && anioDe(e.calendario.gameDate) - ult < k.separacionTemporadas) return no("separacion_insuficiente");
        if (ENT(h.anio) && anioDe(e.calendario.gameDate) !== h.anio) return no("fuera_de_anio");
        const co = e.cofrades, org = co && esObj(co.grupos) && ENT(co.grupos.organizacion) ? co.grupos.organizacion : global.ManagerIndicadores ? global.ManagerIndicadores.calcular(e, ctx).coordinacion.valor : null;   // capacidad organizativa: grupo de organización o, si no se conoce, el indicador de coordinación (D5)
        if (!co || !ENT(co.total) || !ENT(org)) return no("capacidad_desconocida"); return E().resumen(e).libre >= k.cajaMinCents && co.total >= k.cofradesMin && org >= k.organizacionMin ? null : no("capacidad_insuficiente"); },
      calcular: (b, c, api, ctx) => { const S = b.eventos, h = hito(ctx, c.hito); S.extraordinario.invitaciones[h.id] = { estado: "ofrecida", ficticia: true, anio: h.anio, fecha: b.calendario.gameDate }; guardarHist(S, { fecha: b.calendario.gameDate, tipo: "invitacion", id: h.id, revision: b.revision + 1 }); return { cambios: { eventos: S }, resultado: { hito: h.id } }; } },
    // Rechazar no penaliza (no toca dinero, separación ni reputación); aceptar registra la preparación como otro proyecto, sin ingreso ni recompensa
    "responder-invitacion": { propietario: "despachador", escribe: ["eventos"],
      validar: (e, c) => { const S = ev0(e); if (!esObj(c) || !idOk(c.hito) || typeof c.aceptar !== "boolean") return no("carga_invalida"); const i = S.extraordinario.invitaciones[c.hito]; return i && i.estado === "ofrecida" ? null : no("invitacion_inexistente"); },
      calcular: (b, c) => { const S = b.eventos, i = S.extraordinario.invitaciones[c.hito]; i.estado = c.aceptar ? "aceptada" : "rechazada"; if (c.aceptar) S.extraordinario.ultimaAnio = anioDe(b.calendario.gameDate); guardarHist(S, { fecha: b.calendario.gameDate, tipo: c.aceptar ? "invitacion-aceptada" : "invitacion-rechazada", id: c.hito, revision: b.revision + 1 }); return { cambios: { eventos: S }, resultado: {} }; } }
  };
  function candidatosIniciales(e, ctx) { const libre = E().resumen(e).libre; return elegibles(e, ctx, "inicial").filter(id => evento(ctx, id).cost_cents <= libre); }
  const vencidos = (S, hoy) => Object.entries(S.pendientes).filter(([, p]) => p.estado === "pendiente" && p.fechaAplicar <= hoy).sort((a, b) => a[1].fechaAplicar < b[1].fechaAplicar ? -1 : a[1].fechaAplicar > b[1].fechaAplicar ? 1 : a[0] < b[0] ? -1 : 1);
  function hito(ctx, id) { const h = ctx && esObj(ctx.hitosReales) && Array.isArray(ctx.hitosReales.items) ? ctx.hitosReales.items.find(x => x && x.id === id) : null; return h && ENT(h.anio) && typeof h.fuente === "string" && h.fuente.length > 0 && h.confirmacion === "verificada" && bil(h.nombre) ? h : null; }

  // ---------- Crónica Cofrade: plantillas locales, solo texto plano, hechos persistidos ----------
  const limpio = s => String(s === undefined || s === null ? "" : s).replace(/<[^>]*>/g, "").replace(/[<>&"'`\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
  const PLANTILLAS = Object.freeze({
    abierto: { es: n => "Sobre la mesa de la Junta: " + n, gl: n => "Sobre a mesa da Xunta: " + n },
    "problema-inicial": { es: n => "Arranca la temporada con un asunto pendiente: " + n, gl: n => "Arrinca a tempada cun asunto pendente: " + n },
    decidido: { es: (n, o) => "La Junta resuelve «" + n + "» con la opción " + o, gl: (n, o) => "A Xunta resolve «" + n + "» coa opción " + o },
    "efecto-aplicado": { es: n => "Se notan las consecuencias de «" + n + "»", gl: n => "Nótanse as consecuencias de «" + n + "»" },
    invitacion: { es: n => "Invitación de la partida (ficticia) para el hito " + n, gl: n => "Invitación da partida (ficticia) para o fito " + n },
    "invitacion-aceptada": { es: n => "La Junta acepta la invitación ficticia del hito " + n, gl: n => "A Xunta acepta a invitación ficticia do fito " + n },
    "invitacion-rechazada": { es: n => "La Junta declina la invitación ficticia del hito " + n + "; sin consecuencias", gl: n => "A Xunta declina a invitación ficticia do fito " + n + "; sen consecuencias" }
  });
  function cronica(e, idioma, ctx, max) {
    const l = idioma === "gl" ? "gl" : "es", S = ev0(e), nombre = id => { const x = evento(ctx, id) || hito(ctx, id); return limpio(x && (x.name || x.nombre) ? (x.name || x.nombre)[l] : id); };
    const filas = S.historial.slice(-(ENT(max) && max > 0 ? max : MAX_HIST)).reverse().map(h => { const p = PLANTILLAS[h.tipo]; return { seccion: "en-esta-partida", fecha: h.fecha, titulo: limpio(nombre(h.id)), resumen: p ? limpio(p[l](nombre(h.id), limpio(h.opcion))) : "", decisiones: h.opcion ? [limpio(h.opcion)] : [], operacion: h.revision }; });
    return { idioma: l, enEstaPartida: filas, contextoHistorico: [] };   // el contexto histórico se separa y requiere fuente propia: no se genera
  }
  // Agrupa avisos por fecha para no saturar Inicio; el historial completo queda en la crónica
  function agruparAvisos(filas, max) { const g = {}; for (const f of filas) (g[f.fecha] || (g[f.fecha] = [])).push(f); return Object.keys(g).sort().reverse().slice(0, ENT(max) && max > 0 ? max : 3).map(f => ({ fecha: f, total: g[f].length, titulos: g[f].map(x => x.titulo) })); }

  function problemas(e) {
    const err = [], S = e.eventos; if (!esObj(S) || !("v" in S)) return err; if (S.v !== 1) return ["versión"]; for (const k of ["abiertos", "usos", "temporadas", "avisos", "pendientes", "banderas", "extraordinario"]) if (!esObj(S[k])) err.push(k); if (!Array.isArray(S.historial) || err.length) return err.concat(Array.isArray(S.historial) ? [] : ["historial"]);
    for (const [id, a] of Object.entries(S.abiertos)) if (!idOk(id) || !esObj(a) || !real(a.desde) || (a.aplazadoHasta !== null && !real(a.aplazadoHasta))) err.push("abierto " + id);
    for (const [id, u] of Object.entries(S.usos)) { if (!ENT(u.n) || u.n < 1 || !Array.isArray(u.decisiones) || u.decisiones.length > Math.min(u.n, 50) || !real(u.ultima) || !ENT(u.neto)) { err.push("uso " + id); continue; }
      const neto = e.libro.movimientos.filter(m => m.proyecto === "evento:" + id).reduce((s, m) => s + m.importe, 0); if (neto !== u.neto) err.push("lo movido por " + id + " no coincide con el libro"); }
    for (const [k, p] of Object.entries(S.pendientes)) { if (!esObj(p) || !["pendiente", "aplicado"].includes(p.estado) || !real(p.fechaAplicar) || !efectosValidos(p.efectos) || (p.estado === "aplicado") !== real(p.fechaAplicada || "")) err.push("diferido " + k); else if (p.estado === "pendiente" && p.fechaAplicada !== null) err.push("diferido " + k); }
    if (S.programados !== undefined) { if (!esObj(S.programados)) err.push("programados"); else for (const [id, p] of Object.entries(S.programados)) if (!idOk(id) || !esObj(p) || !real(p.fecha)) err.push("programado " + id); }
    if (S.indicadores !== undefined) { if (!esObj(S.indicadores)) err.push("indicadores"); else for (const [id, v] of Object.entries(S.indicadores)) if (!IND_IDS.includes(id) || !ENT(v) || Math.abs(v) > 12) err.push("indicador " + id); }
    for (const [id, i] of Object.entries(S.extraordinario.invitaciones)) if (i.ficticia !== true || !["ofrecida", "aceptada", "rechazada"].includes(i.estado)) err.push("invitación " + id);
    for (const [a, t] of Object.entries(S.temporadas)) if (!ENT(t.importantes) || t.importantes < 0 || t.importantes > t.ids.length) err.push("temporada " + a); return err;
  }
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerAgenda ? global.ManagerAgenda.REGISTRO : {}, COMANDOS));
  global.ManagerEventos = Object.freeze({ CATEGORIAS, ESPERADOS, MAX_IMPORTANTES, MENSAJES, COMANDOS: Object.freeze(COMANDOS), REGISTRO, faltantes, estadoBanco, bloqueos, elegibles, hito, cronica, agruparAvisos, vencidos, problemas });
})(typeof window !== "undefined" ? window : globalThis);
