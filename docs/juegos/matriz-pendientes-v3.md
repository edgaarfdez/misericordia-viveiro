# Matriz de trabajo CMV3 — estado real por capa (actualizada 09/12/2026, tras la aceptación D1–D8 de las 20:13)

Capas: M = modelo · I = integración (orquestador/guardado) · U = interfaz de carrera normal · T = prueba.

**Estatuto de las reglas D1–D8:** son *decisiones de simulación de este mensaje (09/12/2026 20:13)*. No son datos históricos ni acuerdos reales de la Cofradía. Donde chocan con una decisión expresa anterior se mantiene la anterior y se señala (ver «Conflictos»).

| Requisito | Fuente | M | I | U | T (evidencia) | Pendiente / dato que falta |
|---|---|---|---|---|---|---|
| Tienda: catálogo EUR (71 + 1 excluida), encargo 30/70, fase de fabricación, cancelación, único, espacio por clase, vida en meses | EUR + 05_TIENDA + D3/D4/D6 | sí | sí | sí | INT-22, INT-23, INT-25, V3D-18, V3D-20 | Catálogo original de 100 no recuperado. Servicios con meses ambiguos: no se ofrecen (D6). Pedidos antiguos conservan su contrato |
| Efectos de adquisiciones (tope +12; solo recibido y activo) | EUR + D5 | sí | sí | sí (Cofradía/Tienda) | INT-24, V3D-18 | Los 5 indicadores son derivados; 3 son nuevos (50/100 de simulación) |
| Obras 40/65/100/180/260/400 (2 % anual, plazos 8/12/16/24/32 sem.) | 08 + D1 | sí | sí | sí | INT-19..21, V3D-19 | Capacidad 40 inicial sin compra ni plazo. Ampliaciones exigen base. Precios documentados; mantenimiento prorrateado desde la entrega |
| Actividades (6 opciones, costes, límites, espacio, imagen, calendario) | 09 + D2 | sí | sí | sí | INT-19..21, V3D-19 | Actos ordinarios: edición básica sin coste extra. Cuentan para participación/evaluación hasta el límite de la fórmula |
| Acontecimientos adaptados (70 de 80; 10 excluidos con motivo) | EUR acontecimientos.json + D7 | sí | sí (sorteo semanal, programados, indicadores, banderas) | sí (tarjeta de decisión en Inicio) | INT-27, V3D-21 | **No son los 44 originales.** Sin imágenes. Excluidos: relevos (x-c03-*, x-c09-inicio, x-e012, x-e029) y cadenas alcanzables solo desde ellos. Importes en EUR ya convertidos una vez (100–600 €) |
| Hitos adaptados (32; 29 evaluables) | EUR logros.json + D8 | sí | sí (registro semanal único) | sí (Trayectoria) | INT-28, V3D-21 | **No son los 100 logros originales.** Sin rareza, premio ni XP. No evaluables: x-l20 (fatiga), x-l23, x-l29 (cadenas con relevos) |
| XP anual de gestión (5 × puntuación, máx. 500, una vez por ejercicio, solo con valoración completa) | D8 | sí | sí (cierre anual) | sí (Trayectoria/Inicio) | INT-26 | Valoración anual **sigue parcial** en la carrera real (faltan métricas, ver D9) → hoy no concede XP |
| Nivel 100 | D8 | sí | — | — | INT-26 (simulación) | Con puntuación 100: 69 años sin logros / 49 con 9.800 XP de logros; con 80: 86 / 61; con 60: 114 / 82. Sin fuentes extra el nivel 100 no es alcanzable en una carrera razonable |
| Ciclo, cuotas, préstamos, cierre, procesión | 16:50 y 19:39 | sí | sí | sí | INT-01..18, V3D-01..17 | — |
| Publicación web | sección 12 | — | — | — | — | **No cumple criterios** (ver «Bloqueos») |

## Conflictos con decisiones expresas anteriores (se mantienen las anteriores)
- Ningún efecto del paquete EUR altera cuotas, confianza ni la fórmula de crecimiento; los indicadores no se suman a `cofrades.confianza` (decisión anterior de no alterar la fórmula).
- La valoración parcial nunca se completa rellenando valores: D8 exige valoración completa para dar XP, de modo que no se concede XP mientras falten métricas.

## Propuesta D9 (decisión nueva pendiente: métricas que faltan para la valoración anual completa)
Componentes de la rúbrica sin dato real hoy: `economia.reserva`, `economia.resultado`, `cofrades.participacion`, `cofrades.captacion`, `patrimonio.revisiones`, `patrimonio.conservacion`, `actividades.plan`. Propuesta de derivación (a confirmar por Edgar, no aplicada): reserva = caja libre / gasto anual con umbrales a fijar; resultado = ingresos − gastos del ejercicio; participación = actos del ejercicio / máximo de la fórmula (ya implementado para `actividades.participacion`); captación = altas netas del ejercicio; revisiones/conservación = estado de fichas de patrimonio revisadas. Hasta decidir, la valoración sigue parcial y el XP anual queda inactivo.

## Bloqueos para publicar en la ruta real (sección 12) — estado 09/12/2026 21:5x
1. **Ruta real ES/GL: sin resolver y con un dato que falta.** `origin/main` NO contiene Manager ni Trivial (ni `secciones/juegos/manager.html`); el Manager 2.0 vive en la rama `cofradia-manager-v2` (1ca6cb2, 08/12). Hay que saber qué rama/URL despliega el sitio público antes de integrar. La compilación candidata (`dist/manager-v3-publico`) es independiente y no toca esa ruta.
2. **Migración y copia de seguridad: implementada y probada con guardados de prueba** (`manager-migracion.js`; INT-29, V3D-22/23, PUB-05). Política explícita 1 unidad = 100 € (paquete EUR); el original 2.0 y la copia migrada no se modifican; carrera V3 nueva y aparte; respaldo de la carrera normal previa; reimportar no duplica. Se traslada hermanos, semilla, año y dinero total; no se traslada indicadores, patrimonio, historial, logros ni bandeja (siguen consultables). **No verificada con guardados reales de usuarios** (solo fixtures `carrera-2029-post.json` y v1).
3. Comparación con Manager 2.0 («sin pérdida mayor»): sin hacer. Pérdidas conocidas: V3 no reproduce procesión interactiva de 2.0 ni sus indicadores 0–100 ni el banco de eventos de 2.0.
4. Artefacto sin fixtures: **resuelto como candidato** (PUB-01..05).
5. Aislamiento del diff: **resuelto** → rama `cmv3-aislado` (sobre `cofradia-manager-v2`, 124 archivos nuevos, 0 modificados salvo `.gitignore`; sin Trivial, museo, web ni auditoría pack24). La rama `cmv3-integracion` arrastra commits ajenos (pack24, rendimiento) y NO debe fusionarse tal cual. Excluido a propósito: un arreglo del documental 2031 de la 2.0 (e197ebc) que está fuera del alcance V3.
6. Referencia de retroceso: la versión publicada del Manager es `cofradia-manager-v2` @ `1ca6cb2`; V3 es aditivo (no modifica archivos 2.0), por lo que retroceder = no desplegar `cmv3-aislado`. (No se pudo empujar una etiqueta: el proxy lo rechaza.)
7. Verificación en la URL pública: imposible hasta publicar.
8. Valoración anual parcial (D9) → XP anual inactivo.
Estado: **no se publica**.

Búsqueda de fuentes: paquete EUR (data, docs, sources/baseline), 05, 06, 07, 08, 09, 10–13 (especificaciones y datos). Banco original de acontecimientos (44) y logros (ACH_001–100) siguen sin recuperar.
