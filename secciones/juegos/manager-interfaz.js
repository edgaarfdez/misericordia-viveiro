/* Cofradía Manager V3 · modelo de interfaz (CMV3-13). Sin DOM: lógica pura y comprobable de navegación, cabecera, diálogos con foco, accesibilidad e idiomas.
 * La capa visual (HTML/CSS/eventos) consumirá este modelo; AQUÍ NO HAY PANTALLA. Estado de interfaz (idioma, tema, texto, destino, diálogos, foco) es SEPARADO del estado de juego: cambiarlo nunca toca dinero, acciones, XP ni RNG.
 * Propuestas técnicas (no decisiones originales): punto de corte móvil 768 px, texto base 16 px, objetivo táctil 44 px, barra inferior Inicio/Agenda/Tienda/Trayectoria + Más. Traducciones GL: propuesta con revisión humana pendiente. */
(function (global) {
  "use strict";
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const IDIOMAS = Object.freeze(["es", "gl"]), TEMAS = Object.freeze(["claro", "oscuro"]);
  const BREAKPOINT_PX = 768, TEXTO_BASE_PX = 16, OBJETIVO_TACTIL_PX = 44, ALTO_VIEWPORT_MIN_PX = 568;
  const DESTINOS = Object.freeze([{ id: "inicio", es: "Inicio" }, { id: "cofradia", es: "Cofradía" }, { id: "economia", es: "Economía" }, { id: "patrimonio", es: "Patrimonio" }, { id: "instalaciones", es: "Instalaciones" }, { id: "tienda", es: "Tienda" }, { id: "agenda", es: "Agenda" }, { id: "trayectoria", es: "Trayectoria" }]);
  const BARRA_MOVIL = Object.freeze(["inicio", "agenda", "tienda", "trayectoria"]);
  const GRUPO_A_DESTINO = Object.freeze({ Inicio: "inicio", "Cofradía": "cofradia", "Economía": "economia", Patrimonio: "patrimonio", Instalaciones: "instalaciones", Tienda: "tienda", Agenda: "agenda", Trayectoria: "trayectoria" });
  const FUENTES_GRUPO = Object.freeze({ inicio: ["calendario", "acciones", "libro"], cofradia: ["cofrades", "reputaciones"], economia: ["economia", "libro"], patrimonio: ["patrimonio", "inventario"], instalaciones: ["instalaciones"], tienda: ["tienda", "encargos"], agenda: ["calendario", "eventos", "procesion"], trayectoria: ["progresion", "reputaciones"] });
  const SIN_MOTOR = Object.freeze(["Descubre Viveiro", "Cofradías", "Entorno", "Iglesias"]);   // contenido sin catálogo: se muestran como pendientes, no se inventan
  const CAMPOS_VISTA = Object.freeze(["purpose", "visible_data", "primary_action", "secondary_action", "empty", "blocked", "error", "mobile", "keyboard", "accessibility", "name_gl"]);
  const MESES = { es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], gl: ["xaneiro", "febreiro", "marzo", "abril", "maio", "xuño", "xullo", "agosto", "setembro", "outubro", "novembro", "decembro"] };
  const M = {
    sin_cambio: { es: "No hay ningún cambio que aplicar.", gl: "Non hai ningún cambio que aplicar." },
    dialogo_inexistente: { es: "No hay ningún diálogo abierto.", gl: "Non hai ningún diálogo aberto." },
    destino_invalido: { es: "Ese destino no existe.", gl: "Ese destino non existe." },
    vista_invalida: { es: "Esa vista no existe.", gl: "Esa vista non existe." },
    idioma_invalido: { es: "Idioma no válido.", gl: "Idioma non válido." },
    ajuste_invalido: { es: "Ajuste no válido.", gl: "Axuste non válido." },
    accion_en_curso: { es: "Hay una operación en curso: espera a que termine.", gl: "Hai unha operación en curso: agarda a que remate." }
  };
  const no = (c) => ({ ok: false, codigo: c, mensaje: M[c].es });

  // ---------- Inventario de pantallas (datos de 03_DATOS/pantallas.json) ----------
  function validarInventario(vs) {
    const p = [], ids = new Set(); if (!Array.isArray(vs) || !vs.length) return { ok: false, problemas: ["inventario vacío"], porDestino: {}, sinGl: [] };
    const porDestino = {}; for (const v of vs) { if (!esObj(v) || typeof v.id !== "string" || ids.has(v.id)) { p.push("id repetido o inválido " + (v && v.id)); continue; } ids.add(v.id);
      for (const c of CAMPOS_VISTA) if (typeof v[c] !== "string" || !v[c].trim()) p.push(v.id + " sin " + c); if (typeof v.name_es !== "string" || !v.name_es) p.push(v.id + " sin nombre");
      const d = GRUPO_A_DESTINO[v.group] || (v.group === "Global" ? "global" : null); if (!d) p.push(v.id + " grupo desconocido"); else (porDestino[d] = porDestino[d] || []).push(v.id); }
    return { ok: p.length === 0, problemas: p, porDestino, sinGl: vs.filter(v => v.translation_status && /pendiente/.test(v.translation_status)).map(v => v.id) };
  }
  // Nombre de destino por idioma: del inventario si existe una vista homónima, del glosario si es término, si no, ES marcado como pendiente (sin mezcla silenciosa)
  function etiquetaDestino(id, idioma, inventario, glosario) {
    const d = DESTINOS.find(x => x.id === id); if (!d) return null; if (idioma !== "gl") return { texto: d.es, pendiente: false };
    const v = (inventario || []).find(x => x.name_es === d.es && GRUPO_A_DESTINO[x.group] === id); if (v && v.name_gl) return { texto: v.name_gl, pendiente: false };
    const t = glosario && glosario.terms && glosario.terms[d.es]; return t ? { texto: t, pendiente: false } : { texto: d.es, pendiente: true };
  }
  function fuentesDe(vista) { const d = GRUPO_A_DESTINO[vista.group] || null; if (!d || SIN_MOTOR.includes(vista.name_es)) return { porciones: [], sinMotor: SIN_MOTOR.includes(vista.name_es) }; return { porciones: FUENTES_GRUPO[d].slice(), sinMotor: false }; }
  // Estado de un panel según el estado real: vacío (porción sin iniciar) | datos | sin_motor
  function panelEstado(estado, vista) { const f = fuentesDe(vista); if (f.sinMotor) return { estado: "sin_motor", causa: "contenido_pendiente" }; if (!f.porciones.length) return { estado: "datos", causa: null };
    const lista = global.ManagerContratos ? global.ManagerContratos.PORCIONES : []; if (!f.porciones.every(x => lista.includes(x))) return { estado: "bloqueado", causa: "porcion_desconocida" };
    const vacia = f.porciones.every(x => { const v = estado[x]; return v === undefined || v === null || (esObj(v) && !Object.keys(v).length) || (Array.isArray(v) && !v.length); }); return { estado: vacia ? "vacio" : "datos", causa: null }; }

  // ---------- A · Navegación ----------
  function navegacion(ancho) {
    if (!ENT(ancho) || ancho < 1) return null; const todos = DESTINOS.map(d => d.id);
    if (ancho >= BREAKPOINT_PX) return { modo: "escritorio", lateral: todos.slice(), inferior: [], mas: [] };
    const mas = todos.filter(i => !BARRA_MOVIL.includes(i)); return { modo: "movil", lateral: [], inferior: BARRA_MOVIL.concat(["mas"]), mas, anchoBotonPx: Math.floor(ancho / (BARRA_MOVIL.length + 1)) };
  }
  const uiNueva = (o) => Object.assign({ v: 1, destino: "inicio", vista: null, idioma: "es", tema: "claro", textoPct: 100, movimientoReducido: false, atajos: true, dialogos: [], foco: "cuerpo", tutorial: { abierto: false } }, o || {});
  function navegar(ui, destino, vista, inventario) {
    if (!DESTINOS.some(d => d.id === destino)) return no("destino_invalido"); if (vista !== undefined && vista !== null) { const v = (inventario || []).find(x => x.id === vista); if (!v || (GRUPO_A_DESTINO[v.group] !== destino && v.group !== "Global")) return no("vista_invalida"); }
    if (ui.dialogos.length) return no("accion_en_curso"); return { ok: true, ui: Object.assign({}, ui, { destino, vista: vista === undefined ? null : vista, foco: "cuerpo" }) };
  }
  // Cambiar idioma / ajustes: solo interfaz; conserva destino, vista, diálogos y foco
  function cambiarIdioma(ui, idioma) { if (!IDIOMAS.includes(idioma)) return no("idioma_invalido"); if (ui.idioma === idioma) return no("sin_cambio"); return { ok: true, ui: Object.assign({}, ui, { idioma }) }; }
  function ajustar(ui, a) { if (!esObj(a) || !Object.keys(a).length) return no("ajuste_invalido"); const n = Object.assign({}, ui);
    for (const [k, v] of Object.entries(a)) { if (k === "tema" && TEMAS.includes(v)) n.tema = v; else if (k === "textoPct" && ENT(v) && v >= 100 && v <= 200) n.textoPct = v; else if ((k === "movimientoReducido" || k === "atajos") && typeof v === "boolean") n[k] = v; else return no("ajuste_invalido"); }
    return JSON.stringify(n) === JSON.stringify(ui) ? no("sin_cambio") : { ok: true, ui: n }; }
  // ---------- Diálogos y foco ----------
  function abrirDialogo(ui, d) { if (!esObj(d) || typeof d.id !== "string" || typeof d.origen !== "string" || !d.id || !d.origen) return no("ajuste_invalido"); if (ui.dialogos.some(x => x.id === d.id)) return no("sin_cambio");
    return { ok: true, ui: Object.assign({}, ui, { dialogos: ui.dialogos.concat([{ id: d.id, origen: d.origen, procesando: false }]), foco: "dialogo:" + d.id }) }; }
  function marcarProcesando(ui, valor) { if (!ui.dialogos.length) return no("dialogo_inexistente"); const ds = ui.dialogos.slice(), u = ds.length - 1; ds[u] = Object.assign({}, ds[u], { procesando: !!valor }); return { ok: true, ui: Object.assign({}, ui, { dialogos: ds }) }; }
  // Escape/cancelar: cierra el diálogo superior si es seguro y devuelve el foco al elemento de origen
  function cerrarDialogo(ui, motivo) { if (!ui.dialogos.length) return no("dialogo_inexistente"); const top = ui.dialogos[ui.dialogos.length - 1]; if (top.procesando && motivo === "escape") return no("accion_en_curso");
    const rest = ui.dialogos.slice(0, -1); return { ok: true, ui: Object.assign({}, ui, { dialogos: rest, foco: top.origen }), foco: top.origen }; }
  // Atajos: nunca mientras se escribe o si están desactivados; Escape solo cierra diálogos
  function atajo(ui, tecla, enEntrada) { if (enEntrada === true || ui.atajos === false) return null; if (tecla === "Escape") return ui.dialogos.length ? { accion: "cerrar-dialogo" } : null; const mapa = { g: "ir-inicio", a: "ir-agenda", t: "ir-tienda", s: "avanzar-semana" }; return mapa[tecla] && !ui.dialogos.length ? { accion: mapa[tecla] } : null; }
  // Confirmar: ejecuta el comando del motor UNA vez y devuelve anuncio aria-live conciso; cancelar no llama al motor
  function mensajeDe(codigo, idioma) { const l = idioma === "gl" ? "gl" : "es"; for (const k of ["ManagerEconomia", "ManagerCofrades", "ManagerTienda", "ManagerProgresion", "ManagerPatrimonio", "ManagerReloj", "ManagerAgenda", "ManagerEventos", "ManagerInstalaciones", "ManagerPlano", "ManagerReputacion", "ManagerProcesion"]) { const m = global[k] && global[k].MENSAJES && global[k].MENSAJES[codigo]; if (m && m[l]) return m[l]; } return (M[codigo] && M[codigo][l]) || null; }
  function ejecutarConfirmado(estado, comando, registro, ctx, idioma) { const r = global.ManagerContratos.ejecutar(estado, comando, registro, ctx); if (r.ok) return { ok: true, estado: r.estado, repetida: !!r.repetida, anuncio: { nivel: "exito", texto: idioma === "gl" ? "Hecho." : "Hecho." } };
    return { ok: false, estado: r.estado, codigo: r.codigo, anuncio: { nivel: "error", texto: mensajeDe(r.codigo, idioma) || r.mensaje } }; }
  // ---------- Cabecera persistente ----------
  const CONTROLES_CABECERA = Object.freeze(["dinero", "cofrades", "fecha", "acciones", "avanzar-semana"]);
  function formatoDinero(cents, idioma) { if (!ENT(cents)) return null; const neg = cents < 0, a = Math.abs(cents), e = Math.floor(a / 100), c = String(a % 100).padStart(2, "0"); return (neg ? "−" : "") + String(e).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + c + " €"; }
  function formatoFecha(iso, idioma) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return null; const l = idioma === "gl" ? "gl" : "es"; return Number(m[3]) + " de " + MESES[l][Number(m[2]) - 1] + " de " + m[1]; }
  function cabecera(estado, idioma) {
    const E = global.ManagerContratos, l = idioma === "gl" ? "gl" : "es", libre = global.ManagerEconomia && estado.libro ? global.ManagerEconomia.resumen(estado).libre : null, c = estado.cofrades && ENT(estado.cofrades.total) ? estado.cofrades.total : null, acc = estado.acciones && ENT(estado.acciones.disponibles) ? estado.acciones.disponibles : null;
    const rot = estado.calendario && estado.calendario.reloj; void E;
    return { dinero: { cents: libre, texto: libre === null ? null : formatoDinero(libre, l) }, cofrades: { valor: c, texto: c === null ? (l === "gl" ? "descoñecido" : "desconocido") : String(c) }, fecha: { iso: estado.calendario.gameDate, texto: formatoFecha(estado.calendario.gameDate, l) }, acciones: { valor: acc, texto: acc === null ? (l === "gl" ? "descoñecidas" : "desconocidas") : String(acc) },
      avanzarSemana: { disponible: !!rot && !!global.ManagerReloj, motivoBloqueo: rot ? null : "reloj_no_iniciado" } };
  }
  // Maquetación de la cabecera: nunca oculta controles; si ocupa demasiado pasa a no fija (sigue accesible arriba) para no tapar foco ni contenido
  function cabeceraLayout(ancho, textoPct, alto) {
    if (!ENT(ancho) || ancho < 1 || !ENT(textoPct) || textoPct < 100 || textoPct > 200) return null; const viewportAlto = ENT(alto) ? alto : ALTO_VIEWPORT_MIN_PX, cols = ancho <= 360 || textoPct >= 150 ? 2 : ancho < BREAKPOINT_PX ? 3 : 5, filas = Math.ceil(CONTROLES_CABECERA.length / cols);
    const filaPx = Math.max(OBJETIVO_TACTIL_PX, Math.round(TEXTO_BASE_PX * textoPct / 100 * 1.75)), altura = filas * filaPx, fija = altura <= 0.35 * viewportAlto;
    return { controles: CONTROLES_CABECERA.map(id => ({ id, visible: true, minPx: OBJETIVO_TACTIL_PX })), columnas: cols, filas, alturaPx: altura, fija, scrollPaddingTop: fija ? altura : 0, reflow: ancho >= 320 };
  }
  // ---------- C · Contraste, idiomas y mensajes ----------
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const lum = h => { const [r, g, b] = hex(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contraste = (a, b) => { const x = lum(a), y = lum(b), hi = Math.max(x, y), lo = Math.min(x, y); return Math.round((hi + 0.05) / (lo + 0.05) * 100) / 100; };
  // Pares fondo/texto: tipo "texto" exige 4,5; "acento" (no texto) exige 3
  function paresAccesibles(colores) { const out = []; for (const [fn, f] of Object.entries(colores)) for (const [bn, b] of Object.entries(colores)) if (fn !== bn) { const c = contraste(f, b); out.push({ texto: fn, fondo: bn, ratio: c, texto45: c >= 4.5, acento3: c >= 3 }); } return out; }
  function comprobarClaves(es, gl) { const a = Object.keys(es || {}).sort(), b = Object.keys(gl || {}).sort(); return { faltanEnGl: a.filter(k => !b.includes(k)), faltanEnEs: b.filter(k => !a.includes(k)), vaciasGl: b.filter(k => !String((gl || {})[k] || "").trim()), html: [...new Set(a.concat(b))].filter(k => /<[a-z!/]/i.test(String((es || {})[k] || "") + String((gl || {})[k] || ""))) }; }
  function inventarioMensajes() { const out = {}; for (const k of ["ManagerEconomia", "ManagerCofrades", "ManagerTienda", "ManagerProgresion", "ManagerPatrimonio", "ManagerReloj", "ManagerAgenda", "ManagerEventos", "ManagerInstalaciones", "ManagerPlano", "ManagerReputacion", "ManagerProcesion"]) if (global[k] && global[k].MENSAJES) for (const [c, m] of Object.entries(global[k].MENSAJES)) out[k + "." + c] = m; return out; }
  global.ManagerInterfaz = Object.freeze({ IDIOMAS, TEMAS, BREAKPOINT_PX, TEXTO_BASE_PX, OBJETIVO_TACTIL_PX, DESTINOS, BARRA_MOVIL, CONTROLES_CABECERA, SIN_MOTOR, MENSAJES: Object.freeze(M), validarInventario, etiquetaDestino, fuentesDe, panelEstado, navegacion, uiNueva, navegar, cambiarIdioma, ajustar,
    abrirDialogo, marcarProcesando, cerrarDialogo, atajo, mensajeDe, ejecutarConfirmado, formatoDinero, formatoFecha, cabecera, cabeceraLayout, contraste, paresAccesibles, comprobarClaves, inventarioMensajes });
})(typeof window !== "undefined" ? window : globalThis);
