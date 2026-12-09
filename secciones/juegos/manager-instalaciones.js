/* Cofradía Manager V3 · instalaciones: capacidades, contratos de obra y sustituciones sin mantenimiento doble (CMV3-08-A). Sin DOM. Porción «instalaciones» (propietario «instalaciones»).
 * Capacidades de REFERENCIA en unidades abstractas (no m²): inicial 40, acondicionado 65, local 100, almacén 180, ampliado 260, gran almacén 400. Cada edificio es la capacidad TOTAL de su nivel (sustituir/ampliar
 * no suma); el edificio anterior sigue operativo y con su mantenimiento durante la obra y cesa al verificar el sustituto: en todo momento hay UN solo mantenimiento futuro.
 * Precio, plazo y mantenimiento originales no están recuperados (null en el kit): se usan solo para EVALUAR; no se contrata sin datos completos (ctx.edificios) y nunca se supone 0.
 * La reserva inicial del patrimonio (incluido el antiguo trono) se conserva como parámetro (ctx.config.reservaInicial): si se desconoce, el espacio libre es DESCONOCIDO (null) y la tienda no admite pedidos con espacio.
 * Requisitos de compra se evalúan al contratar; una baja posterior de cofrades no retira ni bloquea lo ya contratado. Entrega escalonada firmada: sin datos, pendiente. */
