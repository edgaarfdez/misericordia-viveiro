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
    ob("acondicionado", 65, 500000, 500000, 8, "Acondicionamiento de la casa de hermandad", "Acondicionamento da casa da confraría"),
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
    ac("accion-social", "accion-social", null, 1, "accion-social", "Acción social", "Acción social", { costeVariable: { minCents: 5000, maxCents: 50000 }, unaAlMes: true }),
    // Cultos ordinarios con patrón documentado (ya en el Manager 2.0): fecha PREVISTA, no programa oficial. Su edición básica no añade gasto (D2): la cubre el presupuesto ordinario de cultos.
    ac("tres-gracias", "culto", 0, 1, "cultos", "Tres Gracias (primer viernes de marzo, fecha prevista)", "Tres Grazas (primeiro venres de marzo, data prevista)", { maxTemporada: 1, fechaRegla: "tresGracias", fuente: "Patrón documentado de años anteriores (Manager 2.0); fecha prevista" }),
    ac("requiem", "culto", 0, 1, "cultos", "Misa de réquiem por los cofrades difuntos (primer sábado de noviembre, fecha prevista)", "Misa de réquiem polos confrades defuntos (primeiro sábado de novembro, data prevista)", { maxTemporada: 1, fechaRegla: "requiem", fuente: "Patrón documentado de años anteriores (Manager 2.0); fecha prevista" }),
    // Captación: aprobada como concepto (fórmula de crecimiento, término de campañas, máx. 2); coste y acciones PROVISIONALES y configurables
    ac("procesion-extraordinaria", "extraordinaria", 300000, 3, "procesion-bandas", "Procesión extraordinaria del 25.º aniversario (fecha simulada)", "Procesión extraordinaria do 25.º aniversario (data simulada)", { maxTemporada: 1, requiereExtraordinaria: "aniversario-25", provisional: "extraordinaria-provisional-1" }),
    ac("campana-captacion", "campana-captacion", 20000, 2, "administracion", "Campaña de captación de cofrades", "Campaña de captación de confrades", { maxTemporada: 2, provisional: "captacion-provisional-1" })
  ] };
  // Configuración de la procesión simulada (decisión de simulación, NO medidas reales): secciones en orden de cabeza a cola y límites de separación/avance.
  const procesion = { nota: "Configuración de simulación; no son medidas reales de la procesión.", secciones: [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: 600 }, { id: "hachones", tipo: "hachones", largo: 80, cabeza: 500 }, { id: "cofrades", tipo: "cofrades", largo: 100, cabeza: 380 }, { id: "ecce-homo", tipo: "ecce-homo", largo: 40, cabeza: 250 }, { id: "clemencia", tipo: "clemencia", largo: 40, cabeza: 170 }, { id: "banda", tipo: "banda", largo: 60, cabeza: 60 }], limites: { separacionMin: 10, separacionMax: 150, avanceMax: 100 } };
  // Presupuesto ordinario anual: referencia §40 (escenario-equilibrio.json, «no garantizado»), regla PROVISIONAL y configurable.
  // Se aplica una vez al cerrar cada ejercicio. Los gastos suben un 2 % por ejercicio desde el primero (dificultad progresiva provisional).
  const ordinario = { regla: "ordinario-provisional-1", fuente: "Referencia §40 (no garantizada); parámetros de simulación",
    ingresos: [["donaciones", 180000, "Donativos del año", "Donativos do ano"], ["recaudaciones", 140000, "Colectas y recaudaciones", "Colectas e recadacións"], ["colaboradores", 90000, "Colaboradores", "Colaboradores"], ["otros", 30000, "Otros ingresos", "Outros ingresos"]],
    gastos: [["procesion-bandas", 350000, "Bandas de la procesión", "Bandas da procesión"], ["cultos", 100000, "Cultos del año", "Cultos do ano"], ["patrimonio", 120000, "Conservación ordinaria del patrimonio", "Conservación ordinaria do patrimonio"], ["administracion", 40000, "Administración", "Administración"]],
    subidaGastosBps: 200 };
  // Mantos SIMULADOS (§15: «cinco mantos simulados adquiribles», sin nombres ni precios de mantos históricos) y encargo personalizado
  // (materiales, colores, bordado, presupuesto, adelanto y plazo). Precios y plazos PROVISIONALES de simulación, configurables. Compatibles con la Clemencia.
  const contrato = { anticipoBps: 3000, reembolsoBps: 10000, reembolsoAntesBps: 10000, reembolsoDespuesBps: 0, fabricacionDias: 14 };
  const manto = (id, es, gl, cents, semanas, extra) => Object.assign({ id, name: T(es, gl), description: T("Manto simulado para el vestidor (no es un manto histórico de la Cofradía). Cambiarlo después no cuesta dinero ni acciones.", "Manto simulado para o vestidor (non é un manto histórico da Confraría). Cambialo despois non custa diñeiro nin accións."),
    category: "textil", price_cents: cents, recurring_cents: 0, requirements: { ninguno: true }, actions: 1, weeks: semanas, plazoMeses: Math.max(1, Math.round(semanas / 4)), capacity: 0, effects: [], unique: true, resalable: false, asset_id: "sin-imagen", status: "verificada",
    espacio: 1, espacioClase: "pieza", contrato, tipo: "equipo", vidaMeses: null, efectoPersiste: true, pieza: { tipo: "manto", compatibleCon: ["clemencia"] }, procedencia: { paquete: "decision-v3", clase: "simulacion_provisional", regla: "textiles-provisional-1" } }, extra || {});
  const MAT = { terciopelo: [240000, "terciopelo", "veludo"], raso: [180000, "raso", "raso"] }, COL = { negro: ["negro", "negro"], granate: ["granate", "granate"], morado: ["morado", "morado"] },
    BOR = { liso: [0, 8, "liso", "liso"], sencillo: [400000, 20, "con bordado sencillo", "con bordado sinxelo"], realce: [1100000, 40, "con bordado en realce", "con bordado en realce"] };
  const encargos = [];
  for (const [m, [pm, ms, mg]] of Object.entries(MAT)) for (const [c, [cs, cg]] of Object.entries(COL)) for (const [b, [pb, sem, bs, bg]] of Object.entries(BOR))
    encargos.push(manto("enc-manto-" + m + "-" + c + "-" + b, "Encargo: manto de " + ms + " " + cs + " " + bs, "Encargo: manto de " + mg + " " + cg + " " + bg, pm + pb, sem, { unique: false, encargo: { material: m, color: c, bordado: b } }));
  const textiles = { regla: "textiles-provisional-1", opciones: { material: MAT, color: COL, bordado: BOR }, articulos: [
    manto("manto-sim-1", "Manto liso de terciopelo negro (simulado)", "Manto liso de veludo negro (simulado)", 240000, 8),
    manto("manto-sim-2", "Manto de raso granate (simulado)", "Manto de raso granate (simulado)", 180000, 8),
    manto("manto-sim-3", "Manto de terciopelo morado con galón (simulado)", "Manto de veludo morado con galón (simulado)", 320000, 12),
    manto("manto-sim-4", "Manto de terciopelo con bordado sencillo (simulado)", "Manto de veludo con bordado sinxelo (simulado)", 640000, 20),
    manto("manto-sim-5", "Manto de terciopelo con bordado en realce (simulado)", "Manto de veludo con bordado en realce (simulado)", 1340000, 40)
  ].concat(encargos) };
  // Hitos REALES verificados para oportunidades extraordinarias (§18): solo con fuente, año y confirmación. La invitación del juego es ficticia.
  const hitosReales = { items: [{ id: "aniversario-25", anio: 2031, nombre: T("25.º aniversario de la fundación de la Cofradía (2006)", "25.º aniversario da fundación da Confraría (2006)"), fuente: "Web oficial, «La Cofradía»: la fundó en 2006 un grupo de jóvenes de Viveiro", confirmacion: "verificada" }] };
  // Requisitos estrictos PROVISIONALES y configurables (separación orientativa 5–10 temporadas)
  const extraordinaria = { regla: "extraordinaria-provisional-1", separacionTemporadas: 5, cajaMinCents: 1500000, cofradesMin: 650, organizacionMin: 55 };
  global.CONTENIDO_V3 = Object.freeze({ edificios, actividades, procesion, ordinario, textiles, hitosReales, extraordinaria });
})(typeof window !== "undefined" ? window : globalThis);
