/* Cofradía Manager V3 — contratos del estado (CMV3-02-01). Sin DOM, sin red, sin dependencias.
 *
 * Fija, antes de la persistencia: (1) el dinero como céntimos enteros, (2) el envoltorio del estado de la carrera,
 * (3) el RNG explícito y serializable, (4) los propietarios de cada dato y (5) la tubería de comandos:
 * validar → calcular → verificar invariantes → (el llamador) persistir → notificar.
 *
 * Esta pieza NO sustituye al motor existente (manager-motor.js / manager-carrera.js), que sigue funcionando con
 * unidades ficticias: el motor económico en céntimos es el bloque 03. Aquí solo se define el contrato y se prueba
 * (scripts/pruebas_arquitectura.mjs). No está cargada por ninguna página: no cambia la web ni la CSP.
 * Global: ManagerContratos.
 */
(function (global) {
  "use strict";
  const ESQUEMA = 3;
  const UNIDAD = "centimos-eur";
  const copia = x => JSON.parse(JSON.stringify(x));
  const esObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const PROHIBIDAS = ["__proto__", "constructor", "prototype"];

  // ---------- Dinero: céntimos enteros ----------
  // Redondeo único del proyecto: mitad hacia fuera del cero (0,5 céntimo → 1). Nunca se redondea con decimales de coma flotante.
  function exigir(v, donde) {
    if (!Number.isSafeInteger(v)) throw new Error("importe no válido (céntimos enteros): " + (donde || String(v)));
    return v;
  }
  function sumar(a, b) { return exigir(exigir(a) + exigir(b), "suma"); }
  function restar(a, b) { return exigir(exigir(a) - exigir(b), "resta"); }
  // valor × num / den con aritmética entera y redondeo hacia fuera del cero
  function proporcion(v, num, den) {
    exigir(v, "valor"); exigir(num, "numerador");
    if (!Number.isSafeInteger(den) || den <= 0) throw new Error("denominador no válido");
    const p = v * num;
    if (!Number.isSafeInteger(p)) throw new Error("desbordamiento al calcular el importe");
    const resto = p % den, q = (p - resto) / den;
    return 2 * Math.abs(resto) >= den ? q + (p < 0 ? -1 : 1) : q;
  }
  const porcentajeBps = (v, bps) => proporcion(v, bps, 10000);   // 10000 puntos básicos = 100 %
  // Euros (decimal, p. ej. de un archivo anterior en EUR) → céntimos. Rechaza lo que no es un importe exacto en céntimos.
  function deEuros(x, donde) {
    if (typeof x !== "number" || !isFinite(x)) throw new Error("importe en euros no válido: " + (donde || ""));
    const c = Math.round(x * 100);
    if (Math.abs(x * 100 - c) > 1e-6) throw new Error("importe con más de dos decimales: " + (donde || ""));
    return exigir(c, donde);
  }
  // Unidades ficticias del juego anterior → céntimos, SOLO con una política explícita (centimosPorUnidad entero)
  function deUnidades(u, centimosPorUnidad, donde) {
    if (typeof u !== "number" || !isFinite(u)) throw new Error("importe en unidades no válido: " + (donde || ""));
    if (!Number.isSafeInteger(centimosPorUnidad) || centimosPorUnidad <= 0) throw new Error("política de conversión no válida");
    const c = Math.round(u * centimosPorUnidad);
    if (Math.abs(u * centimosPorUnidad - c) > 1e-6) throw new Error("la conversión no es exacta: " + (donde || ""));
    return exigir(c, donde);
  }
  function formatear(c, idioma) {
    exigir(c, "formatear");
    return new Intl.NumberFormat(idioma === "gl" ? "gl-ES" : "es-ES", { style: "currency", currency: "EUR" }).format(c / 100);
  }

  // ---------- Serialización canónica e integridad (no criptográfica) ----------
  function canonico(x) {
    if (x === null || typeof x !== "object") return JSON.stringify(x);
    if (Array.isArray(x)) return "[" + x.map(canonico).join(",") + "]";
    return "{" + Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => JSON.stringify(k) + ":" + canonico(x[k])).join(",") + "}";
  }
  let TABLA = null;
  function crc32(texto) {   // sobre unidades de código UTF-16: independiente de TextEncoder
    if (!TABLA) { TABLA = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TABLA[n] = c >>> 0; } }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < texto.length; i++) { const u = texto.charCodeAt(i); c = TABLA[(c ^ (u & 255)) & 255] ^ (c >>> 8); c = TABLA[(c ^ (u >>> 8)) & 255] ^ (c >>> 8); }
    return ((c ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, "0");
  }
  const checksum = env => { const o = Object.assign({}, env); delete o.checksum; return crc32(canonico(o)); };
  const sellar = env => { const e = copia(env); e.checksum = checksum(e); return e; };

  // ---------- RNG explícito (mulberry32, el mismo algoritmo y avance que el motor actual) ----------
  const RNG_ALGORITMO = "mulberry32";
  function rngNuevo(semilla, estado) {
    if (!Number.isInteger(semilla) || semilla < 0 || semilla > 4294967295) throw new Error("semilla no válida");
    const est = estado == null ? (semilla ^ 0x9E3779B9) >>> 0 : estado;   // mismo estado inicial que nuevaCarrera()
    if (!Number.isInteger(est) || est < 0 || est > 4294967295) throw new Error("estado del RNG no válido");
    return { algoritmo: RNG_ALGORITMO, version: 1, semilla, estado: est };
  }
  function rngSiguiente(r) {
    if (!r || r.algoritmo !== RNG_ALGORITMO || r.version !== 1) throw new Error("RNG desconocido");
    const estado = (r.estado + 0x6D2B79F5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return { valor: ((t ^ (t >>> 14)) >>> 0) / 4294967296, rng: { algoritmo: r.algoritmo, version: r.version, semilla: r.semilla, estado } };
  }

  // ---------- Propietarios (único módulo que escribe cada dato) ----------
  // Fuente: 02_ARQUITECTURA_Y_GUARDADOS/CONTRATOS_ENTRE_MODULOS.md y §42. Cada «porción» del estado tiene un propietario.
  const PROPIETARIOS = Object.freeze({
    libro: { propietario: "economia", solicitan: ["tienda", "eventos", "prestamos", "proyectos"], emite: "movimiento idempotente" },
    calendario: { propietario: "calendario", solicitan: ["ui", "actividades"], emite: "vencimientos y periodo de acción" },
    acciones: { propietario: "planificador", solicitan: ["ui", "actividades"], emite: "acción consumida" },
    encargos: { propietario: "tienda", solicitan: ["ui", "proyectos"], emite: "compromiso y entrega" },
    inventario: { propietario: "patrimonio", solicitan: ["tienda", "ui"], emite: "bien recibido" },
    instalaciones: { propietario: "instalaciones", solicitan: ["tienda", "editor"], emite: "reserva/ocupación" },
    progresion: { propietario: "progresion", solicitan: ["motor"], emite: "reconocimiento único y solicitud de premio" },
    reputaciones: { propietario: "evaluacion", solicitan: ["cierre", "decisiones"], emite: "desglose 0–100" },
    eventos: { propietario: "despachador", solicitan: ["calendario", "hechos"], emite: "decisión y consecuencias persistidas" },
    procesion: { propietario: "procesional", solicitan: ["calendario", "ui"], emite: "subfase/posiciones/balance único" },
    economia: { propietario: "economia", solicitan: ["tienda", "eventos", "prestamos", "proyectos", "ui"], emite: "sobres, fondos finalistas, compromisos y préstamos; el saldo sigue siendo del libro" },
    patrimonio: { propietario: "patrimonio", solicitan: ["tienda", "ui", "calendario"], emite: "fichas históricas, vestidor, restauraciones, exposiciones, préstamos, donaciones y tercer paso" },
    tienda: { propietario: "tienda", solicitan: ["ui", "proyectos"], emite: "cotizaciones congeladas, ofertas con caducidad, pedidos y artículos adquiridos" },
    cofrades: { propietario: "cofrades", solicitan: ["calendario", "actividades", "ui"], emite: "población agregada, cuota vigente/próxima, contadores del ejercicio y crecimiento con residuo" },
    activo: { propietario: "motor-legado", solicitan: ["ui"], emite: "estado del motor 2.0 hasta que cada parte tenga dueño" },
    // Persistencia y notificación no son porciones del estado: la UI no escribe saldo, fecha ni XP en ningún caso.
    persistencia: { propietario: "guardado", solicitan: ["motor tras commit"], emite: "última revisión válida y copia" },
    notificacion: { propietario: "presentacion", solicitan: ["hechos firmados"], emite: "mensaje accesible sin mutar estado" }
  });
  const PORCIONES = ["calendario", "libro", "acciones", "encargos", "inventario", "instalaciones", "progresion", "reputaciones", "eventos", "procesion", "economia", "cofrades", "tienda", "patrimonio", "activo"];
  const propietarioDe = porcion => PROPIETARIOS[porcion] ? PROPIETARIOS[porcion].propietario : null;

  // ---------- Envoltorio del estado persistido ----------
  const RE_ID = /^[A-Za-z0-9][A-Za-z0-9:_.-]{5,79}$/;
  const RE_FONDO = /^[a-z][a-z0-9-]{1,39}$/;
  const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
  const CAMPOS = ["juego", "schemaVersion", "unidad", "catalogoVersion", "careerId", "revision", "createdAt", "calendario", "rng", "libro", "operaciones",
    "acciones", "encargos", "inventario", "instalaciones", "progresion", "reputaciones", "eventos", "procesion", "economia", "cofrades", "tienda", "patrimonio", "activo", "migraciones", "checksum"];
  const OPCIONALES = ["economia", "cofrades", "tienda", "patrimonio"];   // estados guardados antes de CMV3-03 no la tienen: se leen como «sin sobres, fondos ni compromisos»
  const LIM_MOVIMIENTOS = 200000, LIM_OPERACIONES = 200000;

  function estadoNuevo(op) {
    if (!op || !RE_ID.test(op.careerId || "")) throw new Error("careerId no válido");
    if (!RE_FECHA.test(op.gameDate || "")) throw new Error("fecha de juego no válida");
    const fondos = {};
    for (const [k, v] of Object.entries(op.fondos || {})) { if (!RE_FONDO.test(k)) throw new Error("fondo no válido"); fondos[k] = exigir(v, "fondo " + k); }
    return sellar({
      juego: "cofradia-manager", schemaVersion: ESQUEMA, unidad: UNIDAD, catalogoVersion: String(op.catalogoVersion || "sin-catalogo"), careerId: op.careerId,
      revision: 0, createdAt: op.createdAt || op.gameDate, calendario: { gameDate: op.gameDate }, rng: op.rng || rngNuevo(op.semilla == null ? 0 : op.semilla),
      libro: { apertura: copia(fondos), fondos, movimientos: [] }, operaciones: {},
      acciones: {}, encargos: [], inventario: [], instalaciones: {}, progresion: {}, reputaciones: {}, eventos: {}, procesion: {}, economia: {},
      activo: op.activo ? copia(op.activo) : {}, migraciones: []
    });
  }

  // Metadatos opcionales de un movimiento (los fija el libro, no el manejador): texto acotado y fecha de juego
  const META_TEXTO = { categoria: 40, ambito: 20, proyecto: 60, conceptoEs: 80, conceptoGl: 80 };
  function metaMovimientoValida(m) {
    for (const [k, n] of Object.entries(META_TEXTO)) if (m[k] !== undefined && (typeof m[k] !== "string" || m[k].length > n)) return false;
    return m.fecha === undefined || (typeof m.fecha === "string" && RE_FECHA.test(m.fecha));
  }
  // Validación estructural y de invariantes. Devuelve la lista de problemas (vacía = válido); no lanza.
  function validarEstado(e) {
    const err = [];
    const mal = m => { err.push(m); return false; };
    if (!esObj(e)) return ["no es un estado"];
    for (const k of Object.keys(e)) { if (!CAMPOS.includes(k)) mal("campo desconocido: " + k); if (PROHIBIDAS.includes(k)) mal("clave prohibida"); }
    for (const k of CAMPOS) if (!(k in e) && !OPCIONALES.includes(k)) mal("falta " + k);
    if (err.length) return err;
    if (e.juego !== "cofradia-manager") mal("juego");
    if (e.schemaVersion !== ESQUEMA) mal("schemaVersion");
    if (e.unidad !== UNIDAD) mal("unidad monetaria");
    if (typeof e.catalogoVersion !== "string" || e.catalogoVersion.length > 40) mal("catalogoVersion");
    if (!RE_ID.test(e.careerId)) mal("careerId");
    if (!Number.isSafeInteger(e.revision) || e.revision < 0) mal("revision");
    if (typeof e.createdAt !== "string" || !RE_FECHA.test(e.createdAt.slice(0, 10))) mal("createdAt");
    if (!esObj(e.calendario) || !RE_FECHA.test(e.calendario.gameDate || "")) mal("calendario.gameDate");
    const r = e.rng;
    if (!esObj(r) || r.algoritmo !== RNG_ALGORITMO || r.version !== 1 || !Number.isInteger(r.semilla) || !Number.isInteger(r.estado) || r.estado < 0 || r.estado > 4294967295 || r.semilla < 0 || r.semilla > 4294967295) mal("rng");
    const L = e.libro;
    if (!esObj(L) || !esObj(L.apertura) || !esObj(L.fondos) || !Array.isArray(L.movimientos)) mal("libro");
    else {
      if (L.movimientos.length > LIM_MOVIMIENTOS) mal("libro: demasiados movimientos");
      const ids = Object.keys(L.fondos);
      if (Object.keys(L.apertura).sort().join() !== ids.slice().sort().join()) mal("libro: fondos distintos de la apertura");
      const suma = {}; for (const k of ids) { if (!RE_FONDO.test(k)) mal("libro: fondo no válido"); suma[k] = Number.isSafeInteger(L.apertura[k]) ? L.apertura[k] : NaN; if (!Number.isSafeInteger(L.fondos[k]) || !Number.isSafeInteger(L.apertura[k])) mal("libro: importe no entero en " + k); }
      const vistos = new Set();
      for (const m of L.movimientos) {
        if (!esObj(m) || !Number.isSafeInteger(m.importe) || !Object.prototype.hasOwnProperty.call(suma, m.fondo) || typeof m.id !== "string" || vistos.has(m.id) || typeof m.operationId !== "string" || m.operationId.length > 80 || !metaMovimientoValida(m)) { mal("libro: movimiento no válido"); break; }
        vistos.add(m.id); suma[m.fondo] += m.importe;
      }
      for (const k of ids) if (suma[k] !== L.fondos[k]) mal("libro: el saldo de " + k + " no cuadra con sus movimientos");
    }
    if (!esObj(e.operaciones) || Object.keys(e.operaciones).length > LIM_OPERACIONES) mal("operaciones");
    else for (const [id, o] of Object.entries(e.operaciones)) if (!RE_ID.test(id) || !esObj(o) || typeof o.huella !== "string" || !Number.isSafeInteger(o.revision)) { mal("operaciones: marcador no válido"); break; }
    for (const k of ["encargos", "inventario", "migraciones"]) if (!Array.isArray(e[k])) mal(k);
    for (const k of ["acciones", "instalaciones", "progresion", "reputaciones", "eventos", "procesion", "activo"]) if (!esObj(e[k])) mal(k);
    if ("economia" in e && !esObj(e.economia)) mal("economia");
    // Invariantes económicos (clasificación del libro, conciliación, fondos y préstamos) si el módulo está cargado
    else if (esObj(e.economia) && global.ManagerEconomia && typeof global.ManagerEconomia.problemas === "function") for (const m of global.ManagerEconomia.problemas(e)) mal("economía: " + m);
    if ("cofrades" in e && !esObj(e.cofrades)) mal("cofrades");
    else if (esObj(e.cofrades) && global.ManagerCofrades && typeof global.ManagerCofrades.problemas === "function") for (const m of global.ManagerCofrades.problemas(e)) mal("cofrades: " + m);
    if (esObj(e.progresion) && "v" in e.progresion && global.ManagerProgresion && typeof global.ManagerProgresion.problemas === "function") for (const m of global.ManagerProgresion.problemas(e)) mal("progresión: " + m);
    if (esObj(e.instalaciones) && "v" in e.instalaciones) { if (global.ManagerInstalaciones && typeof global.ManagerInstalaciones.problemas === "function") for (const m of global.ManagerInstalaciones.problemas(e)) mal("instalaciones: " + m); if (global.ManagerPlano && typeof global.ManagerPlano.problemas === "function") for (const m of global.ManagerPlano.problemas(e)) mal("plano: " + m); }
    if (esObj(e.reputaciones) && "v" in e.reputaciones && global.ManagerReputacion && typeof global.ManagerReputacion.problemas === "function") for (const m of global.ManagerReputacion.problemas(e)) mal("reputación: " + m);
    if (esObj(e.procesion) && "v" in e.procesion && global.ManagerProcesion && typeof global.ManagerProcesion.problemas === "function") for (const m of global.ManagerProcesion.problemas(e)) mal("procesión: " + m);
    if (esObj(e.eventos) && "v" in e.eventos && global.ManagerEventos && typeof global.ManagerEventos.problemas === "function") for (const m of global.ManagerEventos.problemas(e)) mal("eventos: " + m);
    if (esObj(e.calendario) && "agenda" in e.calendario && global.ManagerAgenda && typeof global.ManagerAgenda.problemas === "function") for (const m of global.ManagerAgenda.problemas(e)) mal("agenda: " + m);
    if (esObj(e.calendario) && "reloj" in e.calendario && global.ManagerReloj && typeof global.ManagerReloj.problemas === "function") for (const m of global.ManagerReloj.problemas(e)) mal("reloj: " + m);
    if ("patrimonio" in e && !esObj(e.patrimonio)) mal("patrimonio");
    else if (esObj(e.patrimonio) && global.ManagerPatrimonio && typeof global.ManagerPatrimonio.problemas === "function") for (const m of global.ManagerPatrimonio.problemas(e)) mal("patrimonio: " + m);
    if ("tienda" in e && !esObj(e.tienda)) mal("tienda");
    else if (esObj(e.tienda) && global.ManagerTienda && typeof global.ManagerTienda.problemas === "function") for (const m of global.ManagerTienda.problemas(e)) mal("tienda: " + m);
    if (typeof e.checksum !== "string" || e.checksum !== checksum(e)) mal("checksum de integridad");
    return err;
  }

  // ---------- Comandos ----------
  const RE_TIPO = /^[a-z][a-z0-9-]{1,59}$/;
  function validarCarga(x, prof) {
    if (prof > 12) throw new Error("carga demasiado profunda");
    if (Array.isArray(x)) { if (x.length > 1000) throw new Error("lista demasiado larga"); x.forEach(v => validarCarga(v, prof + 1)); return; }
    if (esObj(x)) {
      const k = Object.keys(x); if (k.length > 200) throw new Error("objeto demasiado grande");
      for (const n of k) { if (PROHIBIDAS.includes(n)) throw new Error("clave prohibida"); validarCarga(x[n], prof + 1); }
      return;
    }
    if (typeof x === "number" && !Number.isFinite(x)) throw new Error("número no finito");
    if (typeof x === "function" || typeof x === "symbol" || typeof x === "bigint") throw new Error("tipo no permitido");
    if (typeof x === "string" && x.length > 2000) throw new Error("texto demasiado largo");
  }
  function validarComando(c) {
    if (!esObj(c)) return "comando no válido";
    for (const k of Object.keys(c)) if (!["operationId", "careerId", "revisionEsperada", "tipo", "carga"].includes(k)) return "campo inesperado: " + k;
    if (typeof c.operationId !== "string" || !RE_ID.test(c.operationId)) return "operationId no válido";
    if (typeof c.careerId !== "string" || !RE_ID.test(c.careerId)) return "careerId no válido";
    if (!Number.isSafeInteger(c.revisionEsperada) || c.revisionEsperada < 0) return "revisión esperada no válida";
    if (typeof c.tipo !== "string" || !RE_TIPO.test(c.tipo)) return "tipo de comando no válido";
    if (!esObj(c.carga)) return "carga no válida";
    try { validarCarga(c.carga, 0); } catch (e) { return e.message; }
    return null;
  }
  const huella = c => crc32(canonico({ tipo: c.tipo, carga: c.carga }));
  const rechazo = (estado, codigo, mensaje) => ({ ok: false, codigo, mensaje, estado });

  /* ejecutar(estado, comando, registro, ctx?)
   *   registro[tipo] = { propietario, escribe:[porciones], permiteNegativo?, validar(estado, carga, ctx) → null|{codigo,mensaje},
   *                      calcular(borrador, carga, api, ctx) → { cambios:{porción:valor}, movimientos:[{fondo,importe,concepto}], efectos:[], resultado } }
   * Un rechazo devuelve el MISMO objeto de estado, sin tocar dinero, acciones, RNG ni reservas.
   * El saldo solo cambia por «movimientos»: nunca por «cambios». La fecha solo la cambia el calendario. */
  function ejecutar(estado, comando, registro, ctx) {
    if (ctx && typeof ctx.espacioLibre === "function") ctx = Object.assign({}, ctx, { espacioLibre: ctx.espacioLibre(estado) });   // espacio libre calculado sobre el estado vigente (null = desconocido)
    const v = validarComando(comando);
    if (v) return rechazo(estado, "comando_invalido", v);
    if (comando.careerId !== estado.careerId) return rechazo(estado, "carrera_distinta", "el comando es de otra carrera");
    const h = huella(comando), previo = estado.operaciones[comando.operationId];
    if (previo) {   // idempotencia: la repetición devuelve el resultado previo y no vuelve a aplicar nada
      if (previo.huella !== h) return rechazo(estado, "operationId_reutilizado", "ese operationId ya se usó con otro comando");
      return { ok: true, repetida: true, estado, resultado: copia(previo.resultado), efectos: [] };
    }
    if (comando.revisionEsperada !== estado.revision) return rechazo(estado, "revision_obsoleta", "la partida ha cambiado: hay que refrescarla");
    const def = registro && Object.prototype.hasOwnProperty.call(registro, comando.tipo) ? registro[comando.tipo] : null;
    if (!def) return rechazo(estado, "comando_desconocido", "no hay manejador para " + comando.tipo);
    const q = def.validar(estado, comando.carga, ctx);
    if (q) return rechazo(estado, q.codigo || "rechazado", q.mensaje || "operación no permitida");

    const borrador = copia(estado);
    const api = { rng() { const s = rngSiguiente(borrador.rng); borrador.rng = s.rng; return s.valor; } };
    let sal;
    try { sal = def.calcular(borrador, copia(comando.carga), api, ctx); }
    catch (e) { return rechazo(estado, "rechazado", String(e && e.message || e)); }
    if (!esObj(sal)) return rechazo(estado, "manejador_invalido", "el manejador no devolvió un resultado");
    const cambios = sal.cambios || {}, movs = sal.movimientos || [], efectos = sal.efectos || [];
    for (const p of Object.keys(cambios)) {
      if (p === "libro") return rechazo(estado, "saldo_solo_por_movimientos", "el saldo solo cambia mediante movimientos");
      if (!PORCIONES.includes(p) || !(def.escribe || []).includes(p) || ![].concat(def.propietario).includes(propietarioDe(p)))
        return rechazo(estado, "propietario_incorrecto", "«" + [].concat(def.propietario).join("+") + "» no puede escribir «" + p + "»");
      borrador[p] = copia(cambios[p]);
    }
    if (!Array.isArray(movs) || !Array.isArray(efectos)) return rechazo(estado, "manejador_invalido", "movimientos o efectos no válidos");
    for (let i = 0; i < movs.length; i++) {
      const m = movs[i];
      if (!esObj(m) || !Number.isSafeInteger(m.importe) || typeof m.fondo !== "string" || !Object.prototype.hasOwnProperty.call(borrador.libro.fondos, m.fondo)) return rechazo(estado, "movimiento_invalido", "movimiento no válido (céntimos enteros y fondo existente)");
      try { borrador.libro.fondos[m.fondo] = sumar(borrador.libro.fondos[m.fondo], m.importe); } catch (e) { return rechazo(estado, "movimiento_invalido", e.message); }
      const fila = { id: comando.operationId + "#" + i, operationId: comando.operationId, fondo: m.fondo, importe: m.importe, concepto: String(m.concepto || m.conceptoEs || "").slice(0, 80), revision: estado.revision + 1 };
      if (m.ambito !== undefined || m.categoria !== undefined) {   // movimiento clasificado: fecha de juego y metadatos acotados
        for (const k of Object.keys(META_TEXTO)) if (m[k] !== undefined) fila[k] = m[k];
        fila.fecha = estado.calendario.gameDate;
        if (!metaMovimientoValida(fila)) return rechazo(estado, "movimiento_invalido", "metadatos del movimiento no válidos");
      }
      borrador.libro.movimientos.push(fila);
    }
    if (!def.permiteNegativo) for (const m of movs) if (m.importe < 0 && borrador.libro.fondos[m.fondo] < 0) return rechazo(estado, "fondos_insuficientes", "no hay saldo suficiente en " + m.fondo);
    if (borrador.calendario.gameDate !== estado.calendario.gameDate && ![].concat(def.propietario).includes("calendario")) return rechazo(estado, "propietario_incorrecto", "solo el calendario cambia la fecha");
    borrador.revision = estado.revision + 1;
    const resultado = sal.resultado === undefined ? null : sal.resultado;
    if (JSON.stringify(resultado).length > 2000) return rechazo(estado, "manejador_invalido", "resultado demasiado grande");
    borrador.operaciones[comando.operationId] = { huella: h, revision: borrador.revision, resultado };
    const nuevo = sellar(borrador), err = validarEstado(nuevo);
    if (err.length) return rechazo(estado, "invariante_roto", err[0]);
    return { ok: true, repetida: false, estado: nuevo, resultado: copia(resultado), efectos: copia(efectos) };
  }
  // Persistir ANTES de notificar. Si no se guarda, no se promueve el estado ni se notifica.
  function ejecutarYGuardar(estado, comando, registro, io, ctx) {
    let r;
    try { r = ejecutar(estado, comando, registro, ctx); } catch (e) { return rechazo(estado, e.codigo || "rechazado", String(e.message || e)); }
    if (!r.ok || r.repetida) return r;
    const g = io.guardar(r.estado);
    if (!g || g.ok !== true) return { ok: false, codigo: "no_guardado", mensaje: g && g.mensaje || "no se pudo guardar; se conserva el estado anterior", estado };
    if (io.notificar) io.notificar(r.efectos, r.resultado);
    return r;
  }

  global.ManagerContratos = Object.freeze({
    ESQUEMA, UNIDAD, RNG_ALGORITMO, PROPIETARIOS, PORCIONES,
    dinero: Object.freeze({ exigir, sumar, restar, proporcion, porcentajeBps, deEuros, deUnidades, formatear }),
    canonico, crc32, checksum, sellar, rngNuevo, rngSiguiente, propietarioDe, estadoNuevo, validarEstado, validarComando, validarCarga, ejecutar, ejecutarYGuardar
  });
})(typeof window !== "undefined" ? window : globalThis);
