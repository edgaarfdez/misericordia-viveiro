# Informe: sección Juegos y Trivial de la Misericordia (pack 17, diciembre de 2026)

Rama `juegos-trivial`, construida sobre `pie-e-historia` (PR #12). Alcance acordado con el responsable: solo el
Trivial (pack 17), con preguntas redactadas a partir de datos ya verificados del repositorio.

## Qué hay

- **Sección Juegos / Xogos** en el menú y en el pie, con portada propia (`/juegos/`, `/gl/juegos/`) que muestra solo
  los juegos publicados del catálogo `datos/juegos/juegos.json` (hoy, el Trivial; ninguna tarjeta vacía).
- **Trivial de la Misericordia** (`/juegos/trivial/`, `/gl/juegos/trivial/`):
  - *Partida clásica*: tablero propio de 24 casillas en seis tramos (capilla de cada categoría, dos casillas de
    preguntas y una de Tres Gracias). Se tira el dado, se elige sentido, y al acertar en la capilla de una categoría
    se enciende su vela en el candelabro. Con las seis, pregunta final difícil. De 1 a 4 jugadores en el mismo
    dispositivo, con alias temporales; acierto = vuelve a tirar, fallo = pasa el turno.
  - *Partida rápida*: 10, 20 o 30 preguntas de todas las categorías, de menos a más difícil.
  - *Partida personalizada*: categorías, dificultad, número de preguntas y cronómetro.
  - *Reto del día*: cinco preguntas iguales para todos ese día (hora de Madrid), sin servidor.
  - En todos: explicación y fuente tras cada respuesta, enlace a la página de la web donde ampliar, barra de
    progreso, puntos y racha, resultados por categoría, repaso de fallos, «Practicar las falladas», repetir y
    compartir el resultado (sin datos personales).
  - Cronómetro opcional (15, 20 o 30 s), apagado por defecto y en pausa si la pestaña queda oculta.
  - Récords personales opcionales, solo en el navegador y borrados al desactivarlos.
- **Identidad propia**: candelabro de seis velas, capillas en rombo, iconos dibujados para cada categoría (libro,
  columna, capilla, farol, cáliz, medalla) y colores de la casa (#141010, #8e1d22, oro de la candelería). No usa
  nombres, tableros, quesitos ni ningún elemento gráfico de Trivial Pursuit; el nombre «Trivial» se usa en sentido
  genérico, como pidió el responsable.

## Banco de preguntas

`datos/juegos/preguntas.json`: **154 preguntas, 148 verificadas y publicadas** (historia 19, titulares 18,
patrimonio 24, procesiones 29, cultos 19, vida cofrade 39) y 6 en `revisar`, que no se publican:

| Pregunta | Por qué no se publica |
|---|---|
| his-idea-2005, his-junta-constitutiva | Solo constan en la investigación de diciembre de 2026 (Libro Pregón 2007), sin cotejar |
| pat-reedificacion-1648, pat-local-2023 | Ídem (diócesis y Libro Pregón 2022; Libro Pregón 2024) |
| pro-banda-2008 | Ídem (Libro Pregón 2009) |
| pat-trono-anio | Fuentes contradictorias: 1962 (Cofradía) / 1964 (presentación de 2016) |

Fuentes de las verificadas: Estatutos (2023), Reglamento de Régimen Interno (2007), programación anual de 2026,
circular de 10-01-2026, BOE de 29-04-2013, entradas del blog ya comprobadas al hacer la web y confirmaciones del
responsable de 7-12-2026. Cada pregunta lleva fuente, fecha de revisión y, si existe, enlace a la web.

Datos de prueba, aparte y nunca publicados: `datos/juegos/preguntas-prueba.json` (36 preguntas marcadas
«[PRUEBA]»).

El motor soporta miles de preguntas sin cambios: la selección es lineal en el tamaño del banco y el archivo se
descarga una sola vez al abrir el juego (148 preguntas ≈ 28 KB comprimidas; el presupuesto de 40 KB da para ≈ 200,
y basta con subirlo si el banco crece).

**Pendiente de decidir:** el pack pedía al menos 300 preguntas. Con lo que está contrastado hoy no se llega a 300 sin
inventar datos ni repetir preguntas casi iguales; el juego se adapta al banco que haya y un banco de 300 o más se
puede importar sin tocar el código (`manual-preguntas.md`, sección «Importar un lote»).

## Arquitectura

| Pieza | Archivo |
|---|---|
| Motor de preguntas reutilizable (validación, azar con semilla, selección sin repetir, reparto por categorías, dificultad progresiva, barajado equilibrado, puntos, reto diario, estadísticas) | `secciones/juegos/motor-preguntas.js` |
| Reglas del Trivial sin DOM (tablero, turnos, velas, final, abandono, clasificación) | `secciones/juegos/trivial-logica.js` |
| Textos de la interfaz en castellano y gallego | `secciones/juegos/trivial-textos.js` |
| Interfaz | `secciones/juegos/trivial-ui.js`, `trivial.css`, `trivial.html` |
| Portada de juegos | `secciones/juegos/portada.html` |
| Catálogo y datos | `datos/juegos/juegos.json`, `preguntas.json`, `preguntas-prueba.json` |
| Esquema y manuales | `docs/juegos/` |
| Generación y publicación del banco | `scripts/paginas.mjs` |

La web sigue siendo estática y del mismo generador. Las páginas de juegos son «propias» (como Historia o
Documentación): su contenido, sus estilos y su código solo van en ellas y se abren con carga normal.

## Seguridad y privacidad

- Sin cuentas, contraseñas, servidores, bases de datos, publicidad, analítica, rastreadores, pagos ni clasificaciones
  públicas. Ninguna conexión a otros dominios (RED-01 y JUE-NAV lo comprueban).
- CSP sin cambios: los scripts del juego van en línea, autorizados por su huella sha256, como el resto de la web;
  `connect-src 'self'` basta para descargar el banco; Trusted Types sigue exigido. La interfaz no usa `innerHTML`:
  todo el texto del banco y los alias se pintan con `textContent`.
- El banco se valida al generar (detiene la publicación) y otra vez en el navegador (descarta lo inválido sin romper
  el juego): solo texto, sin `<`, `>`, entidades HTML ni `javascript:`/`data:`; enlaces solo a páginas de esta web;
  longitudes máximas; ids, enunciados y respuestas sin duplicar.
- Sin cookies. `localStorage` solo si la persona marca «Guardar mis récords»; guarda puntuaciones y fechas, nunca
  nombres; al desmarcarlo se borra. El aviso legal (apartado Cookies) lo explica en los dos idiomas.
- Compartir: texto con el resultado y la dirección limpia del juego, por el menú de compartir del sistema o el
  portapapeles; nada se envía a la Cofradía ni a terceros.

## Accesibilidad

- Teclado completo (sin teclas rápidas de una letra), foco al encabezado de cada pantalla, al enunciado y al
  resultado; región de estado para anunciar acierto, fallo, turno y tiempo.
- Acierto y error con icono y texto («✓ Correcta», «✗ Tu respuesta»), no solo color; velas con su icono de
  categoría y descripción textual del candelabro y del tablero.
- Controles de 44–54 px; diseño desde 320 px (PAN-01); zoom; modo claro y oscuro; `prefers-reduced-motion`
  desactiva dado animado, llamas y transiciones; sin sonido.
- Cronómetro opcional (WCAG 2.2.1) y en pausa con la pestaña oculta. Terminar partida con confirmación propia, sin
  diálogos del navegador.
- axe-core sin infracciones WCAG 2.2 A/AA en menú, configuración, pregunta, explicación, tablero, confirmación y
  resultados (A11Y-05), en escritorio y móvil, claro y oscuro; y en las páginas de juegos dentro de A11Y-01.

## Pruebas

| Prueba | Qué cubre |
|---|---|
| `node scripts/pruebas_juegos.mjs` (23 casos) | Validación (14 tipos de pregunta mal formada o peligrosa), azar reproducible y dado equilibrado, sin repeticiones en 200 partidas, reparto por categorías, dificultad progresiva y estricta, bancos incompletos, reciclado, reto diario, barajado (la correcta 1000/1000/1000/1000 en A–D), puntuación, estadísticas, tablero, movimiento, turnos, velas, final, 100 partidas simuladas completas de 1 a 4 jugadores, abandono y textos en los dos idiomas |
| JUE-PUB (sin navegador) | Banco publicado = verificadas; nada de prueba; ninguna verificada con fuente «pendiente»; enlaces y anclas existentes; código de juegos solo en su página; lanza las pruebas de node |
| JUE-NAV (Chromium) | Partida rápida entera solo con teclado, práctica de falladas, personalizada con aviso de banco insuficiente, terminar con confirmación, reto repetible, clásica de dos jugadores hasta la victoria, alias como texto, nada guardado sin permiso |
| JUE-OPC (Chromium) | Gallego, cronómetro que se agota y se pausa, récords que se guardan solo al activarlos y se borran al desactivarlos, texto compartido |
| A11Y-05 (Chromium) | axe en cada pantalla del Trivial |
| Pruebas generales | Las páginas de juegos entran en NAV-01, A11Y-01, teclado, 320 px, zoom, sin JavaScript, peso, conexiones y demás |
| Mutaciones (14) | Pregunta de prueba o pendiente publicada, ancla rota, código en todas las páginas, motor que repite o no baraja, HTML aceptado, fallo que no pasa turno, vela fuera de su capilla, foco perdido, alias como HTML, cronómetro sin pausa, récords sin permiso, respuestas sin contraste: todas detectadas |

Resultados del 8-12-2026: `comprobar.py` 27/27 (un aviso de longitud de descripciones ya existente),
navegador Chromium 51/51, seguridad superada, mutaciones de juegos 14/14.

## Rendimiento: antes y después

| | Antes (PR #12) | Después | Diferencia |
|---|---|---|---|
| Inicio (`index.html`) | 201,1 KB · 54,9 KB comprimido | 201,9 KB · 55,2 KB | +0,8 KB · +0,3 KB (enlace del menú y del pie, contenedor vacío de la sección y párrafo de privacidad) |
| Procesión | 202,9 · 55,1 KB | 203,8 · 55,5 KB | +0,8 · +0,4 KB |
| Portada de juegos | — | 206,8 · 56,3 KB | página nueva, sin código de juego |
| Trivial | — | 298,3 · 83,2 KB | página nueva: página común + motor, interfaz y estilos (78 KB de JS y 15 KB de CSS sin comprimir) |
| Banco de preguntas | — | 142 KB · 28 KB | solo se descarga al abrir el Trivial |

Ninguna otra página descarga nada de los juegos (JUE-PUB). La primera carga de Inicio sigue dentro de su presupuesto
(REN-03). El presupuesto total del paquete pasa de 40 a 48 MB: ya lo superaba el archivo fotográfico 2007–2008
(+2,6 MB) del PR #12; los juegos suman 1,2 MB (cuatro páginas y el banco).

## Limitaciones y pendientes

1. **300 preguntas**: hay 148 verificadas (ver arriba). Seis más esperan cotejo.
2. **Navegadores**: probado en Chromium (escritorio y móvil emulado). Aquí no se han podido descargar WebKit ni
   Firefox; la tarea de GitHub «Publicar web» ejecuta todas las pruebas también en ellos. Conviene una prueba
   manual en un iPhone y un Android reales antes de fusionar.
3. **Gallego**: textos de la interfaz y de las 154 preguntas redactados aquí; conviene una revisión de un hablante.
4. **No hechas** (opcionales del pack, para no restar estabilidad): logros y medallas, desafíos especiales de Semana
   Santa y estadísticas acumuladas entre partidas.
5. **Reto diario**: si cambia el banco, cambia el reto de ese día (es determinista con el banco publicado).
6. **Compartir**: en navegadores sin menú de compartir ni portapapeles se muestra el texto para copiarlo a mano.
7. Fuera de alcance por decisión del responsable: puzles, rosco y demás juegos (el catálogo y el motor están listos
   para añadirlos; `manual-nuevos-juegos.md`).
