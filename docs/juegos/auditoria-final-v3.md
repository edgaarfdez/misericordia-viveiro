# Auditoría final V3 (CMV3-16) — dictamen: **NO GO**

Base auditada: rama local `cmv3-04-cofrades-cuotas`, commit `ea209c4` (HEAD al iniciar), Node v22.23.5, Linux. Solo lectura sobre el código: **ningún archivo de código modificado** (este informe es lo único añadido). Respecto a la base `afc5a10`: 81 archivos, todos **añadidos** (módulos V3, pruebas, datos de prueba, docs); ningún archivo previo modificado (web, Trivial, museo, documental 2031, CSP intactos).

**Independencia — NO cumplida.** La especificación exige revisión independiente; esta auditoría la ha hecho el mismo agente que implementó los bloques. Vale como autocomprobación con evidencias reproducibles, no como auditor externo. Los informes previos de PR se tratan como declaraciones, no como pruebas.

## A · Automatización (CMV3-16-01)
| Comprobación | Comando | Resultado |
|---|---|---|
| Suites del motor V3 (20) | `node scripts/pruebas_<x>.mjs` | **236/236** correctas, 0 fallos (arquitectura 28, economía 15, financiación 13, existencias 9, cofrades 10, tienda 11, progresión 9, patrimonio 10, reloj 5, agenda 5, eventos 8, instalaciones 9, reputación 5, procesión 10, interfaz 6, identidad 5, realismo 5, manager 24, carrera 26, juegos 23) |
| Verificaciones de auditoría independientes del repo | `node auditoria_16.mjs` (copia en `docs/juegos/auditoria-final/auditoria_16.mjs.txt`) | **16/16** |
| Migraciones V1/V2/EUR, importación repetida/dañada, dos pestañas, caída de escritura | suite `arquitectura` (ARQ-B01..B17) | superadas (migración v2, temporada v1, paquete EUR, política ausente → bloqueo solo de esa importación, sin doble cobro) |
| Web, Trivial y navegador real | `python3 scripts/comprobar.py` | **80 correctas, 5 fallos bloqueantes** (A11Y-01, 02, 04, 05, 06, todos por falta de `axe-core` en `scripts/accesibilidad/node_modules`), 2 avisos, 1 con problema conocido. Son fallos del entorno/web existentes, **no atribuibles a los archivos V3 añadidos** (ninguno es cargado por páginas); quedan sin evaluar hasta instalar la dependencia |

### Casos T16 (`04_PRUEBAS_OBLIGATORIAS`)
- **T16-01 Evidencias** — «script no ejecutado → dictamen pendiente, no pasado»: **cumplido**. Las 270 carreras y las pruebas humanas constan como NO ejecutadas; este informe no las declara pasadas.
- **T16-02 Mutación** — doble pago inyectado: **superado**. Un movimiento duplicado, una caja alterada sin movimiento y un checksum manipulado son detectados por `validarEstado` («el saldo de caja no cuadra con sus movimientos», «tesorería ≠ apertura + movimientos», «checksum de integridad»); el estado sano valida sin errores.
- **T16-03 Lanzamiento** — catálogo/guardado bloqueante → **NO GO**, sin publicación (ver puerta).

### Casos extremos (`casos-extremos.json`, 33)
Verificados ahora contra el motor real: **EXT_001** (caja insuficiente: rechazo, mismo objeto de estado y RNG), **EXT_002** (acciones insuficientes: sin pago ni reserva), **EXT_018** (schemaVersion futura, importe no entero, `__proto__`: rechazados, sin contaminación global), **EXT_025** (31 dic → 1 ene, cierre 2027 una vez), **EXT_026** (bisiesto 2028; cierre ya hecho no se rehace), **EXT_027** (2031 → 2032 sin final automático), **EXT_028** (2126 sin cierre de partida), **EXT_029** (XP 34.155 = nivel 100, sin pasar de 100); además idempotencia por `operationId`.
**Sin reverificar individualmente en esta auditoría** (los módulos propietarios tienen suite, pero no se ha trazado caso a caso): EXT_003–017, 019–024, 030–033 (patrimonio, instalaciones, logros, procesión, reputación, calendario). No se declaran superados.

### Simulaciones (270 carreras)
**No ejecutadas.** El plan (`plan-simulaciones.json`: horizontes 1/5/10/25/50/100 × semillas 17/2031/2027/4421/99173 × 9 estrategias) exige políticas que decidan solo con acciones legales sobre un motor V3 **integrado**; hoy existen módulos aislados, sin orquestador de turno, sin catálogos originales (tienda, logros, acontecimientos) ni reparto de XP recurrente. Hacerlo ahora produciría números sin valor. `RESULTADOS_REFERENCIAS` (18/18, 72 trayectorias, 108 financiaciones, 100 calendarios) es un modelo simplificado **no motor V3** y no se cuenta.

