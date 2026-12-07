/* Cofradía Manager — Misericordia: interfaz.
 *
 * Todo el texto se pinta con textContent (nunca HTML) y sale de los datos del juego o de ManagerTextos: una partida
 * importada solo aporta números e identificadores, que el motor valida antes de usarlos. Sin cookies: la partida
 * se guarda en el navegador solo si la persona lo pide, y puede borrarla.
 * Accesibilidad: navegación con teclado, foco al encabezado de cada vista, acontecimientos en <dialog> modal,
 * estados con texto (no solo color), avisos en una región de estado y respeto a «movimiento reducido».
 */
(function () {
  "use strict";
  const M = window.CofradiaManager, TX = window.ManagerTextos;
  const raiz = document.getElementById("manager");
  if (!raiz || !M || !TX) return;
  const lang = document.documentElement.lang === "gl" ? "gl" : "es", T = TX[lang];
  const R = document.documentElement.dataset.raiz || "";
  const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const aviso = document.getElementById("mgAviso");
  const CLAVE = "misericordia-manager-v1";
  const L = x => (x && x[lang]) || "";
  let D = null, E = null, tab = "panel", primera = true, focoTras = null, volverFoco = false;

  // ---------- DOM seguro ----------
  function h(tag, props, ...hijos) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v; else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const x of hijos.flat(9)) if (x != null && x !== false) el.append(x instanceof Node ? x : document.createTextNode(String(x)));
    return el;
  }
  const NS = "http://www.w3.org/2000/svg";
  function s(tag, attrs, ...hijos) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, String(v));
    for (const x of hijos.flat(9)) if (x) el.append(x instanceof Node ? x : document.createTextNode(String(x)));
    return el;
  }
  const ICONOS = {
    trono: "M3 15h18M5 15v4M19 15v4M4 12h16v3H4zM8 12V8h8v4M12 3v5M10 5h4", llave: "M14.5 3.5a4.5 4.5 0 0 0-4.2 6.1L3.5 16.4V20h3.6l1-1v-2h2l6.8-6.8a4.5 4.5 0 1 0-2.4-6.7zM16 6.5h.01",
    hachon: "M12 2.5c-1.8 2.2-2 4 0 5.5 2-1.5 1.8-3.3 0-5.5zM10.5 8.5h3l-.7 2h-1.6zM11.3 10.5h1.4V21h-1.4z", mantilla: "M12 3a5 5 0 0 0-5 5c0 4 2 6 2 9h6c0-3 2-5 2-9a5 5 0 0 0-5-5zM7 21h10M8 9c1 1 2.5 1.5 4 1.5S15 10 16 9",
    carpeta: "M3 6.5h6l2 2h10v10.5H3zM3 10h18", megafono: "M4 10v4h3l7 4V6l-7 4zM17 9.5a3.5 3.5 0 0 1 0 5M7 14l1.5 5h2L10 15",
    estrella: "M12 3l2.6 5.4 5.9.9-4.3 4.2 1 5.9L12 16.6l-5.2 2.8 1-5.9-4.3-4.2 5.9-.9z", manos: "M7 13V7.5a1.5 1.5 0 0 1 3 0V12M10 11V5.5a1.5 1.5 0 0 1 3 0V11M13 11V6.5a1.5 1.5 0 0 1 3 0V13c0 4-2.5 7-6 7-2.5 0-4-1.5-5.5-3.5L3 14a1.5 1.5 0 0 1 2.3-1.8L7 14",
    vela: "M9.5 10h5v11h-5zM12 3c-1.6 2-1.8 3.6 0 5 1.8-1.4 1.6-3 0-5zM8 21h8", corona: "M4 17l-1-9 5 4 4-7 4 7 5-4-1 9zM4 20h16", manto: "M12 3c-2 0-3 1.5-3 3l-5 14h16L15 6c0-1.5-1-3-3-3zM9 7.5h6",
    estandarte: "M6 3v18M6 4h12v10l-6-2-6 2", cruz: "M10.5 3h3v5H19v3h-5.5v10h-3V11H5V8h5.5z", tunica: "M9 3h6l4 4-2 2v12H7V9L5 7zM12 3v5", escudo: "M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z",
    musica: "M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", campana: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
    asamblea: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20c.5-3.5 2.8-5.5 5.5-5.5s5 2 5.5 5.5M10.5 20c.5-3.5 2.8-5.5 5.5-5.5s5 2 5.5 5.5", palma: "M12 21V9M12 9c0-3 2-5 5-6-1 3-2.5 5-5 6zM12 12c0-2.5-2-4.5-5-5.5 1 3 2.5 4.8 5 5.5zM12 15c0-2 2-3.5 4.5-4-1 2.2-2.3 3.5-4.5 4z",
    personas: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c.6-4 3-6 6-6s5.4 2 6 6M16.5 11a3 3 0 1 0-1-5.8M18 14c2 .7 3.2 2.7 3.5 6", alerta: "M12 3l9.5 17H2.5zM12 10v4.5M12 17.5h.01",
    reloj: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2", foto: "M3 7h4l2-2.5h6L17 7h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", gota: "M12 3c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11z",
    moneda: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v10M9.5 9.5c0-1.4 1.1-2 2.5-2s2.5.7 2.5 2-1.1 1.8-2.5 2.2-2.5.9-2.5 2.3 1.1 2.1 2.5 2.1 2.5-.6 2.5-2",
    nube: "M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z", lluvia: "M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 5.5 4.3 4.3 0 0 0 7 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3", sol: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8",
    mapa: "M3 6l6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5-6 2.5zM9 3.5v14.5M15 6v14.5", tablon: "M4 4h16v16H4zM8 8h8M8 12h8M8 16h5", calendario: "M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4",
    rayo: "M13 2.5L5 13.5h6l-1 8 8-11h-6z", rombo: "M12 2.5l7.5 9.5L12 21.5 4.5 12z", panel: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z", subir: "M12 5l-6 7h4v7h4v-7h4z", bajar: "M12 19l6-7h-4V5h-4v7H6z", check: "M5 12.5l4.5 4.5L19 7.5", cruzX: "M6 6l12 12M18 6L6 18", candado: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z"
  };
  const icono = (n, c) => s("svg", { class: "mg-ic " + (c || ""), viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, s("path", { d: ICONOS[n] || ICONOS.tablon }));
  function anunciar(t) { if (!aviso) return; aviso.textContent = ""; setTimeout(() => { aviso.textContent = t; }, 40); }
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const barra = (v, etiqueta, clase) => h("span", { class: "mg-barra " + (clase || ""), role: "meter", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(v)), "aria-label": etiqueta }, h("span", { class: "rel" }, (() => { const x = h("span"); x.style.width = lim(v, 0, 100) + "%"; return x; })()));
  const nivel = v => v >= 75 ? "alto" : v >= 50 ? "medio" : v >= 30 ? "bajo" : "critico";
  function anillo(v, tam, etiqueta) {
    const r = 42, c = 2 * Math.PI * r, svg = s("svg", { class: "mg-anillo " + nivel(v), viewBox: "0 0 100 100", width: tam, height: tam, role: "img", "aria-label": `${etiqueta}: ${Math.round(v)} %` },
      s("circle", { cx: 50, cy: 50, r, class: "fondo" }), s("circle", { cx: 50, cy: 50, r, class: "valor", "stroke-dasharray": `${(c * v / 100).toFixed(1)} ${c.toFixed(1)}`, transform: "rotate(-90 50 50)" }),
      s("text", { x: 50, y: 56, "text-anchor": "middle", class: "num" }, String(Math.round(v))));
    return svg;
  }
  const nombre = (col, id) => { const x = (D[col] || []).find(y => y.id === id); return x ? L(x.nombre || x.titulo) : id; };
  const fmtFecha = iso => { const [y, m, d] = iso.split("-").map(Number); return { d, m }; };
  const MESES = { es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"], gl: ["xan", "feb", "mar", "abr", "mai", "xuñ", "xul", "ago", "set", "out", "nov", "dec"] };
  const rango = sm => { const a = fmtFecha(sm.inicio), b = fmtFecha(sm.fin); return a.m === b.m ? `${a.d}–${b.d} ${MESES[lang][a.m - 1]}` : `${a.d} ${MESES[lang][a.m - 1]} – ${b.d} ${MESES[lang][b.m - 1]}`; };
  const utc = iso => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  const diasHasta = sm => Math.round((utc(D.temporada.jueves) - utc(sm.inicio)) / 86400000);
  const hora = min => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

  // ---------- Guardado (solo si se pide) ----------
  const almacen = {
    leer() { try { return JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch (e) { return null; } },
    guardar(auto) { try { localStorage.setItem(CLAVE, JSON.stringify({ auto: !!auto, partida: M.exportar(E) })); return true; } catch (e) { return false; } },
    borrar() { try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ } },
    auto() { const x = this.leer(); return !!(x && x.auto); }
  };
  const autoguardar = () => { if (almacen.auto()) almacen.guardar(true); };

  // ---------- Carga ----------
  function cargar() {
    raiz.replaceChildren(h("p", { class: "mg-carga", role: "status" }, h("span", { class: "mg-giro", "aria-hidden": "true" }), T.cargando));
    fetch(R + "juegos/cofradia-manager/datos.json", { credentials: "same-origin", cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => { const err = M.validarDatos(d); if (err.length) throw new Error(err[0]); D = d; portada(); })
      .catch(() => raiz.replaceChildren(h("div", { class: "mg-error", role: "alert" }, h("p", { text: T.errorCarga }), h("button", { type: "button", class: "btn lleno", onclick: cargar, text: T.reintentar }))));
  }
  function pantalla(clase, titulo, ...contenido) {
    const h2 = h("h2", { class: "mg-tit", tabindex: "-1", text: titulo });
    raiz.replaceChildren(h("div", { class: "mg-pant " + clase }, h2, contenido));
    if (!primera) { h2.focus({ preventScroll: true }); raiz.scrollIntoView({ block: "start", behavior: quieto() ? "auto" : "smooth" }); }
    primera = false;
    return h2;
  }
  const foto = (ruta, alt, clase) => {
    const f = D.fotos && D.fotos[ruta]; const base = ruta.replace(/\.\w+$/, "");
    return h("picture", { class: clase }, f ? h("source", { type: "image/webp", srcset: f[2].map(w => `${R}img/v/${base}-${w}.webp ${w}w`).join(", "), sizes: "(max-width: 700px) 92vw, 520px" }) : null,
      h("img", { src: R + "img/" + ruta, alt: alt || "", loading: "lazy", decoding: "async", width: f ? f[0] : null, height: f ? f[1] : null }));
  };

  // ---------- Portada del juego ----------
  function portada() {
    const g = almacen.leer();
    const imp = h("input", { type: "file", accept: "application/json,.json", id: "mgImport", class: "u-sr", onchange: e => importar(e.target) });
    pantalla("mg-portada", T.titulo,
      h("div", { class: "mg-hero" }, foto("galeria/ecce-homo-noche.jpg", "", "mg-hero-foto"),
        h("div", { class: "mg-hero-tx" }, h("p", { class: "mg-sub", text: T.subtitulo }), h("p", { class: "mg-intro", text: T.intro }),
          h("div", { class: "mg-acc" },
            g ? h("button", { type: "button", class: "btn lleno", onclick: () => continuar(g), text: T.continuar }) : null,
            h("button", { type: "button", class: g ? "btn" : "btn lleno", onclick: elegirDificultad, text: T.nueva }),
            h("label", { class: "btn", for: "mgImport", tabindex: "0", onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); imp.click(); } } }, T.importar), imp))),
      h("p", { class: "mg-nota", text: T.aviso }),
      h("details", { class: "mg-reglas" }, h("summary", { text: T.comoSeJuega }), h("ol", {}, T.reglas.map(r => h("li", { text: r })))),
      h("p", { class: "mg-nota", text: T.guardarAyuda }));
  }
  function continuar(g) {
    try { E = M.importar(D, g.partida); tab = "panel"; abrir(); } catch (err) { almacen.borrar(); anunciar(T.importError(err.message)); portada(); }
  }
  function importar(input) {
    const f = input.files && input.files[0]; if (!f) return;
    if (f.size > 250000) { anunciar(T.importError("archivo demasiado grande")); return; }
    const lector = new FileReader();
    lector.onload = () => { try { E = M.importar(D, String(lector.result)); tab = "panel"; anunciar(T.importada); abrir(); } catch (err) { anunciar(T.importError(err.message)); const p = raiz.querySelector(".mg-nota"); if (p) p.after(h("p", { class: "mg-error-txt", role: "alert", text: T.importError(err.message) })); } };
    lector.readAsText(f);
  }
  function elegirDificultad() {
    const sem = h("input", { type: "text", id: "mgSemilla", inputmode: "numeric", autocomplete: "off", maxlength: "12", pattern: "[0-9]*" });
    pantalla("mg-dif", T.eligeDificultad,
      h("ul", { class: "mg-difs" }, D.dificultades.map(d => h("li", {}, h("button", { type: "button", class: "mg-dif-b mg-dif-" + d.id, onclick: () => empezar(d.id, sem.value) },
        h("b", { text: L(d.nombre) }), h("span", { text: L(d.desc) }), h("span", { class: "mg-dif-dat" }, icono("rayo"), `${d.acciones} ${T.acciones.toLowerCase()} · `, icono("rombo"), `${d.recursos} ${T.recursos.toLowerCase()}`))))),
      h("p", { class: "mg-campo" }, h("label", { for: "mgSemilla", text: T.semilla }), sem),
      h("p", {}, h("button", { type: "button", class: "btn", onclick: portada, text: T.menuJuego })));
  }
  function empezar(dif, semilla) {
    const n = /^\d{1,10}$/.test(semilla || "") ? Number(semilla) % 4294967296 : null;
    E = M.nuevaPartida(D, { dificultad: dif, semilla: n });
    tab = "panel"; abrir();
  }
  function abrir() { if (E.fase === "fin") informe(); else if (E.fase === "jueves") jueves(); else juego(); }

  // ---------- Pantalla principal ----------
  const dif = () => D.dificultades.find(x => x.id === E.dificultad);
  function hud() {
    const sm = D.temporada.semanas[E.semana - 1], tot = D.temporada.semanas.length, R0 = M.resumen(D, E);
    const pips = h("span", { class: "mg-pips", role: "img", "aria-label": T.accionesQuedan(E.acciones, dif().acciones) }, Array.from({ length: Math.max(dif().acciones, E.acciones) }, (_, i) => h("span", { class: i < E.acciones ? "on" : "" })));
    return h("header", { class: "mg-hud" },
      h("div", { class: "mg-hud-fecha" }, h("b", { text: T.semana(E.semana, tot) }), h("span", { text: `${rango(sm)} · ${L(sm.titulo)}` })),
      h("div", { class: "mg-hud-cuenta" }, icono("reloj"), h("span", { text: T.diasJueves(diasHasta(sm)) })),
      h("div", { class: "mg-hud-dato" }, h("span", { class: "et" }, icono("rayo"), T.acciones), pips),
      h("div", { class: "mg-hud-dato", title: T.recursosAyuda }, h("span", { class: "et" }, icono("rombo"), T.recursos), h("b", { class: E.recursos < 10 ? "mg-rojo" : "", text: String(E.recursos) }), h("span", { class: "u-sr", text: ". " + T.recursosAyuda })),
      h("div", { class: "mg-hud-prep" }, anillo(R0.general, 54, T.preparacion), h("span", { text: T.preparacion })));
  }
  const TABS = ["panel", "equipos", "patrimonio", "bandas", "cortejo", "recorrido", "gj", "calendario", "tablon"];
  const ICTAB = { panel: "panel", equipos: "personas", patrimonio: "trono", bandas: "musica", cortejo: "cruz", recorrido: "mapa", gj: "estrella", calendario: "calendario", tablon: "tablon" };
  function juego() {
    const vistas = { panel: vPanel, equipos: vEquipos, patrimonio: vPatrimonio, bandas: vBandas, cortejo: vCortejo, recorrido: vRecorrido, gj: vGJ, calendario: vCalendario, tablon: vTablon };
    const nav = h("nav", { class: "mg-tabs", "aria-label": T.menuJuego }, h("ul", {}, TABS.map(t => h("li", {}, h("button", { type: "button", class: "mg-tab", "aria-current": t === tab ? "page" : null, "data-tab": t, onclick: () => { tab = t; juego(); const x = raiz.querySelector(".mg-vista h3"); if (x) x.focus({ preventScroll: false }); } }, icono(ICTAB[t]), h("span", { text: T.tabs[t] }))))));
    const cuerpo = h("div", { class: "mg-vista", id: "mgVista" });
    vistas[tab](cuerpo);
    const ultima = E.semana >= D.temporada.semanas.length;
    const fin = h("div", { class: "mg-fin-sem" }, h("button", { type: "button", class: "btn lleno mg-terminar", onclick: terminar }, icono("calendario"), ultima ? T.irJueves : T.terminarSemana(E.semana)), menuPartida());
    const sel = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    const ae = document.activeElement, enJuego = volverFoco || !!(ae && raiz.contains(ae)); volverFoco = false;
    raiz.replaceChildren(h("div", { class: "mg-pant mg-juego" }, h("h2", { class: "u-sr", tabindex: "-1", text: `${T.titulo} · ${T.semana(E.semana, D.temporada.semanas.length)}` }), hud(), nav, cuerpo, fin));
    if (primera) primera = false;
    const k = focoTras || sel; focoTras = null;
    if (!k && enJuego) { const t = raiz.querySelector(".mg-vista h3"); if (t) t.focus({ preventScroll: true }); }
    if (k) { let x = raiz.querySelector(`[data-k="${CSS.escape(k)}"]`); if (x && x.disabled) x = x.parentNode.querySelector("button:not([disabled])"); if (x) x.focus({ preventScroll: true }); else { const t = raiz.querySelector(".mg-vista h3"); if (t) t.focus({ preventScroll: true }); } }
    if (E.pendientes.length) setTimeout(mostrarEvento, 30);
  }
  function seccion(titulo, ...cont) { return h("section", { class: "mg-sec" }, h("h3", { tabindex: "-1", text: titulo }), cont); }

  // Botón de acción con su coste y, si no se puede, el motivo (aria-disabled: sigue siendo enfocable y se lee)
  function botonAccion(id, obj, etiqueta, clase) {
    const a = D.acciones.find(x => x.id === id), motivo = M.impedimento(D, E, a, obj == null ? null : obj);
    const c = a.coste || {}, ca = c.acciones == null ? 1 : c.acciones;
    let rec = c.recursos || 0;
    if (id === "mantenimiento") rec += (D.patrimonio.find(p => p.id === obj) || {}).coste_mant || 0;
    const k = id + ":" + (obj || "");
    const b = h("button", { type: "button", class: "mg-acc-b " + (clase || ""), "data-k": k, "aria-disabled": motivo ? "true" : null, "aria-describedby": null, onclick: () => { if (!motivo) hacer(id, obj, etiqueta || L(a.nombre)); else anunciar(T.motivos[motivo] || ""); } },
      h("span", { class: "n", text: etiqueta || L(a.nombre) }),
      h("span", { class: "c" }, ca ? [icono("rayo"), String(ca)] : null, rec ? [icono("rombo"), String(rec)] : null),
      motivo && T.motivos[motivo] ? h("span", { class: "m", text: T.motivos[motivo] }) : null);
    b.title = L(a.desc);
    return b;
  }
  function hacer(id, obj, etiqueta) {
    try { E = M.hacerAccion(D, E, id, obj == null ? null : obj); } catch (err) { anunciar(err.message); return; }
    const ult = E.registro[E.registro.length - 1];
    let extra = "";
    if (ult && ult.v != null) extra = id === "captar" ? T.captados(ult.v) : id === "revision-general" ? T.averias((ult.averias || []).length) : T.avance(ult.v);
    anunciar(T.accionHecha(etiqueta) + (extra ? " " + extra + "." : ""));
    focoTras = id + ":" + (obj || "");
    juego();
  }
  function terminar() {
    if (E.acciones > 0 && !raiz.querySelector(".mg-confirma")) {
      const c = h("div", { class: "mg-confirma", role: "alertdialog", "aria-labelledby": "mgConfT" }, h("p", { id: "mgConfT", text: T.seguroTerminar(E.acciones) }),
        h("p", { class: "mg-acc" }, h("button", { type: "button", class: "btn lleno", onclick: () => { c.remove(); pasar(); }, text: T.siTerminar }), h("button", { type: "button", class: "btn", onclick: () => { c.remove(); raiz.querySelector(".mg-terminar").focus(); }, text: T.noSeguir })));
      raiz.querySelector(".mg-fin-sem").prepend(c); c.querySelector("button").focus(); return;
    }
    pasar();
  }
  function pasar() {
    E = M.terminarSemana(D, E);
    autoguardar();
    if (E.fase === "jueves") { jueves(); return; }
    tab = "panel"; anunciar(T.reg.semana(E.semana)); juego();
    const t = raiz.querySelector(".mg-hud-fecha b"); if (t && !E.pendientes.length) { t.setAttribute("tabindex", "-1"); t.focus(); }
  }
  function menuPartida() {
    const g = almacen.leer();
    const auto = h("input", { type: "checkbox", id: "mgAuto", checked: !!(g && g.auto), onchange: e => { almacen.guardar(e.target.checked); anunciar(T.guardada); } });
    return h("details", { class: "mg-partida" }, h("summary", { text: T.partida }),
      h("div", { class: "mg-partida-c" },
        h("button", { type: "button", class: "btn", onclick: () => { if (almacen.guardar(almacen.auto())) anunciar(T.guardada); }, text: T.guardar }),
        h("p", { class: "mg-check" }, auto, h("label", { for: "mgAuto", text: T.autoGuardar })),
        h("button", { type: "button", class: "btn", onclick: exportar, text: T.exportar }),
        g ? h("button", { type: "button", class: "btn", onclick: () => { almacen.borrar(); anunciar(T.borrada); juego(); }, text: T.borrar }) : null,
        h("button", { type: "button", class: "btn", onclick: () => { primera = false; portada(); }, text: T.salir }),
        h("p", { class: "mg-nota", text: T.guardarAyuda })));
  }
  function exportar() {
    const blob = new Blob([M.exportar(E)], { type: "application/json" }), url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: `cofradia-manager-${E.temporada}-semana-${E.semana}.json` }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // ---------- Vistas ----------
  function vPanel(c) {
    const R0 = M.resumen(D, E), ts = M.tareas(D, E), sm = D.temporada.semanas[E.semana - 1];
    const areas = ["equipos", "patrimonio", "bandas", "cortejo", "recorrido", "comunicacion", "gj"];
    const ir = { equipos: "equipos", patrimonio: "patrimonio", bandas: "bandas", cortejo: "cortejo", recorrido: "recorrido", comunicacion: "panel", gj: "gj" };
    c.append(seccion(T.estadoGeneral,
      h("div", { class: "mg-estado" }, h("div", { class: "mg-estado-g" }, anillo(R0.general, 120, T.preparacion), h("span", { text: T.preparacion })),
        h("ul", { class: "mg-areas" }, areas.map(a => h("li", { class: "n-" + nivel(R0[a]) }, h("button", { type: "button", class: "mg-area", onclick: () => { if (ir[a] !== "panel") { tab = ir[a]; juego(); } } }, h("span", { class: "t", text: T.areas[a] }), barra(R0[a], T.areas[a]), h("span", { class: "v", text: Math.round(R0[a]) + " %" })))))),
      grafRecursos()));
    // Consejos (principiante) o avisos (resto)
    const cons = M.consejos(D, E), ayuda = dif().ayudas;
    const urgentes = ts.filter(t => !t.hecha && (t.vencida || t.limite - E.semana <= 1));
    c.append(seccion(ayuda ? T.consejos : T.decisiones,
      h("div", { class: "mg-rapidas" }, (ayuda ? cons : cons.slice(0, 3)).map(x => botonAccion(x.id, x.obj, etiquetaObj(x.id, x.obj)))),
      urgentes.length ? h("ul", { class: "mg-alertas", "aria-label": T.alertas }, urgentes.map(t => h("li", {}, icono("alerta"), h("span", { text: `${L(D.tareas.find(x => x.id === t.id).nombre)} — ${t.vencida ? T.vencida : T.hasta(t.limite)}` })))) : null));
    const prox = D.temporada.semanas.slice(E.semana - 1, E.semana + 2).flatMap(sw => (sw.hitos || []).map(hh => ({ sw, hh })));
    const pv = M.prevision(D, E);
    c.append(h("div", { class: "mg-dos" },
      seccion(T.pendientes, h("ul", { class: "mg-tareas" }, ts.map(t => h("li", { class: t.hecha ? "ok" : t.vencida ? "mal" : "" }, icono(t.hecha ? "check" : t.vencida ? "alerta" : "reloj"), h("span", { class: "n", text: L(D.tareas.find(x => x.id === t.id).nombre) }), h("span", { class: "e", text: t.hecha ? T.hecha : t.vencida ? T.vencida : T.hasta(t.limite) }))))),
      h("div", {},
        seccion(T.proximos, h("ul", { class: "mg-hitos" }, prox.map(({ sw, hh }) => h("li", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), h("b", { text: rango(sw) }), h("span", { text: L(hh.texto) })))),
          h("p", { class: "mg-prev" }, icono(pv && pv.p >= 35 ? "lluvia" : pv ? "nube" : "sol"), pv ? T.prevision(pv.p, pv.min, pv.max) : T.sinPrevision)),
        seccion(T.novedades, tablon(6)))));
  }
  function grafRecursos() {
    const v = E.historialRecursos, max = Math.max(...v, 10), w = 220, hh = 60;
    const pts = v.map((x, i) => `${(i / Math.max(1, D.temporada.semanas.length)) * w},${hh - (Math.max(0, x) / max) * (hh - 6) - 3}`).join(" ");
    return h("figure", { class: "mg-graf" }, s("svg", { viewBox: `0 0 ${w} ${hh}`, role: "img", "aria-label": `${T.historialRec}: ${v.join(", ")}` }, s("polyline", { points: pts, class: "l" }), ...v.map((x, i) => s("circle", { cx: (i / Math.max(1, D.temporada.semanas.length)) * w, cy: hh - (Math.max(0, x) / max) * (hh - 6) - 3, r: 2.5 }))),
      h("figcaption", {}, icono("rombo"), T.historialRec, " · ", h("span", { class: "mg-nota", text: T.recursosAyuda })));
  }
  function etiquetaObj(id, obj) {
    const a = D.acciones.find(x => x.id === id);
    if (!obj) return L(a.nombre);
    const n = (D.equipos.find(x => x.id === obj) || D.patrimonio.find(x => x.id === obj) || D.bandas.find(x => x.id === obj) || {}).nombre;
    const g = D.grupos_prep[obj];
    return g ? L(g.nombre) : `${L(a.nombre)}: ${L(n)}`;
  }
  function tablon(n) {
    const lista = E.registro.filter(r => !["azar"].includes(r.tipo)).slice(-(n || 400)).reverse();
    if (!lista.length) return h("p", { class: "mg-nota", text: T.sinNovedades });
    return h("ol", { class: "mg-tablon", reversed: true }, lista.map(r => h("li", {}, h("span", { class: "s", text: "S" + r.s }), h("span", { text: textoRegistro(r) }))));
  }
  function textoRegistro(r) {
    const G = T.reg;
    switch (r.tipo) {
      case "inicio": return G.inicio;
      case "semana": return G.semana(r.s);
      case "accion": { const a = D.acciones.find(x => x.id === r.id); const o = r.obj ? (D.grupos_prep[r.obj] ? L(D.grupos_prep[r.obj].nombre) : nombre("equipos", r.obj) !== r.obj ? nombre("equipos", r.obj) : nombre("patrimonio", r.obj) !== r.obj ? nombre("patrimonio", r.obj) : nombre("bandas", r.obj)) : ""; return G.accion(L(a.nombre), o, r.v != null ? (r.id === "captar" ? T.captados(r.v) : r.id === "revision-general" ? T.averias((r.averias || []).length) : T.avance(r.v)) : null); }
      case "evento": { const ev = D.eventos.find(x => x.id === r.id); return G.evento(L(ev.titulo), L(ev.opciones[r.op].texto)); }
      case "plazo": return G.plazo(L(D.tareas.find(x => x.id === r.id).nombre));
      case "gj": return G.gj(r.ids.map(id => nombre("grupo_joven", id)).join(" + "));
      case "gj-hecha": case "gj-aplazar": return G[r.tipo](nombre("grupo_joven", r.id));
      case "jueves": return G.jueves; case "fin": return G.fin;
    }
    return "";
  }
  function vEquipos(c) {
    c.append(seccion(T.tabs.equipos, h("p", { class: "mg-nota", text: T.noPuntua }),
      h("ul", { class: "mg-cartas" }, D.equipos.map(q => {
        const x = E.equipos[q.id], disp = M.disponibilidad(x), carga = Math.round(x.carga);
        const accs = ["ensayo", "captar", "formacion", "descanso", "repartir"].filter(id => { const a = D.acciones.find(y => y.id === id); return !a.equipos || a.equipos.includes(q.id); });
        return h("li", { class: "mg-carta" + (carga >= 80 ? " agotado" : "") },
          h("div", { class: "mg-carta-cab" }, icono(q.icono, "grande"), h("div", {}, h("h4", { text: L(q.nombre) }), h("p", { text: L(q.desc) }))),
          h("dl", { class: "mg-datos" },
            dato(T.miembros, `${x.miembros} · ${T.objetivo(q.objetivo)}`, Math.min(100, x.miembros / q.objetivo * 100)),
            dato(T.preparacion, Math.round(x.preparacion) + " %", x.preparacion),
            dato(T.disponibilidad, disp + " %", disp),
            dato(T.experiencia, Math.round(x.experiencia) + " %", x.experiencia),
            dato(T.carga, `${carga} % · ${T.nivelCarga(carga)}`, carga, "carga")),
          carga >= 80 ? h("p", { class: "mg-aviso" }, icono("alerta"), T.aviso80) : null,
          q.llevadores ? h("p", { class: "mg-nota", text: T.ensayos(x.ensayos) }) : null,
          h("div", { class: "mg-carta-acc" }, accs.map(id => botonAccion(id, q.id))));
      })),
      h("div", { class: "mg-rapidas" }, botonAccion("reunion-coordinacion", null), botonAccion("actividad-hermandad", null), botonAccion("campana-comunicacion", null))));
  }
  const dato = (t, v, pct, clase) => h("div", { class: "mg-dato " + (clase || "") }, h("dt", { text: t }), h("dd", {}, h("span", { class: "v", text: v }), barra(pct, t, clase)));
  function vPatrimonio(c) {
    const grupos = Object.entries(D.grupos_prep);
    c.append(seccion(T.tabs.patrimonio,
      h("div", { class: "mg-rapidas" }, botonAccion("revision-general", null)),
      h("ul", { class: "mg-cartas pat" }, D.patrimonio.filter(p => !p.especial).map(p => {
        const x = E.patrimonio[p.id], g = D.grupos_prep[p.grupo];
        return h("li", { class: "mg-carta est-" + x.estado },
          p.foto ? h("figure", { class: "mg-foto" }, foto(p.foto, ""), h("figcaption", { text: T.fotoDe })) : null,
          h("div", { class: "mg-carta-cab" }, icono(p.icono, "grande"), h("div", {}, h("h4", { text: L(p.nombre) }), h("p", { text: L(p.desc) }))),
          h("p", { class: "mg-estado-pat" }, icono(x.estado === "listo" ? "check" : x.estado === "necesita" ? "alerta" : x.estado === "pendiente" ? "reloj" : "llave"), h("b", { text: T.estados[x.estado] }), ["preparacion", "revisado"].includes(x.estado) && x.progreso ? h("span", { text: ` · ${Math.round(x.progreso)} %` }) : null),
          barra(M.estadoValor(x), T.estados[x.estado]),
          h("p", { class: "mg-nota" }, `${T.responsable}: ${nombre("equipos", p.equipo)} · ${L(g.nombre)} (${T.ventana(g.semanas[0], g.semanas[1])})`, g.requiere ? ` · ${T.requiereMaterial}` : ""),
          h("div", { class: "mg-carta-acc" }, botonAccion("mantenimiento", p.id), botonAccion("preparar", p.grupo, L(g.nombre))));
      })),
      (() => { const im = D.patrimonio.find(p => p.especial); return h("div", { class: "mg-imagenes" }, h("div", { class: "mg-fotos2" }, foto("galeria/ecce-homo-frente.jpg", L(im.nombre)), foto("galeria/clemencia-vertical.jpg", "")), h("div", {}, h("h4", { text: L(im.nombre) }), h("p", { text: T.imagenesNota }), h("p", { class: "mg-nota", text: T.fotoDe }), E.banderas["revision-imagenes"] ? h("p", { class: "mg-ok" }, icono("check"), L(D.eventos.find(x => x.id === "revision-imagenes-hecha").titulo)) : botonAccion("revision-especializada", im.id))); })()));
    void grupos;
  }
  function vBandas(c) {
    c.append(seccion(T.tabs.bandas, h("p", { class: "mg-nota", text: T.bandasNota }),
      h("ul", { class: "mg-cartas" }, D.bandas.map(b => {
        const x = E.bandas[b.id];
        return h("li", { class: "mg-carta" }, h("div", { class: "mg-carta-cab" }, icono("musica", "grande"), h("div", {}, h("h4", { text: L(b.nombre) }), h("p", { text: L(b.lugar) }))),
          h("p", { class: "mg-estado-pat" }, icono(x.confirmada ? "check" : "reloj"), h("b", { text: x.confirmada ? T.confirmada : T.sinConfirmar })),
          h("dl", { class: "mg-datos" }, dato(T.coordinacion, Math.round(x.coordinacion) + " %", x.coordinacion)),
          h("p", { class: "mg-nota", text: `${T.verificada}: ${b.verificado}` }),
          h("div", { class: "mg-carta-acc" }, botonAccion("reunion-banda", b.id), botonAccion("ensayo-conjunto", b.id)));
      }))));
  }
  function vCortejo(c) {
    const ref = D.cortejo.map(x => x.id), prep = Object.fromEntries(M.preparacionCortejo(D, E).map(x => [x.id, x.v]));
    const mal = E.cortejo.orden.filter((id, i) => ref[i] !== id).length, pista = dif().ayudas || E.semana >= 11;
    const lista = h("ol", { class: "mg-cortejo" }, E.cortejo.orden.map((id, i) => {
      const el = D.cortejo.find(x => x.id === id), ok = ref[i] === id, nm = L(el.nombre);
      return h("li", { class: (pista ? (ok ? "ok" : "mal") : "") + (E.cortejo.aprobado ? " fijo" : "") },
        h("span", { class: "pos", text: String(i + 1) }), icono(el.icono, "grande"),
        h("span", { class: "n" }, h("b", { text: nm }), pista ? h("span", { class: "e" }, icono(ok ? "check" : "cruzX"), ok ? T.bienColocado : T.malColocado) : null),
        h("span", { class: "p" }, h("span", { class: "u-sr", text: T.preparacionElem + ": " }), barra(prep[id], `${T.preparacionElem}: ${nm}`), `${prep[id]} %`),
        E.cortejo.aprobado ? icono("candado") : h("span", { class: "mv" },
          h("button", { type: "button", class: "mg-mv", "data-k": "sub:" + id, "aria-label": T.subir(nm), disabled: i === 0, onclick: () => mover(i, -1, "sub:" + id) }, icono("subir")),
          h("button", { type: "button", class: "mg-mv", "data-k": "baj:" + id, "aria-label": T.bajar(nm), disabled: i === ref.length - 1, onclick: () => mover(i, 1, "baj:" + id) }, icono("bajar"))));
    }));
    c.append(seccion(T.tabs.cortejo, h("p", { class: "mg-nota", text: T.cortejoIntro }), lista,
      h("p", { class: "mg-estado-pat", role: "status" }, E.cortejo.aprobado ? [icono("check"), T.aprobado] : mal ? [icono("alerta"), T.cortejoMal(mal)] : [icono("check"), T.cortejoListo]),
      h("div", { class: "mg-rapidas" }, botonAccion("aprobar-cortejo", null))));
  }
  function mover(i, dir, k) { E = M.moverCortejo(D, E, i, dir); focoTras = k; juego(); const el = D.cortejo.find(x => x.id === E.cortejo.orden[i + dir]); anunciar(`${L(el.nombre)}: ${i + dir + 1}`); }
  function mapa(opciones) {
    const op = opciones || {};
    const svg = s("svg", { class: "mg-mapa", viewBox: "120 250 680 1180", role: "img", "aria-label": op.etiqueta || T.recorridoIntro });
    svg.append(s("path", { class: "agua", d: "M120 600C170 560 230 545 262 580C282 610 288 650 290 700L292 1236L200 1256L120 1274Z" }), s("path", { class: "agua", d: "M306 1225L304 900C312 885 322 882 330 880C345 840 360 790 380 750C420 680 470 610 560 530C620 490 700 440 800 410L800 1096C740 1100 700 1110 660 1120L500 1176L344 1230Z" }));
    for (const t of D.tramos) {
      if (t.puntos.length < 2) { const [x, y] = t.puntos[0]; svg.append(s("g", { class: "hito" }, s("circle", { cx: x, cy: y, r: 16 }), s("path", { d: `M${x} ${y - 9}v18M${x - 6} ${y - 3}h12` }))); continue; }
      const v = E.tramos[t.id], act = op.tramo === t.id;
      svg.append(s("path", { class: `tr n-${nivel(v)}${act ? " act" : ""}`, d: "M" + t.puntos.map(p => p.join(" ")).join("L"), "data-tramo": t.id }));
    }
    if (op.luz) svg.append(s("circle", { class: "luz", r: 14, cx: op.luz[0], cy: op.luz[1] }));
    return svg;
  }
  function vRecorrido(c) {
    c.append(seccion(T.tabs.recorrido, h("p", { class: "mg-nota", text: T.recorridoIntro }),
      h("div", { class: "mg-rec" }, h("div", { class: "mg-rec-mapa" }, mapa()),
        h("div", {}, h("ol", { class: "mg-tramos" }, D.tramos.map(t => h("li", { class: "n-" + nivel(E.tramos[t.id]) }, h("span", { class: "n", text: L(t.nombre) }), barra(E.tramos[t.id], L(t.nombre)), h("span", { class: "e", text: T.estadoTramo(E.tramos[t.id]) })))),
          h("dl", { class: "mg-datos" }, dato(T.seguridad, Math.round(E.ind.seguridad) + " %", E.ind.seguridad)),
          h("p", { class: "mg-nota" }, `${T.planB}: ${E.banderas["plan-b"] ? T.si : T.no} · ${T.planLluvia}: ${E.banderas["plan-lluvia"] ? T.si : T.no}`),
          h("div", { class: "mg-rapidas" }, botonAccion("revisar-recorrido", null), botonAccion("coordinacion-seguridad", null), botonAccion("plan-lluvia", null), botonAccion("reunion-final", null))))));
  }
  function vGJ(c) {
    const q = E.equipos["grupo-joven"], ps = E.gj.propuestas.map(id => D.grupo_joven.find(g => g.id === id));
    const ocupado = !!E.banderas["gj-semana-" + E.semana];
    const comb = ps.length === 2, sin = comb && (ps[0].sinergia || []).includes(ps[1].id), costeComb = comb ? Math.round((ps[0].coste + ps[1].coste) * 0.8) : 0;
    c.append(seccion(T.tabs.gj, h("p", { class: "mg-nota", text: T.gjIntro }),
      h("dl", { class: "mg-datos fila" }, dato(T.miembros, `${q.miembros} · ${T.objetivo(15)}`, Math.min(100, q.miembros / 15 * 100)), dato(T.preparacion, Math.round(q.preparacion) + " %", q.preparacion), dato(T.carga, Math.round(q.carga) + " %", q.carga, "carga")),
      ocupado ? h("p", { class: "mg-aviso" }, icono("estrella"), T.gjSemana) : null,
      ps.length ? h("ul", { class: "mg-cartas" }, ps.map(p => h("li", { class: "mg-carta" }, h("div", { class: "mg-carta-cab" }, icono("estrella", "grande"), h("div", {}, h("h4", { text: L(p.nombre) }), h("p", { text: L(p.desc) }))),
        h("p", { class: "mg-nota", text: `${T.coste}: ${p.coste} · ${T.duracion(p.semanas)}` }),
        h("div", { class: "mg-carta-acc" }, h("button", { type: "button", class: "mg-acc-b", "data-k": "gj:" + p.id, "aria-disabled": ocupado || p.coste > E.recursos ? "true" : null, onclick: () => gj([p.id]) }, h("span", { class: "n", text: T.aceptar }), h("span", { class: "c" }, icono("rombo"), String(p.coste))),
          h("button", { type: "button", class: "mg-acc-b sec", "data-k": "gja:" + p.id, onclick: () => { E = M.aplazarPropuesta(D, E, p.id); anunciar(T.reg["gj-aplazar"](L(p.nombre))); juego(); } }, h("span", { class: "n", text: T.aplazar })))))) : h("p", { class: "mg-nota", text: T.sinPropuestas }),
      comb ? h("p", { class: "mg-comb" }, h("button", { type: "button", class: "mg-acc-b", "data-k": "gj:comb", "aria-disabled": ocupado || costeComb > E.recursos ? "true" : null, onclick: () => gj(ps.map(p => p.id)) }, h("span", { class: "n", text: T.combinar }), h("span", { class: "c" }, icono("rombo"), String(costeComb))), sin ? h("span", { class: "mg-sinergia" }, icono("estrella"), T.sinergia) : null) : null,
      E.gj.activas.length ? [h("h4", { text: T.enMarcha }), h("ul", { class: "mg-lista" }, E.gj.activas.map(a => h("li", { text: `${nombre("grupo_joven", a.id)} — ${T.termina(a.fin)}` })))] : null,
      E.gj.hechas.length ? [h("h4", { text: T.terminadas }), h("ul", { class: "mg-lista ok" }, E.gj.hechas.map(id => h("li", {}, icono("check"), nombre("grupo_joven", id))))] : null));
  }
  function gj(ids) {
    try { E = M.grupoJoven(D, E, ids); anunciar(T.reg.gj(ids.map(id => nombre("grupo_joven", id)).join(" + "))); focoTras = null; juego(); }
    catch (err) { anunciar(E.banderas["gj-semana-" + E.semana] ? T.gjSemana : T.motivos["sin-recursos"]); }
  }
  function vCalendario(c) {
    c.append(seccion(T.tabs.calendario,
      h("ol", { class: "mg-cal" }, D.temporada.semanas.map(sw => h("li", { class: sw.n === E.semana ? "ahora" : sw.n < E.semana ? "pasada" : "", "aria-current": sw.n === E.semana ? "step" : null },
        h("span", { class: "n", text: "S" + sw.n }), h("div", {}, h("b", { text: `${rango(sw)} · ${L(sw.titulo)}` }), sw.n === E.semana ? h("span", { class: "mg-tipo t-ahora", text: T.ahora }) : null,
          (sw.hitos || []).map(hh => h("p", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), " ", L(hh.texto))))))
        .concat([h("li", { class: "jueves" }, h("span", { class: "n", text: "JS" }), h("div", {}, D.temporada.procesion.map(hh => h("p", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), " ", L(hh.texto))))),
          h("li", { class: "epilogo" }, h("span", { class: "n", text: "+" }), h("div", {}, D.temporada.epilogo.map(hh => h("p", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), " ", L(hh.texto)))))]))));
  }
  function vTablon(c) { c.append(seccion(T.tabs.tablon, tablon())); }

  // ---------- Acontecimientos (diálogo modal) ----------
  function mostrarEvento() {
    if (!E.pendientes.length || document.getElementById("mgDialogo")) return;
    const total = E.pendientes.length, ev = D.eventos.find(x => x.id === E.pendientes[0].id);
    const dlg = h("dialog", { id: "mgDialogo", class: "mg-dlg tipo-" + ev.tipo, "aria-labelledby": "mgEvT", "aria-describedby": "mgEvTx" });
    const cuerpo = h("div", { class: "mg-dlg-c" },
      h("p", { class: "mg-dlg-tipo" }, icono(ev.icono), h("span", { text: `${T.tipoEv[ev.tipo]} · ${T.acontecimiento(1, total)}` })),
      h("h3", { id: "mgEvT", tabindex: "-1", text: L(ev.titulo) }), h("p", { id: "mgEvTx", text: L(ev.texto) }),
      h("ul", { class: "mg-ops" }, ev.opciones.map((o, k) => {
        const c = o.coste || {}, falta = (c.recursos || 0) > E.recursos;
        return h("li", {}, h("button", { type: "button", class: "mg-op", "aria-disabled": falta ? "true" : null, onclick: () => { if (falta) { anunciar(T.sinRecursos); return; } elegir(k); } },
          h("span", { class: "n", text: L(o.texto) }), c.recursos || c.acciones ? h("span", { class: "c" }, c.acciones ? [icono("rayo"), String(c.acciones)] : null, c.recursos ? [icono("rombo"), String(c.recursos)] : null) : null, falta ? h("span", { class: "m", text: T.sinRecursos }) : null));
      })));
    dlg.append(cuerpo);
    dlg.addEventListener("cancel", e => e.preventDefault());   // hay que decidir: Escape no lo cierra sin respuesta
    document.body.append(dlg);
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    dlg.querySelector("h3").focus();
    function elegir(k) {
      E = M.resolverEvento(D, E, k);
      const o = ev.opciones[k];
      cuerpo.replaceChildren(h("p", { class: "mg-dlg-tipo" }, icono(ev.icono), h("span", { text: T.tipoEv[ev.tipo] })), h("h3", { tabindex: "-1", text: L(ev.titulo) }),
        h("p", { class: "mg-dlg-elegida" }, icono("check"), L(o.texto)), h("p", { class: "mg-dlg-res", text: L(o.resultado) }),
        h("p", {}, h("button", { type: "button", class: "btn lleno", onclick: cerrar, text: T.seguir })));
      cuerpo.querySelector("h3").focus();
      anunciar(L(o.resultado));
    }
    function cerrar() { dlg.close && dlg.close(); dlg.remove(); volverFoco = true; juego(); }
  }

  // ---------- Jueves Santo ----------
  let notaJ = null;
  function jueves() {
    const { estado, info } = M.faseJueves(D, E); E = estado;
    const j = E.jueves, fase = M.FASES[j.fase];
    const paso = h("ol", { class: "mg-fases" }, M.FASES.slice(0, 9).map((f, i) => h("li", { class: i < j.fase ? "hecha" : i === j.fase ? "act" : "", "aria-current": i === j.fase ? "step" : null }, h("span", { class: "n", text: String(i + 1) }), h("span", { class: "t", text: T.fases[f] }))));
    const tarjeta = h("div", { class: "mg-jtarjeta" }, h("h3", { tabindex: "-1", text: T.fases[fase] }));
    if (notaJ) { tarjeta.append(h("p", { class: "mg-jnota" }, icono("check"), notaJ)); notaJ = null; }
    tarjeta.append(...detalleFase(info));
    const ops = h("ul", { class: "mg-ops" }, info.opciones.map(op => {
      const [t, d] = op.startsWith("inc-") ? [L(D.jueves.incidencias.find(x => x.id === info.incidencia).opciones[+op.slice(4)].texto), ""] : (T.opJ[op] || [op, ""]);
      return h("li", {}, h("button", { type: "button", class: "mg-op" + (op === "suspender" ? " susp" : ""), onclick: () => decidir(op, t, info) }, h("span", { class: "n", text: t }), d ? h("span", { class: "d", text: d }) : null));
    }));
    tarjeta.append(ops);
    const ver = fase === "procesion" || fase === "regreso" || fase === "seguridad";
    const t = D.tramos[Math.min(j.tramo, D.tramos.length - 1)];
    const luz = fase === "procesion" && t ? t.puntos[0] : null;
    pantalla("mg-jueves", T.jueves, h("p", { class: "mg-intro", text: T.juevesIntro }), paso,
      h("div", { class: "mg-jcuerpo" + (ver ? " con-mapa" : "") }, tarjeta, ver ? h("div", { class: "mg-rec-mapa" }, mapa({ tramo: fase === "procesion" && t ? t.id : null, luz, etiqueta: t ? T.enTramo(L(t.nombre)) : T.recorridoIntro })) : null));
    if (luz && !quieto()) animarLuz(t);
    raiz.querySelector(".mg-jtarjeta h3").focus({ preventScroll: true });
  }
  function animarLuz(t) {
    const c = raiz.querySelector(".mg-mapa .luz"); if (!c) return;
    const pts = t.puntos, largo = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); largo.push(l); tot += l; }
    const ini = performance.now(), dur = 2400;
    const paso = ahora => {
      if (!c.isConnected) return;
      let d = Math.min(1, (ahora - ini) / dur) * tot, i = 0;
      while (i < largo.length && d > largo[i]) d -= largo[i++];
      const a = pts[Math.min(i, pts.length - 1)], b = pts[Math.min(i + 1, pts.length - 1)], f = largo[i] ? d / largo[i] : 0;
      c.setAttribute("cx", a[0] + (b[0] - a[0]) * f); c.setAttribute("cy", a[1] + (b[1] - a[1]) * f);
      if (ahora - ini < dur) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
  function detalleFase(info) {
    const out = [], j = E.jueves;
    switch (info.fase) {
      case "meteo": out.push(h("p", { class: "mg-cielo" }, icono(["lluvia", "fuerte", "llovizna"].includes(info.cielo) ? "lluvia" : info.cielo === "despejado" ? "sol" : "nube", "grande"), h("b", { text: T.cielos[info.cielo] })), h("p", { text: T.probLluvia(info.p) })); break;
      case "llevadores": out.push(h("ul", { class: "mg-lista" }, Object.keys(info.presentes).map(id => { const n = info.presentes[id], o = info.objetivo[id]; return h("li", { class: n >= o ? "ok" : n >= info.minimo[id] ? "" : "mal" }, icono(n >= o ? "check" : "alerta"), h("b", { text: nombre("equipos", id) + ": " }), T.presentes(n, o), ` (${T.minimoSeguro(info.minimo[id])}) · ${T.preparacion}: ${info.preparacion[id]} %`); }))); break;
      case "patrimonio": out.push(info.sinPreparar.length ? h("ul", { class: "mg-lista mal" }, info.sinPreparar.map(id => h("li", {}, icono("alerta"), `${nombre("patrimonio", id)} — ${T.sinPreparar}`))) : h("p", { class: "mg-ok" }, icono("check"), T.todoListo)); break;
      case "bandas": out.push(h("ul", { class: "mg-lista" }, D.bandas.map(b => { const x = E.bandas[b.id]; const sin = !x.confirmada, poca = info.pocaCoordinacion.includes(b.id); return h("li", { class: sin ? "mal" : poca ? "" : "ok" }, icono(sin ? "cruzX" : poca ? "alerta" : "check"), h("b", { text: L(b.nombre) + ": " }), sin ? T.bandasSinConfirmar : `${T.coordinacion} ${Math.round(x.coordinacion)} %${poca ? " · " + T.pocaCoord : ""}`); }))); break;
      case "cortejo": out.push(h("p", { class: info.aprobado ? "mg-ok" : "mg-aviso" }, icono(info.aprobado ? "check" : "alerta"), info.aprobado ? T.ordenOk : T.ordenNo), h("ol", { class: "mg-lista num" }, E.cortejo.orden.map(id => h("li", { text: L(D.cortejo.find(c => c.id === id).nombre) })))); break;
      case "seguridad": out.push(h("ul", { class: "mg-lista" }, D.tramos.map(t => h("li", { class: info.flojos.includes(t.id) ? "mal" : "ok" }, icono(info.flojos.includes(t.id) ? "alerta" : "check"), `${L(t.nombre)}: ${T.estadoTramo(E.tramos[t.id])}`))), h("p", { class: "mg-nota" }, `${T.planB}: ${info.planB ? T.si : T.no} · ${T.planLluvia}: ${info.planLluvia ? T.si : T.no}`)); break;
      case "decision": out.push(h("p", { class: "mg-cielo" }, icono(["lluvia", "fuerte", "llovizna"].includes(info.cielo) ? "lluvia" : info.cielo === "despejado" ? "sol" : "nube", "grande"), h("b", { text: T.cielos[info.cielo] })), h("p", { class: "mg-riesgo n-" + (info.riesgo >= 60 ? "critico" : info.riesgo >= 40 ? "bajo" : info.riesgo >= 25 ? "medio" : "alto"), text: T.riesgo(info.riesgo) }), j.retraso ? h("p", { text: T.retraso(j.retraso) }) : null, h("p", { class: "mg-nota", text: T.juevesIntro })); break;
      case "procesion": {
        if (info.terminado) break;
        const t = D.tramos.find(x => x.id === info.tramo);
        out.push(h("p", { class: "mg-tramo" }, icono("mapa"), h("b", { text: T.enTramo(L(t.nombre)) })));
        if (info.lluvia) out.push(h("p", { class: "mg-aviso" }, icono("lluvia"), T.empiezaLluvia));
        if (info.incidencia) out.push(h("p", { class: "mg-aviso" }, icono("alerta"), L(D.jueves.incidencias.find(x => x.id === info.incidencia).texto)));
        break;
      }
      case "regreso": out.push(h("p", { text: E.jueves.suspendida ? T.suspendidaTxt : T.entradaTxt }), !E.jueves.suspendida && info.llegada ? h("p", {}, T.salida(hora(info.llegada.salida)), " · ", T.llegada(hora(info.llegada.llegada))) : null); break;
    }
    return out;
  }
  function decidir(op, texto, info) {
    try { E = M.decidirJueves(D, E, op); } catch (err) { anunciar(err.message); return; }
    const inc = op.startsWith("inc-") && D.jueves.incidencias.find(x => x.id === info.incidencia);
    notaJ = inc ? `${texto}: ${L(inc.opciones[+op.slice(4)].resultado)}` : texto;
    anunciar(notaJ);
    autoguardar();
    if (E.fase === "fin") informe(); else jueves();
  }

  // ---------- Informe ----------
  function informe() {
    const I = E.informe || M.evaluar(D, E);
    const res = [];
    if (I.suspendida) res.push(I.responsable ? T.resumenResponsable : T.resumenEvitable);
    else if (I.imprudente) res.push(T.resumenImprudente);
    if (!I.suspendida) res.push(I.regresoAnticipado ? T.resumenRegreso : I.corto ? T.resumenCorto : T.resumenSalio);
    if (!I.suspendida && Object.values(I.pasos).filter(Boolean).length === 1) res.push(T.soloUnPaso);
    if (I.llegada) res.push(`${T.salida(hora(I.llegada.salida))} · ${T.llegada(hora(I.llegada.llegada))}`);
    autoguardar();
    pantalla("mg-informe", T.informe,
      h("div", { class: "mg-inf-cab" }, anillo(I.global, 130, T.puntuacion), h("div", {}, h("p", { class: "mg-nivel", text: T.niveles[I.nivel] }), h("p", { class: "mg-nota", text: `${L(dif().nombre)} · ${T.tareasHechas(I.tareas.hechas, I.tareas.total)}` }), res.map(r => h("p", { text: r })))),
      h("section", { class: "mg-sec" }, h("h3", { text: T.puntuacion }), h("ul", { class: "mg-indic" }, Object.entries(I.ind).map(([k, v]) => h("li", { class: "n-" + nivel(v) }, h("span", { class: "t", text: T.indicadores[k] }), barra(v, T.indicadores[k]), h("span", { class: "v", text: v + " %" }))))),
      h("div", { class: "mg-dos" },
        h("section", { class: "mg-sec" }, h("h3", { text: T.decisionesClave }), I.claves.length ? h("ul", { class: "mg-lista" }, I.claves.map(r => { const ev = D.eventos.find(x => x.id === r.id); return h("li", {}, h("b", { text: L(ev.titulo) + ": " }), L(ev.opciones[r.op].texto)); })) : h("p", { class: "mg-nota", text: T.sinClaves })),
        h("section", { class: "mg-sec" }, h("h3", { text: T.recomendaciones }), h("ul", { class: "mg-lista" }, I.recomendaciones.map(k => h("li", {}, icono("estrella"), T.reco[k]))))),
      h("p", { class: "mg-nota", text: T.nota }),
      h("div", { class: "mg-acc" }, h("button", { type: "button", class: "btn lleno", onclick: () => empezar(E.dificultad, ""), text: T.otraTemporada }), h("button", { type: "button", class: "btn", onclick: elegirDificultad, text: T.otraDificultad }), h("button", { type: "button", class: "btn", onclick: exportar, text: T.exportar }), h("a", { class: "btn", href: R + (lang === "gl" ? "gl/" : "") + "juegos/", text: T.volverJuegos })));
  }

  cargar();
})();
