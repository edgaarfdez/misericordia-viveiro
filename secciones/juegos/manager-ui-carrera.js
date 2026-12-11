/* Cofradía Manager 2.0 — interfaz del modo carrera: departamentos, planificación anual, bandeja, proyectos y documental,
 * estadísticas, balance anual, aniversario y memoria final, tutorial y guía. Usa el núcleo de manager-ui.js. */
(function (global) {
  "use strict";
  const U = global.ManagerUI;
  if (!U) return;
  const { M, K, CAL, T, L, h, s, icono, anunciar, notificar, lim, nivel, barra, anillo, dato, seccion, rango, foto } = U;
  const st = U.est;
  const C = () => st.C, S = () => st.S;
  const nomEq = id => L((st.D.equipos.find(q => q.id === id) || {}).nombre) || id;
  const ficha = id => C().fichas.find(f => f.id === id);
  const nomPieza = id => { const f = ficha(id), p = st.D.patrimonio.find(x => x.id === id); return L((p && p.nombre) || (f && f.nombre)) || id; };
  const nomProy = id => L((C().proyectos.find(p => p.id === id) || {}).nombre) || id;
  const nomEv = id => L((C().eventos_carrera.find(e => e.id === id) || {}).titulo) || id;
  const enSemanas = () => S().etapa === "semanas";
  U.nomProy = nomProy; U.nomPieza = nomPieza;

  // ---------- Gráficos (SVG propio, sin librerías) ----------
  function linea(series, etiquetas, opts) {
    const o = opts || {}, w = 520, hh = o.alto || 180, pad = 34, maxV = o.max || Math.max(10, ...series.flatMap(x => x.v.filter(v => v != null))), minV = o.min || 0;
    const X = i => pad + (etiquetas.length < 2 ? (w - pad * 2) / 2 : i * (w - pad * 2) / (etiquetas.length - 1)), Y = v => hh - 24 - (v - minV) / Math.max(1, maxV - minV) * (hh - 44);
    const desc = series.map(x => `${x.nombre}: ${x.v.map((v, i) => `${etiquetas[i]} ${v == null ? "—" : Math.round(v)}`).join(", ")}`).join(". ");
    const svg = s("svg", { class: "mg-graf2", viewBox: `0 0 ${w} ${hh}`, role: "img", "aria-label": (o.titulo ? o.titulo + ". " : "") + desc },
      [0, 0.5, 1].map(f => s("line", { x1: pad, x2: w - pad, y1: Y(minV + f * (maxV - minV)), y2: Y(minV + f * (maxV - minV)), class: "rej" })),
      [0, 0.5, 1].map(f => s("text", { x: pad - 6, y: Y(minV + f * (maxV - minV)) + 4, "text-anchor": "end", class: "eje" }, String(Math.round(minV + f * (maxV - minV))))),
      etiquetas.map((e, i) => s("text", { x: X(i), y: hh - 6, "text-anchor": "middle", class: "eje" }, String(e))),
      series.map((x, k) => { const pts = x.v.map((v, i) => v == null ? null : `${X(i)},${Y(v)}`).filter(Boolean); return s("g", { class: "serie s" + k }, pts.length > 1 ? s("polyline", { points: pts.join(" ") }) : null, x.v.map((v, i) => v == null ? null : s("circle", { cx: X(i), cy: Y(v), r: 4 }))); }));
    return h("figure", { class: "mg-graf-f" }, svg, series.length > 1 ? h("figcaption", { class: "mg-leyenda" }, series.map((x, k) => h("span", { class: "s" + k }, h("i", { "aria-hidden": "true" }), x.nombre))) : o.titulo ? h("figcaption", { text: o.titulo }) : null);
  }
  U.linea = linea;

  // ---------- Asistente ----------
  function asistenteUI(max) {
    const lista = K.asistente(st.D, C(), S()).slice(0, max || 8);
    const txt = x => { const f = T.asistente[x.clave]; if (!f) return ""; switch (x.clave) {
      case "agotado": case "fatiga": return f(nomEq(x.eq)); case "tarea": return f(L(st.D.tareas.find(t => t.id === x.tarea).nombre), x.semanas);
      case "revision-especial": case "revisar": return f(nomPieza(x.id)); case "conservar": return f(nomPieza(x.id), x.cond);
      case "documental": case "proyecto-bloqueado": case "proyecto-retraso": return f(nomProy(x.p)); case "proyecto-fondos": return f(nomProy(x.p), x.coste);
      case "prerrequisito": return f(nomProy(x.p), nomProy(x.para)); default: return f(); } };
    return seccion(T.asistenteTitulo, h("p", { class: "mg-nota", text: T.asistenteNota }),
      lista.length ? h("ul", { class: "mg-asist" }, lista.map(x => h("li", { class: "n-" + x.nivel }, h("span", { class: "nv" }, icono(x.nivel === "critico" ? "alerta" : x.nivel === "aviso" ? "info" : "estrella"), T.nivelAviso[x.nivel]), h("span", { class: "t", text: txt(x) }),
        x.accion ? (x.accion.tipo === "temporada" ? U.botonAccion(x.accion.id, x.accion.obj, T.hacerlo) : U.botonCarrera(x.accion.id, x.accion.obj, T.hacerlo)) : null))) : h("p", { class: "mg-ok" }, icono("check"), T.sinAvisos));
  }

  // ---------- Bandeja ----------
  function mensajeUI(m, compacto) {
    const S0 = S(), ev = m.ev && C().eventos_carrera.find(e => e.id === m.ev);
    const abierto = m.tipo === "decision" && !["resuelto", "caducado"].includes(m.estado);
    const quedan = abierto ? m.vence - S0.reloj : null;
    const de = L(C().remitentes[m.depto]) || "";
    let titulo, cuerpo;
    if (ev) { titulo = L(ev.titulo); cuerpo = L(ev.texto); }
    else { const P = T.plantillas, f = P[m.plantilla]; titulo = !f ? "" : m.plantilla === "fase" ? f(nomProy(m.p), L((C().proyectos.find(p => p.id === m.p).fases.find(x => x.id === m.f) || {}).nombre)) : m.plantilla === "revision" ? f(nomPieza(m.id), m.cond) : m.plantilla === "asesoramiento" ? f(nomPieza(m.id)) : m.plantilla === "logro" ? f(L((C().logros.find(l => l.id === m.id) || {}).nombre)) : m.plantilla === "anual" ? f(m.anio) : f(nomProy(m.p)); }
    const li = h("li", { class: `mg-msg p-${m.prioridad || "baja"} e-${m.estado}${abierto ? " abierto" : ""}` });
    const cab = h("div", { class: "mg-msg-cab" }, h("span", { class: "mg-prio", text: T.prioridad[m.prioridad || "baja"] }), ev ? h("span", { class: "mg-cat", text: T.cats[ev.cat] || "" }) : null, h("span", { class: "de", text: `${T.deQuien}: ${de}` }), h("span", { class: "f", text: String(m.anio) }));
    li.append(cab, h("h4", { text: titulo }));
    if (cuerpo && !compacto) li.append(h("p", { text: cuerpo }));
    if (abierto && ev) {
      li.append(h("p", { class: "mg-plazo" + (quedan <= 0 ? " ya" : "") }, icono("reloj"), T.vence(quedan)));
      if (!compacto) li.append(h("ul", { class: "mg-ops" }, ev.opciones.map((o, k) => {
        const falta = o.coste && K.disponible(S0, o.coste.fondo) < o.coste.v;
        return h("li", {}, h("button", { type: "button", class: "mg-op", "data-k": `msg:${m.n}:${k}`, "aria-disabled": falta ? "true" : null, onclick: () => {
          if (falta) { anunciar(T.motivosC["sin-fondos"]); return; }
          if (U.hacer(x => K.responder(st.D, C(), x, m.n, k), null, `msg:${m.n}`)) notificar(L(o.resultado));
        } }, h("span", { class: "n", text: L(o.texto) }), o.coste ? h("span", { class: "c" }, icono("billete"), `${o.coste.v} € · ${T.fondos[o.coste.fondo][0]}`) : null, falta ? h("span", { class: "m", text: T.motivosC["sin-fondos"] }) : null));
      })), h("p", { class: "mg-nota" }, h("b", { text: T.sinRespuesta + ": " }), L(ev.opciones[ev.sin_respuesta].texto) + (ev.consecuencia ? ". " + L(ev.consecuencia) : "")));
      else li.append(h("button", { type: "button", class: "btn", "data-k": `msg:${m.n}`, onclick: () => { st.filtro = "pendientes"; U.irDep("bandeja"); }, text: T.abrir }));
    } else if (ev && m.op != null) li.append(h("p", { class: "mg-nota" }, icono(m.estado === "caducado" ? "alerta" : "check"), m.estado === "caducado" ? T.caducado + ": " : T.respondido(""), L(ev.opciones[m.op].texto), " — ", L(ev.opciones[m.op].resultado)));
    return li;
  }
  function vBandeja(c) {
    const S0 = S(), f = st.filtro;
    const lista = S0.bandeja.slice().reverse().filter(m => f === "todos" || (f === "pendientes" ? m.tipo === "decision" && !["resuelto", "caducado"].includes(m.estado) : m.tipo === f));
    c.append(seccion(T.deptos.bandeja, h("p", { class: "mg-nota", text: T.bandejaIntro }),
      enSemanas() && S0.temporada.pendientes.length ? h("p", { class: "mg-aviso" }, icono("alerta"), T.urgenteTemporada, " ", h("button", { type: "button", class: "btn", onclick: U.mostrarEvento, text: T.abrir })) : null,
      h("div", { class: "mg-filtros", role: "group", "aria-label": T.deptos.bandeja }, ["pendientes", "decision", "info", "todos"].map(k => h("button", { type: "button", class: "mg-chip", "aria-pressed": k === f ? "true" : "false", onclick: () => { st.filtro = k; U.pintar(); }, text: T.filtros[k] }))),
      lista.length ? h("ul", { class: "mg-msgs" }, lista.slice(0, 60).map(m => mensajeUI(m))) : h("p", { class: "mg-nota", text: T.sinMensajes })));
  }

  // ---------- Inicio ----------
  function proyectosActivos(compacto) {
    const act = Object.entries(S().proyectos).filter(([, p]) => p.estado !== "hecho");
    return seccion(T.proyectosActivos, act.length ? h("ul", { class: "mg-proy-min" }, act.map(([id, p]) => { const def = C().proyectos.find(x => x.id === id), f = def.fases[p.fase]; return h("li", {}, h("button", { type: "button", class: "mg-area", onclick: () => U.irDep("p2031") }, h("span", { class: "t", text: nomProy(id) }), barra(((p.fase + Math.min(1, p.progreso / Math.max(10, f.trabajo + p.extra))) / def.fases.length) * 100, nomProy(id)), h("span", { class: "v", text: p.estado === "activo" ? (p.delegado ? T.delegado : T.faseN(p.fase + 1, def.fases.length)) : T.estadosP[p.estado] }))); })) : h("p", { class: "mg-nota", text: T.ninguno }), compacto ? null : null);
  }
  function vInicio(c) {
    const S0 = S();
    if (enSemanas()) { U.vistasTemporada.panel(c); if (S0.modo === "carrera") c.append(h("div", { class: "mg-dos" }, asistenteUI(5), h("div", {}, bandejaMini(), proyectosActivos(true)))); return; }
    const turno = CAL.turnosDe(C(), S0.anio)[S0.turno];
    const ultimo = S0.stats[S0.stats.length - 1], res = S0.resultados[S0.resultados.length - 1];
    c.append(seccion(T.turnoActual,
      h("div", { class: "mg-turno" }, h("div", {}, h("p", { class: "mg-turno-n", text: L(turno.nombre) }), h("p", { class: "mg-nota", text: rango(turno.desde, turno.hasta) }),
        h("ul", { class: "mg-hitos" }, turno.hitos.map(hh => h("li", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), h("span", { text: L(hh.texto) }))))),
        h("dl", { class: "mg-datos" }, res ? dato(T.ultimaSS, `${res.global} · ${T.niveles[res.nivel]}`, res.global) : null, dato(T.hermanos, String(S0.hermandad.hermanos)), dato(T.voluntarios, String(S0.hermandad.voluntarios)), dato(T.fatigaE, Math.round(K.fatigaMedia(S0)) + " %", K.fatigaMedia(S0), "carga")))));
    c.append(h("div", { class: "mg-dos" }, asistenteUI(6), h("div", {}, bandejaMini(), proyectosActivos(true))));
    c.append(seccion(T.accionesDisponibles, accionesRecomendadas()));
    if (ultimo) c.append(seccion(T.comparar, comparativa()));
  }
  function bandejaMini() {
    const pend = S().bandeja.filter(m => m.tipo === "decision" && !["resuelto", "caducado"].includes(m.estado)).sort((a, b) => a.vence - b.vence);
    return seccion(T.deptos.bandeja, pend.length ? h("ul", { class: "mg-msgs mini" }, pend.slice(0, 4).map(m => mensajeUI(m, true))) : h("p", { class: "mg-nota", text: T.sinMensajes }),
      h("p", {}, h("button", { type: "button", class: "btn", onclick: () => U.irDep("bandeja"), text: T.verTodo })));
  }
  // Acciones del turno: primero lo que recomienda el asistente, luego el resto por departamento
  function accionesRecomendadas() {
    const disp = K.accionesCarrera(st.D, C(), S()).filter(a => !a.motivo);
    const rec = K.asistente(st.D, C(), S()).filter(x => x.accion && x.accion.tipo === "carrera").map(x => x.accion);
    const grupos = {};
    for (const a of disp) { const def = C().acciones_carrera.find(x => x.id === a.id); (grupos[def.depto] = grupos[def.depto] || []).push(a); }
    const lbl = a => { const def = C().acciones_carrera.find(x => x.id === a.id); return a.objetivo ? `${L(def.nombre)}: ${def.objetivo === "equipo" ? nomEq(a.objetivo) : nomPieza(a.objetivo)}` : L(def.nombre); };
    const det = h("details", { class: "mg-mas" }, h("summary", { text: T.todos }),
      Object.entries(grupos).map(([g, l]) => h("div", { class: "mg-grupo-acc" }, h("h4", { text: T.deptos[g === "organizacion" ? "inicio" : g === "proyectos" ? "p2031" : g] || g }), h("div", { class: "mg-rapidas" }, l.slice(0, 12).map(a => U.botonCarrera(a.id, a.objetivo, lbl(a)))))));
    return h("div", {}, rec.length ? h("div", { class: "mg-rapidas" }, rec.slice(0, 4).map(a => U.botonCarrera(a.id, a.obj, lbl({ id: a.id, objetivo: a.obj }), "rec"))) : null, det);
  }
  function comparativa() {
    const st2 = S().stats, a = st2[st2.length - 1], b = st2[st2.length - 2];
    const filas = ["hermanos", "voluntarios", "experiencia", "fatiga", "patrimonio", "documental", "relevo"];
    return h("table", { class: "mg-tabla" }, h("caption", { class: "u-sr", text: T.comparar }), h("thead", {}, h("tr", {}, h("th", { scope: "col", text: "" }), b ? h("th", { scope: "col", text: String(b.anio) }) : null, h("th", { scope: "col", text: String(a.anio) }))),
      h("tbody", {}, filas.map(k => h("tr", {}, h("th", { scope: "row", text: T.series[k] }), b ? h("td", { text: String(b[k]) }) : null, h("td", {}, String(a[k]), b ? h("span", { class: "dif " + (a[k] > b[k] ? "sube" : a[k] < b[k] ? "baja" : ""), text: a[k] === b[k] ? "" : (a[k] > b[k] ? " ▲" : " ▼") }) : null)))));
  }

  // ---------- Calendario anual ----------
  function vCalendario(c) {
    const S0 = S(), y = S0.anio, dd = U.d().temporada, turnos = CAL.turnosDe(C(), y), L0 = CAL.liturgicas(y);
    const ahoraS = enSemanas() ? S0.temporada.semana : null;
    const items = [h("li", { class: S0.etapa === "plan" ? "ahora" : "pasada" }, h("span", { class: "n", text: "1" }), h("div", {}, h("b", { text: T.etapas.plan }), CAL.hitosPlan(C(), y).map(hh => h("p", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), " ", L(hh.texto)))))];
    for (const sw of dd.semanas) items.push(h("li", { class: sw.n === ahoraS ? "ahora" : (ahoraS && sw.n < ahoraS) || ["post", "balance"].includes(S0.etapa) ? "pasada" : "", "aria-current": sw.n === ahoraS ? "step" : null },
      h("span", { class: "n", text: "S" + sw.n }), h("div", {}, h("b", { text: `${rango(sw.inicio, sw.fin)} · ${L(sw.titulo)}` }), (sw.hitos || []).map(hh => h("p", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), " ", L(hh.texto))))));
    items.push(h("li", { class: "jueves" }, h("span", { class: "n", text: "JS" }), h("div", {}, h("b", { text: T.juevesDe(CAL.fechaLarga(L0.jueves, U.lang), y) }), dd.procesion.map(hh => h("p", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), " ", L(hh.texto))))));
    if (S0.modo === "carrera") turnos.forEach((t, i) => items.push(h("li", { class: S0.etapa === "post" && S0.turno === i ? "ahora" : S0.etapa === "post" && S0.turno > i || S0.etapa === "balance" ? "pasada" : "", "aria-current": S0.etapa === "post" && S0.turno === i ? "step" : null },
      h("span", { class: "n", text: "M" + (i + 1) }), h("div", {}, h("b", { text: `${rango(t.desde, t.hasta)} · ${L(t.nombre)}` }), t.hitos.map(hh => h("p", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), " ", L(hh.texto)))))));
    c.append(seccion(`${T.deptos.calendario} · ${y}`, h("p", { class: "mg-leyenda-t" }, h("b", { text: T.leyenda + ": " }), ["liturgico", "tradicion", "confirmado", "juego"].map(k => h("span", { class: "mg-tipo t-" + k, text: T.tipos[k] }))), h("ol", { class: "mg-cal" }, items)));
  }

  // ---------- Hermandad ----------
  function vHermandad(c) {
    const S0 = S(), H = S0.hermandad;
    c.append(seccion(T.deptos.hermandad, h("p", { class: "mg-nota", text: L(C().hermandad.referencia) }), h("p", { class: "mg-nota", text: T.hermandadNota }),
      h("dl", { class: "mg-datos fila" }, dato(T.hermanos, String(H.hermanos)), dato(T.voluntarios, String(H.voluntarios)), dato(T.acogida, Math.round(H.acogida) + " %", H.acogida), dato(T.altas, String(H.altas)), dato(T.bajas, String(H.bajas))),
      h("dl", { class: "mg-datos fila" }, ["convivencia", "comunicacion", "coordinacion", "seguridad", "memoria"].map(k => dato(T[k + "I"] || T.convivencia, Math.round(S0.ind[k]) + " %", S0.ind[k]))),
      S0.stats.length ? linea([{ nombre: T.series.hermanos, v: S0.stats.map(x => x.hermanos) }, { nombre: T.series.voluntarios, v: S0.stats.map(x => x.voluntarios) }], S0.stats.map(x => x.anio), { titulo: T.series.hermanos }) : null,
      S0.etapa === "post" ? h("div", { class: "mg-rapidas" }, ["captacion", "acogida", "actividad-hermandad", "campana-comunicacion", "cultos", "planificacion", "seguridad"].map(id => U.botonCarrera(id, null))) : null));
  }

  // ---------- Equipos ----------
  function necesidades(q, k) {
    const n = []; if (q.llevadores && k.miembros < q.objetivo) n.push(T.necesita.personas); if (k.fatiga >= 55) n.push(T.necesita.descanso); if (k.formacion < 30) n.push(T.necesita.formacion); if (k.coordinacion < 35) n.push(T.necesita.coordinacion); return n;
  }
  function vEquipos(c) {
    if (enSemanas()) { U.vistasTemporada.equipos(c); return; }
    const S0 = S();
    c.append(seccion(T.deptos.equipos, h("p", { class: "mg-nota", text: T.noPuntua }), h("p", { class: "mg-nota", text: T.enCuaresma }),
      h("ul", { class: "mg-cartas" }, st.D.equipos.map(q => {
        const k = S0.equipos[q.id], cap = Math.round(lim(100 - k.fatiga * 1.1 + k.formacion * 0.2, 0, 100)), nec = necesidades(q, k);
        return h("li", { class: "mg-carta" + (k.fatiga >= 65 ? " agotado" : "") },
          h("div", { class: "mg-carta-cab" }, U.icono(q.icono, "grande"), h("div", {}, h("h4", { text: L(q.nombre) }), h("p", { text: L(q.desc) }))),
          h("dl", { class: "mg-datos" }, dato(T.miembros, `${k.miembros}${q.objetivo ? " · " + T.objetivo(q.objetivo) : ""}`, Math.min(100, k.miembros / q.objetivo * 100)), dato(T.experiencia, Math.round(k.experiencia) + " %", k.experiencia), dato(T.formacionE, Math.round(k.formacion) + " %", k.formacion), dato(T.coordinacionE, Math.round(k.coordinacion) + " %", k.coordinacion), dato(T.fatigaE, Math.round(k.fatiga) + " %", k.fatiga, "carga"), dato(T.capacidadE, T.capacidadNivel(cap), cap)),
          h("p", { class: "mg-nota" }, h("b", { text: T.necesidades + ": " }), nec.length ? nec.join(" · ") : T.sinNecesidades),
          h("div", { class: "mg-carta-acc" }, ["formacion", "descanso", "encuentro"].map(id => U.botonCarrera(id, q.id))));
      })), h("div", { class: "mg-rapidas" }, U.botonCarrera("mentoria", null))));
  }

  // ---------- Patrimonio ----------
  function vPatrimonio(c) {
    const S0 = S();
    if (enSemanas()) { U.vistasTemporada.patrimonio(c); }
    c.append(seccion(enSemanas() ? T.inventario : T.deptos.patrimonio, h("p", { class: "mg-nota", text: L(C().fichas_nota) }), h("p", { class: "mg-nota", text: L(C().especiales_nota) }),
      h("ul", { class: "mg-cartas fichas" }, C().fichas.map(f => {
        const p = S0.patrimonio[f.id], def = st.D.patrimonio.find(x => x.id === f.id) || f;
        const asoc = C().proyectos.filter(pr => (pr.beneficios || []).some(b => b.t === "patrimonio" && (b.id === f.id || b.id === "*")) || (f.id === "archivo" && pr.id === "digitalizacion")).map(pr => nomProy(pr.id));
        return h("li", { class: "mg-carta ficha" + (p.cond != null && p.cond < 40 ? " mal" : "") },
          f.foto ? h("figure", { class: "mg-foto" }, foto(f.foto, ""), h("figcaption", { text: T.fotoDe })) : null,
          h("div", { class: "mg-carta-cab" }, U.icono(def.icono || "carpeta", "grande"), h("div", {}, h("h4", { text: nomPieza(f.id) }), h("p", { text: L(def.desc) }))),
          p.cond != null ? h("dl", { class: "mg-datos" }, dato(T.cond, `${Math.round(p.cond)} · ${T.condNivel(p.cond)}`, p.cond), dato(T.ultima, String(p.ultima)), dato(T.proxima, String(Math.max(S0.anio, p.ultima + f.revision)))) : h("dl", { class: "mg-datos" }, dato(T.revisionProf, String(p.prof)), dato(T.proxima, String(p.prof + f.revision))),
          h("details", {}, h("summary", { text: T.ficha }), h("p", {}, h("b", { text: T.historia + ": " }), L(f.historia)), h("p", {}, h("b", { text: T.procedencia + ": " }), L(f.procedencia)), asoc.length ? h("p", {}, h("b", { text: T.proyectosAsoc + ": " }), asoc.join(", ")) : null),
          S0.etapa === "post" ? h("div", { class: "mg-carta-acc" }, f.especial ? U.botonCarrera("asesoramiento", f.id) : [U.botonCarrera("conservacion", f.id), U.botonCarrera("revision", f.id), ["trono-ecce", "trono-clemencia"].includes(f.id) ? U.botonCarrera("asesoramiento", f.id) : null]) : null);
      }))));
  }

  // ---------- Bandas ----------
  function vBandas(c) {
    if (enSemanas()) { U.vistasTemporada.bandas(c); return; }
    c.append(seccion(T.deptos.bandas, h("p", { class: "mg-nota", text: T.bandasNota }),
      h("ul", { class: "mg-cartas" }, st.D.bandas.map(b => h("li", { class: "mg-carta" }, h("div", { class: "mg-carta-cab" }, U.icono("musica", "grande"), h("div", {}, h("h4", { text: L(b.nombre) }), h("p", { text: L(b.lugar) }))), h("p", { class: "mg-nota", text: `${T.verificada}: ${b.verificado}` })))),
      h("div", { class: "mg-rapidas" }, U.botonCarrera("bandas", null))));
  }

  // ---------- Recursos ----------
  function vRecursos(c) {
    const S0 = S(), E = S0.economia, F = E.fondos;
    const filas = K.FONDOS.map(f => h("tr", {}, h("th", { scope: "row" }, h("b", { text: T.fondos[f][0] }), h("span", { class: "mg-nota", text: " " + T.fondos[f][1] })), h("td", { text: E.reparto[f] + " %" }), h("td", { text: String(Math.round(E.gastado[f])) }), h("td", { class: F[f] < 0 ? "mg-rojo" : "", text: String(Math.round(f === "funcionamiento" && enSemanas() ? S0.temporada.recursos : F[f])) })));
    const de = h("select", { id: "mgDe" }, K.FONDOS.map(f => h("option", { value: f, text: T.fondos[f][0] }))), a = h("select", { id: "mgA" }, K.FONDOS.map((f, i) => h("option", { value: f, selected: i === 3, text: T.fondos[f][0] }))), v = h("input", { type: "number", id: "mgCant", min: "1", max: "200", step: "1", value: "5", inputmode: "numeric" });
    c.append(seccion(T.deptos.recursos, h("p", { class: "mg-nota", text: L(C().economia.aviso) }),
      h("p", {}, h("b", { text: T.presupuestoAnio + ": " }), `${E.presupuesto} €`),
      h("table", { class: "mg-tabla" }, h("caption", { class: "u-sr", text: T.repartoAnio }), h("thead", {}, h("tr", {}, h("th", { scope: "col", text: "" }), h("th", { scope: "col", text: T.repartoAnio }), h("th", { scope: "col", text: T.gastadoAnio }), h("th", { scope: "col", text: T.disponible }))), h("tbody", {}, filas)),
      S0.etapa === "post" ? h("fieldset", { class: "mg-reasignar" }, h("legend", { text: T.reasignar }), h("p", { class: "mg-nota", text: T.reasignarAyuda(Math.round(C().economia.perdida_reasignar * 100)) }),
        h("p", { class: "mg-campos" }, h("label", { for: "mgDe", text: T.de }), de, h("label", { for: "mgA", text: T.a }), a, h("label", { for: "mgCant", text: T.cantidad }), v,
          h("button", { type: "button", class: "btn lleno", "data-k": "reasignar", onclick: () => { const n = Math.floor(Number(v.value)); if (!(n >= 1)) return; if (U.hacer(x => K.reasignar(st.D, C(), x, de.value, a.value, n), null, "reasignar")) notificar(T.hist.reasignar(T.fondos[de.value][0], T.fondos[a.value][0], n)); }, text: T.mover }))) : null,
      S0.etapa === "post" ? h("div", { class: "mg-rapidas" }, U.botonCarrera("recaudar", null)) : null,
      E.historial.length ? h("div", {}, h("h4", { text: T.historicoEco }), linea([{ nombre: T.presupuestoAnio, v: E.historial.map(x => x.presupuesto) }, { nombre: T.series.gastado, v: E.historial.map(x => Math.round(Object.values(x.gastado).reduce((p, q) => p + q, 0))) }], E.historial.map(x => x.anio))) : null,
      enSemanas() ? h("div", {}, h("h4", { text: T.historialRec }), linea([{ nombre: T.recursos, v: S0.temporada.historialRecursos }], S0.temporada.historialRecursos.map((_, i) => i))) : null));
  }

  // ---------- Centro procesional ----------
  function vProcesion(c) {
    const S0 = S();
    if (enSemanas()) {
      const e = S0.temporada, dd = U.d(), pd = M.previsionDias(dd, e);
      const ll = st.D.equipos.filter(q => q.llevadores);
      c.append(seccion(T.deptos.procesion, h("p", { class: "mg-nota", text: T.centroIntro }),
        h("div", { class: "mg-centro" },
          h("div", {}, h("h4", { text: T.cuadrillas }), h("ul", { class: "mg-lista" }, ll.map(q => { const x = e.equipos[q.id]; return h("li", { class: x.miembros >= q.objetivo ? "ok" : x.miembros >= q.minimo ? "" : "mal" }, U.icono(x.miembros >= q.objetivo ? "check" : "alerta"), `${L(q.nombre)}: ${T.presentes(x.miembros, q.objetivo)} · ${T.preparacion} ${Math.round(x.preparacion)} % · ${T.relevos(Math.max(0, x.miembros - q.minimo))}`); }))),
          h("div", {}, h("h4", { text: T.tronos + " · " + T.vestimenta }), h("ul", { class: "mg-lista" }, ["trono-ecce", "trono-clemencia", "enseres", "tunicas", "hachones"].map(id => { const x = e.patrimonio[id]; return h("li", { class: x.estado === "listo" ? "ok" : ["necesita", "pendiente"].includes(x.estado) ? "mal" : "" }, U.icono(x.estado === "listo" ? "check" : "reloj"), `${nomPieza(id)}: ${T.estados[x.estado]}`); }))),
          h("div", {}, h("h4", { text: T.tabs.bandas }), h("ul", { class: "mg-lista" }, st.D.bandas.map(b => { const x = e.bandas[b.id]; return h("li", { class: x.confirmada ? "ok" : "mal" }, U.icono(x.confirmada ? "check" : "reloj"), `${L(b.nombre)}: ${x.confirmada ? T.confirmada : T.sinConfirmar}`); }))),
          h("div", {}, h("h4", { text: T.horarios }), h("p", { text: `${T.salida(dd.temporada.salida)} · ${T.llegadaPart}` }), h("p", { class: "mg-nota", text: L(dd.temporada.procesion[1] ? dd.temporada.procesion[1].texto : dd.temporada.procesion[0].texto) })),
          h("div", {}, h("h4", { text: T.comprobaciones }), h("ul", { class: "mg-tareas" }, M.tareas(dd, e).map(t => h("li", { class: t.hecha ? "ok" : t.vencida ? "mal" : "" }, U.icono(t.hecha ? "check" : t.vencida ? "alerta" : "reloj"), h("span", { class: "n", text: L(st.D.tareas.find(x => x.id === t.id).nombre) }), h("span", { class: "e", text: t.hecha ? T.hecha : t.vencida ? T.vencida : T.hasta(t.limite) })))))),
        h("div", { class: "mg-prevdias" }, h("h4", { text: T.previsionDias }), pd ? h("ol", { class: "mg-dias" }, pd.map((x, i) => h("li", {}, h("b", { text: T.diasPrev[i] }), U.icono(x.p >= 50 ? "lluvia" : x.p >= 25 ? "nube" : "sol", "grande"), h("span", { text: `${x.p} % (${x.min}–${x.max} %)` }), h("span", { class: "mg-nota" }, U.icono("viento"), T.viento(x.viento))))) : h("p", { class: "mg-nota", text: T.previsionLejos }), h("p", { class: "mg-nota", text: T.previsionNota }))));
      U.vistasTemporada.cortejo(c); U.vistasTemporada.recorrido(c);
      return;
    }
    const res = S0.resultados[S0.resultados.length - 1];
    c.append(seccion(T.deptos.procesion, h("p", { class: "mg-nota", text: T.fueraCuaresma }),
      res ? h("dl", { class: "mg-datos fila" }, dato(T.ultimaSS, `${res.global} · ${T.niveles[res.nivel]}`, res.global), dato(T.indicadores.seguridad, res.ind.seguridad + " %", res.ind.seguridad), dato(T.indicadores.organizacion, res.ind.organizacion + " %", res.ind.organizacion)) : null,
      h("div", { class: "mg-rec-mapa ancho" }, U.mapa()), h("p", { class: "mg-nota", text: T.recorridoDe(S0.anio) }),
      S0.etapa === "post" ? h("div", { class: "mg-rapidas" }, ["seguridad", "planificacion", "bandas"].map(id => U.botonCarrera(id, null))) : null));
  }

  // ---------- Grupo Joven ----------
  function vGJ(c) {
    if (enSemanas()) U.vistasTemporada.gj(c);
    const S0 = S(); if (S0.modo !== "carrera") return;
    const gjP = C().proyectos.filter(p => p.depto === "grupo-joven");
    c.append(seccion(T.deptos.gj + " · 2026–2031", h("p", { class: "mg-nota", text: L(C().hermandad.grupo_joven_ref) }),
      h("dl", { class: "mg-datos fila" }, dato(T.miembros, String(S0.gj.miembros), Math.min(100, S0.gj.miembros / 30 * 100)), dato(T.series.relevo, Math.round(S0.gj.relevo) + " %", S0.gj.relevo), dato(T.fatigaE, Math.round(S0.equipos["grupo-joven"].fatiga) + " %", S0.equipos["grupo-joven"].fatiga, "carga")),
      h("ul", { class: "mg-lista" }, gjP.map(p => { const x = S0.proyectos[p.id]; return h("li", { class: x && x.estado === "hecho" ? "ok" : "" }, U.icono(x && x.estado === "hecho" ? "check" : x ? "reloj" : "estrella"), `${nomProy(p.id)} — ${x ? T.estadosP[x.estado] + (x.delegado ? " · " + T.delegado : "") : T.estadosP.disponible}`); })),
      S0.etapa === "post" ? h("div", { class: "mg-rapidas" }, U.botonCarrera("mentoria", null), U.botonCarrera("digitalizar", null), U.botonCarrera("investigacion", null)) : null));
  }

  // ---------- Proyecto 2031 ----------
  function tarjetaProyecto(def) {
    const S0 = S(), p = S0.proyectos[def.id], motivo = p ? null : K.puedeIniciar(st.D, C(), S0, def.id);
    const f = p && def.fases[p.fase];
    const deps = (def.requiere || []).concat(...def.fases.map(x => x.requiere || [])).map(r => r.t === "proyecto" ? nomProy(r.id) : r.t === "alguno" ? r.de.map(x => nomProy(x.id)).join(" / ") : r.t === "bandera" && r.valor !== false ? nomProy((C().proyectos.find(q => (q.beneficios || []).some(b => b.id === r.id)) || {}).id || "") : null).filter(Boolean);
    const avance = p ? (p.estado === "hecho" ? 100 : (p.fase + Math.min(1, p.progreso / Math.max(10, f.trabajo + p.extra))) / def.fases.length * 100) : 0;
    const k = "p:" + def.id;
    const impT = p && p.estado !== "hecho" ? K.impedimentoProyecto(st.D, C(), S0, def.id) : null;
    return h("li", { class: "mg-carta proy est-" + (p ? p.estado : "nuevo") + (p && p.retrasado ? " retraso" : "") },
      h("div", { class: "mg-carta-cab" }, U.icono(def.icono, "grande"), h("div", {}, h("h4", { text: L(def.nombre) }), h("p", { text: L(def.desc) }))),
      h("p", { class: "mg-estado-pat" }, U.icono(p ? (p.estado === "hecho" ? "check" : p.estado === "activo" ? "reloj" : "alerta") : "estrella"), h("b", { text: p ? T.estadosP[p.estado] : motivo ? (T.estadosP[motivo] || T.motivosC[motivo] || motivo) : T.estadosP.disponible }), p && p.retrasado ? h("span", { class: "mg-rojo", text: " · " + T.retrasadoP }) : null, p && p.delegado ? h("span", { text: " · " + T.delegado }) : null),
      barra(avance, T.progresoP),
      h("dl", { class: "mg-datos" }, p && p.estado !== "hecho" ? dato(T.faseN(p.fase + 1, def.fases.length), `${L(f.nombre)} · ${Math.round(Math.min(100, p.progreso / Math.max(10, f.trabajo + p.extra) * 100))} %`) : null, p ? dato(T.calidad, Math.round(p.calidad) + " %", p.calidad) : null, dato(T.limite, `${def.limite.anio}${def.limite.turno ? " · " + (def.limite.turno === "abril" && def.limite.anio === 2031 ? "22/04" : def.limite.turno) : ""}`), dato(T.equipoResp, nomEq(def.depto))),
      h("details", {}, h("summary", { text: T.ficha }), h("ol", { class: "mg-fases-p" }, def.fases.map((x, i) => h("li", { class: p && (p.estado === "hecho" || i < p.fase) ? "ok" : p && i === p.fase ? "act" : "" }, `${L(x.nombre)} · ${x.coste} €`))),
        deps.length ? h("p", {}, h("b", { text: T.dependencias + ": " }), deps.join(", ")) : null, h("p", {}, h("b", { text: T.beneficios + ": " }), L(def.beneficios_txt)), h("p", {}, h("b", { text: T.riesgos + ": " }), L(def.riesgos_txt))),
      h("div", { class: "mg-carta-acc" },
        !p ? h("button", { type: "button", class: "mg-acc-b", "data-k": k + ":ini", "aria-disabled": motivo ? "true" : null, onclick: () => { if (motivo) { anunciar(T.motivosC[motivo] || T.estadosP[motivo] || ""); return; } if (U.hacer(x => K.iniciarProyecto(st.D, C(), x, def.id), null, k + ":ini")) notificar(T.hist.proyecto(L(def.nombre))); } }, h("span", { class: "n", text: T.iniciar }), h("span", { class: "c" }, U.icono("billete"), `${def.fases[0].coste} · ${T.fondos.proyectos[0]}`), motivo ? h("span", { class: "m", text: T.motivosC[motivo] || "" }) : null) : null,
        p && p.estado !== "hecho" ? h("button", { type: "button", class: "mg-acc-b", "data-k": k + ":trab", "aria-disabled": impT ? "true" : null, onclick: () => { if (impT) { anunciar(T.motivosC[impT] || ""); return; } if (U.hacer(x => K.trabajarProyecto(st.D, C(), x, def.id), null, k + ":trab")) { const hh = S().historial[S().historial.length - 1]; notificar(T.hist.trabajo(L(def.nombre), hh && hh.v)); } } }, h("span", { class: "n", text: T.trabajar }), h("span", { class: "c" }, U.icono("rayo"), "1"), impT ? h("span", { class: "m", text: T.motivosC[impT] || "" }) : null) : null,
        p && p.estado !== "hecho" ? h("button", { type: "button", class: "mg-acc-b sec", "data-k": k + ":del", "aria-pressed": p.delegado ? "true" : "false", onclick: () => { try { st.S = K.delegar(st.D, C(), S(), def.id, !p.delegado); notificar(T.hist.delegar(L(def.nombre), !p.delegado)); st.focoTras = k + ":del"; U.pintar(); } catch (err) { notificar(err.message === "limite-delegados" ? T.limiteDelegados : err.message, "mal"); } } }, h("span", { class: "n", text: p.delegado ? T.dejarDelegar : T.delegar })) : null));
  }
  function gantt() {
    const docs = C().proyectos.filter(p => p.campana === "documental"), S0 = S(), w = 640, fila = 34, x0 = 150, años = [2027, 2028, 2029, 2030, 2031], ancho = (w - x0 - 10) / 5;
    const svg = s("svg", { class: "mg-gantt", viewBox: `0 0 ${w} ${docs.length * fila + 30}`, role: "img", "aria-label": T.gantt + ". " + docs.map(dd => `${L(dd.nombre)}: ${S0.proyectos[dd.id] ? T.estadosP[S0.proyectos[dd.id].estado] : "—"}`).join(". ") },
      años.map((y, i) => [s("text", { x: x0 + i * ancho + ancho / 2, y: 14, "text-anchor": "middle", class: "eje" }, String(y)), s("line", { x1: x0 + i * ancho, x2: x0 + i * ancho, y1: 20, y2: docs.length * fila + 26, class: "rej" })]),
      s("line", { x1: x0 + (S0.anio - 2027 + (S0.etapa === "post" ? (S0.turno + 4) / 10 : S0.etapa === "semanas" ? S0.temporada.semana / 40 : 0)) * ancho, x2: x0 + (S0.anio - 2027 + (S0.etapa === "post" ? (S0.turno + 4) / 10 : S0.etapa === "semanas" ? S0.temporada.semana / 40 : 0)) * ancho, y1: 18, y2: docs.length * fila + 28, class: "hoy" }),
      docs.map((dd, i) => { const p = S0.proyectos[dd.id], ini = (dd.desde.anio - 2027) + (dd.desde.turno ? 0.75 : 0), fin = (dd.limite.anio - 2027) + (dd.limite.turno === "abril" ? 0.3 : 1);
        const av = p ? (p.estado === "hecho" ? 1 : (p.fase + Math.min(1, p.progreso / Math.max(10, dd.fases[p.fase].trabajo + p.extra))) / dd.fases.length) : 0;
        return s("g", { class: "fila " + (p ? p.estado : "nuevo") + (p && p.retrasado ? " retraso" : "") }, s("text", { x: 4, y: 30 + i * fila + 12, class: "lbl" }, L(dd.nombre).split(":")[0]), s("rect", { x: x0 + ini * ancho, y: 24 + i * fila, width: (fin - ini) * ancho, height: 18, rx: 4, class: "plan" }), s("rect", { x: x0 + ini * ancho, y: 24 + i * fila, width: (fin - ini) * ancho * av, height: 18, rx: 4, class: "hecho" })); }));
    return h("figure", { class: "mg-graf-f" }, svg, h("figcaption", { text: T.gantt }));
  }
  function vP2031(c) {
    const S0 = S(), doc = K.documental(C(), S0), a = S0.archivo;
    const docs = C().proyectos.filter(p => p.campana === "documental"), aniv = C().proyectos.filter(p => p.campana === "aniversario"), otros = C().proyectos.filter(p => !p.campana);
    c.append(seccion(T.deptos.p2031, h("p", { class: "mg-nota", text: T.p2031Intro }), h("p", { class: "mg-nota", text: L(C().documental_nota) })));
    c.append(seccion(T.documentalT,
      h("div", { class: "mg-doc-cab" }, anillo(doc.nivel, 110, T.nivelDoc), h("dl", { class: "mg-datos fila" }, dato(T.avanceDoc, doc.avance + " %", doc.avance), dato(T.calidad, doc.calidad + " %", doc.calidad), dato(T.entrevistas, String(a.entrevistas)), dato(T.audiovisual, String(a.audiovisual)), dato(T.material, doc.material + " %", doc.material))),
      gantt(), h("ul", { class: "mg-cartas" }, docs.map(tarjetaProyecto))));
    c.append(seccion(T.aniversarioT, h("p", {}, U.icono("corona"), " ", T.diasAniv(CAL.dias(U.fechaActual().desde, "2031-04-22"))), h("ul", { class: "mg-cartas" }, aniv.map(tarjetaProyecto)), h("p", { class: "mg-nota", text: L(C().actos_nota) })));
    c.append(seccion(T.otros, h("ul", { class: "mg-cartas" }, otros.map(tarjetaProyecto))));
  }

  // ---------- Estadísticas ----------
  function vEstadisticas(c) {
    const S0 = S(), sts = S0.stats, et = sts.map(x => x.anio);
    if (!sts.length) { c.append(seccion(T.deptos.estadisticas, h("p", { class: "mg-nota", text: T.sinDatos }), S0.resultados.length ? resultadosTabla() : null)); return; }
    c.append(seccion(T.deptos.estadisticas,
      h("div", { class: "mg-dos" },
        linea([{ nombre: T.series.procesion, v: sts.map(x => x.procesion) }, { nombre: T.series.anual, v: sts.map(x => x.anual) }], et, { max: 100, titulo: T.resultadosAnuales }),
        linea([{ nombre: T.series.patrimonio, v: sts.map(x => x.patrimonio) }, { nombre: T.series.documental, v: sts.map(x => x.documental) }, { nombre: T.series.relevo, v: sts.map(x => x.relevo) }], et, { max: 100 }),
        linea([{ nombre: T.series.experiencia, v: sts.map(x => x.experiencia) }, { nombre: T.series.fatiga, v: sts.map(x => x.fatiga) }], et, { max: 100 }),
        linea([{ nombre: T.series.hermanos, v: sts.map(x => x.hermanos) }], et, { min: Math.max(0, Math.min(...sts.map(x => x.hermanos)) - 50), titulo: T.series.hermanos }),
        linea([{ nombre: T.series.gastado, v: sts.map(x => x.gastado) }, { nombre: T.series.proyectos, v: sts.map(x => x.proyectos) }, { nombre: T.series.eventos, v: sts.map(x => x.eventos) }], et)),
      h("h4", { text: T.comparar }), comparativa(), resultadosTabla()));
  }
  function resultadosTabla() {
    const r = S().resultados;
    return h("table", { class: "mg-tabla" }, h("caption", { text: T.resultadosAnuales }), h("thead", {}, h("tr", {}, h("th", { scope: "col", text: "" }), r.map(x => h("th", { scope: "col", text: String(x.anio) })))),
      h("tbody", {}, h("tr", {}, h("th", { scope: "row", text: T.series.procesion }), r.map(x => h("td", { text: `${x.global}${x.suspendida ? " · S" : ""}` }))),
        Object.keys(T.indicadores).map(k => h("tr", {}, h("th", { scope: "row", text: T.indicadores[k] }), r.map(x => h("td", { text: String(x.ind[k]) }))))));
  }

  // ---------- Archivo histórico e historial ----------
  function textoHist(x) {
    const H = T.hist;
    switch (x.tipo) {
      case "plan": return H.plan(x.total); case "temporada": return H.temporada(); case "jueves": return H.jueves(x.global, x.susp); case "turno": { const t = C().calendario.turnos.find(y => y.id === x.t); return H.turno(t ? L(t.nombre) : x.t); }
      case "accion": { const a = C().acciones_carrera.find(y => y.id === x.id); return H.accion(`${L(a.nombre)}${x.obj ? ": " + (nomEq(x.obj) !== x.obj ? nomEq(x.obj) : nomPieza(x.obj)) : ""}${x.v != null ? " (" + x.v + ")" : ""}`); }
      case "respuesta": { const ev = C().eventos_carrera.find(y => y.id === x.ev); return H.respuesta(L(ev.titulo), L(ev.opciones[x.op].texto)); }
      case "caduca": return H.caduca(nomEv(x.ev)); case "proyecto": return H.proyecto(nomProy(x.p)); case "fase": return H.fase(nomProy(x.p), L((C().proyectos.find(p => p.id === x.p).fases.find(f => f.id === x.f) || {}).nombre)); case "hecho": return H.hecho(nomProy(x.p));
      case "retraso": return H.retraso(nomProy(x.p)); case "trabajo": return H.trabajo(nomProy(x.p), x.v); case "delegar": return H.delegar(nomProy(x.p), x.si); case "reasignar": return H.reasignar(T.fondos[x.de][0], T.fondos[x.a][0], x.v);
      case "balance": return H.balance(x.global); case "anio": return H.anio(x.anio); case "logro": return H.logro(L((C().logros.find(l => l.id === x.id) || {}).nombre)); case "aniversario": return H.aniversario(x.calidad); case "migrada": return H.migrada; case "inicio": return H.inicio;
    }
    return "";
  }
  U.textoHist = textoHist;
  function vArchivo(c) {
    const S0 = S(), a = S0.archivo;
    const hist = S0.historial.filter(x => x.tipo !== "trabajo" && x.tipo !== "turno").slice().reverse();
    c.append(seccion(T.deptos.archivo, h("dl", { class: "mg-datos fila" }, ["documentos", "fotos", "entrevistas", "audiovisual"].map(k => dato(T.archivoCampos[k], String(a[k]))), dato(T.archivoCampos.digitalizado, Math.round(a.digitalizado) + " %", a.digitalizado)),
      S0.etapa === "post" ? h("div", { class: "mg-rapidas" }, U.botonCarrera("investigacion", null), U.botonCarrera("digitalizar", null)) : null));
    c.append(seccion(T.historialT, hist.length ? h("ol", { class: "mg-tablon", reversed: true }, hist.slice(0, 200).map(x => h("li", {}, h("span", { class: "s", text: String(x.a) }), h("span", { text: textoHist(x) })))) : h("p", { class: "mg-nota", text: T.historialVacio })));
    if (enSemanas()) c.append(seccion(T.novedades, U.tablonTemporada()));
  }

  Object.assign(U.vistas, { inicio: vInicio, bandeja: vBandeja, calendario: vCalendario, hermandad: vHermandad, equipos: vEquipos, patrimonio: vPatrimonio, bandas: vBandas, recursos: vRecursos, procesion: vProcesion, gj: vGJ, p2031: vP2031, estadisticas: vEstadisticas, archivo: vArchivo });

  // ---------- Planificación anual ----------
  function vPlan() {
    const S0 = S(), P = K.presupuesto(st.D, C(), S0), rep = Object.assign({}, S0.economia.reparto), sec = new Set(S0.objetivos.secundarios.length ? S0.objetivos.secundarios : []), pro = new Set();
    const minF = C().economia.minimo_funcionamiento;
    const sumaEl = h("p", { class: "mg-suma", role: "status" }), boton = h("button", { type: "button", class: "btn lleno", onclick: aprobar, text: T.empezarCuaresma });
    const filas = K.FONDOS.map(f => {
      const val = h("output", { id: "mgRep-" + f, class: "v" }), uds = h("span", { class: "u" });
      const pintarF = () => { val.textContent = rep[f] + " %"; uds.textContent = T.unidades(Math.round(P.total * rep[f] / 100)); };
      pintarF();
      return { f, pintarF, el: h("li", { class: "mg-fondo" }, h("span", { class: "t" }, h("b", { text: T.fondos[f][0] }), h("span", { class: "mg-nota", text: T.fondos[f][1] })),
        h("span", { class: "ctl" }, h("button", { type: "button", class: "mg-mv", "data-k": "rep-:" + f, "aria-label": T.bajar(T.fondos[f][0]), onclick: () => cambiar(f, -5) }, U.icono("bajar")), val, h("button", { type: "button", class: "mg-mv", "data-k": "rep+:" + f, "aria-label": T.subir(T.fondos[f][0]), onclick: () => cambiar(f, 5) }, U.icono("subir"))), uds) };
    });
    function cambiar(f, dlt) { rep[f] = lim(rep[f] + dlt, 0, 100); filas.find(x => x.f === f).pintarF(); validar(); }
    function validar() { const t = K.FONDOS.reduce((a, f) => a + rep[f], 0); const ok = t === 100 && rep.funcionamiento >= minF && sec.size <= 2; sumaEl.textContent = T.suma(t) + (t !== 100 ? " · " + T.sumaMal : "") + (rep.funcionamiento < minF ? " · " + T.minimoFunc(minF) : ""); sumaEl.className = "mg-suma" + (ok ? " ok" : " mal"); if (ok) boton.removeAttribute("aria-disabled"); else boton.setAttribute("aria-disabled", "true"); return ok; }
    const disponibles = C().proyectos.filter(p => !S0.proyectos[p.id] && K.puedeIniciar(st.D, C(), S0, p.id) == null);
    U.pantalla("mg-plan", T.planTitulo(S0.anio), h("p", { class: "mg-intro", text: T.planIntro }),
      h("ul", { class: "mg-hitos" }, CAL.hitosPlan(C(), S0.anio).map(hh => h("li", {}, h("span", { class: "mg-tipo t-" + hh.tipo, text: T.tipos[hh.tipo] }), h("span", { text: L(hh.texto) })))),
      h("div", { class: "mg-dos" },
        seccion(T.presupuestoAnio, h("dl", { class: "mg-datos" }, ["base", "hermanos", "comunicacion", "remanente"].map(k => dato(T.presu[k], `+${P[k]}`)), dato(T.presu.fijos, `−${P.fijos}`), dato(T.presu.total, `${P.total} €`), dato(T.presu.reserva, `${P.reserva} €`)), h("p", { class: "mg-nota", text: L(C().economia.aviso) })),
        seccion(T.repartoAnio, h("ul", { class: "mg-fondos" }, filas.map(x => x.el)), sumaEl)),
      h("div", { class: "mg-dos" },
        seccion(T.principales, h("ul", { class: "mg-lista" }, C().objetivos_principales.map(o => h("li", {}, U.icono("check"), h("span", {}, h("b", { text: L(o.nombre) + ". " }), L(o.desc)))))),
        seccion(T.secundarios, h("ul", { class: "mg-checks" }, C().objetivos_secundarios.map(o => h("li", {}, h("label", { class: "mg-check" }, h("input", { type: "checkbox", checked: sec.has(o.id), onchange: e => { if (e.target.checked) { if (sec.size >= 2) { e.target.checked = false; anunciar(T.secundarios); return; } sec.add(o.id); } else sec.delete(o.id); validar(); } }), h("span", {}, h("b", { text: L(o.nombre) + ". " }), L(o.desc)))))))),
      seccion(T.proyectosIniciar, disponibles.length ? h("ul", { class: "mg-checks" }, disponibles.map(p => h("li", {}, h("label", { class: "mg-check" }, h("input", { type: "checkbox", onchange: e => { if (e.target.checked) pro.add(p.id); else pro.delete(p.id); } }), h("span", {}, h("b", { text: L(p.nombre) + ". " }), L(p.desc), h("span", { class: "mg-nota", text: ` ${T.costeFase(p.fases[0].coste)} · ${T.limite}: ${p.limite.anio}` })))))) : h("p", { class: "mg-nota", text: T.sinProyectosNuevos })),
      h("div", { class: "mg-acc" }, boton, U.menuPartida()));
    validar();
    function aprobar() {
      if (!validar()) { anunciar(sumaEl.textContent); return; }
      try { st.S = K.planificar(st.D, C(), S(), { reparto: rep, secundarios: [...sec], proyectos: [...pro] }); } catch (err) { notificar(err.message, "mal"); return; }
      st.dep = "inicio"; U.autoguardar(); U.pintar();
      const t = U.raiz.querySelector(".mg-hud-fecha b"); if (t) t.focus();
    }
  }
  U.vPlan = vPlan;

  // ---------- Balance anual ----------
  function vBalance() {
    const S0 = S(), b = S0.anuales[S0.anuales.length - 1], prev = S0.anuales[S0.anuales.length - 2];
    const nuevos = S0.historial.filter(x => x.tipo === "logro" && x.a === S0.anio).map(x => C().logros.find(l => l.id === x.id));
    U.pantalla("mg-balance", T.balanceTitulo(b.anio),
      h("div", { class: "mg-inf-cab" }, anillo(b.global, 130, T.puntuacion), h("div", {}, h("p", { class: "mg-nivel", text: T.niveles[b.nivel] }), prev ? h("p", { class: "mg-nota", text: `${T.comparadoCon(prev.anio)}: ${prev.global}` }) : null)),
      seccion(T.puntuacion, h("ul", { class: "mg-indic" }, Object.entries(b.ind).map(([k, v]) => h("li", { class: "n-" + nivel(v) }, h("span", { class: "t", text: T.indAnual[k] }), barra(v, T.indAnual[k]), h("span", { class: "v" }, String(v), prev ? h("span", { class: "dif", text: prev.ind[k] === v ? "" : v > prev.ind[k] ? " ▲" : " ▼" }) : null))))),
      h("div", { class: "mg-dos" },
        seccion(T.objetivosT, h("ul", { class: "mg-lista" }, C().objetivos_principales.map(o => h("li", { class: b.objetivos.principales[o.id] ? "ok" : "mal" }, U.icono(b.objetivos.principales[o.id] ? "check" : "cruzX"), `${L(o.nombre)}: ${b.objetivos.principales[o.id] ? T.cumplido : T.noCumplido}`)),
          Object.entries(b.objetivos.secundarios).map(([id, ok]) => h("li", { class: ok ? "ok" : "mal" }, U.icono(ok ? "check" : "cruzX"), `${L(C().objetivos_secundarios.find(o => o.id === id).nombre)}: ${ok ? T.cumplido : T.noCumplido}`)))),
        seccion(T.logrosNuevos, nuevos.length ? h("ul", { class: "mg-logros" }, nuevos.map(l => h("li", {}, U.icono(l.icono), h("b", { text: L(l.nombre) }), h("span", { text: L(l.desc) })))) : h("p", { class: "mg-nota", text: T.ninguno }), h("p", { class: "mg-nota", text: L(C().logros_nota) }))),
      S0.stats.length > 1 ? seccion(T.comparar, comparativa()) : null,
      h("p", { class: "mg-nota", text: T.nota }),
      h("div", { class: "mg-acc" }, h("button", { type: "button", class: "btn lleno", onclick: () => { st.S = K.continuar(st.D, C(), S()); U.autoguardar(); U.abrir(); }, text: T.siguienteAnio(b.anio + 1) }), U.menuPartida()));
  }
  U.vBalance = vBalance;

  // ---------- Aniversario 2031 ----------
  function vAniversario() {
    const S0 = S(), disp = new Set(K.actosDisponibles(st.D, C(), S0).map(a => a.id)), sel = new Set(), cap = K.capacidad(S0), rec = K.recursosAniversario(S0);
    const estado = h("div", { class: "mg-aniv-estado", role: "status" });
    const boton = h("button", { type: "button", class: "btn lleno", onclick: celebrar, text: T.celebrar });
    function refrescar() {
      const actos = [...sel].map(id => C().actos_aniversario.find(a => a.id === id)), v = actos.reduce((a, x) => a + x.voluntarios, 0), cst = actos.reduce((a, x) => a + x.coste, 0);
      estado.replaceChildren(h("p", {}, T.capacidadVol(v, cap), " ", barra(Math.min(100, v / Math.max(1, cap) * 100), T.capacidadVol(v, cap), v > cap ? "carga" : "")), h("p", {}, T.recursosDisp(cst, rec)), v > cap ? h("p", { class: "mg-aviso" }, U.icono("alerta"), T.excesoVol) : null);
      if (!sel.size || cst > rec) boton.setAttribute("aria-disabled", "true"); else boton.removeAttribute("aria-disabled");
    }
    U.pantalla("mg-aniv", T.aniversarioT, h("p", { class: "mg-intro", text: T.anivIntro }), h("p", { class: "mg-nota", text: L(C().actos_nota) }),
      h("ul", { class: "mg-checks actos" }, C().actos_aniversario.map(a => h("li", { class: disp.has(a.id) ? "" : "no" }, h("label", { class: "mg-check" }, h("input", { type: "checkbox", disabled: !disp.has(a.id), onchange: e => { if (e.target.checked) sel.add(a.id); else sel.delete(a.id); refrescar(); } }),
        h("span", {}, h("b", { text: L(a.nombre) }), h("span", { text: " " + L(a.desc) }), h("span", { class: "mg-nota", text: disp.has(a.id) ? ` · ${a.coste} € · ${a.voluntarios} vol.` : ` · ${T.noPreparado}` })))))),
      estado, h("div", { class: "mg-acc" }, boton, U.menuPartida()));
    refrescar();
    function celebrar() { if (boton.getAttribute("aria-disabled")) { anunciar(T.motivosC["sin-fondos"]); return; } try { st.S = K.celebrarAniversario(st.D, C(), S(), [...sel]); } catch (err) { notificar(T.motivosC[err.message] || err.message, "mal"); return; } U.autoguardar(); U.abrir(); }
  }
  U.vAniversario = vAniversario;

  // ---------- Memoria final ----------
  function vMemoria() {
    const S0 = S(), F = S0.final, aniv = S0.aniversario;
    const claves = (F.claves || []).map(x => textoHist(x)).filter(Boolean);
    U.pantalla("mg-memoria", T.memoriaTitulo,
      h("div", { class: "mg-final" }, h("div", { class: "mg-final-foto" }, foto("galeria/ecce-homo-noche.jpg", "", "", "(max-width: 900px) 100vw, 1180px")),
        h("div", { class: "mg-final-tx" }, h("p", { class: "mg-sub", text: "22 · IV · 2006 — 22 · IV · 2031" }), anillo(F.global, 150, T.puntuacion), h("p", { class: "mg-nivel", text: T.niveles[F.nivel] }), h("p", { class: "mg-nota", text: T.memoriaNota }))),
      h("div", { class: "mg-dos" },
        seccion(T.legado.documental + " · " + T.legado.aniversario, h("ul", { class: "mg-indic" }, Object.entries(F.legado).map(([k, v]) => h("li", { class: "n-" + nivel(v) }, h("span", { class: "t", text: T.legado[k] }), barra(v, T.legado[k]), h("span", { class: "v", text: String(v) })))),
          aniv ? h("p", {}, h("b", { text: T.aniversarioT + ": " }), aniv.actos.map(id => L(C().actos_aniversario.find(a => a.id === id).nombre)).join(" · ")) : null),
        seccion(T.resultadosAnuales, linea([{ nombre: T.series.anual, v: F.anual }, { nombre: T.series.procesion, v: F.procesion }], F.procesion.map((_, i) => 2027 + i), { max: 100 }), h("p", { text: T.evolucionH(F.hermanos.inicio, F.hermanos.fin) }))),
      h("div", { class: "mg-dos" },
        seccion(T.aprendizajes, h("ul", { class: "mg-lista" }, F.recomendaciones.map(k => h("li", {}, U.icono("estrella"), T.recoFinal[k] || "")))),
        seccion(T.decisionesRelevantes, claves.length ? h("ul", { class: "mg-lista" }, claves.map(t => h("li", { text: t }))) : h("p", { class: "mg-nota", text: T.sinClaves }))),
      seccion(T.logrosNuevos, h("ul", { class: "mg-logros" }, C().logros.map(l => h("li", { class: S0.logros.includes(l.id) ? "ok" : "no" }, U.icono(S0.logros.includes(l.id) ? l.icono : "candado"), h("b", { text: L(l.nombre) }), h("span", { text: L(l.desc) })))), h("p", { class: "mg-nota", text: L(C().logros_nota) })),
      h("p", { class: "mg-nota", text: T.nota }),
      h("div", { class: "mg-acc" }, h("button", { type: "button", class: "btn lleno", onclick: U.elegir, text: T.nuevaCarrera }), h("button", { type: "button", class: "btn", onclick: U.exportar, text: T.exportarCarrera }), h("a", { class: "btn", href: U.R + (U.lang === "gl" ? "gl/" : "") + "juegos/", text: T.volverJuegos })));
  }
  U.vMemoria = vMemoria;

  // ---------- Tutorial (por pasos) y guía ----------
  function dialogo(id, contenido, alCerrar) {
    const dlg = h("dialog", { id, class: "mg-dlg", "aria-labelledby": id + "T" }, h("div", { class: "mg-dlg-c" }, contenido));
    dlg.addEventListener("close", () => { dlg.remove(); if (alCerrar) alCerrar(); });
    document.body.append(dlg); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    const t = dlg.querySelector("h3"); if (t) t.focus();
    return dlg;
  }
  U.tutorial = function () {
    let i = 0; const pasos = T.tutorial, V = T.tutVis, ev = { ...(st.C.eventos_carrera || []).find(x => x.id === "inv-sistema") }, P = (st.C.proyectos || []).find(p => p.id === "inventario");
    const sub = (t, o) => Object.entries(o || {}).reduce((x, [k, v]) => x.replace("{" + k + "}", v), t);
    const dif = st.D.dificultades.find(d => d.id === "experimentado") || st.D.dificultades[0];
    const form = st.D.acciones.find(a => a.id === "formacion") || { coste: {}, nombre: {} };
    const puntos = form.coste.acciones ?? 1, euros = form.coste.recursos || 0;
    const ICO_ETAPA = ["asamblea", "cruz", "vela", "calendario", "grafica"], ICO_TEMA = ["calendario", "rayo", "bandeja", "carpeta", "mapa"];
    const cont = h("div", {});
    const dlg = dialogo("mgTut", cont, () => { st.volverFoco = true; U.abrir(); });
    const visual = [
      () => h("ol", { class: "mgg-linea mgt-tiempo" }, V.tiempo.map((x, k) => h("li", {}, h("span", { class: "mgg-linea-ic" }, icono(ICO_ETAPA[k])), h("b", { text: x[0] }), h("p", { text: x[1] })))),
      () => h("div", { class: "mgt-flujo", role: "group", "aria-label": V.ejemplo }, h("span", { class: "mgt-pts" }, icono("rayo"), sub(V.tieneN, { n: dif.acciones })), h("span", { class: "mgt-flecha", "aria-hidden": "true", text: "→" }),
        h("span", { class: "mgt-usa" }, h("b", { text: sub(V.usas, { c: puntos, a: L(form.nombre) }) }), h("span", { class: "mgt-eur" }, icono("billete"), String(euros) + " €")),
        h("span", { class: "mgt-flecha", "aria-hidden": "true", text: "→" }), h("span", { class: "mgt-pts" }, icono("rayo"), sub(V.quedan, { n: dif.acciones - puntos })),
        h("p", { class: "mgt-leyenda" }, icono("rayo"), " " + V.puntosLeyenda, h("br"), icono("billete"), " " + V.eurosLeyenda)),
      () => {
        const remit = L((st.C.remitentes || {})[ev.remitente]) || ev.remitente;
        const vence = ev.plazo <= 1 ? V.venceUno : sub(V.venceN, { n: ev.plazo });
        return h("article", { class: "mgt-msg" },
          h("header", {}, h("span", { text: remit }), h("span", { class: "mgt-prio", text: V.prio[ev.prioridad] || "" }), h("span", { class: "mgt-plazo", text: vence })),
          h("h4", { class: "mgt-tit", text: L(ev.titulo) }),
          h("p", { class: "mgt-q" }, h("b", { text: V.decision + ": " }), (ev.opciones || []).map((o, k) => h("span", { class: "mgt-op" + (k === ev.sin_respuesta ? " mgt-def" : "") }, h("span", { class: "mgt-fake btn", text: L(o.texto) }), k === ev.sin_respuesta ? h("small", { text: " " + V.porDefecto }) : null))));
      },
      () => {
        const ef = (P && P.fases) || [];
        return h("div", {}, h("p", { class: "mgt-q" }, h("b", { text: L(P ? P.nombre : {}) })),
          h("ol", { class: "mgt-fases", "aria-label": V.fases }, ef.map(f => h("li", { class: "mgt-fase" + (f.decision ? " mgt-dec" : "") }, h("span", { text: L(f.nombre) }), h("span", { class: "mgt-eur" }, icono("billete"), String(f.coste) + " €"),
            f.decision ? h("span", { class: "mgt-badge" }, icono("alerta"), V.decideAqui + ": " + L((st.C.eventos_carrera || []).find(x => x.id === f.decision) ? st.C.eventos_carrera.find(x => x.id === f.decision).titulo : {})) : null))),
          h("p", { class: "mgt-leyenda" }, icono("carpeta"), " " + V.sigue));
      },
      () => h("div", { class: "mgt-jue" },
        h("p", { class: "mgt-cielo" }, icono("nube"), " " + T.riesgo(62)), h("p", { class: "mgt-cielo" }, icono("viento"), " " + T.vientoJ(42)),
        h("p", { class: "mgt-botones" }, h("span", { class: "btn mgt-fake", text: T.opJ.salir[0] }), h("span", { class: "btn mgt-fake mgt-ok", text: T.opJ.suspender[0] }), h("span", { class: "btn mgt-fake", text: T.aplazar })),
        h("p", { class: "mgt-leyenda", text: V.juevesEj }))
    ];
    function paso() {
      const ultimo = i === pasos.length - 1;
      cont.replaceChildren(
        h("div", { class: "mgt-cab" }, icono(ICO_TEMA[i], "grande"), h("p", { class: "mg-dlg-tipo", text: `${i + 1} / ${pasos.length}` }),
          h("ol", { class: "mgt-puntos", "aria-hidden": "true" }, pasos.map((_, k) => h("li", { class: k === i ? "on" : "" })))),
        h("h3", { id: "mgTutT", tabindex: "-1", text: pasos[i][0] }),
        h("div", { class: "mgt-vis" }, visual[i]()),
        h("p", { class: "mgt-texto", text: pasos[i][1] }),
        h("p", { class: "mg-acc" }, i > 0 ? h("button", { type: "button", class: "btn", onclick: () => { i--; paso(); }, text: T.tutAnterior }) : null,
          !ultimo ? h("button", { type: "button", class: "btn lleno", onclick: () => { i++; paso(); }, text: T.tutSiguiente }) : h("button", { type: "button", class: "btn lleno", onclick: () => dlg.close(), text: T.tutCerrar }),
          !ultimo ? h("button", { type: "button", class: "btn", onclick: () => dlg.close(), text: T.tutOmitir }) : null));
      cont.querySelector("h3").focus();
    }
    paso();
  };
  U.guiaDialogo = function () { const dlg = dialogo("mgGuia", h("div", {}, h("h3", { id: "mgGuiaT", tabindex: "-1", text: T.guia }), U.guiaContenido(), h("p", {}, h("button", { type: "button", class: "btn lleno", onclick: () => dlg.close(), text: T.guiaVolver })))); };
})(typeof window !== "undefined" ? window : globalThis);
