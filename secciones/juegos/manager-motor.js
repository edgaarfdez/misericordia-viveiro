/* Cofradía Manager — Misericordia: motor de simulación (sin DOM).
 *
 * Todo el contenido (calendario, equipos, patrimonio, bandas, acciones, acontecimientos, Jueves Santo, Grupo Joven,
 * dificultades) llega como datos (datos/juegos/manager/*.json, reunidos en juegos/cofradia-manager/datos.json).
 * El estado de la partida es un objeto plano (JSON) con el estado del generador pseudoaleatorio dentro: guardar,
 * exportar e importar una partida es guardar ese objeto, y una partida se reproduce igual con la misma semilla.
 *
 * Cada función pública recibe el estado y devuelve uno nuevo (copia), sin tocar el anterior.
 * Global: CofradiaManager. Pruebas: scripts/pruebas_manager.mjs · Manual: docs/juegos/manual-manager.md
 */
(function (global) {
  "use strict";
  const VERSION = 1;
  const copia = x => JSON.parse(JSON.stringify(x));
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = v => Math.round(v * 10) / 10;

  // ---------- Azar con estado serializable (mulberry32) ----------
  function azar(e) {
    e.rng = (e.rng + 0x6D2B79F5) >>> 0;
    let t = e.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const entre = (e, a, b) => a + Math.floor(azar(e) * (b - a + 1));
  function semillaDe(texto) {
    let h = 2166136261;
    for (const ch of String(texto)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function elegirPeso(e, lista) {
    const total = lista.reduce((a, x) => a + x.peso, 0);
    let r = azar(e) * total;
    for (const x of lista) { r -= x.peso; if (r <= 0) return x; }
    return lista[lista.length - 1];
  }

  // ---------- Validación de los datos del juego ----------
  const ID = /^[a-z][a-z0-9-]{1,39}$/;
  const TEXTO = /[<>]|&[#a-z0-9]+;|javascript:|data:/i;
  const CAMPOS_EQUIPO = ["miembros", "preparacion", "experiencia", "carga", "disponibilidad"];
  const INDICADORES = ["comunicacion", "coordinacion", "seguridad", "memoria", "convivencia"];
  function validarDatos(d) {
    const err = [];
    const bi = (v, donde, max) => {
      if (!v || typeof v !== "object" || ["es", "gl"].some(l => typeof v[l] !== "string" || !v[l].trim() || v[l].length > (max || 900) || TEXTO.test(v[l]))) err.push(`${donde}: texto bilingüe no válido`);
    };
    if (!d || d.version !== VERSION) { err.push("versión de datos no admitida"); return err; }
    const ids = {};
    for (const [col, lista] of Object.entries({ equipos: d.equipos, patrimonio: d.patrimonio, bandas: d.bandas, acciones: d.acciones, eventos: d.eventos, grupo_joven: d.grupo_joven, cortejo: d.cortejo, tramos: d.tramos, dificultades: d.dificultades, tareas: d.tareas, incidencias: d.jueves && d.jueves.incidencias })) {
      if (!Array.isArray(lista) || !lista.length) { err.push(`falta la lista «${col}»`); continue; }
      ids[col] = new Set();
      lista.forEach((x, i) => {
        if (!x || !ID.test(x.id || "")) return err.push(`${col}[${i}]: id no válido`);
        if (ids[col].has(x.id)) err.push(`${col}: id repetido ${x.id}`);
        ids[col].add(x.id);
        bi(x.nombre || x.titulo || x.texto, `${col}.${x.id}`, x.texto && !x.nombre ? 500 : 120);
      });
    }
    if (err.length) return err;
    const T = d.temporada;
    if (!T || !Array.isArray(T.semanas) || T.semanas.length < 8) err.push("temporada: faltan semanas");
    else T.semanas.forEach((s, i) => { if (s.n !== i + 1) err.push(`temporada: semana ${i + 1} mal numerada`); bi(s.titulo, `semana ${s.n}`, 120); (s.hitos || []).forEach((h, k) => { bi(h.texto, `semana ${s.n} hito ${k}`, 300); if (!["confirmado", "liturgico", "tradicion", "juego"].includes(h.tipo)) err.push(`semana ${s.n}: tipo de hito no válido`); }); });
    // Efectos y condiciones: solo operaciones conocidas sobre ids que existen
    const okRef = (col, id) => id === "*" || id === "llevadores" && col === "equipos" || (ids[col] && ids[col].has(id));
    function efectos(lista, donde) {
      if (!Array.isArray(lista)) return err.push(`${donde}: efectos debe ser una lista`);
      for (const o of lista) {
        if (!o || typeof o !== "object") { err.push(`${donde}: efecto no válido`); continue; }
        const num = typeof o.v === "number" && isFinite(o.v) && Math.abs(o.v) <= 200;
        switch (o.t) {
          case "recursos": case "acciones": case "clima": if (!num) err.push(`${donde}: ${o.t} sin valor`); break;
          case "equipo": if (!okRef("equipos", o.id) || !CAMPOS_EQUIPO.includes(o.campo) || !num) err.push(`${donde}: efecto de equipo no válido (${o.id}.${o.campo})`); break;
          case "patrimonio": if (!okRef("patrimonio", o.id) || !(num || ["necesita", "revisado", "listo"].includes(o.estado))) err.push(`${donde}: efecto de patrimonio no válido (${o.id})`); break;
          case "banda": if (!okRef("bandas", o.id) || !num) err.push(`${donde}: efecto de banda no válido (${o.id})`); break;
          case "indicador": if (!INDICADORES.includes(o.id) || !num) err.push(`${donde}: indicador no válido (${o.id})`); break;
          case "tramo": if (!okRef("tramos", o.id) || !num) err.push(`${donde}: tramo no válido (${o.id})`); break;
          case "bandera": if (!ID.test(o.id || "")) err.push(`${donde}: bandera no válida`); break;
          case "evento": if (!ids.eventos.has(o.id) || !(o.semanas >= 1 && o.semanas <= 4)) err.push(`${donde}: evento encadenado no válido (${o.id})`); break;
          case "azar": if (!(o.p > 0 && o.p < 1)) err.push(`${donde}: probabilidad no válida`); efectos(o.si || [], donde + " (si)"); efectos(o.no || [], donde + " (no)"); if (o.base && !INDICADORES.includes(o.base.split(":")[1]) && !okRef("equipos", (o.base.split(":")[1] || ""))) err.push(`${donde}: base de azar no válida`); break;
          default: err.push(`${donde}: efecto desconocido «${o.t}»`);
        }
      }
    }
    function condiciones(lista, donde) {
      for (const c of lista || []) {
        const ok = { tramo_bajo: () => okRef("tramos", c.id), semana: () => true, recursos: () => true, dificultad: () => true, bandera: () => ID.test(c.id || ""), equipo: () => okRef("equipos", c.id) && CAMPOS_EQUIPO.includes(c.campo), patrimonio: () => okRef("patrimonio", c.id), banda: () => okRef("bandas", c.id), indicador: () => INDICADORES.includes(c.id), clima: () => true, gj: () => true }[c.t];
        if (!ok || !ok()) err.push(`${donde}: condición no válida (${c.t})`);
      }
    }
    for (const a of d.acciones) {
      bi(a.desc, `acción ${a.id}`, 400);
      if (!["equipo", "patrimonio", "grupo", "banda", null].includes(a.objetivo == null ? null : a.objetivo)) err.push(`acción ${a.id}: objetivo no válido`);
      efectos(a.efectos || [], `acción ${a.id}`);
      if (!Array.isArray(a.semanas) || a.semanas.length !== 2) err.push(`acción ${a.id}: semanas [desde, hasta]`);
    }
    for (const ev of d.eventos) {
      bi(ev.texto, `evento ${ev.id}`, 600); condiciones(ev.condiciones, `evento ${ev.id}`);
      if (!Array.isArray(ev.opciones) || ev.opciones.length < 2 || ev.opciones.length > 4) err.push(`evento ${ev.id}: de 2 a 4 opciones`);
      else ev.opciones.forEach((o, k) => { bi(o.texto, `evento ${ev.id} opción ${k}`, 200); bi(o.resultado, `evento ${ev.id} resultado ${k}`, 400); efectos(o.efectos || [], `evento ${ev.id} opción ${k}`); if (![0, 1, 2].includes(o.respuesta)) err.push(`evento ${ev.id} opción ${k}: «respuesta» 0, 1 o 2`); });
      if (!(ev.peso > 0)) err.push(`evento ${ev.id}: peso`);
    }
    for (const x of d.jueves.incidencias) { bi(x.texto, `incidencia ${x.id}`, 500); condiciones(x.condiciones, `incidencia ${x.id}`); (x.opciones || []).forEach((o, k) => { bi(o.texto, `incidencia ${x.id} opción ${k}`, 200); bi(o.resultado, `incidencia ${x.id} resultado ${k}`, 400); if (![0, 1, 2].includes(o.respuesta)) err.push(`incidencia ${x.id}: respuesta`); }); if (!ids.tramos.has(x.tramo)) err.push(`incidencia ${x.id}: tramo`); }
    for (const g of d.grupo_joven) { bi(g.desc, `propuesta ${g.id}`, 400); efectos(g.efectos || [], `propuesta ${g.id}`); (g.sinergia || []).forEach(s => { if (!ids.grupo_joven.has(s)) err.push(`propuesta ${g.id}: sinergia con ${s}`); }); }
    for (const p of d.patrimonio) if (!ids.equipos.has(p.equipo)) err.push(`patrimonio ${p.id}: equipo ${p.equipo}`);
    for (const c of d.cortejo) if (c.depende && !(ids.equipos.has(c.depende) || ids.bandas.has(c.depende) || ids.patrimonio.has(c.depende))) err.push(`cortejo ${c.id}: depende de ${c.depende}`);
    return err;
  }

  // ---------- Estado inicial ----------
  function nuevaPartida(d, op) {
    const dif = d.dificultades.find(x => x.id === op.dificultad) || d.dificultades[1];
    const semilla = (op.semilla == null ? Math.floor(Math.random() * 4294967296) : typeof op.semilla === "number" ? op.semilla : semillaDe(op.semilla)) >>> 0;
    const e = {
      v: VERSION, temporada: d.temporada.id, dificultad: dif.id, semilla, rng: semilla, semana: 1, fase: "semana",
      acciones: dif.acciones, recursos: dif.recursos, historialRecursos: [dif.recursos], gastado: 0, ingresado: 0,
      equipos: {}, patrimonio: {}, bandas: {}, tramos: {}, ind: { comunicacion: 30, coordinacion: 30, seguridad: 25, memoria: 10, convivencia: 50 },
      banderas: {}, usos: {}, usosSemana: {}, extraAcciones: 0, pendientes: [], programados: [], vistos: [], registro: [],
      clima: { tendencia: 0, empujon: 0 }, gj: { propuestas: [], activas: [], hechas: [], aplazadas: 0 },
      cortejo: null, respuestas: [], tareasHechas: {}, jueves: null, informe: null
    };
    for (const q of d.equipos) {
      const b = (dif.inicio && dif.inicio[q.id]) || q.inicio;
      e.equipos[q.id] = { miembros: b.miembros, preparacion: b.preparacion, experiencia: b.experiencia, carga: 10, disponibilidad: 100, penal: 0, ensayos: 0 };
    }
    for (const p of d.patrimonio) e.patrimonio[p.id] = { estado: "pendiente", progreso: 0, oculto: azar(e) < p.prob_mant * dif.severidad ? "necesita" : "bien" };
    // En las dificultades altas, algún elemento llega ya con una incidencia conocida
    const conocidos = d.patrimonio.filter(p => !p.especial);
    for (let i = 0; i < (dif.averias_iniciales || 0); i++) { const p = conocidos[entre(e, 0, conocidos.length - 1)]; e.patrimonio[p.id] = { estado: "necesita", progreso: 0, oculto: "necesita" }; }
    for (const b of d.bandas) e.bandas[b.id] = { confirmada: false, coordinacion: 10, reuniones: 0, incidencia: false };
    for (const t of d.tramos) e.tramos[t.id] = entre(e, 25, 45);
    // Borrador del cortejo: el orden de referencia con dos o tres cambios de sitio, para ordenarlo antes de aprobarlo
    const ref = d.cortejo.map(c => c.id), bor = ref.slice();
    for (let i = 0; i < 2 + (dif.id === "mayor" ? 1 : 0); i++) { const a = entre(e, 0, bor.length - 1); let b = entre(e, 0, bor.length - 1); if (a === b) b = (a + 3) % bor.length; [bor[a], bor[b]] = [bor[b], bor[a]]; }
    if (bor.join() === ref.join()) [bor[1], bor[2]] = [bor[2], bor[1]];
    e.cortejo = { orden: bor, aprobado: false };
    e.clima.tendencia = r1((azar(e) * 2 - 1) * 0.6);
    // Acontecimientos fijos de la primera semana (la bienvenida): los demás llegan al pasar de semana
    const primera = (d.temporada.semanas[0].eventos || []).slice();
    // La primera semana trae al menos un acontecimiento, para que la partida empiece con una decisión
    sortear(d, e, primera, { ...dif, eventos: [Math.max(1, dif.eventos[0]), Math.max(1, dif.eventos[1])] });
    e.pendientes = primera.map(id => ({ id }));
    for (const x of e.pendientes) e.vistos.push(x.id);
    nuevasPropuestas(d, e);
    anotar(e, "inicio", { dificultad: dif.id });
    return e;
  }
  const dific = (d, e) => d.dificultades.find(x => x.id === e.dificultad);
  const semanaDatos = (d, e) => d.temporada.semanas[e.semana - 1];
  function anotar(e, tipo, x) { e.registro.push(Object.assign({ s: e.semana, tipo }, x || {})); if (e.registro.length > 400) e.registro.shift(); }

  // ---------- Efectos y condiciones ----------
  function equiposDe(d, id) { return id === "*" ? d.equipos.map(q => q.id) : id === "llevadores" ? d.equipos.filter(q => q.llevadores).map(q => q.id) : [id]; }
  function aplicar(d, e, lista, factor) {
    const f = factor == null ? 1 : factor;
    for (const o of lista || []) {
      switch (o.t) {
        case "recursos": { const v = Math.round(o.v * (o.v > 0 ? f : 1)); e.recursos += v; if (v < 0) e.gastado -= v; else e.ingresado += v; break; }
        case "acciones": e.acciones = Math.max(0, e.acciones + o.v); break;   // los acontecimientos se resuelven al empezar la semana: afecta a esta
        case "clima": e.clima.empujon = lim(e.clima.empujon + o.v / 100, -0.4, 0.4); break;
        case "equipo": for (const id of equiposDe(d, o.id)) { const q = e.equipos[id]; const v = o.campo === "carga" ? o.v : o.v * f; q[o.campo === "disponibilidad" ? "penal" : o.campo] = o.campo === "miembros" ? Math.max(0, Math.round(q.miembros + v)) : o.campo === "disponibilidad" ? lim(q.penal - v, 0, 80) : lim(q[o.campo] + v, 0, 100); } break;
        case "patrimonio": for (const id of o.id === "*" ? Object.keys(e.patrimonio) : [o.id]) {
          const p = e.patrimonio[id];
          if (o.estado === "necesita") { p.oculto = "necesita"; if (p.estado !== "pendiente") { p.estado = "necesita"; p.progreso = 0; } }   // si aún no se ha revisado, lo descubrirá la revisión
          else if (o.estado === "revisado") { if (p.estado === "listo") { p.estado = "revisado"; p.progreso = 50; } }                    // lo que estaba listo hay que volver a prepararlo
          else if (o.estado === "listo") { if (p.estado === "revisado") { p.estado = "listo"; p.progreso = 100; } }
          else if (["revisado", "listo", "preparacion"].includes(p.estado)) { p.progreso = lim(p.progreso + o.v * f, 0, 100); if (p.estado === "preparacion" && p.progreso >= 100) { p.estado = "revisado"; p.progreso = 0; p.oculto = "bien"; } }
        } break;
        case "banda": for (const id of o.id === "*" ? Object.keys(e.bandas) : [o.id]) { const b = e.bandas[id]; b.coordinacion = lim(b.coordinacion + o.v * f, 0, 100); if (o.confirmar && !b.confirmada) { b.confirmada = true; b.semanaConfirmacion = e.semana; } } break;
        case "indicador": e.ind[o.id] = lim(e.ind[o.id] + o.v * f, 0, 100); break;
        case "tramo": for (const id of o.id === "*" ? Object.keys(e.tramos) : [o.id]) e.tramos[id] = lim(e.tramos[id] + o.v * f, 0, 100); break;
        case "bandera": e.banderas[o.id] = o.valor === false ? false : true; break;
        case "evento": e.programados.push({ id: o.id, semana: e.semana + o.semanas }); break;
        case "azar": {
          let p = o.p;
          if (o.base) { const [tipo, id] = o.base.split(":"); const v = tipo === "ind" ? e.ind[id] : e.equipos[id] ? e.equipos[id].preparacion : 50; p = lim(p + (v - 50) / 200, 0.05, 0.95); }
          const ok = azar(e) < p; aplicar(d, e, ok ? o.si : o.no, f); anotar(e, "azar", { ok }); break;
        }
      }
    }
  }
  function cumple(d, e, lista) {
    const ord = ["principiante", "experimentado", "mayor"];
    const cmp = (a, op, b) => op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : op === "==" ? a === b : a >= b;
    return (lista || []).every(c => {
      switch (c.t) {
        case "semana": return e.semana >= (c.min || 1) && e.semana <= (c.max || 99);
        case "recursos": return cmp(e.recursos, c.op, c.v);
        case "dificultad": return ord.indexOf(e.dificultad) >= ord.indexOf(c.min || "principiante");
        case "bandera": return !!e.banderas[c.id] === (c.valor !== false);
        case "equipo": return equiposDe(d, c.id).some(id => cmp(c.campo === "disponibilidad" ? disponibilidad(e.equipos[id]) : e.equipos[id][c.campo], c.op, c.v));
        case "patrimonio": return c.estado ? e.patrimonio[c.id].estado === c.estado || (c.estado === "necesita" && e.patrimonio[c.id].oculto === "necesita" && e.patrimonio[c.id].estado === "pendiente" && c.oculto) : true;
        case "banda": return c.campo === "confirmada" ? e.bandas[c.id].confirmada === c.v : cmp(e.bandas[c.id][c.campo], c.op, c.v);
        case "indicador": return cmp(e.ind[c.id], c.op, c.v);
        case "clima": return cmp(e.clima.tendencia + e.clima.empujon, c.op, c.v);
        case "tramo_bajo": return e.tramos[c.id] < 50;
        case "gj": return cmp(e.gj.hechas.length, c.op, c.v);
      }
      return false;
    });
  }
  const disponibilidad = q => Math.round(lim(100 - Math.max(0, q.carga - 45) * 1.1 - q.penal, 10, 100));

  // ---------- Acciones ----------
  function objetivosDe(d, a) {
    if (a.objetivo === "equipo") return d.equipos.filter(q => !a.equipos || a.equipos.includes(q.id)).map(q => q.id);
    if (a.objetivo === "patrimonio") return d.patrimonio.filter(p => !a.patrimonio || a.patrimonio.includes(p.id)).map(p => p.id);
    if (a.objetivo === "grupo") return [...new Set(d.patrimonio.filter(p => p.grupo).map(p => p.grupo))];
    if (a.objetivo === "banda") return d.bandas.map(b => b.id);
    return [null];
  }
  const accionesRestantes = e => e.acciones;
  // Por qué no se puede hacer una acción (null = se puede)
  function impedimento(d, e, a, obj) {
    if (e.fase !== "semana") return "fase";
    if (e.pendientes.length) return "acontecimiento";
    const coste = a.coste || {};
    if ((coste.acciones == null ? 1 : coste.acciones) > e.acciones) return "sin-acciones";
    if ((coste.recursos || 0) > e.recursos) return "sin-recursos";
    if (e.semana < a.semanas[0]) return "pronto";
    if (e.semana > a.semanas[1]) return "tarde";
    if (a.una_vez && e.usos[a.id]) return "hecha";
    const clave = a.id + ":" + obj;
    if (e.usosSemana[clave]) return "esta-semana";
    if (a.requiere && !cumple(d, e, a.requiere)) return "requisito";
    if (a.objetivo === "equipo") { const q = e.equipos[obj]; if (a.id === "descanso" && q.carga < 20) return "sin-carga"; if (a.id === "repartir" && q.carga < 40) return "sin-carga"; }
    if (a.objetivo === "patrimonio") {
      const p = e.patrimonio[obj], def = d.patrimonio.find(x => x.id === obj);
      if (a.id === "mantenimiento" && !["necesita", "preparacion"].includes(p.estado)) return "no-necesita";
      if (a.id === "mantenimiento" && (def.coste_mant || 0) + (coste.recursos || 0) > e.recursos) return "sin-recursos";
      if (a.id === "revision-especializada" && (!def.especial || e.banderas["revision-imagenes"] || e.banderas["revision-imagenes-en-curso"])) return "hecha";
    }
    if (a.objetivo === "grupo") {
      const items = d.patrimonio.filter(p => p.grupo === obj);
      if (items.every(p => e.patrimonio[p.id].estado === "listo")) return "hecha";
      if (items.some(p => !["revisado", "listo"].includes(e.patrimonio[p.id].estado))) return "sin-revisar";
      const g = d.grupos_prep && d.grupos_prep[obj];
      if (g && (e.semana < g.semanas[0] || e.semana > g.semanas[1])) return e.semana < g.semanas[0] ? "pronto" : "tarde";
      if (g && g.requiere && !cumple(d, e, g.requiere)) return "requisito";
    }
    if (a.objetivo === "banda" && a.id !== "reunion-banda" && !e.bandas[obj].confirmada) return "sin-confirmar";
    if (a.id === "aprobar-cortejo" && !cortejoCorrecto(d, e)) return "orden";
    return null;
  }
  function accionesDisponibles(d, e) {
    const out = [];
    for (const a of d.acciones) for (const obj of objetivosDe(d, a)) out.push({ id: a.id, objetivo: obj, motivo: impedimento(d, e, a, obj), coste: a.coste || {} });
    return out;
  }
  // Rendimiento decreciente: repetir la misma acción en semanas seguidas rinde menos (evita estrategias de un solo botón)
  // (se cuenta por acción y objetivo: ensayar dos semanas seguidas con la misma cuadrilla rinde menos; arreglar dos piezas distintas, no)
  function rendimiento(e, a, obj) { const k = a.id + (obj ? ":" + obj : ""); const n = (e.usos[k + "@" + (e.semana - 1)] || 0) + (e.usos[k + "@" + e.semana] || 0); return [1, 0.85, 0.7, 0.55, 0.45][Math.min(n, 4)]; }

  function hacerAccion(d, e0, id, obj) {
    const e = copia(e0), a = d.acciones.find(x => x.id === id);
    if (!a) throw new Error("acción desconocida");
    const m = impedimento(d, e, a, obj == null ? null : obj);
    if (m) throw new Error("no se puede: " + m);
    const coste = a.coste || {}, k = a.id + (obj ? ":" + obj : "");
    const f = a.objetivo === "patrimonio" || a.objetivo === "grupo" ? 1 : rendimiento(e, a, obj);   // las obras se acumulan; lo que se repite (ensayos, llamamientos…) rinde menos
    e.acciones -= coste.acciones == null ? 1 : coste.acciones;
    if (coste.recursos) { e.recursos -= coste.recursos; e.gastado += coste.recursos; }
    e.usos[a.id] = (e.usos[a.id] || 0) + 1;
    e.usos[k + "@" + e.semana] = (e.usos[k + "@" + e.semana] || 0) + 1;
    e.usosSemana[a.id + ":" + obj] = 1;
    // Carga de trabajo de los equipos que hacen la tarea
    for (const [eq, v] of Object.entries(a.carga || {})) { const ide = eq === "$objetivo" ? obj : eq; if (e.equipos[ide]) e.equipos[ide].carga = lim(e.equipos[ide].carga + v, 0, 100); }
    const res = especial(d, e, a, obj, f);
    aplicar(d, e, (a.efectos || []).map(o => Object.assign({}, o, { id: o.id === "$objetivo" ? obj : o.id })), f);
    anotar(e, "accion", Object.assign({ id, obj }, res || {}));
    return e;
  }
  // Lo que cada acción hace según su objetivo y el estado (además de sus efectos fijos de los datos)
  function especial(d, e, a, obj, f) {
    const q = obj && e.equipos[obj];
    const disp = q ? disponibilidad(q) / 100 : 1;
    switch (a.id) {
      case "ensayo": { const sube = 24 * disp * f * (1 - q.preparacion / 150) + q.experiencia / 25; q.preparacion = lim(q.preparacion + sube, 0, 100); q.experiencia = lim(q.experiencia + 2, 0, 100); q.ensayos++; q.ensayoSemana = e.semana; return { v: Math.round(sube) }; }
      case "formacion": { q.experiencia = lim(q.experiencia + 9 * f, 0, 100); q.preparacion = lim(q.preparacion + 6 * f * disp, 0, 100); return null; }
      case "captar": { const n = Math.max(1, Math.round((4 + e.ind.comunicacion / 15 + entre(e, 0, 3)) * f * (d.equipos.find(x => x.id === obj).captacion || 1))); q.miembros += n; q.preparacion = lim(q.preparacion - n * 0.8, 0, 100); return { v: n }; }
      case "descanso": { q.carga = lim(q.carga - 40, 0, 100); q.penal = lim(q.penal - 10, 0, 80); q.descansoSemana = e.semana; return null; }
      case "repartir": { const pasa = Math.min(25, q.carga); q.carga -= pasa; const c = e.equipos.colaboradores; c.carga = lim(c.carga + pasa * 0.6, 0, 100); return { v: pasa }; }
      case "revision-general": {
        const rev = [];
        for (const p of d.patrimonio) { const s = e.patrimonio[p.id]; if (s.estado === "pendiente" && !p.especial) { s.estado = s.oculto === "necesita" ? "necesita" : "revisado"; rev.push(p.id); } }
        return { v: rev.length, averias: rev.filter(id => e.patrimonio[id].estado === "necesita") };
      }
      case "mantenimiento": {
        const s = e.patrimonio[obj], mon = e.equipos.montaje, def = d.patrimonio.find(x => x.id === obj);
        e.recursos -= def.coste_mant || 0; e.gastado += def.coste_mant || 0;
        const sube = 100 / (def.trabajo || 1) * (0.7 + mon.preparacion / 300 + disponibilidad(mon) / 400) * f;
        s.progreso = lim(s.progreso + sube, 0, 100); s.estado = s.progreso >= 100 ? "revisado" : "preparacion"; if (s.estado === "revisado") { s.progreso = 0; s.oculto = "bien"; }
        return { v: Math.round(sube) };
      }
      case "preparar": {
        const items = d.patrimonio.filter(p => p.grupo === obj), g = (d.grupos_prep || {})[obj] || {}, eq = e.equipos[g.equipo || "montaje"];
        const sube = (g.avance || 100) * (0.55 + disponibilidad(eq) / 200 + eq.preparacion / 400) * f;
        for (const p of items) { const s = e.patrimonio[p.id]; if (s.estado !== "listo") { s.progreso = lim(s.progreso + sube, 0, 100); if (s.progreso >= 100) { s.estado = "listo"; s.progreso = 100; } } }
        if (eq) eq.carga = lim(eq.carga + (g.carga || 15), 0, 100);
        return { v: Math.round(sube) };
      }
      case "revision-especializada": { e.banderas["revision-imagenes-en-curso"] = true; e.programados.push({ id: "revision-imagenes-hecha", semana: e.semana + 2 }); return null; }
      case "reunion-banda": { const b = e.bandas[obj]; const nueva = !b.confirmada; b.confirmada = true; b.reuniones++; b.coordinacion = lim(b.coordinacion + (nueva ? 12 : 18) * f, 0, 100); if (nueva) b.semanaConfirmacion = e.semana; return { nueva }; }
      case "ensayo-conjunto": { const def = d.bandas.find(b => b.id === obj); const b = e.bandas[obj]; b.coordinacion = lim(b.coordinacion + 22 * f, 0, 100); if (def.acompana && e.equipos[def.acompana]) { const ll = e.equipos[def.acompana]; ll.preparacion = lim(ll.preparacion + 7 * f * disponibilidad(ll) / 100, 0, 100); ll.carga = lim(ll.carga + 12, 0, 100); ll.ensayoSemana = e.semana; } return null; }
      case "recaudar": { const n = Math.round((14 + e.ind.comunicacion / 10) * f); e.recursos += n; e.ingresado += n; return { v: n }; }
      case "revisar-recorrido": { for (const t of Object.keys(e.tramos)) e.tramos[t] = lim(e.tramos[t] + (28 + e.equipos.organizacion.preparacion / 10) * f, 0, 100); return null; }
      case "aprobar-cortejo": { e.cortejo.aprobado = true; e.cortejo.semana = e.semana; return null; }
    }
    return null;
  }

  // ---------- Cortejo ----------
  function moverCortejo(d, e0, i, dir) {
    const e = copia(e0), o = e.cortejo.orden, j = i + dir;
    if (e.cortejo.aprobado || j < 0 || j >= o.length || i < 0 || i >= o.length) return e;
    [o[i], o[j]] = [o[j], o[i]];
    return e;
  }
  const cortejoCorrecto = (d, e) => e.cortejo.orden.join() === d.cortejo.map(c => c.id).join();
  const cortejoAciertos = (d, e) => e.cortejo.orden.filter((id, i) => d.cortejo[i].id === id).length;
  // Preparación de cada elemento del cortejo (0–100) según de qué depende
  function preparacionCortejo(d, e) {
    return d.cortejo.map(c => {
      let v = 50;
      if (e.equipos[c.depende]) { const q = e.equipos[c.depende], def = d.equipos.find(x => x.id === c.depende); v = Math.round(0.55 * q.preparacion + 45 * Math.min(1, q.miembros / def.objetivo)); }
      else if (e.bandas[c.depende]) { const b = e.bandas[c.depende]; v = b.confirmada ? Math.round(40 + b.coordinacion * 0.6) : 0; }
      else if (e.patrimonio[c.depende]) v = estadoValor(e.patrimonio[c.depende]);
      return { id: c.id, v: lim(v, 0, 100) };
    });
  }
  const estadoValor = p => ({ pendiente: 15, necesita: 5, preparacion: 25 + p.progreso / 4, revisado: 60 + p.progreso / 4, listo: 100 }[p.estado]);

  // ---------- Grupo Joven ----------
  function nuevasPropuestas(d, e) {
    const usadas = new Set([...e.gj.propuestas, ...e.gj.activas.map(x => x.id), ...e.gj.hechas]);
    const libres = d.grupo_joven.filter(g => !usadas.has(g.id) && e.semana >= (g.desde || 1) && e.semana <= (g.hasta || 12));
    while (e.gj.propuestas.length < 2 && libres.length) { const k = entre(e, 0, libres.length - 1); e.gj.propuestas.push(libres.splice(k, 1)[0].id); }
  }
  // Aceptar una o dos propuestas (combinadas): sin gastar acciones, pero con recursos y carga del Grupo Joven
  function grupoJoven(d, e0, ids) {
    const e = copia(e0);
    if (e.fase !== "semana" || e.banderas["gj-semana-" + e.semana]) throw new Error("el Grupo Joven ya tiene una propuesta en marcha esta semana");
    if (!Array.isArray(ids) || !ids.length || ids.length > 2 || !ids.every(id => e.gj.propuestas.includes(id))) throw new Error("propuesta no disponible");
    const ps = ids.map(id => d.grupo_joven.find(g => g.id === id));
    const comb = ps.length === 2, sinergia = comb && (ps[0].sinergia || []).includes(ps[1].id);
    const coste = Math.round(ps.reduce((a, p) => a + p.coste, 0) * (comb ? 0.8 : 1));
    if (coste > e.recursos) throw new Error("sin recursos");
    e.recursos -= coste; e.gastado += coste;
    e.equipos["grupo-joven"].carga = lim(e.equipos["grupo-joven"].carga + (comb ? 30 : 20), 0, 100);
    for (const p of ps) { e.gj.activas.push({ id: p.id, fin: e.semana + p.semanas, bonus: sinergia ? 1.3 : 1 }); e.gj.propuestas = e.gj.propuestas.filter(x => x !== p.id); }
    e.banderas["gj-semana-" + e.semana] = true;
    anotar(e, "gj", { ids, comb, sinergia });
    return e;
  }
  function aplazarPropuesta(d, e0, id) {
    const e = copia(e0);
    if (!e.gj.propuestas.includes(id)) throw new Error("propuesta no disponible");
    e.gj.propuestas = e.gj.propuestas.filter(x => x !== id); e.gj.aplazadas++;
    e.gj.diferidas = (e.gj.diferidas || []).concat({ id, vuelve: e.semana + 2 });
    anotar(e, "gj-aplazar", { id });
    return e;
  }

  // ---------- Fin de semana ----------
  // Sorteo de acontecimientos de una semana (también la primera, al crear la partida): elegibles por condiciones, cupo y pesos
  function sortear(d, e, lista, dif) {
    const [mn, mx] = dif.eventos;
    let n = entre(e, mn, mx);
    const elegibles = () => d.eventos.filter(ev => !ev.fijo && !lista.includes(ev.id) && !(ev.una_vez !== false && e.vistos.includes(ev.id)) && cumple(d, e, ev.condiciones) && !(ev.solo_dificil && dif.id === "principiante"));
    while (n-- > 0) {
      const el = elegibles(); if (!el.length) break;
      const pond = el.map(ev => ({ ev, peso: ev.peso * (ev.tipo === "negativo" ? dif.severidad : 1) }));
      lista.push(elegirPeso(e, pond).ev.id);
    }
    return lista;
  }
  function terminarSemana(d, e0) {
    const e = copia(e0), dif = dific(d, e);
    if (e.fase !== "semana" || e.pendientes.length) throw new Error("hay acontecimientos sin resolver");
    // Equipos: descansan, pierden algo de ritmo si no ensayan en Cuaresma
    for (const q of d.equipos) {
      const s = e.equipos[q.id];
      s.carga = lim(s.carga - (s.descansoSemana === e.semana ? 8 : 18), 0, 100);
      s.penal = lim(s.penal - 8, 0, 80);
      if (q.llevadores && e.semana >= 6 && s.ensayoSemana !== e.semana) s.preparacion = lim(s.preparacion - 2.5, 0, 100);
      if (s.carga >= 85) { s.preparacion = lim(s.preparacion - 3, 0, 100); s.penal = lim(s.penal + 8, 0, 80); }
      if (s.carga >= 75) s.sobrecarga = (s.sobrecarga || 0) + 1;   // semanas de sobrecarga: el modo carrera las convierte en fatiga
      s.disponibilidad = disponibilidad(s);
    }
    // Grupo Joven: proyectos que terminan esta semana
    for (const a of e.gj.activas.filter(x => x.fin <= e.semana + 1)) {
      const p = d.grupo_joven.find(g => g.id === a.id); aplicar(d, e, p.efectos, a.bonus); e.gj.hechas.push(a.id); anotar(e, "gj-hecha", { id: a.id });
    }
    e.gj.activas = e.gj.activas.filter(x => x.fin > e.semana + 1);
    for (const x of (e.gj.diferidas || []).filter(x => x.vuelve <= e.semana + 1)) if (!e.gj.propuestas.includes(x.id)) e.gj.propuestas.push(x.id);
    e.gj.diferidas = (e.gj.diferidas || []).filter(x => x.vuelve > e.semana + 1);
    // Lo que no se cuida se pierde: la comunicación y la coordinación bajan un poco cada semana
    e.ind.comunicacion = lim(e.ind.comunicacion - 1.5, 0, 100); e.ind.coordinacion = lim(e.ind.coordinacion - 1.5, 0, 100);
    // Recursos: aportaciones simuladas de la semana (unidades ficticias)
    const ingreso = e.ingreso != null ? e.ingreso : dif.ingreso;   // el modo carrera reparte su presupuesto anual y fija aquí un ingreso menor
    e.recursos += ingreso; e.ingresado += ingreso; e.historialRecursos.push(e.recursos);
    // Tiempo: la tendencia meteorológica se mueve poco a poco
    e.clima.tendencia = r1(lim(e.clima.tendencia + (azar(e) * 2 - 1) * 0.22, -1, 1));
    // Plazos de las tareas: aviso la semana en que vencen sin hacer
    for (const t of d.tareas) if (t.limite === e.semana && !tareaHecha(d, e, t)) anotar(e, "plazo", { id: t.id });
    if (e.semana >= d.temporada.semanas.length) { e.fase = "jueves"; e.jueves = iniciarJueves(d, e); anotar(e, "jueves"); return e; }
    e.semana++; e.usosSemana = {};
    e.acciones = dif.acciones + e.extraAcciones; e.extraAcciones = 0;
    // Acontecimientos: fijos del calendario, encadenados y aleatorios
    const sem = semanaDatos(d, e), lista = [];
    for (const id of sem.eventos || []) lista.push(id);
    for (const p of e.programados.filter(p => p.semana === e.semana)) lista.push(p.id);
    e.programados = e.programados.filter(p => p.semana > e.semana);
    sortear(d, e, lista, dif);
    e.pendientes = lista.map(id => ({ id }));
    for (const id of lista) if (!e.vistos.includes(id)) e.vistos.push(id);
    nuevasPropuestas(d, e);
    anotar(e, "semana");
    return e;
  }
  function resolverEvento(d, e0, opcion) {
    const e = copia(e0);
    const p = e.pendientes[0];
    if (!p) throw new Error("no hay acontecimiento pendiente");
    const ev = d.eventos.find(x => x.id === p.id), o = ev.opciones[opcion];
    if (!o) throw new Error("opción no válida");
    const c = o.coste || {};
    if ((c.recursos || 0) > e.recursos) throw new Error("sin recursos");
    if (c.recursos) { e.recursos -= c.recursos; e.gastado += c.recursos; }
    if (c.acciones) e.acciones = Math.max(0, e.acciones - c.acciones);
    aplicar(d, e, o.efectos, 1);
    e.respuestas.push(o.respuesta);
    e.pendientes.shift();
    anotar(e, "evento", { id: ev.id, op: opcion, imp: !!(ev.importante || o.importante) });
    return e;
  }

  // ---------- Tareas ----------
  function tareaHecha(d, e, t) {
    const c = t.comprueba;
    switch (c.t) {
      case "bandas-confirmadas": return Object.values(e.bandas).every(b => b.confirmada);
      case "ensayos": return d.equipos.filter(q => q.llevadores).every(q => e.equipos[q.id].ensayos >= c.v);
      case "llevadores": return d.equipos.filter(q => q.llevadores).every(q => e.equipos[q.id].miembros >= q.objetivo);
      case "grupo": return d.patrimonio.filter(p => p.grupo === c.id).every(p => e.patrimonio[p.id].estado === "listo");
      case "revision": return d.patrimonio.filter(p => !p.especial).every(p => e.patrimonio[p.id].estado !== "pendiente");
      case "averias": return Object.values(e.patrimonio).every(p => !["necesita", "preparacion"].includes(p.estado));
      case "cortejo": return e.cortejo.aprobado;
      case "bandera": return !!e.banderas[c.id];
      case "uso": return !!e.usos[c.id];
      case "recorrido": return Object.values(e.tramos).every(v => v >= c.v);
    }
    return false;
  }
  const tareas = (d, e) => d.tareas.map(t => ({ id: t.id, limite: t.limite, hecha: tareaHecha(d, e, t), vencida: !tareaHecha(d, e, t) && e.semana > t.limite }));

  // ---------- Indicadores del panel ----------
  function resumen(d, e) {
    const eqs = d.equipos.map(q => { const s = e.equipos[q.id]; return Math.min(1, s.miembros / q.objetivo) * 45 + s.preparacion * 0.4 + disponibilidad(s) * 0.15; });
    const equipos = Math.round(eqs.reduce((a, x) => a + x, 0) / eqs.length);
    const patrimonio = Math.round(d.patrimonio.filter(p => !p.especial).reduce((a, p) => a + estadoValor(e.patrimonio[p.id]), 0) / d.patrimonio.filter(p => !p.especial).length);
    const bandas = Math.round(Object.values(e.bandas).reduce((a, b) => a + (b.confirmada ? 40 + b.coordinacion * 0.6 : 0), 0) / d.bandas.length);
    const cortejo = Math.round((e.cortejo.aprobado ? 40 : cortejoAciertos(d, e) / d.cortejo.length * 25) + preparacionCortejo(d, e).reduce((a, x) => a + x.v, 0) / d.cortejo.length * 0.6);
    const recorrido = Math.round(Object.values(e.tramos).reduce((a, v) => a + v, 0) / d.tramos.length * 0.7 + e.ind.seguridad * 0.3);
    const comunicacion = Math.round(e.ind.comunicacion);
    const gj = Math.round(Math.min(100, e.gj.hechas.length * 14 + e.equipos["grupo-joven"].preparacion * 0.35 + Math.min(1, e.equipos["grupo-joven"].miembros / 15) * 15));
    const general = Math.round(equipos * 0.28 + patrimonio * 0.24 + bandas * 0.14 + cortejo * 0.12 + recorrido * 0.12 + comunicacion * 0.05 + gj * 0.05);
    return { general, equipos, patrimonio, bandas, cortejo, recorrido, comunicacion, gj };
  }
  // Previsión meteorológica visible (desde la semana 10; más precisa cuanto más cerca)
  function prevision(d, e) {
    const dif = dific(d, e);
    const p = lim(dif.lluvia + (e.clima.tendencia + e.clima.empujon) * 0.3, 0.03, 0.9);
    const falta = d.temporada.semanas.length + 1 - e.semana;
    if (falta > 3) return null;
    const margen = [0.08, 0.14, 0.22, 0.3][falta] || 0.3;
    return { p: Math.round(p * 100), min: Math.round(lim(p - margen, 0, 1) * 100), max: Math.round(lim(p + margen, 0, 1) * 100) };
  }
  // Consejos (los muestra la interfaz en dificultad principiante; en las demás, solo avisos de plazos)
  function consejos(d, e) {
    const c = [], sem = e.semana;
    const ll = d.equipos.filter(q => q.llevadores);
    for (const q of ll) { const s = e.equipos[q.id]; if (s.miembros < q.objetivo && sem <= 9) c.push({ id: "captar", obj: q.id, prioridad: 3 }); if (sem >= 6 && s.preparacion < 60) c.push({ id: "ensayo", obj: q.id, prioridad: 3 }); }
    for (const q of d.equipos) if (e.equipos[q.id].carga >= 70) c.push({ id: "descanso", obj: q.id, prioridad: 4 });
    for (const b of d.bandas) if (!e.bandas[b.id].confirmada) c.push({ id: "reunion-banda", obj: b.id, prioridad: sem >= 6 ? 4 : 2 });
    if (Object.values(e.patrimonio).some(p => p.estado === "pendiente") && sem >= 4) c.push({ id: "revision-general", obj: null, prioridad: sem >= 7 ? 4 : 2 });
    for (const p of d.patrimonio) if (["necesita", "preparacion"].includes(e.patrimonio[p.id].estado)) c.push({ id: "mantenimiento", obj: p.id, prioridad: 3 });
    if (!e.cortejo.aprobado && sem >= 10) c.push({ id: "aprobar-cortejo", obj: null, prioridad: 3 });
    if (!e.banderas["plan-lluvia"] && sem >= 8) c.push({ id: "plan-lluvia", obj: null, prioridad: 2 });
    if (e.recursos < 15) c.push({ id: "recaudar", obj: null, prioridad: 3 });
    return c.filter(x => { const a = d.acciones.find(y => y.id === x.id); return a && !impedimento(d, e, a, x.obj); }).sort((a, b) => b.prioridad - a.prioridad).slice(0, 4);
  }

  // ---------- Jueves Santo ----------
  const FASES = ["meteo", "llevadores", "patrimonio", "bandas", "cortejo", "seguridad", "decision", "procesion", "regreso", "evaluacion"];
  const CIELOS = [["despejado", 0.02], ["nubes", 0.12], ["inestable", 0.35], ["llovizna", 0.55], ["lluvia", 0.82], ["fuerte", 0.97]];
  function cieloPara(e, p) {
    const r = azar(e);
    if (r > p + 0.25) return "despejado";
    if (r > p) return "nubes";
    if (r > p * 0.6) return "inestable";
    if (r > p * 0.35) return "llovizna";
    if (r > p * 0.12) return "lluvia";
    return "fuerte";
  }
  const riesgoCielo = c => (CIELOS.find(x => x[0] === c) || CIELOS[1])[1];
  function iniciarJueves(d, e) {
    const dif = dific(d, e), p = lim(dif.lluvia + (e.clima.tendencia + e.clima.empujon) * 0.3, 0.03, 0.9);
    const cielo = cieloPara(e, p);
    // ¿Cambiará el tiempo durante la procesión? (más probable con previsión inestable)
    const cambio = azar(e) < p * 0.5 ? entre(e, 2, 5) : null;
    return { fase: 0, p: Math.round(p * 100), cielo, cieloInicial: cielo, cambio, viento: vientoDe(e), esperas: 0, retraso: 0, salida: null, pasos: { ecce: true, clemencia: true }, notas: [], respuestas: [], seguridad: 0, conservacion: 0, organizacion: 0, tramo: 0, incidencias: [], decisiones: [] };
  }
  // Informe de la fase actual: comprobaciones y opciones (ids de opción con sus textos en la interfaz)
  function prepararFase(d, e) {
    const j = e.jueves, f = FASES[j.fase];
    const ll = d.equipos.filter(q => q.llevadores);
    switch (f) {
      case "meteo": return { fase: f, cielo: j.cielo, p: j.p, opciones: ["mantener", "avisar"] };
      case "llevadores": {
        if (!j.presentes) { j.presentes = {}; for (const q of ll) { const s = e.equipos[q.id]; j.presentes[q.id] = Math.round(s.miembros * (0.84 + disponibilidad(s) / 1000 + azar(e) * 0.06)); } }
        const faltan = ll.filter(q => j.presentes[q.id] < q.objetivo);
        const reserva = e.equipos.colaboradores.miembros >= 18 && e.equipos.colaboradores.experiencia >= 30;
        return { fase: f, presentes: j.presentes, objetivo: Object.fromEntries(ll.map(q => [q.id, q.objetivo])), minimo: Object.fromEntries(ll.map(q => [q.id, q.minimo])), preparacion: Object.fromEntries(ll.map(q => [q.id, Math.round(e.equipos[q.id].preparacion)])), opciones: faltan.length ? [reserva ? "reserva" : null, "relevos-cortos", "un-paso"].filter(Boolean) : ["confirmar"] };
      }
      case "patrimonio": {
        const no = d.patrimonio.filter(p => !p.especial && e.patrimonio[p.id].estado !== "listo").map(p => p.id);
        const tronos = no.filter(id => d.patrimonio.find(p => p.id === id).trono);
        return { fase: f, sinPreparar: no, tronos, opciones: no.length ? (tronos.length ? ["solo-preparado", "suspender-paso"] : ["urgente", "sin-elemento"]) : ["confirmar"] };
      }
      case "bandas": {
        const sin = d.bandas.filter(b => !e.bandas[b.id].confirmada).map(b => b.id);
        const baja = d.bandas.filter(b => e.bandas[b.id].confirmada && e.bandas[b.id].coordinacion < 45).map(b => b.id);
        return { fase: f, sinConfirmar: sin, pocaCoordinacion: baja, opciones: baja.length ? ["reunion-rapida", "seguir"] : ["confirmar"] };
      }
      case "cortejo": return { fase: f, aprobado: e.cortejo.aprobado, correcto: cortejoCorrecto(d, e), preparacion: preparacionCortejo(d, e), opciones: e.cortejo.aprobado ? ["confirmar"] : ["ordenar-ahora"] };
      case "seguridad": {
        const flojos = d.tramos.filter(t => e.tramos[t.id] < 50).map(t => t.id);
        return { fase: f, tramos: Object.assign({}, e.tramos), flojos, planB: !!e.banderas["plan-b"], planLluvia: !!e.banderas["plan-lluvia"], seguridad: Math.round(e.ind.seguridad), opciones: flojos.length ? ["refuerzo", "precaucion"] : ["confirmar"] };
      }
      case "decision": {
        const r = riesgoActual(e);
        return { fase: f, cielo: j.cielo, riesgo: Math.round(r * 100), esperas: j.esperas, opciones: ["salir", j.esperas < 2 ? "esperar" : null, e.banderas["plan-b"] ? "recorrido-corto" : null, "suspender"].filter(Boolean) };
      }
      case "procesion": {
        const t = d.tramos[j.tramo];
        if (!t) return { fase: f, terminado: true, opciones: ["continuar"] };
        let inc = j.incActual ? d.jueves.incidencias.find(x => x.id === j.incActual) : null;
        if (j.cambio != null && j.tramo === j.cambio && !j.cambioHecho) return { fase: f, tramo: t.id, lluvia: true, opciones: ["regresar", e.banderas["plan-lluvia"] ? "fundas" : null, "continuar-sin"].filter(Boolean) };
        if (!inc && !j.tramoResuelto) {
          const cand = d.jueves.incidencias.filter(x => x.tramo === t.id && !j.incidencias.includes(x.id) && cumple(d, e, x.condiciones));
          if (cand.length && azar(e) < (dific(d, e).incidencias || 0.6)) { inc = cand[entre(e, 0, cand.length - 1)]; j.incActual = inc.id; j.incidencias.push(inc.id); }
          else j.tramoResuelto = true;
        }
        return { fase: f, tramo: t.id, incidencia: inc ? inc.id : null, retraso: j.retraso + (j.retrasoRuta || 0), opciones: inc ? inc.opciones.map((o, k) => "inc-" + k) : ["avanzar", "pausado", j.retraso + (j.retrasoRuta || 0) >= 20 ? "acelerar" : null].filter(Boolean) };
      }
      case "regreso": return { fase: f, llegada: horaLlegada(d, e), opciones: ["continuar"] };
      case "evaluacion": return { fase: f, opciones: [] };
    }
  }
  // Para la interfaz: prepara la fase (asistencia de llevadores, incidencia del tramo…) sobre una copia y devuelve el estado y el informe
  function faseJueves(d, e0) { const e = copia(e0); const info = prepararFase(d, e); return { estado: e, info }; }
  // Viento simulado del Jueves Santo: sale de la semilla (no gasta azar del estado, para no alterar las partidas)
  function vientoDe(e) { const h = semillaDe(e.semilla + ":viento:" + e.temporada); return 6 + (h % 34) + (h % 7 === 0 ? 22 : 0) + Math.round((e.clima.tendencia + e.clima.empujon) * 8); }
  const riesgoViento = v => v >= 50 ? 0.12 : v >= 38 ? 0.05 : 0;
  function riesgoActual(e) { const j = e.jueves; return lim(riesgoCielo(j.cielo) * 0.75 + (j.p / 100) * 0.25 + (j.cambio != null ? 0.08 : 0) + riesgoViento(j.viento || 0), 0, 1); }
  // Previsión de los últimos días (Domingo de Ramos a Jueves Santo): cada día con su probabilidad, su margen y el viento,
  // más precisa cuanto más cerca. Determinista: no gasta azar del estado.
  function previsionDias(d, e) {
    const falta = d.temporada.semanas.length + 1 - e.semana;
    if (falta > 2) return null;
    const dif = dific(d, e), base = lim(dif.lluvia + (e.clima.tendencia + e.clima.empujon) * 0.3, 0.03, 0.9);
    return [4, 3, 2, 1, 0].map(k => {
      const h = semillaDe(e.semilla + ":" + e.semana + ":" + k), ruido = ((h % 1000) / 1000 - 0.5) * (0.12 + k * 0.05) * (falta + 1) / 2;
      const p = lim(base + ruido, 0.02, 0.95), margen = Math.min(0.35, 0.06 + k * 0.05 + falta * 0.06);
      return { k, p: Math.round(p * 100), min: Math.round(lim(p - margen, 0, 1) * 100), max: Math.round(lim(p + margen, 0, 1) * 100), viento: k === 0 ? vientoDe(e) : 8 + (h % 30) };
    });
  }
  function horaLlegada(d, e) {
    const j = e.jueves, [h, m] = d.temporada.salida.split(":").map(Number);
    const dur = j.corto ? Math.round(d.temporada.duracion_min * 0.35) : j.regresoAnticipado ? Math.round(d.temporada.duracion_min * (j.tramoRegreso + 1) / d.tramos.length) : d.temporada.duracion_min + (j.retrasoRuta || 0);
    const total = h * 60 + m + j.retraso + dur;
    return { salida: (h * 60 + m + j.retraso) % 1440, llegada: total % 1440, duracion: dur };
  }
  // Aplica la decisión de la fase y avanza
  function decidirJueves(d, e0, op) {
    const e = copia(e0), j = e.jueves, info = prepararFase(d, e);
    if (!info.opciones.includes(op)) throw new Error("opción no válida en esta fase: " + op);
    const nota = (txt, x) => j.notas.push(Object.assign({ f: FASES[j.fase], op: txt }, x || {}));
    const r = (n) => j.respuestas.push(n);
    switch (info.fase) {
      case "meteo": if (op === "avisar") { j.organizacion += info.p >= 30 ? 6 : 1; e.ind.comunicacion = lim(e.ind.comunicacion + 4, 0, 100); } r(op === "avisar" && info.p >= 30 ? 2 : 1); nota(op); break;
      case "llevadores": {
        if (op === "reserva") { for (const q of d.equipos.filter(q => q.llevadores)) j.presentes[q.id] = Math.max(j.presentes[q.id], Math.min(q.objetivo, j.presentes[q.id] + 8)); j.seguridad += 2; r(2); }
        if (op === "relevos-cortos") { j.seguridad -= 6; j.relevosCortos = true; r(1); }
        if (op === "un-paso") { const peor = d.equipos.filter(q => q.llevadores).sort((a, b) => j.presentes[a.id] / a.objetivo - j.presentes[b.id] / b.objetivo)[0]; if (j.presentes[peor.id] < peor.minimo) { j.pasos[peor.paso] = false; j.seguridad += 4; r(2); } else { j.seguridad -= 2; r(0); j.innecesario = true; } }
        for (const q of d.equipos.filter(q => q.llevadores)) if (j.pasos[q.paso] && j.presentes[q.id] < q.minimo && op !== "un-paso") { j.seguridad -= 12; j.faltanLlevadores = true; }
        if (op === "confirmar") r(2);
        nota(op); break;
      }
      case "patrimonio": {
        if (op === "solo-preparado") { for (const id of info.tronos) j.pasos[d.patrimonio.find(p => p.id === id).paso] = false; j.conservacion += 4; r(2); }
        if (op === "suspender-paso") { for (const id of info.tronos) j.pasos[d.patrimonio.find(p => p.id === id).paso] = false; j.conservacion += 4; r(2); }
        if (op === "urgente") { const mon = e.equipos.montaje; const ok = disponibilidad(mon) >= 50 && mon.preparacion >= 40; j.retraso += 15; if (ok) { for (const id of info.sinPreparar) e.patrimonio[id].estado = "listo"; r(2); } else { j.conservacion -= 4; r(1); } }
        if (op === "sin-elemento") { j.organizacion -= 3 * info.sinPreparar.length; r(1); }
        if (op === "confirmar") r(2);
        nota(op, { n: info.sinPreparar.length }); break;
      }
      case "bandas": if (op === "reunion-rapida") { for (const id of info.pocaCoordinacion) e.bandas[id].coordinacion = lim(e.bandas[id].coordinacion + 15, 0, 100); j.retraso += 10; r(2); } else r(op === "confirmar" ? 2 : 0); nota(op); break;
      case "cortejo": if (op === "ordenar-ahora") { e.cortejo.orden = d.cortejo.map(c => c.id); j.retraso += 15; j.organizacion -= 6; r(1); } else r(2); nota(op); break;
      case "seguridad": if (op === "refuerzo") { for (const id of info.flojos) e.tramos[id] = lim(e.tramos[id] + 25, 0, 100); j.retraso += 10; j.seguridad += 4; r(2); } else if (op === "precaucion") { j.seguridad -= 4 * info.flojos.length; r(0); } else r(2); nota(op); break;
      case "decision": {
        const riesgo = riesgoActual(e);
        if (op === "esperar") {
          j.esperas++; j.retraso += 30;
          const mejora = azar(e) < 0.45; const idx = CIELOS.findIndex(c => c[0] === j.cielo);
          j.cielo = CIELOS[lim(idx + (mejora ? -1 : azar(e) < 0.3 ? 1 : 0), 0, CIELOS.length - 1)][0];
          r(riesgo >= 0.3 ? 2 : 1); nota(op, { cielo: j.cielo }); return e;   // se vuelve a decidir con el cielo nuevo
        }
        j.riesgoSalida = Math.round(riesgo * 100); j.decision = op;
        const pasosFuera = Object.values(j.pasos).some(Boolean);
        if (op === "suspender" || !pasosFuera) {
          j.suspendida = true;
          if (riesgo >= 0.45) { j.seguridad += 20; j.conservacion += 20; j.responsable = true; r(2); }
          else if (riesgo >= 0.25) { j.seguridad += 10; j.conservacion += 10; j.responsable = true; r(2); }
          else { j.organizacion -= 8; j.evitable = true; r(1); }
          j.fase = FASES.indexOf("regreso"); nota(op); return e;
        }
        const exp = op === "recorrido-corto" ? 0.45 : 1;
        if (op === "recorrido-corto") j.corto = true;
        if (riesgo >= 0.6) { j.seguridad -= 35 * exp; j.conservacion -= (e.banderas["plan-lluvia"] ? 15 : 30) * exp; j.imprudente = true; r(0); }
        else if (riesgo >= 0.4) { j.seguridad -= 12 * exp; j.conservacion -= (e.banderas["plan-lluvia"] ? 4 : 12) * exp; r(op === "recorrido-corto" ? 2 : 1); }
        else r(2);
        if (j.corto) { j.cambio = j.cambio != null && j.cambio <= 2 ? j.cambio : null; }
        nota(op, { riesgo: j.riesgoSalida }); break;
      }
      case "procesion": {
        if (info.terminado) break;
        if (info.lluvia) {
          j.cambioHecho = true;
          if (op === "regresar") { j.regresoAnticipado = true; j.tramoRegreso = j.tramo; j.seguridad += 8; j.conservacion += 10; r(2); nota(op); j.fase = FASES.indexOf("regreso"); return e; }
          if (op === "fundas") { j.conservacion += 2; j.seguridad -= 2; j.retrasoRuta = (j.retrasoRuta || 0) + 15; r(2); }
          if (op === "continuar-sin") { j.conservacion -= 25; j.seguridad -= 10; r(0); }
          nota(op); return e;
        }
        if (info.incidencia) {
          const inc = d.jueves.incidencias.find(x => x.id === info.incidencia), o = inc.opciones[+op.slice(4)];
          for (const [k, v] of Object.entries(o.jueves || {})) j[k] = (j[k] || 0) + v;
          r(o.respuesta); j.incActual = null; j.tramoResuelto = true; nota("inc", { id: inc.id, k: +op.slice(4) }); return e;
        }
        // Ritmo del tramo: pausado (relevos con calma, más seguro, más tarde) o acelerar (recuperar horario, menos seguro)
        if (op === "pausado") { j.retrasoRuta = (j.retrasoRuta || 0) + 6; j.ritmo = (j.ritmo || 0) + 1; if (j.ritmo <= 4) j.seguridad += 1; }
        if (op === "acelerar") { j.retrasoRuta = (j.retrasoRuta || 0) - 8; j.seguridad -= 2; j.acelerado = (j.acelerado || 0) + 1; }
        if (op !== "avanzar") nota(op);
        // Avanzar al tramo siguiente (en el recorrido corto: puente, travesía y regreso)
        j.tramo++; j.tramoResuelto = false;
        if (j.corto && d.tramos[j.tramo] && !["salida", "puente", "marina", "regreso"].includes(d.tramos[j.tramo].id)) { while (d.tramos[j.tramo] && d.tramos[j.tramo].id !== "regreso") j.tramo++; }
        if (j.tramo < d.tramos.length) return e;
        break;
      }
      case "regreso": break;
    }
    j.fase = Math.min(j.fase + 1, FASES.length - 1);
    if (FASES[j.fase] === "evaluacion") { e.fase = "fin"; e.informe = evaluar(d, e); anotar(e, "fin"); }
    return e;
  }

  // ---------- Evaluación de la temporada ----------
  function evaluar(d, e) {
    const j = e.jueves || { seguridad: 0, conservacion: 0, organizacion: 0, respuestas: [] }, R = resumen(d, e), dif = dific(d, e);
    const ts = tareas(d, e), hechas = ts.filter(t => t.hecha).length;
    const ll = d.equipos.filter(q => q.llevadores);
    const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    const resp = [...e.respuestas, ...j.respuestas];
    const sobrecarga = d.equipos.filter(q => e.equipos[q.id].carga >= 80).length;
    const ind = {
      organizacion: R.cortejo * 0.35 + (e.cortejo.aprobado ? 20 : 0) + (e.banderas["reunion-final"] ? 15 : 0) + R.recorrido * 0.2 + j.organizacion,
      equipos: media(ll.map(q => e.equipos[q.id].preparacion)) * 0.55 + media(ll.map(q => Math.min(1, e.equipos[q.id].miembros / q.objetivo) * 100)) * 0.3 + R.equipos * 0.15 - sobrecarga * 4,
      musica: R.bandas,
      patrimonio: R.patrimonio * 0.8 + (e.banderas["revision-imagenes"] ? 12 : 0) + j.conservacion + 8,
      recursos: (() => { const fin = e.recursos, ini = dif.recursos; if (fin < 0) return 20; const gasto = e.gastado / Math.max(1, e.gastado + fin); return 100 - Math.abs(gasto - 0.8) * 120 - (fin > ini ? 15 : 0); })(),
      comunicacion: e.ind.comunicacion,
      grupoJoven: R.gj,
      imprevistos: resp.length ? media(resp) * 50 : 60,
      seguridad: e.ind.seguridad * 0.5 + R.recorrido * 0.3 + 20 + j.seguridad - (j.faltanLlevadores ? 15 : 0),
      tareas: hechas / ts.length * 100
    };
    for (const k of Object.keys(ind)) ind[k] = Math.round(lim(ind[k], 0, 100));
    const peso = { organizacion: 1.1, equipos: 1.2, musica: 0.8, patrimonio: 1.1, recursos: 0.7, comunicacion: 0.6, grupoJoven: 0.5, imprevistos: 0.9, seguridad: 1.3, tareas: 1 };
    let global = Object.entries(ind).reduce((a, [k, v]) => a + v * peso[k], 0) / Object.values(peso).reduce((a, x) => a + x, 0);
    if (j.imprudente) global = Math.min(global, 45);    // salir con riesgo grave nunca da una buena temporada
    global = Math.round(global);
    const nivel = global >= 85 ? "ejemplar" : global >= 72 ? "muy-buena" : global >= 58 ? "buena" : global >= 42 ? "mejorable" : "dificil";
    const recomendaciones = [];
    if (ind.equipos < 60) recomendaciones.push("ensayos");
    if (ll.some(q => e.equipos[q.id].miembros < q.objetivo)) recomendaciones.push("captacion");
    if (ind.patrimonio < 60) recomendaciones.push("patrimonio");
    if (ind.musica < 60) recomendaciones.push("bandas");
    if (!e.cortejo.aprobado) recomendaciones.push("cortejo");
    if (ind.recursos < 50) recomendaciones.push("recursos");
    if (sobrecarga) recomendaciones.push("descansos");
    if (!e.banderas["plan-lluvia"]) recomendaciones.push("lluvia");
    if (ind.grupoJoven < 40) recomendaciones.push("grupo-joven");
    if (ind.comunicacion < 45) recomendaciones.push("comunicacion");
    if (j.imprudente) recomendaciones.unshift("prudencia");
    const claves = e.registro.filter(x => x.tipo === "evento" && x.imp).slice(-6);
    return { ind, global, nivel, suspendida: !!j.suspendida, responsable: !!j.responsable, evitable: !!j.evitable, imprudente: !!j.imprudente, corto: !!j.corto, regresoAnticipado: !!j.regresoAnticipado, pasos: Object.assign({}, j.pasos), cielo: j.cielo, cieloInicial: j.cieloInicial, llegada: j.decision && !j.suspendida ? horaLlegada(d, e) : null, tareas: { hechas, total: ts.length }, recomendaciones: recomendaciones.slice(0, 5), claves, decisiones: j.notas };
  }

  // ---------- Guardar, exportar e importar ----------
  const LIM_IMPORT = 250000;
  // Comprueba una partida importada campo por campo: tipos, rangos e ids conocidos. Nunca se ejecuta nada de ella.
  function validarPartida(d, x) {
    const mal = m => { throw new Error(m); };
    const num = (v, a, b, n) => { if (typeof v !== "number" || !isFinite(v) || v < a || v > b) mal(`valor fuera de rango: ${n}`); };
    const obj = v => v && typeof v === "object" && !Array.isArray(v);
    if (!obj(x) || x.v !== VERSION) mal("no es una partida de esta versión");
    if (x.temporada !== d.temporada.id) mal("temporada desconocida");
    if (!d.dificultades.some(f => f.id === x.dificultad)) mal("dificultad desconocida");
    num(x.semilla, 0, 4294967295, "semilla"); num(x.rng, 0, 4294967295, "rng"); num(x.semana, 1, d.temporada.semanas.length, "semana");
    if (!["semana", "jueves", "fin"].includes(x.fase)) mal("fase");
    num(x.acciones, 0, 12, "acciones"); if (x.ingreso != null) num(x.ingreso, 0, 20, "ingreso"); num(x.recursos, -500, 100000, "recursos"); num(x.gastado, 0, 100000, "gastado"); num(x.ingresado, 0, 100000, "ingresado"); num(x.extraAcciones, -5, 5, "extraAcciones");
    const claves = (o, lista, n) => { if (!obj(o)) mal(n); const k = Object.keys(o).sort().join(); if (k !== [...lista].sort().join()) mal(`${n}: claves inesperadas`); };
    claves(x.equipos, d.equipos.map(q => q.id), "equipos");
    for (const [id, q] of Object.entries(x.equipos)) { if (!obj(q)) mal("equipo"); for (const [k, v] of Object.entries(q)) { if (!["miembros", "preparacion", "experiencia", "carga", "disponibilidad", "penal", "ensayos", "ensayoSemana", "descansoSemana", "sobrecarga"].includes(k)) mal(`equipo ${id}: campo ${k}`); num(v, 0, k === "miembros" ? 400 : 100, `${id}.${k}`); } }
    claves(x.patrimonio, d.patrimonio.map(p => p.id), "patrimonio");
    for (const p of Object.values(x.patrimonio)) { if (!["pendiente", "necesita", "preparacion", "revisado", "listo"].includes(p.estado) || !["bien", "necesita"].includes(p.oculto)) mal("estado de patrimonio"); num(p.progreso, 0, 100, "progreso"); if (Object.keys(p).some(k => !["estado", "oculto", "progreso"].includes(k))) mal("patrimonio: campo inesperado"); }
    claves(x.bandas, d.bandas.map(b => b.id), "bandas");
    for (const b of Object.values(x.bandas)) { if (typeof b.confirmada !== "boolean" || typeof b.incidencia !== "boolean") mal("banda"); num(b.coordinacion, 0, 100, "coordinación"); num(b.reuniones, 0, 50, "reuniones"); if (b.semanaConfirmacion != null) num(b.semanaConfirmacion, 1, 20, "semana"); if (Object.keys(b).some(k => !["confirmada", "incidencia", "coordinacion", "reuniones", "semanaConfirmacion"].includes(k))) mal("banda: campo inesperado"); }
    claves(x.tramos, d.tramos.map(t => t.id), "tramos"); Object.values(x.tramos).forEach(v => num(v, 0, 100, "tramo"));
    claves(x.ind, INDICADORES, "indicadores"); Object.values(x.ind).forEach(v => num(v, 0, 100, "indicador"));
    if (!obj(x.banderas) || Object.entries(x.banderas).some(([k, v]) => !ID.test(k) || typeof v !== "boolean")) mal("banderas");
    for (const k of ["usos", "usosSemana"]) if (!obj(x[k]) || Object.entries(x[k]).some(([a, v]) => !/^[a-z0-9:@-]{1,60}$/.test(a) || typeof v !== "number" || v < 0 || v > 200)) mal(k);
    const evIds = new Set(d.eventos.map(ev => ev.id));
    if (!Array.isArray(x.pendientes) || x.pendientes.length > 8 || x.pendientes.some(p => !obj(p) || !evIds.has(p.id) || Object.keys(p).length !== 1)) mal("acontecimientos pendientes");
    if (!Array.isArray(x.programados) || x.programados.some(p => !obj(p) || !evIds.has(p.id) || typeof p.semana !== "number")) mal("acontecimientos programados");
    if (!Array.isArray(x.vistos) || x.vistos.some(id => !evIds.has(id))) mal("acontecimientos vistos");
    if (!Array.isArray(x.respuestas) || x.respuestas.some(v => ![0, 1, 2].includes(v))) mal("respuestas");
    if (!Array.isArray(x.historialRecursos) || x.historialRecursos.length > 30 || x.historialRecursos.some(v => typeof v !== "number" || !isFinite(v))) mal("historial");
    if (!obj(x.clima)) mal("clima"); num(x.clima.tendencia, -1, 1, "tendencia"); num(x.clima.empujon, -0.4, 0.4, "empujón");
    if (!obj(x.cortejo) || !Array.isArray(x.cortejo.orden) || [...x.cortejo.orden].sort().join() !== d.cortejo.map(c => c.id).sort().join() || typeof x.cortejo.aprobado !== "boolean") mal("cortejo");
    const gjIds = new Set(d.grupo_joven.map(g => g.id));
    if (!obj(x.gj) || !Array.isArray(x.gj.propuestas) || !Array.isArray(x.gj.activas) || !Array.isArray(x.gj.hechas) || [...x.gj.propuestas, ...x.gj.hechas, ...x.gj.activas.map(a => a && a.id), ...(x.gj.diferidas || []).map(a => a && a.id)].some(id => !gjIds.has(id))) mal("Grupo Joven");
    if (!Array.isArray(x.registro) || x.registro.length > 400 || x.registro.some(r => !obj(r) || typeof r.tipo !== "string" || !/^[a-z-]{2,20}$/.test(r.tipo) || JSON.stringify(r).length > 400)) mal("registro");
    if (x.fase !== "semana" && !obj(x.jueves)) mal("jueves");
    if (x.jueves != null) { if (!obj(x.jueves)) mal("jueves"); num(x.jueves.fase, 0, FASES.length - 1, "fase del jueves"); if (!CIELOS.some(c => c[0] === x.jueves.cielo)) mal("cielo"); if (JSON.stringify(x.jueves).length > 20000) mal("jueves demasiado grande"); }
    const permitidas = ["v", "temporada", "dificultad", "semilla", "rng", "semana", "fase", "acciones", "recursos", "historialRecursos", "gastado", "ingresado", "equipos", "patrimonio", "bandas", "tramos", "ind", "banderas", "usos", "usosSemana", "extraAcciones", "pendientes", "programados", "vistos", "registro", "clima", "gj", "cortejo", "respuestas", "tareasHechas", "jueves", "informe", "ingreso"];
    if (Object.keys(x).some(k => !permitidas.includes(k))) mal("campos inesperados en la partida");
    return true;
  }
  function exportar(e) { return JSON.stringify({ juego: "cofradia-manager", guardada: new Date().toISOString().slice(0, 10), partida: e }); }
  function importar(d, texto) {
    if (typeof texto !== "string" || texto.length > LIM_IMPORT) throw new Error("archivo demasiado grande o vacío");
    let x;
    try { x = JSON.parse(texto); } catch (err) { throw new Error("no es un archivo JSON válido"); }
    if (!x || typeof x !== "object" || Array.isArray(x) || x.juego !== "cofradia-manager") throw new Error("no es una partida de Cofradía Manager");
    for (const k of Object.keys(x)) if (!["juego", "guardada", "partida"].includes(k)) throw new Error("el archivo tiene datos que no son de una partida");
    if (x.guardada != null && (typeof x.guardada !== "string" || x.guardada.length > 40)) throw new Error("fecha de guardado no válida");
    validarPartida(d, x.partida);
    const e = copia(x.partida);
    if (e.fase === "fin") e.informe = evaluar(d, e);   // el informe se recalcula: nunca se muestra texto importado
    return e;
  }

  global.CofradiaManager = Object.freeze({
    VERSION, FASES, validarDatos, nuevaPartida, accionesDisponibles, hacerAccion, impedimento, rendimiento, terminarSemana, resolverEvento,
    moverCortejo, cortejoCorrecto, cortejoAciertos, preparacionCortejo, grupoJoven, aplazarPropuesta, tareas, resumen, prevision, consejos,
    disponibilidad, faseJueves, decidirJueves, riesgoActual, horaLlegada, evaluar, validarPartida, exportar, importar, semillaDe, estadoValor,
    previsionDias, riesgoViento,
    // Para el modo carrera (manager-carrera.js): aplicar efectos de los datos a una copia y usar el azar del estado
    aplicarEfectos: (d, e0, lista) => { const e = copia(e0); aplicar(d, e, lista, 1); return e; },
    azarEstado: e => azar(e)
  });
})(typeof window !== "undefined" ? window : globalThis);
