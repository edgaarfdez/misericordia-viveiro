# Comparación Cofradía Manager 2.0 (cofradia-manager-v2 @ 1ca6cb2) y 3.0

Método: las suites de cada versión se ejecutan por separado, cada una en su árbol (2.0 en una copia de 1ca6cb2; 3.0 en `cmv3-publicar`). La 2.0 no se integra en la web pública; solo se lee su guardado.

| Área | 2.0 | 3.0 | Pérdida esencial |
|---|---|---|---|
| Carrera | 5 años (2027–2031), fases y temporadas | Calendario semanal con reloj, ejercicios y cierre anual | No |
| Economía | 5 fondos en unidades ficticias | Libro en céntimos de euro, fondos, préstamos, cuotas, mantenimiento, recompensas | No (más detallada) |
| Tienda / obras / actividades | Acciones por turno | Catálogo de 72 adquisiciones, pedidos con entrega, obras, actividades con límites | No |
| Eventos | Banco propio de la 2.0 | 70 acontecimientos adaptados (euros), programados y sorteados con azar determinista | **Sí, parcial:** no se importa el banco de eventos de la 2.0 |
| Indicadores 0–100 | Indicadores propios | Indicadores de simulación derivados de adquisiciones y valoración anual | **Sí, parcial:** otra escala |
| Procesión del Jueves Santo | Interactiva, cada año | Cada año (desde 63b2062; antes solo 2027): ruta de Carlos V, pronóstico, salir/aplazar/suspender, maniobra de los pasos, regreso y balance | **Parcial:** la conducción directa del cortejo es V4 según la hoja de ruta |
| Logros / XP | Logros de la 2.0 | 32 hitos adaptados, XP anual (D8) | Los logros 2.0 no se trasladan (siguen consultables) |
| Guardado | localStorage 2.0 | Esquema 3, respaldo, exportar e importar la partida (exportar añadido en 63b2062) | No |
| Migración | n/a | Crea una partida V3 aparte desde una 2.0 (1 unidad = 100 €) | Se conserva el original; lo no convertible queda aparte |
| Accesibilidad | Pruebas propias | axe, 320/360/768/escritorio, texto 200 %, teclado, claro/oscuro, movimiento reducido | No |

Conclusión: no hay pérdida de datos del jugador (el original 2.0 nunca se modifica). Quedan diferencias de contenido listadas arriba, documentadas como limitaciones y no ocultas.

## Verificación (09/12/2026)
- **Suites de la 2.0 (1ca6cb2):** 24/24 en `pruebas_manager`, 25/25 en `pruebas_carrera` y 23/23 en `pruebas_juegos`.
  - En el navegador, los 5 fallos venían de que faltaba axe-core en la copia local. Con axe-core instalado, A11Y-01..06 pasan 6/6.
  - Ninguno afecta a la migración.
- **Migración:** 90 partidas generadas con el motor y el bot auténticos de la 2.0 (6 dificultades × 5 estrategias × 3 momentos de la carrera; sintéticas, no de usuarios) → 90/90 migradas y verificadas con `scripts/pruebas_migracion_lote.mjs`.
  - El original no se toca y el dinero se convierte a 1 unidad = 100 €.
  - No da XP y guarda la procedencia y el esquema.
  - Reimportar no duplica nada; exportar e importar la partida V3 da el mismo estado, y se puede recargar y seguir jugando.
- **Temporadas:** `scripts/simulacion_temporadas.mjs` simula 6 partidas de 5 años sin bloqueos, NaN ni XP duplicada, con guardado idéntico y un Jueves Santo por año.
