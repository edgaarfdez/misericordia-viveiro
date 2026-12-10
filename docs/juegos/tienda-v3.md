# Tienda y catálogo V3 (CMV3-05)

Rama `cmv3-04-cofrades-cuotas` (apilada: 02 → 03 → 04 → 05). Módulo sin DOM `secciones/juegos/manager-tienda.js`; **no cargado por ninguna página**. Pruebas: `node scripts/pruebas_tienda.mjs` (TIE-A01..A11; T05-01..03 = A01..A03). Fixtures de prueba en `scripts/datos-prueba/tienda/` (copia de los datos del kit: 10 referencias parciales, distribución esperada, esquema).

## Estado real del catálogo
Las 100 filas originales **no están recuperadas**: solo existen las 10 referencias `REF_` con precio (5.000, 15.000, 30.000, 10.000, 12.000, 40.000, 60.000, 20.000, 100.000 y 45.000 €), todas parciales y deshabilitadas. El módulo no contiene ningún artículo: el catálogo es dato (`ctx.catalogo = {version, articulos}`). Las 9 categorías esperadas suman 100 y `estadoCatalogo` nunca declara completo un catálogo parcial (0 de 100 completas). Los artículos de las pruebas son fixtures inventados.

## Qué hay
- Contrato de artículo: campos de `adquisicion.schema.json` + `espacio` + `contrato {anticipoBps, reembolsoBps}`; `null`/ausente = desconocido (ni 0, ni gratis, ni entrega inmediata); `price_cents` 0 no se admite; acciones 0–3. Solo se ofrece lo verificado, habilitado y completo. «Sin requisitos» se declara con `{ninguno:true}` (distinto de `null`).
- Requisitos como datos, sin eval: `all/any/ninguno/nivel/cantidad/activo/capacidad/cofrades`, evaluación tri-estado (desconocido no cuenta como cumplido).
- Flujo: `cotizar-articulo` (cotización congelada con versión del catálogo y vencimiento, oferta opcional) → `confirmar-compra` (reutiliza `formalizar-pedido`: anticipo, compromiso, acciones, espacio reservado; rechazos sin mutación) → `entregar-pedido` (inventario solo al recibir, por fecha del estado: avance rápido o semanal = misma transición) → `cancelar-compra` (reembolso por cláusula) → `vender-articulo`.
- Ofertas: id y caducidad guardados; rango de referencia 5–15 %; no se generan solas (rareza y periodicidad originales pendientes).
- Reventa: sobre coste realmente pagado, porcentaje configurado 40–70 % (referencia); excluye protegidos, prestados, expuestos, comprometidos y artículos con capacidad (ocupación sin verificar); 12 ciclos comprar-vender con descuento máximo pierden dinero cada vez.
- Encargos: `presupuestarEncargo` suma opciones válidas de tablas aportadas (precio y plazo = máximo); texto libre, grupos ajenos u opciones sin precio se rechazan.
- Invariantes: pedido ↔ encargo coherentes, `adquiridos = entregados − vendidos`, cotizaciones/ofertas válidas; detectados aunque se rehaga el checksum.

## Pendiente / bloqueado
- Catálogo original (100 filas), precios/plazos/efectos reales, rareza y periodicidad de ofertas, tabla de equilibrio §47 (requiere datos).
- Reloj (kit 09): no hay avance de fecha ni entrega automática; el espacio libre (`ctx.espacioLibre`) y la capacidad vienen de instalaciones/patrimonio (kit 07).
- Pagos fraccionados más allá de anticipo+liquidación, editor visual de encargos, UI de tienda (categorías, comparación, teclado, móvil), logros relacionados.
- Revisión independiente pendiente; sin conectar al motor 2.0.
