// Calendario perpetuo de cultos y acontecimientos de la Cofradía.
//
// Las fechas se calculan a partir de reglas (no se escriben a mano año a año). Las excepciones y
// modificaciones puntuales van en datos/calendario-excepciones.json y NUNCA cambian las reglas.
//
// Zona horaria: todas las horas son la hora de pared de Viveiro (Europe/Madrid). Los cálculos de
// fechas usan aritmética de calendario en UTC, sin depender de la zona horaria del equipo o del servidor.
// El desfase (+01:00 o +02:00) se calcula con las reglas de la UE (último domingo de marzo y de octubre).

export const REGLAS_TEXTO = {
  eucaristia: { es: "Eucaristía", gl: "Eucaristía" },
  "tres-gracias": { es: "Tres Gracias · Devoción al Santísimo Ecce-Homo", gl: "Tres Grazas · Devoción ao Santísimo Ecce-Homo" },
  procesion: { es: "Procesión de la Misericordia", gl: "Procesión da Misericordia" },
  "divina-misericordia": { es: "Divina Misericordia", gl: "Divina Misericordia" },
  novena: { es: "Novena al Santísimo Ecce-Homo", gl: "Novena ao Santísimo Ecce-Homo" },
  exaltacion: { es: "Exaltación de la Santa Cruz y clausura de la Novena", gl: "Exaltación da Santa Cruz e clausura da Novena" },
  requiem: { es: "Misa de Réquiem", gl: "Misa de Réquiem" },
  "san-juan": { es: "Misa en honor a San Juan Evangelista, patrón de la juventud cofrade", gl: "Misa en honra de San Xoán Evanxelista, patrón da mocidade confrade" }
};

// Prioridad al resolver coincidencias en la misma hora: gana la celebración de mayor prioridad.
const PRIORIDAD = { eucaristia: 10, novena: 40, "tres-gracias": 50, "divina-misericordia": 50, exaltacion: 50, requiem: 50, "san-juan": 50, procesion: 60, extra: 70 };
const REGLAS = Object.keys(PRIORIDAD);
const ACCIONES = ["cancelar", "mover", "modificar", "anadir"];

const pad = n => String(n).padStart(2, "0");
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const utc = s => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const suma = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diaSemana = s => utc(s).getUTCDay();   // 0 = domingo … 6 = sábado

// Domingo de Pascua (algoritmo de Meeus/Jones/Butcher, calendario gregoriano)
export function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
    f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(y, mes, dia);
}

// Primer día de la semana indicado (0-6) en un mes (1-12)
const primerDia = (y, mes, dow) => { let s = iso(y, mes, 1); while (diaSemana(s) !== dow) s = suma(s, 1); return s; };

// Desfase horario de Viveiro en una fecha: +02:00 entre el último domingo de marzo y el de octubre
const ultimoDomingo = (y, mes) => { let s = iso(y, mes + 1, 1); s = suma(s, -1); while (diaSemana(s) !== 0) s = suma(s, -1); return s; };
export function desfase(fecha) {
  const y = +fecha.slice(0, 4), verano = fecha >= ultimoDomingo(y, 3) && fecha < ultimoDomingo(y, 10);
  return verano ? "+02:00" : "+01:00";
}

// Celebraciones de un año según las reglas. Cada una: { regla, fecha, horas, dur, lugar?, pendiente, semanal?, dia? }
function celebracionesAnio(y, cfg) {
  const out = [], P = pascua(y);
  const base = (regla, fecha, horas, extra = {}) => ({ id: regla, regla, fecha, horas, dur: 60, pendiente: false, ...extra });

  // Eucaristía semanal (cada sábado, o el día configurado en datos/sitio.json)
  const sem = cfg.semanal[0];
  for (let s = primerDia(y, 1, sem.dia); s.slice(0, 4) === String(y); s = suma(s, 7))
    out.push(base("eucaristia", s, [sem.hora], { semanal: true, dia: sem.dia, es: sem.es, gl: sem.gl, lugar: sem.lugar }));

  // Tres Gracias: primer viernes de marzo, cinco misas
  out.push(base("tres-gracias", primerDia(y, 3, 5), ["09:00", "12:00", "17:00", "19:00", "21:00"]));

  // Procesión: Jueves Santo (Pascua − 3), 23:45; pendiente de confirmar mientras no lo esté el año indicado
  const proc = cfg.procesion, anioProc = +proc.inicio.slice(0, 4);
  out.push(base("procesion", suma(P, -3), [proc.inicio.slice(11, 16)], { dur: 195, lugar: [`Salida desde la ${cfg.sede.nombre[0]}`, `Saída desde a ${cfg.sede.nombre[1]}`], pendiente: y !== anioProc || !proc.confirmada }));

  // Divina Misericordia: sábado anterior al segundo domingo de Pascua (Pascua + 7 − 1 = Pascua + 6)
  out.push(base("divina-misericordia", suma(P, 6), ["19:00"]));

  // Novena del 6 al 14 de septiembre (el día 14 lo absorbe la Exaltación, misma hora)
  for (let d = 6; d <= 14; d++) out.push(base("novena", iso(y, 9, d), ["19:00"], { dia_novena: d - 5 }));
  out.push(base("exaltacion", iso(y, 9, 14), ["19:00"]));

  // Misa de Réquiem: primer sábado de noviembre
  out.push(base("requiem", primerDia(y, 11, 6), ["19:00"]));

  // San Juan Evangelista: 26 de diciembre
  out.push(base("san-juan", iso(y, 12, 26), ["19:00"]));
  return out;
}

