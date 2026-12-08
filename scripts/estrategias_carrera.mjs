// Jugadores automáticos del modo carrera (2027–2031), para las simulaciones de equilibrio de scripts/pruebas_carrera.mjs.
// Reproducibles: cada uno usa su propio generador con la semilla de la partida.
//
// equilibrada   planifica cada área con prioridades razonables (la referencia)
// aleatoria     reparte, elige y responde al azar (sin salir con riesgo grave a propósito)
// patrimonio    todo a conservación del patrimonio
// equipos       todo a formación y cuidado de los equipos
// recursos      acapara recursos y reserva; gasta lo mínimo
// grupojoven    todo al Grupo Joven y sus proyectos
// documental    solo el documental y lo que necesita
// repetitiva    en los turnos mensuales repite siempre la misma acción
// cortoplazo    prepara bien cada Semana Santa y no invierte en nada más
// largoplazo    invierte en proyectos por delante de la Cuaresma
// explotar      intenta romper el motor: delega todo, inicia todos los proyectos, reasigna y recauda sin parar
// imprudente    como la equilibrada, pero sale siempre el Jueves Santo (comprueba que la seguridad pesa más)
import { prioridad, opcionJueves, ordenarCortejo } from "./estrategias_manager.mjs";

export const ESTRATEGIAS = ["equilibrada", "aleatoria", "patrimonio", "equipos", "recursos", "grupojoven", "documental", "repetitiva", "cortoplazo", "largoplazo", "explotar", "imprudente"];
const REPARTOS = {
  equilibrada: { funcionamiento: 40, conservacion: 15, formacion: 10, proyectos: 25, reserva: 10 },
  patrimonio: { funcionamiento: 35, conservacion: 45, formacion: 5, proyectos: 10, reserva: 5 },
  equipos: { funcionamiento: 45, conservacion: 5, formacion: 35, proyectos: 10, reserva: 5 },
  recursos: { funcionamiento: 50, conservacion: 5, formacion: 5, proyectos: 10, reserva: 30 },
  grupojoven: { funcionamiento: 45, conservacion: 5, formacion: 20, proyectos: 25, reserva: 5 },
  documental: { funcionamiento: 45, conservacion: 5, formacion: 5, proyectos: 40, reserva: 5 },
  repetitiva: { funcionamiento: 60, conservacion: 10, formacion: 10, proyectos: 10, reserva: 10 },
  cortoplazo: { funcionamiento: 75, conservacion: 5, formacion: 5, proyectos: 5, reserva: 10 },
  largoplazo: { funcionamiento: 35, conservacion: 15, formacion: 10, proyectos: 35, reserva: 5 },
  explotar: { funcionamiento: 30, conservacion: 0, formacion: 0, proyectos: 40, reserva: 30 },
  imprudente: { funcionamiento: 45, conservacion: 15, formacion: 10, proyectos: 20, reserva: 10 }
};
// Proyectos que cada estrategia pone en marcha cuando puede (por orden de preferencia)
const PROYECTOS = {
  equilibrada: ["doc-2027", "doc-2028", "doc-2029", "doc-2030", "doc-2031", "aniversario", "entrevistas", "inventario", "fotografias", "digitalizacion", "tronos", "seguridad", "formacion-llevadores", "comunicacion", "libro", "exposicion", "acogida", "almacenamiento"],
  patrimonio: ["inventario", "almacenamiento", "aniversario"],
  equipos: ["formacion-llevadores", "seguridad", "acogida", "aniversario"],
  recursos: ["aniversario"],
  grupojoven: ["fotografias", "digitalizacion", "entrevistas", "doc-2027", "doc-2028", "comunicacion", "doc-2029", "doc-2030", "doc-2031", "aniversario"],
  documental: ["doc-2027", "doc-2028", "doc-2029", "doc-2030", "doc-2031", "entrevistas", "inventario", "tronos", "aniversario"],
  repetitiva: ["doc-2027", "doc-2028", "doc-2029", "doc-2030", "doc-2031", "aniversario"],
  cortoplazo: [],
  largoplazo: ["doc-2027", "doc-2028", "doc-2029", "doc-2030", "doc-2031", "inventario", "digitalizacion", "fotografias", "entrevistas", "almacenamiento", "tronos", "formacion-llevadores", "comunicacion", "seguridad", "acogida", "libro", "exposicion", "aniversario"],
  explotar: null, imprudente: null
};

