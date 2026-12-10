/* Cofradía Manager V3 · reloj (CMV3-09-A). Sin DOM. Único módulo que cambia calendario.gameDate (propietario «calendario»; repone «acciones» como «planificador»).
 * Fecha local del juego (gregoriano, UTC puro: independiente del reloj real). Avance = intervalo semiabierto (anterior, nueva]; se procesa día a día en orden fecha/tipo/id.
 * Reposición: al cruzar el comienzo de una semana (lunes) una sola vez, fijando las acciones al máximo semanal (sin acumulación; no hay reposición por día/hora, tampoco en Semana Santa).
 * Cola de vencimientos: entregas pendientes, fin de restauración y de fase del tercer paso, retornos de préstamo y de cesión. El reloj NO ejecuta cobros, entregas ni pagos (son de sus módulos):
 * se detiene en el primer instante con vencimientos y devuelve fecha exacta y cola restante, de modo que avanzar 4 semanas equivale a 4×1 hasta esa parada.
 * Cierre anual: al pasar del 31 de diciembre se toma UNA vez la instantánea del año (marcador por año) antes de que otros módulos reinicien contadores; no mueve dinero.
 * Sin final automático en 2031 ni 2126. Datos ausentes (cierre de ejercicio de cofrades, decisiones del kit 10, programa futuro) no se simulan. */