// Resuelve coincidencias: en cada fecha y hora solo queda la celebración de mayor prioridad.
// La eliminada queda anotada en la ganadora (absorbe), para que nada desaparezca sin rastro.
function resolverCoincidencias(eventos) {
  const mejor = new Map();   // "fecha|hora" -> evento ganador
  for (const ev of eventos) for (const h of ev.horas) {
    const k = ev.fecha + "|" + h, actual = mejor.get(k);
    if (!actual || PRIORIDAD[ev.regla] > PRIORIDAD[actual.regla]) mejor.set(k, ev);
  }
  const resultado = [];
  for (const ev of eventos) {
    const horas = ev.horas.filter(h => mejor.get(ev.fecha + "|" + h) === ev);
    const perdidas = ev.horas.filter(h => !horas.includes(h));
    perdidas.forEach(h => { const g = mejor.get(ev.fecha + "|" + h); (g.absorbe ||= []).push({ regla: ev.regla, es: ev.es, gl: ev.gl, hora: h }); });
    if (horas.length) resultado.push({ ...ev, horas });
  }
  return resultado;
}

// Textos: la regla da el nombre; el novenario añade el número de día.
function textos(ev) {
  const t = REGLAS_TEXTO[ev.regla] || {};
  if (ev.regla === "novena" && ev.dia_novena) return { es: `${t.es} · día ${ev.dia_novena}`, gl: `${t.gl} · día ${ev.dia_novena}` };
  if (ev.regla === "eucaristia") return { es: ev.es || t.es, gl: ev.gl || t.gl };
  return { es: t.es, gl: t.gl };
}

// Excepciones: se aplican sobre el calendario ya resuelto. Errores explícitos si apuntan a algo que no existe.
export function aplicarExcepciones(eventos, excepciones) {
  let lista = eventos.map(e => ({ ...e }));
  const buscar = (ex, fecha) => lista.filter(e => e.fecha === fecha && (!ex.regla || e.regla === ex.regla));
  for (const ex of excepciones) {
    const ref = `${ex.accion} ${ex.fecha}${ex.regla ? " (" + ex.regla + ")" : ""}`;
    if (!ACCIONES.includes(ex.accion)) throw new Error(`excepción «${ex.accion}» desconocida`);
    if (ex.regla && !REGLAS.includes(ex.regla)) throw new Error(`excepción ${ref}: regla «${ex.regla}» desconocida`);
    if (ex.accion === "anadir") {
      if (!ex.es || !ex.gl || !ex.hora) throw new Error(`excepción ${ref}: añadir necesita es, gl y hora`);
      if (lista.some(e => e.fecha === ex.fecha && e.horas.includes(ex.hora))) throw new Error(`excepción ${ref}: ya hay un acto a esa hora`);
      lista.push({ id: "extra-" + ex.fecha + "-" + ex.hora.replace(":", ""), regla: "extra", fecha: ex.fecha, horas: [ex.hora], dur: ex.duracion || 60, es: ex.es, gl: ex.gl, lugar: ex.lugar, pendiente: !!ex.pendiente, nota_es: ex.nota_es, nota_gl: ex.nota_gl });
      continue;
    }
    const afectados = buscar(ex, ex.fecha);
    if (!afectados.length) throw new Error(`excepción ${ref}: no hay ningún acto que corresponda`);
    if (ex.accion === "cancelar") lista = lista.filter(e => !afectados.includes(e));
    if (ex.accion === "modificar") afectados.forEach(e => Object.assign(e, pick(ex, ["hora", "horas", "dur", "es", "gl", "pendiente", "nota_es", "nota_gl", "lugar"]), ex.hora ? { horas: [ex.hora] } : {}));
    if (ex.accion === "mover") {
      if (!ex.fecha_nueva) throw new Error(`excepción ${ref}: mover necesita fecha_nueva`);
      afectados.forEach(e => { e.fecha = ex.fecha_nueva; e.movido_de = ex.fecha; });
    }
  }
  return lista;
}
const pick = (o, ks) => Object.fromEntries(ks.filter(k => o[k] !== undefined).map(k => [k, o[k]]));

