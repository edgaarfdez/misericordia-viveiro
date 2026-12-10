/* Cofradía Manager V3 · cofrades y cuotas (CMV3-04). Sin DOM. Pasa por ManagerContratos; propietario «cofrades».
 * Población AGREGADA (sin personas ni datos personales): total, grupos por función que pueden solaparse, asignaciones por acto.
 * Cuota en céntimos enteros; porcentajes y tasas NO son dinero: la tasa se calcula con aritmética exacta (BigInt, base 1e-12) y el residuo fraccional
 * de personas se conserva entre cierres como cadena decimal. La fórmula es la de REFERENCIA de 02_ESPECIFICACIONES (no una decisión original recuperada).
 * Pendiente de otros kits: calendario/cierre automático de ejercicio (09), coste en acciones de las campañas, techo demográfico local y captación externa. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, E = () => global.ManagerEconomia;
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/;
  const FUNCIONES = Object.freeze(["activos", "llevadores", "hachones", "infancia", "organizacion", "grupoJoven"]);
  const GRUPOS = Object.freeze(FUNCIONES.concat(["noParticipantes"]));
  // Referencia §02/§40: configurable por ctx.config; marcada como no aprobada
  const CONFIG_REFERENCIA = Object.freeze({ estado: "referencia_no_aprobada", cuotaMinCents: 1000, cuotaMaxCents: 3000, actividadesMax: 4, campanasMax: 2, totalMax: 1000000 });
  const D = 10n ** 12n, DEN = D * 900n;   // tasa = num / DEN
  const MENSAJES = Object.freeze({
    poblacion_desconocida: { es: "Falta establecer la población total.", gl: "Falta establecer a poboación total." },
    ya_establecida: { es: "Ese dato ya está establecido.", gl: "Ese dato xa está establecido." },
    grupo_invalido: { es: "Un grupo no puede superar la población total.", gl: "Un grupo non pode superar a poboación total." },
    cuota_fuera_de_rango: { es: "La cuota debe estar dentro del rango permitido.", gl: "A cuota debe estar dentro do rango permitido." },
    cuota_desconocida: { es: "Aún no hay cuota establecida.", gl: "Aínda non hai cuota establecida." },
    sin_cambio: { es: "No hay ningún cambio que aplicar.", gl: "Non hai ningún cambio que aplicar." },
    ejercicio_ya_cobrado: { es: "Las cuotas de este ejercicio ya están cobradas.", gl: "As cuotas deste exercicio xa están cobradas." },
    ejercicio_no_cobrado: { es: "Hay que cobrar las cuotas del ejercicio antes de cerrarlo.", gl: "Hai que cobrar as cuotas do exercicio antes de pechalo." },
    ejercicio_incorrecto: { es: "El ejercicio indicado no es el vigente.", gl: "O exercicio indicado non é o vixente." },
    confianza_desconocida: { es: "Se desconoce la confianza de los cofrades.", gl: "Descóñecese a confianza dos cofrades." },
    actividad_no_completada: { es: "La actividad debe estar completada para contar.", gl: "A actividade debe estar completada para contar." },
    duplicada: { es: "Ya está registrada.", gl: "Xa está rexistrada." },
    campanas_maximas: { es: "Ya hay el máximo de campañas válidas en este ejercicio.", gl: "Xa hai o máximo de campañas válidas neste exercicio." },
    funcion_invalida: { es: "Función no válida para participar.", gl: "Función non válida para participar." },
    funcion_incompatible: { es: "Esa asignación superaría los cofrades disponibles en ese acto: nadie puede tener dos funciones a la vez.", gl: "Esa asignación superaría os cofrades dispoñibles nese acto: ninguén pode ter dúas funcións á vez." },
    funcion_sin_efectivos: { es: "La función no tiene suficientes cofrades.", gl: "A función non ten cofrades suficientes." },
    bajas_excesivas: { es: "No puede haber más bajas que cofrades.", gl: "Non pode haber máis baixas que cofrades." },
    identificador_invalido: { es: "Identificador no válido.", gl: "Identificador non válido." },
    importe_invalido: { es: "Valor no válido.", gl: "Valor non válido." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const msg = (c, i) => (MENSAJES[c] || (E() && E().MENSAJES[c]) || MENSAJES.carga_invalida)[i === "gl" ? "gl" : "es"];
  const no = c => ({ codigo: c, mensaje: msg(c, "es") });
  const cfg = ctx => Object.assign({}, CONFIG_REFERENCIA, (ctx && ctx.config) || {});
  const vacia = () => ({ v: 1, total: null, grupos: {}, cuota: { vigente: null, proxima: null, efectivaDesde: null, ultimoCobrado: null }, ejercicio: 1, confianza: null, residuo: "0",
    contadores: { altas: {}, bajas: {}, actividades: [], campanas: [] }, asignaciones: {}, cobros: {}, historial: [] });
  const cof = e => Object.assign(vacia(), e.cofrades);

  // ---------- Fórmula de referencia (exacta) ----------
  // q en céntimos (solo variable matemática: 2000 = 20 €), c confianza 0–100, a actividades 0–4, p campañas 0–2, N población.
  function calcularTasa(P) {
    const N = BigInt(P.N), d = BigInt(P.qCents - 2000);
    const efecto = d <= 0n ? -d * 30000000n : -(d * 90000000n + d * d * 60000n);                     // (20−q)·0,003 | −(q−20)·0,009 −(q−20)²·0,0006
    const bruta = 40000000000n + efecto + BigInt(P.c - 60) * 500000000n + BigInt(P.a) * 5000000000n + BigInt(P.p) * 15000000000n;   // 0,04 + efecto + (c−60)·0,0005 + a·0,005 + p·0,015
    let num;
    if (bruta > 0n) { const amort = 900n - (N > 300n ? N - 300n : 0n); num = bruta * (amort > 0n ? amort : 0n); }   // × max(0, 1 − max(0, N−300)/900); solo si positiva
    else num = bruta * 900n;                                                                                  // las tasas negativas no se amortiguan
    const tope = 150000000000n * 900n; if (num > tope) num = tope; if (num < -tope) num = -tope;               // ±0,15
    return { num, den: DEN };
  }
  // N' = max(0, N + trunc(N·tasa + residuo)); el residuo restante se conserva (cadena decimal, |r| < 1)
  function crecer(N, tasa, residuo) {
    const total = BigInt(N) * tasa.num + BigInt(residuo), k = total / tasa.den, r = total - k * tasa.den;
    const nuevo = BigInt(N) + k; const Nn = nuevo < 0n ? 0 : Number(nuevo);
    return { nuevo: Nn, delta: Nn - N, residuo: r.toString() };
  }
  function simular(P) {   // proyección determinista (no es el juego final): devuelve N por ejercicio
    let N = P.N, r = "0"; const serie = [N];
    for (let i = 0; i < P.anios; i++) { const t = calcularTasa({ N, c: P.c, qCents: P.qCents, a: P.a, p: P.p }), g = crecer(N, t, r); N = g.nuevo; r = g.residuo; serie.push(N); }
    return serie;
  }
  const previsionIngresos = (total, cuotaCents) => (ENT(total) && ENT(cuotaCents) && ENT(total * cuotaCents) ? total * cuotaCents : null);

  const idOk = v => typeof v === "string" && RE_ID.test(v);
  const efectivos = (c, f) => (ENT(c.grupos[f]) ? c.grupos[f] : null);
  const asignadosActo = (c, acto) => Object.values(c.asignaciones[acto] || {}).reduce((s, v) => s + v, 0);
  const sumaMap = m => Object.values(m).reduce((s, v) => s + v, 0);

  const COMANDOS = {
    "establecer-poblacion": { propietario: "cofrades", escribe: ["cofrades"],
      validar: (e, c, ctx) => { const o = cof(e); if (o.total !== null) return no("ya_establecida"); return esObj(c) && ENT(c.total) && c.total >= 0 && c.total <= cfg(ctx).totalMax ? null : no("importe_invalido"); },
      calcular: (b, c) => { const o = cof(b); o.total = c.total; return { cambios: { cofrades: o }, resultado: { total: c.total } }; } },
    "establecer-grupos": { propietario: "cofrades", escribe: ["cofrades"],   // agregados por función; pueden solaparse, cada uno ≤ total
      validar: (e, c) => { const o = cof(e); if (o.total === null) return no("poblacion_desconocida"); if (!esObj(c) || !esObj(c.grupos)) return no("carga_invalida");
        for (const [k, v] of Object.entries(c.grupos)) { if (!GRUPOS.includes(k) || !ENT(v) || v < 0) return no("carga_invalida"); if (v > o.total) return no("grupo_invalido"); } return Object.keys(c.grupos).length ? null : no("carga_invalida"); },
      calcular: (b, c) => { const o = cof(b); Object.assign(o.grupos, c.grupos); return { cambios: { cofrades: o }, resultado: { grupos: copia(o.grupos) } }; } },
    "establecer-cuota-inicial": { propietario: "cofrades", escribe: ["cofrades"],
      validar: (e, c, ctx) => { const o = cof(e); if (o.cuota.vigente !== null) return no("ya_establecida"); const k = cfg(ctx); return esObj(c) && ENT(c.cuota) && c.cuota >= k.cuotaMinCents && c.cuota <= k.cuotaMaxCents ? null : no("cuota_fuera_de_rango"); },
      calcular: (b, c) => { const o = cof(b); o.cuota = { vigente: c.cuota, proxima: c.cuota, efectivaDesde: o.ejercicio, ultimoCobrado: o.cuota.ultimoCobrado }; return { cambios: { cofrades: o }, resultado: { cuota: c.cuota } }; } },
    // La cuota siguiente se cambia sin tocar la caja ni la del ejercicio ya cobrado (inmutable): rige desde el ejercicio siguiente
    "cambiar-cuota": { propietario: "cofrades", escribe: ["cofrades"],
      validar: (e, c, ctx) => { const o = cof(e); if (o.cuota.vigente === null) return no("cuota_desconocida"); const k = cfg(ctx);
        if (!esObj(c) || !ENT(c.cuota) || c.cuota < k.cuotaMinCents || c.cuota > k.cuotaMaxCents) return no("cuota_fuera_de_rango"); return c.cuota === o.cuota.proxima ? no("sin_cambio") : null; },
      calcular: (b, c) => { const o = cof(b); o.cuota.proxima = c.cuota; o.cuota.efectivaDesde = o.ejercicio + 1; return { cambios: { cofrades: o }, resultado: { proxima: c.cuota, efectivaDesde: o.cuota.efectivaDesde, vigente: o.cuota.vigente } }; } },
    "cobrar-cuotas": { propietario: "cofrades", escribe: ["cofrades"],
      validar: (e, c) => { const o = cof(e); if (o.total === null) return no("poblacion_desconocida"); if (o.cuota.vigente === null) return no("cuota_desconocida"); if (o.cuota.ultimoCobrado === o.ejercicio) return no("ejercicio_ya_cobrado");
        if (!esObj(c) || !E().texto(c.conceptoEs, 80) || !E().texto(c.conceptoGl, 80)) return no("carga_invalida"); if (previsionIngresos(o.total, o.cuota.vigente) === null) return no("importe_invalido");
        return Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c)) ? null : no("fondo_inexistente"); },
      calcular: (b, c) => { const o = cof(b), imp = o.total * o.cuota.vigente; o.cuota.ultimoCobrado = o.ejercicio; o.cobros[String(o.ejercicio)] = imp;
        const movs = imp > 0 ? [Object.assign({ fondo: E().fondoDe(c), importe: imp }, E().meta({ ambito: "ordinario", categoria: "cuotas", proyecto: "cuotas:" + o.ejercicio, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))] : [];
        return { cambios: { cofrades: o }, movimientos: movs, resultado: { ejercicio: o.ejercicio, importe: imp } }; } },
    "establecer-confianza": { propietario: "cofrades", escribe: ["cofrades"],   // la confianza la calcula otro módulo; aquí solo se registra su valor (0–100)
      validar: (e, c) => (esObj(c) && ENT(c.valor) && c.valor >= 0 && c.valor <= 100 ? null : no("importe_invalido")),
      calcular: (b, c) => { const o = cof(b); o.confianza = c.valor; return { cambios: { cofrades: o }, resultado: { confianza: c.valor } }; } },
    "registrar-actividad": { propietario: "cofrades", escribe: ["cofrades"],
      validar: (e, c) => { if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); if (c.completada !== true) return no("actividad_no_completada"); return cof(e).contadores.actividades.includes(c.id) ? no("duplicada") : null; },
      calcular: (b, c, a, ctx) => { const o = cof(b); o.contadores.actividades.push(c.id); return { cambios: { cofrades: o }, resultado: { validas: Math.min(o.contadores.actividades.length, cfg(ctx).actividadesMax) } }; } },
    "registrar-campana": { propietario: "cofrades", escribe: ["cofrades"],   // el coste en acciones y la tarifa de referencia están pendientes: no se simulan
      validar: (e, c, ctx) => { if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); if (c.completada !== true) return no("actividad_no_completada"); const k = cof(e).contadores.campanas;
        return k.includes(c.id) ? no("duplicada") : k.length >= cfg(ctx).campanasMax ? no("campanas_maximas") : null; },
      calcular: (b, c) => { const o = cof(b); o.contadores.campanas.push(c.id); return { cambios: { cofrades: o }, resultado: { validas: o.contadores.campanas.length } }; } },
    "registrar-movimiento": { propietario: "cofrades", escribe: ["cofrades"],   // altas/bajas con causa; no penaliza fe ni toca instalaciones compradas
      validar: (e, c) => { const o = cof(e); if (o.total === null) return no("poblacion_desconocida"); if (!esObj(c) || (c.tipo !== "alta" && c.tipo !== "baja") || !idOk(c.causa) || !ENT(c.cantidad) || c.cantidad <= 0) return no("carga_invalida");
        return c.tipo === "baja" && c.cantidad > o.total ? no("bajas_excesivas") : null; },
      calcular: (b, c) => { const o = cof(b), m = c.tipo === "alta" ? o.contadores.altas : o.contadores.bajas; m[c.causa] = (m[c.causa] || 0) + c.cantidad; o.total += c.tipo === "alta" ? c.cantidad : -c.cantidad;
        for (const k of Object.keys(o.grupos)) if (o.grupos[k] > o.total) o.grupos[k] = o.total;   // los grupos no pueden superar el total; las asignaciones se ajustan abajo
        for (const [acto, m2] of Object.entries(o.asignaciones)) { for (const f of Object.keys(m2)) if (m2[f] > (o.grupos[f] || 0)) m2[f] = o.grupos[f] || 0; if (Object.values(m2).reduce((s, v) => s + v, 0) > o.total) delete o.asignaciones[acto]; }
        return { cambios: { cofrades: o }, resultado: { total: o.total } }; } },
    // Un cofrade solo cumple una función en cada acto: la suma de lo asignado en el acto no supera el total que participa
    "asignar-funcion": { propietario: "cofrades", escribe: ["cofrades"],
      validar: (e, c) => { const o = cof(e); if (o.total === null) return no("poblacion_desconocida"); if (!esObj(c) || !idOk(c.acto) || !ENT(c.cantidad) || c.cantidad <= 0) return no("carga_invalida");
        if (!FUNCIONES.includes(c.funcion)) return no("funcion_invalida"); const ef = efectivos(o, c.funcion); if (ef === null) return no("funcion_sin_efectivos");
        const ya = (o.asignaciones[c.acto] || {})[c.funcion] || 0; if (ya + c.cantidad > ef) return no("funcion_sin_efectivos");
        const disponible = o.total - (ENT(o.grupos.noParticipantes) ? o.grupos.noParticipantes : 0); return asignadosActo(o, c.acto) + c.cantidad > disponible ? no("funcion_incompatible") : null; },
      calcular: (b, c) => { const o = cof(b), m = o.asignaciones[c.acto] || (o.asignaciones[c.acto] = {}); m[c.funcion] = (m[c.funcion] || 0) + c.cantidad; return { cambios: { cofrades: o }, resultado: { acto: c.acto, asignados: asignadosActo(o, c.acto) } }; } },
    "limpiar-asignaciones": { propietario: "cofrades", escribe: ["cofrades"],
      validar: (e, c) => (esObj(c) && idOk(c.acto) ? (cof(e).asignaciones[c.acto] ? null : no("carga_invalida")) : no("identificador_invalido")),
      calcular: (b, c) => { const o = cof(b); delete o.asignaciones[c.acto]; return { cambios: { cofrades: o }, resultado: { acto: c.acto } }; } },
    // Cierre: aplica la fórmula con la cuota del ejercicio, archiva y reinicia los contadores sin borrar historial; la próxima cuota pasa a vigente
    "cerrar-ejercicio": { propietario: "cofrades", escribe: ["cofrades"],
      validar: (e, c, ctx) => { const o = cof(e); if (!esObj(c) || c.ejercicio !== o.ejercicio) return no("ejercicio_incorrecto"); if (o.total === null) return no("poblacion_desconocida"); if (o.confianza === null) return no("confianza_desconocida");
        if (o.cuota.vigente === null) return no("cuota_desconocida"); return o.cuota.ultimoCobrado === o.ejercicio ? null : no("ejercicio_no_cobrado"); },
      calcular: (b, c, a, ctx) => { const o = cof(b), k = cfg(ctx), act = Math.min(o.contadores.actividades.length, k.actividadesMax), cam = Math.min(o.contadores.campanas.length, k.campanasMax);
        const t = calcularTasa({ N: o.total, c: o.confianza, qCents: o.cuota.vigente, a: act, p: cam }), g = crecer(o.total, t, o.residuo), nIni = o.total;
        o.historial.push({ ejercicio: o.ejercicio, nInicial: nIni, nFinal: g.nuevo, crecimiento: g.delta, tasaNum: t.num.toString(), tasaDen: t.den.toString(), cuota: o.cuota.vigente, confianza: o.confianza, actividades: act, campanas: cam,
          altas: sumaMap(o.contadores.altas), bajas: sumaMap(o.contadores.bajas), causasAltas: copia(o.contadores.altas), causasBajas: copia(o.contadores.bajas), cobrado: o.cobros[String(o.ejercicio)] || 0 });
        o.total = g.nuevo; o.residuo = g.residuo; for (const kk of Object.keys(o.grupos)) if (o.grupos[kk] > o.total) o.grupos[kk] = o.total;
        o.contadores = { altas: {}, bajas: {}, actividades: [], campanas: [] }; o.asignaciones = {};
        o.ejercicio += 1; if (o.cuota.proxima !== null && o.cuota.efectivaDesde !== null && o.cuota.efectivaDesde <= o.ejercicio) o.cuota.vigente = o.cuota.proxima;
        return { cambios: { cofrades: o }, resultado: { nInicial: nIni, nFinal: g.nuevo, crecimiento: g.delta, residuo: g.residuo, tasaNum: t.num.toString(), tasaDen: t.den.toString(), ejercicio: o.ejercicio } }; } }
  };

  // ---------- Invariantes ----------
  function problemas(e) {
    const err = [], o = e.cofrades; if (!esObj(o)) return ["cofrades"];
    const pr = m => err.push(m);
    if (o.v !== 1) pr("versión");
    if (o.total !== null && (!ENT(o.total) || o.total < 0 || o.total > 1e6)) pr("total no válido");
    if (!esObj(o.grupos)) pr("grupos"); else for (const [k, v] of Object.entries(o.grupos)) if (!GRUPOS.includes(k) || !ENT(v) || v < 0 || o.total === null || v > o.total) pr("grupo " + k + " no válido");
    const q = o.cuota; if (!esObj(q)) pr("cuota"); else { for (const k of ["vigente", "proxima"]) if (q[k] !== null && (!ENT(q[k]) || q[k] <= 0 || q[k] > 10000000)) pr("cuota " + k);
      if (!ENT(o.ejercicio) || o.ejercicio < 1) pr("ejercicio"); else if (q.ultimoCobrado !== null && (!ENT(q.ultimoCobrado) || q.ultimoCobrado > o.ejercicio)) pr("último ejercicio cobrado"); }
    if (o.confianza !== null && (!ENT(o.confianza) || o.confianza < 0 || o.confianza > 100)) pr("confianza");
    if (typeof o.residuo !== "string" || !/^-?\d{1,40}$/.test(o.residuo) || BigInt(o.residuo) >= DEN || BigInt(o.residuo) <= -DEN) pr("residuo");
    const C = o.contadores; if (!esObj(C) || !Array.isArray(C.actividades) || !Array.isArray(C.campanas) || !esObj(C.altas) || !esObj(C.bajas)) pr("contadores");
    else { if (new Set(C.actividades).size !== C.actividades.length || C.actividades.some(x => !idOk(x)) || C.actividades.length > 200) pr("actividades duplicadas o no válidas");
      if (new Set(C.campanas).size !== C.campanas.length || C.campanas.some(x => !idOk(x)) || C.campanas.length > CONFIG_REFERENCIA.campanasMax) pr("campañas duplicadas, no válidas o por encima del máximo");
      for (const m of [C.altas, C.bajas]) for (const [k, v] of Object.entries(m)) if (!idOk(k) || !ENT(v) || v <= 0) pr("causa no válida"); }
    if (!esObj(o.asignaciones)) pr("asignaciones"); else for (const [acto, m] of Object.entries(o.asignaciones)) {
      if (!idOk(acto) || !esObj(m)) { pr("acto " + acto); continue; } let s = 0;
      for (const [f, v] of Object.entries(m)) { if (!FUNCIONES.includes(f) || !ENT(v) || v <= 0 || !ENT(o.grupos[f]) || v > o.grupos[f]) pr("asignación " + acto + "/" + f + " no válida"); else s += v; }
      if (o.total === null || s > o.total - (ENT(o.grupos.noParticipantes) ? o.grupos.noParticipantes : 0)) pr("acto " + acto + ": una persona cuenta en dos funciones (suma superior a los participantes)"); }
    if (!esObj(o.cobros) || !Array.isArray(o.historial)) pr("cobros o historial");
    else {
      const porLibro = {}; for (const m of (e.libro && e.libro.movimientos) || []) if (m.categoria === "cuotas" && typeof m.proyecto === "string" && m.proyecto.startsWith("cuotas:")) porLibro[m.proyecto.slice(7)] = (porLibro[m.proyecto.slice(7)] || 0) + m.importe;
      for (const [k, v] of Object.entries(o.cobros)) if (!ENT(v) || v < 0 || (porLibro[k] || 0) !== v) pr("las cuotas cobradas del ejercicio " + k + " no coinciden con el libro");
      for (const k of Object.keys(porLibro)) if (!(k in o.cobros)) pr("cobro de cuotas en el libro sin marcador (ejercicio " + k + ")");
      if (q && q.ultimoCobrado !== null && !(String(q.ultimoCobrado) in o.cobros)) pr("falta el cobro del último ejercicio cobrado");
      let prev = 0; for (const h of o.historial) { if (!esObj(h) || !ENT(h.ejercicio) || h.ejercicio <= prev || !ENT(h.nInicial) || !ENT(h.nFinal) || h.nFinal !== Math.max(0, h.nInicial + h.crecimiento)) { pr("historial no coherente"); break; } prev = h.ejercicio; }
      if (o.historial.length && o.historial[o.historial.length - 1].ejercicio !== o.ejercicio - 1) pr("historial no enlaza con el ejercicio vigente");
      if (o.historial.length && o.total !== o.historial[o.historial.length - 1].nFinal && sumaMap(C && C.altas || {}) + sumaMap(C && C.bajas || {}) === 0) pr("el total no coincide con el último cierre");
    }
    return err;
  }
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerExistencias ? global.ManagerExistencias.REGISTRO : (global.ManagerEconomia ? global.ManagerEconomia.COMANDOS : {}), COMANDOS));
  global.ManagerCofrades = Object.freeze({ CONFIG_REFERENCIA, FUNCIONES, GRUPOS, MENSAJES, mensaje: msg, COMANDOS: Object.freeze(COMANDOS), REGISTRO, calcularTasa, crecer, simular, previsionIngresos, problemas, DEN });
})(typeof window !== "undefined" ? window : globalThis);
