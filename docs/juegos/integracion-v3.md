# Integración funcional V3 (bloque 02 transversal + pruebas del 16)

Rama `cmv3-integracion` (desde `cmv3-04-cofrades-cuotas` c7d3f8a, todos los commits conservados). Sin tocar main, sin fusionar, sin publicar.

## Qué hay
- `secciones/juegos/manager-orquestador.js` — `ManagerOrquestador.crear({ctx, guardar, notificar})`: `avanzar` (n semanas = n avances semanales, vencimientos, paradas), `cerrarAnio`, `procesion`, `ordenar`, `decisionesPendientes`, `proyeccion`.
- No añade estado ni reglas: encadena comandos reales con `operationId` deterministas (`<orden>.<semana>.<paso>`); repetir una orden no aplica nada. Guardado único al final; si falla, no se promueve el estado ni se notifica.
- Entrada de desarrollo: `scripts/banco-v3/carrera-dev.html` (datos FIXTURE identificados; no sustituye al juego).

## Reglas del avance
Semana fija = fecha+7 (modo `fecha`), paradas en vencimientos que se resuelven con su comando: entrega→`entregar-pedido`, restauración→`finalizar-restauracion`, tercer paso→`cerrar-fase-tercer-paso`, préstamo→`devolver-prestamo`, obra→`entregar-obra`, evento diferido→`aplicar-diferidos`. Una decisión obligatoria (evento abierto sin aplazar) detiene el avance antes de cambiar nada. Si un vencimiento no se puede resolver (p. ej. caja libre insuficiente) se para y se informa.

## Decisiones V3 de esta conversación (2026-12-09 16:50)
Autorizadas por Edgar **para la simulación V3**. Son decisiones nuevas de esta conversación: **no** son decisiones originales recuperadas ni datos reales de la Cofradía. Todo parámetro es configurable y está marcado como provisional.

| # | Decisión | Dónde vive | Prueba |
|---|---|---|---|
| 1 | Cuota de cofrades: se cobra **al inicio del ejercicio, una vez**; en 2027 al empezar la carrera, sobre los 10.000 € iniciales (con 600 cofrades × 20 € → 22.000 €). Un cambio de cuota rige en el ejercicio siguiente. **No** se cobra al cerrar. Partidas antiguas: no hay cobro retroactivo; sin cobro registrado → incidencia `cuota_ejercicio_sin_cobrar` y cierre bloqueado, saldo intacto | `ManagerOrquestador.iniciarEjercicio` / `cerrarAnio` | INT-06, INT-14, INT-21 |
| 2 | Préstamos nuevos guardan `firma`, `primerVencimiento` (1 año después) y calendario fechado anual; 29-feb → último día de febrero cuando corresponde; sistema de amortización contratado sin recalcular; en cada vencimiento principal e intereses en movimientos separados; sin dinero → obligación pendiente `cuota-prestamo` + aviso, el calendario sigue y no hay financiación automática | `ManagerFinanciacion.fechaVto`, `ManagerReloj` (vencimiento `cuota-prestamo`) | INT-16, INT-17, INT-21 |
| 3 | Piezas: cesión propia vencida → vuelve a inventario con identidad, propiedad e historial (espacio reservado desde la salida); préstamo ajeno recibido → se retira al vencer sin venta ni ingreso; devoluciones idempotentes y persistentes | `ManagerPatrimonio` (`cerrar-cesion`, `recibir-prestamo`, `devolver-prestamo`), `ManagerInstalaciones.espacio` | INT-18 |
| 4 | Mantenimiento: solo importes recurrentes ya definidos en contratos/catálogos; un devengo por año; importe desconocido = pendiente (≠ 0); sin tesorería → obligación + aviso, sin bloquear el avance | `ManagerInstalaciones` (`devengar-mantenimiento`, `pagar-mantenimiento`) | INT-19 |
| 5 | Reputación anual: rúbrica candidata ya implementada, como regla de simulación configurable, con métricas **derivadas** de operaciones registradas (procedencia documentada en `derivarMetricas`); lo no derivable queda sin dato; evaluación parcial si falta una métrica esencial; destitución desactivada | `ManagerOrquestador.derivarMetricas` | INT-06, INT-14 |
| 6 | Logros/XP: catálogo original pendiente; no se inventan condiciones ni se presenta el catálogo anterior de 32 como el de 100; niveles y fuentes de XP verificadas siguen operativas; sin fórmula nueva de XP recurrente | `faltantes: logros_sin_catalogo` | INT-06 |
| 7 | Preparación procesional derivada de tareas registradas (participantes, bandas, patrimonio, logística, recorrido) con estados resuelto/pendiente/no evaluable; balance parcial sin nota inventada; suspensión responsable sin penalización, conserva gastos y obligaciones | `ManagerOrquestador.preparacion`, `ManagerProcesion` (`cerrar-balance` parcial) | INT-09, INT-10, INT-20 |

