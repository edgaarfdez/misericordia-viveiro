# Preparación de futuros packs (análisis, sin construir nada) — Pack 24

## Piezas reutilizables que ya existen

| Pieza | Dónde | Sirve para |
|---|---|---|
| Generador estático con plantilla, idiomas y huellas CSP | `scripts/paginas.mjs` | Cualquier página nueva (museo, catálogo) sin romper la CSP |
| Datos en JSON con validación | `datos/*.json` y las pruebas de `comprobar.py` | Fichas de titulares, mantos, adquisiciones |
| Fotos responsive con medidas y WebP | `scripts/imagenes.py`, `datos/imagenes.json` | Museo virtual y catálogos |
| Inventario de derechos | `datos/derechos.json` | Saber qué se puede publicar en cada sitio |
| Estado verificado/pendiente de cada dato | `datos/verificacion.json` | Cronología y fichas con su grado de certeza |
| Motor de preguntas con semilla | `secciones/juegos/motor-preguntas.js` | Ampliación del Trivial, reto diario, sopa de letras |
| Motor de temporada y de carrera (inmutables, validadores estrictos, migraciones) | `manager-motor.js`, `manager-carrera.js` | Mercado, economía, bandas, modos nuevos |
| Simulación con estrategias e invariantes | `estrategias_*.mjs`, `fuzz_carrera.mjs` | Comprobar el equilibrio de cualquier ampliación |

## Por funcionalidad

| Funcionalidad | Cómo encaja | Limitación actual |
|---|---|---|
| Museo virtual, fichas de los titulares | Páginas generadas desde `datos/museo/*.json`, cada pieza con su ficha de derechos | La CSP obliga a JS en línea: un visor 3D pesado iría solo en su página, con presupuesto propio |
| Catálogo de mantos y vestimentas, inventario de adquisiciones | Mismo esquema de fichas; las fichas del Manager (`config.json → fichas`) ya separan lo real de lo simulado | No mezclar el estado simulado del juego con el inventario real |
| Mejoras de la cronología | `datos/verificacion.json` + página de historia | Falta un campo de fuente por hito |
| Mercado virtual, economía avanzada, contratación simulada de bandas | Nuevos tipos de efecto y catálogos en datos; fondos ya separados | Cada campo nuevo del estado exige validador y migración (`VERSION` 2 → 3) |
| Modo carrera ilimitado, modo histórico | El calendario ya calcula cualquier año (Pascua) | Los proyectos y el final están atados a 2031; hacen falta objetivos por año |
| Sopa de letras, reto diario, ampliación del Trivial | Banco de preguntas y semilla diaria ya existentes | El banco tiene huecos (cultos y patrimonio fáciles) |
| Panel editorial | GitHub ya es el editor (web y móvil) | Un panel propio necesitaría servidor o credenciales: no es compatible con la arquitectura actual sin un servicio nuevo (decisión de la Junta) |

## Presupuestos a respetar
Página normal 210 KB (56 KB gz), páginas con contenido propio 235/62, juego 390/110, simulador 600/165 y sus datos aparte (`scripts/comprobar.py`, PRESUPUESTO). Los motores de juego solo se
cargan en su página (comprobado por JUE-PUB).

No se ha iniciado el simulador procesional 3D.
