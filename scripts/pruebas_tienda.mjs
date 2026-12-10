#!/usr/bin/env node
// Pruebas CMV3-05 · tienda y catálogo (T05-01..03 + regresiones). Uso: node scripts/pruebas_tienda.mjs
// Los artículos de estas pruebas son FIXTURES inventados para ejercitar el motor; no son el catálogo original ni se publican.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, E = ctx0.ManagerEconomia, T = ctx0.ManagerTienda, GU = ctx0.ManagerGuardado;
const copia = x => JSON.parse(JSON.stringify(x));
const DATOS = join(BASE, "scripts/datos-prueba/tienda");
const refs = JSON.parse(readFileSync(join(DATOS, "catalogo-referencias.json"), "utf8")), distrib = JSON.parse(readFileSync(join(DATOS, "distribucion-catalogo.json"), "utf8"));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-tie-" + String(++n).padStart(6, "0"); })();
const REG = T.REGISTRO, CB = { conceptoEs: "Compra", conceptoGl: "Compra GL" };
const art = (id, o) => Object.assign({ id, name: { es: "Artículo " + id, gl: "Artigo " + id }, description: { es: "Fixture", gl: "Fixture" }, category: "enseres", price_cents: 100000, recurring_cents: 2000, requirements: { ninguno: true },
  actions: 1, weeks: 2, capacity: 0, effects: [], unique: false, resalable: true, asset_id: "ASSET_" + id, status: "verificada", espacio: 0, contrato: { anticipoBps: 3000, reembolsoBps: 5000 } }, o || {});
const cat = (arts, version) => ({ version: version || "cat-v1", articulos: arts });
const nuevo = (caja, acc) => { let e = X.estadoNuevo({ careerId: "carrera-tie-01", gameDate: "2027-02-01", semilla: 3, catalogoVersion: "prueba-tie", fondos: { caja: caja === undefined ? 1000000 : caja } }); e.acciones = { disponibles: acc === undefined ? 5 : acc }; return X.sellar(e); };
const conFecha = (e, f) => { const s = copia(e); s.calendario.gameDate = f; return X.sellar(s); };   // el reloj es del kit 09: aquí solo se simula su resultado
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c);
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
const compra = (e, id, aid, c, extra) => { e = bien(e, "cotizar-articulo", Object.assign({ id, articuloId: aid }, extra || {}), c); return bien(e, "confirmar-compra", Object.assign({ cotizacionId: id }, CB), c); };
const llega = (e, id, c) => bien(conFecha(e, T.sumarDias(e.calendario.gameDate, 60)), "entregar-pedido", Object.assign({ id }, CB), c);

prueba("TIE-A01", "T05-01 Caja libre menor que el precio: comprar se rechaza sin cambiar caja, acciones, pedidos ni compromisos", () => {
  const c = { catalogo: cat([art("manto-prueba", { price_cents: 500000 })]) }; let e = bien(nuevo(300000), "cotizar-articulo", { id: "cot-uno", articuloId: "manto-prueba" }, c);
  const r = mal(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), "caja_libre_insuficiente", c); ok(r.estado.libro.fondos.caja === 300000 && r.estado.acciones.disponibles === 5 && r.estado.encargos.length === 0 && Object.keys(r.estado.economia.compromisos || {}).length === 0, "nada cambió");
  ok(e.tienda.cotizaciones["cot-uno"].estado === "abierta" && Object.keys(e.tienda.pedidos).length === 0, "la cotización sigue abierta");
  mal(nuevo(1000000, 0), "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), "no_existe", c);
  const sinAcc = bien(nuevo(1000000, 0), "cotizar-articulo", { id: "cot-uno", articuloId: "manto-prueba" }, c); mal(sinAcc, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), "acciones_insuficientes", c);
  ok(r.mensaje && T.mensaje("caja_libre_insuficiente", "gl") !== T.mensaje("caja_libre_insuficiente", "es"), "ES/GL");
});

