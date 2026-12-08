// Jugadores automáticos de Cofradía Manager para las pruebas y el equilibrado (scripts/pruebas_manager.mjs).
// - planificada: juega como una persona que planifica (prioridades por semana, descansos, plazos).
// - aleatoria: elige acciones y respuestas al azar.
// - unBoton(id): repite siempre la misma acción mientras pueda (busca estrategias dominantes).
// - imprudente: planifica bien, pero el Jueves Santo sale siempre, llueva o no.
// paradaJueves: true devuelve la partida al empezar el Jueves Santo (para explorar sus ramas).
export function jugar(M, d, op) {
  const { dificultad = "experimentado", semilla = 1, estrategia = "planificada", accion = null, paradaJueves = false } = op;
  let e = M.nuevaPartida(d, { dificultad, semilla });
  let r = semilla * 7919 + 17;
  const azar = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
  const elegir = l => l[Math.floor(azar() * l.length)];
  let pasos = 0;
  while (e.fase === "semana" && pasos++ < 1000) {
    while (e.pendientes.length) {
      const ev = d.eventos.find(x => x.id === e.pendientes[0].id);
      const ok = ev.opciones.map((o, i) => [o, i]).filter(([o]) => !(o.coste && o.coste.recursos > e.recursos));
      const pick = estrategia === "aleatoria" || estrategia === "unboton" ? elegir(ok)[1] : ok.sort((a, b) => b[0].respuesta - a[0].respuesta)[0][1];
      e = M.resolverEvento(d, e, pick);
    }
    if (estrategia === "planificada" || estrategia === "imprudente") {
      // Grupo Joven: una propuesta por semana si hay recursos (combinando si hay sinergia)
      const ps = e.gj.propuestas;
      if (ps.length && e.recursos > 22) {
        const g = ps.map(id => d.grupo_joven.find(x => x.id === id));
        const sin = g.length === 2 && (g[0].sinergia || []).includes(g[1].id);
        try { e = M.grupoJoven(d, e, sin && e.recursos > 30 ? ps.slice(0, 2) : [ps[0]]); } catch (x) { /* sin recursos */ }
      }
      if (e.semana >= 9 && !e.cortejo.aprobado && !M.cortejoCorrecto(d, e)) e = ordenarCortejo(M, d, e);
    }
    if (estrategia === "aleatoria" && e.semana >= 9 && azar() < 0.5) e = ordenarCortejo(M, d, e);
    let vueltas = 0;
    while (e.acciones > 0 && vueltas++ < 20) {
      const disp = M.accionesDisponibles(d, e).filter(a => !a.motivo);
      if (!disp.length) break;
      let a;
      if (estrategia === "aleatoria") a = elegir(disp);
      else if (estrategia === "unboton") { a = disp.find(x => x.id === accion); if (!a) break; }
      else a = prioridad(M, d, e, disp);
      if (!a) break;
      e = M.hacerAccion(d, e, a.id, a.objetivo);
    }
    e = M.terminarSemana(d, e);
  }
  if (paradaJueves) return e;
  let guard = 0;
  while (e.fase === "jueves" && guard++ < 100) {
    const { estado, info } = M.faseJueves(d, e); e = estado;
    const op = opcionJueves(d, info, estrategia, elegir);
    e = M.decidirJueves(d, e, op);
  }
  return e;
}
// Política del Jueves Santo de cada estrategia (la usan también las estrategias de carrera)
export function opcionJueves(d, info, estrategia, elegir) {
  let op = info.opciones[0];
  if (estrategia === "aleatoria") op = elegir(info.opciones);
  else if (info.fase === "decision") {
    const rg = info.riesgo;
    if (estrategia === "imprudente") op = "salir";
    else if (rg >= 45) op = "suspender";
    else if (rg >= 25 && info.opciones.includes("esperar")) op = "esperar";
    else if (rg >= 30 && info.opciones.includes("recorrido-corto")) op = "recorrido-corto";
    else op = rg >= 40 ? "suspender" : "salir";
  } else if (info.fase === "procesion" && info.incidencia) {
    const inc = d.jueves.incidencias.find(x => x.id === info.incidencia);
    op = "inc-" + inc.opciones.map((o, k) => [o.respuesta, k]).sort((a, b) => b[0] - a[0])[0][1];
  } else if (info.fase === "procesion" && info.lluvia) op = info.opciones.includes("fundas") ? "fundas" : "regresar";
  else if (info.fase === "meteo") op = info.p >= 30 ? "avisar" : "mantener";
  else if (info.fase === "llevadores") op = info.opciones.includes("reserva") ? "reserva" : info.opciones[0];
  else if (info.fase === "patrimonio") op = info.opciones.includes("urgente") ? "urgente" : info.opciones[0];
  else if (info.fase === "bandas") op = info.opciones.includes("reunion-rapida") ? "reunion-rapida" : "confirmar";
  else if (info.fase === "seguridad") op = info.opciones.includes("refuerzo") ? "refuerzo" : "confirmar";
  return op;
}
export function ordenarCortejo(M, d, e) {
  const ref = d.cortejo.map(c => c.id);
  for (let i = 0; i < ref.length; i++) {
    let j = e.cortejo.orden.indexOf(ref[i]);
    while (j > i) { e = M.moverCortejo(d, e, j, -1); j--; }
  }
  return e;
}
// Prioridades de un jugador que planifica (no conoce el azar ni el tiempo del Jueves Santo)
export function prioridad(M, d, e, disp) {
  const s = e.semana, ll = d.equipos.filter(q => q.llevadores);
  const meta = Math.min(85, 20 + Math.max(0, s - 5) * 10);          // preparación que conviene llevar cada semana
  const puntos = a => {
    const q = a.objetivo && e.equipos[a.objetivo], def = a.objetivo && d.equipos.find(x => x.id === a.objetivo);
    switch (a.id) {
      case "reunion-final": return 100;
      case "descanso": return q.carga >= 75 ? 60 : -1;
      case "reunion-banda": return !e.bandas[a.objetivo].confirmada ? (s >= 2 ? 55 : 20) : e.bandas[a.objetivo].coordinacion < 50 && s >= 9 ? 16 : -1;
      case "captar": return def.llevadores && q.miembros < def.objetivo + 2 ? 50 + (def.objetivo - q.miembros) : -1;
      case "revision-general": return s >= 3 ? 52 : -1;
      case "mantenimiento": return a.objetivo === "material" ? 57 : a.objetivo.startsWith("trono") ? 50 : 44;
      case "preparar": { const g = d.grupos_prep[a.objetivo]; const tarde = s >= g.semanas[1] - 1; return a.objetivo === "material" ? 53 : a.objetivo.startsWith("trono") ? (s >= 9 ? 54 : 30) : tarde ? 50 : 26; }
      case "ensayo": return def.llevadores ? (q.preparacion < meta && q.carga < 65 ? 40 + (meta - q.preparacion) : -1) : (q.preparacion < 50 && s >= 10 ? 18 : -1);
      case "ensayo-conjunto": return e.bandas[a.objetivo].coordinacion < 60 ? 24 : -1;
      case "plan-lluvia": return s >= 8 ? 44 : -1;
      case "coordinacion-seguridad": return s >= 9 ? 43 : -1;
      case "revisar-recorrido": return s >= 8 && Object.values(e.tramos).some(v => v < 58) ? 45 : -1;
      case "aprobar-cortejo": return s >= 10 ? 53 : 35;
      case "recaudar": return e.recursos < 15 ? 58 : -1;
      case "campana-comunicacion": return e.ind.comunicacion < 40 && s <= 6 ? 19 : -1;
      case "formacion": return a.objetivo === "montaje" && s <= 3 && q.experiencia < 60 ? 16 : -1;
      case "reunion-coordinacion": return e.ind.coordinacion < 35 ? 17 : -1;
      default: return -1;
    }
  };
  const l = disp.map(a => [puntos(a), a]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0]);
  return l.length ? l[0][1] : null;
}
