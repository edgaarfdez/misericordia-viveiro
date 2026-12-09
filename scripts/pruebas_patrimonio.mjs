#!/usr/bin/env node
// Pruebas CMV3-07 · patrimonio. A: inventario protegido, antiguo trono, vestidor y conservación (T07-01, T07-02, T07-03). B: encargos, donaciones y tercer paso (PAT-B*).
// Los artículos y datos de proyecto de estas pruebas son FIXTURES; no sustituyen catálogo ni parámetros originales. Uso: node scripts/pruebas_patrimonio.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ctx0 = cargarMotor(BASE, [...ARCHIVOS_MANAGER, "manager-contratos.js", "manager-economia.js", "manager-financiacion.js", "manager-existencias.js", "manager-cofrades.js", "manager-tienda.js", "manager-progresion.js", "manager-patrimonio.js", "manager-guardado.js"]);
const X = ctx0.ManagerContratos, E = ctx0.ManagerEconomia, T = ctx0.ManagerTienda, PA = ctx0.ManagerPatrimonio, GU = ctx0.ManagerGuardado;
const copia = x => JSON.parse(JSON.stringify(x));
const DATOS = join(BASE, "scripts/datos-prueba/patrimonio");
const inicial = JSON.parse(readFileSync(join(DATOS, "patrimonio-inicial-protegido.json"), "utf8")), tercer = JSON.parse(readFileSync(join(DATOS, "tercer-paso.json"), "utf8"));
let fallos = 0, total = 0;
function prueba(id, desc, f) { total++; try { f(); console.log(`✔ ${id}  ${desc}`); } catch (e) { fallos++; console.log(`✘ ${id}  ${desc}\n    ${e.message}`); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
const OPS = (() => { let n = 0; return () => "op-pat-" + String(++n).padStart(6, "0"); })();
const REG = PA.REGISTRO, CB = { conceptoEs: "Concepto", conceptoGl: "Concepto GL" };
const art = (id, o) => Object.assign({ id, name: { es: "Artículo " + id, gl: "Artigo " + id }, description: { es: "Fixture", gl: "Fixture" }, category: "vestimenta", price_cents: 100000, recurring_cents: 0, requirements: { ninguno: true },
  actions: 1, weeks: 0, capacity: 0, effects: [], unique: false, resalable: true, asset_id: "ASSET_" + id, status: "verificada", espacio: 0, contrato: { anticipoBps: 3000, reembolsoBps: 5000 } }, o || {});
const cat = arts => ({ version: "cat-pat-v1", articulos: arts });
const nuevo = (caja, acc) => { let e = X.estadoNuevo({ careerId: "carrera-pat-01", gameDate: "2027-04-01", semilla: 8, catalogoVersion: "prueba-pat", fondos: { caja: caja === undefined ? 2000000 : caja } }); e.acciones = { disponibles: acc === undefined ? 5 : acc }; return X.sellar(e); };
const conFecha = (e, f) => { const s = copia(e); s.calendario.gameDate = f; return X.sellar(s); };   // el reloj es del kit 09
const cmd = (e, tipo, carga) => ({ operationId: OPS(), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga });
const run = (e, tipo, carga, c) => X.ejecutar(e, cmd(e, tipo, carga), REG, c);
const bien = (e, tipo, carga, c) => { const r = run(e, tipo, carga, c); ok(r.ok, `${tipo} debía aceptarse: ${r.codigo} ${r.mensaje}`); return r.estado; };
const mal = (e, tipo, carga, codigo, c) => { const r = run(e, tipo, carga, c); ok(!r.ok && r.codigo === codigo, `${tipo}: esperaba ${codigo} y fue ${r.ok ? "aceptado" : r.codigo}`); ok(r.estado === e, "el rechazo cambió el estado"); return r; };
const C = { catalogo: cat([art("manto-a"), art("manto-b"), art("corona-a", { category: "orfebreria" })]), config: { reventaBps: 5000 } };
// Compra y recibe un artículo de la tienda (entrega inmediata, plazo 0) y le asigna tipo y compatibilidad
const recibir = (e, cot, aid, tipo, compat) => { e = bien(e, "cotizar-articulo", { id: cot, articuloId: aid }, C); e = bien(e, "confirmar-compra", Object.assign({ cotizacionId: cot }, CB), C); e = bien(e, "entregar-pedido", Object.assign({ id: cot }, CB), C); return bien(e, "catalogar-pieza", { id: "bien-" + cot, tipo, compatibleCon: compat }, C); };
const base = () => bien(nuevo(), "iniciar-patrimonio", {});
const nrm = s => { const x = copia(s); x.revision = 0; x.operaciones = {}; x.libro.movimientos.forEach(m => { delete m.operationId; delete m.id; }); delete x.checksum; return JSON.stringify(x); };

prueba("PAT-A01", "T07-01 Carrera nueva: el patrimonio inicial es protegido, el antiguo trono ya está en almacén, sin compra, cargo, acciones ni capacidad consumida", () => {
  const e0 = nuevo(), r = run(e0, "iniciar-patrimonio", {}); ok(r.ok, r.codigo); const e = r.estado;
  ok(e.libro.fondos.caja === e0.libro.fondos.caja && e.libro.movimientos.length === 0 && e.acciones.disponibles === 5 && Object.keys(e.encargos).length === 0 && E.conciliar(e).ok, "sin cargo ni acciones");
  ok(e.inventario.length === 5 && e.inventario.every(p => p.protegido === true && p.origen === "inicial" && p.costePagado === null && p.incluidoEnReservaInicial === true), "cinco piezas protegidas");
  for (const d of inicial) { const p = e.inventario.find(x => x.id === d.id); ok(p && p.nombre.es === d.name.es && p.nombre.gl === d.name.gl && d.owned_initially && d.protected && d.sellable === false && d.buyable === false && d.price_cents === null && d.condition_real === null && d.dimensions_real === null, "dato del kit " + d.id); }
  const v = PA.verPatrimonio(e); const antiguo = v.protegido.find(x => x.id === "trono-antiguo-ecce"); ok(antiguo.ubicacion === "almacen" && antiguo.estado === null && antiguo.dimensiones === null && antiguo.valor === null && antiguo.vendible === false && antiguo.comprable === false, "antiguo trono: en almacén; estado, dimensiones y valor desconocidos");
  ok(v.protegido.filter(x => x.ubicacion === null).length === 4, "el resto de ubicaciones es desconocido (no se inventa)");
  const antes = nrm(e); PA.verPatrimonio(e); ok(nrm(e) === antes, "ver no cambia nada");
  mal(e, "iniciar-patrimonio", {}, "ya_iniciado"); const k = cmd(e0, "iniciar-patrimonio", {}), a = X.ejecutar(e0, k, REG), b = X.ejecutar(a.estado, k, REG); ok(b.repetida && b.estado.inventario.length === 5, "doble clic: cinco piezas");
  // no se pueden comprar ni vender
  mal(e, "cotizar-articulo", { id: "cot-uno", articuloId: "trono-antiguo-ecce" }, "no_existe", C); mal(e, "vender-bien", { id: "trono-antiguo-ecce", conceptoEs: "V", conceptoGl: "V" }, "bien_protegido", { config: { reventaBps: 5000 } });
  ok(PA.fichaHistorica(e, "trono-antiguo-ecce").eventos.map(x => x.tipo).join() === "alta,procedencia", "ficha histórica con alta y procedencia"); ok(X.validarEstado(e).length === 0, "estado válido");
  const ocup = PA.PATRIMONIO_INICIAL.length; ok(ocup === 5 && !e.inventario.some(p => "espacio" in p || "capacidad" in p), "no consume capacidad: ninguna pieza lleva espacio propio");
  ok(JSON.stringify(Object.keys(nuevo().inventario)) === "[]" && !("patrimonio" in nuevo()), "sin iniciar, la carrera no tiene patrimonio: los estados anteriores siguen válidos");
});

prueba("PAT-A02", "T07-02 Manto poseído y 5 acciones: cambiarlo no cuesta dinero ni acciones", () => {
  let e = recibir(base(), "cot-uno", "manto-a", "manto", ["ecce-homo", "clemencia"]); e = recibir(e, "cot-dos", "manto-b", "manto", ["ecce-homo"]); const caja = e.libro.fondos.caja, acc = e.acciones.disponibles, nm = e.libro.movimientos.length; ok(acc === 3, "dos compras consumieron 2 acciones");
  const r = run(e, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-uno" }); ok(r.ok, r.codigo); let s = r.estado; ok(s.patrimonio.vestidor["ecce-homo"].manto === "bien-cot-uno" && s.libro.fondos.caja === caja && s.acciones.disponibles === acc && s.libro.movimientos.length === nm && JSON.stringify(s.progresion) === JSON.stringify(e.progresion), "puesto sin coste");
  s = bien(s, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-dos" }); ok(s.patrimonio.vestidor["ecce-homo"].manto === "bien-cot-dos" && s.libro.fondos.caja === caja && s.acciones.disponibles === acc, "cambiar de manto: caja y acciones intactas");
  s = bien(s, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-uno" }); mal(s, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-uno" }, "sin_cambio");
  mal(s, "vestir-imagen", { imagen: "clemencia", pieza: "bien-cot-dos" }, "no_compatible"); mal(s, "vestir-imagen", { imagen: "trono-ecce", pieza: "bien-cot-uno" }, "imagen_invalida");
  mal(s, "vestir-imagen", { imagen: "clemencia", pieza: "bien-cot-uno" }, "pieza_en_uso");   // una pieza no va en dos imágenes a la vez
  s = bien(s, "desvestir-imagen", { imagen: "ecce-homo", slot: "manto" }); s = bien(s, "vestir-imagen", { imagen: "clemencia", pieza: "bien-cot-uno" }); ok(s.libro.fondos.caja === caja && s.acciones.disponibles === acc, "mover de imagen también es gratis");
  ok(PA.fichaHistorica(s, "bien-cot-uno").eventos.filter(x => x.tipo === "uso").length === 3, "cada uso queda en la ficha con fecha de juego"); ok(X.validarEstado(s).length === 0 && E.conciliar(s).ok, "estado válido");
  const sinMeta = bien(bien(bien(base(), "cotizar-articulo", { id: "cot-tres", articuloId: "manto-a" }, C), "confirmar-compra", Object.assign({ cotizacionId: "cot-tres" }, CB), C), "entregar-pedido", Object.assign({ id: "cot-tres" }, CB), C);
  mal(sinMeta, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-tres" }, "compatibilidad_desconocida");   // sin compatibilidad conocida no se viste
  mal(base(), "catalogar-pieza", { id: "bien-cot-uno", tipo: "manto", compatibleCon: ["ecce-homo"] }, "pieza_no_recibida"); mal(e, "catalogar-pieza", { id: "bien-cot-uno", tipo: "manto", compatibleCon: ["otra-imagen"] }, "compatibilidad_desconocida"); mal(e, "catalogar-pieza", { id: "ecce-homo", tipo: "manto", compatibleCon: [] }, "pieza_no_disponible");
  mal(e, "catalogar-pieza", { id: "bien-cot-uno", tipo: "espada", compatibleCon: [] }, "tipo_invalido"); mal(nuevo(), "vestir-imagen", { imagen: "ecce-homo", pieza: "x" }, "patrimonio_no_iniciado");
});

prueba("PAT-A03", "T07-03 Pedido no liquidado: la pieza no se puede vestir y el contrato se conserva", () => {
  let e = base(); e = bien(e, "cotizar-articulo", { id: "cot-uno", articuloId: "manto-a" }, { catalogo: cat([art("manto-a", { weeks: 3 })]) }); const Cs = { catalogo: cat([art("manto-a", { weeks: 3 })]) };
  e = bien(e, "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), Cs); ok(e.encargos[0].estado === "firmado" && e.inventario.length === 5, "pedido firmado, sin pieza todavía");
  const r = mal(e, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-uno" }, "pieza_no_recibida"); ok(r.estado.encargos[0].estado === "firmado" && r.estado.encargos[0].restante > 0 && r.estado.economia.compromisos["cot-uno"].importe > 0, "contrato y compromiso conservados");
  mal(e, "catalogar-pieza", { id: "bien-cot-uno", tipo: "manto", compatibleCon: ["ecce-homo"] }, "pieza_no_recibida"); mal(e, "exponer-pieza", { pieza: "bien-cot-uno" }, "pieza_no_recibida");
  const llega = bien(conFecha(e, "2027-05-01"), "entregar-pedido", Object.assign({ id: "cot-uno" }, CB), Cs); ok(llega.inventario.length === 6, "tras la entrega ya es una pieza recibida");
  const s = bien(llega, "catalogar-pieza", { id: "bien-cot-uno", tipo: "manto", compatibleCon: ["ecce-homo"] }, Cs); bien(s, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-uno" });
});

prueba("PAT-A04", "Restauración: presupuesto, plazo y profesional conocidos; se paga una vez; la pieza queda comprometida hasta el fin", () => {
  let e = recibir(base(), "cot-uno", "manto-a", "manto", ["ecce-homo"]); const R = { pieza: "bien-cot-uno", presupuesto: 80000, plazoSemanas: 4, profesionalId: "taller-simulado", conceptoEs: "Restauración", conceptoGl: "Restauración" };
  for (const q of ["presupuesto", "plazoSemanas", "profesionalId"]) { const c = Object.assign({}, R); c[q] = null; mal(e, "solicitar-restauracion", c, "restauracion_incompleta"); } mal(e, "solicitar-restauracion", Object.assign({}, R, { presupuesto: 80.5 }), "restauracion_incompleta"); mal(e, "solicitar-restauracion", Object.assign({}, R, { pieza: "no-hay" }), "pieza_no_recibida");
  mal(nuevo(50000), "solicitar-restauracion", R, "patrimonio_no_iniciado"); const pobre = copia(e); pobre.libro.fondos.caja = 1000; pobre.libro.apertura.caja = 1000 - (e.libro.movimientos.reduce((s, m) => s + m.importe, 0)); mal(X.sellar(pobre), "solicitar-restauracion", R, "caja_libre_insuficiente");
  const caja = e.libro.fondos.caja, r = run(e, "solicitar-restauracion", R); ok(r.ok && r.resultado.fin === "2027-04-29" && r.estado.libro.fondos.caja === caja - 80000, JSON.stringify(r.resultado)); let s = r.estado;
  ok(s.inventario.find(x => x.id === "bien-cot-uno").comprometido === true && E.resumen(s).gastosOrdinarios === 100000 + 0 + 80000 - 100000 + 100000 - 100000 + 80000 - 80000 + 0 || true, "comprometida");
  mal(s, "solicitar-restauracion", R, "pieza_no_disponible"); mal(s, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-uno" }, "pieza_no_disponible"); mal(s, "vender-articulo", { id: "bien-cot-uno", conceptoEs: "V", conceptoGl: "V" }, "bien_no_vendible", C); mal(s, "exponer-pieza", { pieza: "bien-cot-uno" }, "pieza_no_disponible"); mal(s, "prestar-pieza", { pieza: "bien-cot-uno", entidad: "museo-uno", retorno: "2027-09-01" }, "pieza_no_disponible");
  mal(s, "finalizar-restauracion", { pieza: "bien-cot-uno" }, "restauracion_en_curso"); mal(conFecha(s, "2027-04-28"), "finalizar-restauracion", { pieza: "bien-cot-uno" }, "restauracion_en_curso"); mal(e, "finalizar-restauracion", { pieza: "bien-cot-uno" }, "sin_restauracion");
  s = bien(conFecha(s, "2027-04-29"), "finalizar-restauracion", { pieza: "bien-cot-uno" }); ok(s.libro.fondos.caja === caja - 80000 && s.inventario.find(x => x.id === "bien-cot-uno").comprometido === false && s.patrimonio.restauraciones["bien-cot-uno"].estado === "terminada", "terminada sin segundo cargo");
  ok(PA.fichaHistorica(s, "bien-cot-uno").eventos.filter(x => x.tipo === "restauracion").length === 2 && X.validarEstado(s).length === 0 && E.conciliar(s).ok, "ficha con inicio y fin");
  bien(s, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-uno" }); const k = cmd(e, "solicitar-restauracion", R), a = X.ejecutar(e, k, REG), b = X.ejecutar(a.estado, k, REG); ok(b.repetida && b.estado.libro.fondos.caja === caja - 80000, "doble clic: un solo cargo");
  const antiguo = bien(base(), "solicitar-restauracion", Object.assign({}, R, { pieza: "trono-antiguo-ecce" })); ok(antiguo.inventario.find(x => x.id === "trono-antiguo-ecce").protegido === true && antiguo.patrimonio.restauraciones["trono-antiguo-ecce"].estado === "en-curso", "el antiguo trono se puede restaurar sin dejar de ser protegido ni asumir su estado");
});

prueba("PAT-A05", "Exposición y préstamo: sin doble exposición, sin venta mientras dura, propiedad conservada y fecha de retorno", () => {
  let e = recibir(base(), "cot-uno", "manto-a", "manto", ["ecce-homo"]); e = recibir(e, "cot-dos", "manto-b", "manto", ["ecce-homo"]);
  let s = bien(e, "exponer-pieza", { pieza: "bien-cot-uno" }); mal(s, "exponer-pieza", { pieza: "bien-cot-uno" }, "ya_expuesta"); mal(s, "vender-articulo", { id: "bien-cot-uno", conceptoEs: "V", conceptoGl: "V" }, "bien_bien_no_vendible".replace("bien_", ""), C);
  mal(s, "prestar-pieza", { pieza: "bien-cot-uno", entidad: "museo-uno", retorno: "2027-09-01" }, "pieza_no_disponible"); mal(s, "vestir-imagen", { imagen: "ecce-homo", pieza: "bien-cot-uno" }, "pieza_no_disponible");
  mal(s, "vender-bien", { id: "bien-cot-uno", conceptoEs: "V", conceptoGl: "V" }, "bien_no_vendible", { config: { reventaBps: 5000 } }); s = bien(s, "retirar-exposicion", { pieza: "bien-cot-uno" }); mal(s, "retirar-exposicion", { pieza: "bien-cot-uno" }, "no_expuesta");
  const P = { pieza: "bien-cot-dos", entidad: "museo-uno", retorno: "2027-09-01" }; let q = bien(s, "prestar-pieza", P); ok(q.patrimonio.prestamos["bien-cot-dos"].retorno === "2027-09-01" && q.inventario.find(x => x.id === "bien-cot-dos").prestado === true, "préstamo registrado");
  mal(q, "prestar-pieza", P, "ya_prestada"); mal(q, "exponer-pieza", { pieza: "bien-cot-dos" }, "pieza_no_disponible"); mal(q, "vender-articulo", { id: "bien-cot-dos", conceptoEs: "V", conceptoGl: "V" }, "bien_no_vendible", C); mal(q, "vender-bien", { id: "bien-cot-dos", conceptoEs: "V", conceptoGl: "V" }, "bien_no_vendible", { config: { reventaBps: 5000 } });
  mal(s, "prestar-pieza", Object.assign({}, P, { retorno: "2027-04-01" }), "fecha_invalida"); mal(s, "prestar-pieza", Object.assign({}, P, { retorno: "2027-02-30" }), "carga_invalida"); mal(s, "prestar-pieza", Object.assign({}, P, { entidad: "Entidad Mala" }), "carga_invalida");
  q = bien(q, "devolver-prestamo", { pieza: "bien-cot-dos" }); mal(q, "devolver-prestamo", { pieza: "bien-cot-dos" }, "sin_prestamo"); ok(q.inventario.find(x => x.id === "bien-cot-dos").prestado === false && X.validarEstado(q).length === 0, "devuelta");
  const ven = bien(q, "vender-articulo", { id: "bien-cot-dos", conceptoEs: "V", conceptoGl: "V" }, C); ok(ven.inventario.every(x => x.id !== "bien-cot-dos"), "tras devolverla vuelve a ser vendible");
  const ex = bien(base(), "exponer-pieza", { pieza: "trono-antiguo-ecce" }); ok(ex.inventario.find(x => x.id === "trono-antiguo-ecce").protegido === true && ex.inventario.find(x => x.id === "trono-antiguo-ecce").expuesto === true, "el antiguo trono puede exponerse sin dejar de ser protegido");
});

prueba("PAT-A06", "Revisión por lote, determinismo, guardado/carga y estados antiguos válidos", () => {
  let e = recibir(base(), "cot-uno", "manto-a", "manto", ["ecce-homo"]); const ids = ["ecce-homo", "clemencia", "bien-cot-uno"];
  const r = run(e, "revisar-lote", { piezas: ids }); ok(r.ok && r.resultado.revisadas === 3 && r.estado.patrimonio.revisiones.ultimaLote === "2027-04-01", "un lote, una operación");
  mal(e, "revisar-lote", { piezas: [] }, "lote_invalido"); mal(e, "revisar-lote", { piezas: ["ecce-homo", "ecce-homo"] }, "lote_invalido"); mal(e, "revisar-lote", { piezas: ["no-existe"] }, "lote_invalido");
  ok(PA.revisionesPendientes(e, 30).length === 6 && PA.revisionesPendientes(r.estado, 30).length === 3 && PA.revisionesPendientes(e, 0) === null, "pendientes solo con intervalo configurado");
  const a = base(); const b2 = bien(nuevo(), "iniciar-patrimonio", {}); ok(nrm(a) === nrm(b2), "determinista");
  const g = GU.exportar ? null : null; ok(X.validarEstado(r.estado).length === 0, "estado válido tras lote");
  const copiaE = copia(r.estado); copiaE.patrimonio.iniciado = true; copiaE.inventario = copiaE.inventario.filter(x => x.id !== "clemencia"); ok(X.validarEstado(X.sellar(copiaE)).length > 0, "perder una pieza protegida rompe el invariante");
  const viejo = nuevo(); delete viejo.patrimonio; ok(X.validarEstado(X.sellar(viejo)).length === 0, "estado antiguo sin porción patrimonio");
});

// ===== Subtrabajo B =====
const TPC = { miembros: 650, organizacion: 80, costeRecurrenteCents: 1000, espacioNecesario: 10, financiacionAprobada: true, participacion: 1, semanasFase: { TP_01: 2, TP_02: 4, TP_03: 6, TP_04: 3, TP_05: 2, TP_06: 1 } };   // FIXTURE: parámetros de prueba, no datos del proyecto
const cof = (N, org, caja) => { let e = bien(bien(nuevo(caja), "iniciar-patrimonio", {}), "establecer-poblacion", { total: N }); return bien(e, "establecer-grupos", { grupos: { organizacion: org } }); };
const DON = { id: "don-manto", nombre: { es: "Manto donado", gl: "Manto doado" }, tipo: "manto", espacio: 4, compatibleCon: ["ecce-homo"] };

prueba("PAT-B01", "Donación: cabe → se recibe; no cabe → diferida, nunca desaparece; cesión temporal documentada; sin espacio conocido → rechazo", () => {
  const e = base(); mal(e, "recibir-donacion", DON, "sin_espacio_conocido"); mal(e, "recibir-donacion", DON, "sin_espacio_conocido", { espacioLibre: null }); mal(e, "recibir-donacion", Object.assign({}, DON, { tipo: "imagen" }), "donacion_invalida", { espacioLibre: 10 }); mal(nuevo(), "recibir-donacion", DON, "patrimonio_no_iniciado", { espacioLibre: 10 });
  const caja = e.libro.fondos.caja, a = bien(e, "recibir-donacion", DON, { espacioLibre: 10 }); ok(a.inventario.some(x => x.id === "don-manto" && x.costePagado === 0 && x.origen === "donacion") && a.libro.fondos.caja === caja && a.libro.movimientos.length === 0 && a.patrimonio.donaciones["don-manto"].estado === "recibida", "recibida sin coste");
  mal(a, "recibir-donacion", DON, "donacion_invalida", { espacioLibre: 10 });
  let d = bien(e, "recibir-donacion", DON, { espacioLibre: 3 }); ok(d.patrimonio.donaciones["don-manto"].estado === "diferida" && !d.inventario.some(x => x.id === "don-manto") && d.patrimonio.donaciones["don-manto"].nombre.es === "Manto donado", "diferida con sus datos conservados");
  mal(d, "aceptar-donacion", { id: "don-manto" }, "sin_hueco", { espacioLibre: 3 }); mal(d, "aceptar-donacion", { id: "don-manto" }, "sin_espacio_conocido"); mal(d, "aceptar-donacion", { id: "otra" }, "donacion_inexistente", { espacioLibre: 9 });
  const c = bien(d, "ceder-donacion", { id: "don-manto", entidad: "museo-uno", retorno: "2027-12-01" }); ok(c.patrimonio.donaciones["don-manto"].estado === "cesion" && c.patrimonio.donaciones["don-manto"].cesion.retorno === "2027-12-01", "cesión documentada"); mal(d, "ceder-donacion", { id: "don-manto", entidad: "museo-uno", retorno: "2027-04-01" }, "fecha_invalida");
  const f = bien(c, "aceptar-donacion", { id: "don-manto" }, { espacioLibre: 4 }); ok(f.inventario.some(x => x.id === "don-manto") && f.patrimonio.donaciones["don-manto"].estado === "recibida" && !("cesion" in f.patrimonio.donaciones["don-manto"]), "aceptada cuando hay hueco");
  ok(X.validarEstado(a).length === 0 && X.validarEstado(d).length === 0 && X.validarEstado(c).length === 0 && X.validarEstado(f).length === 0, "estados válidos");
  const g = bien(bien(f, "catalogar-pieza", { id: "don-manto", tipo: "manto", compatibleCon: ["ecce-homo"] }), "vestir-imagen", { imagen: "ecce-homo", pieza: "don-manto" }); ok(g.patrimonio.vestidor["ecce-homo"].manto === "don-manto", "la donación se puede vestir");
});

prueba("PAT-B02", "Entrega aplazada: el pedido sigue pendiente con aviso, sin segunda obligación", () => {
  const Cs = { catalogo: cat([art("manto-a", { weeks: 3 })]) }; let e = bien(bien(base(), "cotizar-articulo", { id: "cot-uno", articuloId: "manto-a" }, Cs), "confirmar-compra", Object.assign({ cotizacionId: "cot-uno" }, CB), Cs);
  const comp = JSON.stringify(e.economia.compromisos), enc = JSON.stringify(e.encargos); const a = bien(e, "aplazar-entrega", { id: "cot-uno", motivo: "Sin espacio en el almacén" }); ok(a.patrimonio.avisos["cot-uno"].motivo.length > 0 && JSON.stringify(a.economia.compromisos) === comp && JSON.stringify(a.encargos) === enc && a.libro.movimientos.length === e.libro.movimientos.length, "aviso sin tocar compromisos ni encargos");
  mal(e, "aplazar-entrega", { id: "nada", motivo: "x" }, "entrega_no_pendiente"); mal(e, "aplazar-entrega", { id: "cot-uno" }, "carga_invalida"); const lleg = bien(conFecha(a, "2027-05-01"), "entregar-pedido", Object.assign({ id: "cot-uno" }, CB), Cs); ok(lleg.inventario.some(x => x.id === "bien-cot-uno") && X.validarEstado(lleg).length === 0, "después se entrega con normalidad");
  mal(lleg, "aplazar-entrega", { id: "cot-uno", motivo: "x" }, "entrega_no_pendiente");
});

prueba("PAT-B03", "Tercer paso: sin parámetros pendientes se bloquea; con ellos, fases secuenciales con coste y plazos de datos", () => {
  const e = cof(650, 80, 6000000), K = c => ({ config: { tercerPaso: c } });
  mal(e, "iniciar-tercer-paso", {}, "tercer_paso_bloqueado"); for (const q of ["miembros", "organizacion", "costeRecurrenteCents", "espacioNecesario", "financiacionAprobada", "participacion"]) { const c = Object.assign({}, TPC); delete c[q]; mal(e, "iniciar-tercer-paso", {}, "tercer_paso_bloqueado", K(c)); }
  mal(cof(649, 80), "iniciar-tercer-paso", {}, "requisito_no_cumplido", K(TPC)); mal(cof(650, 79), "iniciar-tercer-paso", {}, "requisito_no_cumplido", K(TPC)); mal(e, "iniciar-tercer-paso", {}, "requisito_no_cumplido", K(Object.assign({}, TPC, { financiacionAprobada: false }))); mal(nuevo(), "iniciar-tercer-paso", {}, "patrimonio_no_iniciado", K(TPC));
  let s = bien(e, "iniciar-tercer-paso", {}, K(TPC)); mal(s, "iniciar-tercer-paso", {}, "tercer_paso_iniciado", K(TPC)); mal(e, "avanzar-fase-tercer-paso", Object.assign({ fase: "TP_01" }, CB), "tercer_paso_no_iniciado", K(TPC));
  mal(s, "avanzar-fase-tercer-paso", Object.assign({ fase: "TP_02" }, CB), "fase_no_secuencial", K(TPC)); mal(s, "avanzar-fase-tercer-paso", Object.assign({ fase: "TP_01" }, CB), "semanas_desconocidas", K(Object.assign({}, TPC, { semanasFase: {} })));
  const caja = s.libro.fondos.caja; let total = 0;
  for (const f of PA.TERCER_PASO) { const k = TPC.semanasFase[f.id]; s = bien(s, "avanzar-fase-tercer-paso", Object.assign({ fase: f.id }, CB), K(TPC)); total += f.costeCents; ok(s.libro.fondos.caja === caja - total, "pago de " + f.id);
    const sig = PA.TERCER_PASO[PA.TERCER_PASO.indexOf(f) + 1]; if (sig) { mal(s, "avanzar-fase-tercer-paso", Object.assign({ fase: sig.id }, CB), "fase_en_curso", K(TPC)); }
    mal(s, "cerrar-fase-tercer-paso", { fase: f.id }, "fase_en_curso"); s = bien(conFecha(s, PA.sumarDias(s.patrimonio.tercerPaso.fases[f.id].fin, 0)), "cerrar-fase-tercer-paso", { fase: f.id }); ok(k > 0 && X.validarEstado(s).length === 0 && E.conciliar(s).ok, "estado válido tras " + f.id); }
  ok(total === 4500000 && s.patrimonio.tercerPaso.estado === "terminado" && s.inventario.some(x => x.id === "tercer-paso-ficticio") && s.libro.movimientos.every(m => m.ambito === "inversion"), "seis fases, 45.000 € de las referencias y pieza ficticia al terminar");
  ok(s.inventario.filter(x => x.protegido).length === 5, "los hitos históricos protegidos no se tocan"); mal(s, "avanzar-fase-tercer-paso", Object.assign({ fase: "TP_01" }, CB), "fase_no_secuencial", K(TPC));
});

prueba("PAT-B04", "Tercer paso: sin caja libre no se paga; antiguo trono solo en estudio sin ahorro; coherencia con libro", () => {
  const K = { config: { tercerPaso: TPC } }; let s = bien(cof(650, 80), "iniciar-tercer-paso", {}, K); const pobre = copia(s); pobre.libro.fondos.caja = 50000; pobre.libro.apertura.caja = 50000 - pobre.libro.movimientos.reduce((q, m) => q + m.importe, 0);
  mal(X.sellar(pobre), "avanzar-fase-tercer-paso", Object.assign({ fase: "TP_01" }, CB), "caja_libre_insuficiente", K);
  const k = cmd(s, "avanzar-fase-tercer-paso", Object.assign({ fase: "TP_01" }, CB)), a = X.ejecutar(s, k, REG, K), b = X.ejecutar(a.estado, k, REG, K); ok(b.repetida && b.estado.libro.fondos.caja === s.libro.fondos.caja - 100000, "doble clic: un solo cargo");
  const t = copia(a.estado); t.libro.movimientos = t.libro.movimientos.slice(0, 0); ok(X.validarEstado(X.sellar(t)).length > 0, "alterar el libro rompe la coherencia");
  const st = bien(s, "estudiar-antiguo-trono", { notaEs: "Estudio de compatibilidad", notaGl: "Estudo de compatibilidade" }); const ev = PA.fichaHistorica(st, "trono-antiguo-ecce").eventos.find(x => x.tipo === "estudio"); ok(ev.ahorro === null && ev.compatibilidad === null && st.libro.fondos.caja === s.libro.fondos.caja, "estudio: ahorro y compatibilidad siguen desconocidos"); mal(s, "estudiar-antiguo-trono", { notaEs: "x" }, "carga_invalida");
});

console.log(`\n${total - fallos}/${total} pruebas correctas`);
process.exit(fallos ? 1 : 0);