prueba("TIE-A02", "T05-02 Artículo único adquirido: repetir el comando o doble clic deja un pedido y un cargo", () => {
  const c = { catalogo: cat([art("unico-prueba", { unique: true, price_cents: 200000 })]) }; let e = bien(nuevo(), "cotizar-articulo", { id: "cot-uno", articuloId: "unico-prueba" }, c);
  const k = cmd(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB)), a = X.ejecutar(e, k, REG, c), b = X.ejecutar(a.estado, k, REG, c); ok(a.ok && b.repetida === true && JSON.stringify(b.estado) === JSON.stringify(a.estado), "doble clic con la misma operación");
  const caja = a.estado.libro.fondos.caja; ok(caja === 1000000 - 60000 && Object.keys(a.estado.tienda.pedidos).length === 1, "un cargo (anticipo 30 %) y un pedido");
  mal(a.estado, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), "cotizacion_usada", c);   // otra operación sobre la misma cotización
  mal(a.estado, "cotizar-articulo", { id: "cot-dos", articuloId: "unico-prueba" }, "ya_adquirido", c);   // pedido pendiente
  const s = llega(a.estado, "cot-uno", c); ok(s.tienda.adquiridos["unico-prueba"] === 1, "adquirido"); mal(s, "cotizar-articulo", { id: "cot-tres", articuloId: "unico-prueba" }, "ya_adquirido", c);
  ok(s.libro.fondos.caja === 1000000 - 200000 && E.conciliar(s).ok && X.validarEstado(s).length === 0, "pagado una vez");
  const r = X.ejecutar(s, cmd(s, "entregar-pedido", Object.assign({ id: "cot-uno" }, CB)), REG, c); ok(!r.ok && r.codigo === "estado_pedido", "no se entrega dos veces");
  const rep = cmd(s, "entregar-pedido", Object.assign({ id: "cot-uno" }, CB)); ok(s.inventario.length === 1, "un solo bien");
});

prueba("TIE-A03", "T05-03 Referencia con plazo null (y las 10 referencias parciales): bloqueadas por información incompleta; el catálogo no se declara completo", () => {
  const completa = art("x-completo"); const sinPlazo = art("x-sin-plazo", { weeks: null });
  ok(T.faltantes(sinPlazo).includes("weeks") && !T.ofertable(sinPlazo).ok && T.ofertable(completa).ok, "faltantes");
  const c = { catalogo: cat([sinPlazo, completa]) }; const r = mal(nuevo(), "cotizar-articulo", { id: "cot-uno", articuloId: "x-sin-plazo" }, "articulo_no_ofertable", c); ok(r.mensaje.length > 5, "mensaje");
  ok(T.bloqueos(nuevo(), sinPlazo, c)[0].faltan.includes("weeks"), "la ficha indica la causa exacta (weeks)");
  const cr = { catalogo: cat(refs.references) }; for (const r of refs.references) { ok(!T.ofertable(r).ok, r.id + " no debe ofrecerse"); mal(nuevo(), "cotizar-articulo", { id: "cot-ref", articuloId: r.id.toLowerCase().replace(/^ref_/, "ref-") }, "no_existe", cr); }
  const idsOk = refs.references.map(r => r.id); ok(new Set(idsOk).size === 10 && idsOk.every(i => /^REF_/.test(i)), "ids REF_ únicos");
  const esperados = { "REF_casa-reformada": 500000, "REF_local": 1500000, "REF_almacen": 3000000, "REF_ampliacion": 1000000, "REF_taller": 1200000, "REF_museo": 4000000, "REF_gran-almacen": 6000000, "REF_ampliacion-museo": 2000000, "REF_centro-integral": 10000000, "REF_tercer-paso": 4500000 };
  for (const r of refs.references) ok(r.price_cents === esperados[r.id], "precio de referencia §47 " + r.id);
  const est = T.estadoCatalogo(cat(refs.references), distrib); ok(est.completo === false && est.completos === 0 && est.parciales === 10 && est.esperado === 100, JSON.stringify(est));
  ok(distrib.reduce((s, d) => s + d.expected_count, 0) === 100 && distrib.length === 9 && distrib.every(d => d.recovered_original_count === 0), "15+12+12+12+10+15+8+10+6 = 100 esperadas, 0 recuperadas");
  ok(T.estadoCatalogo(cat([completa]), distrib).completo === false, "un catálogo parcial nunca es completo");
  const noHab = art("x-deshab", { enabled: false }), noVer = art("x-nover", { status: "referencia_parcial" }); ok(!T.ofertable(noHab).ok && !T.ofertable(noVer).ok, "deshabilitado o sin verificar no se ofrece");
  ok(T.faltantes(art("x-gratis", { price_cents: 0 })).includes("price_cents") && T.faltantes(art("x-cero", { actions: 4 })).includes("actions") && T.faltantes(art("x-esp", { espacio: null })).includes("espacio"), "0 € no es desconocido ni se admite; acciones 0–3; espacio obligatorio");
  const sinContrato = art("x-sin-contrato"); delete sinContrato.contrato; mal(nuevo(), "cotizar-articulo", { id: "cot-uno", articuloId: "x-sin-contrato" }, "contrato_desconocido", { catalogo: cat([sinContrato]) });
});

