# Integración funcional V3 (bloque 02 transversal + pruebas del 16)

Rama `cmv3-integracion` (desde `cmv3-04-cofrades-cuotas` c7d3f8a, todos los commits conservados). Sin tocar main, sin fusionar, sin publicar.

## Qué hay
- `secciones/juegos/manager-orquestador.js` — `ManagerOrquestador.crear({ctx, guardar, notificar})`: `avanzar` (n semanas = n avances semanales, vencimientos, paradas), `cerrarAnio`, `procesion`, `ordenar`, `decisionesPendientes`, `proyeccion`.
- No añade estado ni reglas: encadena comandos reales con `operationId` deterministas (`<orden>.<semana>.<paso>`); repetir una orden no aplica nada. Guardado único al final; si falla, no se promueve el estado ni se notifica.
- Entrada de desarrollo: `scripts/banco-v3/carrera-dev.html` (datos FIXTURE identificados; no sustituye al juego).

## Reglas del avance
Semana fija = fecha+7 (modo `fecha`), paradas en vencimientos que se resuelven con su comando: entrega→`entregar-pedido`, restauración→`finalizar-restauracion`, tercer paso→`cerrar-fase-tercer-paso`, préstamo→`devolver-prestamo`, obra→`entregar-obra`, evento diferido→`aplicar-diferidos`. Una decisión obligatoria (evento abierto sin aplazar) detiene el avance antes de cambiar nada. Si un vencimiento no se puede resolver (p. ej. caja libre insuficiente) se para y se informa.

## Reglas que FALTAN (se informan en `faltantes`, no se inventan)
1. Cuotas de préstamo sin fecha de vencimiento → no se pagan solas. 2. Sin comando para `retorno-cesion`. 3. Sin importes de mantenimiento. 4. Métricas de reputación del ejercicio (`componentes`). 5. Catálogo de logros. 6. Medición de la preparación de la procesión (necesaria para `cerrar-balance`). 7. Momento exacto del cobro de cuotas: aquí se cobra al cerrar el ejercicio (decisión provisional, no verificada). 8. Sin catálogo de eventos/tienda/obras definitivos: las pruebas usan FIXTURES.

## Pruebas
`node scripts/pruebas_integracion.mjs` (12 recorridos multi-módulo), `python3 scripts/pruebas_carrera_dev.py` (5, Chromium), más las 20 suites previas.
