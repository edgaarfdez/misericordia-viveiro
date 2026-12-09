/* Cofradía Manager V3 · BANCO DE PRUEBAS visual (CMV3-13). Página de desarrollo AISLADA: no forma parte del sitio, no la carga ninguna página ni el motor 2.0.
 * Conecta ManagerInterfaz (modelo), ManagerContratos/REGISTRO (comandos), ManagerGuardado (localStorage) y las vistas de agenda/identidad.
 * El catálogo de la tienda es UN FIXTURE de prueba, no el catálogo real (100 adquisiciones pendientes). Textos GL = propuesta pendiente de revisión humana. */
(function () {
  "use strict";
  const X = ManagerContratos, I = ManagerInterfaz, REG = ManagerProcesion.REGISTRO, E = ManagerEconomia;
  const CLAVE = "cmv3-banco-";
  const T = {
    es: { aviso: "Banco de pruebas V3: fixtures, no es el catálogo real ni el juego publicado.", saltar: "Saltar al contenido", nueva: "Nueva carrera de prueba", seguir: "Cargar carrera guardada", sinGuardado: "No hay carrera guardada.", reloj: "Iniciar reloj", relojOk: "Reloj iniciado.", guardado: "Guardado.", ajustes: "Ajustes", texto: "Texto", idioma: "Idioma", comprar: "Comprar manto de prueba (fixture)", confirmar: "Confirmar compra", cancelar: "Cancelar", confirmarT: "¿Confirmar la compra del manto de prueba?", precio: "Precio", anticipo: "Anticipo ahora", sinCarrera: "Primero crea o carga una carrera.", movimientos: "Movimientos", libre: "Caja libre", sinMov: "Sin movimientos.", agendaT: "Programa del año (simulado, no oficial)", mas: "Más", semana: "Avanzar semana", avanzada: "Semana avanzada.", sinMotor: "Sin motor ni catálogo todavía.", sinDatos: "Aún sin datos.", datos: "Con datos.", bloqueo: "No disponible: reloj no iniciado" },
    gl: { aviso: "Banco de probas V3: fixtures, non é o catálogo real nin o xogo publicado.", saltar: "Saltar ao contido", nueva: "Nova carreira de proba", seguir: "Cargar carreira gardada", sinGuardado: "Non hai carreira gardada.", reloj: "Iniciar reloxo", relojOk: "Reloxo iniciado.", guardado: "Gardado.", ajustes: "Axustes", texto: "Texto", idioma: "Idioma", comprar: "Comprar manto de proba (fixture)", confirmar: "Confirmar compra", cancelar: "Cancelar", confirmarT: "Confirmar a compra do manto de proba?", precio: "Prezo", anticipo: "Anticipo agora", sinCarrera: "Primeiro crea ou carga unha carreira.", movimientos: "Movementos", libre: "Caixa libre", sinMov: "Sen movementos.", agendaT: "Programa do ano (simulado, non oficial)", mas: "Máis", semana: "Avanzar semana", avanzada: "Semana avanzada.", sinMotor: "Sen motor nin catálogo aínda.", sinDatos: "Aínda sen datos.", datos: "Con datos.", bloqueo: "Non dispoñible: reloxo sen iniciar" }
  };
  const ART = { id: "manto-prueba", name: { es: "Manto de prueba", gl: "Manto de proba" }, description: { es: "Fixture", gl: "Fixture" }, category: "enseres", price_cents: 250000, recurring_cents: 0, requirements: { ninguno: true }, actions: 1, weeks: 2, capacity: 0, effects: [], unique: false, resalable: true, asset_id: "ASSET_fixture", status: "verificada", espacio: 0, contrato: { anticipoBps: 3000, reembolsoBps: 5000 } };
  const CTX = { catalogo: { version: "banco-fixture", articulos: [ART] }, config: { fuentesXp: {} } };
  let almacen; try { almacen = window.localStorage; almacen.getItem("x"); } catch (e) { const m = {}; almacen = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
  const G = ManagerGuardado.crear({ almacen, ahora: () => "2027-02-01" });
  let PANT = null, GLO = null, estado = null, ui = I.uiNueva(), contador = 0, anuncio = "", mostrarMas = false, focoPend = null, cmdPend = null;
  const t = k => T[ui.idioma][k];
  const op = () => "op-b-" + Date.now().toString(36) + "-" + String(++contador).padStart(4, "0");
  const el = (tag, attrs, ...hijos) => { const n = document.createElement(tag); for (const k of Object.keys(attrs || {})) { if (k === "class") n.className = attrs[k]; else if (k.startsWith("on")) n.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] !== false && attrs[k] !== null) n.setAttribute(k, attrs[k] === true ? "" : attrs[k]); } for (const h of hijos.flat()) if (h !== null && h !== undefined && h !== false) n.append(h.nodeType ? h : document.createTextNode(String(h))); return n; };
  const cmd = (tipo, carga) => ({ operationId: op(), careerId: estado.careerId, revisionEsperada: estado.revision, tipo, carga });
  const io = { guardar: e => G.guardar(e) };
  function ejecutar(c) { const r = X.ejecutarYGuardar(estado, c, REG, io, CTX); if (r.ok) { estado = r.estado; anuncio = r.repetida ? "" : t("guardado"); } else anuncio = I.mensajeDe(r.codigo, ui.idioma) || r.mensaje || r.codigo; return r; }
  function nueva() { const e = X.estadoNuevo({ careerId: "carrera-banco-01", gameDate: "2027-02-01", semilla: 2027, catalogoVersion: "banco-fixture", fondos: { caja: 1000000 } }); e.acciones = { disponibles: 5 }; estado = X.sellar(e); const g = G.guardar(estado, { reemplazar: true }); anuncio = g.ok ? t("guardado") : g.codigo; }
  function seguir() { const r = G.cargar(); if (r.ok && r.estado) { estado = r.estado; anuncio = t("guardado"); } else anuncio = t("sinGuardado"); }
  function ir(destino, vista) { const r = I.navegar(ui, destino, vista || null, PANT); if (r.ok) { ui = r.ui; mostrarMas = false; focoPend = "titulo"; pintar(); } else { anuncio = I.mensajeDe(r.codigo, ui.idioma) || r.codigo; pintar(); } }
  const nombreDestino = id => I.etiquetaDestino(id, ui.idioma, PANT, GLO).texto;
  function btnDestino(id, actual) { return el("button", { type: "button", id: "nav-" + id, "aria-current": actual === id ? "page" : false, onclick: () => ir(id) }, nombreDestino(id)); }

  function cabecera() {
    const h = estado ? I.cabecera(estado, ui.idioma) : null, lay = I.cabeceraLayout(window.innerWidth, ui.textoPct, window.innerHeight);
    const c = el("header", { class: "cab" + (lay && lay.fija ? " fija" : ""), role: "banner", "data-controles": lay ? lay.controles.length : 0 });
    const celda = (id, etiq, valor) => el("div", { id: "cab-" + id }, el("small", {}, etiq), el("strong", {}, valor));
    c.append(celda("dinero", t("libre"), h && h.dinero.texto !== null ? h.dinero.texto : "—"), celda("cofrades", "Cofrades", h ? h.cofrades.texto : "—"), celda("fecha", "Fecha", h ? h.fecha.texto : "—"), celda("acciones", "Acciones", h ? h.acciones.texto : "—"));
    const ok = h && h.avanzarSemana.disponible;
    c.append(el("button", { type: "button", id: "cab-avanzar-semana", disabled: !ok, title: ok ? "" : t("bloqueo"), onclick: avanzarSemana }, t("semana")));
    return c;
  }
  function avanzarSemana() { if (!estado) return; const r = ejecutar(cmd("avanzar-calendario", { modo: "semanas", n: 1 })); if (r.ok) anuncio = t("avanzada"); pintar(); }

  function panel() {
    const d = ui.destino, main = el("main", { id: "principal", class: I.navegacion(window.innerWidth).modo === "movil" ? "conbarra" : "" }); main.append(el("h1", { id: "titulo", tabindex: "-1" }, nombreDestino(d)));
    if (d === "inicio") {
      main.append(el("p", {}, t("sinCarrera")), el("p", {}, el("button", { type: "button", id: "btn-nueva", onclick: () => { nueva(); pintar(); } }, t("nueva")), " ", el("button", { type: "button", id: "btn-seguir", onclick: () => { seguir(); pintar(); } }, t("seguir")), " ", el("button", { type: "button", id: "btn-reloj", disabled: !estado || !!(estado.calendario && estado.calendario.reloj), onclick: () => { ejecutar(cmd("iniciar-reloj", {})); if (estado.calendario.reloj) anuncio = t("relojOk"); pintar(); } }, t("reloj"))));
      main.append(el("h2", {}, t("ajustes")), el("p", {}, t("idioma") + ": ", ...["es", "gl"].map(l => el("button", { type: "button", id: "idioma-" + l, "aria-pressed": ui.idioma === l ? "true" : "false", onclick: () => { const r = I.cambiarIdioma(ui, l); if (r.ok) ui = r.ui; pintar(); } }, l.toUpperCase()))), el("p", {}, t("texto") + ": ", ...[100, 150, 200].map(p => el("button", { type: "button", id: "texto-" + p, "aria-pressed": ui.textoPct === p ? "true" : "false", onclick: () => { const r = I.ajustar(ui, { textoPct: p }); if (r.ok) ui = r.ui; pintar(); } }, p + "%"))));
    } else if (d === "economia") {
      if (!estado) main.append(el("p", {}, t("sinCarrera"))); else { const m = estado.libro.movimientos; main.append(el("p", { class: "estado" }, t("libre") + ": " + I.cabecera(estado, ui.idioma).dinero.texto), el("h2", {}, t("movimientos")), m.length ? el("ul", { class: "lista", id: "movimientos" }, m.map(x => el("li", {}, x.fecha + " · " + (ui.idioma === "gl" ? x.conceptoGl : x.conceptoEs) + " · " + I.formatoDinero(x.importe, ui.idioma)))) : el("p", {}, t("sinMov"))); }
    } else if (d === "tienda") {
      if (!estado) main.append(el("p", {}, t("sinCarrera"))); else main.append(el("p", {}, ART.name[ui.idioma] + " · " + t("precio") + ": " + I.formatoDinero(ART.price_cents, ui.idioma)), el("button", { type: "button", id: "btn-comprar", onclick: abrirCompra }, t("comprar")));
    } else if (d === "agenda") {
      const p = ManagerIdentidad.programa(estado ? Number(estado.calendario.gameDate.slice(0, 4)) : 2027, null, ui.idioma);
      main.append(el("p", {}, p.aviso || ""), el("h2", {}, t("agendaT")), el("ul", { class: "lista", id: "programa" }, p.jornadas.map(j => el("li", {}, j.jornada + " · " + j.fecha + (j.actos.length ? " · " + j.actos.map(a => a.hora + " " + a.lugar).join(", ") : "")))));
    } else {
      const st = I.panelEstado(estado || X.estadoNuevo({ careerId: "carrera-vacia-01", gameDate: "2027-02-01", semilla: 1, catalogoVersion: "x", fondos: { caja: 0 } }), { group: nombreDestino(d), name_es: nombreDestino(d) });
      main.append(el("p", { id: "estado-panel", "data-estado": st.estado }, st.estado === "sin_motor" ? t("sinMotor") : st.estado === "vacio" ? t("sinDatos") : t("datos")));
    }
    return main;
  }
  function abrirCompra() {
    if (!estado) return; const id = "cot-" + Date.now().toString(36) + contador++;
    const q = ejecutar(cmd("cotizar-articulo", { id, articuloId: ART.id })); if (!q.ok) { pintar(); return; }
    cmdPend = cmd("confirmar-compra", { cotizacionId: id, conceptoEs: "Compra manto de prueba", conceptoGl: "Compra manto de proba" });
    const r = I.abrirDialogo(ui, { id: "confirmar-compra", origen: "btn-comprar" }); if (r.ok) { ui = r.ui; focoPend = "dlg-confirmar"; } pintar();
  }
  function confirmar() {
    const dlg = ui.dialogos[0]; if (!dlg || dlg.procesando || !cmdPend) return;
    ui = I.marcarProcesando(ui, true).ui; const c = cmdPend; const r = ejecutar(c); ui = I.marcarProcesando(ui, false).ui;
    const cerr = I.cerrarDialogo(ui, "boton"); if (cerr.ok) { ui = cerr.ui; focoPend = cerr.foco; } cmdPend = null; if (r.ok) anuncio = t("guardado"); pintar();
  }
  function cancelar(via) { const r = I.cerrarDialogo(ui, via); if (r.ok) { ui = r.ui; focoPend = r.foco; cmdPend = null; } pintar(); }
  function dialogo() {
    if (!ui.dialogos.length) return null;
    return el("div", { class: "dialogo", id: "dialogo-fondo" }, el("div", { role: "dialog", "aria-modal": "true", "aria-labelledby": "dlg-t", id: "dialogo" }, el("h2", { id: "dlg-t" }, t("confirmarT")), el("p", {}, t("anticipo") + ": " + I.formatoDinero(Math.round(ART.price_cents * 3000 / 10000), ui.idioma)), el("button", { type: "button", id: "dlg-confirmar", onclick: confirmar }, t("confirmar")), " ", el("button", { type: "button", id: "dlg-cancelar", onclick: () => cancelar("boton") }, t("cancelar"))));
  }
  function pintar() {
    const raiz = document.getElementById("app"); document.documentElement.lang = ui.idioma; document.documentElement.style.fontSize = (16 * ui.textoPct / 100) + "px";
    const nav = I.navegacion(window.innerWidth), marco = el("div", { class: "marco" });
    raiz.replaceChildren(el("div", { class: "aviso" }, t("aviso")), cabecera());
    if (nav.modo === "escritorio") marco.append(el("nav", { class: "lateral", "aria-label": "Principal" }, nav.lateral.map(id => btnDestino(id, ui.destino))));
    marco.append(panel()); raiz.append(marco, el("p", { id: "anuncio", role: "status", "aria-live": "polite" }, anuncio));
    if (nav.modo === "movil") {
      if (mostrarMas) raiz.append(el("div", { class: "mas", id: "menu-mas" }, nav.mas.map(id => btnDestino(id, ui.destino))));
      raiz.append(el("nav", { class: "inferior", "aria-label": "Principal" }, nav.inferior.map(id => id === "mas" ? el("button", { type: "button", id: "nav-mas", "aria-expanded": mostrarMas ? "true" : "false", onclick: () => { mostrarMas = !mostrarMas; pintar(); } }, t("mas")) : btnDestino(id, ui.destino))));
    }
    const dlg = dialogo(); if (dlg) raiz.append(dlg);
    if (focoPend) { const f = document.getElementById(focoPend); if (f) f.focus(); focoPend = null; }
    document.body.dataset.listo = "1";
  }
  document.addEventListener("keydown", ev => {
    const enEntrada = /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target && ev.target.tagName) || ""); const a = I.atajo(ui, ev.key, enEntrada || ev.ctrlKey || ev.metaKey || ev.altKey);
    if (!a) return; ev.preventDefault();
    if (a.accion === "cerrar-dialogo") cancelar("escape"); else if (a.accion === "ir-inicio") ir("inicio"); else if (a.accion === "ir-agenda") ir("agenda"); else if (a.accion === "ir-tienda") ir("tienda"); else if (a.accion === "avanzar-semana") avanzarSemana();
  });
  window.addEventListener("resize", () => pintar());
  window.__banco = { estado: () => estado, ui: () => ui };
  pintar();
  const D = "../../scripts/datos-prueba/interfaces/";
  Promise.all([fetch(D + "pantallas.json").then(r => r.json()), fetch(D + "glosario.json").then(r => r.json())]).then(([a, b]) => { PANT = a; GLO = b; pintar(); }).catch(() => { /* sin datos: etiquetas ES */ });
})();
