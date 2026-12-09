/* Cofradía Manager V3 · plano abstracto 2D de las instalaciones (CMV3-08-B). Sin DOM ni pantalla: modelo, reglas y persistencia; la interfaz (arrastre, teclado, táctil) usa estas mismas operaciones.
 * Plano MODULAR abstracto en celdas (unidad independiente del zoom y de metros reales); tamaños y huellas son configuración técnica, no medidas reales. Pendiente: planos reales, fotografías, medidas y autorización.
 * Habitaciones por polígonos (celdas cuyo centro cae dentro), puertas, zonas reservadas (no se coloca encima), mobiliario con huella rectangular, rotación 0/90/180/270 con esquina superior izquierda fija y color permitido.
 * Colocar/mover/rotar/retirar/acabados/vínculos operan SOLO sobre una copia de edición; rechaza fuera de límites o de habitación, solapes, zonas reservadas y bloqueo de accesos (rejilla navegable desde las puertas hasta todas las puertas y a las vitrinas).
 * Conectividad: todas las celdas libres forman una sola zona navegable que contiene todas las puertas (no se admiten bolsas aisladas) y cada vitrina toca una celda libre alcanzable. Guardar exige plano válido; cancelar restaura el anterior. Un acabado afecta a la habitación y NO compra nada. Una pieza solo va a una vitrina compatible (tipo conocido) y a una sola. Sin dinero ni acciones. */