(function (global) {
  "use strict";
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n), copia = x => JSON.parse(JSON.stringify(x));
  const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/, ACCIONES_SEMANA = 5, MAX_DIAS = 366, MAX_COLA = 10;
  const MENSAJES = Object.freeze({
    reloj_no_iniciado: { es: "El reloj aún no está iniciado.", gl: "O reloxo aínda non está iniciado." },
    reloj_iniciado: { es: "El reloj ya está iniciado.", gl: "O reloxo xa está iniciado." },
    avance_invalido: { es: "Avance no válido.", gl: "Avance non válido." },
    fecha_no_posterior: { es: "La fecha debe ser posterior a la actual.", gl: "A data debe ser posterior á actual." },
    avance_excesivo: { es: "El avance supera el máximo permitido por operación.", gl: "O avance supera o máximo permitido por operación." },
    sin_vencimientos: { es: "No hay vencimientos programados hasta los que avanzar.", gl: "Non hai vencementos programados cara os que avanzar." },
    acciones_invalidas: { es: "El valor de acciones no es válido.", gl: "O valor de accións non é válido." }
  });
  const no = c => ({ codigo: c, mensaje: MENSAJES[c].es });
  const fecha = ms => new Date(ms).toISOString().slice(0, 10);
  const ms = f => { const [y, m, d] = f.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  const real = f => typeof f === "string" && RE_FECHA.test(f) && fecha(ms(f)) === f;
  const sumarDias = (f, n) => fecha(ms(f) + n * 86400000);
  const diaSemana = f => new Date(ms(f)).getUTCDay();         // 0 domingo … 6 sábado
  const lunesDe = f => sumarDias(f, -((diaSemana(f) + 6) % 7));
  const anio = f => Number(f.slice(0, 4));
  const rel = e => e.calendario.reloj;
  const accMax = ctx => (ctx && ctx.config && ENT(ctx.config.accionesSemana) && ctx.config.accionesSemana > 0 ? ctx.config.accionesSemana : ACCIONES_SEMANA);
  const ORDEN = Object.freeze(["entrega", "restauracion", "tercer-paso", "retorno-prestamo", "retorno-cesion", "evento-diferido", "obra", "cuota-prestamo"]);
  // Cola de vencimientos con fecha (lectura pura); ordenada por fecha, tipo e id
  function vencimientos(e) {
    const v = [], T = e.tienda, P = e.patrimonio;
    if (esObj(T) && esObj(T.pedidos)) for (const [id, p] of Object.entries(T.pedidos)) if (p.estado === "pendiente" && real(p.fechaEntrega)) v.push({ fecha: p.fechaEntrega, tipo: "entrega", id });
    if (esObj(P)) {
      for (const [id, r] of Object.entries(P.restauraciones || {})) if (r.estado === "en-curso" && real(r.fin)) v.push({ fecha: r.fin, tipo: "restauracion", id });
      if (P.tercerPaso && esObj(P.tercerPaso.fases)) for (const [id, f] of Object.entries(P.tercerPaso.fases)) if (f.estado === "en-curso" && real(f.fin)) v.push({ fecha: f.fin, tipo: "tercer-paso", id });
      for (const [id, p] of Object.entries(P.prestamos || {})) if (real(p.retorno)) v.push({ fecha: p.retorno, tipo: "retorno-prestamo", id });
      for (const [id, d] of Object.entries(P.donaciones || {})) if (d.estado === "cesion" && d.cesion && real(d.cesion.retorno)) v.push({ fecha: d.cesion.retorno, tipo: "retorno-cesion", id });
    }
    if (esObj(e.economia) && esObj(e.economia.prestamos)) for (const [id, l] of Object.entries(e.economia.prestamos)) { const c = l.calendario && l.calendario[l.pagadas]; if (c && real(c.fecha)) v.push({ fecha: c.fecha, tipo: "cuota-prestamo", id: id + "#" + c.cuota }); }   // solo contratos con calendario fechado (nuevos); los antiguos no se recalculan
    if (esObj(e.instalaciones) && esObj(e.instalaciones.obras)) for (const [id, o] of Object.entries(e.instalaciones.obras)) if (o.estado === "en-obra" && real(o.fechaFin)) v.push({ fecha: o.fechaFin, tipo: "obra", id });
    if (esObj(e.eventos) && esObj(e.eventos.pendientes)) for (const [id, p] of Object.entries(e.eventos.pendientes)) if (p.estado === "pendiente" && real(p.fechaAplicar)) v.push({ fecha: p.fechaAplicar, tipo: "evento-diferido", id });
    return v.sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : ORDEN.indexOf(a.tipo) - ORDEN.indexOf(b.tipo) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  // Fecha destino (sin aplicar paradas) según el modo
  function destino(e, c) {
    const hoy = e.calendario.gameDate;
    if (!esObj(c)) return { error: "avance_invalido" };
    let d;
    if (c.modo === "dias" || c.modo === "semanas") { if (!ENT(c.n) || c.n < 1) return { error: "avance_invalido" }; d = sumarDias(hoy, c.modo === "dias" ? c.n : c.n * 7); }
    else if (c.modo === "fecha") { if (!real(c.fecha)) return { error: "avance_invalido" }; d = c.fecha; }
    else if (c.modo === "vencimiento") { const sig = vencimientos(e).find(x => x.fecha > hoy); if (!sig) return { error: "sin_vencimientos" }; d = sig.fecha; }
    else return { error: "avance_invalido" };
    if (d <= hoy) return { error: "fecha_no_posterior" };
    if ((ms(d) - ms(hoy)) / 86400000 > MAX_DIAS) return { error: "avance_excesivo" };
    return { destino: d };
  }
  const COMANDOS = {
    "iniciar-reloj": { propietario: ["calendario", "planificador"], escribe: ["calendario", "acciones"],
      validar: e => (rel(e) ? no("reloj_iniciado") : null),
      calcular: (b, c, api, ctx) => { const hoy = b.calendario.gameDate; b.calendario.reloj = { v: 1, inicio: hoy, semana: lunesDe(hoy), cierres: {} }; if (!ENT(b.acciones.disponibles)) b.acciones.disponibles = accMax(ctx);
        return { cambios: { calendario: b.calendario, acciones: b.acciones }, resultado: { semana: b.calendario.reloj.semana } }; } },
    "avanzar-calendario": { propietario: ["calendario", "planificador"], escribe: ["calendario", "acciones"],
      validar: (e, c) => { if (!rel(e)) return no("reloj_no_iniciado"); if (!ENT(e.acciones.disponibles)) return no("acciones_invalidas"); const d = destino(e, c); return d.error ? no(d.error) : null; },
      calcular: (b, c, api, ctx) => { const colaIni = vencimientos(b), hoy = b.calendario.gameDate, meta = destino(b, c).destino, R = b.calendario.reloj, max = accMax(ctx);
        let dia = hoy, parada = null, repuestas = 0; const cierres = [];
        while (dia < meta) {
          dia = sumarDias(dia, 1);
          if (dia.slice(5) === "01-01") { const y = String(anio(dia) - 1); if (!R.cierres[y]) { R.cierres[y] = { fecha: sumarDias(dia, -1), fondos: copia(b.libro.fondos), revision: b.revision }; cierres.push(Number(y)); } }
          if (diaSemana(dia) === 1 && R.semana !== dia) { R.semana = dia; b.acciones.disponibles = max; repuestas++; }
          const aqui = colaIni.filter(x => x.fecha === dia);
          if (aqui.length) { parada = { fecha: dia, tipo: aqui[0].tipo, id: aqui[0].id, total: aqui.length }; break; }
        }
        if (cierres.includes(2031) && b.calendario.agenda && b.calendario.agenda.documental && !b.calendario.agenda.documental.archivado) { b.calendario.agenda.documental.archivado = true; b.calendario.agenda.documental.fechaArchivo = "2032-01-01"; }   // el proyecto documental termina al pasar 2031
        b.calendario.gameDate = dia;
        const resto = colaIni.filter(x => x.fecha > dia), vencidos = colaIni.filter(x => x.fecha <= dia).length;
        return { cambios: { calendario: b.calendario, acciones: b.acciones }, resultado: { desde: hoy, hasta: dia, solicitado: meta, parado: parada, repuestas, cierres, vencidos, cola: resto.slice(0, MAX_COLA), colaTotal: resto.length } }; } }
  };
  function problemas(e) {
    const err = [], R = rel(e); if (!R) return err; const hoy = e.calendario.gameDate;
    if (!esObj(R) || R.v !== 1 || !real(R.inicio) || !real(R.semana) || !esObj(R.cierres)) return ["reloj"];
    if (R.inicio > hoy) err.push("el reloj empieza después de la fecha actual"); if (R.semana !== lunesDe(hoy)) err.push("el marcador de semana no es el lunes de la fecha actual");
    for (let y = anio(R.inicio); y < anio(hoy); y++) { const c = R.cierres[String(y)]; if (!c || !real(c.fecha) || c.fecha !== y + "-12-31" || !esObj(c.fondos)) err.push("falta o es inválido el cierre de " + y); }
    for (const y of Object.keys(R.cierres)) if (!(Number(y) < anio(hoy))) err.push("cierre de un año aún no terminado " + y);
    if (!ENT(e.acciones.disponibles) || e.acciones.disponibles < 0) err.push("acciones"); return err;
  }
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerPatrimonio ? global.ManagerPatrimonio.REGISTRO : {}, COMANDOS));
  global.ManagerReloj = Object.freeze({ ACCIONES_SEMANA, MAX_DIAS, MENSAJES, COMANDOS: Object.freeze(COMANDOS), REGISTRO, vencimientos, destino, sumarDias, lunesDe, diaSemana, problemas });
})(typeof window !== "undefined" ? window : globalThis);
