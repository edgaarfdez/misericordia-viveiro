# Web de la Cofradía de la Misericordia de Viveiro

Web estática en castellano y gallego, sin cookies ni base de datos.

## Cómo está hecha: plantilla y páginas

- **Los datos** se editan en `datos/` (ver «Qué se edita y dónde»). **Los textos fijos y el diseño**, en `plantilla.html`.
- `node scripts/paginas.mjs` genera a partir de ella todas las páginas: `index.html`, `la-cofradia/`, `procesion/`, `noticias/` (y una carpeta por noticia), `galeria/`, `hermandad/`, `contacto/`, `aviso-legal/` y `404.html`, además de `sitemap.xml` y `robots.txt`. **No edites esos archivos directamente**: se sobrescriben.
- Si se añaden o cambian fotos, antes hay que ejecutar `python3 scripts/imagenes.py` (crea las versiones WebP en `img/v/` y las imágenes para redes en `img/og/`).

Orden tras cualquier cambio: `python3 scripts/imagenes.py` (solo si hay fotos nuevas) → `node scripts/paginas.mjs` → `python3 scripts/comprobar.py` → subir.

## Direcciones de cada sección

| Sección | Dirección |
|---|---|
| Inicio | `/` |
| La Cofradía | `/la-cofradia/` (`#historia`, `#titulares`, `#identidad`, `#junta`, `#sede`) |
| Procesión | `/procesion/` (`#dia-hora`, `#itinerario`, `#asistir`, `#participar`, `#bandas`) |
| Noticias | `/noticias/` y `/noticias/<id>/` para cada noticia |
| Galería | `/galeria/` |
| Historia y patrimonio | `/historia/` (`#cronologia`, `#capilla`, `#patrimonio`). El texto está en `secciones/historia.html` y solo va en esa página |
| Documentación oficial | `/documentacion/` (`#normas`, `#formularios`, `#programaciones`) |
| Juegos | `/juegos/` (portada de juegos), `/juegos/trivial/` (Trivial de la Misericordia) y `/juegos/cofradia-manager/` (simulador de gestión). Su código y sus estilos solo van en esas páginas; ver `docs/juegos/` |
| Hermandad | `/hermandad/` (`#hazte-hermano`, `#grupo-joven`) |
| Contacto | `/contacto/` |
| Aviso legal y privacidad | `/aviso-legal/` (`#privacidad`, `#cookies`, `#creditos`) |

Los enlaces antiguos con `#` (`…/#procesion`, `…/#noticia-nueva-web`) siguen funcionando: llevan a la dirección nueva. Dentro de la web se cambia de sección sin recargar, pero cada dirección existe como archivo y se puede compartir o abrir directamente.

La dirección pública está en `SITIO`, al principio de `scripts/paginas.mjs`. Si la Cofradía estrena dominio propio, cambia esa línea y vuelve a generar: se actualizan las direcciones canónicas, las de redes sociales y el mapa de la web.

## Buscadores y redes sociales

- Cada página tiene su título, descripción, dirección canónica (siempre sin `?lang=` ni otros parámetros, para que no cuenten como páginas distintas) e imagen para compartir de 1200×630 (`img/og/`).
- Datos estructurados (schema.org) solo con lo que ya publica la web: nombre, logotipo, redes sociales, Capilla de la Misericordia en Viveiro, migas de pan y fecha de las noticias. **No** se marca la procesión como evento mientras la hora no esté confirmada.
- `sitemap.xml` lista todas las páginas. Se puede enviar en Google Search Console (propiedad de prefijo de URL `https://edgaarfdez.github.io/misericordia-viveiro/`).
- `robots.txt`: los buscadores solo lo leen en la raíz de un dominio, así que en `github.io/misericordia-viveiro/` no tiene efecto (no impide nada: todo es indexable). Empezará a contar si la web pasa a un dominio propio.

## Fotos y velocidad

- Cada foto se sirve en WebP del tamaño justo para cada pantalla (anchos 400, 720, 1080 y 1600 px), con el JPG original como alternativa para navegadores antiguos y para el visor.
- Las fotos de las secciones que no se están viendo no se descargan hasta que se abre la sección; el vídeo de YouTube solo se carga en Inicio.
- Los tipos de letra están en `fuentes/` (licencia SIL Open Font License, ver `fuentes/LICENCIAS.txt`): ya no se piden a Google.
- Los fondos de la cabecera, el menú móvil, las cabeceras de sección y el pie usan anchos concretos de `img/v/` (al final de los estilos de `plantilla.html`); si se cambian los anchos en `imagenes.py`, hay que revisarlos.

