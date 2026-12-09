# Motor económico V3 (CMV3-03)

Rama `cmv3-02-arquitectura-guardados` (continúa el kit 02; desde afc5a10). Módulos sin DOM, **no cargados por ninguna página** (`datos/juegos/juegos.json` y CSP sin cambios); el motor 2.0 sigue usando unidades ficticias y sus propias ranuras.
Pruebas: `node scripts/pruebas_economia.mjs` (A), `pruebas_financiacion.mjs` (B), `pruebas_existencias.mjs` (C).

## A · Libro mayor, conciliación, fondos y presupuestos (`manager-economia.js`)
- Todo importe es entero seguro en céntimos; sin flotantes (`parseFloat`/`toFixed` ausentes y comprobado). Porcentajes con puntos básicos y redondeo mitad hacia arriba (`dinero.porcentajeBps`).
- Cada movimiento clasificado lleva ámbito (`ordinario`, `inversion`, `financiacion`, `recompensa`, `transferencia`), categoría, signo coherente, concepto ES **y** GL, proyecto opcional y fecha de juego; el `operationId` y el `id` los fija el libro. La carrera es la del estado (no se repite en cada movimiento).
- Resultado ordinario = ingresos ordinarios − gastos ordinarios (incluye intereses); préstamo, principal amortizado, inversiones, premios y transferencias quedan fuera. Una transferencia suma cero y no es ingreso ni gasto.
- Tesorería = suma de fondos del libro (= apertura + movimientos, comprobado como invariante). Tesorería libre = tesorería − restringido − comprometido no cubierto por su fondo finalista (**sin doble conteo**); `descubierto` se señala. Reservas internas (fondos finalistas) no alteran la caja; un fondo finalista solo paga su fin.
- Sobres de presupuesto: previsión sin movimientos; reasignar no cambia caja, ingresos ni gastos y **no pierde nada** (la penalización del motor 2.0 no se aplica; el resultado la muestra como 0).
- Patrimonio neto = caja + valor simulado de activos − deuda − obligaciones devengadas, solo con criterio de valoración declarado y datos explícitos; si faltan, es `null` (desconocido ≠ 0).
- Escenario de equilibrio §40 (`scripts/datos-prueba/economia/escenario-equilibrio.json`): se valida (enteros, «no garantizado») y reproduce superávit 300.000 céntimos (objetivo 200.000–400.000). Auditoría de recompensas: 46.500 € + 17.950 € = 64.450 € medidos como `recompensa`, nunca ingreso ordinario, sin recorte.
- Integración con la tubería: `validarEstado` ejecuta los invariantes económicos si `ManagerEconomia` está cargado, de modo que un guardado manipulado (clasificación imposible, deuda que no coincide, calendario o stock alterados) se detecta también al cargar y se recupera la copia anterior.

## B · Préstamos, capacidad y saneamiento (`manager-financiacion.js`)
- Parámetros de **referencia §40** en `CONFIG_REFERENCIA` (marcados `referencia_no_aprobada`, configurables por `ctx.config`): mínimo 1.000 €, 1–15 años, 3–7 %, 30 % propio (redondeado hacia arriba), servicio anual ≤ 75 % de (superávit previsto + ahorros netos), reserva de referencia 5.000 € (se muestra; no prohíbe por sí sola), destinos `instalacion` y `gran-compra`.
- Amortización: **principal constante** (propuesta técnica del encargo, no sistema original): `principal // años`, céntimos sobrantes de uno en uno en los últimos años, interés sobre el saldo inicial, último saldo exacto 0. La cuota constante **no se cotiza** (el motor no la implementa).
- La capacidad depende de una previsión que aporta el integrador (`ctx.prevision`); sin ella es **desconocida** y no se contrata.
- Cuotas: una sola vez cada una (`cuota_no_pendiente`); sin tesorería libre solo se puede **devengar** (obligación + aviso, sin azar ni quiebra); el principal de una obligación no se resta dos veces en el patrimonio neto. Amortización anticipada sin penalización ni interés futuro no devengado.
- Pedido (T03-03 completo): anticipo + compromiso + 2 acciones, espacio reservado, sin inventario ni logros hasta liquidar; liquidar = incorporación única; cancelar libera la reserva y reembolsa como máximo lo pagado según la **cláusula informada**; sin cláusula no se formaliza (no se inventa penalización). Operación compuesta con propietarios declarados (`economia`, `planificador`, `tienda`, `patrimonio`).
- Plan de saneamiento: vencimientos, gastos reducibles aportados y recuperación calculada; sin datos no se inventan; `quiebra` siempre falso.

## C · Existencias (`manager-existencias.js`)
- Stock inicial + compras recibidas − ventas − consumos = stock final ≥ 0. Coste conservado (stock + ventas + consumos = inicial + pagado) con coste medio y sin céntimos huérfanos.
- El libro es de caja: la compra paga una vez («merchandising-coste»), la venta cobra el ingreso bruto («merchandising»); el coste de ventas no genera pago y se muestra como margen aparte. Los contadores se cruzan con el libro (pagos y cobros por proyecto `stock:<id>`).
- Venta limitada por demanda y stock; sobrantes se conservan; el consumo no mueve caja.
- Reventa de bienes ficticios: sobre el coste pagado, con `ctx.config.reventaBps` ≤ 100 %; sin ese parámetro no está disponible (el original no se ha recuperado; no se inventa).

## Pendiente / límites
- Revisión independiente (obligatoria en el kit) aún no hecha por una sesión distinta.
- Escalabilidad: cada operación clona y revalida el estado completo (~10 ms con 600 movimientos); la retención/compactación del libro es un kit posterior.
- Sin conectar a UI ni al motor 2.0; el saldo duplicado en `activo` (migración) sigue siendo un riesgo hasta ese cambio.
- No modelado: compras pendientes de recepción, ingresos por cuotas con padrón congelado y altas prorrateadas (kit de cofrades y cuotas, 04), mantenimiento por activo/periodo, facturas pendientes genéricas, crecimiento de cofrades.
- Parámetros de §40 sin aprobar como decisiones originales; categorías contables de referencia.
