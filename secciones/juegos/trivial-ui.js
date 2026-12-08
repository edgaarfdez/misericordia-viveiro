/* Trivial de la Misericordia: interfaz (pantallas, tablero, preguntas y resultados).
 *
 * Seguridad: todo el texto del banco se pinta con textContent (nunca como HTML) y los enlaces solo pueden
 * apuntar a páginas de esta web (lo exige la validación del motor). Sin cookies: los récords se guardan en el
 * navegador únicamente si la persona lo activa, y se borran al desactivarlo.
 * Accesibilidad: cada pantalla mueve el foco a su encabezado; aciertos, fallos y turnos se anuncian en una
 * región de estado y se indican con texto e icono, no solo con color; el cronómetro es opcional (y se pausa
 * si la pestaña queda oculta).
 */
(function () {
  "use strict";
  const M = window.MotorPreguntas, L = window.TrivialLogica, TX = window.TrivialTextos;
  const raiz = document.getElementById("trivial");
  if (!raiz || !M || !L || !TX) return;
  const lang = document.documentElement.lang === "gl" ? "gl" : "es";
  const T = TX[lang];
  const R = document.documentElement.dataset.raiz || "";
  const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const aviso = document.getElementById("tvAviso");
  const CLAVE = "misericordia-trivial-v1";
  let banco = null, CAT = {}, primera = true;

  // ---------- DOM seguro ----------
  function h(tag, props, ...hijos) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : String(v));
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
    libro: "M4 5.5c3-1.2 5.4-1 8 1 2.6-2 5-2.2 8-1V19c-3-1-5.4-.8-8 1-2.6-1.8-5-2-8-1zM12 6.5V20",
    columna: "M7 3.5h10M8.5 3.5v2M15.5 3.5v2M9.5 5.5v13M14.5 5.5v13M7 18.5h10M6 21h12M9 9l6 2M9 13l6 2",
    capilla: "M12 2v3.5M10.3 3.6h3.4M4.5 11L12 5.5l7.5 5.5M6 10.5V21h12V10.5M10 21v-4.5a2 2 0 0 1 4 0V21M4 21h16",
    farol: "M12 2.5v2M8 7l1-2.5h6L16 7zM8.5 7h7v10h-7zM7.5 17h9M10 20.5h4M12 17v3.5M12 10c-1 1.2-1 2.6 0 3.6 1-1 1-2.4 0-3.6z",
    caliz: "M6.5 3.5h11c0 5.2-2.4 8-5.5 8S6.5 8.7 6.5 3.5zM12 11.5V18M8 21h8M9.5 18h5",
    medalla: "M8 2.5l4 6 4-6M12 8.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 11.5l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z",
    gracia: "M12 3l1.8 4.6L18.5 9l-4.7 1.5L12 15l-1.8-4.5L5.5 9l4.7-1.4zM18 15.5l.8 2 2 .7-2 .8-.8 2-.8-2-2-.8 2-.7zM6 15.5l.8 2 2 .7-2 .8-.8 2-.8-2-2-.8 2-.7z",
    vela: "M9.5 10h5v11h-5zM12 3c-1.6 2-1.8 3.6 0 5 1.8-1.4 1.6-3 0-5zM8 21h8"
  };
  const icono = (nombre, clase) => s("svg", { class: "tv-ic " + (clase || ""), viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, s("path", { d: ICONOS[nombre] || ICONOS.libro }));
  const chip = c => h("span", { class: "tv-chip", "data-cat": c.id }, icono(c.icono), h("span", { text: c.corto[lang] }));
  const colorDe = c => ({ "--cat": c.color });

  function anunciar(txt) { if (!aviso) return; aviso.textContent = ""; setTimeout(() => { aviso.textContent = txt; }, 40); }
  let limpiar = [];   // temporizadores y escuchas de la pantalla actual
  function pantalla(titulo, ...contenido) {
    limpiar.forEach(f => f()); limpiar = [];
    const h2 = h("h2", { class: "tv-tit", tabindex: "-1", text: titulo });
    const sec = h("div", { class: "tv-pantalla" }, h2, contenido);
    raiz.replaceChildren(sec);
    if (!primera) { h2.focus({ preventScroll: true }); raiz.scrollIntoView({ block: "start", behavior: quieto() ? "auto" : "smooth" }); }
    primera = false;
    return sec;
  }
  const estilo = (el, vars) => { for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v); return el; };
  const fechaHoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const fechaTxt = iso => { const [y, m, d] = iso.split("-"); return `${+d}-${+m}-${y}`; };

  // ---------- Récords (solo si se activan) ----------
  const records = {
    activos() { try { return localStorage.getItem(CLAVE) != null; } catch (e) { return false; } },
    leer() { try { return JSON.parse(localStorage.getItem(CLAVE) || "null") || {}; } catch (e) { return {}; } },
    activar(si) { try { if (si) localStorage.setItem(CLAVE, JSON.stringify(this.leer())); else localStorage.removeItem(CLAVE); } catch (e) { /* almacenamiento bloqueado: sin récords */ } },
    // Devuelve true si es un récord nuevo
    anotar(clave, valor, mejor) {
      if (!this.activos()) return false;
      const r = this.leer(), antes = r[clave];
      const nuevo = antes == null || (mejor === "menor" ? valor.v < antes.v : valor.v > antes.v);
      if (nuevo) { r[clave] = valor; try { localStorage.setItem(CLAVE, JSON.stringify(r)); } catch (e) { return false; } }
      return nuevo && antes != null;
    },
    reto(fecha) { return this.leer()["reto"] && this.leer()["reto"].f === fecha ? this.leer()["reto"] : null; },
    guardarReto(v) { if (!this.activos()) return; const r = this.leer(); if (!r.reto || r.reto.f !== v.f) { r.reto = v; try { localStorage.setItem(CLAVE, JSON.stringify(r)); } catch (e) { /* nada */ } } }
  };

  // ---------- Carga del banco ----------
  function cargar() {
    // La presentación que ya trae el HTML se queda mientras carga (es lo primero que se ve)
    const intro = raiz.querySelector(".tv-intro");
    raiz.replaceChildren(...(intro ? [intro] : []), h("p", { class: "tv-carga", role: "status" }, h("span", { class: "tv-giro", "aria-hidden": "true" }), T.cargando));
    fetch(R + "juegos/trivial/preguntas.json", { credentials: "same-origin", cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(datos => {
        const v = M.validarBanco(datos, { estados: ["verificada"] });
        if (!v.preguntas.length) throw new Error("banco vacío");
        const conPreguntas = new Set(v.preguntas.map(p => p.categoria));
        banco = { categorias: v.categorias.filter(c => conPreguntas.has(c.id)), preguntas: v.preguntas };
        CAT = Object.fromEntries(banco.categorias.map(c => [c.id, c]));
        menu();
      })
      .catch(() => {
        raiz.replaceChildren(h("div", { class: "tv-error", role: "alert" }, h("p", { text: T.errorCarga }), h("button", { type: "button", class: "btn lleno", onclick: cargar, text: T.reintentar })));
      });
  }

  // ---------- Menú ----------
  function menu() {
    const modo = (id, accion, extra) => h("li", { class: "tv-modo tv-modo-" + id },
      h("div", { class: "tv-modo-tx" }, h("h3", { text: T.modos[id][0] }), h("p", { text: T.modos[id][1] }), extra),
      h("button", { type: "button", class: "btn lleno", onclick: accion, "aria-label": `${T.jugar}: ${T.modos[id][0]}` }, T.jugar));
    const hoy = fechaHoy(), hecho = records.reto(hoy);
    const sec = pantalla(T.elige,
      h("p", { class: "tv-intro", text: T.intro }),
      h("ul", { class: "tv-modos" },
        modo("clasica", configClasica),
        modo("rapida", configRapida),
        modo("personalizada", configPersonalizada),
        modo("reto", () => jugarPreguntas(M.retoDiario(banco.preguntas, hoy, 5), { modo: "reto", fecha: hoy }),
          hecho ? h("p", { class: "tv-nota", text: `${T.recReto}: ${hecho.a}/${hecho.t}` }) : null)),
      h("details", { class: "tv-reglas" }, h("summary", { text: T.comoSeJuega }), h("ol", {}, T.reglas.map(r => h("li", { text: r })))),
      h("section", { class: "tv-cats", "aria-labelledby": "tvCatsT" }, h("h3", { id: "tvCatsT", text: T.categorias }),
        h("ul", {}, banco.categorias.map(c => estilo(h("li", {}, icono(c.icono), h("span", { class: "n", text: c.nombre[lang] }), h("span", { class: "c", text: T.preguntasDe(banco.preguntas.filter(p => p.categoria === c.id).length) })), colorDe(c))))),
      panelRecords(),
      h("p", { class: "tv-nota tv-priv", text: T.privacidad }));
    sec.classList.add("tv-menu");
  }
  function panelRecords() {
    const caja = h("section", { class: "tv-rec", "aria-labelledby": "tvRecT" });
    const pintar = () => {
      const on = records.activos(), r = records.leer();
      const filas = [];
      if (on) {
        [10, 20, 30].forEach(n => { if (r["rapida" + n]) filas.push([T.recRapida(n), T.puntosN(r["rapida" + n].v)]); });
        if (r.clasica) filas.push([T.recClasica, T.recClasicaValor(r.clasica.v)]);
        if (r.reto) filas.push([T.recReto + " (" + fechaTxt(r.reto.f) + ")", `${r.reto.a}/${r.reto.t}`]);
      }
      const casilla = h("input", { type: "checkbox", id: "tvGuardar", checked: on, "aria-describedby": "tvGuardarA", onchange: e => { records.activar(e.target.checked); pintar(); document.getElementById("tvGuardar").focus(); } });
      caja.replaceChildren(h("h3", { id: "tvRecT", text: T.records }),
        h("p", { class: "tv-check" }, casilla, h("label", { for: "tvGuardar", text: T.guardar })),
        h("p", { class: "tv-nota", id: "tvGuardarA", text: T.guardarAyuda }),
        ...(on ? [filas.length ? h("dl", { class: "tv-dl" }, filas.map(([a, b]) => h("div", {}, h("dt", { text: a }), h("dd", { text: b })))) : h("p", { class: "tv-nota", text: T.sinRecords })] : []));
    };
    pintar();
    return caja;
  }

  // ---------- Configuración ----------
  const grupoRadio = (nombre, leyenda, opciones, valor, onchange) => h("fieldset", { class: "tv-campo" }, h("legend", { text: leyenda }),
    h("div", { class: "tv-opciones" }, opciones.map(([v, txt]) => {
      const id = `tv-${nombre}-${v}`;
      return h("span", { class: "tv-radio" }, h("input", { type: "radio", name: nombre, id, value: v, checked: String(v) === String(valor), onchange }), h("label", { for: id, text: txt }));
    })));
  const valorRadio = (form, nombre) => { const x = form.querySelector(`input[name="${nombre}"]:checked`); return x ? x.value : null; };
  const opcionesCrono = () => [[0, T.sinCrono], [30, T.segundos(30)], [20, T.segundos(20)], [15, T.segundos(15)]];
  const botonesForm = () => h("div", { class: "tv-acciones" }, h("button", { type: "submit", class: "btn lleno", text: T.empezar }), h("button", { type: "button", class: "btn", onclick: menu, text: T.cancelar }));

  function configClasica() {
    const nombres = h("div", { class: "tv-alias" });
    const pintarNombres = n => {
      const antes = [...nombres.querySelectorAll("input")].map(i => i.value);
      nombres.replaceChildren(...Array.from({ length: n }, (_, i) => h("p", { class: "tv-campo-txt" },
        h("label", { for: "tvAlias" + i, text: T.aliasDe(i + 1) }),
        h("input", { type: "text", id: "tvAlias" + i, maxlength: "16", autocomplete: "off", spellcheck: "false", placeholder: T.jugadorN(i + 1), value: antes[i] || "", "aria-describedby": "tvAliasA" }))),
        h("p", { class: "tv-nota", id: "tvAliasA", text: T.aliasAyuda }));
    };
    const form = h("form", { class: "tv-form", novalidate: true },
      grupoRadio("jug", T.jugadores, [[1, "1"], [2, "2"], [3, "3"], [4, "4"]], 1, e => pintarNombres(+e.target.value)),
      nombres,
      grupoRadio("crono", T.cronometro, opcionesCrono(), 0),
      h("p", { class: "tv-nota", text: T.cronoAyuda }),
      botonesForm());
    pintarNombres(1);
    form.addEventListener("submit", e => {
      e.preventDefault();
      const n = +valorRadio(form, "jug");
      const alias = Array.from({ length: n }, (_, i) => (form.querySelector("#tvAlias" + i).value || "").replace(/\s+/g, " ").trim().slice(0, 16) || T.jugadorN(i + 1));
      jugarClasica(alias, +valorRadio(form, "crono"));
    });
    pantalla(T.cfgClasica, form);
  }

  function configRapida() {
    const form = h("form", { class: "tv-form", novalidate: true },
      grupoRadio("num", T.numPreguntas, [[10, "10"], [20, "20"], [30, "30"]], 10),
      grupoRadio("crono", T.cronometro, opcionesCrono(), 0),
      h("p", { class: "tv-nota", text: T.cronoAyuda }),
      h("p", { class: "tv-nota", id: "tvDisp", role: "status" }),
      botonesForm());
    const disp = () => { const n = +valorRadio(form, "num"); form.querySelector("#tvDisp").textContent = T.disponibles(banco.preguntas.length, n); };
    form.addEventListener("change", disp);
    form.addEventListener("submit", e => {
      e.preventDefault();
      const n = +valorRadio(form, "num");
      jugarPreguntas(M.planificar(banco.preguntas, { n, dificultad: "progresiva" }), { modo: "rapida", n, limite: +valorRadio(form, "crono") });
    });
    pantalla(T.cfgRapida, form);
    disp();
  }

  function configPersonalizada() {
    const cats = h("fieldset", { class: "tv-campo tv-campo-cats" }, h("legend", { text: T.eligeCategorias }),
      h("div", { class: "tv-opciones tv-opciones-cats" },
        h("span", { class: "tv-radio tv-todas" }, h("input", { type: "checkbox", id: "tvCatTodas", checked: true, onchange: e => { cats.querySelectorAll("input[name=cat]").forEach(i => { i.checked = e.target.checked; }); disp(); } }), h("label", { for: "tvCatTodas", text: T.todas })),
        banco.categorias.map(c => estilo(h("span", { class: "tv-radio" }, h("input", { type: "checkbox", name: "cat", id: "tvCat-" + c.id, value: c.id, checked: true }), h("label", { for: "tvCat-" + c.id }, icono(c.icono), c.nombre[lang])), colorDe(c)))));
    const form = h("form", { class: "tv-form", novalidate: true }, cats,
      grupoRadio("dif", T.dificultad, [0, 1, 2, 3].map(d => [d, T.dificultades[d]]), 0),
      grupoRadio("num", T.numPreguntas, [[5, "5"], [10, "10"], [20, "20"], [30, "30"]], 10),
      grupoRadio("crono", T.cronometro, opcionesCrono(), 0),
      h("p", { class: "tv-nota", id: "tvDisp", role: "status" }),
      botonesForm());
    const leer = () => {
      const elegidas = [...form.querySelectorAll("input[name=cat]:checked")].map(i => i.value);
      const dif = +valorRadio(form, "dif"), n = +valorRadio(form, "num");
      const hay = banco.preguntas.filter(p => elegidas.includes(p.categoria) && (!dif || p.dificultad === dif)).length;
      return { elegidas, dif, n, hay };
    };
    function disp() {
      const x = leer(), todas = form.querySelector("#tvCatTodas");
      todas.checked = x.elegidas.length === banco.categorias.length;
      todas.indeterminate = x.elegidas.length > 0 && !todas.checked;
      form.querySelector("#tvDisp").textContent = x.elegidas.length ? T.disponibles(x.hay, x.n) : T.faltaCategoria;
      form.querySelector("button[type=submit]").setAttribute("aria-disabled", String(!x.elegidas.length || !x.hay));
    }
    form.addEventListener("change", disp);
    form.addEventListener("submit", e => {
      e.preventDefault();
      const x = leer();
      if (!x.elegidas.length || !x.hay) { form.querySelector("#tvDisp").focus(); anunciar(form.querySelector("#tvDisp").textContent); return; }
      jugarPreguntas(M.planificar(banco.preguntas, { n: x.n, categorias: x.elegidas, dificultad: x.dif || "progresiva" }),
        { modo: "personalizada", n: x.n, limite: +valorRadio(form, "crono"), cfg: x });
    });
    form.querySelector("#tvDisp").setAttribute("tabindex", "-1");
    pantalla(T.cfgPersonalizada, form);
    disp();
  }

  // ---------- Pregunta (compartida por todos los modos) ----------
  /* Pinta una pregunta en `caja` y llama a alResponder({acierto, elegida, restante, limite, pts}) una vez.
   * El orden de las respuestas lo da el barajador del motor (la correcta repartida por igual). */
  function pregunta(caja, p, op) {
    const orden = op.barajar(p), limite = op.limite || 0;
    let hecho = false, restante = limite, ultimo = performance.now(), intervalo = null, avisado = false;
    const reloj = limite ? h("div", { class: "tv-reloj", role: "timer", "aria-label": T.tiempo }, h("span", { class: "n", text: String(limite) }), h("span", { class: "u", text: T.seg }), h("span", { class: "barra", "aria-hidden": "true" }, h("span", {}))) : null;
    const lista = h("ol", { class: "tv-resp" }, orden.map((orig, i) => h("li", {}, h("button", { type: "button", class: "tv-op", "data-i": orig, onclick: () => responder(orig) },
      h("span", { class: "letra", "aria-hidden": "true", text: T.opcion[i] }), h("span", { class: "u-sr", text: T.opcion[i] + ". " }), h("span", { class: "tx", text: p.respuestas[orig][lang] }), h("span", { class: "marca" })))));
    const c = CAT[p.categoria];
    const enunciado = h("p", { class: "tv-enun", id: "tvEnun", tabindex: "-1", text: p.enunciado[lang] });
    const cab = h("div", { class: "tv-pcab" }, chip(c), h("span", { class: "tv-nivel", text: T.nivel[p.dificultad] }), reloj);
    const bloque = estilo(h("div", { class: "tv-preg", role: "group", "aria-labelledby": "tvEnun" }, cab,
      p.reciclada ? h("p", { class: "tv-nota", text: T.reciclada }) : null, enunciado, lista), colorDe(c));
    caja.replaceChildren(bloque);
    if (op.foco !== false) enunciado.focus({ preventScroll: false });
    if (limite) {
      const tic = () => {
        const ahora = performance.now();
        if (!document.hidden) restante -= (ahora - ultimo) / 1000;
        ultimo = ahora;
        const seg = Math.max(0, Math.ceil(restante));
        reloj.querySelector(".n").textContent = String(seg);
        reloj.querySelector(".barra span").style.transform = `scaleX(${Math.max(0, restante / limite)})`;
        reloj.classList.toggle("poco", restante <= 5);
        if (!avisado && restante <= 5 && restante > 0) { avisado = true; anunciar(T.quedan(5)); }
        if (restante <= 0) responder(null);
      };
      intervalo = setInterval(tic, 200);
      const vis = () => { ultimo = performance.now(); };
      document.addEventListener("visibilitychange", vis);
      limpiar.push(() => { clearInterval(intervalo); document.removeEventListener("visibilitychange", vis); });
    }
    function responder(orig) {
      if (hecho) return;
      hecho = true;
      if (intervalo) clearInterval(intervalo);
      const acierto = orig === p.correcta, agotado = orig == null;
      lista.querySelectorAll(".tv-op").forEach(b => {
        const i = +b.dataset.i;
        b.setAttribute("aria-disabled", "true"); b.tabIndex = -1;
        if (i === p.correcta) { b.classList.add("ok"); b.querySelector(".marca").replaceChildren(h("span", { "aria-hidden": "true", text: "✓ " }), T.correcta); }
        else if (i === orig) { b.classList.add("mal"); b.querySelector(".marca").replaceChildren(h("span", { "aria-hidden": "true", text: "✗ " }), T.tuRespuesta); }
        else b.classList.add("apagada");
      });
      op.alResponder({ acierto, elegida: orig, agotado, restante: Math.max(0, restante), limite, bloque });
    }
    return { responder };
  }

  // Explicación tras responder, con fuente y enlace a la web; `siguiente` = [texto, acción]
  function explicacion(bloque, p, r, pts, siguiente, extra) {
    const titulo = r.acierto ? T.correcto : r.agotado ? T.tiempoAgotado : T.incorrecto;
    const fb = h("div", { class: "tv-fb " + (r.acierto ? "ok" : "mal") },
      h("p", { class: "tv-fbtit", tabindex: "-1" }, h("span", { class: "ic", "aria-hidden": "true", text: r.acierto ? "✓" : "✗" }), h("b", { text: titulo }),
        pts && pts.total ? h("span", { class: "tv-pts", text: T.ganas(pts.total) }) : null),
      r.acierto ? null : h("p", {}, T.laCorrecta + ": ", h("b", { text: p.respuestas[p.correcta][lang] })),
      h("p", { class: "tv-expl", text: p.explicacion[lang] }),
      h("p", { class: "tv-fuente" }, h("span", { text: T.fuente + ": " + p.fuente[lang] }),
        p.enlace ? [" · ", h("a", { href: R + (lang === "gl" ? "gl/" : "") + p.enlace, target: "_blank", rel: "noopener" }, T.ampliar, h("span", { class: "u-sr", text: " " + T.otraPestana }))] : null),
      extra || null,
      h("p", { class: "tv-acciones" }, h("button", { type: "button", class: "btn lleno", onclick: siguiente[1], text: siguiente[0] })));
    bloque.append(fb);
    const t = fb.querySelector(".tv-fbtit");
    t.focus({ preventScroll: true });
    t.scrollIntoView({ block: "nearest", behavior: quieto() ? "auto" : "smooth" });
    anunciar(r.acierto ? `${titulo} ${pts && pts.total ? T.ganas(pts.total) : ""}` : `${titulo}. ${T.laCorrecta}: ${p.respuestas[p.correcta][lang]}`);
  }

  // Confirmación para terminar (sin ventanas del navegador)
  function botonAbandonar(alConfirmar) {
    const caja = h("div", { class: "tv-salir" });
    const pedir = () => {
      const si = h("button", { type: "button", class: "btn lleno", onclick: alConfirmar, text: T.siTerminar });
      caja.replaceChildren(h("div", { class: "tv-confirma", role: "alertdialog", "aria-labelledby": "tvConfT" },
        h("p", { id: "tvConfT", text: T.seguroAbandonar }),
        h("p", { class: "tv-acciones" }, si, h("button", { type: "button", class: "btn", onclick: () => { pintar(); caja.querySelector("button").focus(); }, text: T.noSeguir }))));
      si.focus();
    };
    const pintar = () => caja.replaceChildren(h("button", { type: "button", class: "tv-enl-salir", onclick: pedir, text: T.abandonar }));
    pintar();
    return caja;
  }

  // ---------- Partidas por preguntas (rápida, personalizada, reto, práctica) ----------
  function jugarPreguntas(lista, op) {
    if (!lista.length) { menu(); return; }
    const barajar = M.crearBarajador();
    const respuestas = [];
    let i = 0, total = 0, racha = 0;
    const barra = h("div", { class: "tv-prog", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(lista.length) }, h("span", {}));
    const contador = h("span", { class: "tv-cont" });
    const marcador = h("span", { class: "tv-marc" });
    const caja = h("div", { class: "tv-zona" });
    const fin = () => resultadosPreguntas(lista.slice(0, respuestas.length), respuestas, total, op);
    const titulo = op.modo === "reto" ? T.modos.reto[0] + " · " + fechaTxt(op.fecha) : op.modo === "practica" ? T.practicar : T.modos[op.modo] ? T.modos[op.modo][0] : T.resultado;
    pantalla(titulo, h("div", { class: "tv-barra-sup" }, contador, marcador, botonAbandonar(fin)), barra, caja);
    if (op.modo === "reto" && records.reto(op.fecha)) caja.before(h("p", { class: "tv-nota", text: T.retoHecho }));
    if (lista.length < (op.n || lista.length)) caja.before(h("p", { class: "tv-nota", text: T.bancoPequeno(lista.length) }));
    const pintarMarcador = () => {
      contador.textContent = T.preguntaDe(i + 1, lista.length);
      marcador.replaceChildren(h("span", {}, T.puntos + ": ", h("b", { text: total.toLocaleString(lang === "gl" ? "gl-ES" : "es-ES") })), " · ", h("span", {}, T.racha + ": ", h("b", { text: String(racha) })));
      barra.setAttribute("aria-valuenow", String(i)); barra.setAttribute("aria-valuetext", T.preguntaDe(i + 1, lista.length));
      barra.firstChild.style.transform = `scaleX(${i / lista.length})`;
    };
    const siguiente = () => {
      pintarMarcador();
      const p = lista[i];
      pregunta(caja, p, { barajar, limite: op.limite, foco: true, alResponder: r => {
        const pts = M.puntos({ acierto: r.acierto, dificultad: p.dificultad, limite: r.limite, restante: r.restante, rachaPrevia: racha });
        total += pts.total; racha = r.acierto ? racha + 1 : 0;
        respuestas.push({ pregunta: p, acierto: r.acierto, elegida: r.elegida });
        i++;
        barra.setAttribute("aria-valuenow", String(i)); barra.firstChild.style.transform = `scaleX(${i / lista.length})`;
        marcador.querySelector("b").textContent = total.toLocaleString(lang === "gl" ? "gl-ES" : "es-ES");
        explicacion(r.bloque, p, r, pts, i < lista.length ? [T.siguiente, siguiente] : [T.verResultados, fin]);
      } });
    };
    siguiente();
  }

  function resultadosPreguntas(lista, respuestas, total, op) {
    const est = M.estadisticas(respuestas);
    let record = false, compartir;
    if (op.modo === "rapida") record = records.anotar("rapida" + op.n, { v: total, f: fechaHoy() }, "mayor");
    if (op.modo === "reto") records.guardarReto({ f: op.fecha, a: est.aciertos, t: est.total });
    if (op.modo === "reto") compartir = T.compReto(fechaTxt(op.fecha), est.aciertos, est.total);
    else compartir = T.compRapida(est.aciertos, est.total, total);
    const fallos = respuestas.filter(r => !r.acierto);
    pantalla(T.resultado,
      h("div", { class: "tv-res-cab" },
        h("p", { class: "tv-gran" }, h("b", { text: T.aciertos(est.aciertos, est.total) }), h("span", { text: T.puntosN(total) })),
        h("p", { text: T.mejorRacha(est.mejorRacha) }),
        record ? h("p", { class: "tv-record", text: "★ " + T.nuevoRecord }) : null),
      tablaCategorias(est.porCategoria),
      repaso(fallos),
      h("div", { class: "tv-acciones" },
        fallos.length ? h("button", { type: "button", class: "btn lleno", onclick: () => jugarPreguntas(M.crearAzar(Date.now()).barajar(fallos.map(r => r.pregunta)), { modo: "practica" }), text: T.practicar }) : null,
        h("button", { type: "button", class: fallos.length ? "btn" : "btn lleno", onclick: () => otraVez(op), text: T.otraVez }),
        botonCompartir(compartir),
        h("button", { type: "button", class: "btn", onclick: menu, text: T.volverMenu })));
    anunciar(`${T.resultado}: ${T.aciertos(est.aciertos, est.total)}, ${T.puntosN(total)}.`);
  }
  function otraVez(op) {
    if (op.modo === "rapida") jugarPreguntas(M.planificar(banco.preguntas, { n: op.n, dificultad: "progresiva" }), op);
    else if (op.modo === "personalizada") jugarPreguntas(M.planificar(banco.preguntas, { n: op.cfg.n, categorias: op.cfg.elegidas, dificultad: op.cfg.dif || "progresiva" }), op);
    else if (op.modo === "reto") jugarPreguntas(M.retoDiario(banco.preguntas, op.fecha, 5), op);
    else menu();
  }
  function tablaCategorias(por) {
    const filas = banco.categorias.filter(c => por[c.id]);
    if (!filas.length) return null;
    return h("section", { class: "tv-porcat", "aria-labelledby": "tvPorCatT" }, h("h3", { id: "tvPorCatT", text: T.porCategoria }),
      h("ul", {}, filas.map(c => { const x = por[c.id]; return estilo(h("li", {}, icono(c.icono), h("span", { class: "n", text: c.nombre[lang] }), h("span", { class: "v", text: `${x.aciertos}/${x.total}` }),
        h("span", { class: "b", "aria-hidden": "true" }, estilo(h("span", {}), { "--p": String(x.aciertos / x.total) }))), colorDe(c)); })));
  }
  function repaso(fallos) {
    return h("section", { class: "tv-repaso", "aria-labelledby": "tvRepT" }, h("h3", { id: "tvRepT", text: T.repaso }),
      fallos.length ? h("ol", {}, fallos.map(r => { const p = r.pregunta; return h("li", {},
        h("p", { class: "q", text: p.enunciado[lang] }),
        r.elegida != null ? h("p", { class: "mal" }, h("span", { "aria-hidden": "true", text: "✗ " }), T.tuRespuesta + ": ", h("span", { text: p.respuestas[r.elegida][lang] })) : h("p", { class: "mal" }, h("span", { "aria-hidden": "true", text: "✗ " }), T.tiempoAgotado),
        h("p", { class: "ok" }, h("span", { "aria-hidden": "true", text: "✓ " }), T.laCorrecta + ": ", h("b", { text: p.respuestas[p.correcta][lang] })),
        h("p", { class: "tv-expl", text: p.explicacion[lang] }),
        h("p", { class: "tv-fuente", text: T.fuente + ": " + p.fuente[lang] })); })) : h("p", { text: T.sinFallos }));
  }
  function botonCompartir(que) {
    const url = location.origin + location.pathname;
    const texto = T.textoCompartir(que, url);
    const caja = h("span", { class: "tv-comp" });
    const b = h("button", { type: "button", class: "btn", text: T.compartir, onclick: async () => {
      try {
        if (navigator.share) { await navigator.share({ text: texto }); return; }
        await navigator.clipboard.writeText(texto); anunciar(T.copiado);
        caja.querySelector(".tv-copiado") || caja.append(h("span", { class: "tv-copiado tv-nota", text: T.copiado }));
      } catch (e) {
        if (e && e.name === "AbortError") return;
        if (!caja.querySelector("textarea")) caja.append(h("label", { class: "tv-nota", for: "tvTxtComp", text: T.noCopiado }), h("textarea", { id: "tvTxtComp", readonly: true, rows: "3" }, texto));
      }
    } });
    caja.append(b);
    return caja;
  }

  // ---------- Partida clásica (tablero) ----------
  function jugarClasica(alias, limite) {
    const azar = M.crearAzar(Date.now() ^ (Math.random() * 1e9));
    const sel = M.crearSelector(banco.preguntas, { azar, reciclar: true });
    const barajar = M.crearBarajador(azar);
    let st = L.nuevaPartida(alias, { categorias: banco.categorias.map(c => c.id) });
    const respuestas = [];
    const marcador = h("ol", { class: "tv-jug", "aria-label": T.clasificacion });
    const svg = s("svg", { class: "tv-tab", viewBox: "0 0 400 400", role: "img", "aria-labelledby": "tvTabT tvTabD" });
    const tit = s("title", { id: "tvTabT" }, T.tablero), desc = s("desc", { id: "tvTabD" });
    svg.append(tit, desc);
    const accion = h("div", { class: "tv-accion" });
    const salir = botonAbandonar(() => { st = L.abandonar(st); final(); });
    pantalla(T.cfgClasica, h("div", { class: "tv-barra-sup" }, h("span", { class: "tv-cont", id: "tvRonda" }), salir),
      h("div", { class: "tv-juego" }, h("div", { class: "tv-tabcaja" }, svg), h("div", { class: "tv-lado" }, marcador, accion)));
    const geo = i => { const a = (-90 + i * 15) * Math.PI / 180; return [200 + 162 * Math.cos(a), 200 + 162 * Math.sin(a)]; };
    const nombreCasilla = (i, j) => {
      const c = st.tablero[i], cat = c.cat && CAT[c.cat];
      if (c.tipo === "gracia") return T.casilla.gracia;
      if (c.tipo === "vela") return j && j.velas.includes(c.cat) ? T.casilla.velaHecha(cat.nombre[lang]) : T.casilla.vela(cat.nombre[lang]);
      return cat ? T.casilla.pregunta(cat.nombre[lang]) : T.casilla.libre;
    };

    function pintarTablero() {
      const j = L.actual(st);
      svg.replaceChildren(tit, desc);
      svg.append(s("circle", { cx: 200, cy: 200, r: 162, class: "tv-camino" }));
      st.tablero.forEach((c, i) => {
        const [x, y] = geo(i), cat = c.cat && CAT[c.cat];
        const g = s("g", { class: "tv-cas tv-cas-" + c.tipo + (st.destinos.includes(i) ? " destino" : ""), transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
        if (cat) g.style.setProperty("--cat", cat.color);
        if (c.tipo === "vela") {
          g.append(s("rect", { x: -19, y: -19, width: 38, height: 38, rx: 7, transform: "rotate(45)" }));
          g.append(s("svg", { x: -12, y: -12, width: 24, height: 24, viewBox: "0 0 24 24", class: "tv-cas-ic" }, s("path", { d: ICONOS[cat.icono] })));
        } else if (c.tipo === "gracia") {
          g.append(s("circle", { r: 13 }), s("svg", { x: -10, y: -10, width: 20, height: 20, viewBox: "0 0 24 24", class: "tv-cas-ic" }, s("path", { d: ICONOS.gracia })));
        } else {
          g.append(s("circle", { r: 13 }));
          if (cat) g.append(s("svg", { x: -8.5, y: -8.5, width: 17, height: 17, viewBox: "0 0 24 24", class: "tv-cas-ic" }, s("path", { d: ICONOS[cat.icono] })));
        }
        if (st.destinos.includes(i)) { g.append(s("circle", { r: 25, class: "tv-aro" })); g.addEventListener("click", () => mover(i)); }
        svg.append(g);
      });
      // Candelabro del jugador en turno, en el centro
      const can = s("g", { class: "tv-candelabro", transform: "translate(200 205)" });
      can.append(s("path", { class: "tv-brazo", d: "M-105 10 Q0 70 105 10 M0 40 V88 M-30 92 H30" }));
      st.categorias.forEach((id, k) => {
        // Cada vela se apoya en el brazo curvo del candelabro (curva de Bézier de M-105 10 Q0 70 105 10)
        const cat = CAT[id], x = -100 + k * 40, t = (x + 105) / 210, y = 10 * (1 - t) * (1 - t) + 140 * t * (1 - t) + 10 * t * t;
        const on = j.velas.includes(id);
        const v = s("g", { class: "tv-vela" + (on ? " on" : ""), transform: `translate(${x} ${(y - 30).toFixed(1)})` });
        v.style.setProperty("--cat", cat.color);
        v.append(s("rect", { x: -7, y: -14, width: 14, height: 44, rx: 2, class: "cuerpo" }));
        v.append(s("path", { class: "llama", d: "M0 -34 C-7 -24 -7 -18 0 -14 C7 -18 7 -24 0 -34Z" }));
        v.append(s("svg", { x: -6, y: 0, width: 12, height: 12, viewBox: "0 0 24 24", class: "tv-vela-ic" }, s("path", { d: ICONOS[cat.icono] })));
        can.append(v);
      });
      can.append(s("text", { class: "tv-can-txt", y: -96, "text-anchor": "middle" }, j.alias));
      can.append(s("text", { class: "tv-can-sub", y: -76, "text-anchor": "middle" }, T.velasDe(j.velas.length, st.categorias.length)));
      svg.append(can);
      // Fichas
      st.jugadores.forEach((p, k) => {
        const [x, y] = geo(p.pos), off = st.jugadores.length > 1 ? [[-9, -9], [9, -9], [-9, 9], [9, 9]][k] : [0, 0];
        svg.append(s("g", { class: "tv-ficha f" + (k + 1) + (k === st.turno ? " turno" : ""), transform: `translate(${(x + off[0]).toFixed(1)} ${(y + off[1]).toFixed(1)})` },
          s("circle", { r: 10 }), s("text", { y: 4, "text-anchor": "middle" }, String(k + 1))));
      });
      desc.textContent = T.tableroDesc(st.jugadores.map(p => T.posicion(p.alias, nombreCasilla(p.pos, p))).join(" "));
    }

    function pintarMarcador() {
      document.getElementById("tvRonda").textContent = T.ronda(st.ronda);
      marcador.replaceChildren(...st.jugadores.map((p, k) => h("li", { class: "tv-j" + (k === st.turno && st.fase !== "fin" ? " turno" : ""), "aria-current": k === st.turno && st.fase !== "fin" ? "step" : null },
        h("span", { class: "tv-num f" + (k + 1), "aria-hidden": "true", text: String(k + 1) }),
        h("span", { class: "tv-jn" }, h("b", { text: p.alias }), k === st.turno && st.fase !== "fin" ? h("span", { class: "tv-enjuego", text: T.enJuego }) : null),
        h("span", { class: "tv-mini", role: "img", "aria-label": T.velasDe(p.velas.length, st.categorias.length) + ": " + st.categorias.map(id => CAT[id].corto[lang] + " " + (p.velas.includes(id) ? T.encendida : T.apagada)).join(", ") },
          st.categorias.map(id => estilo(h("span", { class: "m" + (p.velas.includes(id) ? " on" : "") }, icono(CAT[id].icono)), colorDe(CAT[id])))),
        h("span", { class: "tv-jp", text: T.puntosN(p.puntos) }))));
    }

    function pintar(mensaje) {
      pintarTablero(); pintarMarcador();
      const j = L.actual(st);
      if (st.fase === "tirar") {
        const finalToca = j.velas.length === st.categorias.length;
        const b = h("button", { type: "button", class: "btn lleno tv-dado-b", onclick: tirar }, finalToca ? T.preguntaFinal : [dado(null), T.tirar]);
        accion.replaceChildren(mensaje ? h("p", { class: "tv-msg", text: mensaje }) : null, h("p", { class: "tv-turno", text: T.turnoDe(j.alias) }), finalToca ? h("p", { text: T.preguntaFinalTxt }) : null, b);
        b.focus({ preventScroll: true });
      } else if (st.fase === "elegir") {
        const ops = st.destinos.map(d => {
          const adelante = d === (j.pos + st.dado) % 24 || (st.destinos.length === 1);
          return h("button", { type: "button", class: "tv-dest", onclick: () => mover(d) }, h("span", { class: "dir", "aria-hidden": "true", text: adelante ? "↻" : "↺" }), h("span", {}, h("b", { text: (adelante ? T.avanzar : T.retroceder) + ": " }), nombreCasilla(d, j)));
        });
        accion.replaceChildren(h("p", { class: "tv-turno", text: T.turnoDe(j.alias) }), h("p", { class: "tv-sacado" }, dado(st.dado), h("span", { text: T.hasSacado(st.dado) })), h("div", { class: "tv-dests" }, ops));
        ops[0].focus({ preventScroll: true });
      }
    }
    function dado(n) {
      const pips = { 1: [[12, 12]], 2: [[7, 7], [17, 17]], 3: [[7, 7], [12, 12], [17, 17]], 4: [[7, 7], [17, 7], [7, 17], [17, 17]], 5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]], 6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]] };
      return s("svg", { class: "tv-dado", viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, s("rect", { x: 1.5, y: 1.5, width: 21, height: 21, rx: 4 }), (pips[n] || pips[5]).map(([x, y]) => s("circle", { cx: x, cy: y, r: 2 })));
    }
    function tirar() {
      st = L.tirar(st, azar);
      if (st.fase === "responder") return preguntar();
      if (quieto()) { pintar(); anunciar(T.hasSacado(st.dado)); return; }
      // Pequeña animación del dado (sin ella si se prefiere menos movimiento)
      const b = accion.querySelector(".tv-dado-b"); let k = 0;
      b.setAttribute("aria-disabled", "true");
      const t = setInterval(() => { b.firstChild.replaceWith(dado(1 + (k % 6))); if (++k > 6) { clearInterval(t); pintar(); anunciar(T.hasSacado(st.dado)); } }, 60);
      limpiar.push(() => clearInterval(t));
    }
    function mover(d) {
      if (st.fase !== "elegir") return;
      st = L.elegir(st, d);
      if (st.fase === "tirar") { const j = L.actual(st); pintar(T.graciaTxt(j.alias)); anunciar(T.graciaTxt(j.alias)); return; }
      preguntar();
    }
    function preguntar() {
      pintarTablero(); pintarMarcador();
      const j = L.actual(st), q = L.pedido(st, azar);
      const p = sel.siguiente({ categoria: q.categoria, dificultad: q.dificultad });
      if (!p) { st = Object.assign({}, st, { fase: "tirar" }); pintar(); return; }
      const caja = h("div", { class: "tv-zona" });
      accion.replaceChildren(h("p", { class: "tv-turno", text: st.final ? T.preguntaFinal + " · " + j.alias : T.turnoDe(j.alias) }), caja);
      pregunta(caja, p, { barajar, limite, alResponder: r => {
        const antes = st;
        respuestas.push({ pregunta: p, acierto: r.acierto, elegida: r.elegida, jugador: antes.turno });
        st = L.responder(st, p, r.acierto, { limite: r.limite, restante: r.restante });
        const yo = antes.jugadores[antes.turno], sig = L.actual(st);
        let msg;
        if (st.fase === "fin") msg = null;
        else if (st.ultima.vela) msg = T.velaEncendida(CAT[st.ultima.vela].nombre[lang], yo.alias) + " " + T.aciertoSigue(yo.alias);
        else if (r.acierto) msg = T.aciertoSigue(yo.alias);
        else msg = st.jugadores.length > 1 ? T.falloPasa(sig.alias) : T.falloSolo;
        pintarTablero(); pintarMarcador();
        explicacion(r.bloque, p, r, st.ultima ? st.ultima.puntos : null, [st.fase === "fin" ? T.verResultados : T.continuar, () => (st.fase === "fin" ? final() : pintar(msg))],
          msg ? h("p", { class: "tv-msg" + (st.ultima && st.ultima.vela ? " vela" : ""), text: msg }) : null);
      } });
    }
    function final() {
      const gan = st.ganador != null ? st.jugadores[st.ganador] : null, solo = st.jugadores.length === 1;
      let record = false, compartir = null;
      if (gan && solo) {
        const n = respuestas.length;
        record = records.anotar("clasica", { v: n, f: fechaHoy() }, "menor");
        compartir = T.compClasica(n);
      }
      const est = M.estadisticas(respuestas);
      const fallos = respuestas.filter(r => !r.acierto);
      pantalla(gan ? (solo ? T.hasGanado : T.gana(gan.alias)) : T.terminada,
        gan ? h("div", { class: "tv-victoria", "aria-hidden": "true" }, st.categorias.map(id => estilo(h("span", { class: "v" }, icono("vela")), colorDe(CAT[id])))) : null,
        record ? h("p", { class: "tv-record", text: "★ " + T.nuevoRecord }) : null,
        h("section", { class: "tv-clasif", "aria-labelledby": "tvClasT" }, h("h3", { id: "tvClasT", text: T.clasificacion }),
          h("ol", {}, L.clasificacion(st).map(p => h("li", {}, h("span", { class: "tv-num f" + p.n, "aria-hidden": "true", text: String(p.n) }), h("b", { text: p.alias }),
            h("span", { text: `${T.velasDe(p.velas.length, st.categorias.length)} · ${T.aciertos(p.aciertos, p.aciertos + p.fallos)} · ${T.puntosN(p.puntos)}` }))))),
        solo ? h("p", { text: T.mejorRacha(est.mejorRacha) }) : null,
        tablaCategorias(est.porCategoria),
        repaso(fallos),
        h("div", { class: "tv-acciones" },
          fallos.length ? h("button", { type: "button", class: "btn", onclick: () => jugarPreguntas(M.crearAzar(Date.now()).barajar([...new Map(fallos.map(r => [r.pregunta.id, r.pregunta])).values()]), { modo: "practica" }), text: T.practicar }) : null,
          h("button", { type: "button", class: "btn lleno", onclick: () => jugarClasica(alias, limite), text: T.otraVez }),
          compartir ? botonCompartir(compartir) : null,
          h("button", { type: "button", class: "btn", onclick: menu, text: T.volverMenu })));
      anunciar(gan ? (solo ? T.hasGanado : T.gana(gan.alias)) : T.terminada);
    }
    pintar();
    anunciar(T.turnoDe(L.actual(st).alias));
  }

  cargar();
})();
