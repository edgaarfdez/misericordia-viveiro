# Web de la Cofradía de la Misericordia de Viveiro

Web estática (un solo `index.html`, con páginas internas por secciones), en castellano y gallego, sin cookies ni base de datos.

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
| `img/galeria/…` | Fotos de la galería; añade sus nombres a `GALERIA` |

## Qué se edita y dónde

Todo lo que cambia cada año está al final de `index.html`, en el bloque `DATOS EDITABLES`:

- `PROCESION`: fecha y hora de salida (la cuenta atrás se calcula sola).
- `CALLES`: itinerario en orden.
- `AGENDA`: cultos y actos que salen marcados en el calendario.
- `NOTICIAS`: la más reciente primero, con título, resumen y cuerpo en `es` y `gl`, y foto opcional.
- `GALERIA`: lista de fotos de `img/galeria/`.

## Publicar gratis en GitHub Pages

1. Crea un repositorio en GitHub (por ejemplo `misericordiaviveiro`) y sube todos estos archivos.
2. En el repositorio: Settings → Pages → Source: «Deploy from a branch» → rama `main`, carpeta `/ (root)`.
3. En un par de minutos estará en `https://TU-USUARIO.github.io/misericordiaviveiro/`.
4. Dominio propio (opcional): en Settings → Pages → Custom domain escribe, por ejemplo, `misericordiaviveiro.es` y en tu proveedor del dominio crea los registros DNS que indica GitHub.

## Al cerrar el blog antiguo

En WordPress.com, deja una última entrada fija con el enlace a la nueva web antes de hacerlo privado. Así no se pierden las visitas que lleguen desde buscadores.

## Evangelio del día (automático)

La portada muestra cada día el evangelio completo, sin enlaces a otras páginas:

- El **texto** es el de la **Biblia de Torres Amat** (1836, dominio público), incluida en la web (`datos/biblia/`, tomada del proyecto Euangelia, licencia MIT).
- La **cita** y el **día litúrgico** se toman cada noche de la *Palabra del día* de Vatican News.
- La tarea `.github/workflows/evangelio.yml` ejecuta `scripts/evangelio.py` poco después de las 00:00 y deja preparados **hoy y los 6 días siguientes** en `datos/evangelio.json`. Si alguna noche falla, la web sigue teniendo el evangelio.

La tarea declara sus propios permisos (`contents: write` solo en el trabajo que guarda el archivo), así que **no hace falta** cambiar «Workflow permissions» en la configuración del repositorio; puede quedarse en «Read repository contents». Para probarla: **Actions → Evangelio del día → Run workflow**.

Si un día falta el evangelio de hoy, la web muestra el último disponible **con su fecha real** y un aviso; nunca lo presenta como «de hoy». El script comprueba que la página de Vatican News corresponde a la fecha pedida antes de guardar nada.

Para poner a mano un día concreto:

    python3 scripts/evangelio.py --cita 2027-03-25 "Juan 13, 1-15" "Jueves Santo"

## Vídeo de la portada

Justo debajo del menú, a todo el ancho (como la Congregación de Mena), se reproducen en bucle y sin sonido varios fragmentos del vídeo de YouTube «Procesión de la Misericordia 2022», del canal de la Xunta de Cofradías de la Semana Santa de Viveiro. Solo vídeo: mientras carga, la franja queda en negro con el escudo y el título.

Para cambiarlo, edita `VIDEO` en `index.html` (bloque DATOS EDITABLES):

- `youtube`: el código del vídeo (lo que va tras `youtu.be/`).
- `clips`: los tramos `[inicio, fin]` en segundos que se encadenan.
- `archivo`: si algún día tenéis un vídeo propio (MP4 horizontal, menos de 15 MB), ponlo en `video/` y escribe aquí su ruta; tiene prioridad sobre YouTube.

## Datos pendientes de confirmación oficial

- `PROCESION.confirmada`: mientras sea `false`, la web indica «hora prevista (la de 2026), pendiente de confirmación oficial». Cámbialo a `true` cuando la Cofradía confirme la hora.
- `AGENDA`: los actos con `pendiente: true` muestran «por confirmar».
- Bandas del cortejo: se indica que son las de 2026, pendientes de confirmar para 2027.

## Hazte hermano

No hay PDF oficial publicado: el botón pide el formulario por WhatsApp (mensaje ya redactado). Cuando la Cofradía facilite el PDF oficial, guárdalo como `docs/solicitud-inscripcion.pdf` y se puede volver a enlazar.

## Idiomas y accesibilidad

- Enlace directo en gallego: `https://edgaarfdez.github.io/misericordia-viveiro/?lang=gl` (se puede combinar con una sección, p. ej. `?lang=gl#galeria`). La dirección manda sobre la preferencia guardada.
- Galería: cada foto tiene descripción en castellano y gallego (`ALT_GAL` en `index.html`). Al añadir fotos, añade también su descripción.
- Hay enlace «Saltar al contenido», menú y visor de fotos manejables con teclado (Tab, Escape, flechas) y títulos de página por sección.

## Agenda, noticias y avisos

- `SEMANAL`: cultos fijos (ahora, Eucaristía los sábados a las 19:00). `SIN_CULTO`: sábados sin Eucaristía (excepciones), en formato AAAA-MM-DD; se quitan del calendario y del archivo .ics.
- `AGENDA`: actos con fecha; `pendiente: true` muestra «Por confirmar». Los actos pasados desaparecen solos. El botón .ics solo descarga la Eucaristía semanal (dato confirmado).
- `NOTICIAS`: comunicados con fecha; campos opcionales `actualizado` y `origen`. Se agrupan por año. La información permanente (cuota, horarios fijos) va en su sección, no como noticia.
- Cuenta atrás: durante la procesión muestra «Procesión en curso» y al terminar un agradecimiento; nunca salta sola al año siguiente. Para la próxima Semana Santa, cambia `PROCESION`.
- Aviso legal y privacidad (`#privacidad`): texto provisional pendiente de validar por la Cofradía y de revisión jurídica.