prueba("TIE-A04", "Requisitos como datos: all/any/nivel/cantidad/activo/capacidad/cofrades, tri-estado y sin eval", () => {
  const e0 = nuevo(), ctxR = {}; const c = { nivel: 3, cantidades: { manto: 1 }, recibidos: new Set(["manto"]), capacidad: { almacen: 10 }, cofrades: 300 };
  const ev = r => T.evaluar(r, c); ok(ev({ nivel: 3 }) === true && ev({ nivel: 4 }) === false && ev({ cantidad: { articulo: "manto", min: 1 } }) === true && ev({ activo: "manto" }) === true && ev({ activo: "otro" }) === false, "hojas");
  ok(ev({ capacidad: { tipo: "almacen", min: 11 } }) === false && ev({ cofrades: { min: 300 } }) === true && ev({ all: [{ nivel: 1 }, { activo: "manto" }] }) === true && ev({ any: [{ nivel: 9 }, { cofrades: { min: 1 } }] }) === true && ev({ all: [{ nivel: 1 }, { nivel: 9 }] }) === false, "compuestos");
  const u = { nivel: null, cantidades: {}, recibidos: new Set(), capacidad: undefined, cofrades: null }; ok(T.evaluar({ nivel: 1 }, u) === null && T.evaluar({ all: [{ nivel: 1 }, { cofrades: { min: 1 } }] }, u) === null && T.evaluar({ all: [{ activo: "x" }, { nivel: 1 }] }, u) === false && T.evaluar({ any: [{ nivel: 1 }, { activo: "x" }] }, u) === null, "desconocido no es cumplido");
  for (const mala of [{ eval: "1+1" }, { nivel: -1 }, { all: [] }, { all: [{ nivel: 1 }], any: [] }, "nivel", { nivel: "3" }, { cantidad: { articulo: "x", min: 0 } }, { all: [{ all: [{ all: [{ all: [{ all: [{ all: [{ all: [{ nivel: 1 }] }] }] }] }] }] }] }]) ok(!T.requisitoValido(mala), "no válida " + JSON.stringify(mala).slice(0, 40));
  const a = art("req-nivel", { requirements: { all: [{ nivel: 2 }, { cofrades: { min: 100 } }] } }), cx = { catalogo: cat([a]) };
  const r1 = mal(e0, "cotizar-articulo", { id: "cot-uno", articuloId: "req-nivel" }, "requisito_desconocido", cx);   // sin nivel ni población conocidos
  let e = copia(e0); e.progresion = { nivel: 1 }; e.cofrades = { v: 1, total: 300, grupos: {}, cuota: { vigente: null, proxima: null, efectivaDesde: null, ultimoCobrado: null }, ejercicio: 1, confianza: null, residuo: "0", contadores: { altas: {}, bajas: {}, actividades: [], campanas: [] }, asignaciones: {}, cobros: {}, historial: [] }; e = X.sellar(e);
  mal(e, "cotizar-articulo", { id: "cot-uno", articuloId: "req-nivel" }, "requisito_no_cumplido", cx); e = copia(e); e.progresion = { nivel: 2 }; e = X.sellar(e); bien(e, "cotizar-articulo", { id: "cot-uno", articuloId: "req-nivel" }, cx);
  const dep = art("req-activo", { requirements: { activo: "base-uno" } }); mal(e, "cotizar-articulo", { id: "cot-dos", articuloId: "req-activo" }, "requisito_no_cumplido", { catalogo: cat([dep, art("base-uno")]) });
  const src = readFileSync(join(BASE, "secciones/juegos/manager-tienda.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""); ok(!/\beval\b|new Function|Function\(/.test(src), "sin eval ni Function");
});

prueba("TIE-A05", "Flujo: cotización congelada con vencimiento, oferta, pedido (anticipo, compromiso, acciones), entrega por fecha y mismo resultado con avance rápido o semanal", () => {
  const a = art("tabla-prueba", { price_cents: 100000, weeks: 3, actions: 2 }), c = { catalogo: cat([a]) }; let e = bien(nuevo(), "publicar-oferta", { id: "oferta-uno", articuloId: "tabla-prueba", descuentoBps: 1000, venceEl: "2027-02-15" }, c);
  mal(e, "publicar-oferta", { id: "oferta-dos", articuloId: "tabla-prueba", descuentoBps: 1501, venceEl: "2027-02-15" }, "descuento_fuera_de_rango", c); mal(e, "publicar-oferta", { id: "oferta-dos", articuloId: "tabla-prueba", descuentoBps: 499, venceEl: "2027-02-15" }, "descuento_fuera_de_rango", c);
  mal(e, "publicar-oferta", { id: "oferta-uno", articuloId: "tabla-prueba", descuentoBps: 1000, venceEl: "2027-02-15" }, "ya_existe", c); mal(e, "publicar-oferta", { id: "oferta-dos", articuloId: "tabla-prueba", descuentoBps: 1000, venceEl: "2027-01-01" }, "carga_invalida", c);
  const r = run(e, "cotizar-articulo", { id: "cot-uno", articuloId: "tabla-prueba", ofertaId: "oferta-uno" }, c); ok(r.ok && r.resultado.precio === 90000 && r.resultado.vence === "2027-02-08", JSON.stringify(r.resultado)); e = r.estado;
  mal(e, "cotizar-articulo", { id: "cot-dos", articuloId: "tabla-prueba", ofertaId: "inexistente" }, "oferta_invalida", c);
  // la cotización queda congelada aunque el catálogo cambie de precio… pero NO si cambia la versión
  const c2 = { catalogo: cat([art("tabla-prueba", { price_cents: 1 })], "cat-v2") }; mal(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), "cotizacion_obsoleta", c2);
  const tarde = conFecha(e, "2027-02-09"); mal(tarde, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), "cotizacion_caducada", c); const noOf = conFecha(bien(nuevo(), "publicar-oferta", { id: "oferta-uno", articuloId: "tabla-prueba", descuentoBps: 1000, venceEl: "2027-02-15" }, c), "2027-02-16"); mal(noOf, "cotizar-articulo", { id: "cot-uno", articuloId: "tabla-prueba", ofertaId: "oferta-uno" }, "oferta_invalida", c);
  const p = bien(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), c); const enc = p.encargos[0];
  ok(p.libro.fondos.caja === 1000000 - 27000 && p.acciones.disponibles === 3 && enc.estado === "firmado" && enc.precio === 90000 && enc.restante === 63000 && p.economia.compromisos["cot-uno"].importe === 63000, "anticipo 30 % de 900 €, compromiso 630 €, 2 acciones");
  ok(p.tienda.pedidos["cot-uno"].fechaEntrega === "2027-02-22" && p.inventario.length === 0, "entrega a las 3 semanas y sin inventario hasta recibir");
  mal(p, "entregar-pedido", Object.assign({ id: "cot-uno" }, CB), "entrega_no_vencida", c); mal(conFecha(p, "2027-02-21"), "entregar-pedido", Object.assign({ id: "cot-uno" }, CB), "entrega_no_vencida", c);
  const rapido = bien(conFecha(p, "2027-04-01"), "entregar-pedido", Object.assign({ id: "cot-uno" }, CB), c), exacto = bien(conFecha(p, "2027-02-22"), "entregar-pedido", Object.assign({ id: "cot-uno" }, CB), c);
  const norm = s => { const x = copia(s); x.calendario.gameDate = "-"; x.revision = 0; x.operaciones = {}; x.libro.movimientos.forEach(m => { delete m.fecha; delete m.operationId; delete m.id; }); delete x.checksum; return JSON.stringify(x); };
  ok(norm(rapido) === norm(exacto), "avance rápido y semanal: misma transición");   // salvo la fecha y los marcadores de operación
  ok(rapido.inventario[0].articuloId === "tabla-prueba" && rapido.inventario[0].costePagado === 90000 && rapido.libro.fondos.caja === 1000000 - 90000 && Object.keys(rapido.economia.compromisos).length === 0, "inventario recibido, pagado 900 € una vez");
  ok(X.validarEstado(rapido).length === 0 && E.conciliar(rapido).ok, "estado válido");
});

