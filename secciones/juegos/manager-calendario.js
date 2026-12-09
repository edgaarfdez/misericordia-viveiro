/* Cofradía Manager 2.0 — calendario (sin DOM).
 *
 * Fechas calculables (Pascua y lo que depende de ella), tradiciones documentadas con su patrón (primer viernes de
 * marzo, 6–14 de septiembre, primer sábado de noviembre) y fechas propias del juego, cada una con su tipo para que la
 * interfaz nunca presente el calendario simulado como programación oficial.
 * Global: ManagerCalendario. Lo usan el motor de carrera y la interfaz.
 */
(function (global) {
  "use strict";
  const pad = n => String(n).padStart(2, "0");
  const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const aFecha = s => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const deFecha = f => iso(f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate());
  const sumar = (s, dias) => { const f = aFecha(s); f.setUTCDate(f.getUTCDate() + dias); return deFecha(f); };
  const dias = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 86400000);

  // Domingo de Pascua (algoritmo anónimo gregoriano, Meeus/Jones/Butcher)
  function pascua(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return iso(y, mes, dia);
  }
  // n-ésimo día de la semana (0 domingo … 6 sábado) de un mes
  function enesimo(y, mes, dow, n) { const f = aFecha(iso(y, mes, 1)); const off = (dow - f.getUTCDay() + 7) % 7; return sumar(iso(y, mes, 1), off + 7 * (n - 1)); }
  function liturgicas(y) {
    const p = pascua(y);
    return { pascua: p, jueves: sumar(p, -3), lunesSanto: sumar(p, -6), ramos: sumar(p, -7), ceniza: sumar(p, -46), divinaMisericordia: sumar(p, 7), tresGracias: enesimo(y, 3, 5, 1), requiem: enesimo(y, 11, 6, 1) };
  }
  // Resuelve una fecha relativa de los datos: "pascua+7", "jueves-1", "09-06", "sab1-11" (primer sábado de noviembre)
  function resolver(y, s) {
    const L = liturgicas(y);
    let m = /^(pascua|jueves|ceniza|ramos)([+-]\d+)?$/.exec(s);
    if (m) return sumar(L[m[1]], Number(m[2] || 0));
    m = /^sab1-(\d\d)$/.exec(s); if (m) return enesimo(y, Number(m[1]), 6, 1);
    m = /^vie1-(\d\d)$/.exec(s); if (m) return enesimo(y, Number(m[1]), 5, 1);
    m = /^(\d\d)-(\d\d)$/.exec(s); if (m) return iso(y, Number(m[1]), Number(m[2]));
    throw new Error("fecha no válida: " + s);
  }
  const MESES = { es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], gl: ["xaneiro", "febreiro", "marzo", "abril", "maio", "xuño", "xullo", "agosto", "setembro", "outubro", "novembro", "decembro"] };
  const DIAS = { es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"], gl: ["domingo", "luns", "martes", "mércores", "xoves", "venres", "sábado"] };
  const fechaLarga = (s, l) => { const f = aFecha(s); return l === "gl" ? `${f.getUTCDate()} de ${MESES.gl[f.getUTCMonth()]}` : `${f.getUTCDate()} de ${MESES.es[f.getUTCMonth()]}`; };
  const diaSemana = (s, l) => DIAS[l === "gl" ? "gl" : "es"][aFecha(s).getUTCDay()];
  // Sustituye {fecha:...} en los textos de los datos por la fecha resuelta de ese año
  const rellenar = (y, txt) => {
    const f = (t, l) => t.replace(/\{([a-z0-9+-]+)\}/g, (_, k) => k === "anio" ? String(y) : fechaLarga(resolver(y, k), l));
    return { es: f(txt.es, "es"), gl: f(txt.gl, "gl") };
  };

  // Temporada (fase semanal) de un año: 12 semanas que terminan el Miércoles Santo, con el formato del motor de temporada.
  // 2027 usa el archivo de datos tal cual (es la temporada publicada); los demás años se generan con la plantilla.
  function temporadaDe(D, C, y) {
    if (String(y) === String(D.temporada.id)) return D.temporada;
    if (!C || !C.calendario) throw new Error("faltan los datos del calendario");
    const cal = C.calendario, L = liturgicas(y), ini = sumar(L.lunesSanto, -77);
    const semanas = cal.semanas.map((p, i) => {
      const inicio = sumar(ini, i * 7), fin = i === 11 ? sumar(L.jueves, -1) : sumar(inicio, 6);
      const hitos = [], eventos = (p.eventos || []).slice();
      let titulo = p.titulo;
      for (const h of p.hitos || []) hitos.push({ tipo: h.tipo, texto: rellenar(y, h.texto) });
      const dentro = f => f >= inicio && f <= fin;
      if (dentro(L.ceniza)) { titulo = cal.especiales.ceniza.titulo; hitos.push({ tipo: "liturgico", texto: rellenar(y, cal.especiales.ceniza.texto) }); eventos.push("ceniza"); }
      if (dentro(L.tresGracias)) { titulo = cal.especiales["tres-gracias"].titulo; hitos.push({ tipo: "tradicion", texto: rellenar(y, cal.especiales["tres-gracias"].texto) }); eventos.push("tres-gracias"); }
      if (dentro(L.ramos)) { hitos.push({ tipo: "liturgico", texto: rellenar(y, cal.especiales.ramos.texto) }); }
      return { n: i + 1, inicio, fin, titulo, hitos, eventos };
    });
    // La Asamblea (fecha del juego): en la semana del último sábado de enero, o en la primera si ya ha pasado
    const asam = sumar(enesimo(y, 2, 6, 1), -7), sa = semanas.find(s => asam >= s.inicio && asam <= s.fin) || semanas[0];
    sa.eventos.push("asamblea"); sa.hitos.push({ tipo: "juego", texto: rellenar(y, cal.especiales.asamblea.texto) });
    semanas[0].eventos.unshift("inicio-temporada");
    semanas[11].eventos.push("semana-santa");
    if (semanas[10].eventos.indexOf("ramos") < 0) semanas[10].eventos.push("ramos");
    return {
      id: String(y), titulo: { es: `Temporada ${y}`, gl: `Tempada ${y}` }, jueves: L.jueves, salida: cal.salida, duracion_min: D.temporada.duracion_min,
      procesion: cal.procesion.map(h => ({ tipo: h.tipo, texto: rellenar(y, h.texto) })),
      epilogo: cal.epilogo.map(h => ({ tipo: h.tipo, texto: rellenar(y, h.texto) })),
      semanas
    };
  }
  // Datos del juego con la temporada del año (el motor de temporada trabaja siempre sobre d.temporada)
  const datosAnio = (D, C, y) => String(y) === String(D.temporada.id) ? D : Object.assign({}, D, { temporada: temporadaDe(D, C, y) });

  // Turnos mensuales de la segunda parte del año, con sus fechas e hitos tipificados
  function turnosDe(C, y) {
    const L = liturgicas(y);
    return C.calendario.turnos.filter(t => !t.anios || t.anios.includes(y)).map(t => {
      const desde = t.desde === "jueves+1" ? sumar(L.jueves, 1) : resolver(y, t.desde), hasta = resolver(y, t.hasta);
      return { id: t.id, nombre: t.nombre, desde, hasta, hitos: (t.hitos || []).map(h => ({ tipo: h.tipo, fecha: h.fecha ? resolver(y, h.fecha) : null, texto: rellenar(y, h.texto) })) };
    });
  }
  const hitosPlan = (C, y) => C.calendario.plan.map(h => ({ tipo: h.tipo, texto: rellenar(y, h.texto) }));

  global.ManagerCalendario = Object.freeze({ pascua, liturgicas, resolver, temporadaDe, datosAnio, turnosDe, hitosPlan, sumar, dias, fechaLarga, diaSemana, aFecha });
})(typeof window !== "undefined" ? window : globalThis);
