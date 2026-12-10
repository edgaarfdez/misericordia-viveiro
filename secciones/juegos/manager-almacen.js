/* Cofradía Manager V3 · almacenes: capacidad, ampliaciones, anexo y mantenimiento (sin DOM).
 * Modelo abstracto en plazas (unidades de almacenamiento), no metros reales. Las cifras son configuración de juego, no datos documentados de la Cofradía.
 * El antiguo trono del Ecce-Homo ocupa una plaza desde el inicio como patrimonio existente: no tiene coste de adquisición ni se vende.
 * Cada plaza ocupada es una pieza de la tienda o el trono. La capacidad total es base + ampliaciones + anexo.
 * Funciones puras: reciben el estado del almacén y devuelven datos. El cobro y las acciones los hace ManagerCarrera (fondo() y acciones). */
(function (global) {
  "use strict";
  const BASE = 12;
  const TRONO = "trono-ecce-homo-antiguo";
  const AMPLIACIONES = Object.freeze([
    Object.freeze({ id: "ampliacion-1", plazas: 6, coste: 120, acciones: 1, mantenimiento: 20 }),
    Object.freeze({ id: "ampliacion-2", plazas: 6, coste: 220, acciones: 1, mantenimiento: 35 }),
    Object.freeze({ id: "ampliacion-3", plazas: 6, coste: 360, acciones: 2, mantenimiento: 50 })
  ]);
  const ANEXO = Object.freeze({ id: "anexo", plazas: 10, coste: 260, acciones: 2, mantenimiento: 40, requiere: 1 });
  const CLAVES = Object.freeze(["nivel", "anexo", "descuidado"]);

  const estadoInicial = () => ({ nivel: 0, anexo: false, descuidado: false });
  // Estado válido: nivel entero 0..3, anexo booleano, descuidado booleano. Sin claves extra.
  function validar(x) {
    if (!x || typeof x !== "object" || Array.isArray(x)) return "almacen: no es un objeto";
    for (const k of Object.keys(x)) if (!CLAVES.includes(k)) return `almacen: campo inesperado ${k}`;
    if (!Number.isInteger(x.nivel) || x.nivel < 0 || x.nivel > AMPLIACIONES.length) return "almacen: nivel fuera de rango";
    if (typeof x.anexo !== "boolean" || typeof x.descuidado !== "boolean") return "almacen: indicadores no booleanos";
    if (x.anexo && x.nivel < ANEXO.requiere) return "almacen: anexo sin ampliación previa";
    return null;
  }
  const siguienteAmpliacion = a => AMPLIACIONES[a.nivel] || null;
  const puedeAnexo = a => !a.anexo && a.nivel >= ANEXO.requiere;
  const plazasDe = a => BASE + AMPLIACIONES.slice(0, a.nivel).reduce((s, x) => s + x.plazas, 0) + (a.anexo ? ANEXO.plazas : 0);
  // Mantenimiento anual de lo ya adquirido (base sin coste)
  const mantenimientoAnual = a => AMPLIACIONES.slice(0, a.nivel).reduce((s, x) => s + x.mantenimiento, 0) + (a.anexo ? ANEXO.mantenimiento : 0);
  // Zonas para la escena: base (siempre), ampliaciones (cada una sus plazas) y anexo. Devuelve el tramo de índices de cada zona.
  function zonas(a) {
    const z = [{ id: "base", desde: 0, hasta: BASE }]; let p = BASE;
    for (const x of AMPLIACIONES.slice(0, a.nivel)) { z.push({ id: x.id, desde: p, hasta: p + x.plazas }); p += x.plazas; }
    if (a.anexo) z.push({ id: "anexo", desde: p, hasta: p + ANEXO.plazas });
    return z;
  }
  // Plazas: índice 0 siempre es el trono; después, las piezas en orden de llegada.
  function ocupacion(a, inventario) {
    const total = plazasDe(a), piezas = (inventario || []).length;
    return { total, usadas: Math.min(total, 1 + piezas), libres: Math.max(0, total - 1 - piezas) };
  }
  const libres = (a, inventario) => ocupacion(a, inventario).libres;

  global.ManagerAlmacen = Object.freeze({
    BASE, TRONO, AMPLIACIONES, ANEXO, CLAVES, estadoInicial, validar, siguienteAmpliacion, puedeAnexo, plazasDe, mantenimientoAnual, zonas, ocupacion, libres
  });
})(typeof window !== "undefined" ? window : globalThis);
