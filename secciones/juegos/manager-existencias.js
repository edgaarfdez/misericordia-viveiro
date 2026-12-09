/* Cofradía Manager V3 · motor económico, subtrabajo C (CMV3-03-03): merchandising, existencias, ventas y costes sin doble contabilidad.
 * Sin DOM. Importes en céntimos enteros; unidades enteras. Cada comando pasa por ManagerContratos y escribe solo la porción `economia`
 * (y `inventario` en la reventa, con propietario «patrimonio» declarado).
 *
 * Reglas: stock inicial + compras recibidas − ventas − consumos = stock final ≥ 0. El libro es de caja: la compra paga el coste UNA vez
 * (gasto ordinario «merchandising-coste») y la venta cobra el ingreso bruto («merchandising»). El coste de ventas (coste medio del stock
 * vendido) NO genera ningún pago: se muestra aparte como margen. Los sobrantes se conservan. La demanda la aporta quien llama; nunca se inventa.
 * Reventa de bienes ficticios: solo sobre el coste pagado y con un porcentaje que debe venir de la configuración (ctx.config.reventaBps, ≤ 100 %):
 * sin ese parámetro la reventa no está disponible, porque el original no se ha recuperado y no se inventa. */
(function (global) {
  "use strict";
  const X = () => global.ManagerContratos, E = () => global.ManagerEconomia, DIN = () => X().dinero;
  const esObj = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const ENT = n => Number.isSafeInteger(n);
  const MENSAJES = Object.freeze({
    reventa_no_disponible: { es: "La reventa no está disponible: falta el porcentaje de reventa en la configuración.", gl: "A reventa non está dispoñible: falta a porcentaxe de reventa na configuración." },
    bien_protegido: { es: "Un bien protegido no puede venderse.", gl: "Un ben protexido non pode venderse." },
    bien_no_vendible: { es: "Este bien no se puede vender mientras esté prestado, expuesto, en restauración o sea de otra persona.", gl: "Este ben non se pode vender mentres estea prestado, exposto, en restauración ou sexa doutra persoa." },
    coste_desconocido: { es: "Se desconoce el coste pagado de ese bien: no se puede revender.", gl: "Descóñecese o custo pagado dese ben: non se pode revender." }
  });
  const msg = (c, i) => (MENSAJES[c] || E().MENSAJES[c] || E().MENSAJES.carga_invalida)[i === "gl" ? "gl" : "es"];
  const no = c => ({ codigo: c, mensaje: msg(c, "es") });
  const idOk = v => typeof v === "string" && E().RE_ID.test(v);
  const bilingue = c => E().texto(c.conceptoEs, 80) && E().texto(c.conceptoGl, 80);
  const stockDe = x => x.inicial + x.recibidas - x.vendidas - x.consumidas;
  const item = (e, id) => E().eco(e).existencias[id];

  const COMANDOS = {
    // Stock con el que empieza el seguimiento; el coste pagado antes debe declararse (0 solo si se indica expresamente)
    "registrar-existencias": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); if (c.id in E().eco(e).existencias) return no("ya_existe");
        return ENT(c.unidades) && c.unidades >= 0 && ENT(c.costeTotal) && c.costeTotal >= 0 && (c.unidades > 0 || c.costeTotal === 0) ? null : no("importe_invalido");
      },
      calcular: (b, c) => { const D = E().eco(b); D.existencias[c.id] = { inicial: c.unidades, costeInicial: c.costeTotal, recibidas: 0, vendidas: 0, consumidas: 0, costeStock: c.costeTotal, pagadoTotal: 0, ingresosBrutos: 0, costeVentas: 0, costeConsumos: 0 }; return { cambios: { economia: D }, resultado: { stock: c.unidades } }; } },
    "comprar-existencias": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); if (!item(e, c.id)) return no("no_existe");
        if (!ENT(c.unidades) || c.unidades <= 0 || !ENT(c.costeTotal) || c.costeTotal <= 0) return no("importe_invalido"); if (!bilingue(c)) return no("concepto_invalido");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente");
        return E().resumen(e).libre < c.costeTotal ? no("caja_libre_insuficiente") : null;
      },
      calcular: (b, c) => {
        const D = E().eco(b), x = D.existencias[c.id]; x.recibidas += c.unidades; x.costeStock += c.costeTotal; x.pagadoTotal += c.costeTotal;   // recibida y pagada: un único pago
        return { cambios: { economia: D }, movimientos: [Object.assign({ fondo: E().fondoDe(c), importe: -c.costeTotal }, E().meta({ ambito: "ordinario", categoria: "merchandising-coste", proyecto: "stock:" + c.id, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))], resultado: { stock: stockDe(x) } };
      } },
    "vender-existencias": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); if (!item(e, c.id)) return no("no_existe");
        if (!ENT(c.demanda) || c.demanda <= 0 || !ENT(c.precioUnitario) || c.precioUnitario <= 0 || !ENT(c.demanda * c.precioUnitario)) return no("importe_invalido");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente"); return bilingue(c) ? null : no("concepto_invalido");
      },
      calcular: (b, c) => {
        const D = E().eco(b), x = D.existencias[c.id], stock = stockDe(x), u = Math.min(c.demanda, stock);   // se vende como máximo lo que hay
        if (u === 0) return { cambios: {}, resultado: { vendidas: 0, insatisfecha: c.demanda, stock, ingreso: 0, costeVentas: 0 } };
        const ingreso = u * c.precioUnitario, coste = u === stock ? x.costeStock : DIN().proporcion(x.costeStock, u, stock);   // el coste sale del stock; no se paga otra vez
        x.vendidas += u; x.ingresosBrutos += ingreso; x.costeVentas += coste; x.costeStock -= coste;
        return { cambios: { economia: D }, movimientos: [Object.assign({ fondo: E().fondoDe(c), importe: ingreso }, E().meta({ ambito: "ordinario", categoria: "merchandising", proyecto: "stock:" + c.id, conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl }))],
          resultado: { vendidas: u, insatisfecha: c.demanda - u, stock: stock - u, ingreso, costeVentas: coste, margen: ingreso - coste } };
      } },
    "consumir-existencias": { propietario: "economia", escribe: ["economia"],
      validar: (e, c) => {
        if (!esObj(c) || !idOk(c.id)) return no("identificador_invalido"); const x = item(e, c.id); if (!x) return no("no_existe");
        if (!ENT(c.unidades) || c.unidades <= 0) return no("importe_invalido"); return c.unidades > stockDe(x) ? no("existencias_insuficientes") : null;
      },
      calcular: (b, c) => {
        const D = E().eco(b), x = D.existencias[c.id], stock = stockDe(x), coste = c.unidades === stock ? x.costeStock : DIN().proporcion(x.costeStock, c.unidades, stock);
        x.consumidas += c.unidades; x.costeConsumos += coste; x.costeStock -= coste;   // consumo interno: coste imputado, sin pago ni ingreso
        return { cambios: { economia: D }, resultado: { stock: stock - c.unidades, coste } };
      } },
    // Reventa de un bien ficticio no protegido: solo sobre el coste pagado, con un porcentaje ≤ 100 % de la configuración (nunca el precio de lista)
    "vender-bien": { propietario: ["economia", "patrimonio"], escribe: ["economia", "inventario"],
      validar: (e, c, ctx) => {
        if (!esObj(c) || typeof c.id !== "string" || !c.id) return no("identificador_invalido"); const b = e.inventario.find(x => x.id === c.id); if (!b) return no("no_existe");
        const bps = ctx && ctx.config && ctx.config.reventaBps; if (!ENT(bps) || bps < 0 || bps > 10000) return no("reventa_no_disponible");
        if (b.protegido === true) return no("bien_protegido"); if (b.prestado === true || b.expuesto === true || b.comprometido === true || b.propiedad === "ajena") return no("bien_no_vendible"); if (!ENT(b.costePagado) || b.costePagado < 0) return no("coste_desconocido");
        if (!Object.prototype.hasOwnProperty.call(e.libro.fondos, E().fondoDe(c))) return no("fondo_inexistente"); return bilingue(c) ? null : no("concepto_invalido");
      },
      calcular: (b, c, api, ctx) => {
        const bien = b.inventario.find(x => x.id === c.id), valor = DIN().porcentajeBps(bien.costePagado, ctx.config.reventaBps), movs = [];
        if (valor > 0) movs.push(Object.assign({ fondo: E().fondoDe(c), importe: valor }, E().meta({ ambito: "inversion", categoria: "venta-bien", proyecto: c.id.slice(0, 60), conceptoEs: c.conceptoEs, conceptoGl: c.conceptoGl })));
        return { cambios: { inventario: b.inventario.filter(x => x.id !== c.id) }, movimientos: movs, resultado: { ingreso: valor, costePagado: bien.costePagado } };
      } }
  };
  const REGISTRO = Object.freeze(Object.assign({}, global.ManagerFinanciacion ? global.ManagerFinanciacion.REGISTRO : (global.ManagerEconomia ? global.ManagerEconomia.COMANDOS : {}), COMANDOS));
  global.ManagerExistencias = Object.freeze({ MENSAJES, mensaje: msg, COMANDOS: Object.freeze(COMANDOS), REGISTRO, stockDe });
})(typeof window !== "undefined" ? window : globalThis);
