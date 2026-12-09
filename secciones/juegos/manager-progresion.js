/* Cofradía Manager V3 · logros y niveles (CMV3-06). Sin DOM. Pasa por ManagerContratos; propietario «progresion».
 * Aprobado expresamente (§14): rarezas 40/30/20/10 con premios 100/250/500/2.500 € y XP 25/60/150/400 (46.500 € y 9.800 XP); 100 niveles con XP acumulada
 * 100(n−1)+5(n−1)(n−2)/2 y once premios de nivel (17.950 €). Total de progresión 64.450 € (ámbito «recompensa», nunca ingreso ordinario).
 * NO recuperado: nombres y condiciones originales ACH_001–ACH_100. El catálogo es dato (ctx.catalogoLogros); un logro sin condición completa no se evalúa ni paga.
 * Ámbito del premio (original sin recuperar): propuesta conservadora = una vez por carrera, sin herencia de dinero; el perfil solo guarda reconocimientos.
 * La XP solo entra por fuentes con id único y autorizadas por configuración (ctx.config.fuentesXp) o por logros: no se regala XP para tapar el hueco hasta el nivel 100. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, E = () => global.ManagerEconomia;
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n);
  const RE_ACH = /^ACH_(\d{3})$/, RE_FUENTE = /^[a-z][a-z0-9_:-]{1,59}$/;
  const RAREZAS = Object.freeze({ comun: { cantidad: 40, premio: 10000, xp: 25 }, raro: { cantidad: 30, premio: 25000, xp: 60 }, epico: { cantidad: 20, premio: 50000, xp: 150 }, legendario: { cantidad: 10, premio: 250000, xp: 400 } });
  const PREMIOS_NIVEL = Object.freeze({ 5: 15000, 10: 30000, 20: 50000, 30: 75000, 40: 100000, 50: 125000, 60: 150000, 70: 200000, 80: 250000, 90: 300000, 100: 500000 });
  const NIVEL_MAX = 100, MOMENTOS = Object.freeze(["entrega", "cierre", "acto", "hito"]);
  const MENSAJES = Object.freeze({
    fuente_xp_no_autorizada: { es: "Esa fuente de experiencia no está autorizada.", gl: "Esa fonte de experiencia non está autorizada." },
    xp_invalida: { es: "La cantidad de experiencia no es válida.", gl: "A cantidade de experiencia non é válida." },
    fuente_duplicada: { es: "Esa fuente de experiencia ya se contó.", gl: "Esa fonte de experiencia xa se contou." },
    momento_invalido: { es: "Momento de evaluación no válido.", gl: "Momento de avaliación non válido." },
    sin_hitos_nuevos: { es: "No hay hitos nuevos que registrar.", gl: "Non hai fitos novos que rexistrar." },
    catalogo_logros_ausente: { es: "No hay catálogo de logros para evaluar.", gl: "Non hai catálogo de logros para avaliar." },
    perfil_invalido: { es: "El perfil no es válido.", gl: "O perfil non é válido." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const msg = (c, i) => (MENSAJES[c] || (E() && E().MENSAJES[c]) || MENSAJES.carga_invalida)[i === "gl" ? "gl" : "es"];
  const no = c => ({ codigo: c, mensaje: msg(c, "es") });
  const achOk = i => typeof i === "string" && RE_ACH.test(i) && Number(i.slice(4)) >= 1 && Number(i.slice(4)) <= 100;
  const vacia = () => ({ v: 1, xp: 0, nivel: 1, xpFuentes: {}, premiosNivel: {}, logros: {}, reconocimientos: {} });
  const prog = e => Object.assign(vacia(), e.progresion);

  // ---------- Niveles ----------
  const xpNivel = n => 100 * (n - 1) + (5 * (n - 1) * (n - 2)) / 2;   // (n−1)(n−2) es par: entero
  const nivelDe = xp => { let n = 1; while (n < NIVEL_MAX && xp >= xpNivel(n + 1)) n++; return n; };
  const tablaNiveles = () => Array.from({ length: NIVEL_MAX }, (_, i) => ({ nivel: i + 1, xpTotal: xpNivel(i + 1), premio: PREMIOS_NIVEL[i + 1] || 0 }));
  const sumaPremiosLogros = () => Object.values(RAREZAS).reduce((s, r) => s + r.cantidad * r.premio, 0), sumaXpLogros = () => Object.values(RAREZAS).reduce((s, r) => s + r.cantidad * r.xp, 0);
  const sumaPremiosNiveles = () => Object.values(PREMIOS_NIVEL).reduce((s, v) => s + v, 0);
  function auditarXp() { const logros = sumaXpLogros(), necesario = xpNivel(NIVEL_MAX); return { xpLogros: logros, xpNivel100: necesario, faltan: necesario - logros, nivel100Alcanzable: false, motivo: "faltan fuentes de XP recurrentes sin definir; no se inventan logros ni se regala XP" }; }

  // ---------- Condiciones de logros como datos (sin eval) ----------
  function condicionValida(c, prof) {
    prof = prof || 0; if (prof > 6 || !esObj(c)) return false; const k = Object.keys(c); if (k.length !== 1) return false;
    if (k[0] === "all" || k[0] === "any") return Array.isArray(c[k[0]]) && c[k[0]].length > 0 && c[k[0]].length <= 20 && c[k[0]].every(x => condicionValida(x, prof + 1));
    if (k[0] === "metrica") return esObj(c.metrica) && typeof c.metrica.clave === "string" && RE_FUENTE.test(c.metrica.clave) && ENT(c.metrica.min) && c.metrica.min >= 1;
    return false;
  }
  function evaluarCond(c, m) {   // true / false / null (dato desconocido: no se cumple)
    const k = Object.keys(c)[0];
    if (k === "metrica") { const v = m && m[c.metrica.clave]; return ENT(v) ? v >= c.metrica.min : null; }
    let u = false;
    if (k === "all") { for (const x of c.all) { const v = evaluarCond(x, m); if (v === false) return false; if (v === null) u = true; } return u ? null : true; }
    for (const x of c.any) { const v = evaluarCond(x, m); if (v === true) return true; if (v === null) u = true; } return u ? null : false;
  }
  function avanceCond(c, m) {   // 0–10000 puntos básicos, sin cobro; desconocido cuenta 0
    const k = Object.keys(c)[0];
    if (k === "metrica") { const v = m && m[c.metrica.clave]; return ENT(v) && v > 0 ? Math.min(10000, Math.trunc(v * 10000 / c.metrica.min)) : 0; }
    const hs = c[k].map(x => avanceCond(x, m)); return k === "all" ? Math.min(...hs) : Math.max(...hs);
  }
  // Qué falta para que una entrada del catálogo se pueda evaluar (vacío = completa y coherente con las recompensas aprobadas)
  function faltantes(a) {
    const f = [];
    if (!esObj(a)) return ["entrada"]; if (typeof a.id !== "string" || !RE_ACH.test(a.id) || Number(a.id.slice(4)) < 1 || Number(a.id.slice(4)) > 100) f.push("id");
    for (const k of ["name", "description"]) if (!esObj(a[k]) || !a[k].es || !a[k].gl) f.push(k);
    if (!RAREZAS[a.rarity]) f.push("rarity"); else { if (a.reward_cents !== RAREZAS[a.rarity].premio) f.push("reward_cents"); if (a.xp !== RAREZAS[a.rarity].xp) f.push("xp"); }
    if (a.condition === null || a.condition === undefined || !condicionValida(a.condition)) f.push("condition");
    if (!MOMENTOS.includes(a.evaluation_moment)) f.push("evaluation_moment");
    for (const k of ["unlock_scope", "reward_scope", "icon", "test_positive", "test_negative", "test_persistence", "test_duplicate"]) if (typeof a[k] !== "string" || !a[k]) f.push(k);
    if (!Array.isArray(a.requires) || a.requires.some(r => typeof r !== "string" || !RE_ACH.test(r) || r === a.id)) f.push("requires");
    return Array.from(new Set(f));
  }
  function validarCatalogoLogros(cat) {
    const ent = cat && Array.isArray(cat.entries) ? cat.entries : [], problemas = [], ids = new Set(), cuenta = {}; let completas = 0;
    for (const a of ent) { if (esObj(a) && ids.has(a.id)) problemas.push("id duplicado " + a.id); ids.add(a && a.id); if (!faltantes(a).length) { completas++; cuenta[a.rarity] = (cuenta[a.rarity] || 0) + 1; } }
    for (const [r, v] of Object.entries(cuenta)) if (v > RAREZAS[r].cantidad) problemas.push("más logros " + r + " que los aprobados");
    const req = {}; for (const a of ent) if (esObj(a) && Array.isArray(a.requires)) req[a.id] = a.requires;
    const estado = {}; const dfs = id => { if (estado[id] === 2) return false; if (estado[id] === 1) return true; estado[id] = 1; for (const r of req[id] || []) if (dfs(r)) return true; estado[id] = 2; return false; };
    for (const id of Object.keys(req)) if (dfs(id)) { problemas.push("requisitos circulares en " + id); break; }
    for (const [id, rs] of Object.entries(req)) for (const r of rs) if (!ids.has(r)) problemas.push(id + " depende de " + r + " que no está en el catálogo");
    return { completo: problemas.length === 0 && ent.length === 100 && completas === 100 && Object.entries(RAREZAS).every(([r, v]) => cuenta[r] === v.cantidad), completas, total: ent.length, esperado: 100, problemas };
  }
  function objetivosDestacados(e, cat, m, n) {
    const P = prog(e), r = [];
    for (const a of (cat && cat.entries) || []) if (!faltantes(a).length && !P.logros[a.id]) r.push({ id: a.id, avanceBps: avanceCond(a.condition, m), nombre: a.name });
    return r.sort((x, y) => y.avanceBps - x.avanceBps || (x.id < y.id ? -1 : 1)).slice(0, n === undefined ? 3 : n);
  }
  const exportarPerfil = e => { const P = prog(e); return { v: 1, nivel: P.nivel, logros: Object.keys(P.logros).concat(Object.keys(P.reconocimientos)).filter((x, i, a) => a.indexOf(x) === i).sort() }; };   // sin dinero ni nombres
  function tarjetaResultados(e) {   // comparación manual: sin nombres reales ni garantía anti trampas
    const P = prog(e), cuerpo = "CMV3|n" + P.nivel + "|x" + P.xp + "|l" + Object.keys(P.logros).length; let h = 5381; for (let i = 0; i < cuerpo.length; i++) h = (Math.imul(h, 33) + cuerpo.charCodeAt(i)) >>> 0;
    return { codigo: cuerpo + "|" + h.toString(16), aviso: "Tarjeta informativa: no está protegida contra trampas." };
  }

  // ---------- Núcleo: XP y niveles en orden, un premio por nivel ----------
  function conceder(P, fuenteId, cantidad, movs, c) {
    P.xpFuentes[fuenteId] = cantidad; P.xp += cantidad; const subidos = [];
    while (P.nivel < NIVEL_MAX && P.xp >= xpNivel(P.nivel + 1)) {
      P.nivel++; subidos.push(P.nivel); const premio = PREMIOS_NIVEL[P.nivel];
      if (premio && !(P.nivel in P.premiosNivel)) { P.premiosNivel[P.nivel] = premio;
        movs.push(Object.assign({ fondo: E().fondoDe(c), importe: premio }, E().meta({ ambito: "recompensa", categoria: "premio-nivel", proyecto: "nivel:" + P.nivel, conceptoEs: "Premio por alcanzar el nivel " + P.nivel, conceptoGl: "Premio por alcanzar o nivel " + P.nivel }))); }
    }
    return subidos;
  }
  const fondoOk = (e, c) => Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c));
  // D8: hitos adaptados (sin rareza, premio ni XP). Métricas derivadas de lo ya registrado; los indicadores solo cuentan con efecto recibido (bonus > 0).
  function metricasHitos(e, ctx) {
    const m = { compras: e.inventario.filter(b => typeof b.articuloId === "string").length, caja_eur: e.cofrades && Array.isArray(e.cofrades.historial) && e.cofrades.historial.length >= 1 ? Math.trunc(((e.libro && e.libro.fondos && e.libro.fondos.caja) || 0) / 100) : 0 };   // las reservas solo se reconocen tras cerrar un ejercicio, no por el saldo inicial
    if (global.ManagerIndicadores) { const ind = global.ManagerIndicadores.calcular(e, ctx); for (const id of global.ManagerIndicadores.IDS) m["ind_" + id] = ind[id].bonus > 0 ? ind[id].valor : 0; }
    return m;
  }
  function hitosNuevos(e, ctx) {
    const B = ctx && ctx.hitos && Array.isArray(ctx.hitos.items) ? ctx.hitos.items : [], P = prog(e), m = metricasHitos(e, ctx), ban = e.eventos && e.eventos.banderas ? e.eventos.banderas : {};
    return B.filter(h => h.evaluable === true && h.condicion && !(P.hitos && P.hitos[h.id]) && (h.condicion.bandera ? ban[h.condicion.bandera] === true : ENT(m[h.condicion.metrica]) && m[h.condicion.metrica] >= h.condicion.min)).map(h => h.id);
  }
  function estadoHitos(e, ctx) {
    const B = ctx && ctx.hitos && Array.isArray(ctx.hitos.items) ? ctx.hitos.items : [], P = prog(e), m = metricasHitos(e, ctx);
    return B.map(h => ({ id: h.id, nombre: h.nombre, evaluable: h.evaluable === true, motivo: h.motivo || null, logrado: !!(P.hitos && P.hitos[h.id]), fecha: P.hitos && P.hitos[h.id] ? P.hitos[h.id].fecha : null, avanceBps: h.condicion && h.condicion.metrica && ENT(m[h.condicion.metrica]) ? Math.min(10000, Math.trunc(m[h.condicion.metrica] * 10000 / h.condicion.min)) : null }));
  }
  const COMANDOS = {
    "registrar-hitos": { propietario: "progresion", escribe: ["progresion"],
      validar: (e, c, ctx) => (hitosNuevos(e, ctx).length ? null : no("sin_hitos_nuevos")),
      calcular: (b, c, api, ctx) => { const P = prog(b), ids = hitosNuevos(b, ctx); P.hitos = Object.assign({}, P.hitos); for (const id of ids) P.hitos[id] = { fecha: b.calendario.gameDate }; return { cambios: { progresion: P }, resultado: { nuevos: ids } }; } },
    "otorgar-xp": { propietario: "progresion", escribe: ["progresion"],   // fuentes distintas de los logros: solo las autorizadas por configuración, con id único y tope por evento
      validar: (e, c, ctx) => { if (!esObj(c) || typeof c.fuenteId !== "string" || !RE_FUENTE.test(c.fuenteId) || typeof c.tipo !== "string") return no("carga_invalida");
        const f = ctx && ctx.config && esObj(ctx.config.fuentesXp) ? ctx.config.fuentesXp[c.tipo] : null; if (!esObj(f) || !ENT(f.max) || f.max < 1) return no("fuente_xp_no_autorizada");
        if (!ENT(c.cantidad) || c.cantidad < 1 || c.cantidad > f.max) return no("xp_invalida"); if (c.fuenteId in prog(e).xpFuentes) return no("fuente_duplicada"); return fondoOk(e, c) ? null : no("fondo_inexistente"); },
      calcular: (b, c) => { const P = prog(b), movs = [], antes = P.nivel, subidos = conceder(P, c.fuenteId, c.cantidad, movs, c); return { cambios: { progresion: P }, movimientos: movs, resultado: { xp: P.xp, nivel: P.nivel, desde: antes, subidos, premios: movs.reduce((s, m) => s + m.importe, 0) } }; } },
    "evaluar-logros": { propietario: "progresion", escribe: ["progresion"],   // al completar la operación relevante; nunca por render
      validar: (e, c, ctx) => { if (!esObj(c) || !MOMENTOS.includes(c.momento)) return no("momento_invalido"); if (!ctx || !esObj(ctx.catalogoLogros) || !Array.isArray(ctx.catalogoLogros.entries)) return no("catalogo_logros_ausente"); return fondoOk(e, c) ? null : no("fondo_inexistente"); },
      calcular: (b, c, api, ctx) => { const P = prog(b), movs = [], otorgados = [], niveles = []; let sinCondicion = 0, desconocidos = 0;
        const entradas = ctx.catalogoLogros.entries.filter(a => esObj(a)).slice().sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
        for (const a of entradas) {
          if (faltantes(a).length) { if (RE_ACH.test(a.id || "")) sinCondicion++; continue; }   // sin condición exacta no se evalúa ni se paga
          if (a.evaluation_moment !== c.momento || P.logros[a.id]) continue; if (a.requires.some(r => !P.logros[r])) continue;
          const v = evaluarCond(a.condition, ctx.metricas || {}); if (v === null) { desconocidos++; continue; } if (v !== true) continue;
          P.logros[a.id] = { rareza: a.rarity, premio: RAREZAS[a.rarity].premio, xp: RAREZAS[a.rarity].xp, fecha: b.calendario.gameDate }; otorgados.push(a.id);
          movs.push(Object.assign({ fondo: E().fondoDe(c), importe: RAREZAS[a.rarity].premio }, E().meta({ ambito: "recompensa", categoria: "premio-logro", proyecto: a.id.toLowerCase(), conceptoEs: "Logro " + a.id, conceptoGl: "Logro " + a.id })));
          for (const n of conceder(P, "logro:" + a.id.toLowerCase(), RAREZAS[a.rarity].xp, movs, c)) niveles.push(n);
        }
        return { cambios: otorgados.length ? { progresion: P } : {}, movimientos: movs, resultado: { otorgados, niveles, sinCondicion, desconocidos, xp: P.xp, nivel: P.nivel } }; } },
    "importar-perfil": { propietario: "progresion", escribe: ["progresion"],   // reconocimiento persistente: no cobra, no da XP ni marca logros de la carrera
      validar: (e, c) => { if (!esObj(c) || !esObj(c.perfil) || c.perfil.v !== 1 || !Array.isArray(c.perfil.logros) || c.perfil.logros.length > 100) return no("perfil_invalido");
        return c.perfil.logros.every(achOk) ? null : no("perfil_invalido"); },
      calcular: (b, c) => { const P = prog(b); let nuevos = 0; for (const i of c.perfil.logros) if (!P.reconocimientos[i]) { P.reconocimientos[i] = true; nuevos++; } return { cambios: nuevos ? { progresion: P } : {}, resultado: { nuevos } }; } }
  };

  function problemas(e) {
    const err = [], P = e.progresion; if (!esObj(P) || P.v !== 1) return ["versión"];
    for (const k of ["xpFuentes", "premiosNivel", "logros", "reconocimientos"]) if (!esObj(P[k])) err.push(k); if (err.length) return err;
    if (!ENT(P.xp) || P.xp < 0 || !ENT(P.nivel)) return ["xp o nivel"];
    let suma = 0; for (const [k, v] of Object.entries(P.xpFuentes)) { if (!RE_FUENTE.test(k) || !ENT(v) || v < 1) { err.push("fuente de XP " + k); break; } suma += v; }
    if (suma !== P.xp) err.push("la experiencia no coincide con la suma de sus fuentes (duplicada o alterada)"); if (P.nivel !== nivelDe(P.xp)) err.push("el nivel no corresponde a la experiencia");
    for (const n of Object.keys(PREMIOS_NIVEL)) { const t = Number(n); if (t <= P.nivel ? P.premiosNivel[t] !== PREMIOS_NIVEL[t] : t in P.premiosNivel) err.push("premio del nivel " + t); }
    for (const k of Object.keys(P.premiosNivel)) if (!(k in PREMIOS_NIVEL)) err.push("premio de nivel inexistente " + k);
    const cuenta = {}; let xpLogros = 0;
    for (const [id, l] of Object.entries(P.logros)) {
      if (!achOk(id) || !esObj(l) || !RAREZAS[l.rareza] || l.premio !== RAREZAS[l.rareza].premio || l.xp !== RAREZAS[l.rareza].xp) { err.push("logro " + id + " no válido"); continue; }
      cuenta[l.rareza] = (cuenta[l.rareza] || 0) + 1; if (P.xpFuentes["logro:" + id.toLowerCase()] !== l.xp) err.push("la experiencia del logro " + id + " no está contabilizada"); xpLogros += 1;
    }
    for (const [r, v] of Object.entries(cuenta)) if (v > RAREZAS[r].cantidad) err.push("más logros " + r + " que los aprobados");
    for (const k of Object.keys(P.xpFuentes)) if (k.startsWith("logro:") && !P.logros[k.slice(6).toUpperCase()]) err.push("experiencia de un logro no obtenido " + k);
    const porLogro = {}, porNivel = {};
    for (const m of e.libro.movimientos) { if (m.categoria === "premio-logro") porLogro[m.proyecto] = (porLogro[m.proyecto] || 0) + m.importe; if (m.categoria === "premio-nivel") porNivel[m.proyecto] = (porNivel[m.proyecto] || 0) + m.importe; }
    for (const [id, l] of Object.entries(P.logros)) if ((porLogro[id.toLowerCase()] || 0) !== l.premio) err.push("el premio del logro " + id + " no coincide con el libro");
    for (const k of Object.keys(porLogro)) if (!P.logros[k.toUpperCase()]) err.push("premio de logro en el libro sin logro " + k);
    for (const [n, v] of Object.entries(P.premiosNivel)) if ((porNivel["nivel:" + n] || 0) !== v) err.push("el premio del nivel " + n + " no coincide con el libro");
    for (const k of Object.keys(porNivel)) if (!(k.slice(6) in P.premiosNivel)) err.push("premio de nivel en el libro sin marcador " + k);
    for (const k of Object.keys(P.reconocimientos)) if (!achOk(k) || P.reconocimientos[k] !== true) err.push("reconocimiento " + k);
    return err;
  }
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerTienda ? global.ManagerTienda.REGISTRO : {}, COMANDOS));
  global.ManagerProgresion = Object.freeze({ hitosNuevos, estadoHitos, metricasHitos, RAREZAS, PREMIOS_NIVEL, NIVEL_MAX, MOMENTOS, MENSAJES, mensaje: msg, COMANDOS: Object.freeze(COMANDOS), REGISTRO, xpNivel, nivelDe, tablaNiveles, sumaPremiosLogros, sumaXpLogros, sumaPremiosNiveles, auditarXp,
    condicionValida, evaluarCond, avanceCond, faltantes, validarCatalogoLogros, objetivosDestacados, exportarPerfil, tarjetaResultados, problemas });
})(typeof window !== "undefined" ? window : globalThis);
