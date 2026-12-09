/* Cofradía Manager V3 · ENTRADA DE DESARROLLO de la carrera (local). No sustituye ni publica el juego existente.
 * Usa los módulos reales + ManagerOrquestador. Los artículos y edificios son FIXTURES identificados, no contenido del juego.
 * Sin innerHTML: todo se escribe con textContent. */
(function () {
  "use strict";
  const X = window.ManagerContratos, O = window.ManagerOrquestador, E = window.ManagerEconomia, REG = window.ManagerProcesion.REGISTRO;
  const CB = { conceptoEs: "Fixture de desarrollo", conceptoGl: "Fixture de desenvolvemento" };
  const art = { id: "manto-prueba", name: { es: "Manto de prueba (FIXTURE)", gl: "Manto de proba (FIXTURE)" }, description: { es: "Fixture", gl: "Fixture" }, category: "enseres", price_cents: 100000, recurring_cents: 2000, requirements: { ninguno: true }, actions: 1, weeks: 2, capacity: 0, effects: [], unique: false, resalable: true, asset_id: "ASSET_manto-prueba", status: "verificada", espacio: 0, contrato: { anticipoBps: 3000, reembolsoBps: 5000 } };
  const CTX = { catalogo: { version: "fixture-dev", articulos: [art] }, edificios: { items: [{ id: "local", capacidad: 100, precioCents: 1000000, mantenimientoCents: 12000, semanas: 8, anticipoBps: 3000 }] } };
  const SEC = [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: 600 }, { id: "hachones", tipo: "hachones", largo: 80, cabeza: 500 }, { id: "cofrades", tipo: "cofrades", largo: 100, cabeza: 380 }, { id: "ecce-homo", tipo: "ecce-homo", largo: 40, cabeza: 250 }, { id: "clemencia", tipo: "clemencia", largo: 40, cabeza: 170 }, { id: "banda", tipo: "banda", largo: 60, cabeza: 60 }];
  const RANURA = "dev1", RE_ESP = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
  let estado = null, contador = 0, ultima = null, recorrido = null;
  const gu = window.ManagerGuardado.crear({ almacen: window.localStorage });
  const orq = O.crear({ ctx: CTX, guardar: e => gu.guardar(e, { ranura: RANURA, reemplazar: true }), notificar: (ef, r) => log("notificación tras guardar: " + (r && r.pasos ? r.pasos.length + " paso(s)" : "ok")) });
  const $ = (t, a, txt) => { const n = document.createElement(t); if (a) for (const k of Object.keys(a)) n.setAttribute(k, a[k]); if (txt !== undefined) n.textContent = txt; return n; };
  const app = document.getElementById("app");
  const sesion = String(Date.now()).slice(-8);
  const nuevoOp = p => p + "-" + sesion + "-" + String(++contador).padStart(4, "0");

  function log(t, c) { const p = $("p", c ? { class: c } : null, t); const r = document.getElementById("registro"); if (r) { r.insertBefore(p, r.firstChild); } }
  function paso(e, tipo, carga) { const r = X.ejecutar(e, { operationId: nuevoOp("ini"), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTX); if (!r.ok) throw new Error(tipo + ": " + r.codigo); return r.estado; }
  function nueva() {
    let e = X.sellar(X.estadoNuevo({ careerId: "carrera-dev-01", gameDate: "2027-02-01", semilla: 7, catalogoVersion: "fixture-dev", fondos: { caja: 5000000 } }));
    const INI = { recorrido, secciones: SEC, limites: { separacionMin: 10, separacionMax: 150, avanceMax: 100 }, jornada: "2027-03-25", inicio: { fecha: "2027-03-25", minuto: 1260 } };
    for (const [t, c] of [["iniciar-reloj", {}], ["iniciar-patrimonio", {}], ["iniciar-instalaciones", { reservaInicial: 25 }], ["iniciar-eventos", {}], ["iniciar-reputacion", { dificultad: "normal" }], ["establecer-poblacion", { total: 600 }], ["establecer-cuota-inicial", { cuota: 2000 }], ["establecer-confianza", { valor: 60 }], ["iniciar-procesion", INI], ["cobrar-cuotas", { conceptoEs: "Cuotas del ejercicio 1 (inicio de carrera)", conceptoGl: "Cotas do exercicio 1 (inicio de carreira)" }]]) e = paso(e, t, c);
    estado = e; gu.guardar(e, { ranura: RANURA, reemplazar: true }); log("Nueva carrera de desarrollo (datos de prueba)."); pintar();
  }
  function resumen(r, titulo) {
    if (!r.ok) { log(titulo + " · rechazado: " + (r.codigo || "") + " " + (r.mensaje || ""), "mal"); return; }
    if (r.estado) estado = r.estado;
    log(titulo + (r.repetida ? " · repetida: no se aplica de nuevo" : " · hecho") + (r.parada ? " · parada: " + r.parada.motivo + (r.parada.fecha ? " (" + r.parada.fecha + ")" : "") : ""));
    for (const f of r.faltantes || []) log("falta regla: " + f.mensaje, "falta");
    pintar();
  }
  function orden(titulo, fn, reutilizar) { if (!estado) return; const op = reutilizar && ultima ? ultima.op : nuevoOp(titulo.slice(0, 6).replace(/[^a-z]/gi, "x").toLowerCase().padEnd(3, "x")); if (!reutilizar) ultima = { op, titulo, fn }; resumen(fn(op), titulo); }
  const acc = {
    comprar: op => { let r = orq.ordenar(estado, { operationId: op + "-a", careerId: estado.careerId, revisionEsperada: estado.revision, tipo: "cotizar-articulo", carga: { id: "cot-" + op.slice(-8), articuloId: "manto-prueba" } }); if (!r.ok) return r; return orq.ordenar(r.estado, { operationId: op + "-b", careerId: estado.careerId, revisionEsperada: r.estado.revision, tipo: "confirmar-compra", carga: Object.assign({ cotizacionId: "cot-" + op.slice(-8) }, CB) }); },
    obra: op => orq.ordenar(estado, { operationId: op, careerId: estado.careerId, revisionEsperada: estado.revision, tipo: "contratar-obra", carga: Object.assign({ edificio: "local" }, CB) }),
    avanzar: n => op => orq.avanzar(estado, { opId: op, semanas: n }),
    cerrar: op => orq.cerrarAnio(estado, { opId: op }),
    pron: op => orq.ordenar(estado, { operationId: op, careerId: estado.careerId, revisionEsperada: estado.revision, tipo: "generar-pronostico", carga: {} }),
    aplazar: op => { const j = estado.procesion.jornada, d = new Date(j + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 7); return orq.procesion(estado, { opId: op, paso: "decidir", opcion: "aplazar", nuevaJornada: d.toISOString().slice(0, 10) }); },
    suspender: op => orq.procesion(estado, { opId: op, paso: "decidir", opcion: "suspender" }),
    decision: op => { const s = JSON.parse(JSON.stringify(estado)); s.eventos.abiertos["decision-fixture"] = { desde: s.calendario.gameDate, aplazadoHasta: null }; return { ok: true, estado: X.sellar(s) }; },
    aplazarDec: op => orq.ordenar(estado, { operationId: op, careerId: estado.careerId, revisionEsperada: estado.revision, tipo: "aplazar-evento", carga: { id: "decision-fixture", hasta: (function () { const d = new Date(estado.calendario.gameDate + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 8); return d.toISOString().slice(0, 10); })() } })
  };
  function dato(t, v) { const d = $("div"); d.appendChild($("b", null, t)); d.appendChild(document.createTextNode(v)); return d; }
  function pintar() {
    const cont = document.getElementById("estado"); while (cont.firstChild) cont.removeChild(cont.firstChild); if (!estado) return;
    const res = E.resumen(estado), P = estado.procesion, ped = Object.values(estado.tienda && estado.tienda.pedidos || {}).filter(p => p.estado === "pendiente").length, obras = Object.values(estado.instalaciones.obras || {}).filter(o => o.estado === "en-obra").length;
    const dec = orq.decisionesPendientes(estado);
    for (const [t, v] of [["Fecha de juego", estado.calendario.gameDate], ["Acciones", estado.acciones.disponibles + " / 5"], ["Caja", RE_ESP.format(estado.libro.fondos.caja / 100)], ["Caja libre", RE_ESP.format(res.libre / 100)], ["Cofrades", String(estado.cofrades.total)], ["Ejercicio", String(estado.cofrades.ejercicio)], ["Pedidos pendientes", String(ped)], ["Obras en curso", String(obras)], ["Procesión", P.estado + " · jornada " + P.jornada], ["Decisiones obligatorias", dec.length ? dec.join(", ") : "ninguna"], ["Revisión", String(estado.revision)]]) cont.appendChild(dato(t, v));
    for (const b of app.querySelectorAll("button[data-solo]")) b.disabled = !estado;
  }
  function boton(texto, fn, fix) { const b = $("button", { type: "button", "data-solo": "1" }, texto + (fix ? " (FIXTURE)" : "")); if (fix) b.className = "fix"; b.addEventListener("click", fn); return b; }
  function montar() {
    app.appendChild($("div", { class: "aviso", role: "note" }, "ENTRADA DE DESARROLLO — datos de prueba (FIXTURES). No es el juego publicado; no sustituye a la versión existente."));
    const m = $("main", { id: "principal" }); app.appendChild(m); m.appendChild($("h1", null, "Cofradía Manager V3 · carrera (desarrollo)"));
    m.appendChild($("h2", null, "Estado")); m.appendChild($("div", { id: "estado", class: "estado", "aria-live": "polite" }));
    m.appendChild($("h2", null, "Gestión")); const g = $("div", { class: "acciones" }); m.appendChild(g);
    const n = $("button", { type: "button", id: "b-nueva" }, "Nueva carrera"); n.addEventListener("click", () => { try { nueva(); } catch (e) { log(String(e.message), "mal"); } }); g.appendChild(n);
    g.appendChild(boton("Comprar manto", () => orden("Comprar manto", acc.comprar), true)); g.appendChild(boton("Contratar obra", () => orden("Contratar obra", acc.obra), true));
    m.appendChild($("h2", null, "Tiempo")); const t = $("div", { class: "acciones" }); m.appendChild(t);
    t.appendChild(boton("Avanzar 1 semana", () => orden("Avanzar 1 semana", acc.avanzar(1)))); t.appendChild(boton("Avanzar 4 semanas", () => orden("Avanzar 4 semanas", acc.avanzar(4)))); t.appendChild(boton("Avanzar hasta fin de año (48 semanas)", () => orden("Avanzar 48 semanas", acc.avanzar(48))));
    t.appendChild(boton("Cerrar año", () => orden("Cerrar año", acc.cerrar))); t.appendChild(boton("Repetir la última orden", () => { if (ultima) orden(ultima.titulo, ultima.fn, true); }));
    t.appendChild(boton("Abrir decisión obligatoria", () => { if (estado) resumen(acc.decision(), "Decisión obligatoria abierta"); }, true)); t.appendChild(boton("Aplazar la decisión", () => orden("Aplazar decisión", acc.aplazarDec), true));
    m.appendChild($("h2", null, "Procesión")); const p = $("div", { class: "acciones" }); m.appendChild(p);
    p.appendChild(boton("Generar pronóstico", () => orden("Pronóstico", acc.pron))); p.appendChild(boton("Aplazar procesión una semana", () => orden("Aplazar procesión", acc.aplazar))); p.appendChild(boton("Suspender procesión", () => orden("Suspender procesión", acc.suspender)));
    m.appendChild($("h2", null, "Partida")); const s = $("div", { class: "acciones" }); m.appendChild(s);
    s.appendChild(boton("Guardar", () => { const r = gu.guardar(estado, { ranura: RANURA, reemplazar: true }); log(r.ok ? "Guardado (revisión " + estado.revision + ")." : "No se pudo guardar: " + r.codigo, r.ok ? null : "mal"); }));
    const c = $("button", { type: "button", id: "b-cargar" }, "Cargar"); c.addEventListener("click", () => { const r = gu.cargar({ ranura: RANURA }); if (r.ok && !r.vacio) { estado = r.estado; log("Cargado (revisión " + estado.revision + ")."); pintar(); } else log("No hay partida válida.", "mal"); }); s.appendChild(c);
    m.appendChild($("h2", null, "Registro")); m.appendChild($("div", { id: "registro", role: "log", "aria-live": "polite" }));
    window.__carrera = { get estado() { return estado; }, orq, acc };
    for (const b of app.querySelectorAll("button[data-solo]")) b.disabled = true;
    fetch("../datos-prueba/procesion/recorrido-repositorio.json").then(r => r.json()).then(j => { recorrido = j; log("Recorrido de pruebas cargado (fixture del repositorio). Pulsa «Nueva carrera»."); }).catch(() => log("No se pudo cargar el recorrido de pruebas.", "mal"));
  }
  montar();
})();
