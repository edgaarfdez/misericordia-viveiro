# Manual: añadir un juego nuevo a la sección Juegos

La sección está pensada para crecer (puzles, rosco, memory, «organiza la procesión»…) sin tocar el resto de la web.

## Cómo está montada

| Pieza | Dónde | Qué hace |
|---|---|---|
| Catálogo | `datos/juegos/juegos.json` | Lista de juegos. Solo los `"publicado": true` tienen página y tarjeta |
| Portada de juegos | `secciones/juegos/portada.html` | Página `/juegos/` (y `/gl/juegos/`). Las tarjetas salen del catálogo |
| Página del juego | `secciones/juegos/<id>.html` | Cabecera y contenedor del juego |
| Estilos | `secciones/juegos/<id>.css` | Solo se cargan en la página del juego |
| Scripts | `secciones/juegos/*.js` (lista `scripts` del catálogo) | Se juntan en un único `<script>` en línea, solo en esa página |
| Motor de preguntas | `secciones/juegos/motor-preguntas.js` | Compartido: validación, selección sin repetir, barajado, puntos, reto diario |
| Datos | `datos/juegos/…` | El banco publicable se copia junto a la página (`banco.destino`) |
| Generador | `scripts/paginas.mjs` | Crea `juegos/<id>/` y `gl/juegos/<id>/`, valida el banco y lo publica |

Todo va en línea porque la política de seguridad (CSP) solo admite scripts y estilos autorizados por su huella; el
generador calcula las huellas. Nada de los juegos va en las demás páginas (lo vigila `JUE-PUB`), y el enrutador de
la web abre cada página de juego con una carga normal.

## Pasos

1. **Catálogo**: añade una entrada a `datos/juegos/juegos.json` con `"publicado": false` mientras se desarrolla:
   ```json
   {"id": "rosco", "publicado": false, "ruta": "juegos/rosco/", "html": "rosco.html", "css": "rosco.css",
    "scripts": ["motor-preguntas.js", "rosco-textos.js", "rosco-logica.js", "rosco-ui.js"],
    "banco": {"origen": "datos/juegos/roscos.json", "destino": "juegos/rosco/roscos.json"},
    "ilustracion": "candelabro", "titulo": {"es": "…", "gl": "…"}, "descripcion": {"es": "…", "gl": "…"},
    "seo": {"es": "…", "gl": "…"}, "etiquetas": {"es": ["…"], "gl": ["…"]}}
   ```
   `banco` es opcional. Un simulador con datos propios usa en su lugar `"datos": {"generador": "manager", "destino":
   "juegos/<id>/datos.json"}` (ver Cofradía Manager y `docs/juegos/manual-manager.md`). Si el juego usa otro formato de datos que no sea el de preguntas, hay que añadir su
   validación en `scripts/paginas.mjs` (como la de preguntas) antes de publicarlo.
2. **HTML** (`secciones/juegos/<id>.html`): copia `trivial.html`. Debe tener la cabecera (`cabpag`) con su `h1`, un
   contenedor con la clase `juegos-propia` (el enrutador la usa para saber que la página es «propia») y una región
   `role="status"` para anuncios. Textos de la página con `<span class="es">` / `<span class="gl">`.
3. **Lógica sin DOM** (`<id>-logica.js`) separada de la **interfaz** (`<id>-ui.js`), como en el Trivial: así se
   prueba en node (`scripts/pruebas_juegos.mjs`). Usa `MotorPreguntas.crearAzar` para el azar (reproducible).
4. **Textos** en `<id>-textos.js` con las mismas claves en `es` y `gl` (la prueba `JUE-I01` lo comprueba para el
   Trivial; añade la del juego nuevo).
5. **Reglas de la casa** (las cumple el Trivial; repítelas):
   - Todo texto con `textContent`; nunca `innerHTML` (además, la web exige Trusted Types).
   - Sin cookies ni conexiones a otros dominios. `localStorage` solo si la persona lo activa, y se borra al desactivarlo.
   - Foco al encabezado de cada pantalla; resultados en texto e icono, no solo en color; controles de al menos 44 px;
     sin teclas rápidas de una sola letra; cronómetro siempre opcional y en pausa si la pestaña se oculta;
     animaciones desactivadas con `prefers-reduced-motion`; nada de sonido automático.
   - Cumplir los derechos de las imágenes: solo fotos del repositorio cuya autorización cubra el uso (ver
     `datos/galeria.json` y el aviso legal); si no consta, la foto no se usa.
6. **Pruebas**: añade casos a `scripts/pruebas_juegos.mjs` y una prueba de navegador como `JUE-NAV` en
   `scripts/pruebas_navegador.py` (partida completa con ratón y con teclado, sin errores de consola), su página en
   `SECCIONES` y `PAGINAS_AXE`, y mutaciones en `scripts/mutaciones_pruebas.py`.
7. **Publicar**: `"publicado": true`, `node scripts/paginas.mjs`, `python3 scripts/comprobar.py`, y actualiza el
   inventario de `docs/pruebas.md` (`python3 scripts/comprobar.py --inventario`).

Retirar un juego: `"publicado": false` y volver a generar (el generador borra su carpeta en los dos idiomas).
