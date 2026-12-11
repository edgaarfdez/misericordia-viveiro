/* Cofradía Manager 2.0 — interfaz: núcleo, partidas guardadas, portada, armazón de departamentos y vistas de la Cuaresma.
 * Las vistas del modo carrera están en manager-ui-carrera.js y la jornada del Jueves Santo en manager-ui-jueves.js
 * (se juntan en un único <script>; este archivo arranca el juego cuando ya están todos cargados).
 *
 * Todo el texto se pinta con textContent (nunca HTML). Una partida importada solo aporta números e identificadores,
 * que el motor valida antes de usarlos. Sin cookies: se guarda en el navegador solo si la persona lo pide.
 */
(function (global) {
  "use strict";
  const M = global.CofradiaManager, K = global.ManagerCarrera, CAL = global.ManagerCalendario;
  const raiz = document.getElementById("manager");
  if (!raiz || !M || !K || !CAL || !global.ManagerTextos || !global.ManagerTextos2) return;
  const lang = document.documentElement.lang === "gl" ? "gl" : "es";
  const T = Object.assign({}, global.ManagerTextos[lang], global.ManagerTextos2[lang]);
  const R = document.documentElement.dataset.raiz || "";
  const aviso = document.getElementById("mgAviso");
  const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const L = x => (x && x[lang]) || "";
  // Cabecera y indicadores del Inicio de la Cuaresma (textos propios de la pantalla)
  const TS = ({
    es: { escudo: "Escudo de la Cofradía", fotoAlt: "Fotografía de la Cofradía", jueves: n => n === 1 ? "Falta 1 día para el Jueves Santo" : `Faltan ${n} días para el Jueves Santo`,
      aniv: n => `Aniversario 2031 en ${n} días`, indicadores: "Indicadores de la Cofradía", acciones: "Puntos de acción", accionesQue: "Lo que te queda esta semana.",
      tesoreria: "Tesorería", tesoreriaQue: "Todos los fondos juntos.", disponible: "Disponible", disponibleQue: "Lo que puedes gastar en funcionamiento esta semana.",
      cofrades: "Cofrades", cofradesQue: "Miembros de la Cofradía.", confianza: "Confianza", confianzaQue: "Relación con otras hermandades, de 0 a 100.",
      prestigio: "Prestigio", prestigioQue: "Reconocimiento de la Cofradía, de 0 a 100.", atencion: "Requiere atención esta semana", sinAtencion: "Esta semana no hay nada urgente.",
      decisionUrgente: "Hay una decisión de temporada que no puede esperar.", avanzar: "Avanzar semana", recientes: "Actividades recientes" },
    gl: { escudo: "Escudo da Cofradía", fotoAlt: "Fotografía da Cofradía", jueves: n => n === 1 ? "Falta 1 día para o Xoves Santo" : `Faltan ${n} días para o Xoves Santo`,
      aniv: n => `Aniversario 2031 en ${n} días`, indicadores: "Indicadores da Cofradía", acciones: "Puntos de acción", accionesQue: "O que che queda esta semana.",
      tesoreria: "Tesouraría", tesoreriaQue: "Todos os fondos xuntos.", disponible: "Dispoñible", disponibleQue: "O que podes gastar en funcionamento esta semana.",
      cofrades: "Cofrades", cofradesQue: "Membros da Cofradía.", confianza: "Confianza", confianzaQue: "Relación con outras irmandades, de 0 a 100.",
      prestigio: "Prestixio", prestigioQue: "Recoñecemento da Cofradía, de 0 a 100.", atencion: "Require atención esta semana", sinAtencion: "Esta semana non hai nada urgente.",
      decisionUrgente: "Hai unha decisión de temporada que non pode esperar.", avanzar: "Avanzar semana", recientes: "Actividades recentes" }
  })[lang];
  const U = global.ManagerUI = { M, K, CAL, T, R, L, lang, raiz, quieto, vistas: {}, est: { D: null, C: null, S: null, dep: "inicio", primera: true, focoTras: null, volverFoco: false, filtro: "pendientes", vistosDep: {} } };
  const st = U.est;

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
    for (const x of hijos.flat(9)) if (x != null && x !== false) el.append(x instanceof Node ? x : document.createTextNode(String(x)));
    return el;
  }
  const ICONOS = {
    cartera: "M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3M3 7.5v10A2.5 2.5 0 0 0 5.5 20H20V8H5.5A2.5 2.5 0 0 1 3 7.5zM16 14h2",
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
    nube: "M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z", lluvia: "M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 5.5 4.3 4.3 0 0 0 7 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3", sol: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8",
    mapa: "M3 6l6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5-6 2.5zM9 3.5v14.5M15 6v14.5", tablon: "M4 4h16v16H4zM8 8h8M8 12h8M8 16h5", calendario: "M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4",
    rayo: "M13 2.5L5 13.5h6l-1 8 8-11h-6z", billete: "M3 6h18v12H3zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM6.5 9.5v.01M17.5 14.5v.01", panel: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z", subir: "M12 5l-6 7h4v7h4v-7h4z", bajar: "M12 19l6-7h-4V5h-4v7H6z", check: "M5 12.5l4.5 4.5L19 7.5", cruzX: "M6 6l12 12M18 6L6 18", candado: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
    bandeja: "M3 13l3-8h12l3 8v6H3zM3 13h5l1.5 2.5h5L16 13h5", grafica: "M4 20V4M4 20h16M7 15l4-4 3 3 5-6", moneda: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 9.5h6M9 14.5h6M12 7v10", bandera: "M5 21V4M5 4h11l-2 4 2 4H5", libro: "M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 1h13", viento: "M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7", menu: "M4 6h16M4 12h16M4 18h16", info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01", flecha: "M5 12h14M13 6l6 6-6 6"
  };
  const icono = (n, c) => s("svg", { class: "mg-ic " + (c || ""), viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, s("path", { d: ICONOS[n] || ICONOS.tablon }));
  function anunciar(t) { if (!aviso) return; aviso.textContent = ""; setTimeout(() => { aviso.textContent = t; }, 40); }
  // Notificaciones dentro del juego: breves, sin bloquear, y también en la región de estado
  function notificar(t, tipo) {
    anunciar(t);
    let z = document.getElementById("mgToasts"); if (!z) { z = h("div", { id: "mgToasts", class: "mg-toasts", "aria-hidden": "true" }); document.body.append(z); }
    const n = h("p", { class: "mg-toast " + (tipo || "") }, icono(tipo === "mal" ? "alerta" : "check"), t); z.append(n);
    setTimeout(() => n.classList.add("fuera"), 3200); setTimeout(() => n.remove(), 3800);
  }
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const nivel = v => v >= 75 ? "alto" : v >= 50 ? "medio" : v >= 30 ? "bajo" : "critico";
  const barra = (v, etiqueta, clase) => h("span", { class: "mg-barra " + (clase || ""), role: "meter", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(v)), "aria-label": etiqueta }, h("span", { class: "rel" }, (() => { const x = h("span"); x.style.width = lim(v, 0, 100) + "%"; return x; })()));
  function anillo(v, tam, etiqueta) {
    const r = 42, c = 2 * Math.PI * r;
    return s("svg", { class: "mg-anillo " + nivel(v), viewBox: "0 0 100 100", width: tam, height: tam, role: "img", "aria-label": `${etiqueta}: ${Math.round(v)}` },
      s("circle", { cx: 50, cy: 50, r, class: "fondo" }), s("circle", { cx: 50, cy: 50, r, class: "valor", "stroke-dasharray": `${(c * lim(v, 0, 100) / 100).toFixed(1)} ${c.toFixed(1)}`, transform: "rotate(-90 50 50)" }),
      s("text", { x: 50, y: 57, "text-anchor": "middle", class: "num" }, String(Math.round(v))));
  }
  const dato = (t, v, pct, clase) => h("div", { class: "mg-dato " + (clase || "") }, h("dt", { text: t }), h("dd", {}, h("span", { class: "v", text: v }), pct == null ? null : barra(pct, t, clase)));
  function seccion(titulo, ...cont) { return h("section", { class: "mg-sec" }, h("h3", { tabindex: "-1", text: titulo }), cont); }
  const MESES = { es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"], gl: ["xan", "feb", "mar", "abr", "mai", "xuñ", "xul", "ago", "set", "out", "nov", "dec"] };
  const corta = iso => { const [, m, dd] = iso.split("-").map(Number); return `${dd} ${MESES[lang][m - 1]}`; };
  const rango = (a, b) => { const ma = Number(a.slice(5, 7)), mb = Number(b.slice(5, 7)); return ma === mb ? `${Number(a.slice(8))}–${corta(b)}` : `${corta(a)} – ${corta(b)}`; };
  const hora = min => `${String(Math.floor((((min % 1440) + 1440) % 1440) / 60)).padStart(2, "0")}:${String(((min % 60) + 60) % 60).padStart(2, "0")}`;
  // prioridad: la foto que se ve nada más abrir (portada); el resto, diferida
  const foto = (ruta, alt, clase, sizes, prioridad) => {
    const f = st.D && st.D.fotos && st.D.fotos[ruta], base = ruta.replace(/\.\w+$/, "");
    return h("picture", { class: clase }, f ? h("source", { type: "image/webp", srcset: f[2].map(w => `${R}img/v/${base}-${w}.webp ${w}w`).join(", "), sizes: sizes || "(max-width: 700px) 92vw, 520px" }) : null,
      h("img", { src: R + "img/" + ruta, alt: alt || "", loading: prioridad ? "eager" : "lazy", fetchpriority: prioridad ? "high" : null, decoding: "async", width: f ? f[0] : null, height: f ? f[1] : null }));
  };
  Object.assign(U, { h, s, icono, anunciar, notificar, lim, nivel, barra, anillo, dato, seccion, corta, rango, hora, foto, ICONOS });

  // ---------- Partidas guardadas (solo si se pide) ----------
  const CLAVE1 = "misericordia-manager-v1", CLAVE2 = "misericordia-manager-v2";
  const almacen = {
    leer() { try { const x = JSON.parse(localStorage.getItem(CLAVE2) || "null"); if (!x) return { ranuras: [null, null, null], auto: false }; if (!x || typeof x !== "object" || !Array.isArray(x.ranuras) || x.ranuras.length !== 3) throw new Error("dañado");
        // Cada ranura: vacía o con su resumen (solo valores conocidos) y el texto de la partida, que se valida al cargarla
        const bien = r => r === null || (r && typeof r === "object" && typeof r.texto === "string" && r.texto.length <= 700000 && ["carrera", "temporada"].includes(r.modo) && Number.isInteger(r.anio) && r.anio >= 2027 && r.anio <= 2031 && Object.prototype.hasOwnProperty.call(T.etapas, r.etapa) && /^\d{4}-\d{2}-\d{2}$/.test(r.guardada));
        if (!x.ranuras.every(bien)) throw new Error("dañado");
        return { ranuras: x.ranuras, auto: x.auto === true }; } catch (e) { return { ranuras: [null, null, null], auto: false, danado: true }; } },
    escribir(x) { try { localStorage.setItem(CLAVE2, JSON.stringify({ ranuras: x.ranuras, auto: !!x.auto })); return true; } catch (e) { return false; } },
    guardar(k) { const x = this.leer(); if (x.danado) return false; x.ranuras[k] = { guardada: new Date().toISOString().slice(0, 10), modo: st.S.modo, anio: st.S.anio, etapa: st.S.etapa, texto: K.exportar(st.S) }; return this.escribir(x); },
    borrar(k) { const x = this.leer(); x.ranuras[k] = null; return this.escribir(x); },
    v1() { try { return localStorage.getItem(CLAVE1); } catch (e) { return null; } },
    crudo() { try { return localStorage.getItem(CLAVE2); } catch (e) { return null; } },
    borrarTodo() { try { localStorage.removeItem(CLAVE2); } catch (e) { /* nada */ } }
  };
  U.almacen = almacen;
  const autoguardar = () => { const x = almacen.leer(); if (x.auto && st.S) almacen.guardar(0); };
  U.autoguardar = autoguardar;
  function descargar(texto, nombre) {
    const blob = new Blob([texto], { type: "application/json" }), url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: nombre }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  U.descargar = descargar;
  const exportar = () => descargar(K.exportar(st.S), `cofradia-manager-${st.S.modo}-${st.S.anio}-${st.S.etapa}.json`);
  U.exportar = exportar;

  // ---------- Carga (datos de temporada al abrir; los de carrera, solo al elegir o continuar partida) ----------
  function cargar() {
    raiz.replaceChildren(h("p", { class: "mg-carga", role: "status" }, h("span", { class: "mg-giro", "aria-hidden": "true" }), T.cargando));
    fetch(R + "juegos/cofradia-manager/datos.json", { credentials: "same-origin", cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(dd => { const err = M.validarDatos(dd); if (err.length) throw new Error(err[0]); st.D = dd; portada(); })
      .catch(() => raiz.replaceChildren(h("div", { class: "mg-error", role: "alert" }, h("p", { text: T.errorCarga }), h("button", { type: "button", class: "btn lleno", onclick: cargar, text: T.reintentar }))));
  }
  let pidiendoC = null;
  function asegurarC() {
    if (st.C) return Promise.resolve(st.C);
    if (pidiendoC) return pidiendoC;
    pidiendoC = fetch(R + "juegos/cofradia-manager/carrera.json", { credentials: "same-origin", cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(c => { const err = K.validarCarrera(st.D, c); if (err.length) throw new Error(err[0]); st.C = c; return c; })
      .finally(() => { pidiendoC = null; });
    return pidiendoC;
  }
  U.asegurarC = asegurarC;
  function pantalla(clase, titulo, ...contenido) {
    const h2 = h("h2", { class: "mg-tit", tabindex: "-1", text: titulo });
    raiz.replaceChildren(h("div", { class: "mg-pant " + clase }, h2, contenido));
    if (!st.primera) { h2.focus({ preventScroll: true }); raiz.scrollIntoView({ block: "start", behavior: quieto() ? "auto" : "smooth" }); }
    st.primera = false;
    return h2;
  }
  U.pantalla = pantalla;

  // ---------- Portada ----------
  let v1Oculto = false;
  function portada() {
    const g = almacen.leer(), v1 = almacen.v1();
    const imp = h("input", { type: "file", accept: "application/json,.json", id: "mgImport", class: "u-sr", onchange: e => importar(e.target) });
    pantalla("mg-portada", T.titulo,
      h("div", { class: "mg-hero" }, foto("galeria/ecce-homo-noche.jpg", "", "mg-hero-foto", "(max-width: 900px) 100vw, 1180px"),
        h("div", { class: "mg-hero-tx" }, h("p", { class: "mg-sub", text: T.subtitulo2 }), h("p", { class: "mg-intro", text: T.intro2 }),
          h("div", { class: "mg-acc" },
            h("button", { type: "button", class: "btn lleno", onclick: elegir, text: T.nuevaPartida }),
            g.ranuras.some(Boolean) ? h("button", { type: "button", class: "btn", onclick: () => { const x = raiz.querySelector(".mg-ranuras h3"); if (x) x.focus(); }, text: T.continuarPartida }) : null,
            h("label", { class: "btn", for: "mgImport", tabindex: "0", onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); imp.click(); } } }, T.importarCarrera), imp))),
      v1 && !v1Oculto ? h("section", { class: "mg-sec mg-v1", "aria-labelledby": "mgV1T" }, h("h3", { id: "mgV1T", text: T.v1Titulo }), h("p", { text: T.v1Texto }),
        h("div", { class: "mg-acc" }, h("button", { type: "button", class: "btn lleno", onclick: () => abrirTexto(v1), text: T.v1Migrar }), h("button", { type: "button", class: "btn", onclick: () => descargar(v1, "cofradia-manager-v1.json"), text: T.v1Exportar }), h("button", { type: "button", class: "btn", onclick: () => { v1Oculto = true; portada(); }, text: T.v1Dejar }))) : null,
      g.danado ? h("section", { class: "mg-sec mg-v1", role: "alert" }, h("p", { text: T.archivoDanado }), h("div", { class: "mg-acc" }, h("button", { type: "button", class: "btn", onclick: () => descargar(almacen.crudo() || "", "cofradia-manager-danada.json"), text: T.exportarOriginal }), botonBorrarTodo())) : null,
      g.ranuras.some(Boolean) ? ranurasUI(g, true) : null,
      h("p", { class: "mg-nota", text: T.aviso }),
      h("details", { class: "mg-reglas" }, h("summary", { text: T.guia }), guiaContenido()),
      h("p", { class: "mg-nota", text: T.guardarAyuda2 }), h("p", { class: "mg-nota", text: T.sinSonido }));
  }
  U.portada = portada;
  function guiaContenido() {
    const G = T.guiaManual, neg = s => s.split(/\*\*(.+?)\*\*/).map((p, i) => i % 2 ? h("b", { text: p }) : p);
    const bloque = (t, hijo) => h("section", { class: "mgg-guia-bloque" }, h("h4", {}, h("span", { text: t })), hijo);
    return h("div", { class: "mg-guia" },
      h("header", { class: "mgg-guia-cab" }, icono("libro", "grande"), h("div", {}, h("h3", { class: "mgg-guia-tit", text: G.titulo }), h("p", { class: "mgg-guia-intro", text: G.intro }))),
      bloque(G.primera.titulo, h("ol", { class: "mgg-guia-pasos" }, G.primera.pasos.map(p => h("li", {}, h("b", { text: p.t }), h("p", {}, neg(p.x)))))),
      bloque(G.tiempo.titulo, h("ol", { class: "mgg-linea" }, G.tiempo.etapas.map(e => h("li", {}, h("span", { class: "mgg-linea-ic" }, icono(e.i)), h("b", { text: e.t }), h("p", { text: e.x }))))),
      h("div", { class: "mgg-guia-fichas" }, G.fichas.map(f => h("article", { class: "mgg-ficha" }, h("h4", {}, icono(f.icono), h("span", { text: f.t })), h("ul", {}, f.ideas.map(i => h("li", {}, neg(i)))), f.ejemplo ? h("p", { class: "mgg-ejemplo" }, neg(f.ejemplo)) : null, f.detalle ? h("details", { class: "mgg-detalle" }, h("summary", { text: G.masDetalle }), f.detalle.map(([a, b]) => h("p", {}, h("b", { text: a + ": " }), neg(b)))) : null))),
      bloque(G.guardar.titulo, h("ul", { class: "mgg-guia-lista" }, G.guardar.ideas.map(i => h("li", {}, neg(i))))),
      bloque(G.palabras.titulo, h("dl", { class: "mgg-palabras" }, G.palabras.lista.map(([a, b]) => [h("dt", { text: a }), h("dd", { text: b })]))));
  }
  U.guiaContenido = guiaContenido;
  // Borrar pide confirmación con botones propios (no se usan los diálogos del navegador)
  function confirmacion(etiqueta, pregunta, alConfirmar, k) {
    const cont = h("span", { class: "mg-borrar" });
    const b = h("button", { type: "button", class: "btn", "data-k": k, onclick: () => {
      cont.replaceChildren(h("span", { class: "mg-conf", role: "group", "aria-label": pregunta }, h("span", { text: pregunta }),
        h("button", { type: "button", class: "btn lleno", onclick: alConfirmar, text: T.si }), h("button", { type: "button", class: "btn", onclick: () => { cont.replaceChildren(b); b.focus(); }, text: T.no })));
      cont.querySelector("button").focus();
    }, text: etiqueta });
    cont.append(b); return cont;
  }
  const botonBorrarTodo = () => confirmacion(T.borrarRanura, T.confirmarBorrar, () => { almacen.borrarTodo(); portada(); }, "borrar-todo");
  function ranurasUI(g, cargarModo) {
    return h("section", { class: "mg-sec mg-ranuras" }, h("h3", { tabindex: "-1", text: T.ranuras }),
      h("ol", { class: "mg-ranuras-l" }, g.ranuras.map((r, k) => h("li", { class: r ? "llena" : "vacia" },
        h("b", { text: T.ranura(k + 1) }),
        h("span", { class: "d", text: r ? T.resumenRanura(r.modo === "carrera" ? T.modos.carrera[0] : T.modos.temporada[0], r.anio, T.etapas[r.etapa] || "", r.guardada) : T.ranuraVacia }),
        h("span", { class: "mg-acc" },
          cargarModo && r ? h("button", { type: "button", class: "btn lleno", "data-k": "cargar:" + k, onclick: () => abrirTexto(r.texto), text: T.cargar }) : null,
          !cargarModo && st.S ? h("button", { type: "button", class: "btn", "data-k": "guardar:" + k, onclick: () => { if (almacen.guardar(k)) notificar(T.guardadaEn(k + 1)); st.focoTras = "guardar:" + k; U.pintar(); }, text: T.guardarEn(k + 1) }) : null,
          r ? confirmacion(T.borrarRanura, T.confirmarBorrar, () => { almacen.borrar(k); anunciar(T.borrada); if (st.S && ["semanas", "post"].includes(st.S.etapa)) U.pintar(); else portada(); }, "borrar:" + k) : null)))));
  }
  U.ranurasUI = ranurasUI;
  function abrirTexto(texto) {
    asegurarC().then(() => {
      try { const r = K.importar(st.D, st.C, texto); st.S = r.carrera; st.dep = "inicio"; if (r.migrada) notificar(T.migrada); abrir(); }
      catch (err) { notificar(T.importError(err.message), "mal"); }
    }).catch(() => notificar(T.errorCarrera, "mal"));
  }
  function importar(input) {
    const f = input.files && input.files[0]; if (!f) return;
    if (f.size > 700000) { notificar(T.importError("archivo demasiado grande"), "mal"); return; }
    const lector = new FileReader();
    lector.onload = () => asegurarC().then(() => {
      try { const r = K.importar(st.D, st.C, String(lector.result)); st.S = r.carrera; st.dep = "inicio"; notificar(r.migrada ? T.migrada : T.importada); abrir(); }
      catch (err) { const p = raiz.querySelector(".mg-nota"); if (p) p.after(h("p", { class: "mg-error-txt", role: "alert", text: T.importError(err.message) })); anunciar(T.importError(err.message)); }
    }).catch(() => notificar(T.errorCarrera, "mal"));
    lector.readAsText(f);
  }

  // ---------- Elegir partida ----------
  function elegir() {
    let modo = "carrera", dific = "experimentado", esc = "normal", anio = 2027;
    const sem = h("input", { type: "text", id: "mgSemilla", inputmode: "numeric", autocomplete: "off", maxlength: "10", pattern: "[0-9]*" });
    const radio = (grupo, id, txt, desc, marcado, on) => h("label", { class: "mg-opcion" + (marcado ? " sel" : "") }, h("input", { type: "radio", name: grupo, value: String(id), checked: marcado, onchange: e => { on(id); e.target.closest(".mg-opciones").querySelectorAll(".mg-opcion").forEach(x => x.classList.toggle("sel", x.contains(e.target))); refrescar(); } }), h("b", { text: txt }), desc ? h("span", { text: desc }) : null);
    const anios = h("fieldset", { class: "mg-campo-g", hidden: true }, h("legend", { text: T.elegirAnio }), h("div", { class: "mg-opciones fila" }, K.ANIOS.map(y => radio("mgAnio", y, String(y), null, y === 2027, v => { anio = v; }))));
    const boton = h("button", { type: "button", class: "btn lleno mg-empezar", onclick: () => empezar() });
    function refrescar() { anios.hidden = modo !== "temporada"; boton.textContent = modo === "carrera" ? T.empezarCarrera : T.empezarTemporada; }
    pantalla("mg-elegir", T.elegirModo,
      h("fieldset", { class: "mg-campo-g" }, h("legend", { class: "u-sr", text: T.elegirModo }), h("div", { class: "mg-opciones grande" }, ["carrera", "temporada"].map(m => radio("mgModo", m, T.modos[m][0], T.modos[m][1], m === modo, v => { modo = v; })))),
      h("fieldset", { class: "mg-campo-g" }, h("legend", { text: T.eligeDificultad }), h("div", { class: "mg-opciones" }, st.D.dificultades.map(x => radio("mgDif", x.id, L(x.nombre), L(x.desc), x.id === dific, v => { dific = v; })))),
      anios,
      h("p", { class: "mg-campo" }, h("label", { for: "mgSemilla", text: T.semilla }), sem),
      h("p", { class: "mg-acc" }, boton, h("button", { type: "button", class: "btn", onclick: portada, text: T.menuJuego })));
    asegurarC().catch(() => notificar(T.errorCarrera, "mal"));
    refrescar();
    function empezar() {
      const n = /^\d{1,10}$/.test(sem.value || "") ? Number(sem.value) % 4294967296 : null;
      asegurarC().then(() => {
        st.S = K.nuevaCarrera(st.D, st.C, { dificultad: dific, semilla: n, escenario: esc, modo, anio });
        st.dep = "inicio"; st.vistosDep = {};
        abrir();
        if (modo === "carrera" && U.tutorial) U.tutorial();
      }).catch(() => notificar(T.errorCarrera, "mal"));
    }
  }
  U.elegir = elegir;

  // ---------- Despacho por etapa ----------
  function abrir() {
    const e = st.S.etapa;
    if (e === "plan") return U.vPlan();
    if (e === "semanas" || e === "post") return pintar();
    if (e === "jueves") return U.jueves();
    if (e === "informe") return U.informeTemporada();
    if (e === "balance") return U.vBalance();
    if (e === "aniversario") return U.vAniversario();
    if (e === "fin") return st.S.modo === "carrera" ? U.vMemoria() : U.informeTemporada();
  }
  U.abrir = abrir;
  // Aplica una operación del motor y vuelve a pintar; los motivos de error se anuncian
  function hacer(fn, msg, k) {
    try { st.S = fn(st.S); } catch (err) { const m = (err.message || "").replace(/^no se puede(?: iniciar)?: /, ""); notificar(T.motivosC[m] || T.motivos[m] || m, "mal"); return false; }
    if (msg) notificar(msg);
    st.focoTras = k || null;
    if (["semanas", "post"].includes(st.S.etapa)) pintar(); else abrir();
    return true;
  }
  U.hacer = hacer;
  const d = () => K.datos(st.D, st.C, st.S);
  U.d = d;
  const dif = () => st.D.dificultades.find(x => x.id === st.S.dificultad);
  U.dif = dif;

  // ---------- Armazón: cabecera, departamentos y fin de turno ----------
  const DEPTOS = ["inicio", "bandeja", "calendario", "hermandad", "equipos", "patrimonio", "bandas", "recursos", "procesion", "gj", "p2031", "estadisticas", "archivo"];
  const GRUPOS = { gestion: ["inicio", "bandeja", "calendario", "recursos"], personas: ["hermandad", "equipos", "gj", "bandas"], patrimonio: ["patrimonio", "procesion"], futuro: ["p2031", "estadisticas", "archivo"] };
  const ICDEP = { inicio: "panel", bandeja: "bandeja", calendario: "calendario", hermandad: "asamblea", equipos: "personas", patrimonio: "trono", bandas: "musica", recursos: "moneda", procesion: "cruz", gj: "estrella", p2031: "bandera", estadisticas: "grafica", archivo: "libro" };
  const deptosVisibles = () => st.S.modo === "carrera" ? DEPTOS : ["inicio", "calendario", "equipos", "patrimonio", "bandas", "procesion", "gj"];
  const pendientesBandeja = () => st.S.bandeja.filter(m => m.tipo === "decision" && !["resuelto", "caducado"].includes(m.estado)).length + (st.S.temporada && st.S.etapa === "semanas" ? st.S.temporada.pendientes.length : 0);
  U.pendientesBandeja = pendientesBandeja;
  function fechaActual() {
    const S = st.S;
    if (S.etapa === "semanas") { const sm = d().temporada.semanas[S.temporada.semana - 1]; return { desde: sm.inicio, texto: `${rango(sm.inicio, sm.fin)} · ${L(sm.titulo)}`, titulo: T.semana(S.temporada.semana, d().temporada.semanas.length) }; }
    if (S.etapa === "post") { const t = CAL.turnosDe(st.C, S.anio)[S.turno]; return { desde: t.desde, texto: rango(t.desde, t.hasta), titulo: L(t.nombre) }; }
    return { desde: `${S.anio}-01-01`, texto: "", titulo: T.etapas[S.etapa] };
  }
  U.fechaActual = fechaActual;
  function hud() {
    const S = st.S, f = fechaActual(), sem = S.etapa === "semanas";
    const proxJueves = sem ? d().temporada.jueves : CAL.liturgicas(S.anio + (S.etapa === "post" ? 1 : 0)).jueves;
    const accTot = sem ? dif().acciones : st.C.acciones_turno[S.dificultad], acc = sem ? S.temporada.acciones : S.acciones;
    const pips = h("span", { class: "mg-pips", role: "img", "aria-label": T.accionesTurno(acc, accTot) }, Array.from({ length: Math.max(accTot, acc) }, (_, i) => h("span", { class: i < acc ? "on" : "" })));
    const fondos = sem ? S.temporada.recursos : Math.round(S.economia.fondos.funcionamiento);
    const pend = pendientesBandeja();
    const R0 = sem ? M.resumen(d(), S.temporada) : null;
    return h("header", { class: "mg-hud" },
      h("div", { class: "mg-hud-fecha" }, h("span", { class: "mg-etapa", text: `${T.temporadaN(S.anio)} · ${T.etapas[S.etapa]}` }), h("b", { tabindex: "-1", class: sem ? "u-sr" : "", text: f.titulo }), h("span", { text: f.texto })),
      h("div", { class: "mg-hud-cuenta" }, h("span", {}, icono("reloj"), T.diasSS(CAL.dias(f.desde, proxJueves))),
        S.modo === "carrera" ? h("span", {}, icono("corona"), T.diasAniv(CAL.dias(f.desde, "2031-04-22"))) : null),
      h("div", { class: "mg-hud-dato" }, h("span", { class: "et" }, icono("rayo"), T.acciones), pips),
      h("div", { class: "mg-hud-dato", title: T.recursosAyuda }, h("span", { class: "et" }, icono("billete"), sem ? T.recursos : T.fondos.funcionamiento[0]), h("b", { class: fondos < 6 ? "mg-rojo" : "", text: `${fondos} €` }), h("span", { class: "u-sr", text: ". " + T.recursosAyuda })),
      R0 ? h("div", { class: "mg-hud-prep" }, anillo(R0.general, 50, T.preparacion), h("span", { text: T.preparacion })) : null,
      S.modo === "carrera" ? h("button", { type: "button", class: "mg-hud-bandeja" + (pend ? " hay" : ""), onclick: () => irDep("bandeja"), "aria-label": `${T.deptos.bandeja}: ${T.decisionesPendientes(pend)}` }, icono("bandeja"), pend ? h("span", { class: "n", text: String(pend) }) : null) : null);
  }
  function nav() {
    const vis = deptosVisibles(), pend = pendientesBandeja();
    const lista = h("ul", {}, vis.map(k => h("li", {}, h("button", { type: "button", class: "mg-dep", "data-dep": k, "aria-current": k === st.dep ? "page" : null, onclick: () => irDep(k) }, icono(ICDEP[k]), h("span", { text: T.deptos[k] }), k === "bandeja" && pend ? h("span", { class: "mg-insignia", "aria-hidden": "true", text: String(pend) }) : null))));
    const sel = h("select", { id: "mgDepSel", class: "mg-dep-sel", onchange: e => irDep(e.target.value) }, Object.entries(GRUPOS).map(([g, ks]) => { const v = ks.filter(k => vis.includes(k)); return v.length ? h("optgroup", { label: T.grupos[g] }, v.map(k => h("option", { value: k, selected: k === st.dep }, T.deptos[k] + (k === "bandeja" && pend ? ` (${pend})` : "")))) : null; }));
    return h("nav", { class: "mg-nav", "aria-label": T.menuDeptos }, h("p", { class: "mg-nav-movil" }, h("label", { for: "mgDepSel", text: T.irA }), sel), lista);
  }
  function irDep(k) { st.dep = k; pintar(); const t = raiz.querySelector(".mg-vista h3"); if (t) t.focus({ preventScroll: false }); }
  U.irDep = irDep;
  function finTurno() {
    const S = st.S, sem = S.etapa === "semanas";
    const quedan = sem ? S.temporada.acciones : S.acciones;
    const ultima = sem && S.temporada.semana >= d().temporada.semanas.length;
    const lbl = sem ? (ultima ? T.irJueves : TS.avanzar) : T.terminarTurno(L(CAL.turnosDe(st.C, S.anio)[S.turno].nombre));
    return h("div", { class: "mg-fin-sem" }, h("button", { type: "button", class: "btn lleno mg-terminar", onclick: terminar }, icono("calendario"), lbl), menuPartida());
    function terminar() {
      if (quedan > 0 && !raiz.querySelector(".mg-confirma")) {
        const c = h("div", { class: "mg-confirma", role: "alertdialog", "aria-labelledby": "mgConfT" }, h("p", { id: "mgConfT", text: sem ? T.seguroTerminar(quedan) : T.finTurnoSeguro(quedan) }),
          h("p", { class: "mg-acc" }, h("button", { type: "button", class: "btn lleno", onclick: () => { c.remove(); pasar(); }, text: T.siTerminar }), h("button", { type: "button", class: "btn", onclick: () => { c.remove(); raiz.querySelector(".mg-terminar").focus(); }, text: T.noSeguir })));
        raiz.querySelector(".mg-fin-sem").prepend(c); c.querySelector("button").focus(); return;
      }
      pasar();
    }
    function pasar() {
      const antes = st.S.nMsg;
      try { st.S = sem ? K.terminarSemana(st.D, st.C, st.S) : K.terminarTurno(st.D, st.C, st.S); } catch (err) { notificar(err.message, "mal"); return; }
      autoguardar();
      const nuevos = st.S.bandeja.filter(m => m.n > antes && m.tipo === "decision").length;
      if (["semanas", "post"].includes(st.S.etapa)) {
        st.dep = "inicio"; pintar();
        const t = raiz.querySelector(".mg-hud-fecha b"); if (t && !(st.S.temporada && st.S.temporada.pendientes.length)) t.focus();
        anunciar(fechaActual().titulo + (nuevos ? ". " + T.decisionesPendientes(nuevos) : ""));
      } else abrir();
    }
  }
  function menuPartida() {
    const g = almacen.leer();
    const auto = h("input", { type: "checkbox", id: "mgAuto", checked: !!g.auto, onchange: e => { const x = almacen.leer(); x.auto = e.target.checked; almacen.escribir(x); if (x.auto) { almacen.guardar(0); notificar(T.guardadaEn(1)); } } });
    return h("details", { class: "mg-partida", open: !!st.menuAbierto, ontoggle: e => { st.menuAbierto = e.currentTarget.open; } }, h("summary", { text: T.partida2 }),
      h("div", { class: "mg-partida-c" }, ranurasUI(g, false),
        h("p", { class: "mg-check" }, auto, h("label", { for: "mgAuto", text: T.autoRanura })),
        h("button", { type: "button", class: "btn", onclick: exportar, text: T.exportarCarrera }),
        h("button", { type: "button", class: "btn", onclick: () => { if (U.guiaDialogo) U.guiaDialogo(); }, text: T.guia }),
        h("button", { type: "button", class: "btn", onclick: () => { st.primera = false; portada(); }, text: T.salirMenu }),
        h("p", { class: "mg-nota", text: T.guardarAyuda2 })));
  }
  U.menuPartida = menuPartida;
  function pintar() {
    const S = st.S;
    if (!["semanas", "post"].includes(S.etapa)) return abrir();
    if (!deptosVisibles().includes(st.dep)) st.dep = "inicio";
    const cuerpo = h("div", { class: "mg-vista", id: "mgVista" });
    if (T.consejosDepto[st.dep] && !st.vistosDep[st.dep] && S.modo === "carrera" && dif().id !== "mayor")
      cuerpo.append(h("p", { class: "mg-consejo", role: "note" }, icono("info"), h("span", { text: T.consejosDepto[st.dep] }), h("button", { type: "button", class: "mg-x", "aria-label": T.entendido, onclick: e => { st.vistosDep[st.dep] = true; e.currentTarget.closest(".mg-consejo").remove(); const t = raiz.querySelector(".mg-vista h3"); if (t) t.focus(); } }, icono("cruzX"))));
    (U.vistas[st.dep] || U.vistas.inicio)(cuerpo);
    const ae = document.activeElement, sel = ae && ae.dataset ? ae.dataset.k : null, enJuego = st.volverFoco || !!(ae && raiz.contains(ae)); st.volverFoco = false;
    raiz.replaceChildren(h("div", { class: "mg-pant mg-juego" }, h("h2", { class: "u-sr", tabindex: "-1", text: `${T.titulo} · ${T.temporadaN(S.anio)} · ${fechaActual().titulo}` }), hud(), h("div", { class: "mg-cuerpo" }, nav(), cuerpo), finTurno()));
    st.primera = false;
    const k = st.focoTras || sel; st.focoTras = null;
    if (!k && enJuego) { const t = raiz.querySelector(".mg-vista h3"); if (t) t.focus({ preventScroll: true }); }
    if (k) { let x = raiz.querySelector(`[data-k="${CSS.escape(k)}"]`); if (x && x.disabled) x = x.parentNode.querySelector("button:not([disabled])"); if (x) x.focus({ preventScroll: true }); else { const t = raiz.querySelector(".mg-vista h3"); if (t) t.focus({ preventScroll: true }); } }
    if (S.etapa === "semanas" && S.temporada.pendientes.length) setTimeout(mostrarEvento, 30);
  }
  U.pintar = pintar;

  // ---------- Botones de acción ----------
  // Temporada (motor de temporada): aria-disabled para que siga siendo enfocable y se lea el motivo
  function botonAccion(id, obj, etiqueta, clase) {
    const e = st.S.temporada, a = st.D.acciones.find(x => x.id === id), motivo = M.impedimento(d(), e, a, obj == null ? null : obj);
    const c = a.coste || {}, ca = c.acciones == null ? 1 : c.acciones;
    let rec = c.recursos || 0;
    if (id === "mantenimiento") rec += (st.D.patrimonio.find(p => p.id === obj) || {}).coste_mant || 0;
    const k = id + ":" + (obj || "");
    const b = h("button", { type: "button", class: "mg-acc-b " + (clase || ""), "data-k": k, "aria-disabled": motivo ? "true" : null, onclick: () => { if (motivo) { anunciar(T.motivos[motivo] || ""); return; } hacerTemporada(id, obj, etiqueta || L(a.nombre)); } },
      h("span", { class: "n", text: etiqueta || L(a.nombre) }),
      h("span", { class: "c" }, ca ? [icono("rayo"), T.costeAcc(ca)] : null, rec ? [icono("billete"), `${rec} €`] : null),
      motivo && T.motivos[motivo] ? h("span", { class: "m", text: motivo === "sin-acciones" && T.sinPuntos ? T.sinPuntos(ca, e.acciones) : T.motivos[motivo] }) : null);
    b.title = L(a.desc);
    return b;
  }
  U.botonAccion = botonAccion;
  function hacerTemporada(id, obj, etiqueta) {
    if (!hacer(S => K.accionTemporada(st.D, st.C, S, id, obj == null ? null : obj), null, id + ":" + (obj || ""))) return;
    const r = st.S.temporada ? st.S.temporada.registro : [], ult = r[r.length - 1];
    let extra = "";
    if (ult && ult.v != null) extra = id === "captar" ? T.captados(ult.v) : id === "revision-general" ? T.averias((ult.averias || []).length) : T.avance(ult.v);
    notificar(T.accionHecha(etiqueta) + (extra ? " " + extra + "." : ""));
  }
  // Carrera (turnos mensuales)
  function botonCarrera(id, obj, etiqueta, clase) {
    const C = st.C, a = C.acciones_carrera.find(x => x.id === id), motivo = K.impedimentoCarrera(st.D, C, st.S, a, obj == null ? null : obj);
    const cs = id === "conservacion" ? (["trono-ecce", "trono-clemencia"].includes(obj) ? 6 : 3) : a.coste.v;
    const k = "c:" + id + ":" + (obj || "");
    const b = h("button", { type: "button", class: "mg-acc-b " + (clase || ""), "data-k": k, "aria-disabled": motivo ? "true" : null, onclick: () => {
      if (motivo) { anunciar(T.motivosC[motivo] || ""); return; }
      if (hacer(S => K.hacerCarrera(st.D, C, S, id, obj == null ? null : obj), null, k)) { const h0 = st.S.historial[st.S.historial.length - 1]; notificar(T.accionHecha(etiqueta || L(a.nombre)) + (h0 && h0.v != null ? ` (${h0.v})` : "")); }
    } }, h("span", { class: "n", text: etiqueta || L(a.nombre) }),
      h("span", { class: "c" }, icono("rayo"), T.costeAcc(1), cs ? [icono("billete"), `${cs} € · ${T.fondos[a.coste.fondo][0]}`] : null),
      motivo ? h("span", { class: "m", text: T.motivosC[motivo] || "" }) : null);
    b.title = L(a.desc);
    return b;
  }
  U.botonCarrera = botonCarrera;

  // ---------- Acontecimientos de la Cuaresma (diálogo modal) ----------
  function mostrarEvento() {
    const e = st.S.temporada;
    if (!e || !e.pendientes.length || document.getElementById("mgDialogo")) return;
    const total = e.pendientes.length, ev = st.D.eventos.find(x => x.id === e.pendientes[0].id);
    const dlg = h("dialog", { id: "mgDialogo", class: "mg-dlg tipo-" + ev.tipo, "aria-labelledby": "mgEvT", "aria-describedby": "mgEvTx" });
    const cuerpo = h("div", { class: "mg-dlg-c" },
      h("p", { class: "mg-dlg-tipo" }, icono(ev.icono), h("span", { text: `${T.tipoEv[ev.tipo]} · ${T.acontecimiento(1, total)}` })),
      h("h3", { id: "mgEvT", tabindex: "-1", text: L(ev.titulo) }), h("p", { id: "mgEvTx", text: L(ev.texto) }),
      h("ul", { class: "mg-ops" }, ev.opciones.map((o, k) => {
        const c = o.coste || {}, falta = (c.recursos || 0) > e.recursos;
        return h("li", {}, h("button", { type: "button", class: "mg-op", "aria-disabled": falta ? "true" : null, onclick: () => { if (falta) { anunciar(T.sinRecursos); return; } elegirOp(k); } },
          h("span", { class: "n", text: L(o.texto) }), c.recursos || c.acciones ? h("span", { class: "c" }, c.acciones ? [icono("rayo"), T.costeAcc(c.acciones)] : null, c.recursos ? [icono("billete"), `${c.recursos} €`] : null) : null, falta ? h("span", { class: "m", text: T.sinRecursos }) : null));
      })));
    dlg.append(cuerpo);
    dlg.addEventListener("cancel", ev2 => ev2.preventDefault());   // hay que decidir: Escape no lo cierra sin respuesta
    document.body.append(dlg);
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    dlg.querySelector("h3").focus();
    function elegirOp(k) {
      st.S = K.resolverTemporada(st.D, st.C, st.S, k);
      const o = ev.opciones[k];
      cuerpo.replaceChildren(h("p", { class: "mg-dlg-tipo" }, icono(ev.icono), h("span", { text: T.tipoEv[ev.tipo] })), h("h3", { tabindex: "-1", text: L(ev.titulo) }),
        h("p", { class: "mg-dlg-elegida" }, icono("check"), L(o.texto)), h("p", { class: "mg-dlg-res", text: L(o.resultado) }),
        h("p", {}, h("button", { type: "button", class: "btn lleno", onclick: cerrar, text: T.seguir })));
      cuerpo.querySelector("h3").focus();
      anunciar(L(o.resultado));
    }
    function cerrar() { if (dlg.close) dlg.close(); dlg.remove(); st.volverFoco = true; pintar(); }
  }
  U.mostrarEvento = mostrarEvento;

  // ---------- Vistas de la Cuaresma (motor de temporada) ----------
  const E = () => st.S.temporada;
  const nombre = (col, id) => { const x = (st.D[col] || []).find(y => y.id === id); return x ? L(x.nombre || x.titulo) : id; };
  U.nombre = nombre;
  function textoRegistro(r) {
    const G = T.reg;
    switch (r.tipo) {
      case "inicio": return G.inicio;
      case "semana": return G.semana(r.s);
      case "accion": { const a = st.D.acciones.find(x => x.id === r.id); const o = r.obj ? (st.D.grupos_prep[r.obj] ? L(st.D.grupos_prep[r.obj].nombre) : nombre("equipos", r.obj) !== r.obj ? nombre("equipos", r.obj) : nombre("patrimonio", r.obj) !== r.obj ? nombre("patrimonio", r.obj) : nombre("bandas", r.obj)) : ""; return G.accion(L(a.nombre), o, r.v != null ? (r.id === "captar" ? T.captados(r.v) : r.id === "revision-general" ? T.averias((r.averias || []).length) : T.avance(r.v)) : null); }
      case "evento": { const ev = st.D.eventos.find(x => x.id === r.id); return G.evento(L(ev.titulo), L(ev.opciones[r.op].texto)); }
      case "plazo": return G.plazo(L(st.D.tareas.find(x => x.id === r.id).nombre));
      case "gj": return G.gj(r.ids.map(id => nombre("grupo_joven", id)).join(" + "));
      case "gj-hecha": case "gj-aplazar": return G[r.tipo](nombre("grupo_joven", r.id));
      case "jueves": return G.jueves; case "fin": return G.fin;
    }
    return "";
  }
  function tablonTemporada(n) {
    const lista = E().registro.filter(r => r.tipo !== "azar").slice(-(n || 400)).reverse();
    if (!lista.length) return h("p", { class: "mg-nota", text: T.sinNovedades });
    return h("ol", { class: "mg-tablon", reversed: true }, lista.map(r => h("li", {}, h("span", { class: "s", text: "S" + r.s }), h("span", { text: textoRegistro(r) }))));
  }
  U.tablonTemporada = tablonTemporada;
  function etiquetaObj(id, obj) {
    const a = st.D.acciones.find(x => x.id === id);
    if (!obj) return L(a.nombre);
    const g = st.D.grupos_prep[obj];
    if (g) return L(g.nombre);
    const n = (st.D.equipos.find(x => x.id === obj) || st.D.patrimonio.find(x => x.id === obj) || st.D.bandas.find(x => x.id === obj) || {}).nombre;
    return `${L(a.nombre)}: ${L(n)}`;
  }
  U.etiquetaObj = etiquetaObj;
  function mover(i, dir, k) { if (hacer(S => K.moverCortejo(st.D, st.C, S, i, dir), null, k)) { const el = st.D.cortejo.find(x => x.id === E().cortejo.orden[i + dir]); anunciar(`${L(el.nombre)}: ${i + dir + 1}`); } }
  U.vistasTemporada = {
    panel(c) {
      const e = E(), R0 = M.resumen(d(), e), ts = M.tareas(d(), e);
      const tmp = st.S.temporada, cult = K.cultoEstado(st.S), rel = cult.relaciones || [];
      const cons = M.consejos(d(), e), ayuda = dif().ayudas;
      const urgentes = ts.filter(t => !t.hecha && (t.vencida || t.limite - e.semana <= 1));
      const fondosTot = Math.round(tmp.recursos + Object.values(st.S.economia.fondos).reduce((a, b) => a + (+b || 0), 0));
      const conf = rel.length ? Math.round(rel.reduce((a, r) => a + r.confianza, 0) / rel.length) : null;
      const fecha = fechaActual(), jueves = d().temporada.jueves;
      const indicadores = [
        { ic: "rayo", nom: TS.acciones, val: `${tmp.acciones} / ${dif().acciones}`, que: TS.accionesQue, dest: true },
        { ic: "billete", nom: TS.tesoreria, val: `${fondosTot} €`, que: TS.tesoreriaQue },
        { ic: "cartera", nom: TS.disponible, val: `${Math.round(tmp.recursos)} €`, que: TS.disponibleQue },
        { ic: "personas", nom: TS.cofrades, val: String(st.S.hermandad.hermanos), que: TS.cofradesQue },
        { ic: "escudo", nom: TS.confianza, val: conf == null ? "0 / 100" : `${conf} / 100`, que: TS.confianzaQue },
        { ic: "corona", nom: TS.prestigio, val: `${Math.round(cult.prestigio)} / 100`, que: TS.prestigioQue }];
      c.append(h("header", { class: "mgs-cab" },
        h("div", { class: "mgs-foto" }, foto("cabecera.jpg", TS.fotoAlt, "", "(max-width: 700px) 92vw, 360px")),
        h("div", { class: "mgs-tit" }, h("p", { class: "mgs-etiq", text: T.temporadaN(st.S.anio) }), h("h3", { class: "mgs-semana", tabindex: "-1", text: fecha.titulo }), h("p", { class: "mgs-rango", text: fecha.texto }),
          h("p", { class: "mgs-cuenta" }, icono("reloj"), TS.jueves(CAL.dias(fecha.desde, jueves))), h("p", { class: "mgs-aniv" }, icono("corona"), TS.aniv(CAL.dias(fecha.desde, "2031-04-22")))),
        h("img", { class: "mgs-escudo", src: R + "img/escudo-oficial-320.webp", alt: TS.escudo, width: 80, height: 80 }),
        h("button", { type: "button", class: "btn lleno mgs-avanzar", onclick: () => { const b = raiz.querySelector(".mg-terminar"); if (b) b.click(); } }, icono("calendario"), TS.avanzar)));
      c.append(h("ul", { class: "mgs-ind", "aria-label": TS.indicadores }, indicadores.map(i => h("li", { class: "mgs-ind-i" + (i.dest ? " dest" : "") },
        h("span", { class: "mgs-et" }, icono(i.ic), i.nom), h("b", { text: i.val }), h("small", { text: i.que })))));
      const atencion = [];
      if (tmp.pendientes.length) atencion.push(h("li", {}, icono("alerta"), h("span", { text: TS.decisionUrgente }), h("button", { type: "button", class: "btn", onclick: U.mostrarEvento, text: T.abrir })));
      for (const t of urgentes) atencion.push(h("li", {}, icono("alerta"), h("span", { text: `${L(st.D.tareas.find(x => x.id === t.id).nombre)} — ${t.vencida ? T.vencida : T.hasta(t.limite)}` })));
      c.append(seccion(TS.atencion, atencion.length ? h("ul", { class: "mg-alertas", "aria-label": TS.atencion }, atencion) : h("p", { class: "mg-nota", text: TS.sinAtencion }),
        h("div", { class: "mg-rapidas" }, (ayuda ? cons : cons.slice(0, 3)).map(x => botonAccion(x.id, x.obj, etiquetaObj(x.id, x.obj)))),
        h("p", { class: "mgs-recientes" }, h("button", { type: "button", class: "btn", onclick: () => { const t = raiz.querySelector("#mgsRecientes h3"); if (t) { t.scrollIntoView({ block: "start" }); t.focus(); } }, text: TS.recientes }))));
      const areas = ["equipos", "patrimonio", "bandas", "cortejo", "recorrido", "comunicacion", "gj"];
      const ir = { equipos: "equipos", patrimonio: "patrimonio", bandas: "bandas", cortejo: "procesion", recorrido: "procesion", comunicacion: st.S.modo === "carrera" ? "hermandad" : "inicio", gj: "gj" };
      c.append(seccion(T.estadoGeneral,
        h("div", { class: "mg-estado" }, h("div", { class: "mg-estado-g" }, anillo(R0.general, 120, T.preparacion), h("span", { text: T.preparacion })),
          h("ul", { class: "mg-areas" }, areas.map(a => h("li", { class: "n-" + nivel(R0[a]) }, h("button", { type: "button", class: "mg-area", onclick: () => irDep(ir[a]) }, h("span", { class: "t", text: T.areas[a] }), barra(R0[a], T.areas[a]), h("span", { class: "v", text: Math.round(R0[a]) + " %" }))))))));
      const prox = d().temporada.semanas.slice(e.semana - 1, e.semana + 2).flatMap(sw => (sw.hitos || []).map(hh => ({ sw, hh })));
      const pv = M.prevision(d(), e);
      c.append(h("div", { class: "mg-dos" },
        seccion(T.pendientes, h("ul", { class: "mg-tareas" }, ts.map(t => h("li", { class: t.hecha ? "ok" : t.vencida ? "mal" : "" }, icono(t.hecha ? "check" : t.vencida ? "alerta" : "reloj"), h("span", { class: "n", text: L(st.D.tareas.find(x => x.id === t.id).nombre) }), h("span", { class: "e", text: t.hecha ? T.hecha : t.vencida ? T.vencida : T.hasta(t.limite) }))))),
        h("div", {},
          seccion(T.proximos, h("ul", { class: "mg-hitos" }, prox.map(({ sw, hh }) => h("li", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), h("b", { text: rango(sw.inicio, sw.fin) }), h("span", { text: L(hh.texto) })))),
            h("p", { class: "mg-prev" }, icono(pv && pv.p >= 35 ? "lluvia" : pv ? "nube" : "sol"), pv ? T.prevision(pv.p, pv.min, pv.max) : T.sinPrevision)),
          h("div", { id: "mgsRecientes" }, seccion(T.novedades, tablonTemporada(6))))));
    },
    equipos(c) {
      c.append(seccion(T.tabs.equipos, h("p", { class: "mg-nota", text: T.noPuntua }),
        h("ul", { class: "mg-cartas" }, st.D.equipos.map(q => {
          const x = E().equipos[q.id], disp = M.disponibilidad(x), carga = Math.round(x.carga), k = st.S.equipos[q.id];
          const accs = ["ensayo", "captar", "formacion", "descanso", "repartir"].filter(id => { const a = st.D.acciones.find(y => y.id === id); return !a.equipos || a.equipos.includes(q.id); });
          return h("li", { class: "mg-carta" + (carga >= 80 ? " agotado" : "") },
            h("div", { class: "mg-carta-cab" }, icono(q.icono, "grande"), h("div", {}, h("h4", { text: L(q.nombre) }), h("p", { text: L(q.desc) }))),
            h("dl", { class: "mg-datos" },
              dato(T.miembros, `${x.miembros} · ${T.objetivo(q.objetivo)}`, Math.min(100, x.miembros / q.objetivo * 100)),
              dato(T.preparacion, Math.round(x.preparacion) + " %", x.preparacion), dato(T.disponibilidad, disp + " %", disp),
              dato(T.experiencia, Math.round(x.experiencia) + " %", x.experiencia), dato(T.carga, `${carga} % · ${T.nivelCarga(carga)}`, carga, "carga"),
              st.S.modo === "carrera" ? dato(T.formacionE, Math.round(k.formacion) + " %", k.formacion) : null),
            carga >= 80 ? h("p", { class: "mg-aviso" }, icono("alerta"), T.aviso80) : null,
            q.llevadores ? h("p", { class: "mg-nota", text: T.ensayos(x.ensayos) }) : null,
            h("div", { class: "mg-carta-acc" }, accs.map(id => botonAccion(id, q.id))));
        })),
        h("div", { class: "mg-rapidas" }, botonAccion("reunion-coordinacion", null), botonAccion("actividad-hermandad", null), botonAccion("campana-comunicacion", null))));
    },
    patrimonio(c) {
      c.append(seccion(T.tabs.patrimonio, h("div", { class: "mg-rapidas" }, botonAccion("revision-general", null)),
        h("ul", { class: "mg-cartas pat" }, st.D.patrimonio.filter(p => !p.especial).map(p => {
          const x = E().patrimonio[p.id], g = st.D.grupos_prep[p.grupo], k = st.S.patrimonio[p.id];
          return h("li", { class: "mg-carta est-" + x.estado },
            p.foto ? h("figure", { class: "mg-foto" }, foto(p.foto, ""), h("figcaption", { text: T.fotoDe })) : null,
            h("div", { class: "mg-carta-cab" }, icono(p.icono, "grande"), h("div", {}, h("h4", { text: L(p.nombre) }), h("p", { text: L(p.desc) }))),
            h("p", { class: "mg-estado-pat" }, icono(x.estado === "listo" ? "check" : x.estado === "necesita" ? "alerta" : x.estado === "pendiente" ? "reloj" : "llave"), h("b", { text: T.estados[x.estado] }), ["preparacion", "revisado"].includes(x.estado) && x.progreso ? h("span", { text: ` · ${Math.round(x.progreso)} %` }) : null),
            barra(M.estadoValor(x), T.estados[x.estado]),
            st.S.modo === "carrera" && k && k.cond != null ? h("p", { class: "mg-nota", text: `${T.cond}: ${Math.round(k.cond)} (${T.condNivel(k.cond)})` }) : null,
            h("p", { class: "mg-nota" }, `${T.responsable}: ${nombre("equipos", p.equipo)} · ${L(g.nombre)} (${T.ventana(g.semanas[0], g.semanas[1])})`, g.requiere ? ` · ${T.requiereMaterial}` : ""),
            h("div", { class: "mg-carta-acc" }, botonAccion("mantenimiento", p.id), botonAccion("preparar", p.grupo, L(g.nombre))));
        })),
        (() => { const im = st.D.patrimonio.find(p => p.especial); return h("div", { class: "mg-imagenes" }, h("div", { class: "mg-fotos2" }, foto("galeria/ecce-homo-frente.jpg", L(im.nombre)), foto("galeria/clemencia-vertical.jpg", "")), h("div", {}, h("h4", { text: L(im.nombre) }), h("p", { text: T.imagenesNota }), h("p", { class: "mg-nota", text: T.fotoDe }), E().banderas["revision-imagenes"] ? h("p", { class: "mg-ok" }, icono("check"), L(st.D.eventos.find(x => x.id === "revision-imagenes-hecha").titulo)) : botonAccion("revision-especializada", im.id))); })()));
    },
    bandas(c) {
      c.append(seccion(T.tabs.bandas, h("p", { class: "mg-nota", text: T.bandasNota }),
        h("ul", { class: "mg-cartas" }, st.D.bandas.map(b => {
          const x = E().bandas[b.id];
          return h("li", { class: "mg-carta" }, h("div", { class: "mg-carta-cab" }, icono("musica", "grande"), h("div", {}, h("h4", { text: L(b.nombre) }), h("p", { text: L(b.lugar) }))),
            h("p", { class: "mg-estado-pat" }, icono(x.confirmada ? "check" : "reloj"), h("b", { text: x.confirmada ? T.confirmada : T.sinConfirmar })),
            h("dl", { class: "mg-datos" }, dato(T.coordinacion, Math.round(x.coordinacion) + " %", x.coordinacion)),
            h("p", { class: "mg-nota", text: `${T.verificada}: ${b.verificado}` }),
            h("div", { class: "mg-carta-acc" }, botonAccion("reunion-banda", b.id), botonAccion("ensayo-conjunto", b.id)));
        }))));
    },
    cortejo(c) {
      const e = E(), ref = st.D.cortejo.map(x => x.id), prep = Object.fromEntries(M.preparacionCortejo(d(), e).map(x => [x.id, x.v]));
      const mal = e.cortejo.orden.filter((id, i) => ref[i] !== id).length, pista = dif().ayudas || e.semana >= 11;
      const lista = h("ol", { class: "mg-cortejo" }, e.cortejo.orden.map((id, i) => {
        const el = st.D.cortejo.find(x => x.id === id), ok = ref[i] === id, nm = L(el.nombre);
        return h("li", { class: (pista ? (ok ? "ok" : "mal") : "") + (e.cortejo.aprobado ? " fijo" : "") },
          h("span", { class: "pos", text: String(i + 1) }), icono(el.icono, "grande"),
          h("span", { class: "n" }, h("b", { text: nm }), pista ? h("span", { class: "e" }, icono(ok ? "check" : "cruzX"), ok ? T.bienColocado : T.malColocado) : null),
          h("span", { class: "p" }, h("span", { class: "u-sr", text: T.preparacionElem + ": " }), barra(prep[id], `${T.preparacionElem}: ${nm}`), `${prep[id]} %`),
          e.cortejo.aprobado ? icono("candado") : h("span", { class: "mv" },
            h("button", { type: "button", class: "mg-mv", "data-k": "sub:" + id, "aria-label": T.subir(nm), disabled: i === 0, onclick: () => mover(i, -1, "sub:" + id) }, icono("subir")),
            h("button", { type: "button", class: "mg-mv", "data-k": "baj:" + id, "aria-label": T.bajar(nm), disabled: i === ref.length - 1, onclick: () => mover(i, 1, "baj:" + id) }, icono("bajar"))));
      }));
      c.append(seccion(T.tabs.cortejo, h("p", { class: "mg-nota", text: T.cortejoIntro }), lista,
        h("p", { class: "mg-estado-pat", role: "status" }, e.cortejo.aprobado ? [icono("check"), T.aprobado] : mal ? [icono("alerta"), T.cortejoMal(mal)] : [icono("check"), T.cortejoListo]),
        h("div", { class: "mg-rapidas" }, botonAccion("aprobar-cortejo", null))));
    },
    recorrido(c) {
      const e = E();
      c.append(seccion(T.tabs.recorrido, h("p", { class: "mg-nota", text: T.recorridoDe(st.S.anio) }),
        h("div", { class: "mg-rec" }, h("div", { class: "mg-rec-mapa" }, mapa()),
          h("div", {}, h("ol", { class: "mg-tramos" }, st.D.tramos.map(t => h("li", { class: "n-" + nivel(e.tramos[t.id]) }, h("span", { class: "n", text: L(t.nombre) }), barra(e.tramos[t.id], L(t.nombre)), h("span", { class: "e", text: T.estadoTramo(e.tramos[t.id]) })))),
            h("dl", { class: "mg-datos" }, dato(T.seguridad, Math.round(e.ind.seguridad) + " %", e.ind.seguridad)),
            h("p", { class: "mg-nota" }, `${T.planB}: ${e.banderas["plan-b"] ? T.si : T.no} · ${T.planLluvia}: ${e.banderas["plan-lluvia"] ? T.si : T.no}`),
            h("div", { class: "mg-rapidas" }, botonAccion("revisar-recorrido", null), botonAccion("coordinacion-seguridad", null), botonAccion("plan-lluvia", null), botonAccion("reunion-final", null))))));
    },
    gj(c) {
      const e = E(), q = e.equipos["grupo-joven"], ps = e.gj.propuestas.map(id => st.D.grupo_joven.find(g => g.id === id));
      const ocupado = !!e.banderas["gj-semana-" + e.semana];
      const comb = ps.length === 2, sin = comb && (ps[0].sinergia || []).includes(ps[1].id), costeComb = comb ? Math.round((ps[0].coste + ps[1].coste) * 0.8) : 0;
      const gjAcc = ids => hacer(S => K.grupoJoven(st.D, st.C, S, ids), T.reg.gj(ids.map(id => nombre("grupo_joven", id)).join(" + ")));
      c.append(seccion(T.tabs.gj, h("p", { class: "mg-nota", text: T.gjIntro }),
        h("dl", { class: "mg-datos fila" }, dato(T.miembros, `${q.miembros}`, Math.min(100, q.miembros / 17 * 100)), dato(T.preparacion, Math.round(q.preparacion) + " %", q.preparacion), dato(T.carga, Math.round(q.carga) + " %", q.carga, "carga")),
        ocupado ? h("p", { class: "mg-aviso" }, icono("estrella"), T.gjSemana) : null,
        ps.length ? h("ul", { class: "mg-cartas" }, ps.map(p => h("li", { class: "mg-carta" }, h("div", { class: "mg-carta-cab" }, icono("estrella", "grande"), h("div", {}, h("h4", { text: L(p.nombre) }), h("p", { text: L(p.desc) }))),
          h("p", { class: "mg-nota", text: `${T.coste}: ${p.coste} · ${T.duracion(p.semanas)}` }),
          h("div", { class: "mg-carta-acc" }, h("button", { type: "button", class: "mg-acc-b", "data-k": "gj:" + p.id, "aria-disabled": ocupado || p.coste > e.recursos ? "true" : null, onclick: () => { if (!ocupado && p.coste <= e.recursos) gjAcc([p.id]); else anunciar(ocupado ? T.gjSemana : T.motivos["sin-recursos"]); } }, h("span", { class: "n", text: T.aceptar }), h("span", { class: "c" }, icono("billete"), String(p.coste))),
            h("button", { type: "button", class: "mg-acc-b sec", "data-k": "gja:" + p.id, onclick: () => hacer(S => K.aplazarPropuesta(st.D, st.C, S, p.id), T.reg["gj-aplazar"](L(p.nombre))) }, h("span", { class: "n", text: T.aplazar })))))) : h("p", { class: "mg-nota", text: T.sinPropuestas }),
        comb ? h("p", { class: "mg-comb" }, h("button", { type: "button", class: "mg-acc-b", "data-k": "gj:comb", "aria-disabled": ocupado || costeComb > e.recursos ? "true" : null, onclick: () => { if (!ocupado && costeComb <= e.recursos) gjAcc(ps.map(p => p.id)); } }, h("span", { class: "n", text: T.combinar }), h("span", { class: "c" }, icono("billete"), String(costeComb))), sin ? h("span", { class: "mg-sinergia" }, icono("estrella"), T.sinergia) : null) : null,
        e.gj.activas.length ? [h("h4", { text: T.enMarcha }), h("ul", { class: "mg-lista" }, e.gj.activas.map(a => h("li", { text: `${nombre("grupo_joven", a.id)} — ${T.termina(a.fin)}` })))] : null,
        e.gj.hechas.length ? [h("h4", { text: T.terminadas }), h("ul", { class: "mg-lista ok" }, e.gj.hechas.map(id => h("li", {}, icono("check"), nombre("grupo_joven", id))))] : null));
    }
  };
  // Plano esquemático del recorrido (los mismos tramos que el plano de la web)
  function mapa(op) {
    op = op || {};
    const svg = s("svg", { class: "mg-mapa", viewBox: "120 250 680 1180", role: "img", "aria-label": op.etiqueta || T.recorridoDe(st.S.anio) });
    svg.append(s("path", { class: "agua", d: "M120 600C170 560 230 545 262 580C282 610 288 650 290 700L292 1236L200 1256L120 1274Z" }), s("path", { class: "agua", d: "M306 1225L304 900C312 885 322 882 330 880C345 840 360 790 380 750C420 680 470 610 560 530C620 490 700 440 800 410L800 1096C740 1100 700 1110 660 1120L500 1176L344 1230Z" }));
    const tr = st.S.temporada ? st.S.temporada.tramos : null;
    for (const t of st.D.tramos) {
      if (t.puntos.length < 2) { const [x, y] = t.puntos[0]; svg.append(s("g", { class: "hito" }, s("circle", { cx: x, cy: y, r: 16 }), s("path", { d: `M${x} ${y - 9}v18M${x - 6} ${y - 3}h12` }))); continue; }
      const v = tr ? tr[t.id] : 60, hecho = op.hechos && op.hechos.includes(t.id);
      svg.append(s("path", { class: `tr n-${nivel(v)}${op.tramo === t.id ? " act" : ""}${hecho ? " hecho" : ""}`, d: "M" + t.puntos.map(p => p.join(" ")).join("L"), "data-tramo": t.id }));
    }
    return svg;
  }
  U.mapa = mapa;

  // Arranque cuando ya se han cargado las vistas de carrera y del Jueves Santo (van en el mismo <script>, detrás)
  setTimeout(cargar, 0);
})(typeof window !== "undefined" ? window : globalThis);
