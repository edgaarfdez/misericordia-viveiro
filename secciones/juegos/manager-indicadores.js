/* Cofradía Manager V3 · indicadores de preparación DERIVADOS (D5, 09/12/2026). Sin DOM y sin estado propio: se calculan siempre desde el inventario, por lo que cargar, renderizar o repetir nunca reaplica un beneficio.
 * Mapa con los sistemas existentes (no se crean cinco indicadores nuevos si hay equivalente):
 *   coordinacion → reputación · organización · coordinación (INTEGRADO: alimenta ese componente de la rúbrica candidata)
 *   convivencia  → cofrades.confianza existe, pero NO se suma a ella para no alterar la fórmula de crecimiento: se muestra aparte (equivalente solo informativo)
 *   memoria, seguridad, comunicacion → indicadores nuevos imprescindibles; valor inicial de simulación 50/100 configurable (ctx.config.indicadorBase); no es una medición real.
 * Efecto de una adquisición: solo tras recibirla y mientras esté activa (servicio temporal: hasta su caducidad, salvo formación/documentación); tope documentado +12 por indicador. La reputación conserva sus cuatro dimensiones. */
(function (global) {
  "use strict";
  const ENT = n => Number.isSafeInteger(n);
  const IDS = Object.freeze(["memoria", "coordinacion", "seguridad", "comunicacion", "convivencia"]);
  const MAPA = Object.freeze({ coordinacion: { existente: "reputacion.organizacion.coordinacion", integrado: true }, convivencia: { existente: "cofrades.confianza", integrado: false }, memoria: { existente: null, integrado: false }, seguridad: { existente: null, integrado: false }, comunicacion: { existente: null, integrado: false } });
  const TOPE = 12, BASE = 50;
  const activa = (b, hoy) => b.caduca === null || b.caduca === undefined || hoy < b.caduca || b.efectoPersiste === true;
  function calcular(e, ctx) {
    const cat = ctx && ctx.catalogo && Array.isArray(ctx.catalogo.articulos) ? ctx.catalogo.articulos : [], hoy = e.calendario.gameDate, base = ctx && ctx.config && ENT(ctx.config.indicadorBase) ? ctx.config.indicadorBase : BASE, out = {};
    for (const id of IDS) out[id] = { base, bruto: 0, bonus: 0, valor: base, fuentes: [], caducados: [] };
    for (const b of e.inventario) { if (typeof b.articuloId !== "string") continue; const a = cat.find(x => x.id === b.articuloId); if (!a || !Array.isArray(a.effects)) continue; const vivo = activa(b, hoy);
      for (const ef of a.effects) { if (!out[ef.indicador] || !ENT(ef.valor)) continue; (vivo ? out[ef.indicador].fuentes : out[ef.indicador].caducados).push({ articuloId: a.id, valor: ef.valor }); if (vivo) out[ef.indicador].bruto += ef.valor; } }
    const ev = e.eventos && e.eventos.indicadores && typeof e.eventos.indicadores === "object" ? e.eventos.indicadores : {};   // D7: efecto de decisiones de acontecimientos, guardado una sola vez al decidir
    for (const id of IDS) if (ENT(ev[id]) && ev[id] !== 0) { out[id].bruto += ev[id]; out[id].fuentes.push({ evento: true, valor: ev[id] }); }
    for (const id of IDS) { const o = out[id]; o.bonus = Math.min(TOPE, o.bruto); o.valor = Math.max(0, Math.min(100, base + o.bonus)); }
    return out;
  }
  global.ManagerIndicadores = Object.freeze({ IDS, MAPA, TOPE, BASE, calcular, activa });
})(typeof window !== "undefined" ? window : globalThis);