prueba("TIE-A06", "Cancelación: reembolso según la cláusula, espacio y compromiso liberados, el único puede volver a cotizarse", () => {
  const a = art("unico-cancel", { unique: true, price_cents: 100000 }), c = { catalogo: cat([a]) }; let e = compra(nuevo(), "cot-uno", "unico-cancel", c); ok(e.libro.fondos.caja === 970000, "anticipo 300 €");
  const s = bien(e, "cancelar-compra", Object.assign({ id: "cot-uno" }, CB), c); ok(s.libro.fondos.caja === 970000 + 15000 && s.tienda.pedidos["cot-uno"].estado === "cancelado" && s.encargos[0].estado === "cancelado", "reembolso 50 % del anticipo");
  ok(Object.keys(s.economia.compromisos).length === 0 && E.conciliar(s).ok && X.validarEstado(s).length === 0, "compromiso liberado");
  mal(s, "cancelar-compra", Object.assign({ id: "cot-uno" }, CB), "estado_pedido", c); mal(s, "entregar-pedido", Object.assign({ id: "cot-uno" }, CB), "estado_pedido", c);
  bien(s, "cotizar-articulo", { id: "cot-nueva", articuloId: "unico-cancel" }, c);
  const sinClausula = art("sin-clausula", { contrato: { anticipoBps: 3000 } }); mal(nuevo(), "cotizar-articulo", { id: "cot-uno", articuloId: "sin-clausula" }, "contrato_desconocido", { catalogo: cat([sinClausula]) });
  mal(llega(compra(nuevo(), "cot-dos", "unico-cancel", c), "cot-dos", c), "cancelar-compra", Object.assign({ id: "cot-dos" }, CB), "estado_pedido", c);
});