Distinción de paradas: una **decisión del jugador** (evento obligatorio abierto) pausa el avance; una **obligación impagada** se registra y el avance continúa.

### Parámetros y límites de estas decisiones
- Cuota inicial de prueba: 20 € por cofrade (`establecer-cuota-inicial`), 600 cofrades: valores de carrera de prueba, no datos reales.
- Rúbrica de reputación: pesos de `manager-reputacion.js` (candidatos). Métricas derivadas hoy: economía.pagos, economía.conciliación, organización.preparación (solo si la preparación es completa), organización.decisión, cofrades.confianza. El resto (reserva, resultado, coordinación, participación, captación, revisiones, conservación, actividades) queda **sin dato**.
- Bandas: sin modelo verificado → `no evaluable` (la preparación completa no se puede alcanzar aún; el balance es siempre parcial).
- Partidas con préstamo antiguo (sin `firma`): se conservan y se avisa `prestamo_antiguo_sin_calendario_fechado`; no se les inventan fechas.

## Reglas que SIGUEN faltando (se informan en `faltantes`, no se inventan)
1. Catálogo original de logros (100) y fórmula de XP recurrente. 2. Importes de mantenimiento de edificios/piezas sin contrato. 3. Métricas de reputación sin fuente (lista arriba). 4. Modelo de bandas. 5. Catálogo de actividades (coste, requisitos, efectos) y de obras/artículos originales; hasta entonces la carrera normal los muestra como «pendiente de datos» y solo el modo de pruebas usa FIXTURES.

## Pruebas
`node scripts/pruebas_integracion.mjs` (21 recorridos multi-módulo), `python3 scripts/pruebas_carrera_dev.py` (5, Chromium), más las 20 suites previas.

## Interfaz V3 de desarrollo (actualización)
- **Carrera normal** (`#btn-nueva`, ranura `carrera`, respaldo `respaldo`) y **Modo de pruebas** (`#btn-pruebas`, ranura `pruebas`, respaldo `respaldo-pruebas`) están separados y el segundo se identifica en la cabecera. Artículos, obras y actividades FIXTURE solo existen en el modo de pruebas; en la carrera normal esas pantallas explican qué dato falta.
- **Carlos V** conectado: Ecce-Homo (llegada, ruedas, descenso de la segunda columna, cruce del arco, salida, hombros) y Clemencia (llegada, ruedas, cruce, salida, hombros), maniobra de entrada/salida, puente de vuelta y capilla. Cada subfase se guarda al confirmarse y se reanuda exacta (V3D-14). Sin relevos, velocidad ni geometría inventada.
- Cesiones/préstamos de piezas en curso visibles en Patrimonio (solo lectura; nuevas cesiones pendientes de definir entidades y condiciones).

## Bloque 09/12/2026 20:13 — decisiones de simulación D1–D8 (registradas como decisiones de ese mensaje)
- **D7 acontecimientos:** `scripts/generar_eventos_eur.py` genera `manager-eventos-eur.js` (70 de 80; 10 excluidos con motivo). Efectos nuevos del motor: `indicador` (guardado una sola vez en `eventos.indicadores`, tope ±12), `programar` (cadenas en meses naturales) y `bandera` con valor. Comandos `abrir-programados` y `sortear-evento` (RNG guardado; `probEventoSemana` y `contextualesPorSemana` configurables). El orquestador los ejecuta al cerrar cada semana y nunca decide por el jugador; una decisión abierta bloquea el avance.
- **D8 hitos:** `generar_hitos_eur.py` → `manager-hitos-eur.js`; comando `registrar-hitos` (una vez por carrera, sin XP). XP anual: paso 3b de `cerrarAnio`.
- Ninguna de estas piezas se presenta como banco original. Sin imágenes recuperadas (`asset_id: sin-imagen`).