## Archivos que faltan por añadir

Ponlos con estos nombres exactos; si falta alguno, la web muestra un emblema en su lugar.

| Archivo | Qué es |
|---|---|
| `img/portada.jpg` | Foto grande de portada (horizontal, mínimo 1920 px de ancho) |
| `img/ecce-homo.jpg` | Foto del Santísimo Ecce-Homo (vertical 4:5) |
| `img/clemencia.jpg` | Foto de Nuestra Señora de la Clemencia (vertical 4:5) |
| `img/hermanos.jpg` | Foto de hermanos o del cortejo para el carrusel (horizontal) |
| `img/itinerario.jpg` | Plano del recorrido |
| `img/logo.png` | Escudo de la cofradía (cuadrado, fondo transparente) |
| `img/galeria/…` | Fotos de la galería; añádelas a `datos/galeria.json` y ejecuta `scripts/imagenes.py` |

## Juegos

- Preguntas del Trivial: `datos/juegos/preguntas.json` (solo se publican las `verificada`). Manual: `docs/juegos/manual-preguntas.md`; esquema: `docs/juegos/esquema-preguntas.json`.
- Catálogo de juegos y nuevos juegos: `datos/juegos/juegos.json` y `docs/juegos/manual-nuevos-juegos.md`.
- Código: `secciones/juegos/` (motor de preguntas reutilizable, reglas, textos en castellano y gallego, interfaz y estilos). Pruebas: `node scripts/pruebas_juegos.mjs`, JUE-PUB, JUE-NAV, JUE-OPC y A11Y-05.
- Informe de seguridad, accesibilidad, rendimiento y limitaciones: `docs/juegos/informe.md`.
- Cofradía Manager: datos en `datos/juegos/manager/` (temporada, equipos, patrimonio, bandas, acciones, acontecimientos, Jueves Santo), código en `secciones/juegos/manager-*.js`. Manual (mantenimiento, temporadas y acontecimientos nuevos, equilibrio): `docs/juegos/manual-manager.md`; informe: `docs/juegos/informe-manager.md`. Pruebas: `node scripts/pruebas_manager.mjs`, CMG-NAV, CMG-OPC y A11Y-06.

## Qué se edita y dónde

Cada dato se escribe **una sola vez**; al generar, aparece en todos los sitios donde se usa: menú, portada, páginas, pie, aviso legal, calendario y datos para buscadores.

**`datos/sitio.json`: datos de la Cofradía y del año**

| Para cambiar… | Campo |
|---|---|
| Teléfono / WhatsApp | `contacto.whatsapp` (solo cifras, con 34 delante) y `contacto.telefono` (como se muestra). Solo el teléfono oficial: CON-02 impide publicar otros |
| Secretaría | `secretaria`: `correos`, horario de `cuaresma` y del `resto` del año, `lugar` (castellano y gallego) y `vigencia` (año) |
| Redes sociales | `redes.instagram`, `redes.facebook`, `redes.x` (siempre `https://…`) |
| Dirección y mapa | `sede.direccion`, `sede.localidad`, `sede.mapa` |
| Cuota | `cuota` (p. ej. `"20 €"`) y `cuota_confirmada` (`true` quita el aviso «pendiente de confirmación») |
| Horario de la Eucaristía | `semanal`: `dia` (0 domingo … 6 sábado), `hora`, `dias` (plural en castellano y gallego, p. ej. `["sábados","sábados"]`) |
| Sábados sin Eucaristía | `sin_culto`: fechas `AAAA-MM-DD` |
| Procesión del año | `procesion.inicio` y `procesion.fin` (hora de Viveiro, con `+01:00` en invierno o `+02:00` en verano) y `procesion.confirmada`. Se añade sola a la agenda, a la cuenta atrás y a la página de Procesión |
| Recorrido de la procesión | `datos/recorrido.json`: tramos en orden con su nombre en castellano y gallego y los puntos del plano de /procesion/. Cambiar un nombre es directo; cambiar el trazado exige redibujar los puntos |
| Otros actos (Tres Gracias, novena…) | `agenda`: `fecha`, `hora` opcional, `es`, `gl`, `lugar` y `pendiente: true` mientras no esté confirmado |
| Vídeo de portada | `video` (ver «Vídeo de la portada») |

**`datos/documentos.json`**: Estatutos, Reglamento, formularios y programaciones de `/documentacion/`. Ver `docs/documentacion-oficial.md` (cómo aprobar un formulario o añadir la programación de un año).