prueba("TIE-A07", "Espacio: se reserva con el pedido, se exige un dato conocido y no se sobrepasa", () => {
  const a = art("sala-prueba", { espacio: 6, unique: false }), c = { catalogo: cat([a]), espacioLibre: 10 }; let e = bien(nuevo(), "cotizar-articulo", { id: "cot-uno", articuloId: "sala-prueba" }, c);
  mal(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), "espacio_desconocido", { catalogo: cat([a]) });
  e = bien(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), c); e = bien(e, "cotizar-articulo", { id: "cot-dos", articuloId: "sala-prueba" }, c);
  mal(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-dos" }, CB), "sin_espacio", c);   // 6 reservados de 10: quedan 4
  const lib = bien(bien(e, "cancelar-compra", Object.assign({ id: "cot-uno" }, CB), c), "confirmar-compra", Object.assign({ cotizacionId: "cot-dos" }, CB), c); ok(Object.keys(lib.tienda.pedidos).length === 2, "tras cancelar se libera el espacio");
});

prueba("TIE-A08", "Reventa: coste realmente pagado, 40–70 % configurable, sin arbitraje; protegidos, prestados, expuestos, comprometidos o con capacidad no se venden", () => {
  const a = art("cuadro-prueba", { price_cents: 100000, resalable: true }), c = { catalogo: cat([a]), config: { reventaBps: 5000 } }; let e = llega(compra(nuevo(), "cot-uno", "cuadro-prueba", c), "cot-uno", c); const caja0 = e.libro.fondos.caja, id = e.inventario[0].id;
  const V = { id, conceptoEs: "Venta", conceptoGl: "Venda" };
  mal(e, "vender-articulo", V, "reventa_no_disponible", { catalogo: c.catalogo }); mal(e, "vender-articulo", V, "reventa_no_disponible", { catalogo: c.catalogo, config: { reventaBps: 3999 } }); mal(e, "vender-articulo", V, "reventa_no_disponible", { catalogo: c.catalogo, config: { reventaBps: 7001 } });
  for (const flag of ["protegido", "prestado", "expuesto", "comprometido"]) { const t = copia(e); t.inventario[0][flag] = true; mal(X.sellar(t), "vender-articulo", V, "bien_no_vendible", c); }
  const cap = art("cuadro-prueba", { capacity: 5 }); mal(e, "vender-articulo", V, "capacidad_sin_verificar", { catalogo: cat([cap]), config: c.config });
  mal(e, "vender-articulo", V, "articulo_no_ofertable", { catalogo: cat([art("cuadro-prueba", { resalable: false })]), config: c.config }); mal(e, "vender-articulo", V, "articulo_no_ofertable", { catalogo: cat([art("cuadro-prueba", { resalable: null })]), config: c.config });
  const s = bien(e, "vender-articulo", V, c); ok(s.libro.fondos.caja === caja0 + 50000 && s.inventario.length === 0 && s.tienda.adquiridos["cuadro-prueba"] === 0 && s.tienda.vendidos["cuadro-prueba"] === 1, "vende al 50 % de lo pagado y retira el bien una vez");
  mal(s, "vender-articulo", V, "no_existe", c); ok(X.validarEstado(s).length === 0 && E.conciliar(s).ok, "estado válido");
  // sin arbitraje: comprar con descuento máximo y vender al máximo configurado nunca da beneficio
  let t = bien(nuevo(1000000, 100), "publicar-oferta", { id: "oferta-max", articuloId: "cuadro-prueba", descuentoBps: 1500, venceEl: "2040-12-31" }, c), caja = t.libro.fondos.caja;
  for (let i = 0; i < 12; i++) { t = llega(compra(t, "cot-" + (i + 10), "cuadro-prueba", { catalogo: c.catalogo, config: { reventaBps: 7000 } }, { ofertaId: "oferta-max" }), "cot-" + (i + 10), c); t = bien(t, "vender-articulo", { id: "bien-cot-" + (i + 10), conceptoEs: "V", conceptoGl: "V" }, { catalogo: c.catalogo, config: { reventaBps: 7000 } }); ok(t.libro.fondos.caja < caja, "cada ciclo pierde dinero"); caja = t.libro.fondos.caja; }
  ok(caja === 1000000 - 12 * (85000 - 59500), "12 ciclos: −255,00 € cada uno (compra 850 €, reventa 70 % = 595 €)");
});

