/* Cofradía Manager V3 · migración de partidas del Manager 2.0 a una carrera V3 jugable. Sin DOM.
 * ManagerGuardado.importar conserva el original y deja un estado migrado (fondos en céntimos con la política explícita; el estado 2.0 completo queda en «activo»).
 * Aquí se construye, a partir de ese estado migrado, una carrera V3 NUEVA y aparte: no se reescribe nada del guardado 2.0 ni del migrado.
 * Qué se traslada (hechos del guardado 2.0): hermanos, semilla, año y dinero total de los fondos (convertido con la política). Qué NO se traslada (no hay equivalente verificado):
 * indicadores 0–100, patrimonio, historial, logros, bandeja. Esos datos siguen consultables en «activo». Cuota inicial (20 €) y confianza (60) son valores de simulación por defecto, no datos del guardado.
 * Los cinco fondos 2.0 se suman en la «caja» de V3 (el desglose queda en la nota de migración). Decisión de simulación del 09/12/2026 (autorización 21:24). */
(function (global) {
  "use strict";
  const ENT = n => Number.isSafeInteger(n);
  const esObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const POLITICA = Object.freeze({ id: "eur-100-por-unidad", centimosPorUnidad: 10000 });   // 1 unidad del motor 2.0 = 100 € (docs/PRECIOS_EUROS del paquete EUR: «100 euros por antigua unidad»)
  function viable(origen) { const m = origen && Array.isArray(origen.migraciones) ? origen.migraciones[0] : null, c = origen && origen.activo; if (!m || m.id !== "legado-a-v3" || !esObj(c) || !esObj(c.hermandad) || !ENT(c.hermandad.hermanos) || c.hermandad.hermanos < 1 || !ENT(c.anio)) return { ok: false, codigo: "origen_no_migrable" }; return { ok: true }; }
  function construir(origen, o) {
    const v = viable(origen); if (!v.ok) return v; const X = o.X, c = origen.activo, m = origen.migraciones[0], paso = o.paso;
    const caja = Object.values(m.fondosCentimos).reduce((s, x) => s + x, 0); if (!ENT(caja) || caja < 0) return { ok: false, codigo: "fondos_invalidos" };
    const anio = ["post", "fin", "final"].includes(c.etapa) || c.final ? c.anio + 1 : c.anio, fe = global.ManagerCalendario.liturgicas(anio);
    let e = X.estadoNuevo({ careerId: "migrada-" + m.huellaOrigen, gameDate: anio + "-02-01", semilla: c.semilla, catalogoVersion: o.catalogoVersion, fondos: { caja } });
    e.migraciones = [Object.assign({}, m, { id: "legado-a-carrera-v3", origenMigrado: origen.careerId, desgloseFondos: Object.assign({}, m.fondosCentimos), temporadaOrigen: c.anio, esquemaDestino: 3, politicaUnidad: "1 unidad del motor 2.0 = 100 €", aviso: "Carrera V3 nueva a partir de un guardado 2.0: se trasladan hermanos, semilla, año y dinero total; el resto sigue consultable en «activo». Cuota inicial y confianza son valores de simulación." })];
    e.activo = c; e = X.sellar(e);
    const INI = { recorrido: o.recorrido, secciones: o.secciones, limites: o.limites, jornada: fe.jueves, inicio: { fecha: fe.jueves, minuto: 1260 } };
    for (const [tp, cg] of [["iniciar-reloj", {}], ["iniciar-patrimonio", {}], ["iniciar-instalaciones", { reservaInicial: 25 }], ["iniciar-eventos", {}], ["iniciar-agenda", {}], ["iniciar-reputacion", { dificultad: "normal" }], ["establecer-poblacion", { total: c.hermandad.hermanos }], ["establecer-cuota-inicial", { cuota: 2000 }], ["establecer-confianza", { valor: 60 }], ["iniciar-procesion", INI], ["cobrar-cuotas", { conceptoEs: "Cuotas del ejercicio 1 (inicio de la carrera migrada)", conceptoGl: "Cotas do exercicio 1 (inicio da carreira migrada)" }]]) e = paso(e, tp, cg);
    return { ok: true, estado: e, resumen: { hermanos: c.hermandad.hermanos, cajaCentimos: caja, fecha: anio + "-02-01", temporadaOrigen: c.anio } };
  }
  global.ManagerMigracion = Object.freeze({ POLITICA, viable, construir });
})(typeof window !== "undefined" ? window : globalThis);
