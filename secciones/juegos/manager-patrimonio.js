/* Cofradía Manager V3 · patrimonio (CMV3-07). Sin DOM. Pasa por ManagerContratos; propietario «patrimonio» (porciones `patrimonio` e `inventario`).
 * Subtrabajo A: inventario inicial protegido (incluido el antiguo trono, ya en almacén: sin cargo ni compra ni penalización de capacidad), vestidor sin coste,
 * fichas históricas separadas del estado de simulación, restauración, exposición, préstamos y revisiones por lote. Sin deterioro físico simulado.
 * Estado, material, dimensiones y valor de las piezas protegidas permanecen null (desconocidos). Un presupuesto, plazo o profesional desconocidos bloquean la restauración.
 * No se asignan nombres ni precios a mantos históricos; los cinco mantos simulados son artículos del catálogo de la tienda. Datos originales ausentes → bloqueados, no inventados. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, E = () => global.ManagerEconomia;
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/, RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
  // Datos aprobados (§15 y patrimonio-inicial-protegido.json): lo demás es desconocido (null)
  const PATRIMONIO_INICIAL = Object.freeze([
    { id: "ecce-homo", tipo: "imagen", nombre: { es: "Santísimo Ecce-Homo", gl: "Santísimo Ecce-Homo" }, ubicacion: null, fuente: "ENCARGO §15" },
    { id: "clemencia", tipo: "imagen", nombre: { es: "Nuestra Señora de la Clemencia", gl: "Nuestra Señora de la Clemencia" }, ubicacion: null, fuente: "ENCARGO §15; nombre oficial conservado" },
    { id: "trono-ecce", tipo: "trono", nombre: { es: "Trono actual del Ecce-Homo", gl: "Trono actual do Ecce-Homo" }, ubicacion: null, fuente: "ENCARGO §15" },
    { id: "trono-clemencia", tipo: "trono", nombre: { es: "Trono actual de la Clemencia", gl: "Trono actual da Clemencia" }, ubicacion: null, fuente: "ENCARGO §15" },
    { id: "trono-antiguo-ecce", tipo: "trono", nombre: { es: "Antiguo trono del Ecce-Homo", gl: "Antigo trono do Ecce-Homo" }, ubicacion: "almacen", fuente: "Edgar según ENCARGO §15: ya en almacén" }
  ]);
  const IMAGENES = Object.freeze(PATRIMONIO_INICIAL.filter(p => p.tipo === "imagen").map(p => p.id));
  const TIPOS = Object.freeze(["manto", "corona", "saya", "toca", "complemento", "orfebreria", "insignia", "habito", "hachon", "enser", "trono", "imagen", "otro"]);
  const SLOTS = Object.freeze(["manto", "corona", "saya", "toca", "complemento", "insignia", "habito"]);   // piezas que se visten (los demás tipos no van en el vestidor)
  const EVENTOS = Object.freeze(["alta", "procedencia", "uso", "restauracion", "exposicion", "prestamo", "revision", "donacion", "estudio"]);
  const MENSAJES = Object.freeze({
    ya_iniciado: { es: "El patrimonio inicial ya está registrado.", gl: "O patrimonio inicial xa está rexistrado." },
    patrimonio_no_iniciado: { es: "Falta registrar el patrimonio inicial.", gl: "Falta rexistrar o patrimonio inicial." },
    pieza_no_recibida: { es: "La pieza no está recibida: un pedido pendiente no se puede usar.", gl: "A peza non está recibida: un pedido pendente non se pode usar." },
    tipo_invalido: { es: "Tipo de pieza no válido.", gl: "Tipo de peza non válido." },
    compatibilidad_desconocida: { es: "Se desconoce con qué imagen es compatible esta pieza.", gl: "Descóñecese con que imaxe é compatible esta peza." },
    no_compatible: { es: "La pieza no es compatible con esa imagen.", gl: "A peza non é compatible con esa imaxe." },
    imagen_invalida: { es: "No es una imagen del patrimonio.", gl: "Non é unha imaxe do patrimonio." },
    pieza_en_uso: { es: "La pieza ya está puesta en otra imagen.", gl: "A peza xa está posta noutra imaxe." },
    pieza_no_disponible: { es: "La pieza no está disponible (prestada, en restauración o ajena).", gl: "A peza non está dispoñible (prestada, en restauración ou allea)." },
    sin_cambio: { es: "No hay ningún cambio que aplicar.", gl: "Non hai ningún cambio que aplicar." },
    restauracion_incompleta: { es: "Falta presupuesto, plazo o profesional simulado para restaurar.", gl: "Falta orzamento, prazo ou profesional simulado para restaurar." },
    restauracion_en_curso: { es: "La restauración aún no ha terminado.", gl: "A restauración aínda non rematou." },
    sin_restauracion: { es: "La pieza no está en restauración.", gl: "A peza non está en restauración." },
    ya_expuesta: { es: "La pieza ya está expuesta.", gl: "A peza xa está exposta." },
    no_expuesta: { es: "La pieza no está expuesta.", gl: "A peza non está exposta." },
    ya_prestada: { es: "La pieza ya está en préstamo.", gl: "A peza xa está en préstamo." },
    sin_prestamo: { es: "La pieza no está en préstamo.", gl: "A peza non está en préstamo." },
    fecha_invalida: { es: "Fecha no válida.", gl: "Data non válida." },
    lote_invalido: { es: "El lote de revisión no es válido.", gl: "O lote de revisión non é válido." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const msg = (c, i) => (MENSAJES[c] || (E() && E().MENSAJES[c]) || MENSAJES.carga_invalida)[i === "gl" ? "gl" : "es"];
  const no = c => ({ codigo: c, mensaje: msg(c, "es") });
  const idOk = v => typeof v === "string" && RE_ID.test(v);
  const fechaOk = f => typeof f === "string" && RE_FECHA.test(f);
  const vacia = () => ({ v: 1, iniciado: false, fichas: {}, vestidor: {}, restauraciones: {}, exposiciones: {}, prestamos: {}, revisiones: { ultimaLote: null, porPieza: {} }, donaciones: {}, avisos: {}, tercerPaso: null });
  const pat = e => Object.assign(vacia(), e.patrimonio);
  const pieza = (e, id) => e.inventario.find(x => x.id === id) || null;
  const evento = (P, id, e, tipo, extra) => { (P.fichas[id] || (P.fichas[id] = { eventos: [] })).eventos.push(Object.assign({ fecha: e.calendario.gameDate, tipo }, extra || {})); };
  const bilingue = c => E().texto(c.conceptoEs, 80) && E().texto(c.conceptoGl, 80);
  const enUso = (P, id) => Object.entries(P.vestidor).some(([im, m]) => Object.values(m).includes(id));
  const sumarDias = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d) + n * 86400000).toISOString().slice(0, 10); };
  const fechaReal = f => fechaOk(f) && sumarDias(f, 0) === f;
  // La pieza está libre para vestirse/exponerse/prestarse/restaurarse
  const libre = (p, P) => !(p.prestado === true || p.comprometido === true || p.propiedad === "ajena" || (P.restauraciones[p.id] && P.restauraciones[p.id].estado === "en-curso"));
  const fondoOk = (e, c) => Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c));

  const COMANDOS = {
    // Carrera nueva: el patrimonio protegido pertenece al estado inicial (no a la tienda): sin compra, sin cargo y sin consumir capacidad
    "iniciar-patrimonio": { propietario: "patrimonio", escribe: ["patrimonio", "inventario"],
      validar: e => (pat(e).iniciado ? no("ya_iniciado") : null),
      calcular: b => { const P = pat(b), inv = b.inventario.slice();
        for (const p of PATRIMONIO_INICIAL) { if (inv.some(x => x.id === p.id)) continue;
          inv.push({ id: p.id, nombre: copia(p.nombre), tipo: p.tipo, origen: "inicial", protegido: true, costePagado: null, ubicacion: p.ubicacion, estado: null, material: null, dimensiones: null, valor: null, incluidoEnReservaInicial: true });
          evento(P, p.id, b, "alta", { origen: "inicial" }); evento(P, p.id, b, "procedencia", { fuente: p.fuente }); }
        P.iniciado = true; return { cambios: { patrimonio: P, inventario: inv }, resultado: { piezas: PATRIMONIO_INICIAL.length } }; } },
    // Metadatos de una pieza ya recibida (tipo y compatibilidad con las imágenes); el catálogo/ficha los aporta quien llama, nunca se deducen
    "catalogar-pieza": { propietario: "patrimonio", escribe: ["patrimonio", "inventario"],
      validar: e => null,
      calcular: () => ({}) },
    "vestir-imagen": { propietario: "patrimonio", escribe: ["patrimonio"],   // cambiar una pieza poseída: cero dinero y cero acciones
      validar: (e, c) => { const P = pat(e); if (!P.iniciado) return no("patrimonio_no_iniciado"); if (!esObj(c) || !idOk(c.imagen) || typeof c.pieza !== "string") return no("carga_invalida");
        const im = pieza(e, c.imagen); if (!im || im.tipo !== "imagen") return no("imagen_invalida"); const p = pieza(e, c.pieza); if (!p) return no("pieza_no_recibida");
        if (!Array.isArray(p.compatibleCon)) return no("compatibilidad_desconocida"); if (!SLOTS.includes(p.tipo)) return no("tipo_invalido"); if (!p.compatibleCon.includes(c.imagen)) return no("no_compatible");
        if (!libre(p, P) || p.expuesto === true) return no("pieza_no_disponible"); if (enUso(P, p.id) && P.vestidor[c.imagen] && P.vestidor[c.imagen][p.tipo] !== p.id) return no("pieza_en_uso");
        if (enUso(P, p.id) && !(P.vestidor[c.imagen] && P.vestidor[c.imagen][p.tipo] === p.id)) return no("pieza_en_uso");
        return P.vestidor[c.imagen] && P.vestidor[c.imagen][p.tipo] === p.id ? no("sin_cambio") : null; },
      calcular: (b, c) => { const P = pat(b), p = pieza(b, c.pieza); (P.vestidor[c.imagen] || (P.vestidor[c.imagen] = {}))[p.tipo] = p.id; evento(P, p.id, b, "uso", { imagen: c.imagen }); return { cambios: { patrimonio: P }, resultado: { imagen: c.imagen, slot: p.tipo } }; } },
    "desvestir-imagen": { propietario: "patrimonio", escribe: ["patrimonio"],
      validar: (e, c) => { const P = pat(e); if (!esObj(c) || !idOk(c.imagen) || !SLOTS.includes(c.slot)) return no("carga_invalida"); return P.vestidor[c.imagen] && P.vestidor[c.imagen][c.slot] ? null : no("sin_cambio"); },
      calcular: (b, c) => { const P = pat(b); delete P.vestidor[c.imagen][c.slot]; if (!Object.keys(P.vestidor[c.imagen]).length) delete P.vestidor[c.imagen]; return { cambios: { patrimonio: P }, resultado: {} }; } },
    // Restauración: presupuesto, plazo y profesional simulado conocidos; paga una vez y la pieza queda comprometida hasta terminar
    "solicitar-restauracion": { propietario: ["patrimonio", "economia"], escribe: ["patrimonio", "inventario"],
      validar: (e, c) => { const P = pat(e); if (!P.iniciado) return no("patrimonio_no_iniciado"); if (!esObj(c) || typeof c.pieza !== "string") return no("carga_invalida"); const p = pieza(e, c.pieza); if (!p) return no("pieza_no_recibida");
        if (!ENT(c.presupuesto) || c.presupuesto <= 0 || !ENT(c.plazoSemanas) || c.plazoSemanas < 1 || !idOk(c.profesionalId)) return no("restauracion_incompleta"); if (!bilingue(c)) return no("concepto_invalido");
        if (!libre(p, P) || p.expuesto === true || enUso(P, p.id)) return no("pieza_no_disponible"); if (!fondoOk(e, c)) return no("fondo_inexistente"); return E().resumen(e).libre < c.presupuesto ? no("caja_libre_insuficiente") : null; },
      calcular: (b, c) => { const P = pat(b), p = pieza(b, c.pieza), fin = sumarDias(b.calendario.gameDate, c.plazoSemanas * 7);
        P.restauraciones[p.id] = { estado: "en-curso", inicio: b.calendario.gameDate, fin, presupuesto: c.presupuesto, pagado: c.presupuesto, profesionalId: c.profesionalId }; evento(P, p.id, b, "restauracion", { fase: "inicio", fin });
        const inv = b.inventario.map(x => x.id === p.id ? Object.assign({}, x, { comprometido: true }) : x);
        return { cambios: { patrimonio: P, inventario: inv }, movimientos: [Object.assign({ fondo: E().fondoDe(c), importe: -c.presupuesto }, E().meta({ ambito: "ordinario", categoria: "patrimonio", proyecto: "restauracion:" + p.id, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))], resultado: { fin, pagado: c.presupuesto } }; } },
    "finalizar-restauracion": { propietario: "patrimonio", escribe: ["patrimonio", "inventario"],
      validar: (e, c) => { const P = pat(e); if (!esObj(c) || typeof c.pieza !== "string") return no("carga_invalida"); const r = P.restauraciones[c.pieza]; if (!r || r.estado !== "en-curso") return no("sin_restauracion"); return r.fin > e.calendario.gameDate ? no("restauracion_en_curso") : null; },
      calcular: (b, c) => { const P = pat(b); P.restauraciones[c.pieza].estado = "terminada"; evento(P, c.pieza, b, "restauracion", { fase: "fin" }); const inv = b.inventario.map(x => x.id === c.pieza ? Object.assign({}, x, { comprometido: false }) : x); return { cambios: { patrimonio: P, inventario: inv }, resultado: {} }; } },
    "exponer-pieza": { propietario: "patrimonio", escribe: ["patrimonio", "inventario"],   // la capacidad del museo es de otro kit: aquí solo se impide la doble exposición
      validar: (e, c) => { const P = pat(e); if (!P.iniciado) return no("patrimonio_no_iniciado"); if (!esObj(c) || typeof c.pieza !== "string") return no("carga_invalida"); const p = pieza(e, c.pieza); if (!p) return no("pieza_no_recibida");
        if (P.exposiciones[p.id]) return no("ya_expuesta"); return !libre(p, P) || enUso(P, p.id) ? no("pieza_no_disponible") : null; },
      calcular: (b, c) => { const P = pat(b); P.exposiciones[c.pieza] = { desde: b.calendario.gameDate }; evento(P, c.pieza, b, "exposicion", { fase: "inicio" }); return { cambios: { patrimonio: P, inventario: b.inventario.map(x => x.id === c.pieza ? Object.assign({}, x, { expuesto: true }) : x) }, resultado: {} }; } },
    "retirar-exposicion": { propietario: "patrimonio", escribe: ["patrimonio", "inventario"],
      validar: (e, c) => (esObj(c) && typeof c.pieza === "string" ? (pat(e).exposiciones[c.pieza] ? null : no("no_expuesta")) : no("carga_invalida")),
      calcular: (b, c) => { const P = pat(b); delete P.exposiciones[c.pieza]; evento(P, c.pieza, b, "exposicion", { fase: "fin" }); return { cambios: { patrimonio: P, inventario: b.inventario.map(x => x.id === c.pieza ? Object.assign({}, x, { expuesto: false }) : x) }, resultado: {} }; } },
    // Préstamo de salida: conserva la propiedad y la fecha de retorno, impide vender y exponer a la vez
    "prestar-pieza": { propietario: "patrimonio", escribe: ["patrimonio", "inventario"],
      validar: (e, c) => { const P = pat(e); if (!P.iniciado) return no("patrimonio_no_iniciado"); if (!esObj(c) || typeof c.pieza !== "string" || !idOk(c.entidad) || !fechaReal(c.retorno)) return no("carga_invalida"); if (c.retorno <= e.calendario.gameDate) return no("fecha_invalida");
        const p = pieza(e, c.pieza); if (!p) return no("pieza_no_recibida"); if (P.prestamos[p.id]) return no("ya_prestada"); return !libre(p, P) || p.expuesto === true || enUso(P, p.id) ? no("pieza_no_disponible") : null; },
      calcular: (b, c) => { const P = pat(b); P.prestamos[c.pieza] = { direccion: "salida", entidad: c.entidad, desde: b.calendario.gameDate, retorno: c.retorno }; evento(P, c.pieza, b, "prestamo", { fase: "salida", entidad: c.entidad, retorno: c.retorno }); return { cambios: { patrimonio: P, inventario: b.inventario.map(x => x.id === c.pieza ? Object.assign({}, x, { prestado: true }) : x) }, resultado: {} }; } },
    "devolver-prestamo": { propietario: "patrimonio", escribe: ["patrimonio", "inventario"],
      validar: (e, c) => (esObj(c) && typeof c.pieza === "string" ? (pat(e).prestamos[c.pieza] && pat(e).prestamos[c.pieza].direccion === "salida" ? null : no("sin_prestamo")) : no("carga_invalida")),
      calcular: (b, c) => { const P = pat(b); delete P.prestamos[c.pieza]; evento(P, c.pieza, b, "prestamo", { fase: "retorno" }); return { cambios: { patrimonio: P, inventario: b.inventario.map(x => x.id === c.pieza ? Object.assign({}, x, { prestado: false }) : x) }, resultado: {} }; } },
    // Revisión por lote: una sola operación para muchas piezas (sin micromanagement)
    "revisar-lote": { propietario: "patrimonio", escribe: ["patrimonio"],
      validar: (e, c) => { const P = pat(e); if (!P.iniciado) return no("patrimonio_no_iniciado"); if (!esObj(c) || !Array.isArray(c.piezas) || !c.piezas.length || c.piezas.length > 100 || new Set(c.piezas).size !== c.piezas.length) return no("lote_invalido");
        return c.piezas.every(id => typeof id === "string" && pieza(e, id)) ? null : no("lote_invalido"); },
      calcular: (b, c) => { const P = pat(b), hoy = b.calendario.gameDate; for (const id of c.piezas) { P.revisiones.porPieza[id] = hoy; evento(P, id, b, "revision", { lote: c.piezas.length }); } P.revisiones.ultimaLote = hoy; return { cambios: { patrimonio: P }, resultado: { revisadas: c.piezas.length } }; } }
  };
  // catalogar-pieza completo (se define aparte por legibilidad)
  COMANDOS["catalogar-pieza"] = { propietario: "patrimonio", escribe: ["patrimonio", "inventario"],
    validar: (e, c) => { const P = pat(e); if (!P.iniciado) return no("patrimonio_no_iniciado"); if (!esObj(c) || typeof c.id !== "string") return no("carga_invalida"); const p = pieza(e, c.id); if (!p) return no("pieza_no_recibida"); if (p.protegido === true) return no("pieza_no_disponible");
      if (!TIPOS.includes(c.tipo) || c.tipo === "imagen") return no("tipo_invalido"); if (!Array.isArray(c.compatibleCon) || !c.compatibleCon.every(i => IMAGENES.includes(i))) return no("compatibilidad_desconocida"); return null; },
    calcular: (b, c) => { const P = pat(b); evento(P, c.id, b, "alta", { clase: c.tipo, origen: pieza(b, c.id).origen || null }); if (c.procedencia !== undefined && typeof c.procedencia === "string") evento(P, c.id, b, "procedencia", { fuente: c.procedencia.slice(0, 120) });
      return { cambios: { patrimonio: P, inventario: b.inventario.map(x => x.id === c.id ? Object.assign({}, x, { tipo: c.tipo, compatibleCon: c.compatibleCon.slice() }) : x) }, resultado: {} }; } };

  // Vista de solo lectura: lo protegido y su estado; no genera cargos ni cambia nada
  function verPatrimonio(e) { const P = pat(e); return { iniciado: P.iniciado, protegido: e.inventario.filter(x => x.protegido === true).map(x => ({ id: x.id, nombre: x.nombre, tipo: x.tipo, ubicacion: x.ubicacion === undefined ? null : x.ubicacion, estado: x.estado === undefined ? null : x.estado, dimensiones: x.dimensiones === undefined ? null : x.dimensiones, valor: x.valor === undefined ? null : x.valor, vendible: false, comprable: false })), vestidor: copia(P.vestidor) }; }
  const fichaHistorica = (e, id) => (pat(e).fichas[id] ? copia(pat(e).fichas[id]) : null);
  // Piezas sin revisar desde hace `dias`; sin intervalo configurado no hay recordatorio (no se inventa)
  function revisionesPendientes(e, dias) { if (!ENT(dias) || dias < 1) return null; const P = pat(e), hoy = e.calendario.gameDate, lim = sumarDias(hoy, -dias); return e.inventario.filter(x => x.protegido === true || x.tipo).map(x => x.id).filter(id => !(P.revisiones.porPieza[id]) || P.revisiones.porPieza[id] <= lim); }

  function problemas(e) {
    const err = [], P = e.patrimonio; if (!esObj(P) || P.v !== 1) return ["versión"];
    for (const k of ["fichas", "vestidor", "restauraciones", "exposiciones", "prestamos", "revisiones", "donaciones", "avisos"]) if (!esObj(P[k])) err.push(k); if (err.length) return err;
    if (P.iniciado) for (const p of PATRIMONIO_INICIAL) { const x = pieza(e, p.id); if (!x || x.protegido !== true || x.origen !== "inicial" || x.costePagado !== null) err.push("falta o se alteró el patrimonio protegido " + p.id); }
    for (const [id, f] of Object.entries(P.fichas)) { if (!esObj(f) || !Array.isArray(f.eventos) || f.eventos.length > 1000 || f.eventos.some(v => !esObj(v) || !fechaOk(v.fecha) || !EVENTOS.includes(v.tipo) || v.fecha > e.calendario.gameDate)) err.push("ficha " + id); }
    const usadas = new Set();
    for (const [im, m] of Object.entries(P.vestidor)) { const imagen = pieza(e, im); if (!imagen || imagen.tipo !== "imagen") { err.push("vestidor de una imagen inexistente " + im); continue; }
      for (const [slot, id] of Object.entries(m)) { const p = pieza(e, id); if (!SLOTS.includes(slot) || !p || p.tipo !== slot || !Array.isArray(p.compatibleCon) || !p.compatibleCon.includes(im)) err.push("vestidor " + im + "/" + slot + " no válido"); else if (usadas.has(id)) err.push("la pieza " + id + " está en dos sitios"); usadas.add(id); } }
    for (const [id, r] of Object.entries(P.restauraciones)) { if (!pieza(e, id) || !["en-curso", "terminada"].includes(r.estado) || !ENT(r.presupuesto) || r.presupuesto <= 0 || r.pagado !== r.presupuesto || !fechaOk(r.fin)) err.push("restauración " + id); }
    for (const [id, r] of Object.entries(P.restauraciones)) { const pagos = e.libro.movimientos.filter(m => m.categoria === "patrimonio" && m.proyecto === "restauracion:" + id).reduce((s, m) => s - m.importe, 0); if (pagos !== r.pagado) err.push("lo pagado de la restauración " + id + " no coincide con el libro"); if ((r.estado === "en-curso") !== (pieza(e, id) && pieza(e, id).comprometido === true)) err.push("estado de la pieza en restauración " + id); }
    for (const id of Object.keys(P.exposiciones)) { const p = pieza(e, id); if (!p || p.expuesto !== true) err.push("exposición " + id); }
    for (const id of Object.keys(P.prestamos)) { const p = pieza(e, id), r = P.prestamos[id]; if (!p || p.prestado !== true || !fechaOk(r.retorno) || !["salida", "entrada"].includes(r.direccion)) err.push("préstamo " + id); }
    for (const p of e.inventario) { const en = [P.prestamos[p.id] ? 1 : 0, P.exposiciones[p.id] ? 1 : 0, P.restauraciones[p.id] && P.restauraciones[p.id].estado === "en-curso" ? 1 : 0, usadas.has(p.id) ? 1 : 0].reduce((s, v) => s + v, 0);
      if (en > 1) err.push("la pieza " + p.id + " está a la vez en varios usos (préstamo, exposición, restauración o vestidor)"); if (p.prestado === true && !P.prestamos[p.id]) err.push("pieza prestada sin préstamo " + p.id); if (p.expuesto === true && !P.exposiciones[p.id]) err.push("pieza expuesta sin exposición " + p.id); }
    if (!esObj(P.revisiones) || !esObj(P.revisiones.porPieza)) err.push("revisiones");
    return err;
  }
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerProgresion ? global.ManagerProgresion.REGISTRO : (global.ManagerTienda ? global.ManagerTienda.REGISTRO : {}), COMANDOS));
  global.ManagerPatrimonio = Object.freeze({ PATRIMONIO_INICIAL, IMAGENES, TIPOS, SLOTS, EVENTOS, MENSAJES, mensaje: msg, COMANDOS: Object.freeze(COMANDOS), REGISTRO, verPatrimonio, fichaHistorica, revisionesPendientes, sumarDias, problemas });
})(typeof window !== "undefined" ? window : globalThis);