prueba("TIE-A09", "Ficha y comparación: coste total con recurrente, causas exactas de bloqueo y encargos por opciones sin texto libre", () => {
  const a = art("ficha-prueba", { price_cents: 100000, recurring_cents: 5000, weeks: 4, actions: 3, unique: true }); ok(T.costeTotal(a, 5) === 125000 && T.costeTotal(art("x", { recurring_cents: null }), 5) === null && T.costeTotal(a, -1) === null, "coste total");
  const f = T.ficha(nuevo(), a, { catalogo: cat([a]) }, 3); ok(f.precio === 100000 && f.costeAnual === 5000 && f.costeTotal === 115000 && f.plazoSemanas === 4 && f.acciones === 3 && f.bloqueos.length === 0, JSON.stringify(f.bloqueos));
  const g = T.ficha(nuevo(), art("x-ficha", { requirements: { nivel: 5 } }), { catalogo: cat([]) }); ok(g.bloqueos[0].codigo === "requisito_desconocido", "causa exacta");
  const tablas = { material: { terciopelo: { price_cents: 40000, weeks: 3 }, seda: { price_cents: 90000, weeks: 5 } }, bordado: { oro: { price_cents: 150000, weeks: 8 }, sin: { price_cents: 0, weeks: 0 } }, color: { burdeos: { price_cents: 0, weeks: 0 }, raro: { price_cents: null, weeks: 2 } } };
  ok(JSON.stringify(T.presupuestarEncargo(tablas, { material: "seda", bordado: "oro", color: "burdeos" })) === JSON.stringify({ ok: true, precio: 240000, semanas: 8 }), "presupuesto y plazo = máximo");
  ok(T.presupuestarEncargo(tablas, { material: "seda", color: "raro" }).codigo === "encargo_incompleto" && T.presupuestarEncargo(tablas, { material: "texto libre personal" }).codigo === "carga_invalida" && T.presupuestarEncargo(tablas, { marca: "x" }).codigo === "carga_invalida" && T.presupuestarEncargo(tablas, {}).ok === false, "precio desconocido, texto libre y grupos ajenos se rechazan");
});

