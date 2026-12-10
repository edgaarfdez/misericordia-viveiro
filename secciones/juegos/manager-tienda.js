/* Cofradía Manager V3 · tienda y catálogo (CMV3-05). Sin DOM. Pasa por ManagerContratos; propietario «tienda» (compuesto con economía, planificador y patrimonio).
 * El catálogo es DATO (ctx.catalogo = {version, articulos[]}); este módulo no incluye ningún artículo. Un valor null/ausente es desconocido: ni cero, ni gratis, ni entrega inmediata.
 * Un artículo solo se ofrece si cumple el contrato completo (adquisicion.schema.json + contrato de pago + espacio) y está verificado y habilitado; las referencias parciales no se ofrecen.
 * Flujo: cotizar (cotización congelada con versión y vencimiento) → confirmar-compra (pedido: anticipo, compromiso, acciones, espacio) → entregar-pedido (inventario) → vender-articulo.
 * La entrega se declara con la fecha del estado: avanzar rápido o semana a semana usa la misma transición (el reloj es del kit 09, pendiente).
 * Parámetros de referencia (ofertas 5–15 %, reventa 40–70 %) configurables y no aprobados como decisiones originales. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, E = () => global.ManagerEconomia, F = () => global.ManagerFinanciacion, EX = () => global.ManagerExistencias, DIN = () => X().dinero;
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/, RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
  const CATEGORIAS = Object.freeze(["vestimenta", "orfebreria", "enseres", "mejoras_tronos", "instalaciones", "mobiliario", "museo", "merchandising", "grandes_proyectos", "archivo", "documental", "logistica", "seguridad", "textil", "patrimonio", "formacion", "comunicacion", "hermandad"]);   // las nueve últimas: grupos del catálogo EUR de 72 adquisiciones
  const CONFIG_REFERENCIA = Object.freeze({ estado: "referencia_no_aprobada", ofertaMinBps: 500, ofertaMaxBps: 1500, reventaMinBps: 4000, reventaMaxBps: 7000, cotizacionDias: 7 });
  const CAMPOS_ARTICULO = ["id", "name", "description", "category", "price_cents", "recurring_cents", "requirements", "actions", "weeks", "capacity", "effects", "unique", "resalable", "asset_id", "status"];
  const MENSAJES = Object.freeze({
    articulo_no_ofertable: { es: "El artículo no se puede contratar: información incompleta, sin verificar o deshabilitado.", gl: "O artigo non se pode contratar: información incompleta, sen verificar ou deshabilitado." },
    contrato_desconocido: { es: "Se desconocen las condiciones de pago y cancelación de este artículo.", gl: "Descóñecense as condicións de pago e cancelación deste artigo." },
    requisito_no_cumplido: { es: "No se cumple un requisito del artículo.", gl: "Non se cumpre un requisito do artigo." },
    requisito_desconocido: { es: "No se puede comprobar un requisito: falta información.", gl: "Non se pode comprobar un requisito: falta información." },
    ya_adquirido: { es: "Este artículo es único y ya está adquirido o pedido.", gl: "Este artigo é único e xa está adquirido ou pedido." },
    acciones_insuficientes: { es: "No hay acciones suficientes.", gl: "Non hai accións suficientes." },
    espacio_desconocido: { es: "Se desconoce el espacio libre: no se puede reservar.", gl: "Descóñecese o espazo libre: non se pode reservar." },
    sin_espacio: { es: "No hay espacio suficiente para este artículo.", gl: "Non hai espazo suficiente para este artigo." },
    cotizacion_caducada: { es: "La cotización ha caducado.", gl: "A cotización caducou." },
    cotizacion_obsoleta: { es: "El catálogo ha cambiado desde la cotización.", gl: "O catálogo cambiou desde a cotización." },
    cotizacion_usada: { es: "Esta cotización ya se confirmó.", gl: "Esta cotización xa se confirmou." },
    oferta_invalida: { es: "La oferta no existe, ha caducado o no corresponde al artículo.", gl: "A oferta non existe, caducou ou non corresponde ao artigo." },
    descuento_fuera_de_rango: { es: "El descuento está fuera del rango permitido.", gl: "O desconto está fóra do rango permitido." },
    entrega_no_vencida: { es: "El pedido aún no ha llegado.", gl: "O pedido aínda non chegou." },
    estado_pedido: { es: "El pedido no está en un estado que permita esta operación.", gl: "O pedido non está nun estado que permita esta operación." },
    bien_no_vendible: { es: "Este bien no se puede vender (protegido, prestado, expuesto o comprometido).", gl: "Este ben non se pode vender (protexido, prestado, exposto ou comprometido)." },
    capacidad_sin_verificar: { es: "Este bien aporta capacidad y no se puede vender sin verificar su ocupación.", gl: "Este ben achega capacidade e non se pode vender sen verificar a súa ocupación." },
    reventa_no_disponible: { es: "La reventa no está disponible: falta el porcentaje configurado.", gl: "A reventa non está dispoñible: falta a porcentaxe configurada." },
    encargo_incompleto: { es: "El encargo tiene opciones sin precio o plazo conocido.", gl: "O encargo ten opcións sen prezo ou prazo coñecido." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const msg = (c, i) => (MENSAJES[c] || (F() && F().MENSAJES[c]) || (EX() && EX().MENSAJES[c]) || (E() && E().MENSAJES[c]) || MENSAJES.carga_invalida)[i === "gl" ? "gl" : "es"];
  const no = c => ({ codigo: c, mensaje: msg(c, "es") });
  const cfg = ctx => Object.assign({}, CONFIG_REFERENCIA, (ctx && ctx.config) || {});
  const vacia = () => ({ v: 1, cotizaciones: {}, ofertas: {}, pedidos: {}, adquiridos: {}, vendidos: {} });
  const tie = e => Object.assign(vacia(), e.tienda);
  const idOk = v => typeof v === "string" && RE_ID.test(v);

  // ---------- Fechas ISO sin reloj ----------
  function sumarDias(iso, n) { const [y, m, d] = iso.split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d) + n * 86400000); return t.toISOString().slice(0, 10); }
  // Meses de calendario (D6): el día se ajusta al último día del mes si hace falta (31/01 + 1 mes = 28/02)
  function sumarMeses(iso, n) { const [y, m, d] = iso.split("-").map(Number), t = y * 12 + (m - 1) + n, nm = t % 12, ny = (t - nm) / 12, ult = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate(); return ny + "-" + String(nm + 1).padStart(2, "0") + "-" + String(Math.min(d, ult)).padStart(2, "0"); }
  const fechaOk = f => typeof f === "string" && RE_FECHA.test(f) && sumarDias(f, 0) === f;

  // ---------- Catálogo ----------
  const bil = o => esObj(o) && typeof o.es === "string" && o.es.length > 0 && typeof o.gl === "string" && o.gl.length > 0;
  // Qué le falta a un artículo para poder ofrecerse (lista vacía = completo y contratable)
  function faltantes(a) {
    const f = [];
    if (!esObj(a)) return ["articulo"];
    for (const k of CAMPOS_ARTICULO) if (a[k] === null || a[k] === undefined) f.push(k);
    if (typeof a.id !== "string" || !a.id) f.push("id"); if (a.name != null && !bil(a.name)) f.push("name"); if (a.description != null && !bil(a.description)) f.push("description");
    if (a.category != null && !CATEGORIAS.includes(a.category)) f.push("category");
    for (const k of ["price_cents", "recurring_cents", "weeks"]) if (a[k] != null && (!ENT(a[k]) || a[k] < 0)) f.push(k);
    if (a.price_cents === 0) f.push("price_cents");   // un artículo gratuito no es un dato desconocido: no se admite en este diseño
    if (a.actions != null && (!ENT(a.actions) || a.actions < 0 || a.actions > 3)) f.push("actions");
    if (a.capacity != null && (!ENT(a.capacity) || a.capacity < 0)) f.push("capacity");
    if (a.unique != null && typeof a.unique !== "boolean") f.push("unique"); if (a.resalable != null && typeof a.resalable !== "boolean") f.push("resalable");
    if (a.requirements != null && !requisitoValido(a.requirements)) f.push("requirements");
    if (!ENT(a.espacio) || a.espacio < 0) f.push("espacio");
    return Array.from(new Set(f));
  }
  const contratoOk = a => esObj(a.contrato) && ENT(a.contrato.anticipoBps) && a.contrato.anticipoBps >= 0 && a.contrato.anticipoBps <= 10000 && ENT(a.contrato.reembolsoBps) && a.contrato.reembolsoBps >= 0 && a.contrato.reembolsoBps <= 10000;
  const ofertable = a => { const f = faltantes(a); return { ok: f.length === 0 && a.status === "verificada" && a.enabled !== false, faltan: f, verificada: a.status === "verificada", habilitada: a.enabled !== false }; };
  function estadoCatalogo(cat, distribucion) {
    const arts = (cat && Array.isArray(cat.articulos || cat.references)) ? (cat.articulos || cat.references) : [], ids = new Set(), problemas = [];
    const completos = [], parciales = [];
    for (const a of arts) { if (ids.has(a.id)) problemas.push("id duplicado " + a.id); ids.add(a.id); (ofertable(a).ok ? completos : parciales).push(a.id); }
    const porCat = {}; for (const a of arts) if (ofertable(a).ok) porCat[a.category] = (porCat[a.category] || 0) + 1;
    let coincide = true; if (Array.isArray(distribucion)) for (const d of distribucion) if ((porCat[d.category] || 0) !== d.expected_count) coincide = false;
    const total = Array.isArray(distribucion) ? distribucion.reduce((s, d) => s + d.expected_count, 0) : null;
    return { completo: problemas.length === 0 && arts.length === total && completos.length === total && coincide, completos: completos.length, parciales: parciales.length, esperado: total, problemas };
  }
  const costeTotal = (a, anios) => (ENT(a.price_cents) && ENT(a.recurring_cents) && ENT(anios) && anios >= 0 && ENT(a.price_cents + a.recurring_cents * anios) ? a.price_cents + a.recurring_cents * anios : null);

  // ---------- Requisitos como datos (sin eval): all/any, nivel, cantidad, activo, capacidad, cofrades ----------
  function requisitoValido(r, prof) {
    prof = prof || 0; if (prof > 6 || !esObj(r)) return false; const k = Object.keys(r); if (k.length !== 1) return false;
    switch (k[0]) {
      case "all": case "any": return Array.isArray(r[k[0]]) && r[k[0]].length > 0 && r[k[0]].length <= 20 && r[k[0]].every(x => requisitoValido(x, prof + 1));
      case "ninguno": return r.ninguno === true;   // «sin requisitos» explícito: distinto de requisitos desconocidos (null)
      case "nivel": return ENT(r.nivel) && r.nivel >= 0;
      case "cantidad": return esObj(r.cantidad) && typeof r.cantidad.articulo === "string" && ENT(r.cantidad.min) && r.cantidad.min >= 1;
      case "activo": return typeof r.activo === "string";
      case "capacidad": return esObj(r.capacidad) && typeof r.capacidad.tipo === "string" && ENT(r.capacidad.min) && r.capacidad.min >= 0;
      case "cofrades": return esObj(r.cofrades) && ENT(r.cofrades.min) && r.cofrades.min >= 0;
      default: return false;
    }
  }
  // true / false / null (desconocido: no se da por cumplido)
  function evaluar(r, c) {
    const k = Object.keys(r)[0];
    if (k === "ninguno") return true;
    if (k === "all") { let u = false; for (const x of r.all) { const v = evaluar(x, c); if (v === false) return false; if (v === null) u = true; } return u ? null : true; }
    if (k === "any") { let u = false; for (const x of r.any) { const v = evaluar(x, c); if (v === true) return true; if (v === null) u = true; } return u ? null : false; }
    if (k === "nivel") return ENT(c.nivel) ? c.nivel >= r.nivel : null;
    if (k === "cantidad") return (c.cantidades[r.cantidad.articulo] || 0) >= r.cantidad.min;
    if (k === "activo") return (c.cantidades[r.activo] || 0) >= 1 && c.recibidos.has(r.activo);
    if (k === "capacidad") return esObj(c.capacidad) && ENT(c.capacidad[r.capacidad.tipo]) ? c.capacidad[r.capacidad.tipo] >= r.capacidad.min : null;
    if (k === "cofrades") return ENT(c.cofrades) ? c.cofrades >= r.cofrades.min : null;
    return null;
  }
  function contextoDe(e, ctx) {
    const T = tie(e), rec = new Set(e.inventario.filter(b => typeof b.articuloId === "string").map(b => b.articuloId));
    return { nivel: e.progresion && ENT(e.progresion.nivel) ? e.progresion.nivel : null, cantidades: T.adquiridos, recibidos: rec, capacidad: ctx && ctx.capacidad, cofrades: e.cofrades && ENT(e.cofrades.total) ? e.cofrades.total : null };
  }
  const reservado = e => Object.values(tie(e).pedidos).filter(p => p.estado === "pendiente").reduce((s, p) => s + p.espacio, 0);
  const articuloDe = (ctx, id) => (ctx && ctx.catalogo && Array.isArray(ctx.catalogo.articulos) ? ctx.catalogo.articulos.find(a => a.id === id) : null) || null;

  // Causas exactas de bloqueo (para la ficha) en orden estable; vacío = se puede cotizar
  function bloqueos(e, a, ctx) {
    const b = [], o = ofertable(a);
    if (!o.ok) { b.push({ codigo: "articulo_no_ofertable", faltan: o.faltan }); return b; }
    if (!contratoOk(a)) b.push({ codigo: "contrato_desconocido" });
    const T = tie(e); if (a.unique && ((T.adquiridos[a.id] || 0) > 0 || Object.values(T.pedidos).some(p => p.articuloId === a.id && p.estado === "pendiente"))) b.push({ codigo: "ya_adquirido" });
    if (a.requirements !== null && a.requirements !== undefined) { const v = evaluar(a.requirements, contextoDe(e, ctx)); if (v === false) b.push({ codigo: "requisito_no_cumplido" }); else if (v === null) b.push({ codigo: "requisito_desconocido" }); }
    return b;
  }
  const ficha = (e, a, ctx, anios) => ({ id: a.id, nombre: a.name, descripcion: a.description, precio: a.price_cents, costeAnual: a.recurring_cents, costeTotal: costeTotal(a, anios == null ? 1 : anios), plazoSemanas: a.weeks, acciones: a.actions, efectos: a.effects, bloqueos: bloqueos(e, a, ctx) });

  // ---------- Encargos personalizados: presupuesto de opciones válidas (no texto libre) ----------
  function presupuestarEncargo(tablas, seleccion) {
    if (!esObj(tablas) || !esObj(seleccion)) return { ok: false, codigo: "carga_invalida" };
    let precio = 0, semanas = 0;
    for (const grupo of Object.keys(seleccion)) {
      const t = tablas[grupo]; if (!esObj(t) || typeof seleccion[grupo] !== "string" || !Object.prototype.hasOwnProperty.call(t, seleccion[grupo])) return { ok: false, codigo: "carga_invalida", grupo };
      const op = t[seleccion[grupo]]; if (!esObj(op) || !ENT(op.price_cents) || op.price_cents < 0 || !ENT(op.weeks) || op.weeks < 0) return { ok: false, codigo: "encargo_incompleto", grupo };
      precio += op.price_cents; semanas = Math.max(semanas, op.weeks);
    }
    return ENT(precio) && Object.keys(seleccion).length ? { ok: true, precio, semanas } : { ok: false, codigo: "carga_invalida" };
  }

  const bilingue = c => E().texto(c.conceptoEs, 80) && E().texto(c.conceptoGl, 80);
  const COMANDOS = {
    "publicar-oferta": { propietario: "tienda", escribe: ["tienda"],   // la oferta se guarda con id y caducidad: guardar/cargar no la regenera
      validar: (e, c, ctx) => { if (!esObj(c) || !idOk(c.id) || !idOk(c.articuloId) || !fechaOk(c.venceEl) || c.venceEl < e.calendario.gameDate) return no("carga_invalida"); if (c.id in tie(e).ofertas) return no("ya_existe");
        const k = cfg(ctx); if (!ENT(c.descuentoBps) || c.descuentoBps < k.ofertaMinBps || c.descuentoBps > k.ofertaMaxBps) return no("descuento_fuera_de_rango"); return articuloDe(ctx, c.articuloId) ? null : no("no_existe"); },
      calcular: (b, c) => { const T = tie(b); T.ofertas[c.id] = { articuloId: c.articuloId, descuentoBps: c.descuentoBps, venceEl: c.venceEl, emitida: b.calendario.gameDate }; return { cambios: { tienda: T }, resultado: { id: c.id } }; } },
    "cotizar-articulo": { propietario: "tienda", escribe: ["tienda"],
      validar: (e, c, ctx) => { if (!esObj(c) || !idOk(c.id) || !idOk(c.articuloId)) return no("identificador_invalido"); const T = tie(e); if (c.id in T.cotizaciones || c.id in T.pedidos) return no("ya_existe");
        const a = articuloDe(ctx, c.articuloId); if (!a) return no("no_existe"); const bl = bloqueos(e, a, ctx); if (bl.length) return no(bl[0].codigo);
        if (c.ofertaId !== undefined) { const o = T.ofertas[c.ofertaId]; if (!o || o.articuloId !== a.id || o.venceEl < e.calendario.gameDate) return no("oferta_invalida"); }
        return ctx.catalogo && typeof ctx.catalogo.version === "string" ? null : no("carga_invalida"); },
      calcular: (b, c, api, ctx) => { const T = tie(b), a = articuloDe(ctx, c.articuloId), hoy = b.calendario.gameDate, desc = c.ofertaId !== undefined ? T.ofertas[c.ofertaId].descuentoBps : 0;
        for (const [k, q] of Object.entries(T.cotizaciones)) if (q.vence < hoy) delete T.cotizaciones[k];   // las caducadas no se acumulan
        const precio = a.price_cents - DIN().porcentajeBps(a.price_cents, desc);
        T.cotizaciones[c.id] = { articuloId: a.id, precio, descuentoBps: desc, ofertaId: c.ofertaId === undefined ? null : c.ofertaId, anticipoBps: a.contrato.anticipoBps, reembolsoBps: a.contrato.reembolsoBps, acciones: a.actions, semanas: a.weeks, plazoMeses: ENT(a.plazoMeses) ? a.plazoMeses : null, fabricacionDias: ENT(a.contrato.fabricacionDias) ? a.contrato.fabricacionDias : null, reembolsoAntesBps: ENT(a.contrato.reembolsoAntesBps) ? a.contrato.reembolsoAntesBps : null, reembolsoDespuesBps: ENT(a.contrato.reembolsoDespuesBps) ? a.contrato.reembolsoDespuesBps : null, vidaMeses: ENT(a.vidaMeses) ? a.vidaMeses : null, efectoPersiste: a.efectoPersiste === true, espacio: a.espacio, recurrente: a.recurring_cents, version: ctx.catalogo.version, emitida: hoy, vence: sumarDias(hoy, cfg(ctx).cotizacionDias), estado: "abierta" };
        return { cambios: { tienda: T }, resultado: { precio, vence: T.cotizaciones[c.id].vence } }; } },
    "confirmar-compra": { propietario: ["tienda", "economia", "planificador"], escribe: ["tienda", "economia", "acciones", "encargos"],
      validar: (e, c, ctx) => { if (!esObj(c) || !idOk(c.cotizacionId) || !bilingue(c)) return no("carga_invalida"); const T = tie(e), q = T.cotizaciones[c.cotizacionId]; if (!q) return no("no_existe");
        if (q.estado !== "abierta") return no("cotizacion_usada"); if (q.vence < e.calendario.gameDate) return no("cotizacion_caducada");
        if (!ctx || !ctx.catalogo || ctx.catalogo.version !== q.version) return no("cotizacion_obsoleta"); const a = articuloDe(ctx, q.articuloId); if (!a) return no("cotizacion_obsoleta");
        const bl = bloqueos(e, a, ctx); if (bl.length) return no(bl[0].codigo);
        if (q.espacio > 0) { if (!ENT(ctx.espacioLibre)) return no("espacio_desconocido"); if (ctx.espacioLibre - reservado(e) < q.espacio) return no("sin_espacio"); }
        return F().COMANDOS["formalizar-pedido"].validar(e, { id: c.cotizacionId, precio: q.precio, anticipoBps: q.anticipoBps, acciones: q.acciones, clausula: { reembolsoBps: q.reembolsoBps }, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl, fondo: c.fondo }, ctx); },
      calcular: (b, c, api, ctx) => { const T = tie(b), q = T.cotizaciones[c.cotizacionId];
        const r = F().COMANDOS["formalizar-pedido"].calcular(b, { id: c.cotizacionId, precio: q.precio, anticipoBps: q.anticipoBps, acciones: q.acciones, clausula: { reembolsoBps: q.reembolsoBps }, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl, fondo: c.fondo }, api, ctx);
        q.estado = "usada"; T.pedidos[c.cotizacionId] = { articuloId: q.articuloId, estado: "pendiente", espacio: q.espacio, fechaEntrega: ENT(q.plazoMeses) ? sumarMeses(b.calendario.gameDate, q.plazoMeses) : sumarDias(b.calendario.gameDate, q.semanas * 7), recurrente: q.recurrente,
          contrato: ENT(q.fabricacionDias) ? { anticipoBps: q.anticipoBps, fabricacionDias: q.fabricacionDias, inicioFabricacion: sumarDias(b.calendario.gameDate, q.fabricacionDias), reembolsoAntesBps: q.reembolsoAntesBps, reembolsoDespuesBps: q.reembolsoDespuesBps, vidaMeses: q.vidaMeses, efectoPersiste: q.efectoPersiste } : null };   // condiciones guardadas en el contrato: no cambian retroactivamente
        r.cambios.tienda = T; return r; } },
    "entregar-pedido": { propietario: ["tienda", "economia", "patrimonio"], escribe: ["tienda", "economia", "encargos", "inventario"],
      validar: (e, c) => { if (!esObj(c) || !idOk(c.id) || !bilingue(c)) return no("carga_invalida"); const p = tie(e).pedidos[c.id]; if (!p) return no("no_existe"); if (p.estado !== "pendiente") return no("estado_pedido");
        if (p.fechaEntrega > e.calendario.gameDate) return no("entrega_no_vencida"); return F().COMANDOS["liquidar-pedido"].validar(e, c); },
      calcular: (b, c, api, ctx) => { const T = tie(b), p = T.pedidos[c.id], r = F().COMANDOS["liquidar-pedido"].calcular(b, c, api, ctx);
        r.cambios.inventario = r.cambios.inventario.map(x => x.origen === "pedido:" + c.id ? Object.assign({}, x, { articuloId: p.articuloId }) : x);
        const hoyE = p.fechaEntrega, k = p.contrato || {};   // fecha de entrega pactada (no la de proceso): avance rápido y semanal dan el mismo estado
         r.cambios.inventario = r.cambios.inventario.map(x => x.origen === "pedido:" + c.id ? Object.assign({}, x, { entregado: hoyE, caduca: ENT(k.vidaMeses) && k.vidaMeses > 0 ? sumarMeses(hoyE, k.vidaMeses) : null, efectoPersiste: k.efectoPersiste === true }) : x);
        { const art = articuloDe(ctx, p.articuloId), pz = art && esObj(art.pieza) ? art.pieza : null;   // pieza vestible (mantos): llega al vestidor con su compatibilidad
          if (pz && typeof pz.tipo === "string" && Array.isArray(pz.compatibleCon)) r.cambios.inventario = r.cambios.inventario.map(x => x.origen === "pedido:" + c.id ? Object.assign({}, x, { tipo: pz.tipo, compatibleCon: pz.compatibleCon.slice(), nombre: copia(art.name) }) : x); }
        p.estado = "entregado"; T.adquiridos[p.articuloId] = (T.adquiridos[p.articuloId] || 0) + 1; r.cambios.tienda = T; return r; } },
    "cancelar-compra": { propietario: ["tienda", "economia"], escribe: ["tienda", "economia", "encargos"],
      validar: (e, c) => { if (!esObj(c) || !idOk(c.id) || !bilingue(c)) return no("carga_invalida"); const p = tie(e).pedidos[c.id]; if (!p) return no("no_existe"); if (p.estado !== "pendiente") return no("estado_pedido"); return F().COMANDOS["cancelar-pedido"].validar(e, c); },
      calcular: (b, c, api, ctx) => { const T = tie(b), p = T.pedidos[c.id], k = p.contrato;
        if (k && ENT(k.reembolsoAntesBps) && ENT(k.reembolsoDespuesBps)) { const antes = b.calendario.gameDate < k.inicioFabricacion; b.encargos = b.encargos.map(x => x.id === c.id ? Object.assign({}, x, { reembolsoBps: antes ? k.reembolsoAntesBps : k.reembolsoDespuesBps }) : x); p.faseAlCancelar = antes ? "formalizado" : "en-fabricacion"; }   // D4: antes de fabricar se devuelve el adelanto; después no, y se libera el saldo no ejecutado
        const r = F().COMANDOS["cancelar-pedido"].calcular(b, c, api, ctx); p.estado = "cancelado"; r.cambios.tienda = T; return r; } },
    // Reventa de un artículo recibido: sobre el coste realmente pagado, con porcentaje configurado 40–70 %; el efecto se retira una sola vez
    "vender-articulo": { propietario: ["tienda", "economia", "patrimonio"], escribe: ["tienda", "economia", "inventario"],
      validar: (e, c, ctx) => { if (!esObj(c) || typeof c.id !== "string" || !bilingue(c)) return no("carga_invalida"); const bien = e.inventario.find(x => x.id === c.id); if (!bien || typeof bien.articuloId !== "string") return no("no_existe");
        const a = articuloDe(ctx, bien.articuloId); if (!a || a.resalable !== true) return no("articulo_no_ofertable"); if (bien.protegido === true || bien.prestado === true || bien.expuesto === true || bien.comprometido === true) return no("bien_no_vendible");
        if (!ENT(a.capacity) || a.capacity > 0) return no("capacidad_sin_verificar"); const k = cfg(ctx), bps = ctx && ctx.config && ctx.config.reventaBps; if (!ENT(bps) || bps < k.reventaMinBps || bps > k.reventaMaxBps) return no("reventa_no_disponible");
        return EX().COMANDOS["vender-bien"].validar(e, c, ctx); },
      calcular: (b, c, api, ctx) => { const T = tie(b), bien = b.inventario.find(x => x.id === c.id), r = EX().COMANDOS["vender-bien"].calcular(b, c, api, ctx);
        T.adquiridos[bien.articuloId] = Math.max(0, (T.adquiridos[bien.articuloId] || 0) - 1); T.vendidos[bien.articuloId] = (T.vendidos[bien.articuloId] || 0) + 1; r.cambios.tienda = T; return r; } }
  };

  function problemas(e) {
    const err = [], T = e.tienda; if (!esObj(T)) return ["tienda"]; if (T.v !== 1) err.push("versión");
    for (const k of ["cotizaciones", "ofertas", "pedidos", "adquiridos", "vendidos"]) if (!esObj(T[k])) err.push(k);
    if (err.length) return err;
    if (Object.keys(T.cotizaciones).length > 200 || Object.keys(T.pedidos).length > 100000) err.push("tamaño");
    for (const [id, q] of Object.entries(T.cotizaciones)) if (!idOk(id) || !ENT(q.precio) || q.precio <= 0 || !RE_FECHA.test(q.vence) || !["abierta", "usada"].includes(q.estado) || typeof q.version !== "string" || !ENT(q.espacio)) { err.push("cotización " + id); break; }
    for (const [id, o] of Object.entries(T.ofertas)) if (!idOk(id) || !ENT(o.descuentoBps) || o.descuentoBps <= 0 || o.descuentoBps >= 10000 || !RE_FECHA.test(o.venceEl)) { err.push("oferta " + id); break; }
    const entreg = {};
    for (const [id, p] of Object.entries(T.pedidos)) {
      if (!idOk(id) || !["pendiente", "entregado", "cancelado"].includes(p.estado) || !ENT(p.espacio) || p.espacio < 0 || !RE_FECHA.test(p.fechaEntrega)) { err.push("pedido " + id); continue; }
      const enc = e.encargos.find(x => x.id === id); if (!enc) { err.push("pedido sin encargo " + id); continue; }
      const esperado = { pendiente: "firmado", entregado: "recibido", cancelado: "cancelado" }[p.estado]; if (enc.estado !== esperado) err.push("el pedido " + id + " no coincide con su encargo");
      if (p.estado === "entregado") { entreg[p.articuloId] = (entreg[p.articuloId] || 0) + 1; if (!e.inventario.some(x => x.origen === "pedido:" + id) && !(T.vendidos[p.articuloId] > 0)) err.push("pedido entregado sin bien " + id); }
    }
    for (const a of new Set(Object.keys(entreg).concat(Object.keys(T.adquiridos), Object.keys(T.vendidos)))) {
      if (!ENT(T.adquiridos[a] || 0) || (T.adquiridos[a] || 0) < 0 || !ENT(T.vendidos[a] || 0) || (T.vendidos[a] || 0) < 0) err.push("contadores de " + a);
      else if ((T.adquiridos[a] || 0) !== (entreg[a] || 0) - (T.vendidos[a] || 0)) err.push("adquiridos de " + a + " no cuadra con entregas y ventas");
    }
    return err;
  }
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerCofrades ? global.ManagerCofrades.REGISTRO : (global.ManagerExistencias ? global.ManagerExistencias.REGISTRO : {}), COMANDOS));
  global.ManagerTienda = Object.freeze({ sumarMeses, faseDe: (p, hoy) => (p && p.contrato && p.contrato.inicioFabricacion ? (hoy < p.contrato.inicioFabricacion ? "formalizado" : "en-fabricacion") : null),  CONFIG_REFERENCIA, CATEGORIAS, MENSAJES, mensaje: msg, COMANDOS: Object.freeze(COMANDOS), REGISTRO, faltantes, ofertable, estadoCatalogo, costeTotal, requisitoValido, evaluar, bloqueos, ficha, presupuestarEncargo, sumarDias, problemas });
})(typeof window !== "undefined" ? window : globalThis);