(function (global) {
  "use strict";
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/, RE_COLOR = /^[a-z][a-z0-9-]{1,19}$/;
  const E = () => global.ManagerEconomia;
  const ROT = Object.freeze([0, 90, 180, 270]), MAX_LADO = 64, MAX_MUEBLES = 200, MAX_HAB = 30, MAX_VERT = 40;
  const MENSAJES = Object.freeze({
    plano_no_iniciado: { es: "El plano aún no está iniciado.", gl: "O plano aínda non está iniciado." },
    plano_iniciado: { es: "El plano ya está iniciado.", gl: "O plano xa está iniciado." },
    instalaciones_no_iniciadas: { es: "Las instalaciones aún no están iniciadas.", gl: "As instalacións aínda non están iniciadas." },
    plano_invalido: { es: "El plano no es válido.", gl: "O plano non é válido." },
    edicion_abierta: { es: "Ya hay una edición abierta.", gl: "Xa hai unha edición aberta." },
    edicion_cerrada: { es: "No hay una edición abierta.", gl: "Non hai unha edición aberta." },
    mueble_invalido: { es: "El mueble no es válido.", gl: "O moble non é válido." },
    mueble_existente: { es: "Ya existe un mueble con ese identificador.", gl: "Xa existe un moble con ese identificador." },
    mueble_inexistente: { es: "No existe ese mueble.", gl: "Non existe ese moble." },
    fuera_de_limites: { es: "No cabe: se sale del plano.", gl: "Non cabe: sae do plano." },
    fuera_de_habitacion: { es: "No cabe: parte de la huella queda fuera de una habitación.", gl: "Non cabe: parte da pegada queda fóra dunha habitación." },
    zona_reservada: { es: "No cabe: ocupa una zona reservada.", gl: "Non cabe: ocupa unha zona reservada." },
    solapa: { es: "No cabe: se solapa con otro mueble.", gl: "Non cabe: sobrepónse a outro moble." },
    puerta_bloqueada: { es: "No cabe: tapa una puerta.", gl: "Non cabe: tapa unha porta." },
    bloquea_acceso: { es: "No cabe: bloquearía el acceso a una puerta o vitrina.", gl: "Non cabe: bloquearía o acceso a unha porta ou vitrina." },
    color_no_permitido: { es: "Ese color no está permitido.", gl: "Esa cor non está permitida." },
    habitacion_inexistente: { es: "No existe esa habitación.", gl: "Non existe esa habitación." },
    pieza_no_recibida: { es: "La pieza no está recibida en el inventario.", gl: "A peza non está recibida no inventario." },
    pieza_no_disponible: { es: "La pieza no está disponible (prestada o en restauración).", gl: "A peza non está dispoñible (prestada ou en restauración)." },
    no_es_vitrina: { es: "Ese mueble no es una vitrina.", gl: "Ese moble non é unha vitrina." },
    compatibilidad_desconocida: { es: "Se desconoce el tipo de la pieza: no se vincula.", gl: "Descóñecese o tipo da peza: non se vincula." },
    no_compatible: { es: "La pieza no es compatible con esa vitrina.", gl: "A peza non é compatible con esa vitrina." },
    pieza_ya_vinculada: { es: "La pieza ya está vinculada a otra vitrina.", gl: "A peza xa está vinculada a outra vitrina." },
    vitrina_ocupada: { es: "La vitrina ya tiene una pieza.", gl: "A vitrina xa ten unha peza." },
    sin_vinculo: { es: "El mueble no tiene pieza vinculada.", gl: "O moble non ten peza vinculada." },
    sin_cambio: { es: "No hay ningún cambio que aplicar.", gl: "Non hai ningún cambio que aplicar." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const no = (c, extra) => ({ codigo: c, mensaje: (MENSAJES[c] || E().MENSAJES[c] || MENSAJES.carga_invalida).es + (extra ? " (" + extra + ")" : "") });
  const idOk = v => typeof v === "string" && RE_ID.test(v);

  // ---------- Geometría ----------
  const huella = m => { const giro = m.rot === 90 || m.rot === 270; return { x: m.x, y: m.y, w: giro ? m.h : m.w, h: giro ? m.w : m.h }; };
  const celdasDe = h => { const c = []; for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) c.push([h.x + i, h.y + j]); return c; };
  const k = (x, y) => x + "," + y;
  function dentro(px, py, poli) { let r = false; for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) { const [xi, yi] = poli[i], [xj, yj] = poli[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) r = !r; } return r; }
  const celdasHabitacion = (h, ancho, alto) => { const s = new Set(); for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) if (dentro(x + 0.5, y + 0.5, h.poligono)) s.add(k(x, y)); return s; };
  const ctxPlano = p => { const hab = {}, todas = new Set(); for (const h of p.vigente ? [] : []) void h; return hab; };
  // Mapas derivados de un plano de trabajo (vigente o edición)
  function mapas(p) { const cel = {}, todas = new Set(); for (const h of p.habitaciones) { cel[h.id] = celdasHabitacion(h, p.ancho, p.alto); for (const c of cel[h.id]) todas.add(c); }
    const zonas = new Set(); for (const z of p.zonas) for (const c of celdasDe(z)) zonas.add(k(c[0], c[1])); const puertas = p.puertas.map(d => k(d.x, d.y)); return { cel, todas, zonas, puertas }; }
  // Navegación: celdas de habitación sin mobiliario; todas las puertas conectadas entre sí y cada vitrina con una celda libre contigua alcanzable
  function conectividad(p, M) {
    const ocu = new Set(); for (const m of p.muebles) for (const c of celdasDe(huella(m))) ocu.add(k(c[0], c[1]));
    const libre = c => M.todas.has(c) && !ocu.has(c); const inicio = M.puertas.filter(libre); if (M.puertas.length === 0 || inicio.length !== M.puertas.length) return { ok: false, causa: "puerta_bloqueada" };
    const vis = new Set([inicio[0]]), cola = [inicio[0]];
    while (cola.length) { const [x, y] = cola.shift().split(",").map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = k(x + dx, y + dy); if (!vis.has(n) && libre(n)) { vis.add(n); cola.push(n); } } }
    if (!inicio.every(d => vis.has(d))) return { ok: false, causa: "bloquea_acceso" };
    let nlibres = 0; for (const c of M.todas) if (!ocu.has(c)) nlibres++; if (vis.size !== nlibres) return { ok: false, causa: "bloquea_acceso" };   // ninguna celda libre queda aislada de las puertas
    for (const m of p.muebles) if (m.tipo === "vitrina") { const h = huella(m); let acc = false; for (const c of celdasDe(h)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (vis.has(k(c[0] + dx, c[1] + dy))) acc = true; if (!acc) return { ok: false, causa: "bloquea_acceso", mueble: m.id }; }
    return { ok: true };
  }
  // Por qué no cabe un mueble (lista ordenada de causas); `sin` = id que se está moviendo (se ignora su posición anterior)
  function diagnosticar(p, m, sin) {
    const c = [], M = mapas(p), h = huella(m); if (h.x < 0 || h.y < 0 || h.x + h.w > p.ancho || h.y + h.h > p.alto) return [{ causa: "fuera_de_limites" }];
    const cs = celdasDe(h).map(a => k(a[0], a[1])); if (!cs.every(x => M.todas.has(x)) || !Object.values(M.cel).some(set => cs.every(x => set.has(x)))) c.push({ causa: "fuera_de_habitacion" });
    if (cs.some(x => M.zonas.has(x))) c.push({ causa: "zona_reservada" }); const otros = p.muebles.filter(x => x.id !== sin && x.id !== m.id), ocu = {}; for (const o of otros) for (const a of celdasDe(huella(o))) ocu[k(a[0], a[1])] = o.id;
    const solapa = [...new Set(cs.filter(x => ocu[x]).map(x => ocu[x]))].sort(); if (solapa.length) c.push({ causa: "solapa", con: solapa });
    if (cs.some(x => M.puertas.includes(x))) c.push({ causa: "puerta_bloqueada" }); if (c.length) return c;
    const t = { muebles: otros.concat([m]), habitaciones: p.habitaciones, puertas: p.puertas, zonas: p.zonas, ancho: p.ancho, alto: p.alto }; const q = conectividad(t, M); return q.ok ? [] : [{ causa: q.causa, mueble: q.mueble }];
  }
  const primera = d => no(d[0].causa, d[0].con ? "con " + d[0].con.join(", ") : d[0].mueble ? d[0].mueble : "");

  // ---------- Validación completa de un plano de trabajo ----------
  function validarPlano(p, colores) {
    const err = []; if (!esObj(p) || !ENT(p.ancho) || !ENT(p.alto) || p.ancho < 1 || p.alto < 1 || p.ancho > MAX_LADO || p.alto > MAX_LADO) return ["tamaño del plano"];
    if (!Array.isArray(p.habitaciones) || !p.habitaciones.length || p.habitaciones.length > MAX_HAB || !Array.isArray(p.puertas) || !p.puertas.length || !Array.isArray(p.zonas) || !Array.isArray(p.muebles) || p.muebles.length > MAX_MUEBLES) return ["estructura del plano"];
    const ids = new Set(); for (const h of p.habitaciones) { if (!esObj(h) || !idOk(h.id) || ids.has(h.id) || !Array.isArray(h.poligono) || h.poligono.length < 3 || h.poligono.length > MAX_VERT || !h.poligono.every(v => Array.isArray(v) && ENT(v[0]) && ENT(v[1]) && v[0] >= 0 && v[1] >= 0 && v[0] <= p.ancho && v[1] <= p.alto) || !esObj(h.acabado)) { err.push("habitación " + (h && h.id)); continue; } ids.add(h.id); for (const q of ["pared", "suelo"]) if (h.acabado[q] !== null && !(colores || []).includes(h.acabado[q])) err.push("color de " + h.id); }
    if (err.length) return err; const M = mapas(p), vistas = new Set(); for (const [id, s] of Object.entries(M.cel)) { if (!s.size) err.push("habitación vacía " + id); for (const c of s) { if (vistas.has(c)) err.push("habitaciones solapadas"); vistas.add(c); } }
    for (const d of p.puertas) if (!esObj(d) || !idOk(d.id) || !ENT(d.x) || !ENT(d.y) || !M.todas.has(k(d.x, d.y))) err.push("puerta " + (d && d.id)); for (const z of p.zonas) if (!esObj(z) || !idOk(z.id) || !ENT(z.x) || !ENT(z.y) || !ENT(z.w) || !ENT(z.h) || z.w < 1 || z.h < 1) err.push("zona " + (z && z.id)); if (err.length) return err;
    const mi = new Set(), piezas = new Set(); for (const m of p.muebles) { if (!esObj(m) || !idOk(m.id) || mi.has(m.id) || !idOk(m.tipo) || !ENT(m.w) || !ENT(m.h) || m.w < 1 || m.h < 1 || m.w > 16 || m.h > 16 || !ENT(m.x) || !ENT(m.y) || !ROT.includes(m.rot) || (m.color !== null && !(colores || []).includes(m.color))) { err.push("mueble " + (m && m.id)); continue; }
      mi.add(m.id); if (m.vinculo !== null) { if (typeof m.vinculo !== "string" || piezas.has(m.vinculo) || m.tipo !== "vitrina") err.push("vínculo de " + m.id); piezas.add(m.vinculo); } if (m.tipo === "vitrina" && !(Array.isArray(m.acepta) && m.acepta.length && m.acepta.every(idOk))) err.push("vitrina sin tipos aceptados " + m.id); }
    if (err.length) return err; for (const m of p.muebles) { const d = diagnosticar(Object.assign({}, p, { muebles: p.muebles.filter(x => x.id !== m.id) }), m); if (d.length) err.push("mueble " + m.id + " " + d[0].causa); } if (err.length) return err;
    const q = conectividad(p, M); return q.ok ? [] : ["conectividad: " + q.causa];
  }

  const pl = e => e.instalaciones.plano, hay = e => esObj(e.instalaciones) && e.instalaciones.v === 1 && esObj(pl(e));
  const editable = e => (hay(e) ? pl(e).edicion : null);
  const COLORES = p => p.colores;
  const mueblePorId = (p, id) => p.muebles.find(m => m.id === id) || null;
  const piezaDe = (e, id) => e.inventario.find(x => x.id === id) || null;
  const plan = ["iniciar-plano", "abrir-edicion", "colocar-mueble", "mover-mueble", "rotar-mueble", "retirar-mueble", "cambiar-acabado", "vincular-pieza", "desvincular-pieza", "guardar-plano", "cancelar-edicion", "importar-plano"];
  const reglaBase = e => (!esObj(e.instalaciones) || e.instalaciones.v !== 1 ? no("instalaciones_no_iniciadas") : !pl(e) ? no("plano_no_iniciado") : null);
  const reglaEdit = e => reglaBase(e) || (pl(e).edicion ? null : no("edicion_cerrada"));
  const mueble0 = c => ({ id: c.id, tipo: c.tipo, w: c.w, h: c.h, x: c.x, y: c.y, rot: c.rot === undefined ? 0 : c.rot, color: c.color === undefined ? null : c.color, vinculo: null });
  const COMANDOS = {
    "iniciar-plano": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c) => { if (!esObj(e.instalaciones) || e.instalaciones.v !== 1) return no("instalaciones_no_iniciadas"); if (pl(e)) return no("plano_iniciado"); if (!esObj(c) || !Array.isArray(c.colores) || !c.colores.length || !c.colores.every(x => RE_COLOR.test(x))) return no("carga_invalida");
        const p = { ancho: c.ancho, alto: c.alto, habitaciones: (c.habitaciones || []).map(h => ({ id: h.id, poligono: h.poligono, acabado: { pared: null, suelo: null } })), puertas: c.puertas, zonas: c.zonas || [], muebles: [] }; const v = validarPlano(p, c.colores); return v.length ? no("plano_invalido", v[0]) : null; },
      calcular: (b, c) => { const p = { ancho: c.ancho, alto: c.alto, habitaciones: c.habitaciones.map(h => ({ id: h.id, poligono: h.poligono, acabado: { pared: null, suelo: null } })), puertas: c.puertas, zonas: c.zonas || [], muebles: [] }; b.instalaciones.plano = { v: 1, version: 1, unidad: "celda", colores: c.colores.slice(), vigente: p, edicion: null }; return { cambios: { instalaciones: b.instalaciones }, resultado: { version: 1 } }; } },
    "abrir-edicion": { propietario: "instalaciones", escribe: ["instalaciones"], validar: e => reglaBase(e) || (pl(e).edicion ? no("edicion_abierta") : null), calcular: b => { pl(b).edicion = copia(pl(b).vigente); return { cambios: { instalaciones: b.instalaciones }, resultado: {} }; } },
    "colocar-mueble": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c) => { const r = reglaEdit(e); if (r) return r; if (!esObj(c) || !idOk(c.id) || !idOk(c.tipo) || ![c.w, c.h, c.x, c.y].every(ENT) || c.w < 1 || c.h < 1 || c.w > 16 || c.h > 16 || (c.rot !== undefined && !ROT.includes(c.rot))) return no("mueble_invalido"); const p = pl(e).edicion; if (mueblePorId(p, c.id)) return no("mueble_existente"); if (p.muebles.length >= MAX_MUEBLES) return no("mueble_invalido");
        if (c.color !== undefined && c.color !== null && !COLORES(pl(e)).includes(c.color)) return no("color_no_permitido"); if (c.tipo === "vitrina" && !(Array.isArray(c.acepta) && c.acepta.length && c.acepta.every(idOk))) return no("mueble_invalido"); const m = mueble0(c); if (c.tipo === "vitrina") m.acepta = c.acepta.slice(); const d = diagnosticar(p, m); return d.length ? primera(d) : null; },
      calcular: (b, c) => { const m = mueble0(c); if (c.tipo === "vitrina") m.acepta = c.acepta.slice(); pl(b).edicion.muebles.push(m); return { cambios: { instalaciones: b.instalaciones }, resultado: {} }; } },
    "mover-mueble": { propietario: "instalaciones", escribe: ["instalaciones"],   // por posición absoluta (ratón) o por pasos dx/dy (flechas del teclado y botones táctiles)
      validar: (e, c) => { const r = reglaEdit(e); if (r) return r; if (!esObj(c) || !idOk(c.id) || !((ENT(c.x) && ENT(c.y)) !== (ENT(c.dx) && ENT(c.dy)))) return no("carga_invalida"); const p = pl(e).edicion, m = mueblePorId(p, c.id); if (!m) return no("mueble_inexistente"); const n = Object.assign({}, m, ENT(c.x) ? { x: c.x, y: c.y } : { x: m.x + c.dx, y: m.y + c.dy }); if (n.x === m.x && n.y === m.y) return no("sin_cambio"); const d = diagnosticar(p, n, m.id); return d.length ? primera(d) : null; },
      calcular: (b, c) => { const m = mueblePorId(pl(b).edicion, c.id); if (ENT(c.x)) { m.x = c.x; m.y = c.y; } else { m.x += c.dx; m.y += c.dy; } return { cambios: { instalaciones: b.instalaciones }, resultado: { x: m.x, y: m.y } }; } },
    "rotar-mueble": { propietario: "instalaciones", escribe: ["instalaciones"],   // sin `rot`: gira 90° en sentido horario (botón)
      validar: (e, c) => { const r = reglaEdit(e); if (r) return r; if (!esObj(c) || !idOk(c.id) || (c.rot !== undefined && !ROT.includes(c.rot))) return no("carga_invalida"); const p = pl(e).edicion, m = mueblePorId(p, c.id); if (!m) return no("mueble_inexistente"); const rot = c.rot === undefined ? (m.rot + 90) % 360 : c.rot; if (rot === m.rot) return no("sin_cambio"); const d = diagnosticar(p, Object.assign({}, m, { rot }), m.id); return d.length ? primera(d) : null; },
      calcular: (b, c) => { const m = mueblePorId(pl(b).edicion, c.id); m.rot = c.rot === undefined ? (m.rot + 90) % 360 : c.rot; return { cambios: { instalaciones: b.instalaciones }, resultado: { rot: m.rot } }; } },
    "retirar-mueble": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c) => { const r = reglaEdit(e); if (r) return r; return esObj(c) && idOk(c.id) ? (mueblePorId(pl(e).edicion, c.id) ? null : no("mueble_inexistente")) : no("carga_invalida"); },
      calcular: (b, c) => { const p = pl(b).edicion; p.muebles = p.muebles.filter(m => m.id !== c.id); return { cambios: { instalaciones: b.instalaciones }, resultado: {} }; } },
    // Pared/suelo de la habitación: no compra nada (solo colores permitidos del plano)
    "cambiar-acabado": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c) => { const r = reglaEdit(e); if (r) return r; if (!esObj(c) || !idOk(c.habitacion) || (c.pared === undefined && c.suelo === undefined)) return no("carga_invalida"); const h = pl(e).edicion.habitaciones.find(x => x.id === c.habitacion); if (!h) return no("habitacion_inexistente");
        for (const q of ["pared", "suelo"]) if (c[q] !== undefined && c[q] !== null && !COLORES(pl(e)).includes(c[q])) return no("color_no_permitido"); return ["pared", "suelo"].every(q => c[q] === undefined || c[q] === h.acabado[q]) ? no("sin_cambio") : null; },
      calcular: (b, c) => { const h = pl(b).edicion.habitaciones.find(x => x.id === c.habitacion); for (const q of ["pared", "suelo"]) if (c[q] !== undefined) h.acabado[q] = c[q]; return { cambios: { instalaciones: b.instalaciones }, resultado: {} }; } },
    "vincular-pieza": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c) => { const r = reglaEdit(e); if (r) return r; if (!esObj(c) || !idOk(c.mueble) || typeof c.pieza !== "string") return no("carga_invalida"); const p = pl(e).edicion, m = mueblePorId(p, c.mueble); if (!m) return no("mueble_inexistente"); if (m.tipo !== "vitrina") return no("no_es_vitrina"); const x = piezaDe(e, c.pieza); if (!x) return no("pieza_no_recibida");
        if (x.prestado === true || x.comprometido === true || x.propiedad === "ajena") return no("pieza_no_disponible"); if (typeof x.tipo !== "string") return no("compatibilidad_desconocida"); if (!m.acepta.includes(x.tipo)) return no("no_compatible"); if (p.muebles.some(o => o.vinculo === c.pieza)) return no("pieza_ya_vinculada"); return m.vinculo !== null ? no("vitrina_ocupada") : null; },
      calcular: (b, c) => { mueblePorId(pl(b).edicion, c.mueble).vinculo = c.pieza; return { cambios: { instalaciones: b.instalaciones }, resultado: {} }; } },
    "desvincular-pieza": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c) => { const r = reglaEdit(e); if (r) return r; if (!esObj(c) || !idOk(c.mueble)) return no("carga_invalida"); const m = mueblePorId(pl(e).edicion, c.mueble); return !m ? no("mueble_inexistente") : m.vinculo === null ? no("sin_vinculo") : null; },
      calcular: (b, c) => { mueblePorId(pl(b).edicion, c.mueble).vinculo = null; return { cambios: { instalaciones: b.instalaciones }, resultado: {} }; } },
    // Guardar solo un plano válido: la edición pasa a vigente (nueva versión); cancelar descarta y deja el anterior intacto
    "guardar-plano": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: e => { const r = reglaEdit(e); if (r) return r; const v = validarPlano(pl(e).edicion, pl(e).colores); return v.length ? no("plano_invalido", v[0]) : vinculosOk(e, pl(e).edicion); },
      calcular: b => { const P = pl(b); P.vigente = P.edicion; P.edicion = null; P.version++; return { cambios: { instalaciones: b.instalaciones }, resultado: { version: P.version } }; } },
    "cancelar-edicion": { propietario: "instalaciones", escribe: ["instalaciones"], validar: reglaEdit, calcular: b => { pl(b).edicion = null; return { cambios: { instalaciones: b.instalaciones }, resultado: {} }; } },
    // Importación: valida referencias y reemplaza el plano vigente (versión +1); repetirla con el mismo operationId no la duplica
    "importar-plano": { propietario: "instalaciones", escribe: ["instalaciones"],
      validar: (e, c) => { const r = reglaBase(e); if (r) return r; if (pl(e).edicion) return no("edicion_abierta"); if (!esObj(c) || !esObj(c.plano) || c.unidad !== "celda") return no("carga_invalida"); const v = validarPlano(c.plano, pl(e).colores); if (v.length) return no("plano_invalido", v[0]); return vinculosOk(e, c.plano); },
      calcular: (b, c) => { const P = pl(b); P.vigente = copia(c.plano); P.version++; return { cambios: { instalaciones: b.instalaciones }, resultado: { version: P.version } }; } }
  };
  // Cada vínculo: pieza recibida, tipo conocido y aceptado por su vitrina
  function vinculosErr(e, p) { const err = []; for (const m of p.muebles) if (m.vinculo !== null) { const x = piezaDe(e, m.vinculo); if (!x) err.push("pieza no recibida " + m.vinculo); else if (typeof x.tipo !== "string" || !m.acepta.includes(x.tipo)) err.push("pieza incompatible " + m.vinculo); } return err; }
  function vinculosOk(e, p) { const v = vinculosErr(e, p); return v.length ? no(v[0].startsWith("pieza no recibida") ? "pieza_no_recibida" : "no_compatible", v[0]) : null; }
  // Lectura pura: lista ordenada para recorrer con teclado, selección siguiente y exportación
  const listaMuebles = p => p.muebles.slice().sort((a, b) => (a.id < b.id ? -1 : 1)).map(m => m.id);
  function siguienteSeleccion(p, actual, paso) { const l = listaMuebles(p); if (!l.length) return null; const i = l.indexOf(actual); return l[i === -1 ? 0 : (i + (paso < 0 ? -1 : 1) + l.length) % l.length]; }
  function exportarPlano(e) { return hay(e) ? { unidad: "celda", version: pl(e).version, colores: pl(e).colores.slice(), plano: copia(pl(e).vigente) } : null; }
  function problemas(e) {
    if (!hay(e)) return []; const P = pl(e), err = []; if (P.v !== 1 || !ENT(P.version) || P.version < 1 || P.unidad !== "celda" || !Array.isArray(P.colores)) return ["plano"];
    for (const [nombre, p] of [["vigente", P.vigente], ["edicion", P.edicion]]) { if (p === null && nombre === "edicion") continue; const v = validarPlano(p, P.colores); for (const x of v) err.push(nombre + ": " + x); if (!v.length) for (const x of vinculosErr(e, p)) err.push(nombre + ": " + x); }
    return err;
  }
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerInstalaciones ? global.ManagerInstalaciones.REGISTRO : {}, COMANDOS));
  global.ManagerPlano = Object.freeze({ ROT, MENSAJES, COMANDOS: Object.freeze(COMANDOS), REGISTRO, huella, celdasHabitacion, diagnosticar, validarPlano, conectividad, listaMuebles, siguienteSeleccion, exportarPlano, problemas });
})(typeof window !== "undefined" ? window : globalThis);