prueba("TIE-A10", "Invariantes y guardado: pedidos, encargos y contadores manipulados se detectan; guardar/cargar conserva ofertas y cotizaciones; el doble clic tras recargar no repite", () => {
  const a = art("guardado-prueba", { unique: true }), c = { catalogo: cat([a]) }; let e = bien(nuevo(), "publicar-oferta", { id: "oferta-uno", articuloId: "guardado-prueba", descuentoBps: 500, venceEl: "2027-03-01" }, c);
  e = bien(e, "cotizar-articulo", { id: "cot-uno", articuloId: "guardado-prueba", ofertaId: "oferta-uno" }, c);
  const mem = new Map(), alm = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); }, removeItem: k => { mem.delete(k); } }, g = GU.crear({ almacen: alm }), io = { guardar: s => g.guardar(s), notificar: () => {} };
  ok(g.guardar(e).ok, "base"); const k = cmd(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB)), r = X.ejecutarYGuardar(e, k, REG, io, c); ok(r.ok, r.codigo);
  const L = g.cargar(); ok(L.ok && JSON.stringify(L.estado) === JSON.stringify(r.estado) && L.estado.tienda.ofertas["oferta-uno"].descuentoBps === 500 && L.estado.tienda.cotizaciones["cot-uno"].precio === 95000, "ofertas y cotizaciones no se regeneran");
  const rep = X.ejecutarYGuardar(L.estado, k, REG, io, c); ok(rep.ok && rep.repetida && Object.keys(g.cargar().estado.tienda.pedidos).length === 1, "doble clic tras recargar");
  const s = llega(r.estado, "cot-uno", c); const t = (f, re) => { const x = copia(s); f(x); const er = X.validarEstado(X.sellar(x)); ok(er.length && re.test(er.join("|")), "no detectado " + re + ": " + er.join("|")); };
  t(x => { x.tienda.adquiridos["guardado-prueba"] = 2; }, /no cuadra/); t(x => { x.tienda.pedidos["cot-uno"].estado = "pendiente"; }, /no coincide con su encargo/); t(x => { x.encargos = []; }, /sin encargo/); t(x => { x.tienda.vendidos["guardado-prueba"] = 1; }, /no cuadra/);
  t(x => { x.tienda.cotizaciones["cot-uno"].precio = -5; }, /cotización/); t(x => { x.tienda.ofertas["oferta-uno"].descuentoBps = 10000; }, /oferta/); t(x => { x.inventario = []; }, /sin bien/);
  const viejo = X.estadoNuevo({ careerId: "carrera-tie-02", gameDate: "2027-01-04", semilla: 1, catalogoVersion: "p", fondos: { caja: 1 } }); ok(!("tienda" in viejo) && X.validarEstado(viejo).length === 0, "estados anteriores válidos");
});