export function jugarCarrera(M, K, D, C, op) {
  const { dificultad = "experimentado", semilla = 1, estrategia = "equilibrada", escenario = "normal", hasta = null } = op;
  let r = (semilla * 2654435761 + 97) % 2147483648;
  const azar = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
  const elegir = l => l[Math.floor(azar() * l.length)];
  const est = estrategia, base = ["imprudente"].includes(est) ? "equilibrada" : est;
  const lista = PROYECTOS[est] || PROYECTOS.equilibrada;
  let c = K.nuevaCarrera(D, C, { dificultad, semilla, escenario, modo: "carrera" });
  let guard = 0;
  const responderTodo = () => {
    for (const m of c.bandeja.filter(m => m.tipo === "decision" && !["resuelto", "caducado"].includes(m.estado))) {
      const ev = C.eventos_carrera.find(x => x.id === m.ev);
      const ok = ev.opciones.map((o, i) => [o, i]).filter(([o]) => !o.coste || K.disponible(c, o.coste.fondo) >= o.coste.v);
      if (!ok.length) continue;
      let k;
      if (est === "aleatoria") k = elegir(ok)[1];
      else if (est === "explotar") k = ok.sort((a, b) => ((a[0].coste || {}).v || 0) - ((b[0].coste || {}).v || 0))[0][1];
      else if (est === "recursos") k = ok.filter(([o]) => !o.coste).sort((a, b) => b[0].respuesta - a[0].respuesta)[0]?.[1] ?? ok[0][1];
      else k = ok.sort((a, b) => b[0].respuesta - a[0].respuesta || ((a[0].coste || {}).v || 0) - ((b[0].coste || {}).v || 0))[0][1];
      try { c = K.responder(D, C, c, m.n, k); } catch (x) { /* fondos */ }
    }
  };
  const iniciar = () => {
    const ids = est === "explotar" || est === "aleatoria" ? C.proyectos.map(p => p.id).sort(() => azar() - 0.5) : lista;
    const activos = () => Object.entries(c.proyectos).filter(([id, p]) => p.estado !== "hecho" && !C.proyectos.find(x => x.id === id).campana).length;
    const max = est === "explotar" ? 99 : est === "largoplazo" ? 5 : est === "equilibrada" || est === "imprudente" ? 2 : 3;
    for (const id of ids) { const camp = !!C.proyectos.find(p => p.id === id).campana; if (activos() >= max && !camp) continue; if (K.puedeIniciar(D, C, c, id) == null) { try { c = K.iniciarProyecto(D, C, c, id); } catch (x) { /* */ } } }
  };
  // Delegación: los dos proyectos más prioritarios (las campañas primero); se quita a los menos prioritarios si hace falta
  const reDelegar = () => {
    if (est === "cortoplazo" || est === "recursos" || est === "repetitiva" || est === "patrimonio" || est === "equipos") return;
    if (est === "aleatoria") { const l = Object.entries(c.proyectos).filter(([, p]) => p.estado === "activo" && !p.delegado); if (l.length && azar() < 0.3 && Object.values(c.proyectos).filter(p => p.delegado).length < 2) c = K.delegar(D, C, c, l[0][0], true); return; }
    const pri = id => C.proyectos.find(x => x.id === id).prioridad * 10 - C.proyectos.find(x => x.id === id).limite.anio % 100;
    const act = Object.entries(c.proyectos).filter(([, p]) => p.estado === "activo").map(([id]) => id).sort((a, b) => pri(b) - pri(a));
    const quiero = act.slice(0, 2);
    for (const [id, p] of Object.entries(c.proyectos)) if (p.delegado && !quiero.includes(id) && est !== "explotar") c = K.delegar(D, C, c, id, false);
    for (const id of (est === "explotar" ? act : quiero)) { if (Object.values(c.proyectos).filter(p => p.delegado).length >= 2) break; if (!c.proyectos[id].delegado) c = K.delegar(D, C, c, id, true); }
  };
  while (c.etapa !== "fin" && guard++ < 3000) {
    if (hasta && hasta(c)) return c;
    if (c.etapa === "plan") {
      let rep = REPARTOS[base] || REPARTOS.equilibrada;
      if (est === "aleatoria") { const v = [30, 0, 0, 0, 0]; for (let i = 0; i < 14; i++) v[Math.floor(azar() * 5)] += 5; rep = Object.fromEntries(K.FONDOS.map((f, i) => [f, v[i]])); }
      const sec = C.objetivos_secundarios.map(o => o.id);
      const pro = [];
      const pre = K.presupuesto(D, C, c), presu = pre.total * rep.proyectos / 100;
      let gasto = 0;
      for (const id of (est === "explotar" || est === "aleatoria" ? C.proyectos.map(p => p.id) : lista)) { const p = C.proyectos.find(x => x.id === id); if (K.puedeIniciar(D, C, c, id) == null && gasto + p.fases[0].coste <= presu + 2 && pro.length < (est === "explotar" ? 99 : 3)) { pro.push(id); gasto += p.fases[0].coste; } }
      c = K.planificar(D, C, c, { reparto: rep, secundarios: est === "aleatoria" ? [elegir(sec)] : ["documentos", "grupo-joven"], proyectos: pro });
      reDelegar();
      continue;
    }
    if (c.etapa === "semanas") {
      const d = K.datos(D, C, c);
      responderTodo();
      let e = c.temporada;
      while (e.pendientes.length) {
        const ev = d.eventos.find(x => x.id === e.pendientes[0].id);
        const ok = ev.opciones.map((o, i) => [o, i]).filter(([o]) => !(o.coste && o.coste.recursos > e.recursos));
        const k = est === "aleatoria" ? elegir(ok)[1] : ok.sort((a, b) => b[0].respuesta - a[0].respuesta)[0][1];
        c = K.resolverTemporada(D, C, c, k); e = c.temporada;
      }
      if (est !== "aleatoria") {
        const ps = e.gj.propuestas;
        if (ps.length && e.recursos > 22 && !e.banderas["gj-semana-" + e.semana]) { try { c = K.grupoJoven(D, C, c, [ps[0]]); } catch (x) { /* */ } }
        if (e.semana >= 9 && !e.cortejo.aprobado && !M.cortejoCorrecto(d, c.temporada)) { let t = c.temporada; t = ordenarCortejo(M, d, t); c = Object.assign({}, c, { temporada: t }); }
      } else if (e.semana >= 9 && azar() < 0.5) { let t = ordenarCortejo(M, d, c.temporada); c = Object.assign({}, c, { temporada: t }); }
      let vueltas = 0;
      while (c.temporada.acciones > 0 && vueltas++ < 20) {
        e = c.temporada;
        const disp = M.accionesDisponibles(d, e).filter(a => !a.motivo);
        // Largo plazo y documental: trabajan en su proyecto antes que en lo que no es urgente de la Cuaresma
        const activos = Object.keys(c.proyectos).filter(id => K.impedimentoProyecto(D, C, c, id) == null);
        if ((est === "largoplazo" || est === "documental" || est === "explotar") && activos.length && e.semana <= 8 && azar() < 0.5) { c = K.trabajarProyecto(D, C, c, elegir(activos)); continue; }
        let a = est === "aleatoria" ? (disp.length ? elegir(disp) : null) : prioridad(M, d, e, disp);
        if (!a && activos.length && est !== "cortoplazo") { c = K.trabajarProyecto(D, C, c, activos[0]); continue; }
        if (!a) break;
        c = K.accionTemporada(D, C, c, a.id, a.objetivo);
      }
      if (c.temporada.pendientes.length) continue;
      if (est !== "cortoplazo" && est !== "recursos" && est !== "aleatoria") { for (const p of C.proyectos.filter(p => p.campana && (PROYECTOS[est] || PROYECTOS.equilibrada).includes(p.id))) if (K.puedeIniciar(D, C, c, p.id) == null) { try { c = K.iniciarProyecto(D, C, c, p.id); } catch (x) { /* */ } } }
      reDelegar();
      c = K.terminarSemana(D, C, c);
      continue;
    }
    if (c.etapa === "jueves") {
      const { estado, info } = K.faseJueves(D, C, c); c = estado;
      c = K.decidirJueves(D, C, c, opcionJueves(K.datos(D, C, c), info, est === "imprudente" ? "imprudente" : est === "aleatoria" ? "planificada" : "planificada", elegir));
      continue;
    }
    if (c.etapa === "informe" || c.etapa === "balance") { c = K.continuar(D, C, c); continue; }
    if (c.etapa === "aniversario") {
      const actos = K.actosDisponibles(D, C, c).sort((a, b) => b.valor / b.voluntarios - a.valor / a.voluntarios);
      const sel = []; let coste = 0, vol = 0; const cap = K.capacidad(c), rec = K.recursosAniversario(c);
      for (const a of actos) if (coste + a.coste <= rec && (vol + a.voluntarios <= cap || est === "explotar" || est === "aleatoria")) { sel.push(a.id); coste += a.coste; vol += a.voluntarios; }
      c = K.celebrarAniversario(D, C, c, sel.length ? sel : [actos[0].id]);
      continue;
    }
    if (c.etapa === "post") {
      responderTodo();
      if (est !== "cortoplazo" && est !== "recursos") iniciar();
      reDelegar();
      let vueltas = 0;
      while (c.acciones > 0 && vueltas++ < 12) {
        const a = accionPost(M, K, D, C, c, est, azar, elegir);
        if (!a) break;
        try { c = a.reasignar ? K.reasignar(D, C, c, a.de, a.a, a.v) : K.hacerCarrera(D, C, c, a.id, a.obj); } catch (x) { break; }
      }
      responderTodo();
      c = K.terminarTurno(D, C, c);
      continue;
    }
    throw new Error("etapa inesperada: " + c.etapa);
  }
  return c;
}

