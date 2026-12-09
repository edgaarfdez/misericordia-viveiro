/* Cofradía Manager V3 · motor económico, subtrabajo B (CMV3-03-02): préstamos, capacidad de deuda, saneamiento y pedidos.
 * Sin DOM. Importes en céntimos enteros. Se apoya en ManagerEconomia (libro, resumen, fondos) y ManagerContratos (tubería de comandos).
 *
 * Todos los parámetros (mínimos, plazos, tipos, 30 % propio, reserva de 5.000 €, servicio ≤ 75 %) son REFERENCIAS del encargo §40,
 * no decisiones originales recuperadas: viven en CONFIG_REFERENCIA, son configurables mediante ctx.config y quedan marcados como tales.
 * La previsión de superávit y los ahorros netos los aporta el integrador (ctx.prevision); si faltan, la capacidad es DESCONOCIDA y no se contrata.
 * Amortización: propuesta técnica de principal constante con interés sobre el saldo inicial; no es un sistema original recuperado. La cuota
 * constante no se cotiza porque el motor no la implementa. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, E = () => global.ManagerEconomia, DIN = () => X().dinero;
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);

  const CONFIG_REFERENCIA = Object.freeze({
    estado: "referencia_no_aprobada", fuente: "ENCARGO §40",
    prestamoMinimo: 100000, aniosMin: 1, aniosMax: 15, tipoMinBps: 300, tipoMaxBps: 700, propiaMinBps: 3000,
    reservaReferencia: 500000, servicioMaxBps: 7500, destinos: Object.freeze(["instalacion", "gran-compra"]), sistemas: Object.freeze(["principal-constante"])
  });
  const MENSAJES = Object.freeze({
    destino_no_elegible: { es: "Solo las instalaciones y las grandes compras pueden financiarse con préstamo.", gl: "Só as instalacións e as grandes compras poden financiarse con préstamo." },
    prestamo_minimo: { es: "El principal no alcanza el mínimo de préstamo.", gl: "O principal non alcanza o mínimo de préstamo." },
    plazo_invalido: { es: "El plazo está fuera del rango permitido.", gl: "O prazo está fóra do rango permitido." },
    tipo_invalido: { es: "El tipo de interés está fuera del rango permitido.", gl: "O tipo de xuro está fóra do rango permitido." },
    aportacion_insuficiente: { es: "La aportación propia no alcanza el mínimo.", gl: "A achega propia non alcanza o mínimo." },
    capacidad_desconocida: { es: "No hay previsión de superávit: la capacidad de endeudamiento es desconocida.", gl: "Non hai previsión de superávit: a capacidade de endebedamento é descoñecida." },
    servicio_excedido: { es: "El servicio anual de la deuda supera el límite de capacidad.", gl: "O servizo anual da débeda supera o límite de capacidade." },
    sistema_no_disponible: { es: "Ese sistema de amortización no está disponible.", gl: "Ese sistema de amortización non está dispoñible." },
    cuota_no_pendiente: { es: "Esa cuota no es la siguiente pendiente.", gl: "Esa cota non é a seguinte pendente." },
    puede_pagarse: { es: "Hay tesorería libre para pagar la cuota: debe pagarse.", gl: "Hai tesouraría libre para pagar a cota: debe pagarse." },
    obligaciones_pendientes: { es: "Hay obligaciones pendientes de ese préstamo.", gl: "Hai obrigas pendentes dese préstamo." },
    clausula_faltante: { es: "Falta la cláusula de cancelación: no se puede formalizar el contrato.", gl: "Falta a cláusula de cancelación: non se pode formalizar o contrato." },
    acciones_insuficientes: { es: "No quedan acciones suficientes.", gl: "Non quedan accións suficientes." },
    estado_pedido: { es: "El pedido no está en un estado que permita esta operación.", gl: "O pedido non está nun estado que permita esta operación." },
    ya_recibido: { es: "El bien ya se incorporó al inventario.", gl: "O ben xa se incorporou ao inventario." }
  });
  const msg = (c, i) => (MENSAJES[c] || E().MENSAJES[c] || E().MENSAJES.carga_invalida)[i === "gl" ? "gl" : "es"];
  const no = c => ({ codigo: c, mensaje: msg(c, "es") });
  const ENT = n => Number.isSafeInteger(n);
  const cfgDe = ctx => Object.assign({}, CONFIG_REFERENCIA, ctx && ctx.config);
  const techoProporcion = (v, bps) => { const p = v * bps; if (!Number.isSafeInteger(p)) throw new Error("importe fuera de rango"); const q = p + 9999; return (q - (q % 10000)) / 10000; };
  const sueloProporcion = (v, bps) => { const p = v * bps; if (!Number.isSafeInteger(p)) throw new Error("importe fuera de rango"); return (p - (p % 10000)) / 10000; };

  // ---------- Calendario: principal constante (principal // años; los céntimos restantes, de uno en uno en los últimos años) ----------
  function calendario(principal, anios, tipoBps, desde) {
    const base = Math.floor(principal / anios), resto = principal - base * anios, out = []; let saldo = principal;
    for (let i = 1; i <= anios; i++) {
      const pr = base + (i > anios - resto ? 1 : 0), interes = DIN().porcentajeBps(saldo, tipoBps);
      out.push({ cuota: (desde || 0) + i, principal: pr, interes, saldoFinal: saldo - pr }); saldo -= pr;
    }
    return out;
  }
  const servicio = c => c.principal + c.interes;

  // ---------- Cotización ----------
  function cotizar(estado, p, ctx) {
    const cfg = cfgDe(ctx), Eco = E(), motivos = [], adv = [];
    if (!esObj(p) || !ENT(p.precio) || p.precio <= 0 || !ENT(p.aportacionPropia) || p.aportacionPropia < 0 || p.aportacionPropia > p.precio) return { valido: false, motivos: ["importe_invalido"] };
    if (!cfg.destinos.includes(p.destino)) motivos.push("destino_no_elegible");
    if (!cfg.sistemas.includes(p.sistema === undefined ? "principal-constante" : p.sistema)) motivos.push("sistema_no_disponible");
    if (!ENT(p.anios) || p.anios < cfg.aniosMin || p.anios > cfg.aniosMax) motivos.push("plazo_invalido");
    if (!ENT(p.tipoBps) || p.tipoBps < cfg.tipoMinBps || p.tipoBps > cfg.tipoMaxBps) motivos.push("tipo_invalido");
    const minPropia = techoProporcion(p.precio, cfg.propiaMinBps), principal = p.precio - p.aportacionPropia;
    if (p.aportacionPropia < minPropia) motivos.push("aportacion_insuficiente");
    if (principal < cfg.prestamoMinimo) motivos.push("prestamo_minimo");
    const r = { valido: false, motivos, sistema: "principal-constante", principal, aportacionPropia: p.aportacionPropia, aportacionMinima: minPropia, tipoBps: p.tipoBps, anios: p.anios, reservaReferencia: cfg.reservaReferencia, advertencias: adv };
    if (motivos.includes("plazo_invalido") || motivos.includes("tipo_invalido") || principal <= 0) return r;
    r.calendario = calendario(principal, p.anios, p.tipoBps); r.interesTotal = Eco.suma(r.calendario.map(c => c.interes)); r.servicioMaximoAnual = Math.max(...r.calendario.map(servicio));
    const prev = ctx && ctx.prevision, res = Eco.resumen(estado);
    // Capacidad: servicio anual (este préstamo + las próximas cuotas de los vigentes) ≤ 75 % de (superávit previsto + ahorros netos documentados)
    r.servicioVigente = Eco.suma(Object.values(Eco.eco(estado).prestamos).map(l => (l.calendario && l.pagadas < l.calendario.length) ? servicio(l.calendario[l.pagadas]) : 0));
    if (!prev || !ENT(prev.superavitPrevisto) || (prev.ahorrosNetos !== undefined && (!ENT(prev.ahorrosNetos) || prev.ahorrosNetos < 0))) { motivos.push("capacidad_desconocida"); r.limiteServicio = null; }
    else { const base = Math.max(0, prev.superavitPrevisto) + (prev.ahorrosNetos || 0); r.limiteServicio = sueloProporcion(base, cfg.servicioMaxBps); r.ahorrosDocumentados = prev.ahorrosNetos !== undefined;
      if (r.servicioMaximoAnual + r.servicioVigente > r.limiteServicio) motivos.push("servicio_excedido"); }
    if (res.libre < p.aportacionPropia) motivos.push("caja_libre_insuficiente");
    r.reservaPosterior = res.libre - p.aportacionPropia;
    if (r.reservaPosterior < cfg.reservaReferencia) adv.push("reserva_por_debajo_de_la_referencia");   // se muestra; no prohíbe el crédito por sí sola
    r.valido = motivos.length === 0; return r;
  }
  function capacidad(estado, prev, ctx) {
    const cfg = cfgDe(ctx), Eco = E(), res = Eco.resumen(estado);
    const vig = Eco.suma(Object.values(Eco.eco(estado).prestamos).map(l => (l.calendario && l.pagadas < l.calendario.length) ? servicio(l.calendario[l.pagadas]) : 0));
    const r = { servicioVigente: vig, deuda: res.deuda, libre: res.libre, reservaReferencia: cfg.reservaReferencia, reservaCumplida: res.libre >= cfg.reservaReferencia, limiteServicio: null, margen: null, conocida: false };
    if (prev && ENT(prev.superavitPrevisto) && (prev.ahorrosNetos === undefined || (ENT(prev.ahorrosNetos) && prev.ahorrosNetos >= 0))) { r.limiteServicio = sueloProporcion(Math.max(0, prev.superavitPrevisto) + (prev.ahorrosNetos || 0), cfg.servicioMaxBps); r.margen = r.limiteServicio - vig; r.conocida = true; }
    return r;
  }
  // Plan de saneamiento: muestra vencimientos, gastos reducibles y recuperación; no declara quiebra
  function planSaneamiento(estado, o, ctx) {
    o = o || {}; const Eco = E(), res = Eco.resumen(estado), D = Eco.eco(estado);
    const vencimientos = [];
    for (const [id, l] of Object.entries(D.prestamos)) if (l.calendario && l.pagadas < l.calendario.length) { const c = l.calendario[l.pagadas]; vencimientos.push({ tipo: "cuota-prestamo", prestamo: id, cuota: c.cuota, principal: c.principal, interes: c.interes, importe: servicio(c) }); }
    for (const [id, ob] of Object.entries(D.obligaciones)) vencimientos.push({ tipo: "obligacion", id, importe: ob.importe });
    vencimientos.sort((a, b) => (a.prestamo || a.id).localeCompare(b.prestamo || b.id));
    const reducibles = Array.isArray(o.gastosReducibles) ? o.gastosReducibles.filter(g => esObj(g) && ENT(g.importe) && g.importe > 0 && typeof g.categoria === "string") : null;
    const total = Eco.suma(vencimientos.map(v => v.importe)), reducible = reducibles ? Eco.suma(reducibles.map(g => g.importe)) : null;
    const hueco = Math.max(0, total - Math.max(0, res.libre));
    const r = { vencimientos, totalVencimientos: total, libre: res.libre, hueco, gastosReducibles: reducibles, totalReducible: reducible, impagada: res.obligacionesTotales, quiebra: false,
      recuperacion: null, aviso: hueco > 0 ? "obligacion_pendiente_sin_tesoreria" : null };
    if (reducible !== null) r.cubreHueco = reducible >= hueco;
    if (o.superavitPrevisto !== undefined && ENT(o.superavitPrevisto)) { r.recuperacion = { superavitPrevisto: o.superavitPrevisto, margenAnual: o.superavitPrevisto - total, anios: (o.superavitPrevisto - total) > 0 && hueco > 0 ? Math.ceil(hueco / (o.superavitPrevisto - total)) : (hueco === 0 ? 0 : null) }; }
    return r;
  }

  // ---------- Comandos ----------
  const meta = E => E.meta, texto = (v, n) => E().texto(v, n);
  const bilingue = c => texto(c.conceptoEs, 80) && texto(c.conceptoGl, 80);
  const idOk = v => typeof v === "string" && E().RE_ID.test(v);
  function prestamoPend(l) { return l.desembolsado - l.amortizado; }
  // Fecha de vencimiento: aniversario de la firma (k años después). El 29 de febrero pasa al último día de febrero si el año no es bisiesto.
  function fechaVto(firma, k) {
    const y = Number(firma.slice(0, 4)) + k, mm = firma.slice(5, 7); let d = firma.slice(8, 10);
    if (mm === "02" && d === "29") { const bis = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; d = bis ? "29" : "28"; }
    return String(y).padStart(4, "0") + "-" + mm + "-" + d;
  }
  function pagoCuota(b, id, cuota, c, devengar) {
    const Eco = E(), D = Eco.eco(b), l = D.prestamos[id], cal = l.calendario[cuota - 1], movs = [], mt = { conceptoEs: c.conceptoEs || "Cuota del préstamo " + id, conceptoGl: c.conceptoGl || "Cota do préstamo " + id };
    l.pagadas = cuota;
    if (devengar) { D.obligaciones[id + "-c" + cuota] = { tipo: "cuota-prestamo", prestamo: id, cuota, principal: cal.principal, interes: cal.interes, importe: servicio(cal) }; return { D, movs }; }
    l.amortizado += cal.principal;
    if (cal.principal > 0) movs.push(Object.assign({ fondo: Eco.fondoDe(c), importe: -cal.principal }, Eco.meta({ ambito: "financiacion", categoria: "prestamo-amortizacion", conceptoEs: mt.conceptoEs, conceptoGl: mt.conceptoGl })));
    if (cal.interes > 0) movs.push(Object.assign({ fondo: Eco.fondoDe(c), importe: -cal.interes }, Eco.meta({ ambito: "ordinario", categoria: "intereses", conceptoEs: "Intereses de " + id + " (cuota " + cuota + ")", conceptoGl: "Xuros de " + id + " (cota " + cuota + ")" })));
    return { D, movs };
  }
  const COMANDOS = {
    "contratar-prestamo": { propietario: "economia", escribe: ["economia"],
      validar: (e, c, ctx) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); if (c.id in E().eco(e).prestamos) return no("ya_existe"); if (!bilingue(c)) return no("concepto_invalido");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente");
        const q = cotizar(e, c, ctx); return q.valido ? null : no(q.motivos[0]);
      },
      calcular: (b, c, api, ctx) => {
        const Eco = E(), q = cotizar(b, c, ctx), D = Eco.eco(b);
        const firma = b.calendario.gameDate;   // regla de simulación (decisión V3 de esta conversación): pagos anuales, primer vencimiento un año después de la firma
        D.prestamos[c.id] = { principal: q.principal, desembolsado: q.principal, amortizado: 0, anios: q.anios, tipoBps: q.tipoBps, sistema: q.sistema, destino: c.destino, precio: c.precio, aportacionPropia: c.aportacionPropia, calendario: q.calendario.map(x => Object.assign({}, x, { fecha: fechaVto(firma, x.cuota) })), pagadas: 0, firma, primerVencimiento: fechaVto(firma, 1) };
        return { cambios: { economia: D }, movimientos: [Object.assign({ fondo: Eco.fondoDe(c), importe: q.principal }, Eco.meta({ ambito: "financiacion", categoria: "prestamo-desembolso", conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))],
          resultado: { principal: q.principal, interesTotal: q.interesTotal, servicioMaximoAnual: q.servicioMaximoAnual, advertencias: q.advertencias } };
      } },
    "pagar-cuota": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); const l = E().eco(e).prestamos[c.id]; if (!l || !l.calendario) return no("no_existe");
        if (c.cuota !== l.pagadas + 1 || c.cuota > l.calendario.length) return no("cuota_no_pendiente");
        if (E().resumen(e).libre < servicio(l.calendario[c.cuota - 1])) return no("caja_libre_insuficiente");
        return null;
      },
      calcular: (b, c) => { const r = pagoCuota(b, c.id, c.cuota, c, false); return { cambios: { economia: r.D }, movimientos: r.movs, resultado: { cuota: c.cuota, deudaPendiente: prestamoPend(r.D.prestamos[c.id]) } }; } },
    // La deuda impagada genera una obligación y un aviso, nunca una quiebra aleatoria. Solo si no hay tesorería libre.
    "devengar-cuota": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); const l = E().eco(e).prestamos[c.id]; if (!l || !l.calendario) return no("no_existe");
        if (c.cuota !== l.pagadas + 1 || c.cuota > l.calendario.length) return no("cuota_no_pendiente");
        return E().resumen(e).libre >= servicio(l.calendario[c.cuota - 1]) ? no("puede_pagarse") : null;
      },
      calcular: (b, c) => { const r = pagoCuota(b, c.id, c.cuota, c, true); return { cambios: { economia: r.D }, efectos: [{ tipo: "aviso", codigo: "obligacion_pendiente", obligacion: c.id + "-c" + c.cuota, importe: servicio(r.D.prestamos[c.id].calendario[c.cuota - 1]) }], resultado: { obligacion: c.id + "-c" + c.cuota } }; } },
    "pagar-obligacion": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); const o = E().eco(e).obligaciones[c.id]; if (!o) return no("no_existe");
        return E().resumen(e).libre < o.importe ? no("caja_libre_insuficiente") : null;
      },
      calcular: (b, c) => {
        const Eco = E(), D = Eco.eco(b), o = D.obligaciones[c.id], movs = [], t = { conceptoEs: "Pago de la obligación " + c.id, conceptoGl: "Pago da obriga " + c.id };
        delete D.obligaciones[c.id]; D.prestamos[o.prestamo].amortizado += o.principal;
        if (o.principal > 0) movs.push(Object.assign({ fondo: Eco.fondoDe(c), importe: -o.principal }, Eco.meta(Object.assign({ ambito: "financiacion", categoria: "prestamo-amortizacion" }, t))));
        if (o.interes > 0) movs.push(Object.assign({ fondo: Eco.fondoDe(c), importe: -o.interes }, Eco.meta(Object.assign({ ambito: "ordinario", categoria: "intereses" }, t))));
        return { cambios: { economia: D }, movimientos: movs, resultado: { pagado: o.importe } };
      } },
    // Amortización anticipada: sin penalización y sin interés futuro no devengado (los intereses solo se devengan al pagar cada cuota, sobre el saldo inicial)
    "amortizar-anticipado": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); const D = E().eco(e), l = D.prestamos[c.id]; if (!l || !l.calendario) return no("no_existe");
        if (Object.values(D.obligaciones).some(o => o.prestamo === c.id)) return no("obligaciones_pendientes");
        if (!ENT(c.importe) || c.importe <= 0) return no("importe_invalido");
        const pend = l.desembolsado - l.amortizado; if (c.importe > pend) return no("exceso_amortizacion");
        if (E().resumen(e).libre < c.importe) return no("caja_libre_insuficiente"); return bilingue(c) ? null : no("concepto_invalido");
      },
      calcular: (b, c) => {
        const Eco = E(), D = Eco.eco(b), l = D.prestamos[c.id], k = l.pagadas, prevSaldo = k === 0 ? l.principal : l.calendario[k - 1].saldoFinal;
        const anticipada = (l.calendario[k].anticipada || 0) + c.importe, saldoIni = prevSaldo - anticipada, restan = l.calendario.length - k;
        const resto = saldoIni === 0 ? Array.from({ length: restan }, (_, i) => ({ cuota: k + i + 1, principal: 0, interes: 0, saldoFinal: 0 })) : calendario(saldoIni, restan, l.tipoBps, k);
        resto[0].anticipada = anticipada;   // los intereses de los periodos siguientes se recalculan sobre el saldo menor: ningún interés futuro no devengado
        l.calendario = l.calendario.slice(0, k).concat(resto); if (l.firma) l.calendario.forEach(x => { if (!x.fecha) x.fecha = fechaVto(l.firma, x.cuota); }); l.amortizado += c.importe;
        if (saldoIni === 0) l.pagadas = l.calendario.length;   // saldada: no quedan cuotas
        return { cambios: { economia: D }, movimientos: [Object.assign({ fondo: Eco.fondoDe(c), importe: -c.importe }, Eco.meta({ ambito: "financiacion", categoria: "prestamo-amortizacion", conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))],
          resultado: { deudaPendiente: prestamoPend(l), penalizacion: 0 } };
      } },
    // Pedido (compra con anticipo y compromiso). Operación compuesta: economía + acciones + encargos (cada porción conserva su propietario).
    "formalizar-pedido": { propietario: ["economia", "planificador", "tienda"], escribe: ["economia", "acciones", "encargos"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido");
        if (!ENT(c.precio) || c.precio <= 0 || !ENT(c.anticipoBps) || c.anticipoBps < 0 || c.anticipoBps > 10000 || !ENT(c.acciones) || c.acciones < 0) return no("importe_invalido");
        if (!esObj(c.clausula) || !ENT(c.clausula.reembolsoBps) || c.clausula.reembolsoBps < 0 || c.clausula.reembolsoBps > 10000) return no("clausula_faltante");   // sin cláusula no se inventa penalización
        if (!bilingue(c)) return no("concepto_invalido"); if (e.encargos.some(x => x.id === c.id)) return no("ya_existe");
        if (!ENT(e.acciones.disponibles) || e.acciones.disponibles < c.acciones) return no("acciones_insuficientes");
        return E().resumen(e).libre < c.precio ? no("caja_libre_insuficiente") : null;
      },
      calcular: (b, c) => {
        const Eco = E(), D = Eco.eco(b), anticipo = DIN().porcentajeBps(c.precio, c.anticipoBps), resto = c.precio - anticipo, movs = [];
        if (anticipo > 0) movs.push(Object.assign({ fondo: Eco.fondoDe(c), importe: -anticipo }, Eco.meta({ ambito: "inversion", categoria: "anticipo-encargo", proyecto: c.id, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl })));
        if (resto > 0) D.compromisos[c.id] = { importe: resto, ref: "pedido:" + c.id, ambito: "inversion" };
        const encargos = b.encargos.concat([{ id: c.id, estado: "firmado", precio: c.precio, anticipo, restante: resto, reembolsoBps: c.clausula.reembolsoBps, espacioReservado: true, recibido: false }]);
        return { cambios: { economia: D, acciones: Object.assign({}, b.acciones, { disponibles: b.acciones.disponibles - c.acciones }), encargos }, movimientos: movs, resultado: { anticipo, restante: resto, accionesRestantes: b.acciones.disponibles - c.acciones } };
      } },
    "liquidar-pedido": { propietario: ["economia", "tienda", "patrimonio"], escribe: ["economia", "encargos", "inventario"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); const p = e.encargos.find(x => x.id === c.id); if (!p) return no("no_existe");
        if (p.estado !== "firmado") return no("estado_pedido"); if (e.inventario.some(x => x.origen === "pedido:" + c.id)) return no("ya_recibido");
        return bilingue(c) ? null : no("concepto_invalido");
      },
      calcular: (b, c) => {
        const Eco = E(), D = Eco.eco(b), p = b.encargos.find(x => x.id === c.id), movs = [];
        delete D.compromisos[c.id];
        if (p.restante > 0) movs.push(Object.assign({ fondo: Eco.fondoDe(c), importe: -p.restante }, Eco.meta({ ambito: "inversion", categoria: "liquidacion-encargo", proyecto: c.id, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl })));
        return { cambios: { economia: D, encargos: b.encargos.map(x => x.id === c.id ? Object.assign({}, x, { estado: "recibido", restante: 0, recibido: true }) : x), inventario: b.inventario.concat([{ id: "bien-" + c.id, origen: "pedido:" + c.id, costePagado: p.precio }]) }, movimientos: movs, resultado: { pagado: p.restante } };
      } },
    "cancelar-pedido": { propietario: ["economia", "tienda"], escribe: ["economia", "encargos"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); const p = e.encargos.find(x => x.id === c.id); if (!p) return no("no_existe");
        if (p.estado !== "firmado") return no("estado_pedido"); return bilingue(c) ? null : no("concepto_invalido");
      },
      calcular: (b, c) => {
        const Eco = E(), D = Eco.eco(b), p = b.encargos.find(x => x.id === c.id), reembolso = sueloProporcion(p.anticipo, p.reembolsoBps), movs = [];   // nunca más de lo pagado
        delete D.compromisos[c.id];
        if (reembolso > 0) movs.push(Object.assign({ fondo: Eco.fondoDe(c), importe: reembolso }, Eco.meta({ ambito: "inversion", categoria: "reembolso-encargo", proyecto: c.id, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl })));
        return { cambios: { economia: D, encargos: b.encargos.map(x => x.id === c.id ? Object.assign({}, x, { estado: "cancelado", restante: 0, espacioReservado: false }) : x) }, movimientos: movs, resultado: { reembolso, perdido: p.anticipo - reembolso } };
      } }
  };

  global.ManagerFinanciacion = Object.freeze({ CONFIG_REFERENCIA, MENSAJES, mensaje: msg, COMANDOS: Object.freeze(COMANDOS), calendario, fechaVto, cotizar, capacidad, planSaneamiento,
    REGISTRO: Object.freeze(Object.assign({}, global.ManagerEconomia ? global.ManagerEconomia.COMANDOS : {}, COMANDOS)) });
})(typeof window !== "undefined" ? window : globalThis);