prueba("TIE-A11", "ES/GL, sin flotantes y propiedad aleatoria determinista (250 operaciones): invariantes, caja conciliada y sin dinero creado", () => {
  for (const [k, m] of Object.entries(T.MENSAJES)) ok(m.es && m.gl && m.es !== m.gl, "mensaje " + k);
  const src = readFileSync(join(BASE, "secciones/juegos/manager-tienda.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""); ok(!/parseFloat|toFixed|Math\.random|Date\.now|Math\.round|Math\.floor/.test(src), "flotante o no determinista");
  const arts = [art("art-uno", { price_cents: 40000, unique: true }), art("art-dos", { price_cents: 70000, weeks: 1, actions: 2 }), art("art-tres", { price_cents: 25000, weeks: 0, actions: 0, espacio: 2 })], c = { catalogo: cat(arts), espacioLibre: 5, config: { reventaBps: 6000 } };
  const correr = () => {
    let e = nuevo(900000, 8), r = X.rngNuevo(11), ac = 0, re = 0, n = 0, dinero0 = 900000; const sig = () => { const s = X.rngSiguiente(r); r = s.rng; return s.valor; };
    for (let i = 0; i < 250; i++) {
      const u = sig(); let t, cg; const abiertas = Object.keys(e.tienda ? e.tienda.cotizaciones : {}), pend = Object.keys(e.tienda ? e.tienda.pedidos : {}).filter(k => e.tienda.pedidos[k].estado === "pendiente");
      if (u < 0.25) { t = "cotizar-articulo"; cg = { id: "cot-" + (++n), articuloId: arts[Math.floor(sig() * 3)].id }; }
      else if (u < 0.5 && abiertas.length) { t = "confirmar-compra"; cg = Object.assign({ cotizacionId: abiertas[Math.floor(sig() * abiertas.length)] }, CB); }
      else if (u < 0.7 && pend.length) { t = "entregar-pedido"; cg = Object.assign({ id: pend[Math.floor(sig() * pend.length)] }, CB); }
      else if (u < 0.8 && pend.length) { t = "cancelar-compra"; cg = Object.assign({ id: pend[Math.floor(sig() * pend.length)] }, CB); }
      else if (u < 0.92 && e.inventario.length) { t = "vender-articulo"; cg = { id: e.inventario[Math.floor(sig() * e.inventario.length)].id, conceptoEs: "V", conceptoGl: "V" }; }
      else { t = "cotizar-articulo"; cg = { id: "cot-" + (++n), articuloId: "art-dos" }; e = conFecha(e, T.sumarDias(e.calendario.gameDate, 3)); }
      const x = X.ejecutar(e, Object.assign(cmd(e, t, cg), { operationId: "op-tie-az-" + String(i).padStart(5, "0") }), REG, c);
      if (x.ok) { e = x.estado; ac++; } else { re++; ok(x.estado === e, "rechazo con mutación"); }
      const er = X.validarEstado(e); ok(!er.length, `invariante roto en ${i} (${t}): ${er[0]}`); ok(E.conciliar(e).ok && e.acciones.disponibles >= 0, "conciliación o acciones");
      ok(e.libro.fondos.caja <= dinero0, "no se crea dinero: la caja nunca supera el inicial");
    }
    return { e, ac, re };
  };
  const a = correr(), b = correr(); ok(a.ac > 40 && a.re > 10, `mezcla ${a.ac}/${a.re}`); const nm = s => JSON.stringify([s.tienda, s.libro.fondos, s.acciones, s.encargos, s.inventario]); ok(nm(a.e) === nm(b.e), "determinismo");
});

console.log(`\n${total - fallos} correctas · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
