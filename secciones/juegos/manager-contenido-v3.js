/* Cofradía Manager V3 · contenido de la CARRERA NORMAL: obras (instalaciones) y actividades. Importes en céntimos enteros.
 * ORIGEN: decisiones de simulación de Edgar del 09/12/2026 (D1 y D2). NO son datos históricos ni acuerdos reales de la Cofradía; los precios base de las obras son los de referencia de §47 y las capacidades las de §48.
 * Obras: el nivel inicial (40) ya existe (no se compra, sin plazo ni mantenimiento nuevo). Mantenimiento anual = 2 % del coste base de la instalación nueva, prorrateado desde la entrega por días.
 *   Ampliación (260): precio = solo el incremento (10.000 €); su mantenimiento total es 2 % de (almacén 30.000 + ampliación 10.000) = 800 €; como el almacén cesa al verificarla, el ÚNICO coste nuevo respecto al almacén es el 2 % del incremento (200 €).
 * Encargos de obra: 30 % al formalizar y 70 % a la entrega (D4). Plazos 8/12/16/24/32 semanas. */
(function (global) {
  "use strict";
  const T = (es, gl) => ({ es, gl }), PCT = c => Math.round(c * 2 / 100);
  const ob = (id, cap, precio, base, semanas, es, gl, extra) => Object.assign({ id, capacidad: cap, precioCents: precio, mantenimientoCents: PCT(base), semanas, anticipoBps: 3000, name: T(es, gl), baseMantenimientoCents: base, fuente: "D1 · 09/12/2026 (simulación)" }, extra || {});
  const edificios = { version: "v3-obras-2026-12-09", items: [
    ob("acondicionado", 65, 500000, 500000, 8, "Acondicionamiento de la casa de hermandad", "Acondicionamento da casa da Confraría"),
    ob("local", 100, 1500000, 1500000, 12, "Local", "Local"),
    ob("almacen", 180, 3000000, 3000000, 16, "Almacén", "Almacén"),
    ob("ampliado", 260, 1000000, 4000000, 24, "Ampliación del almacén", "Ampliación do almacén", { modo: "ampliacion", requierePrincipal: "almacen" }),
    ob("gran-almacen", 400, 6000000, 6000000, 32, "Gran almacén", "Gran almacén")
  ] };
  const ac = (id, tipo, coste, acciones, categoria, es, gl, extra) => Object.assign({ id, tipo, costeCents: coste, acciones, categoria, name: T(es, gl), fuente: "D2 · 09/12/2026 (simulación)" }, extra || {});
  const actividades = { version: "v3-actividades-2026-12-09", items: [
    ac("besapies", "besapies", 15000, 1, "cultos", "Besapiés", "Besapés", { maxTemporada: 1, requiereImagen: true }),
    ac("besamanos", "besamanos", 15000, 1, "cultos", "Besamanos", "Bicamáns", { maxTemporada: 1, requiereImagen: true }),
    ac("grupo-joven", "grupo-joven", 7500, 1, "grupo-joven", "Actividad del Grupo Joven", "Actividade do Grupo Xove", { maxTemporada: 4, unaAlMes: true }),
    ac("colaboracion-cultural", "colaboracion-cultural", 15000, 2, "cultos", "Colaboración cultural", "Colaboración cultural", { maxTemporada: 2 }),
    ac("exposicion-basica", "exposicion", 25000, 2, "patrimonio", "Exposición temporal básica", "Exposición temporal básica", { maxTemporada: 1, requierePiezas: true, capacidadMinima: 65 }),
    ac("accion-social", "accion-social", null, 1, "accion-social", "Acción social", "Acción social", { costeVariable: { minCents: 5000, maxCents: 50000 }, unaAlMes: true })
  ] };
  // Configuración de la procesión simulada (decisión de simulación, NO medidas reales): secciones en orden de cabeza a cola y límites de separación/avance.
  const procesion = { nota: "Configuración de simulación; no son medidas reales de la procesión.", secciones: [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: 600 }, { id: "hachones", tipo: "hachones", largo: 80, cabeza: 500 }, { id: "cofrades", tipo: "cofrades", largo: 100, cabeza: 380 }, { id: "ecce-homo", tipo: "ecce-homo", largo: 40, cabeza: 250 }, { id: "clemencia", tipo: "clemencia", largo: 40, cabeza: 170 }, { id: "banda", tipo: "banda", largo: 60, cabeza: 60 }], limites: { separacionMin: 10, separacionMax: 150, avanceMax: 100 } };
  global.CONTENIDO_V3 = Object.freeze({ edificios, actividades, procesion });
})(typeof window !== "undefined" ? window : globalThis);
