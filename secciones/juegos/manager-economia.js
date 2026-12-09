/* Cofradía Manager V3 · motor económico, subtrabajo A (CMV3-03-01): libro mayor, conciliación, fondos y presupuestos.
 * Sin DOM. Todo importe es un entero seguro en céntimos de euro. Los comandos pasan por la tubería de ManagerContratos
 * (validar → calcular → invariantes → persistir): propietario «economia». El saldo solo cambia por movimientos del libro;
 * los sobres de presupuesto, fondos finalistas, compromisos y préstamos viven en la porción `economia`.
 *
 * Cubre de 02_ESPECIFICACIONES «Libro mayor y saldos» y los fondos/presupuestos; los préstamos (cotización, calendario, límites),
 * la compra completa (acciones, cancelación) y las existencias son de B y C. Aquí solo hay las primitivas de principal que el libro necesita.
 * Categorías: las del escenario §40 y las citadas en la especificación; son de referencia y no sustituyen a las originales que se recuperen. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, DIN = () => X().dinero;
  const copia = x => JSON.parse(JSON.stringify(x));
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const RE_ID = /^[a-z][a-z0-9_-]{1,39}$/, LIM_ELEMENTOS = 500;

  // ---------- Clasificación del libro ----------
  const AMBITOS = Object.freeze(["ordinario", "inversion", "financiacion", "recompensa", "transferencia"]);
  const CATEGORIAS = Object.freeze({
    ordinario: { ingreso: ["cuotas", "donaciones", "merchandising", "recaudaciones", "colaboradores", "otros"],
      gasto: ["procesion-bandas", "cultos", "patrimonio", "instalaciones", "merchandising-coste", "accion-social", "grupo-joven", "administracion", "mantenimiento", "intereses"] },
    inversion: { ingreso: ["venta-bien", "reembolso-encargo"], gasto: ["compra-bien", "anticipo-encargo", "liquidacion-encargo"] },
    financiacion: { ingreso: ["prestamo-desembolso"], gasto: ["prestamo-amortizacion"] },
    recompensa: { ingreso: ["premio-logro", "premio-nivel"], gasto: [] },
    transferencia: { ingreso: ["transferencia-interna"], gasto: ["transferencia-interna"] }
  });
  const signoValido = m => {
    const c = CATEGORIAS[m.ambito]; if (!c || !Number.isSafeInteger(m.importe) || m.importe === 0) return false;
    return (m.importe > 0 ? c.ingreso : c.gasto).includes(m.categoria);
  };

  // ---------- Mensajes ES/GL (cada código de rechazo tiene los dos idiomas) ----------
  const MENSAJES = Object.freeze({
    importe_invalido: { es: "El importe debe ser un número entero de céntimos mayor que cero.", gl: "O importe debe ser un número enteiro de céntimos maior que cero." },
    clasificacion_invalida: { es: "Ámbito o categoría no válidos para este movimiento.", gl: "Ámbito ou categoría non válidos para este movemento." },
    concepto_invalido: { es: "Falta el concepto en castellano o en gallego.", gl: "Falta o concepto en castelán ou en galego." },
    fondo_inexistente: { es: "El fondo indicado no existe.", gl: "O fondo indicado non existe." },
    caja_libre_insuficiente: { es: "No hay tesorería libre suficiente.", gl: "Non hai tesouraría libre suficiente." },
    fondo_finalista_otro_fin: { es: "Un fondo finalista solo financia su fin.", gl: "Un fondo finalista só financia o seu fin." },
    fondo_finalista_insuficiente: { es: "El fondo finalista no alcanza.", gl: "O fondo finalista non chega." },
    identificador_invalido: { es: "Identificador no válido.", gl: "Identificador non válido." },
    ya_existe: { es: "Ya existe un elemento con ese identificador.", gl: "Xa existe un elemento con ese identificador." },
    existencias_insuficientes: { es: "No hay existencias suficientes.", gl: "Non hai existencias suficientes." },
    no_existe: { es: "No existe el elemento indicado.", gl: "Non existe o elemento indicado." },
    sobre_insuficiente: { es: "El sobre de origen no tiene saldo de previsión suficiente.", gl: "O sobre de orixe non ten saldo de previsión suficiente." },
    fondos_iguales: { es: "El origen y el destino son el mismo.", gl: "A orixe e o destino son o mesmo." },
    fondo_con_compromisos: { es: "El fondo tiene compromisos asociados.", gl: "O fondo ten compromisos asociados." },
    prestamo_estado: { es: "El préstamo no está en un estado que permita esta operación.", gl: "O préstamo non está nun estado que permita esta operación." },
    exceso_amortizacion: { es: "No se puede amortizar más de la deuda pendiente.", gl: "Non se pode amortizar máis da débeda pendente." },
    carga_invalida: { es: "Datos de la operación no válidos.", gl: "Datos da operación non válidos." }
  });
  const mensaje = (codigo, idioma) => (MENSAJES[codigo] || MENSAJES.carga_invalida)[idioma === "gl" ? "gl" : "es"];
  const no = codigo => ({ codigo, mensaje: mensaje(codigo, "es") });

  // ---------- Porción economia ----------
  const vacia = () => ({ v: 1, sobres: {}, finalistas: {}, compromisos: {}, prestamos: {}, obligaciones: {}, existencias: {} });
  const eco = e => Object.assign(vacia(), e.economia);
  const ENT = Number.isSafeInteger;
  const suma = a => a.reduce((s, v) => s + v, 0);

  function problemasEconomia(e) {
    const p = [], E = eco(e), mal = m => p.push(m);
    if (E.v !== 1) mal("versión de la porción");
    for (const k of ["sobres", "finalistas", "compromisos", "prestamos"]) if (!esObj(E[k]) || Object.keys(E[k]).length > LIM_ELEMENTOS) { mal(k + " no válido"); return p; }
    for (const [id, v] of Object.entries(E.sobres)) if (!RE_ID.test(id) || !ENT(v) || v < 0) mal("sobre " + id);
    for (const [id, f] of Object.entries(E.finalistas)) if (!RE_ID.test(id) || !esObj(f) || !RE_ID.test(f.fin || "") || !ENT(f.asignado) || !ENT(f.usado) || f.usado < 0 || f.usado > f.asignado) mal("fondo finalista " + id);
    for (const [id, c] of Object.entries(E.compromisos)) {
      if (!RE_ID.test(id) || !esObj(c) || !ENT(c.importe) || c.importe <= 0 || typeof c.ref !== "string" || c.ref.length > 80 || !AMBITOS.includes(c.ambito)) mal("compromiso " + id);
      else if (c.fondo !== undefined && c.fondo !== null && !E.finalistas[c.fondo]) mal("compromiso " + id + ": fondo finalista inexistente");
    }
    if (!esObj(E.obligaciones) || Object.keys(E.obligaciones).length > LIM_ELEMENTOS) { mal("obligaciones no válido"); return p; }
    for (const [id, o] of Object.entries(E.obligaciones)) if (!RE_ID.test(id) || !esObj(o) || !ENT(o.importe) || o.importe <= 0 || !ENT(o.principal) || o.principal < 0 || !ENT(o.interes) || o.interes < 0 || o.principal + o.interes !== o.importe || typeof o.tipo !== "string") mal("obligación " + id);
    for (const [id, l] of Object.entries(E.prestamos)) if (!RE_ID.test(id) || !esObj(l) || !ENT(l.principal) || l.principal <= 0 || !ENT(l.desembolsado) || !ENT(l.amortizado) || l.desembolsado < 0 || l.desembolsado > l.principal || l.amortizado < 0 || l.amortizado > l.desembolsado) mal("préstamo " + id);
    // Calendario de los préstamos contratados: enteros, último saldo cero, principal = suma de cuotas, pagadas coherentes con lo amortizado
    for (const [id, l] of Object.entries(E.prestamos)) {
      if (l.calendario === undefined) continue;
      const cal = l.calendario; let ok = Array.isArray(cal) && cal.length > 0 && cal.length <= 40 && ENT(l.pagadas) && l.pagadas >= 0 && l.pagadas <= cal.length;
      if (ok) { let paid = 0, prev = l.principal; for (let i = 0; i < cal.length; i++) { const c = cal[i], ant = c && c.anticipada === undefined ? 0 : (c && c.anticipada);   // «anticipada»: amortización voluntaria al comienzo del periodo
        if (!esObj(c) || c.cuota !== i + 1 || !ENT(c.principal) || c.principal < 0 || !ENT(ant) || ant < 0 || !ENT(c.interes) || c.interes < 0 || c.saldoFinal !== prev - ant - c.principal || c.saldoFinal < 0) { ok = false; break; }
        prev = c.saldoFinal; paid += ant + (i < l.pagadas ? c.principal : 0); }
        const enObl = suma(Object.values(E.obligaciones).filter(o => o.prestamo === id).map(o => o.principal));
        if (ok && (prev !== 0 || (l.pagadas <= cal.length && l.amortizado + enObl < paid))) ok = false; }
      if (!ok) mal("calendario del préstamo " + id);
    }
    // Clasificación del libro (movimientos sin clasificar se admiten: no se cuentan como ordinarios; ver resumen)
    const L = e.libro, netoTransf = {};
    for (const m of L.movimientos) {
      if (m.ambito === undefined && m.categoria === undefined) continue;
      if (!signoValido(m)) { mal("movimiento " + m.id + ": ámbito/categoría/signo"); continue; }
      if (m.ambito !== "transferencia" && (typeof m.conceptoEs !== "string" || !m.conceptoEs || typeof m.conceptoGl !== "string" || !m.conceptoGl)) mal("movimiento " + m.id + ": falta concepto ES/GL");
      if (m.ambito === "transferencia") netoTransf[m.operationId] = (netoTransf[m.operationId] || 0) + m.importe;
    }
    for (const [op, n] of Object.entries(netoTransf)) if (n !== 0) mal("las transferencias de " + op + " no suman cero");
    // Existencias: stock = inicial + recibidas − vendidas − consumidas ≥ 0; el coste se conserva; ventas y pagos del libro coinciden con los contadores
    if (!esObj(E.existencias) || Object.keys(E.existencias).length > LIM_ELEMENTOS) mal("existencias no válido");
    else for (const [id, x] of Object.entries(E.existencias)) {
      const campos = ["inicial", "costeInicial", "recibidas", "vendidas", "consumidas", "costeStock", "pagadoTotal", "ingresosBrutos", "costeVentas", "costeConsumos"];
      if (!RE_ID.test(id) || !esObj(x) || !campos.every(k => ENT(x[k]) && x[k] >= 0)) { mal("existencias " + id); continue; }
      const stock = x.inicial + x.recibidas - x.vendidas - x.consumidas;
      if (stock < 0) mal("existencias " + id + ": stock negativo");
      if (x.costeInicial + x.pagadoTotal !== x.costeStock + x.costeVentas + x.costeConsumos) mal("existencias " + id + ": el coste no se conserva");
      if (stock === 0 && x.costeStock !== 0) mal("existencias " + id + ": coste sin unidades");
      const pag = -suma(L.movimientos.filter(m => m.proyecto === "stock:" + id && m.categoria === "merchandising-coste").map(m => m.importe)), ing = suma(L.movimientos.filter(m => m.proyecto === "stock:" + id && m.categoria === "merchandising").map(m => m.importe));
      if (pag !== x.pagadoTotal) mal("existencias " + id + ": los pagos del libro no coinciden con lo comprado");
      if (ing !== x.ingresosBrutos) mal("existencias " + id + ": los cobros del libro no coinciden con lo vendido");
    }
    // Conciliación: la tesorería es la apertura más los movimientos; la deuda del libro coincide con la de los préstamos
    const aper = suma(Object.values(L.apertura)), tes = suma(Object.values(L.fondos)), movs = suma(L.movimientos.map(m => m.importe));
    if (tes !== aper + movs) mal("tesorería ≠ apertura + movimientos");
    const clasificados = L.movimientos.every(m => m.ambito !== undefined);
    const rec = suma(L.movimientos.filter(m => m.categoria === "prestamo-desembolso").map(m => m.importe)), amo = -suma(L.movimientos.filter(m => m.categoria === "prestamo-amortizacion").map(m => m.importe));
    const dP = suma(Object.values(E.prestamos).map(l => l.desembolsado)), aP = suma(Object.values(E.prestamos).map(l => l.amortizado));
    if (rec !== dP || amo !== aP) { if (clasificados || rec > dP || amo > aP) mal("la deuda del libro no coincide con los préstamos"); }
    return p;
  }

  // ---------- Resumen y conciliación ----------
  function reservas(e) {
    const E = eco(e), rest = {}; let restringido = 0, comprometido = 0, extra = 0;
    for (const id of Object.keys(E.finalistas).sort()) { rest[id] = E.finalistas[id].asignado - E.finalistas[id].usado; restringido += rest[id]; }
    for (const id of Object.keys(E.compromisos).sort()) {
      const c = E.compromisos[id]; comprometido += c.importe; let cub = 0;
      if (c.fondo && rest[c.fondo] !== undefined) { cub = Math.min(c.importe, rest[c.fondo]); rest[c.fondo] -= cub; }   // la parte cubierta por el fondo no se cuenta dos veces
      extra += c.importe - cub;
    }
    return { restringido, comprometido, comprometidoLibre: extra };
  }
  function resumen(e, opc) {
    opc = opc || {};
    const L = e.libro, E = eco(e), M = L.movimientos, tesoreria = suma(Object.values(L.fondos)), R = reservas(e);
    const ing = cat => suma(M.filter(m => m.ambito === "ordinario" && m.importe > 0 && (!cat || m.categoria === cat)).map(m => m.importe));
    const gas = cat => -suma(M.filter(m => m.ambito === "ordinario" && m.importe < 0 && (!cat || m.categoria === cat)).map(m => m.importe));
    const principalRecibido = suma(M.filter(m => m.categoria === "prestamo-desembolso").map(m => m.importe)), principalAmortizado = -suma(M.filter(m => m.categoria === "prestamo-amortizacion").map(m => m.importe));
    const deuda = principalRecibido - principalAmortizado, sinClasificar = M.filter(m => m.ambito === undefined && m.categoria === undefined);
    const r = {
      tesoreria, restringido: R.restringido, comprometido: R.comprometido, comprometidoSinFondo: R.comprometidoLibre, libre: tesoreria - R.restringido - R.comprometidoLibre,
      descubierto: tesoreria - R.restringido - R.comprometidoLibre < 0,
      ingresosOrdinarios: ing(), gastosOrdinarios: gas(), intereses: gas("intereses"), resultadoOrdinario: ing() - gas(),
      inversiones: -suma(M.filter(m => m.ambito === "inversion").map(m => m.importe)), principalRecibido, principalAmortizado, deuda,
      recompensas: suma(M.filter(m => m.ambito === "recompensa").map(m => m.importe)),
      valorExistencias: suma(Object.values(E.existencias).map(x => x.costeStock)),
      margenMerchandising: { ingresoBruto: suma(Object.values(E.existencias).map(x => x.ingresosBrutos)), costeVentas: suma(Object.values(E.existencias).map(x => x.costeVentas)), margen: suma(Object.values(E.existencias).map(x => x.ingresosBrutos - x.costeVentas)) },
      sobresAsignados: suma(Object.values(E.sobres)), obligacionesTotales: suma(Object.values(E.obligaciones).map(o => o.importe)), obligacionesDevengadas: suma(Object.values(E.obligaciones).map(o => o.importe - o.principal)), movimientosSinClasificar: sinClasificar.length, importeSinClasificar: suma(sinClasificar.map(m => m.importe)),
      completo: sinClasificar.length === 0, patrimonioNeto: null, motivoPatrimonioNeto: "falta el valor simulado de los activos, las obligaciones devengadas y el criterio de valoración"
    };
    // Patrimonio neto simulado: solo con criterio declarado y datos explícitos; un dato desconocido no vale cero
    if (opc.criterioValoracion && ENT(opc.valorActivos) && ENT(opc.obligacionesDevengadas) && opc.valorActivos >= 0 && opc.obligacionesDevengadas >= 0) {
      r.patrimonioNeto = tesoreria + opc.valorActivos - deuda - opc.obligacionesDevengadas; r.motivoPatrimonioNeto = null; r.criterioValoracion = String(opc.criterioValoracion).slice(0, 120);
    }
    return r;
  }
  function conciliar(e) {
    const p = problemasEconomia(e), r = resumen(e), L = e.libro;
    return { ok: p.length === 0, problemas: p, tesoreria: r.tesoreria, esperada: suma(Object.values(L.apertura)) + suma(L.movimientos.map(m => m.importe)), resumen: r };
  }

  // ---------- Comandos ----------
  const meta = c => ({ ambito: c.ambito, categoria: c.categoria, proyecto: c.proyecto, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl });
  const texto = (v, n) => typeof v === "string" && v.trim().length > 0 && v.length <= n;
  function validarMov(e, c, signo) {
    if (!esObj(c) || !ENT(c.importe) || c.importe <= 0) return no("importe_invalido");
    const cat = CATEGORIAS[c.ambito]; if (!cat || c.ambito === "transferencia" || !(signo > 0 ? cat.ingreso : cat.gasto).includes(c.categoria) || (c.ambito === "financiacion")) return no("clasificacion_invalida");
    if (!texto(c.conceptoEs, 80) || !texto(c.conceptoGl, 80)) return no("concepto_invalido");
    if (c.proyecto !== undefined && !texto(c.proyecto, 60)) return no("carga_invalida");
    const f = c.fondo === undefined ? "caja" : c.fondo; if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, f)) return no("fondo_inexistente");
    return null;
  }
  const fondoDe = c => (c.fondo === undefined ? "caja" : c.fondo);
  const COMANDOS = {
    "registrar-ingreso": { propietario: "economia", escribe: [],
      validar: (e, c) => validarMov(e, c, 1),
      calcular: (b, c) => ({ movimientos: [Object.assign({ fondo: fondoDe(c), importe: c.importe }, meta(c))], resultado: { importe: c.importe } }) },
    "registrar-gasto": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        const q = validarMov(e, c, -1); if (q) return q;
        if (c.finalista !== undefined) {
          const F = eco(e).finalistas[c.finalista]; if (!F) return no("no_existe");
          if (F.fin !== c.categoria && F.fin !== c.proyecto) return no("fondo_finalista_otro_fin");
          if (F.asignado - F.usado < c.importe) return no("fondo_finalista_insuficiente");
        } else if (resumen(e).libre < c.importe) return no("caja_libre_insuficiente");
        return null;
      },
      calcular: (b, c) => {
        const cambios = {}, E = eco(b);
        if (c.finalista !== undefined) { E.finalistas[c.finalista].usado += c.importe; cambios.economia = E; }
        return { cambios, movimientos: [Object.assign({ fondo: fondoDe(c), importe: -c.importe }, meta(c))], resultado: { importe: c.importe } };
      } },
    "transferir-fondos": { propietario: "economia", escribe: [],
      validar: (e, c) => {
        if (!esObj(c) || !ENT(c.importe) || c.importe <= 0) return no("importe_invalido");
        for (const f of [c.de, c.a]) if (typeof f !== "string" || !Object.prototype.hasOwnProperty.call(e.libro.fondos, f)) return no("fondo_inexistente");
        if (c.de === c.a) return no("fondos_iguales");
        return texto(c.conceptoEs, 80) && texto(c.conceptoGl, 80) ? null : no("concepto_invalido");
      },
      calcular: (b, c) => { const m = { ambito: "transferencia", categoria: "transferencia-interna", conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl };
        return { movimientos: [Object.assign({ fondo: c.de, importe: -c.importe }, m), Object.assign({ fondo: c.a, importe: c.importe }, m)], resultado: { importe: c.importe } }; } },
    // Sobres de previsión: no son pagos ni ingresos; no se pierde nada al redistribuir (la penalización del motor 2.0 no se aplica y se muestra como 0)
    "establecer-sobres": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => (esObj(c) && esObj(c.sobres) && Object.keys(c.sobres).length > 0 && Object.keys(c.sobres).length <= 40 && Object.entries(c.sobres).every(([k, v]) => RE_ID.test(k) && ENT(v) && v >= 0)) ? null : no("carga_invalida"),
      calcular: (b, c) => { const E = eco(b); E.sobres = Object.assign({}, c.sobres); return { cambios: { economia: E }, resultado: { asignado: suma(Object.values(E.sobres)) } }; } },
    "reasignar-sobres": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !ENT(c.importe) || c.importe <= 0) return no("importe_invalido");
        const S = eco(e).sobres; if (!RE_ID.test(c.de || "") || !RE_ID.test(c.a || "")) return no("identificador_invalido");
        if (!(c.de in S) || !(c.a in S)) return no("no_existe"); if (c.de === c.a) return no("fondos_iguales");
        return S[c.de] < c.importe ? no("sobre_insuficiente") : null;
      },
      calcular: (b, c) => { const E = eco(b); E.sobres[c.de] -= c.importe; E.sobres[c.a] += c.importe; return { cambios: { economia: E }, resultado: { importe: c.importe, perdida: 0 } }; } },
    "crear-fondo-finalista": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !RE_ID.test(c.id || "") || !RE_ID.test(c.fin || "")) return no("identificador_invalido");
        if (!ENT(c.importe) || c.importe <= 0) return no("importe_invalido");
        if (c.id in eco(e).finalistas) return no("ya_existe");
        return resumen(e).libre < c.importe ? no("caja_libre_insuficiente") : null;
      },
      calcular: (b, c) => { const E = eco(b); E.finalistas[c.id] = { fin: c.fin, asignado: c.importe, usado: 0 }; return { cambios: { economia: E }, resultado: { id: c.id } }; } },
    "liberar-fondo-finalista": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !RE_ID.test(c.id || "")) return no("identificador_invalido");
        const E = eco(e); if (!(c.id in E.finalistas)) return no("no_existe");
        return Object.values(E.compromisos).some(k => k.fondo === c.id) ? no("fondo_con_compromisos") : null;
      },
      calcular: (b, c) => { const E = eco(b), F = E.finalistas[c.id], libera = F.asignado - F.usado; if (F.usado === 0) delete E.finalistas[c.id]; else F.asignado = F.usado; return { cambios: { economia: E }, resultado: { liberado: libera } }; } },
    "reservar-compromiso": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !RE_ID.test(c.id || "") || typeof c.ref !== "string" || !c.ref || c.ref.length > 80) return no("identificador_invalido");
        if (!ENT(c.importe) || c.importe <= 0) return no("importe_invalido");
        if (!AMBITOS.includes(c.ambito) || c.ambito === "transferencia") return no("clasificacion_invalida");
        const E = eco(e); if (c.id in E.compromisos) return no("ya_existe");
        if (c.fondo !== undefined && !(c.fondo in E.finalistas)) return no("no_existe");
        const antes = resumen(e), tras = reservas(Object.assign({}, e, { economia: Object.assign({}, E, { compromisos: Object.assign({}, E.compromisos, { [c.id]: { importe: c.importe, ref: c.ref, ambito: c.ambito, fondo: c.fondo } }) }) }));
        return antes.tesoreria - tras.restringido - tras.comprometidoLibre < 0 ? no("caja_libre_insuficiente") : null;
      },
      calcular: (b, c) => { const E = eco(b); E.compromisos[c.id] = { importe: c.importe, ref: c.ref, ambito: c.ambito }; if (c.fondo !== undefined) E.compromisos[c.id].fondo = c.fondo; return { cambios: { economia: E }, resultado: { id: c.id } }; } },
    "cancelar-compromiso": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => (!esObj(c) || !RE_ID.test(c.id || "")) ? no("identificador_invalido") : (c.id in eco(e).compromisos ? null : no("no_existe")),
      calcular: (b, c) => { const E = eco(b), k = E.compromisos[c.id]; delete E.compromisos[c.id]; return { cambios: { economia: E }, resultado: { liberado: k.importe } }; } },
    "liquidar-compromiso": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !RE_ID.test(c.id || "")) return no("identificador_invalido");
        const k = eco(e).compromisos[c.id]; if (!k) return no("no_existe");
        const q = validarMov(e, Object.assign({}, c, { importe: k.importe, ambito: k.ambito }), -1); return q;
      },
      calcular: (b, c) => {
        const E = eco(b), k = E.compromisos[c.id];
        if (k.fondo) E.finalistas[k.fondo].usado += k.importe;
        delete E.compromisos[c.id];
        return { cambios: { economia: E }, movimientos: [Object.assign({ fondo: fondoDe(c), importe: -k.importe }, meta(Object.assign({}, c, { ambito: k.ambito })))], resultado: { pagado: k.importe } };
      } },
    // Primitivas de principal (B añadirá cotización, calendario y límites sobre ellas)
    "registrar-prestamo": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => (!esObj(c) || !RE_ID.test(c.id || "")) ? no("identificador_invalido") : (!ENT(c.principal) || c.principal <= 0 ? no("importe_invalido") : (c.id in eco(e).prestamos ? no("ya_existe") : null)),
      calcular: (b, c) => { const E = eco(b); E.prestamos[c.id] = { principal: c.principal, desembolsado: 0, amortizado: 0 }; return { cambios: { economia: E }, resultado: { id: c.id } }; } },
    "desembolsar-prestamo": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !RE_ID.test(c.id || "")) return no("identificador_invalido");
        const l = eco(e).prestamos[c.id]; if (!l) return no("no_existe"); if (l.desembolsado !== 0) return no("prestamo_estado");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, fondoDe(c))) return no("fondo_inexistente");
        return texto(c.conceptoEs, 80) && texto(c.conceptoGl, 80) ? null : no("concepto_invalido");
      },
      calcular: (b, c) => { const E = eco(b), l = E.prestamos[c.id]; l.desembolsado = l.principal;
        return { cambios: { economia: E }, movimientos: [Object.assign({ fondo: fondoDe(c), importe: l.principal }, meta({ ambito: "financiacion", categoria: "prestamo-desembolso", conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))], resultado: { principal: l.principal } }; } },
    "amortizar-prestamo": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !RE_ID.test(c.id || "")) return no("identificador_invalido");
        const l = eco(e).prestamos[c.id]; if (!l) return no("no_existe"); if (l.desembolsado === 0 || l.calendario !== undefined) return no("prestamo_estado");
        if (!ENT(c.importe) || c.importe <= 0) return no("importe_invalido"); if (c.importe > l.desembolsado - l.amortizado) return no("exceso_amortizacion");
        if (c.intereses !== undefined && (!ENT(c.intereses) || c.intereses <= 0)) return no("importe_invalido");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, fondoDe(c))) return no("fondo_inexistente");
        return texto(c.conceptoEs, 80) && texto(c.conceptoGl, 80) ? null : no("concepto_invalido");
      },
      calcular: (b, c) => {
        const E = eco(b), l = E.prestamos[c.id]; l.amortizado += c.importe;
        const movs = [Object.assign({ fondo: fondoDe(c), importe: -c.importe }, meta({ ambito: "financiacion", categoria: "prestamo-amortizacion", conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))];
        if (c.intereses) movs.push(Object.assign({ fondo: fondoDe(c), importe: -c.intereses }, meta({ ambito: "ordinario", categoria: "intereses", conceptoEs: "Intereses de " + c.id, conceptoGl: "Xuros de " + c.id })));
        return { cambios: { economia: E }, movimientos: movs, resultado: { deudaPendiente: l.desembolsado - l.amortizado } };
      } }
  };

  // Escenario de equilibrio (§40): se valida y se convierte en operaciones; nunca es renta garantizada
  function escenario(d) {
    if (!esObj(d) || d.unit !== "centimos" || d.status !== "escenario_no_garantizado") throw new Error("escenario no válido (unidad o estado)");
    const t = o => { if (!esObj(o) || !Object.values(o).every(v => ENT(v) && v >= 0)) throw new Error("escenario con importes no enteros"); return suma(Object.values(o)); };
    const ingresos = t(d.income), gastos = t(d.expense), asignado = t(d.allocations);
    return { ingresos, gastos, superavit: ingresos - gastos, asignado, garantizado: false, miembros: d.members };
  }

  // Auditoría de recompensas (§11, §40): son del juego, no ingresos ordinarios de una cofradía real; aquí solo se mide, no se recortan
  function auditarRecompensas(premiosLogros, premiosNiveles, ref) {
    for (const [v, n] of [[premiosLogros, "logros"], [premiosNiveles, "niveles"]]) if (!ENT(v) || v < 0) throw new Error("premios de " + n + " no válidos");
    ref = ref || {}; const total = premiosLogros + premiosNiveles;
    const r = { premiosLogros, premiosNiveles, total, ambito: "recompensa", cuentaComoIngresoOrdinario: false, recortado: false };
    if (ENT(ref.tesoreriaInicial) && ref.tesoreriaInicial > 0) r.vecesTesoreriaInicial = Math.round(total * 100 / ref.tesoreriaInicial) / 100;
    if (ENT(ref.superavitAnual) && ref.superavitAnual > 0) r.aniosDeSuperavit = Math.round(total * 100 / ref.superavitAnual) / 100;
    r.aviso = "No se reducen recompensas aprobadas para equilibrar; cualquier ajuste requiere documentarlo y pedir autorización";
    return r;
  }

  global.ManagerEconomia = Object.freeze({ ENT, suma, eco, no, RE_ID, texto, fondoDe, meta, AMBITOS, CATEGORIAS, MENSAJES, mensaje, COMANDOS: Object.freeze(COMANDOS), problemas: problemasEconomia, resumen, conciliar, reservas, escenario, auditarRecompensas, signoValido });
})(typeof window !== "undefined" ? window : globalThis);
