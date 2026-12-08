/* Cofradía Manager 2.0 — jornada del Jueves Santo (sala de control por horas, con el cortejo en el plano esquemático)
 * e informe de la Semana Santa. Usa el núcleo de manager-ui.js. */
(function (global) {
  "use strict";
  const U = global.ManagerUI;
  if (!U) return;
  const { M, K, CAL, T, L, h, s, icono, anunciar, nivel, barra, anillo, dato, seccion, hora, quieto } = U;
  const st = U.est;
  let notaJ = null, animacion = null;

  // Siluetas genéricas del cortejo (no representan las imágenes): cruz, hachones, tronos y bandas
  const SILUETA = { cruz: "M-2 -14h4v6h6v4h-6v14h-4V-4h-6v-4h6z", hachones: "M-1 -12c-3 3-3 5 0 7 3-2 3-4 0-7zM-1.5 -5h3V12h-3z", trono: "M-12 2h24v5h-24zM-10 7v4M10 7v4M-7 2v-6h14v6M0 -12v8", banda: "M-6 6a3 3 0 1 0 0 .1M4 4a3 3 0 1 0 0 .1M-3 6V-8l10-2v14", mantilla: "M0 -10a5 5 0 0 0-5 5c0 5 2 7 2 12h6c0-5 2-7 2-12a5 5 0 0 0-5-5z" };
  const ELEM = { gaitas: "banda", cruz: "cruz", hachones: "hachones", ecce: "trono", "banda-misericordia": "banda", mantillas: "mantilla", clemencia: "trono", naval: "banda" };
  // Posición a lo largo de un tramo (fracción 0–1)
  function enTramo(t, f) {
    const p = t.puntos; if (p.length < 2) return p[0];
    const l = []; let tot = 0; for (let i = 1; i < p.length; i++) { const x = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); l.push(x); tot += x; }
    let dd = lim01(f) * tot, i = 0; while (i < l.length - 1 && dd > l[i]) dd -= l[i++];
    const a = p[i], b = p[i + 1], k = l[i] ? dd / l[i] : 0; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }
  const lim01 = v => Math.max(0, Math.min(1, v));
  // Dibuja el cortejo: la cabeza en el tramo actual y los demás elementos detrás, por los tramos anteriores
  function dibujarCortejo(svg, idx, f) {
    const g = svg.querySelector("g.cortejo") || svg.appendChild(s("g", { class: "cortejo" }));
    g.replaceChildren();
    const tramos = st.D.tramos.filter(t => t.puntos.length > 1), orden = st.S.temporada.cortejo.orden;
    orden.forEach((id, k) => {
      let pos = idx + f - k * 0.18, i = Math.floor(pos);
      if (pos < 0) { pos = 0; i = 0; }
      const t = tramos[Math.min(i, tramos.length - 1)], [x, y] = enTramo(t, pos - i);
      g.append(s("g", { class: "el " + (ELEM[id] || "trono"), transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1.6)` }, s("circle", { r: 15, class: "halo" }), s("path", { d: SILUETA[ELEM[id] || "trono"] })));
    });
  }
  function jueves() {
    const r = K.faseJueves(st.D, st.C, st.S); st.S = r.estado;
    const info = r.info, j = st.S.temporada.jueves, fase = M.FASES[j.fase], dd = U.d();
    const ret = j.retraso + (j.retrasoRuta || 0);
    const llegada = M.horaLlegada(dd, st.S.temporada);
    const tramosV = st.D.tramos.filter(t => t.puntos.length > 1);
    const idxTramo = Math.min(j.tramo, tramosV.length - 1);
    const progreso = fase === "procesion" ? Math.round(j.tramo / st.D.tramos.length * 100) : ["regreso", "evaluacion"].includes(fase) ? 100 : 0;
    const coord = Math.round(Math.max(0, Math.min(100, (Object.values(st.S.temporada.bandas).reduce((a, b) => a + (b.confirmada ? b.coordinacion : 0), 0) / st.D.bandas.length) - ret / 3)));
    const segu = Math.round(Math.max(0, Math.min(100, st.S.temporada.ind.seguridad * 0.6 + 30 + j.seguridad)));
    const linea = h("ol", { class: "mg-horas" }, M.FASES.slice(0, 9).map((f, i) => h("li", { class: i < j.fase ? "hecha" : i === j.fase ? "act" : "", "aria-current": i === j.fase ? "step" : null }, h("span", { class: "hh", text: T.horas[f] }), h("span", { class: "t", text: T.horasTxt[f] }))));
    const tarjeta = h("div", { class: "mg-jtarjeta" }, h("p", { class: "mg-jhora" }, icono("reloj"), `${T.horas[fase]}${ret && ["procesion", "regreso"].includes(fase) ? ` (+${ret} min)` : ""} · ${T.horasTxt[fase]}`), h("h3", { tabindex: "-1", text: T.fases[fase] }));
    if (notaJ) { tarjeta.append(h("p", { class: "mg-jnota" }, icono("check"), notaJ)); notaJ = null; }
    tarjeta.append(...detalleFase(info));
    tarjeta.append(h("ul", { class: "mg-ops" }, info.opciones.map(op => {
      const [t, d] = op.startsWith("inc-") ? [L(st.D.jueves.incidencias.find(x => x.id === info.incidencia).opciones[+op.slice(4)].texto), ""] : (T.opJ2[op] || T.opJ[op] || [op, ""]);
      return h("li", {}, h("button", { type: "button", class: "mg-op" + (op === "suspender" ? " susp" : ""), onclick: () => decidir(op, t, info) }, h("span", { class: "n", text: t }), d ? h("span", { class: "d", text: d }) : null));
    })));
    const sala = h("aside", { class: "mg-sala", "aria-label": T.salaControl }, h("h3", { class: "mg-sala-t", text: T.salaControl }),
      h("dl", { class: "mg-datos" }, dato(T.progresoProc, progreso + " %", progreso), dato(T.horaEstimada, hora(llegada.llegada)), dato(T.coordEstado, coord + " %", coord), dato(T.seguridadEstado, segu + " %", segu)),
      h("p", { class: "mg-viento" }, icono("viento"), T.vientoJ(j.viento || 0)),
      h("div", { class: "mg-rec-mapa" }, U.mapa({ tramo: fase === "procesion" && tramosV[idxTramo] ? tramosV[idxTramo].id : null, hechos: tramosV.slice(0, fase === "procesion" ? idxTramo : ["regreso", "evaluacion"].includes(fase) ? tramosV.length : 0).map(t => t.id), etiqueta: T.cortejoMapa })), h("p", { class: "mg-nota", text: T.cortejoMapa }));
    U.pantalla("mg-jueves", T.juevesDe(CAL.fechaLarga(dd.temporada.jueves, U.lang), st.S.anio), h("p", { class: "mg-intro", text: T.juevesIntro }), linea,
      h("div", { class: "mg-jcuerpo con-mapa" }, tarjeta, sala));
    const svg = U.raiz.querySelector(".mg-sala .mg-mapa");
    if (fase === "procesion" && svg && !info.terminado) {
      if (animacion) cancelAnimationFrame(animacion);
      if (quieto()) dibujarCortejo(svg, idxTramo, 0.5);
      else { const ini = performance.now(), dur = 2600; const paso = ahora => { if (!svg.isConnected) return; const f = Math.min(1, (ahora - ini) / dur); dibujarCortejo(svg, idxTramo, f * 0.8); if (f < 1) animacion = requestAnimationFrame(paso); }; animacion = requestAnimationFrame(paso); }
    } else if (svg && ["cortejo", "seguridad", "decision"].includes(fase)) dibujarCortejo(svg, 0, 0);
    U.raiz.querySelector(".mg-jtarjeta h3").focus({ preventScroll: true });
  }
  U.jueves = jueves;
  function detalleFase(info) {
    const out = [], e = st.S.temporada, j = e.jueves;
    const cieloIc = c => ["lluvia", "fuerte", "llovizna"].includes(c) ? "lluvia" : c === "despejado" ? "sol" : "nube";
    switch (info.fase) {
      case "meteo": out.push(h("p", { class: "mg-cielo" }, icono(cieloIc(info.cielo), "grande"), h("b", { text: T.cielos[info.cielo] })), h("p", { text: T.probLluvia(info.p) }), h("p", { class: "mg-nota", text: T.previsionNota })); break;
      case "llevadores": out.push(h("ul", { class: "mg-lista" }, Object.keys(info.presentes).map(id => { const n = info.presentes[id], o = info.objetivo[id]; return h("li", { class: n >= o ? "ok" : n >= info.minimo[id] ? "" : "mal" }, icono(n >= o ? "check" : "alerta"), h("b", { text: U.nombre("equipos", id) + ": " }), T.presentes(n, o), ` (${T.minimoSeguro(info.minimo[id])}) · ${T.preparacion}: ${info.preparacion[id]} %`); }))); break;
      case "patrimonio": out.push(info.sinPreparar.length ? h("ul", { class: "mg-lista mal" }, info.sinPreparar.map(id => h("li", {}, icono("alerta"), `${U.nombre("patrimonio", id)} — ${T.sinPreparar}`))) : h("p", { class: "mg-ok" }, icono("check"), T.todoListo)); break;
      case "bandas": out.push(h("ul", { class: "mg-lista" }, st.D.bandas.map(b => { const x = e.bandas[b.id]; const sin = !x.confirmada, poca = info.pocaCoordinacion.includes(b.id); return h("li", { class: sin ? "mal" : poca ? "" : "ok" }, icono(sin ? "cruzX" : poca ? "alerta" : "check"), h("b", { text: L(b.nombre) + ": " }), sin ? T.bandasSinConfirmar : `${T.coordinacion} ${Math.round(x.coordinacion)} %${poca ? " · " + T.pocaCoord : ""}`); }))); break;
      case "cortejo": out.push(h("p", { class: info.aprobado ? "mg-ok" : "mg-aviso" }, icono(info.aprobado ? "check" : "alerta"), info.aprobado ? T.ordenOk : T.ordenNo), h("ol", { class: "mg-lista num" }, e.cortejo.orden.map(id => h("li", { text: L(st.D.cortejo.find(c => c.id === id).nombre) }))), h("p", { class: "mg-nota", text: T.llegadaPart })); break;
      case "seguridad": out.push(h("ul", { class: "mg-lista" }, st.D.tramos.map(t => h("li", { class: info.flojos.includes(t.id) ? "mal" : "ok" }, icono(info.flojos.includes(t.id) ? "alerta" : "check"), `${L(t.nombre)}: ${T.estadoTramo(e.tramos[t.id])}`))), h("p", { class: "mg-nota" }, `${T.planB}: ${info.planB ? T.si : T.no} · ${T.planLluvia}: ${info.planLluvia ? T.si : T.no}`)); break;
      case "decision": out.push(h("p", { class: "mg-cielo" }, icono(cieloIc(info.cielo), "grande"), h("b", { text: T.cielos[info.cielo] })), h("p", { class: "mg-viento" }, icono("viento"), T.vientoJ(j.viento || 0)), h("p", { class: "mg-riesgo n-" + (info.riesgo >= 60 ? "critico" : info.riesgo >= 40 ? "bajo" : info.riesgo >= 25 ? "medio" : "alto"), text: T.riesgo(info.riesgo) }), j.retraso ? h("p", { text: T.retraso(j.retraso) }) : null, !Object.values(j.pasos).some(Boolean) ? h("p", { class: "mg-aviso" }, icono("alerta"), T.sinPasos) : null, h("p", { class: "mg-nota", text: T.juevesIntro })); break;
      case "procesion": {
        if (info.terminado) break;
        const t = st.D.tramos.find(x => x.id === info.tramo);
        out.push(h("p", { class: "mg-tramo" }, icono("mapa"), h("b", { text: T.enTramo(L(t.nombre)) })), info.retraso ? h("p", { class: "mg-nota", text: T.retraso(info.retraso) }) : null);
        if (info.lluvia) out.push(h("p", { class: "mg-aviso" }, icono("lluvia"), T.empiezaLluvia));
        if (info.incidencia) out.push(h("p", { class: "mg-aviso" }, icono("alerta"), L(st.D.jueves.incidencias.find(x => x.id === info.incidencia).texto)));
        break;
      }
      case "regreso": out.push(h("p", { text: j.suspendida ? T.suspendidaTxt : T.entradaTxt }), !j.suspendida && info.llegada ? h("p", {}, T.salida(hora(info.llegada.salida)), " · ", T.llegada(hora(info.llegada.llegada))) : null); break;
    }
    return out;
  }
  function decidir(op, texto, info) {
    try { st.S = K.decidirJueves(st.D, st.C, st.S, op); } catch (err) { anunciar(err.message); return; }
    const inc = op.startsWith("inc-") && st.D.jueves.incidencias.find(x => x.id === info.incidencia);
    notaJ = inc ? `${texto}: ${L(inc.opciones[+op.slice(4)].resultado)}` : texto;
    anunciar(notaJ);
    U.autoguardar();
    if (st.S.etapa === "jueves") jueves(); else U.abrir();
  }

  // ---------- Informe de la Semana Santa ----------
  function informeTemporada() {
    const S0 = st.S, I = S0.temporada ? (S0.temporada.informe || M.evaluar(U.d(), S0.temporada)) : null;
    if (!I) { U.abrir(); return; }
    const res = [];
    if (I.suspendida) res.push(I.responsable ? T.resumenResponsable : T.resumenEvitable);
    else if (I.imprudente) res.push(T.resumenImprudente);
    if (!I.suspendida) res.push(I.regresoAnticipado ? T.resumenRegreso : I.corto ? T.resumenCorto : T.resumenSalio);
    if (!I.suspendida && Object.values(I.pasos).filter(Boolean).length === 1) res.push(T.soloUnPaso);
    if (I.llegada) res.push(`${T.salida(hora(I.llegada.salida))} · ${T.llegada(hora(I.llegada.llegada))}`);
    const carrera = S0.modo === "carrera";
    const sig = carrera ? (S0.anio === 2031 ? T.verAniversario : T.continuarBtn) : null;
    U.pantalla("mg-informe", T.informeDe(S0.anio),
      h("div", { class: "mg-inf-cab" }, anillo(I.global, 130, T.puntuacion), h("div", {}, h("p", { class: "mg-nivel", text: T.niveles[I.nivel] }), h("p", { class: "mg-nota", text: `${L(U.dif().nombre)} · ${T.tareasHechas(I.tareas.hechas, I.tareas.total)}` }), res.map(r => h("p", { text: r })))),
      seccion(T.puntuacion, h("ul", { class: "mg-indic" }, Object.entries(I.ind).map(([k, v]) => h("li", { class: "n-" + nivel(v) }, h("span", { class: "t", text: T.indicadores[k] }), barra(v, T.indicadores[k]), h("span", { class: "v", text: v + " %" }))))),
      h("div", { class: "mg-dos" },
        seccion(T.decisionesClave, I.claves.length ? h("ul", { class: "mg-lista" }, I.claves.map(r => { const ev = st.D.eventos.find(x => x.id === r.id); return h("li", {}, h("b", { text: L(ev.titulo) + ": " }), L(ev.opciones[r.op].texto)); })) : h("p", { class: "mg-nota", text: T.sinClaves })),
        seccion(T.recomendaciones, h("ul", { class: "mg-lista" }, I.recomendaciones.map(k => h("li", {}, icono("estrella"), T.reco[k]))))),
      h("p", { class: "mg-nota", text: T.nota }),
      h("div", { class: "mg-acc" },
        carrera && S0.etapa === "informe" ? h("button", { type: "button", class: "btn lleno", onclick: () => { st.S = K.continuar(st.D, st.C, st.S); U.autoguardar(); st.dep = "inicio"; U.abrir(); }, text: sig }) : null,
        !carrera ? h("button", { type: "button", class: "btn lleno", onclick: U.elegir, text: T.otraTemporada }) : null,
        h("button", { type: "button", class: "btn", onclick: U.exportar, text: T.exportar }),
        h("a", { class: "btn", href: U.R + (U.lang === "gl" ? "gl/" : "") + "juegos/", text: T.volverJuegos })));
  }
  U.informeTemporada = informeTemporada;
  void K;
})(typeof window !== "undefined" ? window : globalThis);