## B · Revisión, dispositivos y personas (CMV3-16-02)
- **Navegadores/dispositivos (Chromium/Firefox/WebKit; 320/375/768/1440), lector de pantalla, axe, texto 200 %, movimiento reducido**: **no ejecutados para V3** — no existe capa visual V3 (solo el modelo sin DOM de `interfaces-v3.md`). Una interfaz que no existe no demuestra nada. Lo que corre en navegador es la web y el Trivial actuales (`comprobar.py`).
- **Rendimiento** (propuesta ≤1 MiB, p95 ≤100 ms, avance semanal p95 ≤50 ms): sin medir; sin equipo de referencia declarado.
- **Pruebas con personas** (Edgar, jóvenes, adultos, veteranos, sin conocimiento; 45–60 min temporada, 5–10 min procesión, diversión): **no realizadas**; no se afirma ninguna. Protocolo en `PRUEBAS_HUMANAS.md`.
- **Seguridad**: los módulos V3 no hacen peticiones de red (sin `fetch`/XHR/WebSocket/beacon); CSP y web sin cambios (todo lo añadido son archivos nuevos); importación rechaza `__proto__`/claves prohibidas. HTML importado ejecutable, `innerHTML`, PWA/offline: sin capa visual, **no comprobable**.
- **Modo de pruebas interno** (`MODO_PRUEBAS_INTERNO`): no hay bundle de producción V3 en el que buscar fixtures `testOnly`; pendiente cuando exista build.

## Puerta de lanzamiento
| Criterio | Estado |
|---|---|
| Sin bloqueantes ni graves abiertos | **NO** (ver abajo) |
| Migraciones recuperables | sí en pruebas del motor (ARQ-B) |
| Cifras conciliadas | sí en pruebas del motor (invariante saldo = libro) |
| Catálogos de alcance recuperados/aprobados | **NO**: G03 100 adquisiciones (0 filas), G04 100 logros (0 condiciones), G05 44 acontecimientos (0 filas), G07 instalaciones/mantos/plazos, G08 tercer paso |
| ES/GL y flujo completo de carrera | **NO**: sin UI; GL de 74 vistas sin revisión humana (G15) |
| Programa histórico y derechos | **NO**: programa 2026 casi vacío; 35 recursos sin autorización (G09, G11) |
| Diversión, aprendizaje 45–60 min, procesión 5–10 min | **NO** probados con personas |
| 270 carreras, navegadores, dispositivos | **NO** ejecutados |
| Publicación | **no** sin autorización expresa de Edgar; no se ha publicado nada |

Con falta de los 100 logros / 44 acontecimientos originales **no se declara V3 completa ni cobertura 100 %**.

## Defectos y riesgos (clasificación propuesta)
- **Bloqueantes de lanzamiento**: G03/G04/G05/G07/G08 (catálogos) y ausencia de capa visual V3 y de orquestador de turno (integrador).
- **Graves**: G06 (XP recurrente, 24.355 XP por origen sin regla: no hay camino demostrado al nivel 100 jugando); G13 (rúbrica de reputación original); integración pendiente de suspensión de procesión con reputación/calendario y exigencia de ambos pasos por el arco antes del retorno.
- **Moderados**: G10 discrepancias de itinerario (marina/Cervantes/plaza); umbrales de meteorología e incidencias son propuestas; derechos de recursos.
- **Menores**: nombres GL de lugares/Economía/Trayectoria; denominaciones jurídicas.
- **Entorno**: 5 pruebas de accesibilidad web (A11Y-01/02/04/05/06) no pueden correr por falta de `scripts/accesibilidad/node_modules/axe-core` (dependencia ausente, no un defecto del código); instalar con npm cuando se autorice.

## Próximo paso exacto
1. Integrador: orquestador de turno + cierres anuales (reloj → cofrades/reputación/progresión) + conectar suspensión de procesión.
2. Trazar los 33 casos extremos uno a uno contra las suites (o escribir los que falten) y reejecutar en sesión independiente (`06_PROMPT_REVISION.md`).
3. Recuperar catálogos G03–G08 (Work/Edgar); después, ejecutar las 270 carreras con políticas legales.
4. Capa visual V3 y ronda en navegadores/móviles/personas.
Lecturas mínimas: este informe, `PENDIENTES.json` (00_LEEME_Y_CONTROL), `docs/juegos/interfaces-v3.md`, `procesion-v3.md`.