// Calendario de la ventana: desde el 1 de enero del año de «hoy» hasta el 31 de diciembre de dos años después.
export function generarCalendario({ hoy, cfg, excepciones = [] }) {
  const y0 = +hoy.slice(0, 4), anios = [y0, y0 + 1, y0 + 2];
  // Cultos suprimidos de la configuración anterior (sin_culto) equivalen a cancelar la Eucaristía de ese día
  const legado = (cfg.sin_culto || []).map(f => ({ fecha: f, accion: "cancelar", regla: "eucaristia" }));
  let eventos = anios.flatMap(y => celebracionesAnio(y, cfg));
  eventos = eventos.map(e => ({ ...e, ...textos(e), horas: [...e.horas] }));
  eventos = resolverCoincidencias(eventos);
  eventos = aplicarExcepciones(eventos, [...legado, ...excepciones]);
  // Quien absorbió una Eucaristía semanal lo dice en su nota
  for (const e of eventos) if (e.absorbe?.some(a => a.regla === "eucaristia")) {
    e.nota_es = (e.nota_es ? e.nota_es + " " : "") + "Incluye la Eucaristía semanal de este día.";
    e.nota_gl = (e.nota_gl ? e.nota_gl + " " : "") + "Inclúe a Eucaristía semanal deste día.";
  }
  const ini = `${y0}-01-01`, fin = `${y0 + 2}-12-31`;
  return eventos.filter(e => e.fecha >= ini && e.fecha <= fin).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.horas[0].localeCompare(b.horas[0]));
}

// Datos compactos para la página (sin campos internos de cálculo)
export function paraPagina(eventos) {
  return eventos.map(e => {
    const o = { id: e.id, regla: e.regla, fecha: e.fecha, horas: e.horas, es: e.es, gl: e.gl };
    if (e.semanal) { o.semanal = true; o.dia = e.dia; }
    if (e.lugar) o.lugar = e.lugar;
    if (e.pendiente) o.pendiente = true;
    if (e.nota_es) o.nota_es = e.nota_es;
    if (e.nota_gl) o.nota_gl = e.nota_gl;
    return o;
  });
}

// Texto ICS (RFC 5545): escapa comas, punto y coma, barras y saltos de línea
const escIcs = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// Pliegue a 75 octetos
function plegar(linea) {
  const bytes = Buffer.from(linea, "utf8"); if (bytes.length <= 75) return linea;
  const partes = []; let i = 0, primera = true;
  while (i < bytes.length) { const n = primera ? 75 : 74; let fin = Math.min(i + n, bytes.length); while (fin < bytes.length && (bytes[fin] & 0xc0) === 0x80) fin--; partes.push((primera ? "" : " ") + bytes.slice(i, fin).toString("utf8")); i = fin; primera = false; }
  return partes.join("\r\n");
}

const TZ_BLOQUE = ["BEGIN:VTIMEZONE", "TZID:Europe/Madrid",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=3", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10", "END:STANDARD", "END:VTIMEZONE"];

// Calendario descargable (.ics) en un idioma. Un VEVENT por cada hora de cada acto; UID estable.
// lugarSede: [castellano, gallego].
export function generarIcs(eventos, lang, { dtstamp, lugarSede, nombre }) {
  const L = [];
  L.push("BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cofradía de la Misericordia Viveiro//calendario 1.0//" + lang.toUpperCase(), "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH", "X-WR-CALNAME:" + escIcs(nombre), "X-WR-TIMEZONE:Europe/Madrid", ...TZ_BLOQUE);
  for (const e of eventos) for (const h of e.horas) {
    const f = e.fecha.replace(/-/g, ""), t = h.replace(":", "") + "00", ini = `${f}T${t}`;
    const notas = lang === "gl" ? e.nota_gl : e.nota_es;
    const idx = lang === "gl" ? 1 : 0, lugar = e.lugar ? e.lugar[idx] : lugarSede[idx];
    L.push("BEGIN:VEVENT", `UID:${e.id}-${f}-${h.replace(":", "")}@misericordia-viveiro`, `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=Europe/Madrid:${ini}`, `DURATION:PT${Math.floor((e.dur || 60) / 60)}H${(e.dur || 60) % 60 ? (e.dur % 60) + "M" : ""}`,
      "SUMMARY:" + escIcs(e[lang]), "LOCATION:" + escIcs(lugar),
      "STATUS:" + (e.pendiente ? "TENTATIVE" : "CONFIRMED"));
    if (notas) L.push("DESCRIPTION:" + escIcs(notas));
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(plegar).join("\r\n") + "\r\n";
}
