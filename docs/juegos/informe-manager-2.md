# Informe: Cofradía Manager 2.0 «El camino hacia 2031» (diciembre de 2026)

Rama `cofradia-manager-v2`, creada desde `cofradia-manager` (PR #15). La 1.0 se conserva en la rama
`cofradia-manager-v1` (commit `c019b78`). No se ha fusionado ni publicado nada; no se han añadido dependencias;
la web principal no cambia (solo la página del juego, su tarjeta en Juegos y los scripts de prueba).

## 1. Estado de cada requisito

Leyenda: **Hecho** = implementado y con pruebas · **Parcial** = existe pero no llega a lo pedido · **No** = no se ha hecho.

| # | Requisito | Estado | Dónde / notas |
|---|---|---|---|
| 1 | Carrera 2027–2031 y temporadas independientes | Hecho | `manager-carrera.js`; temporada de cualquier año 2027–2031 |
| 2 | Calendario anual (plan de enero, Cuaresma semanal, turnos mensuales abril–diciembre) con tipos de fecha | Hecho | `manager-calendario.js`; Pascua calculada; 4 tipos de hito |
| 3 | Centro de gestión con 13 departamentos; grupos y menú en móvil | Hecho | Menú lateral / desplegable con 4 grupos |
| 4 | Bandeja con prioridad, departamento, plazo, consecuencias y remitentes por función | Hecho | 78 acontecimientos de carrera |
| 5 | 200 acontecimientos si la calidad lo permite | **Parcial** | **128** (50 de temporada + 78 de carrera). Se prefirió calidad: cada uno con 2–4 opciones, resultado, consecuencia y condiciones; ampliar es solo añadir datos |
| 6 | Equipos avanzados con rendimientos decrecientes, sin puntuar la fe | Hecho | Experiencia, formación, coordinación y fatiga entre años; factores 1 · 0,8 · 0,6 · 0,45 · 0,35 |
| 7 | Evolución de la hermandad desde ≈600, sin que el tamaño sea el objetivo | Hecho | CAR-B05 y CAR-B06 |
| 8 | Fichas de patrimonio con estado simulado y etiquetado; sin daños inventados a imágenes | Hecho | 14 fichas; imágenes y escultóricos sin estado, solo revisión profesional |
| 9 | Motor de proyectos | Hecho | 18 proyectos por fases, dependencias, delegación (máx. 2), plazos |
| 10 | Grupo Joven 2.0 (17 miembros en 2026) | Hecho | Relevo, propuestas, proyectos propios |
| 11 | Campaña documental 2031 en 5 años con Gantt; entrevista a José Bello Lagüela como primer hito; sin declaraciones inventadas | Hecho | Proyecto 2031; nunca se generan declaraciones |
| 12 | Economía por fondos con coste de oportunidad, sin cifras reales | Hecho | 5 fondos, reasignar pierde el 20 % |
| 13 | Centro procesional | Hecho | Cuadrillas, tronos, bandas, horarios, comprobaciones, previsión de 5 días |
| 14 | Jueves Santo por horas, sala de control, siluetas 2D del cortejo | Hecho | Siluetas genéricas (cruz, hachones, tronos, bandas, mantillas), nunca las imágenes |
| 15 | Tiempo dinámico; suspender con responsabilidad puede ser excelente; salir con riesgo grave tiene consecuencias | Hecho | Viento añadido; tope 50 al año y 60 a la carrera si hubo salida imprudente |
| 16 | Objetivos y escenarios | Hecho | 5 + 7 objetivos, 6 escenarios |
| 17 | Asistente por reglas, menos intrusivo en dificultad alta | Hecho | En Hermano Mayor solo avisos críticos y sin botón de acción |
| 18 | Estadísticas e historial | Hecho | Gráficos SVG con descripción textual; archivo histórico de decisiones |
| 19 | Logros no oficiales sin mecánicas adictivas | Hecho | 12; sin rachas ni insistencia |
| 20 | Final de 2031 con informe de cinco años | Hecho | Aniversario (actos según preparación y voluntarios) y memoria |
| 21 | Rediseño visual con #141010 y #8e1d22, foco en iPhone | Hecho (comprobado solo en Chromium) | Probado a 390 × 844 en Chromium; **no** en Safari ni en un iPhone real |
| 22 | Sonido opcional solo si se autoriza | No (a propósito) | No hay sonido autorizado: se publica sin sonido y se dice en la portada |
| 23 | Tutorial y manual consultable | Hecho | Tutorial de 5 pasos al empezar; guía en portada y en el menú Partida |
| 24 | Ranuras, migración 1.0, recuperación de guardados dañados, validación estricta | Hecho | 3 ranuras; la 1.0 nunca se borra |
| 25 | Arquitectura modular por datos y azar con semilla | Hecho | 5 JSON de carrera; mulberry32 con estado guardado |
| 26 | Simulaciones de equilibrio con 11 estrategias | Hecho | 12 estrategias (tabla en el manual, §13) |
| 27 | Pruebas exhaustivas | Hecho | Ver §4 |
| 28 | Rendimiento medido antes y después | Hecho | Ver §3 |

Fidelidad: en la interfaz se usa «Hermano Mayor» y «Cofrade Mayor» solo al explicar los Estatutos; bandas con su
fuente; la discrepancia Ortegal/Ortigueira sigue **pendiente** (no se ha resuelto por suposición).

## 2. Comparación 1.0 → 2.0

| | 1.0 | 2.0 |
|---|---|---|
| Alcance | Temporada 2027 | Carrera 2027–2031 + temporada de cualquier año |
| Turnos | 12 semanas + Jueves | Plan + 12 semanas + Jueves + informe + 6 turnos + balance, ×5 años; aniversario y memoria |
| Pantallas | Portada, dificultad, 9 pestañas, Jueves, informe | Portada, elección (modo, dificultad, escenario, año), tutorial, plan, 13 departamentos, Jueves con sala de control, informe, balance, aniversario, memoria |
| Acontecimientos | 50 | 128 (50 + 78 en bandeja) |
| Proyectos | — | 18 (5 de la campaña documental) |
| Patrimonio | 11 elementos con estado de la temporada | + 14 fichas con historia y conservación simulada entre años |
| Economía | Recursos de la temporada | 5 fondos anuales, remanente, reasignación con pérdida |
| Jueves Santo | 10 fases | 10 fases por horas, sala de control, siluetas del cortejo, viento, ritmo pausado/acelerar |
| Guardado | 1 partida | 3 ranuras, autoguardado opcional, migración 1.0, recuperación |
| Datos | `datos.json` (22 KB gz) | + `carrera.json` (35 KB gz), solo al empezar o continuar |
| Página | 366 KB · 102 KB gz | 572 KB · 156 KB gz |
| Pruebas sin navegador | 24 (CMG-) | 24 + 25 (CAR-) |
| Pruebas en navegador | CMG-NAV, CMG-OPC, A11Y-06 | CMG-NAV, CMG-CAR, CMG-FIN, CMG-OPC, A11Y-06 (todas rehechas) |

## 3. Rendimiento

Ver la tabla «Medido» más abajo (sección 3.1). Peso de la página: +206 KB (+55 KB comprimidos), por el motor de
carrera (21 KB gz), los textos es/gl (13 KB gz) y la interfaz nueva (≈19 KB gz). Sigue sin dependencias ni
minificador (decisión del proyecto); la CSP solo admite scripts en línea con hash, así que no se puede cargar la
interfaz de carrera aparte. Se ha creado un presupuesto propio (`simulador_kb` 600 / `simulador_gz_kb` 165) para
no relajar el del Trivial ni el de las demás páginas.

### 3.1 Medido

Chromium sin interfaz, ventana de 390 × 844, CPU ralentizada ×4 (aproximación a un móvil medio), mediana de 5
cargas en frío por versión, servidor local (sin red real). 1.0 = commit `c019b78`; 2.0 = esta rama. Medido el
8-12-2026 con un script de medición aparte (no forma parte de las pruebas).

| Medida | 1.0 | 2.0 | Cambio |
|---|---|---|---|
| Página del juego (HTML con JS y CSS) | 366 KB · 102 KB gz | 572 KB · 156 KB gz | +55 KB gz |
| Datos al abrir (`datos.json`) | 22 KB gz | 22 KB gz | = |
| Datos al empezar partida (`carrera.json`) | — | 35 KB gz | solo al empezar o continuar |
| Hasta ver la portada | 643 ms | 797 ms | +154 ms |
| Elegir y empezar una temporada | 646 ms | 874 ms | +228 ms (incluye pedir `carrera.json`) |
| Terminar una semana (clic → nueva pantalla) | 249 ms | 234 ms | ≈ igual |
| Memoria JS usada tras 3 semanas | 4,8 MB | 5,8 MB | +1 MB |
| Tareas largas (> 50 ms) en esa sesión | 9 | 9 | = |

Motor de carrera en Node (sin interfaz), mediana: carrera completa 2027–2031 jugada por el bot 787 ms; terminar un
turno mensual 9,5 ms; terminar una semana 0,5 ms; importar y validar una partida terminada (63 KB) 1,7 ms.
Las cifras de navegador son orientativas: varían de una ejecución a otra en ±30 %.

## 4. Pruebas

| Conjunto | Resultado |
|---|---|
| `node scripts/pruebas_carrera.mjs` | 25/25 (datos, calendario, motor, inmutabilidad, rendimientos decrecientes, proyectos, bandeja, documental, aniversario, asistente, guardado, importación estricta, migración, 7 de equilibrio) |
| `node scripts/pruebas_manager.mjs` | 24/24 (motor de temporada de la 1.0, sin cambios de comportamiento) |
| `python3 scripts/comprobar.py` | 83 correctas · 1 fallo ajeno al juego (LEC-01, ver §7.7) · 1 aviso previo (SEO-04, longitudes de títulos de otras páginas) |
| `python3 scripts/pruebas_navegador.py` (todas, Chromium) | 56 correctas · 1 fallo ajeno al juego (LEC-01). Trivial, portada y resto de la web sin regresiones |
| `python3 scripts/mutaciones_pruebas.py --solo "JUE-PUB\|CMG\|A11Y-06"` | 24/25 a la primera. La que escapó («un año imprudente puede tener un balance excelente») destapó que ninguna prueba vigilaba el tope anual: se añadió un caso determinista a CAR-B04 y ahora la detecta (comprobado aplicando la mutación a mano) |

Partidas de prueba avanzadas: `scripts/datos-prueba/carrera-2029-post.json` y `carrera-2031-aniversario.json`
(bot «equilibrada», semilla 4242; se rehacen con `node scripts/generar_partidas_prueba.mjs`).

## 5. Seguridad

- Toda la interfaz se construye con `createElement` y `textContent`: ni `innerHTML`, ni `eval`, ni `new Function`
  en ningún archivo del juego (comprobado con búsqueda en el código).
- La página solo hace dos peticiones, al mismo origen: `datos.json` y, al empezar o continuar, `carrera.json`;
  ambos se validan con el motor antes de usarse.
- Importación: máximo 700 000 caracteres, JSON sin revivir, claves exactas en todos los niveles, números en rango,
  identificadores existentes; un archivo con `<img onerror>` o con `__proto__` se rechaza sin ejecutar nada
  (CAR-G02 y CMG-OPC). Las ranuras guardadas también se validan al leerlas: si no cuadran, se trata como guardado
  dañado.
- `localStorage` solo se escribe si la persona lo pide; nunca hay datos personales. La clave de la 1.0 solo se lee.
- Sin cookies, sin servicios externos, sin rastreadores, sin pagos, sin publicidad. La CSP no cambia.

## 6. Accesibilidad

- axe-core sin infracciones WCAG 2.2 A/AA en cada pantalla y departamento, en escritorio (1280 px) y móvil
  (390 px): portada, elección, tutorial, plan, 13 departamentos en Cuaresma y en turno mensual, acontecimiento,
  cada fase del Jueves Santo, informe, balance, aniversario y memoria (A11Y-06).
- Foco: va al título al cambiar de pantalla, de departamento, de paso del tutorial y de fase del Jueves; se
  conserva al mover, delegar y guardar. Diálogos modales nativos; Escape no cierra un acontecimiento sin decidir.
- Gráficos y Gantt con `role="img"` y descripción textual que incluye todos los valores; tablas con `caption`.
- Controles de al menos 44 px en móvil (CMG-FIN lo mide en cada departamento); movimiento reducido sin
  animaciones (el cortejo se dibuja quieto).
- **Solo pruebas automáticas.** No se ha probado con VoiceOver, TalkBack, NVDA ni JAWS, ni en Safari o un iPhone
  real (en este entorno no hay WebKit instalable). Conviene hacerlo antes de publicar.
- Ajuste para axe: en móvil la barra fija de «Terminar» tapa al desplazarse lo que pasa por debajo; se añadió
  `scroll-padding-bottom` para que el foco nunca quede oculto, y la prueba revisa cada pantalla desde arriba.

## 7. Limitaciones pendientes

1. 128 acontecimientos, no 200.
2. Sin sonido (no hay grabaciones autorizadas).
3. Solo Chromium: sin Safari/WebKit, Firefox, iPhone real ni lectores de pantalla reales.
4. Discrepancia Ortegal / Ortigueira de una banda: pendiente de confirmar por la Cofradía.
5. Las fechas de tradición (Tres Gracias, Réquiem, Novena, Divina Misericordia) siguen su patrón documentado; las
   de 2028–2031 son previstas, no confirmadas.
6. Peso de la página del juego: 156 KB comprimidos (era 102).
7. Prueba de la web ajena al juego: LEC-01 falla en la portada el 8 de diciembre por el interlineado del título
   litúrgico del día («Solemnidad de la Inmaculada…»); depende de la fecha y del código de la portada, que esta rama
   no toca.