**`datos/noticias.json`**: noticias, la más reciente primero. Cada una tiene `id` (que forma su dirección, `/noticias/<id>/`), `fecha`, `img` opcional, y `es`/`gl` con `t` (título), `r` (resumen) y `c` (párrafos). Opcionales: `actualizado` y `origen`.

**`datos/galeria.json`**: fotos de la galería en su orden. Cada una tiene `archivo`, `cat` (categoría), `titulo` (pie visible) y `alt` (descripción para lectores de pantalla), los dos en castellano y gallego, y `autor` (vacío si no se conoce). En el título solo va contexto confirmado: imagen, lugar, acto y año cuando se sepan.

**`datos/evangelio.json`**: lo rellena la tarea automática; no se edita a mano.

Programa de un año nuevo: cambia `procesion` (fecha, hora y `confirmada`) y `agenda` en `sitio.json`, y `recorrido.json` si cambia el itinerario, añade una noticia en `noticias.json` y ejecuta `node scripts/paginas.mjs` y `python3 scripts/comprobar.py`.

## Mantenimiento a largo plazo

Manual integral, copias, continuidad e incidencias: `docs/auditoria/pack24/` (empieza por `RESUMEN-EJECUTIVO.md` y `MANUAL-MANTENIMIENTO.md`).

## Comprobaciones antes de publicar

`python3 scripts/comprobar.py` revisa en unos 15 segundos:

- **Datos:** fechas y horas válidas en `sitio.json`, noticias completas en los dos idiomas, fotos existentes y el evangelio con formato correcto.
- **Archivos:** que todo lo que enlazan las páginas existe (páginas, fotos, fuentes y anclas `#`) y que no quedan marcas sin sustituir.
- **Navegador:** que Inicio y cada dirección abren su sección, la navegación sin recargar y el botón Atrás, el cambio de idioma, el visor de fotos, el botón de inscripción, el menú móvil, los enlaces antiguos con `#`, la página de «no encontrada» y lo esencial sin JavaScript. También detecta errores de JavaScript y bloqueos de la política de seguridad.

Con `--sin-navegador` hace solo las dos primeras partes, sin instalar nada. Para la parte de navegador: `pip install playwright` y `playwright install chromium`.

En GitHub, la tarea **Publicar web** (`.github/workflows/publicar.yml`) ejecuta estas comprobaciones sobre el paquete que se va a publicar y **no publica si fallan**; en los pull requests solo comprueba. **Cómo revisarlo:** pestaña **Actions** del repositorio. Una marca verde junto al último cambio significa que todo está bien; una roja, que hay algo que corregir, y al abrirla aparece la lista de fallos. La publicación en Pages (ejecución «pages build and deployment») se ve en la misma pestaña; si ha terminado en verde, la web está actualizada en uno o dos minutos.


## Seguridad

Ver `docs/seguridad.md`: qué protege la web (CSP estricta, Trusted Types, validación de datos, verificación pública), las pruebas de seguridad (`scripts/pruebas_seguridad.py`, bloqueantes en cada publicación), las reglas al cambiar el código, lo que GitHub Pages no permite y qué hacer ante una modificación no autorizada.

## Dos idiomas y buscadores

La web tiene una dirección por idioma: castellano en la raíz y galego bajo `gl/`. `node scripts/paginas.mjs` genera las dos versiones de cada página desde la misma plantilla. Ver `docs/seo.md`: cómo funciona, qué tener en cuenta al añadir textos o noticias y qué limita GitHub Pages.

## Rendimiento

Ver `docs/rendimiento.md`: qué hace rápida la primera pantalla, qué tener en cuenta al añadir fotos o contenido a Inicio, cómo medir (Actions → **Medir rendimiento**) y lo que se evaluó y no se aplicó.

## Publicar gratis en GitHub Pages

1. Crea un repositorio en GitHub (por ejemplo `misericordiaviveiro`) y sube todos estos archivos.
2. En el repositorio: Settings → Pages → Source: «Deploy from a branch» → rama `main`, carpeta `/ (root)`.
3. En un par de minutos estará en `https://TU-USUARIO.github.io/misericordiaviveiro/`.
4. Dominio propio (opcional): en Settings → Pages → Custom domain escribe, por ejemplo, `misericordiaviveiro.es` y en tu proveedor del dominio crea los registros DNS que indica GitHub.

## Al cerrar el blog antiguo

