# Informe: Cofradía Manager — Misericordia (pack 19, diciembre de 2026)

Rama `cofradia-manager`, construida sobre `juegos-trivial` (PR #14). No se ha fusionado ni publicado nada.

## Qué hay

- **Página** `/juegos/cofradia-manager/` (y `/gl/…`), con tarjeta en la portada de Juegos. Su código, estilos y
  datos solo se cargan en esa página.
- **Temporada 2027**: 12 turnos semanales (4 de enero – 24 de marzo) con fechas del calendario litúrgico, fechas
  propias del juego marcadas como tales y la salida confirmada del Jueves Santo (25 de marzo, 23:45).
- **Acciones limitadas** por semana (3 o 4 según la dificultad), con coste en acciones y recursos ficticios. Las
  que no se pueden hacer dicen por qué (fuera de plazo, falta un paso previo, sin recursos…).
- **Panel**: anillo de preparación general, siete áreas con barra y porcentaje, gráfica de recursos, decisiones
  rápidas (o consejos en principiante), tareas con plazo, próximos hitos, previsión y tablón de novedades.
- **Áreas**: 9 equipos (dos cuadrillas de llevadores con objetivo de 70, montaje, penitentes, mantillas,
  organización, comunicación, Grupo Joven, colaboradores) con miembros, preparación, disponibilidad, experiencia
  y cansancio; 11 elementos de patrimonio con estados (pendiente, necesita mantenimiento, en preparación,
  revisado, listo); 3 bandas verificadas; cortejo para ordenar y aprobar; recorrido por tramos sobre el plano
  esquemático de la web; propuestas del Grupo Joven (aceptar, aplazar o combinar).
- **50 acontecimientos** (7 fijos o encadenados, 43 al azar según semana, estado y dificultad), cada uno con 2–4
  opciones y su resultado, en un diálogo modal.
- **Jueves Santo en 10 fases**: tiempo, llevadores, patrimonio, bandas, cortejo, seguridad, decisión (salir,
  esperar, recorrido corto si se preparó el plan B, suspender), procesión por tramos con incidencias y lluvia,
  regreso y evaluación. El plano marca el tramo y una luz recorre el tramo (sin animación con movimiento reducido).
- **Informe**: 10 indicadores, nota global y nivel, decisiones importantes, recomendaciones. Nunca valora la
  devoción ni la vida espiritual.
- **Tres dificultades**: Hermano principiante, Hermano experimentado y Cofrade Mayor (se usa «Cofrade Mayor»
  porque es el cargo real según el art. 10 de los Estatutos: el juego no pone a nadie en el papel del cargo real).
- **Partida**: guardar (solo si se pide), guardado automático opcional, continuar, borrar, exportar e importar
  `.json`, salir.

## Reglas de contenido aplicadas

| Requisito del pack | Cómo se cumple | Lo vigila |
|---|---|---|
| Sin hermanos reales en conflictos, lesiones o sanciones | Ningún acontecimiento nombra personas; los equipos son colectivos | CMG-D04 y revisión |
| Cifras ficticias, no cuentas de la Cofradía | «Recursos» en unidades del juego, aviso en portada y junto al contador; sin euros | CMG-D06, JUE-PUB |
| Restauración de imágenes solo por profesionales | Las imágenes no admiten mantenimiento del jugador; solo «revisión especializada» que programa profesionales y autorizaciones | CMG-D05 |
| Sin compras, micropagos, apuestas ni publicidad | No hay ninguna; tampoco conexiones externas | CSP, JUE-PUB |
| Sin imágenes religiosas falsas | Solo fotografías reales de la galería, con su crédito | revisión |
| Importación estricta, sin ejecutar código | Ver «Seguridad» | CMG-G02, CMG-OPC |
| Guardado local, voluntario y transparente | Solo al pulsar «Guardar»; texto en Privacidad | CMG-NAV, CMG-OPC |
| Respetar el Trivial | Ningún archivo del Trivial cambia; sus pruebas siguen en verde | pruebas_juegos.mjs, JUE-NAV, JUE-OPC, A11Y-05 |
| Sin música protegida | El juego no reproduce sonido | — |
| Plano no cartográfico | Mismos tramos que la web, rotulado «esquemático, no a escala»; sin calles nuevas | CMG-NAV |
| Seguridad por encima de la nota | Salir con riesgo ≥ 60 % limita la nota a 45; suspender con riesgo alto es «responsable» y puntúa seguridad | CMG-J02, CMG-J03 |

## Equilibrio (80 temporadas por caso)

| Dificultad | Planificada | Al azar | Imprudente | Suspensiones (planificada) |
|---|---|---|---|---|
| Principiante | 88,4 ± 1,7 | 61,3 | 84,8 ± 11,4 (mín. 45) | 10 |
| Experimentado | 83,5 ± 3,2 | 55,8 | 80,1 ± 10,4 (mín. 45) | 13 |
| Cofrade Mayor | 81,3 ± 2,6 | 54,1 | 75,1 ± 12,2 (mín. 45) | 25 |

Repetir siempre una sola acción no pasa de ≈ 43. Las suspensiones del jugador planificado son todas por tiempo y
cuentan como responsables (media ≥ 58, nunca «difícil»).

## Rendimiento

| Medida | Valor | Presupuesto |
|---|---|---|
| Página del juego (HTML con todo en línea) | 357 KB · 99 KB comprimida | 390 · 110 KB (`juego_kb`) |
| Datos `datos.json` | 95 KB · 21 KB comprimidos | 35 KB comprimidos |
| Motor: simular una temporada completa | ≈ 11 ms (node) | — |
| Importar una partida (≈ 12 KB) | < 1 ms | — |
| Hasta la portada del juego, móvil con CPU ×4 | ≈ 0,7 s (servidor local) | — |
| Cambio de pestaña, CPU ×4 | ≈ 30 ms | — |

Nada se descarga hasta abrir el juego; el resto de la web no carga nada del Manager (JUE-PUB). Las fotos usan las
variantes `.webp` de la web y carga diferida.

## Seguridad

- CSP de la web sin cambios: script y estilos en línea por su huella, `connect-src 'self'`, Trusted Types. El juego
  solo pide `datos.json` de su propio origen.
- La interfaz pinta todo con `textContent`; ningún texto de una partida importada llega a la pantalla (el
  registro guarda identificadores, y el informe se recalcula).
- `importar`: máximo 250 000 caracteres, `JSON.parse` (nunca `eval`), claves exactas en cada nivel (rechaza
  `__proto__`, claves extra, campos de más), números en rango, identificadores contrastados con los datos.
  14 archivos maliciosos de prueba rechazados (CMG-G02) y en navegador un intento de inyección no se ejecuta.
- Sin cookies, registro, contraseñas, servidores, rastreadores ni datos personales: el guardado no incluye nombres.

## Accesibilidad

- axe-core sin infracciones WCAG 2.2 A/AA en todas las pantallas (A11Y-06), escritorio y móvil.
- Teclado completo; foco al encabezado de cada pantalla y de cada fase; foco conservado tras actuar o mover el
  cortejo; acontecimientos en `<dialog>` modal (Escape no lo cierra sin decidir, porque hay que elegir).
- Estados con texto e icono, no solo color; acciones bloqueadas enfocables (`aria-disabled`) con su motivo;
  barras con `role="meter"`; anuncios en una región de estado.
- Controles de al menos 44 px en móvil (CMG-OPC); sin desbordes a 390 px; movimiento reducido respetado.

## Pruebas añadidas

- `scripts/pruebas_manager.mjs` (24, también dentro de JUE-PUB): datos, textos, motor, guardado, Jueves Santo y
  equilibrio con simulaciones de varias temporadas.
- Navegador: CMG-NAV, CMG-OPC, A11Y-06. Mutaciones: 8 nuevas, todas detectadas.
- Comprobación manual nueva: MAN-10 (lector de pantalla y Safari/Firefox reales).

## Limitaciones

- Probado en Chromium. Firefox y WebKit no se pueden descargar en este entorno: las pruebas CMG-* están
  preparadas para los tres motores y deben pasarse en GitHub Actions o en local antes de publicar.
- Sin pruebas con lectores de pantalla reales (MAN-10).
- Bandas y recorrido son los de 2026, rotulados como pendientes de confirmar para 2027.
- Los nombres de los equipos, las cifras, los acontecimientos y el orden del cortejo son un esquema simplificado del
  juego, no el orden procesional oficial.
- Discrepancia por resolver: el responsable escribió «Banda de Ortigueira», pero la fuente verificada dice «Banda
  de Gaitas de Ortegal (Cariño)»; el juego usa la verificada.
- Una sola temporada (2027). Las partidas guardadas con otra versión de datos se rechazan y hay que empezar de nuevo.