// Elige la acción de un turno mensual según la estrategia
function accionPost(M, K, D, C, c, est, azar, elegir) {
  const disp = K.accionesCarrera(D, C, c).filter(a => !a.motivo);
  const proy = Object.keys(c.proyectos).filter(id => K.impedimentoProyecto(D, C, c, id) == null).map(id => ({ id: "trabajar", objetivo: id }));
  const todas = disp.concat(proy);
  if (!todas.length) return null;
  const pick = a => a && { id: a.id, obj: a.objetivo };
  const F = c.economia.fondos;
  if (est === "aleatoria") return pick(elegir(todas));
  if (est === "repetitiva") return pick(todas.find(a => a.id === "campana-comunicacion") || todas.find(a => a.id === "investigacion") || null);
  if (est === "cortoplazo") return pick(todas.find(a => a.id === "recaudar") || todas.find(a => a.id === "descanso" && c.equipos[a.objetivo].fatiga >= 30) || null);
  if (est === "recursos") return pick(todas.find(a => a.id === "recaudar") || todas.find(a => a.id === "descanso" && c.equipos[a.objetivo].fatiga >= 40) || null);
  if (est === "explotar") {
    const parado = Object.entries(c.proyectos).find(([, p]) => p.estado === "sin-fondos");
    if (parado && F.reserva >= 6) return { reasignar: true, de: "reserva", a: "proyectos", v: 6 };
    return pick(todas.find(a => a.id === "recaudar") || proy[0] || todas.find(a => a.id === "digitalizar") || todas[0]);
  }
  const t = K.turnoId(C, c), fat = id => c.equipos[id].fatiga;
  const puntos = a => {
    const pesos = { patrimonio: { conservacion: 2, revision: 1.5 }, equipos: { formacion: 2, descanso: 1.5, encuentro: 1.5 }, grupojoven: { mentoria: 2.2, trabajar: 1.3 }, documental: { trabajar: 1.6 }, largoplazo: { trabajar: 1.7 } }[est] || {};
    const w = pesos[a.id] || 1;
    switch (a.id) {
      case "descanso": return fat(a.objetivo) >= 55 ? 70 * w : fat(a.objetivo) >= 40 ? 30 * w : -1;
      case "conservacion": { const p = c.patrimonio[a.objetivo]; return p.cond < 55 ? 64 * w : p.cond < 70 ? 46 * w : (est === "patrimonio" && p.cond < 88) || (F.conservacion >= 8 && p.cond < 80) ? 25 : -1; }
      case "revision": return c.anio - c.patrimonio[a.objetivo].ultima >= C.fichas.find(f => f.id === a.objetivo).revision ? 28 * w : -1;
      case "asesoramiento": return c.patrimonio[a.objetivo].cond == null ? -1 : c.patrimonio[a.objetivo].cond < 40 && F.conservacion >= 14 ? 40 * w : -1;
      case "trabajar": { const def = C.proyectos.find(p => p.id === a.objetivo), pp = c.proyectos[a.objetivo]; const urg = def.limite.anio <= c.anio ? 20 : 0; const atras = def.campana === "documental" && def.limite.anio === c.anio && pp.fase / def.fases.length < (c.turno + 2) / 7 ? 22 : 0; if (atras) return 70 + atras; return (def.campana ? 48 : 36) * w + urg - (fat(def.fases[c.proyectos[a.objetivo].fase].equipo || def.depto) >= 60 ? 30 : 0); }
      case "formacion": return fat(a.objetivo) < 45 && c.equipos[a.objetivo].formacion < (F.formacion >= 8 ? 75 : 60) && (D.equipos.find(q => q.id === a.objetivo).llevadores || ["montaje", "organizacion"].includes(a.objetivo)) ? 30 * w : -1;
      case "encuentro": return c.equipos[a.objetivo].coordinacion < 45 ? 18 * w : -1;
      case "captacion": return c.hermandad.voluntarios < 30 ? 32 : -1;
      case "acogida": return c.hermandad.acogida < 40 ? 22 : -1;
      case "actividad-hermandad": return c.ind.convivencia < 55 ? 26 : -1;
      case "campana-comunicacion": return c.ind.comunicacion < 45 ? 27 : -1;
      case "investigacion": return c.archivo.documentos < 60 ? 20 : -1;
      case "digitalizar": return 18;
      case "mentoria": return c.gj.relevo < 60 ? 24 * w : -1;
      case "cultos": return 33;
      case "planificacion": return 45;
      case "bandas": return 40;
      case "seguridad": return c.ind.seguridad < 55 ? 35 : -1;
      case "recaudar": return F.funcionamiento < 6 ? 38 : -1;
      default: return -1;
    }
  };
  // Proyecto parado por fondos: reasignar desde la reserva o el funcionamiento
  const parado = Object.entries(c.proyectos).find(([, p]) => p.estado === "sin-fondos");
  if (parado && (est === "equilibrada" || est === "documental" || est === "largoplazo" || est === "grupojoven")) {
    const def = C.proyectos.find(p => p.id === parado[0]), falta = Math.ceil((def.fases[parado[1].fase].coste - F.proyectos) / 0.8) + 1;
    const de = F.reserva >= falta + 4 ? "reserva" : F.funcionamiento >= falta + 6 ? "funcionamiento" : null;
    if (de) return { reasignar: true, de, a: "proyectos", v: falta };
  }
  const l = todas.map(a => [puntos(a), a]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0]);
  void t;
  return l.length ? pick(l[0][1]) : null;
}
