/* Cofradía Manager V3 · realismo adicional (CMV3-15). Vistas de LECTURA sobre el estado real: no escribe porciones, no mueve dinero, acciones, XP ni RNG.
 * Documentos (factura/recibo/contrato) = vistas del pedido y del libro mayor: emitirlos NO crea movimiento; son «Documento de simulación», sin NIF, firma ni sello.
 * Álbum: lo simulado (cualquier fecha del motor, incluido 2031) va a «ficcion»; solo lo documentado va a «historia»; nunca se mezclan ni se reescribe la historia real.
 * Consumibles: conservación comprobada contra las existencias del motor (sin unidades negativas ni pagos al recontar). Ideas: clasificación técnica PROPUESTA, no aprobación.
 * Decisiones de calendario, maniobras y retorno viven en sus módulos (reloj, procesión); aquí no se reimplementan. */
(function (global) {
  "use strict";
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const txt = x => typeof x === "string" && x.trim().length > 0, ENT = n => Number.isSafeInteger(n);
  const TIPOS_DOC = Object.freeze(["factura", "recibo", "contrato"]);
  const VERSIONES = Object.freeze(["V3.0", "V3.1", "V3.2"]);
  const ROTULO = Object.freeze({ es: "Documento de simulación", gl: "Documento de simulación" });
  const MENSAJES = Object.freeze({ ficcion: { es: "Ficción de la partida: no es historia real.", gl: "Ficción da partida: non é historia real." }, sinPago: { es: "Aún no hay pago registrado.", gl: "Aínda non hai pago rexistrado." } });
  const err = (codigo, mensaje) => ({ ok: false, codigo, mensaje });
  const msg = (k, i) => MENSAJES[k][i === "gl" ? "gl" : "es"];

  // Importes del pedido a partir del libro (movimientos con proyecto = id del pedido) y de los compromisos pendientes.
  function importes(e, id) {
    const pagado = (e.libro.movimientos || []).filter(m => m.proyecto === id && m.importe < 0).reduce((s, m) => s - m.importe, 0);
    const devuelto = (e.libro.movimientos || []).filter(m => m.proyecto === id && m.importe > 0).reduce((s, m) => s + m.importe, 0);
    const c = e.economia && e.economia.compromisos && e.economia.compromisos[id];
    return { pagadoCents: pagado, devueltoCents: devuelto, pendienteCents: c && ENT(c.importe) ? c.importe : 0 };
  }
  function documento(e, tipo, pedidoId, o) {
    const idioma = o && o.idioma === "gl" ? "gl" : "es";
    if (!TIPOS_DOC.includes(tipo)) return err("tipo_invalido", "tipo de documento no válido");
    const p = e && e.tienda && e.tienda.pedidos && e.tienda.pedidos[pedidoId];
    if (!p) return err("pedido_inexistente", "no existe el pedido");
    const m = importes(e, pedidoId);
    if (tipo === "recibo" && m.pagadoCents <= 0) return err("sin_pago", msg("sinPago", idioma));
    return { ok: true, tipo, docId: "SIM-" + tipo.toUpperCase() + "-" + pedidoId, rotulo: ROTULO[idioma], idioma, version: 1, pedidoId, articuloId: p.articuloId, estadoPedido: p.estado, fechaEntrega: p.fechaEntrega,
      fechaEmision: e.calendario.gameDate, careerId: e.careerId, revisionOrigen: e.revision, importes: m, nif: null, firma: null, sello: null, generaMovimiento: false, proveedor: "ficticio" };
  }

  // Comparación de presupuestos: coste total/plazo/mantenimiento; el total solo si se da un horizonte de mantenimiento explícito (no se inventa).
  function comparar(ofertas, o) {
    if (!Array.isArray(ofertas) || ofertas.length < 2) return err("pocas_ofertas", "se necesitan al menos dos presupuestos");
    const per = o && ENT(o.periodosMantenimiento) && o.periodosMantenimiento >= 0 ? o.periodosMantenimiento : null;
    const ids = new Set();
    for (const x of ofertas) { if (!esObj(x) || !txt(x.id) || ids.has(x.id) || !ENT(x.precioCents) || x.precioCents < 0 || !ENT(x.plazoSemanas) || x.plazoSemanas < 0 || !ENT(x.mantenimientoCents) || x.mantenimientoCents < 0) return err("oferta_invalida", "presupuesto inválido"); if (x.proveedorFicticio !== true) return err("proveedor_no_ficticio", "el proveedor debe marcarse como ficticio"); ids.add(x.id); }
    const f = ofertas.map(x => ({ id: x.id, precioCents: x.precioCents, plazoSemanas: x.plazoSemanas, mantenimientoCents: x.mantenimientoCents, totalCents: per === null ? null : x.precioCents + x.mantenimientoCents * per }));
    const clave = a => (a.totalCents === null ? a.precioCents : a.totalCents);
    f.sort((a, b) => clave(a) - clave(b) || a.plazoSemanas - b.plazoSemanas || (a.id < b.id ? -1 : 1));
    return { ok: true, horizonteDefinido: per !== null, ordenado: f, masBarato: f[0].id };
  }

  // Álbum: separa ficción simulada y historia documentada. Cualquier hecho del estado (pedidos, movimientos, agenda) es ficción; la historia solo viene de entradas documentadas.
  function album(e, historia, idioma) {
    const ficcion = [];
    (e.libro.movimientos || []).forEach(m => ficcion.push({ fecha: m.fecha, ref: m.id, tipo: "movimiento", origen: "simulado" }));
    Object.keys((e.tienda && e.tienda.pedidos) || {}).sort().forEach(id => ficcion.push({ fecha: e.tienda.pedidos[id].fechaEntrega, ref: id, tipo: "pedido", origen: "simulado" }));
    const ag = e.calendario && e.calendario.agenda && e.calendario.agenda.programadas;
    if (esObj(ag)) Object.keys(ag).sort().forEach(k => ficcion.push({ fecha: ag[k].fecha || null, ref: k, tipo: "acto", origen: "simulado" }));
    const hist = (Array.isArray(historia) ? historia : []).filter(h => esObj(h) && h.documentado === true && txt(h.fuente) && /^\d{4}-\d{2}-\d{2}$/.test(h.fecha || "")).map(h => ({ fecha: h.fecha, ref: h.id, tipo: "efemeride", origen: "historico", fuente: h.fuente }));
    ficcion.sort((a, b) => (a.fecha || "9999") < (b.fecha || "9999") ? -1 : (a.fecha || "9999") > (b.fecha || "9999") ? 1 : a.ref < b.ref ? -1 : 1);
    return { ficcion: ficcion.map(x => Object.assign({}, x, { aviso: msg("ficcion", idioma) })), historia: hist, separados: true, reescribeHistoria: false };
  }

  // Conservación de consumibles al pasar de temporada: existencias idénticas, sin negativos y sin movimientos de dinero nuevos por recontar.
  const stock = x => x.inicial + x.recibidas - x.vendidas - x.consumidas;
  function stocks(e) { const o = {}; const ex = (e.economia && e.economia.existencias) || {}; Object.keys(ex).sort().forEach(k => { o[k] = stock(ex[k]); }); return o; }
  function conservacion(antes, despues) {
    const a = stocks(antes), d = stocks(despues), difs = [], neg = [];
    for (const k of Object.keys(a)) if (a[k] !== d[k]) difs.push(k);
    for (const k of Object.keys(d)) { if (d[k] < 0) neg.push(k); if (!(k in a)) difs.push(k); }
    const nuevos = (despues.libro.movimientos || []).length - (antes.libro.movimientos || []).length;
    return { ok: difs.length === 0 && neg.length === 0 && nuevos === 0, diferencias: difs, negativos: neg, movimientosNuevos: nuevos, stocks: d };
  }

  // Registro de ideas del §23: se conservan todas; clasificación propuesta; las opcionales (V3.1+) nunca bloquean la entrega V3.0; no se atribuyen números M no recuperados.
  function ideas(lista) {
    const problemas = [], ids = new Set();
    if (!Array.isArray(lista) || !lista.length) return { ok: false, problemas: ["registro_vacio"] };
    for (const i of lista) { if (!esObj(i) || !txt(i.id) || !txt(i.idea)) { problemas.push("idea_invalida"); continue; } if (ids.has(i.id)) problemas.push(i.id + ":duplicada"); ids.add(i.id);
      if (!VERSIONES.includes(i.version_proposed)) problemas.push(i.id + ":version_invalida"); if (i.original_measure_id !== null) problemas.push(i.id + ":medida_inventada");
      if (!/propuesta/.test(i.approval_status || "")) problemas.push(i.id + ":aprobacion_no_propuesta"); }
    const por = v => lista.filter(i => i.version_proposed === v).map(i => i.id);
    return { ok: problemas.length === 0, problemas, total: lista.length, v30: por("V3.0"), v31: por("V3.1"), v32: por("V3.2"), medidasNumeradasRecuperadas: lista.filter(i => i.original_measure_id !== null).length, bloqueanV30: por("V3.0").length > 0 ? "solo_V3.0" : "ninguna", aprobadas: 0 };
  }
  const problemas = e => [];
  global.ManagerRealismo = Object.freeze({ TIPOS_DOC, VERSIONES, ROTULO, MENSAJES, documento, comparar, album, stocks, conservacion, ideas, problemas });
})(typeof window !== "undefined" ? window : globalThis);
