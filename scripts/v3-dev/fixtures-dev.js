/* FIXTURES DE DESARROLLO — NO son contenido del juego ni el catálogo original (pendiente: 100 adquisiciones, 44 acontecimientos, 100 logros).
 * Sirven solo para que la versión de desarrollo pueda ejercitar compras y obras con el motor real. Cada entrada lleva marca «FIXTURE». */
window.FIXTURES_V3 = Object.freeze({
  catalogo: { version: "fixture-dev", articulos: [{ id: "manto-prueba", name: { es: "Manto de prueba (FIXTURE)", gl: "Manto de proba (FIXTURE)" }, description: { es: "Fixture de desarrollo; no es un artículo del juego.", gl: "Fixture de desenvolvemento; non é un artigo do xogo." }, category: "enseres", price_cents: 100000, recurring_cents: 2000, requirements: { ninguno: true }, actions: 1, weeks: 2, capacity: 0, effects: [], unique: false, resalable: true, asset_id: "ASSET_manto-prueba", status: "verificada", espacio: 0, contrato: { anticipoBps: 3000, reembolsoBps: 5000 } }] },
  edificios: { items: [{ id: "local", capacidad: 100, precioCents: 1000000, mantenimientoCents: 12000, semanas: 8, anticipoBps: 3000, fixture: true }] },
  actividades: { items: [{ id: "culto-prueba", tipo: "culto", costeCents: 15000, acciones: 1, categoria: "cultos", fixture: true, name: { es: "Culto de prueba (FIXTURE)", gl: "Culto de proba (FIXTURE)" } }] },
  secciones: [{ id: "cruz", tipo: "cruz-guia", largo: 0, cabeza: 600 }, { id: "hachones", tipo: "hachones", largo: 80, cabeza: 500 }, { id: "cofrades", tipo: "cofrades", largo: 100, cabeza: 380 }, { id: "ecce-homo", tipo: "ecce-homo", largo: 40, cabeza: 250 }, { id: "clemencia", tipo: "clemencia", largo: 40, cabeza: 170 }, { id: "banda", tipo: "banda", largo: 60, cabeza: 60 }],
  limites: { separacionMin: 10, separacionMax: 150, avanceMax: 100 }
});