(function (global) {
  "use strict";
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/;
  const E = () => global.ManagerEconomia, R = () => global.ManagerReloj, T = () => global.ManagerTienda;
  const CAPACIDADES = Object.freeze({ inicial: 40, acondicionado: 65, local: 100, almacen: 180, ampliado: 260, "gran-almacen": 400 });
  const USOS = Object.freeze(["tronos", "textiles", "orfebreria", "enseres", "consumibles", "muebles", "exposicion"]);
  const USO_DE = Object.freeze({ trono: "tronos", manto: "textiles", saya: "textiles", toca: "textiles", habito: "textiles", insignia: "textiles", corona: "orfebreria", orfebreria: "orfebreria", complemento: "orfebreria", hachon: "enseres", enser: "enseres", otro: "enseres" });
  const MENSAJES = Object.freeze({
    instalaciones_no_iniciadas: { es: "Las instalaciones aún no están iniciadas.", gl: "As instalacións aínda non están iniciadas." },
    instalaciones_iniciadas: { es: "Las instalaciones ya están iniciadas.", gl: "As instalacións xa están iniciadas." },
    edificio_desconocido: { es: "No existe ese edificio en los datos.", gl: "Non existe ese edificio nos datos." },
    edificio_incompleto: { es: "Faltan precio, plazo, mantenimiento o anticipo originales: no se puede contratar.", gl: "Faltan prezo, prazo, mantemento ou anticipo orixinais: non se pode contratar." },
    edificio_ya_activo: { es: "Ese edificio ya es el activo.", gl: "Ese edificio xa é o activo." },
    obra_en_curso: { es: "Ya hay una obra en marcha.", gl: "Xa hai unha obra en marcha." },
    obra_inexistente: { es: "No existe esa obra.", gl: "Non existe esa obra." },
    obra_no_lista: { es: "La obra aún no ha llegado a su fecha de entrega.", gl: "A obra aínda non chegou á súa data de entrega." },
    obra_estado: { es: "La obra no está en el estado adecuado.", gl: "A obra non está no estado adecuado." },
    no_mejora: { es: "La nueva obra debe aumentar la capacidad actual.", gl: "A nova obra debe aumentar a capacidade actual." },
    requiere_principal: { es: "Esta ampliación exige tener activo el edificio base.", gl: "Esta ampliación esixe ter activo o edificio base." },
    capacidad_menor: { es: "La nueva capacidad no cabe: hay más ocupación que capacidad.", gl: "A nova capacidade non cabe: hai máis ocupación que capacidade." },
    requisito_no_cumplido: { es: "No se cumplen los requisitos para contratar.", gl: "Non se cumpren os requisitos para contratar." },
    requisito_desconocido: { es: "Se desconoce si se cumplen los requisitos: no se contrata.", gl: "Descóñecese se se cumpren os requisitos: non se contrata." },
    reserva_invalida: { es: "La reserva inicial no es válida.", gl: "A reserva inicial non é válida." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const no = c => ({ codigo: c, mensaje: (MENSAJES[c] || E().MENSAJES[c] || MENSAJES.carga_invalida).es });
  const idOk = v => typeof v === "string" && RE_ID.test(v);
  const bilingue = c => E().texto(c.conceptoEs, 80) && E().texto(c.conceptoGl, 80);
  const ins = e => e.instalaciones;
  const vacio = (reserva) => ({ v: 1, principal: "inicial", edificios: { inicial: { capacidad: CAPACIDADES.inicial, estado: "activo", mantenimientoCents: null, desde: null, gastosExistentes: true } }, obras: {}, reservaInicial: reserva, plano: null });
  const edificioData = (ctx, id) => (ctx && esObj(ctx.edificios) && Array.isArray(ctx.edificios.items) ? ctx.edificios.items.find(x => x && x.id === id) : null) || null;
  const completo = d => esObj(d) && ENT(d.capacidad) && d.capacidad === CAPACIDADES[d.id] && ENT(d.precioCents) && d.precioCents > 0 && ENT(d.mantenimientoCents) && d.mantenimientoCents >= 0 && ENT(d.semanas) && d.semanas >= 1 && ENT(d.anticipoBps) && d.anticipoBps >= 0 && d.anticipoBps <= 10000;
  // Evaluación sin contratar: qué se conoce y qué falta (nunca 0 por defecto)
  function evaluarEdificio(ctx, id) {
    if (!(id in CAPACIDADES)) return null; const d = edificioData(ctx, id) || {}, faltan = [];
    for (const [k, c] of [["precioCents", x => ENT(x) && x > 0], ["mantenimientoCents", x => ENT(x) && x >= 0], ["semanas", x => ENT(x) && x >= 1], ["anticipoBps", x => ENT(x) && x >= 0 && x <= 10000]]) if (!c(d[k])) faltan.push(k);
    return { id, capacidadReferencia: CAPACIDADES[id], precioCents: ENT(d.precioCents) ? d.precioCents : null, mantenimientoCents: ENT(d.mantenimientoCents) ? d.mantenimientoCents : null, semanas: ENT(d.semanas) ? d.semanas : null, contratable: faltan.length === 0 && d.capacidad === CAPACIDADES[id], faltan };
  }
  // Uso por tipo de pieza (reparto abstracto de la ocupación)
  const usoDe = p => (p.protegido === true ? null : USO_DE[p.tipo] || null);
  function espacio(e, ctx) {
    const I = ins(e); if (!esObj(I) || I.v !== 1) return null; const cap = I.edificios[I.principal].capacidad, cat = ctx && ctx.catalogo && Array.isArray(ctx.catalogo.articulos) ? ctx.catalogo.articulos : [];
    let ocupado = 0; const sinPeso = [], porUso = {}; for (const u of USOS) porUso[u] = 0;
    for (const p of e.inventario) { if (p.incluidoEnReservaInicial === true) continue; let w = null; if (ENT(p.espacio)) w = p.espacio; else if (typeof p.articuloId === "string") { const a = cat.find(x => x.id === p.articuloId); if (a && ENT(a.espacio)) w = a.espacio; }
      if (w === null) { sinPeso.push(p.id); continue; } ocupado += w; const u = usoDe(p) || "enseres"; porUso[u] += w; }
    const cesiones = e.patrimonio && esObj(e.patrimonio.donaciones) ? Object.values(e.patrimonio.donaciones).filter(d => d && d.estado === "cesion" && ENT(d.espacio)).reduce((q, d) => q + d.espacio, 0) : 0; ocupado += cesiones;   // el espacio de una cesión propia se reserva desde la salida
    const reservados = e.tienda && esObj(e.tienda.pedidos) ? Object.values(e.tienda.pedidos).filter(x => x.estado === "pendiente").reduce((s, x) => s + (ENT(x.espacio) ? x.espacio : 0), 0) : 0;
    const libre = I.reservaInicial === null || sinPeso.length ? null : cap - I.reservaInicial - ocupado;
    return { capacidad: cap, reservaInicial: I.reservaInicial, ocupado, porUso, sinPeso, pedidosReservados: reservados, libre };
  }
  const espacioLibre = (e, ctx) => { const s = espacio(e, ctx); return s ? s.libre : null; };   // para ctx.espacioLibre de la tienda; desconocido ⇒ null
  const mantenimientoFuturo = e => { const I = ins(e); if (!esObj(I) || I.v !== 1) return null; const b = I.edificios[I.principal]; return { edificio: I.principal, importeCents: b.mantenimientoCents, cantidad: 1 }; };

  const COMANDOS = {
    "iniciar-instalaciones": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c) => { if ("v" in ins(e)) return no("instalaciones_iniciadas"); if (c && c.reservaInicial !== undefined && c.reservaInicial !== null && !(ENT(c.reservaInicial) && c.reservaInicial >= 0 && c.reservaInicial <= CAPACIDADES.inicial)) return no("reserva_invalida"); return null; },
      calcular: (b, c) => { b.instalaciones = vacio(c && ENT(c.reservaInicial) ? c.reservaInicial : null); return { cambios: { instalaciones: b.instalaciones }, resultado: { capacidad: CAPACIDADES.inicial } }; } },
    // Contrato de obra: paga el anticipo según contrato; el resto al entregar. Requiere datos completos y requisitos conocidos y cumplidos
    "contratar-obra": { propietario: ["instalaciones", "economia"], escribe: ["instalaciones"],
      validar: (e, c, ctx) => { const I = ins(e); if (!("v" in I)) return no("instalaciones_no_iniciadas"); if (!esObj(c) || !idOk(c.edificio) || !bilingue(c)) return no("carga_invalida"); if (!(c.edificio in CAPACIDADES)) return no("edificio_desconocido");
        const d = edificioData(ctx, c.edificio); if (!completo(Object.assign({ id: c.edificio }, d))) return no("edificio_incompleto"); if (Object.values(I.obras).some(o => o.estado === "en-obra" || o.estado === "entregada")) return no("obra_en_curso");
        if (I.principal === c.edificio) return no("edificio_ya_activo"); if (CAPACIDADES[c.edificio] <= I.edificios[I.principal].capacidad) return no("no_mejora"); if (typeof d.requierePrincipal === "string" && I.principal !== d.requierePrincipal) return no("requiere_principal"); if (I.edificios[c.edificio] && I.edificios[c.edificio].estado !== "sustituido") return no("edificio_ya_activo");
        if (d.requisitos !== undefined && d.requisitos !== null) { if (!T().requisitoValido(d.requisitos)) return no("requisito_desconocido"); const v = T().evaluar(d.requisitos, { nivel: e.progresion && ENT(e.progresion.nivel) ? e.progresion.nivel : null, cantidades: {}, recibidos: new Set(), capacidad: ctx && ctx.capacidad, cofrades: e.cofrades && ENT(e.cofrades.total) ? e.cofrades.total : null }); if (v === false) return no("requisito_no_cumplido"); if (v === null) return no("requisito_desconocido"); }
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente"); return E().resumen(e).libre < d.precioCents ? no("caja_libre_insuficiente") : null; },
      calcular: (b, c, api, ctx) => { const I = ins(b), d = edificioData(ctx, c.edificio), anticipo = Math.floor(d.precioCents * d.anticipoBps / 10000), hoy = b.calendario.gameDate, id = c.edificio + "-" + (Object.keys(I.obras).length + 1);
        I.obras[id] = { edificio: c.edificio, modo: d.modo === "ampliacion" || c.modo === "ampliacion" ? "ampliacion" : "sustitucion", estado: "en-obra", precioCents: d.precioCents, anticipoPagado: anticipo, restante: d.precioCents - anticipo, mantenimientoCents: d.mantenimientoCents, contratada: hoy, fechaFin: R().sumarDias(hoy, d.semanas * 7), pagado: anticipo };
        const mov = anticipo > 0 ? [Object.assign({ fondo: E().fondoDe(c), importe: -anticipo }, E().meta({ ambito: "inversion", categoria: "anticipo-encargo", proyecto: "obra:" + id, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))] : [];
        return { cambios: { instalaciones: I }, movimientos: mov, resultado: { obra: id, fechaFin: I.obras[id].fechaFin } }; } },
    "entregar-obra": { propietario: ["instalaciones", "economia"], escribe: ["instalaciones"],
      validar: (e, c) => { const I = ins(e); if (!("v" in I)) return no("instalaciones_no_iniciadas"); if (!esObj(c) || typeof c.obra !== "string" || !bilingue(c)) return no("carga_invalida"); const o = I.obras[c.obra]; if (!o) return no("obra_inexistente"); if (o.estado !== "en-obra") return no("obra_estado"); if (o.fechaFin > e.calendario.gameDate) return no("obra_no_lista");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente"); return E().resumen(e).libre < o.restante ? no("caja_libre_insuficiente") : null; },
      calcular: (b, c) => { const I = ins(b), o = I.obras[c.obra]; const mov = o.restante > 0 ? [Object.assign({ fondo: E().fondoDe(c), importe: -o.restante }, E().meta({ ambito: "inversion", categoria: "liquidacion-encargo", proyecto: "obra:" + c.obra, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))] : [];
        o.pagado += o.restante; o.restante = 0; o.estado = "entregada"; return { cambios: { instalaciones: I }, movimientos: mov, resultado: { obra: c.obra } }; } },
    // Verificar activa el sustituto: nueva capacidad y cese del mantenimiento anterior (uno solo futuro); no se pierde ninguna pieza ni mueble
    "verificar-obra": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c, ctx) => { const I = ins(e); if (!("v" in I)) return no("instalaciones_no_iniciadas"); if (!esObj(c) || typeof c.obra !== "string") return no("carga_invalida"); const o = I.obras[c.obra]; if (!o) return no("obra_inexistente"); if (o.estado !== "entregada") return no("obra_estado");
        const s = espacio(e, ctx); return s && s.reservaInicial !== null && s.reservaInicial + s.ocupado > CAPACIDADES[o.edificio] ? no("capacidad_menor") : null; },
      calcular: (b, c) => { const I = ins(b), o = I.obras[c.obra]; I.edificios[I.principal].estado = "sustituido"; I.edificios[I.principal].hasta = b.calendario.gameDate; I.edificios[o.edificio] = { capacidad: CAPACIDADES[o.edificio], estado: "activo", mantenimientoCents: o.mantenimientoCents, desde: b.calendario.gameDate, obra: c.obra };
        I.principal = o.edificio; o.estado = "activa"; return { cambios: { instalaciones: I }, resultado: { capacidad: CAPACIDADES[o.edificio] } }; } }
  };
  function problemas(e) {
    const err = [], I = ins(e); if (!esObj(I) || !("v" in I)) return err; if (I.v !== 1 || !esObj(I.edificios) || !esObj(I.obras)) return ["versión"];
    const activos = Object.entries(I.edificios).filter(([, b]) => b.estado === "activo"); if (activos.length !== 1 || activos[0][0] !== I.principal) err.push("debe haber un único edificio activo y ser el principal (un solo mantenimiento)");
    for (const [id, b] of Object.entries(I.edificios)) { if (CAPACIDADES[id] !== b.capacidad) err.push("capacidad de " + id); if (!["activo", "sustituido"].includes(b.estado)) err.push("estado de " + id); if (b.mantenimientoCents !== null && !(ENT(b.mantenimientoCents) && b.mantenimientoCents >= 0)) err.push("mantenimiento de " + id); }
    if (I.reservaInicial !== null && !(ENT(I.reservaInicial) && I.reservaInicial >= 0 && I.reservaInicial <= CAPACIDADES.inicial)) err.push("reserva inicial");
    for (const [id, o] of Object.entries(I.obras)) { if (!(o.edificio in CAPACIDADES) || !["en-obra", "entregada", "activa"].includes(o.estado) || !ENT(o.pagado) || !ENT(o.restante) || o.pagado + o.restante !== o.precioCents) { err.push("obra " + id); continue; }
      const pagos = e.libro.movimientos.filter(m => m.proyecto === "obra:" + id).reduce((s, m) => s - m.importe, 0); if (pagos !== o.pagado) err.push("lo pagado de la obra " + id + " no coincide con el libro"); if (o.estado !== "en-obra" && o.restante !== 0) err.push("obra entregada con resto sin pagar " + id); if (o.estado === "activa" && !(I.edificios[o.edificio] && I.edificios[o.edificio].obra === id)) err.push("obra activa sin edificio " + id); }
    if (Object.values(I.obras).filter(o => o.estado === "en-obra" || o.estado === "entregada").length > 1) err.push("más de una obra en marcha");
    if (e.patrimonio && e.patrimonio.iniciado) { const t = e.inventario.find(x => x.id === "trono-antiguo-ecce"); if (!t || t.protegido !== true || t.incluidoEnReservaInicial !== true) err.push("el antiguo trono debe seguir incluido en la reserva inicial"); }
    return err;
  }
  // ---- Mantenimiento recurrente (decisión V3): solo importes definidos en el edificio vigente o en el catálogo; cada año se devenga una vez; lo desconocido queda pendiente ----
  const MENS_M = { mantenimiento_ya_devengado: { es: "El mantenimiento de ese año ya está devengado.", gl: "O mantemento dese ano xa está devengado." }, sin_mantenimiento_pendiente: { es: "No hay mantenimiento pendiente de pago.", gl: "Non hai mantemento pendente de pagamento." } };
  const noM = c => (MENS_M[c] ? { codigo: c, mensaje: MENS_M[c].es } : no(c));
  const dnum = f => { const [y, m, d] = f.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  function lineasMantenimiento(e, ctx, anio) {
    const I = ins(e), cat = ctx && ctx.catalogo && Array.isArray(ctx.catalogo.articulos) ? ctx.catalogo.articulos : [], lineas = [], desconocidos = [];
    // Instalaciones: 2 % anual del coste base, prorrateado por los días activos del año (desde la entrega). El edificio inicial conserva sus gastos existentes y no genera una línea nueva; un edificio sustituido cesa en la fecha de sustitución.
    const ini = dnum(anio + "-01-01"), fin = dnum((anio + 1) + "-01-01"), dias = fin - ini;
    for (const id of Object.keys(I.edificios).sort()) { const b = I.edificios[id]; if (b.gastosExistentes === true) continue;
      if (!ENT(b.mantenimientoCents)) { if (b.estado === "activo") desconocidos.push("edificio:" + id); continue; }
      const a = Math.max(ini, b.desde ? dnum(b.desde) : ini), z = Math.min(fin, b.hasta ? dnum(b.hasta) : fin), activos = Math.max(0, z - a); if (activos === 0) continue;
      const imp = activos === dias ? b.mantenimientoCents : Math.round(b.mantenimientoCents * activos / dias); if (imp > 0) lineas.push({ origen: "edificio:" + id, importe: imp, diasActivos: activos }); }
    const ad = e.tienda && esObj(e.tienda.adquiridos) ? e.tienda.adquiridos : {};
    for (const id of Object.keys(ad).sort()) { const a = cat.find(x => x.id === id); if (a && ENT(a.recurring_cents) && ENT(ad[id])) { if (a.recurring_cents > 0 && ad[id] > 0) lineas.push({ origen: "articulo:" + id, importe: a.recurring_cents * ad[id] }); } else desconocidos.push("articulo:" + id); }
    return { lineas, desconocidos };
  }
  COMANDOS["devengar-mantenimiento"] = { propietario: ["instalaciones", "economia"], escribe: ["instalaciones"],
    validar: (e, c) => { if (!("v" in ins(e))) return no("instalaciones_no_iniciadas"); if (!esObj(c) || !ENT(c.anio) || c.anio < 2000 || c.anio > 2200 || !bilingue(c)) return no("carga_invalida"); if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente"); return ins(e).devengos && ins(e).devengos[String(c.anio)] ? noM("mantenimiento_ya_devengado") : null; },
    calcular: (b, c, api, ctx) => { const I = ins(b), q = lineasMantenimiento(b, ctx, c.anio), total = q.lineas.reduce((s, l) => s + l.importe, 0), paga = total > 0 && E().resumen(b).libre >= total; I.devengos = I.devengos || {};
      I.devengos[String(c.anio)] = { lineas: q.lineas, desconocidos: q.desconocidos, total, pagado: paga ? total : 0, pendiente: paga ? 0 : total };
      const movs = paga ? [Object.assign({ fondo: E().fondoDe(c), importe: -total }, E().meta({ ambito: "ordinario", categoria: "mantenimiento", conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))] : [];
      return { cambios: { instalaciones: I }, movimientos: movs, efectos: total > 0 && !paga ? [{ tipo: "aviso", codigo: "mantenimiento_pendiente", anio: c.anio, importe: total }] : [], resultado: { total, pendiente: paga ? 0 : total, desconocidos: q.desconocidos.length } }; } };
  COMANDOS["pagar-mantenimiento"] = { propietario: ["instalaciones", "economia"], escribe: ["instalaciones"],
    validar: (e, c) => { if (!esObj(c) || !ENT(c.anio) || !bilingue(c)) return no("carga_invalida"); const d = ins(e).devengos && ins(e).devengos[String(c.anio)]; if (!d || !(d.pendiente > 0)) return noM("sin_mantenimiento_pendiente"); return E().resumen(e).libre < d.pendiente ? no("caja_libre_insuficiente") : null; },
    calcular: (b, c) => { const I = ins(b), d = I.devengos[String(c.anio)], imp = d.pendiente; d.pagado += imp; d.pendiente = 0; return { cambios: { instalaciones: I }, movimientos: [Object.assign({ fondo: E().fondoDe(c), importe: -imp }, E().meta({ ambito: "ordinario", categoria: "mantenimiento", conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))], resultado: { pagado: imp } }; } };
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerEventos ? global.ManagerEventos.REGISTRO : {}, COMANDOS));
  global.ManagerInstalaciones = Object.freeze({ CAPACIDADES, USOS, MENSAJES, COMANDOS: Object.freeze(COMANDOS), REGISTRO, evaluarEdificio, espacio, espacioLibre, mantenimientoFuturo, problemas, usoDe });
})(typeof window !== "undefined" ? window : globalThis);
