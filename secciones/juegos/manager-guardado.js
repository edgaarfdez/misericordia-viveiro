/* Cofradía Manager V3 · guardado, recuperación, migración e importación (CMV3-02-02).
 * Sin DOM. Funciona sobre un «almacén» con getItem/setItem/removeItem (localStorage en el navegador; un doble en las pruebas).
 * No está cargado por ninguna página y NO toca las claves del motor 2.0 (misericordia-manager-v1/v2): solo las lee.
 *
 * Garantías:
 *  - Escritura en tres pasos con verificación por relectura: tmp → anterior → actual. Un fallo en cualquier punto deja el guardado válido anterior.
 *  - Un guardado dañado nunca se sobrescribe sin conservar antes su texto original (clave «danados»).
 *  - Control de revisión: una pestaña con un estado más antiguo no pisa a otra más nueva.
 *  - Migración de partidas del motor 2.0 (carrera v2, temporada v1) y del paquete EUR (cm-expansion-eur v2) solo con una política
 *    explícita unidades→céntimos; nunca se multiplica un estado que ya está en céntimos; la misma partida no se convierte dos veces.
 *  - Una migración incierta conserva el original (clave «pendientes») y bloquea solo esa importación.
 */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, K = () => global.ManagerCarrera;
  const BASE = "misericordia-manager-v3";
  const LEGADO = { v1: "misericordia-manager-v1", v2: "misericordia-manager-v2" };
  const LIM = 3000000, LIM_DANADOS = 8, LIM_PENDIENTES = 6;
  const RE_RANURA = /^[a-z0-9][a-z0-9-]{0,15}$/, RE_POLITICA_ID = /^[a-z0-9][a-z0-9-]{2,39}$/;
  const clave = (r, t) => `${BASE}:${r}:${t}`;
  const K_REG = BASE + ":registro", K_DAN = BASE + ":danados", K_PEND = BASE + ":pendientes";

  function huella(texto) {
    let h = 0x811c9dc5;
    for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return String(X().crc32(texto)).replace(/[^0-9a-f]/gi, "").slice(0, 8).padStart(8, "0") + "-" + texto.length.toString(36) + "-" + h.toString(16).padStart(8, "0");
  }
  const ranuraDe = h => "i" + h.replace(/[^0-9a-z]/g, "").slice(0, 14);
  function politicaValida(p) {
    return !!p && typeof p === "object" && !Array.isArray(p) && typeof p.id === "string" && RE_POLITICA_ID.test(p.id) &&
      Number.isSafeInteger(p.centimosPorUnidad) && p.centimosPorUnidad > 0 && p.centimosPorUnidad <= 1000000 &&
      Object.keys(p).every(k => k === "id" || k === "centimosPorUnidad");
  }
  function identificar(texto) {
    let x; try { x = JSON.parse(texto); } catch (e) { return { tipo: "no_json" }; }
    if (!x || typeof x !== "object" || Array.isArray(x)) return { tipo: "desconocido" };
    if (x.format === "cm-expansion-eur") return x.version === 2 && x.base && typeof x.base === "object" ? { tipo: "expansion-eur", version: 2, unidad: null, x } : { tipo: "desconocido", motivo: "versión de expansión no reconocida" };
    if (x.juego !== "cofradia-manager") return { tipo: "desconocido" };
    if (x.schemaVersion === 3) return { tipo: "v3", version: 3, unidad: x.unidad, x };
    if (x.version === 2 && x.carrera) return { tipo: "legado-carrera", version: 2, unidad: "unidades-ficticias", x };
    if (x.version == null && x.partida) return { tipo: "legado-temporada", version: 1, unidad: "unidades-ficticias", x };
    return { tipo: "desconocido", version: x.version == null ? null : x.version };
  }

  function crear(cfg) {
    cfg = cfg || {};
    const alm = cfg.almacen || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!alm) throw new Error("no hay almacén de guardado");
    const hoy = cfg.ahora || (() => new Date().toISOString().slice(0, 10));
    const leer = k => { try { const v = alm.getItem(k); return typeof v === "string" ? v : null; } catch (e) { return null; } };
    const quitar = k => { try { alm.removeItem(k); } catch (e) { /* nada */ } };
    const poner = (k, v) => { try { alm.setItem(k, v); return true; } catch (e) { return false; } };
    function escribir(k, texto) {
      try { alm.setItem(k, texto); } catch (e) { return { ok: false, codigo: /quota|cuota|full/i.test((e && (e.name || "")) + (e && (e.message || ""))) ? "cuota" : "escritura_fallida" }; }
      return leer(k) === texto ? { ok: true } : { ok: false, codigo: "lectura_distinta" };
    }
    function evaluar(raw) {
      if (raw == null) return { raw, estado: null, error: "vacío" };
      if (raw.length > LIM) return { raw, estado: null, error: "demasiado grande" };
      let e; try { e = JSON.parse(raw); } catch (err) { return { raw, estado: null, error: "no es JSON" }; }
      const p = X().validarEstado(e);
      return p.length ? { raw, estado: null, error: p[0] } : { raw, estado: e, error: null };
    }
    function lista(k) { const r = leer(k); if (r == null) return []; try { const x = JSON.parse(r); return Array.isArray(x) ? x : null; } catch (e) { return null; } }
    // Conserva el texto original antes de tocar nada; false si no se pudo (entonces el llamante NO sobrescribe).
    function conservar(k, tope, entrada) {
      let l = lista(k);
      if (l === null) { if (!poner(k + ":ilegible-" + Date.now(), leer(k) || "")) return false; l = []; }
      if (l.some(x => x.huella === entrada.huella && x.de === entrada.de)) return true;
      l.push(entrada); let descartados = 0;
      while (l.length > tope) { l.shift(); descartados++; }
      return escribir(k, JSON.stringify(l)).ok;
    }
    const conservarDanado = (ranura, raw, de) => conservar(K_DAN, LIM_DANADOS, { ranura, de, huella: huella(raw), fecha: hoy(), texto: raw });

    // ---------- Guardar ----------
    function guardar(estado, o) {
      o = o || {}; const r = o.ranura || "1";
      if (!RE_RANURA.test(r)) return { ok: false, codigo: "ranura_invalida" };
      const err = X().validarEstado(estado); if (err.length) return { ok: false, codigo: "estado_invalido", detalle: err.slice(0, 3) };
      const texto = JSON.stringify(estado); if (texto.length > LIM) return { ok: false, codigo: "demasiado_grande" };
      const ka = clave(r, "actual"), kp = clave(r, "anterior"), kt = clave(r, "tmp");
      const rawAct = leer(ka), act = rawAct == null ? null : evaluar(rawAct);
      if (act && act.estado) {
        const a = act.estado;
        if (a.careerId !== estado.careerId) { if (!o.reemplazar) return { ok: false, codigo: "ranura_ocupada" }; }
        else if (a.revision === estado.revision && a.checksum === estado.checksum) return { ok: true, sinCambios: true, revision: a.revision };
        else if (a.revision >= estado.revision) return { ok: false, codigo: "revision_obsoleta", revisionActual: a.revision };
      } else if (act && !conservarDanado(r, rawAct, "actual")) return { ok: false, codigo: "no_se_pudo_conservar_danado" };
      const w1 = escribir(kt, texto); if (!w1.ok) { quitar(kt); return { ok: false, codigo: w1.codigo, paso: "tmp" }; }
      if (act && act.estado) { const w2 = escribir(kp, rawAct); if (!w2.ok) { quitar(kt); return { ok: false, codigo: w2.codigo, paso: "anterior" }; } }
      const w3 = escribir(ka, texto);
      if (!w3.ok) { if (rawAct == null) quitar(ka); else poner(ka, rawAct); quitar(kt); return { ok: false, codigo: w3.codigo, paso: "actual" }; }
      quitar(kt); return { ok: true, revision: estado.revision };
    }

    // ---------- Cargar y recuperar ----------
    function cargar(o) {
      o = o || {}; const r = o.ranura || "1";
      if (!RE_RANURA.test(r)) return { ok: false, codigo: "ranura_invalida" };
      const raw = { actual: leer(clave(r, "actual")), tmp: leer(clave(r, "tmp")), anterior: leer(clave(r, "anterior")) };
      if (raw.actual == null && raw.tmp == null && raw.anterior == null) return { ok: true, vacio: true, estado: null };
      const ev = { actual: evaluar(raw.actual), tmp: evaluar(raw.tmp), anterior: evaluar(raw.anterior) };
      if (ev.actual.estado) return { ok: true, estado: ev.actual.estado, origen: "actual", recuperada: false, avisos: [] };
      const avisos = [];
      if (raw.actual != null) { avisos.push("actual_danado"); if (!conservarDanado(r, raw.actual, "actual")) avisos.push("danado_no_conservado"); }
      const cands = ["tmp", "anterior"].filter(n => ev[n].estado).sort((a, b) => ev[b].estado.revision - ev[a].estado.revision);
      if (!cands.length) return { ok: false, codigo: "sin_guardado_valido", avisos, danados: (lista(K_DAN) || []).filter(x => x.ranura === r).length };
      const n = cands[0], e = ev[n].estado; avisos.push("recuperada_de_" + n);
      if (o.reparar !== false && !avisos.includes("danado_no_conservado")) {
        const w = escribir(clave(r, "actual"), ev[n].raw);
        if (w.ok) { if (n === "tmp") quitar(clave(r, "tmp")); avisos.push("actual_reparado"); } else avisos.push("no_reparado");
      }
      return { ok: true, estado: e, origen: n, recuperada: true, avisos };
    }
    function borrar(o) { const r = (o && o.ranura) || "1"; if (!RE_RANURA.test(r)) return false; for (const t of ["actual", "anterior", "tmp"]) quitar(clave(r, t)); return true; }
    const danados = () => lista(K_DAN) || [];
    const pendientes = () => lista(K_PEND) || [];

    // ---------- Registro de importaciones (redundante: la fuente de verdad es la huella dentro del propio guardado) ----------
    function marcar(h, entrada) {
      let reg = null; const raw = leer(K_REG);
      if (raw != null) { try { reg = JSON.parse(raw); } catch (e) { reg = null; } if (!reg || typeof reg !== "object" || typeof reg.importaciones !== "object") { conservarDanado("registro", raw, "registro"); reg = null; } }
      reg = reg || { v: 1, importaciones: {} };
      reg.importaciones[h] = Object.assign({ fecha: hoy() }, entrada);
      return escribir(K_REG, JSON.stringify(reg)).ok;
    }
    const registro = () => { try { return JSON.parse(leer(K_REG) || "null"); } catch (e) { return null; } };
    function permitirReimportar(h) { const reg = registro(); if (!reg || !reg.importaciones[h]) return false; delete reg.importaciones[h]; return escribir(K_REG, JSON.stringify(reg)).ok; }

    // ---------- Importación y migración ----------
    function bloquear(h, texto, codigo, mensaje, tipo) {
      let preservado = false;
      if (typeof texto === "string" && texto.length && texto.length <= LIM) preservado = conservar(K_PEND, LIM_PENDIENTES, { huella: h, de: "importacion", tipo: tipo || null, fecha: hoy(), motivo: codigo, texto });
      marcar(h, { estado: "bloqueada", codigo, tipo: tipo || null });
      return { ok: false, bloqueada: true, codigo, mensaje, preservado, huella: h };
    }
    function convertir(id, texto, politica, h, D, C) {
      const base = id.tipo === "expansion-eur" ? JSON.stringify(id.x.base) : texto;
      const c = K().importar(D, C, base).carrera;
      const cpu = politica.centimosPorUnidad, dinero = X().dinero;
      const enTemporada = !!c.temporada && (c.etapa === "semanas" || c.etapa === "jueves");
      const origen = Object.assign({}, c.economia.fondos); if (enTemporada) origen.funcionamiento = c.temporada.recursos;
      const fondos = {}; for (const k of Object.keys(origen)) fondos[k] = dinero.deUnidades(origen[k], cpu, "fondo " + k);
      const gameDate = c.anio + "-01-01";
      const e = X().estadoNuevo({ careerId: "legado-" + h, gameDate, createdAt: gameDate, semilla: c.semilla, rng: { algoritmo: "mulberry32", version: 1, semilla: c.semilla, estado: c.rng },
        catalogoVersion: "motor-2.0", fondos, activo: c });
      e.migraciones = [{ id: "legado-a-v3", huellaOrigen: h, tipoOrigen: id.tipo, versionOrigen: id.version, unidadOrigen: "unidades-ficticias", politica: { id: politica.id, centimosPorUnidad: cpu },
        fondosOrigen: origen, fondosCentimos: Object.assign({}, fondos), funcionamientoDeTemporada: enTemporada, fondosAutoridad: "libro",
        extensionEur: id.tipo === "expansion-eur" && id.x.extension !== undefined ? { conservada: true, convertida: false, contenido: id.x.extension } : null,
        aviso: "los importes dentro de «activo» siguen en unidades del motor 2.0; la fuente de verdad del saldo es el libro" }];
      return X().sellar(e);
    }
    function importar(texto, o) {
      o = o || {}; const D = o.D || cfg.D, C = o.C || cfg.C;
      if (typeof texto !== "string" || !texto.length) return { ok: false, bloqueada: true, codigo: "archivo_vacio", mensaje: "no hay contenido que importar", preservado: false };
      const h = huella(texto);
      if (texto.length > LIM) return bloquear(h, null, "archivo_demasiado_grande", "el archivo supera el límite", null);
      const ranura = o.ranura || ranuraDe(h);
      if (!RE_RANURA.test(ranura)) return { ok: false, codigo: "ranura_invalida" };
      // Repetición: la huella ya está en el guardado de esa ranura (o el registro la da por importada)
      const previo = cargar({ ranura, reparar: false });
      const enGuardado = previo.ok && previo.estado && previo.estado.migraciones.some(m => m && m.huellaOrigen === h);
      const reg = registro(), enRegistro = reg && reg.importaciones[h] && reg.importaciones[h].estado === "importada";
      if (enGuardado) return { ok: true, repetida: true, careerId: previo.estado.careerId, ranura, huella: h };
      if (enRegistro && !(previo.ok && previo.vacio === false && !previo.estado)) return { ok: true, repetida: true, careerId: "legado-" + h, ranura, huella: h, aviso: "importada antes; el guardado ya no está en esta ranura" };
      const id = identificar(texto);
      if (id.tipo === "no_json") return bloquear(h, texto, "no_es_json", "el archivo no es JSON", id.tipo);
      if (id.tipo === "desconocido") return bloquear(h, texto, "formato_desconocido", id.motivo || "versión o formato de partida no reconocido", id.tipo);
      if (id.tipo === "v3") {
        if (id.unidad !== "centimos-eur") return bloquear(h, texto, "unidad_incierta", "el estado no declara céntimos de euro; no se convierte", id.tipo);
        if (o.politica) return bloquear(h, texto, "ya_en_centimos", "el estado ya está en céntimos: no se aplica conversión", id.tipo);
        const ev = evaluar(texto); if (!ev.estado) return bloquear(h, texto, "estado_invalido", ev.error, id.tipo);
        const g = guardar(ev.estado, { ranura, reemplazar: !!o.reemplazar });
        if (!g.ok) return Object.assign({ huella: h }, g);
        marcar(h, { estado: "importada", tipo: "v3", careerId: ev.estado.careerId });
        return { ok: true, convertida: false, careerId: ev.estado.careerId, ranura, huella: h, estado: ev.estado };
      }
      // Legado (motor 2.0 o expansión EUR): hace falta una política explícita
      if (!o.politica) return bloquear(h, texto, "politica_requerida", "falta la política explícita de conversión de unidades a céntimos", id.tipo);
      if (!politicaValida(o.politica)) return bloquear(h, texto, "politica_invalida", "política de conversión no válida", id.tipo);
      if (!D || !C) return bloquear(h, texto, "datos_ausentes", "faltan los catálogos del motor para validar la partida", id.tipo);
      let estado; try { estado = convertir(id, texto, o.politica, h, D, C); } catch (e) { return bloquear(h, texto, "conversion_incierta", String(e && e.message || e).slice(0, 200), id.tipo); }
      const copia = poner(BASE + ":copia:" + h, texto) && leer(BASE + ":copia:" + h) === texto;
      const g = guardar(estado, { ranura, reemplazar: !!o.reemplazar });
      if (!g.ok) return Object.assign({ huella: h, importada: false }, g);
      marcar(h, { estado: "importada", tipo: id.tipo, careerId: estado.careerId, politica: o.politica.id });
      return { ok: true, convertida: true, careerId: estado.careerId, ranura, huella: h, tipo: id.tipo, copiaLegado: copia, estado };
    }
    // Lee (sin modificarlas) las ranuras del motor 2.0 y las importa una a una; el fallo de una no afecta a las demás.
    function importarLegado(o) {
      o = o || {}; const res = [];
      const r2 = leer(LEGADO.v2); let x = null; try { x = r2 == null ? null : JSON.parse(r2); } catch (e) { res.push({ origen: "v2", ok: false, bloqueada: true, codigo: "almacen_ilegible", preservado: conservarDanado("legado-v2", r2, "legado") }); }
      if (x && Array.isArray(x.ranuras)) x.ranuras.forEach((s, i) => { if (s && typeof s.texto === "string") res.push(Object.assign({ origen: "v2:" + i }, importar(s.texto, o))); });
      const r1 = leer(LEGADO.v1); if (r1 != null && r1.length) res.push(Object.assign({ origen: "v1" }, importar(r1, o)));
      return res;
    }
    return Object.freeze({ guardar, cargar, borrar, importar, importarLegado, danados, pendientes, registro, permitirReimportar });
  }

  global.ManagerGuardado = Object.freeze({ BASE, LEGADO, crear, huella, identificar, politicaValida, ranuraDe });
})(typeof window !== "undefined" ? window : globalThis);