En WordPress.com, deja una última entrada fija con el enlace a la nueva web antes de hacerlo privado. Así no se pierden las visitas que lleguen desde buscadores.

## Evangelio del día y publicación

La portada muestra cada día el evangelio completo, sin enlaces a otras páginas:

- El **texto** es el de la **Biblia de Torres Amat** (1836, dominio público), incluida en la web (`datos/biblia/`, tomada del proyecto Euangelia, licencia MIT).
- La **cita** y el **día litúrgico** se toman de la *Palabra del día* de Vatican News, con fechas de Europe/Madrid.
- La tarea `.github/workflows/publicar.yml` lo obtiene cada noche (hoy y 6 días más), genera la web, la comprueba, la publica en GitHub Pages y **verifica la URL pública**. Si algo falla, abre un issue que te llega por correo.

Todos los detalles (arquitectura, qué bloquea la publicación y qué es solo un aviso, migración y cómo volver atrás) están en `docs/publicacion.md`.

Si un día falta el evangelio de hoy, la web muestra el último disponible **con su fecha real** y un aviso; nunca lo presenta como «de hoy».

Para poner a mano un día concreto:

    python3 scripts/evangelio.py --cita 2027-03-25 "Juan 13, 1-15" "Jueves Santo"

## Vídeo de la portada

Justo debajo del menú, a todo el ancho (como la Congregación de Mena), se reproducen en bucle y sin sonido varios fragmentos del vídeo de YouTube «Procesión de la Misericordia 2022», del canal de la Xunta de Cofradías de la Semana Santa de Viveiro. Solo vídeo: mientras carga, la franja queda en negro con el escudo y el título.

Para cambiarlo, edita `video` en `datos/sitio.json`:

- `youtube`: el código del vídeo (lo que va tras `youtu.be/`).
- `clips`: los tramos `[inicio, fin]` en segundos que se encadenan.
- `archivo`: si algún día tenéis un vídeo propio (MP4 horizontal, menos de 15 MB), ponlo en `video/` y escribe aquí su ruta; tiene prioridad sobre YouTube.

## Datos pendientes de confirmación oficial

- `procesion.confirmada` (en `datos/sitio.json`): mientras sea `false`, la web indica «hora prevista (la de 2026), pendiente de confirmación oficial». Cámbialo a `true` cuando la Cofradía confirme la hora.
- `agenda`: los actos con `pendiente: true` muestran «por confirmar».
- `cuota_confirmada`: mientras sea `false`, junto a la cuota se indica «Importe pendiente de confirmación oficial».
- Tabla de verificación de los datos históricos y sus fuentes: `docs/verificacion-datos.md`.
- Bandas del cortejo: se indica que son las de 2026, pendientes de confirmar para 2027.

## Hazte hermano

No hay PDF oficial publicado: el botón pide el formulario por WhatsApp (mensaje ya redactado). Cuando la Cofradía facilite el PDF oficial, guárdalo como `docs/solicitud-inscripcion.pdf` y se puede volver a enlazar.

## Idiomas y accesibilidad

- Enlace directo en gallego: `https://edgaarfdez.github.io/misericordia-viveiro/?lang=gl` (se puede combinar con una sección, p. ej. `/galeria/?lang=gl`). La dirección manda sobre la preferencia guardada.
- Galería: cada foto tiene descripción en castellano y gallego (`alt` en `datos/galeria.json`). Al añadir fotos, añade también su descripción.
- Hay enlace «Saltar al contenido», menú y visor de fotos manejables con teclado (Tab, Escape, flechas) y títulos de página por sección.

## Agenda, noticias y avisos

- `semanal` y `sin_culto` (en `datos/sitio.json`): cultos fijos y sábados sin Eucaristía; se quitan del calendario y del archivo .ics.
- `agenda`: actos con fecha; `pendiente: true` muestra «Por confirmar». Los actos pasados desaparecen solos. El botón .ics solo descarga la Eucaristía semanal (dato confirmado).
- Noticias (`datos/noticias.json`): comunicados con fecha; campos opcionales `actualizado` y `origen`. Se agrupan por año. La información permanente (cuota, horarios fijos) va en su sección, no como noticia.
- Cuenta atrás: durante la procesión muestra «Procesión en curso» y al terminar un agradecimiento; nunca salta sola al año siguiente. Para la próxima Semana Santa, cambia `procesion` en `datos/sitio.json`.
- Aviso legal y privacidad (`/aviso-legal/`): texto provisional pendiente de validar por la Cofradía y de revisión jurídica.
