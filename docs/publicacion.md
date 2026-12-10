# Publicación de la web y Evangelio del día

## Por qué cambia la publicación

GitHub documenta dos limitaciones de `GITHUB_TOKEN`:
- Los commits que sube una tarea de GitHub Actions con `GITHUB_TOKEN` **no lanzan una publicación de GitHub Pages**.
- Lo que hace ese token tampoco lanza otras tareas, salvo `workflow_dispatch` y `repository_dispatch`.

Con «Deploy from a branch», el robot nocturno guardaba el Evangelio en `main`, pero la web pública no se actualizaba hasta el siguiente push de una persona. La solución no usa tokens personales: **la misma tarea que obtiene el Evangelio construye, comprueba, publica y verifica la web.**

## Cómo funciona: `.github/workflows/publicar.yml`

| Cuándo se ejecuta | Qué hace |
|---|---|
| Cada noche, 22:17 y 23:17 UTC (al menos una cae pasada la medianoche de Madrid, en invierno y en verano) | Ciclo completo |
| Intentos de respaldo a las 02:47, 05:47, 08:47, 11:47, 14:47, 17:47 y 20:47 UTC | Primero, el trabajo «decidir» mira la web publicada (`version.json`). Si ya se generó hoy, en el día de Madrid, con el Evangelio de hoy y 6 días más, termina en segundos sin publicar; si no, hace el ciclo completo |
| Cada push a `main` | Ciclo completo: las noticias se publican al momento |
| A mano: Actions → Publicar web → Run workflow | Ciclo completo. Con «saltar_evangelio» publica sin consultar Vatican News, útil para una noticia urgente con la fuente caída |
| Pull requests | Solo construye y comprueba; nunca escribe ni publica |

Las tareas programadas de GitHub pueden retrasarse o descartarse en momentos de carga. Ocurrió la primera noche (6-7 de diciembre de 2026): no se ejecutó ninguna. Por eso hay nueve intentos al día y basta con que uno llegue a correr.

Además, el Evangelio se guarda con 7 días de adelanto, así que la web lo sigue mostrando aunque falten varios días seguidos. Si quedan menos de 3 días por delante, se abre un aviso.

En repositorios públicos, las tareas programadas se desactivan tras 60 días sin actividad. Los commits diarios del Evangelio mantienen esa actividad.

Si alguna vez se desactivaran, se reactivan en Actions → Publicar web → «Enable workflow».

### Trabajos y permisos

1. **evangelio** (`contents: write`, el único que escribe):
   - `scripts/evangelio.py` pide a Vatican News la cita de hoy y de los 6 días siguientes, con fechas de Europe/Madrid;
   - hace 3 intentos por día, con esperas crecientes;
   - si hay cambios, los guarda en `main`, con reintentos ante choques con otros pushes;
   - **nunca falla por culpa de Vatican News**.
2. **construir** (`contents: read`):
   - pruebas del Evangelio sin conexión;
   - validación de `evangelio.json`;
   - generación de páginas y paquete `_site/` (solo lo público, más `version.json`);
   - comprobaciones con navegador sobre `_site/`.

   Cualquier fallo aquí **impide publicar**.
3. **desplegar** (`pages: write`, `id-token: write`): publica `_site/` en GitHub Pages, solo desde `main`.
4. **verificar** (`contents: read`): lee **la URL pública**, saltándose la caché, hasta 10 minutos. Exige que `version.json` sea el commit recién publicado y que `datos/evangelio.json` tenga la misma huella sha256 que el paquete.
5. **avisar** (`contents: read`, `issues: write`): abre o actualiza el issue «Publicación de la web: requiere atención» (etiqueta `publicacion-web`) mencionando al responsable, lo que genera un correo. Solo comenta de nuevo cuando la situación cambia, y lo cierra cuando todo vuelve a estar bien.

No se usa ningún token personal. Las acciones de terceros están fijadas por commit, y la tarea en conjunto no tiene permisos (`permissions: {}`). `concurrency` impide dos publicaciones a la vez.

### Bloqueante frente a aviso

| Bloqueante: no se publica y la web sigue con la última versión buena | Aviso: se publica y se avisa por issue |
|---|---|
| Falla el generador de páginas | Vatican News no responde tras los reintentos |
| Datos inválidos o `evangelio.json` dañado e irrecuperable | Una respuesta de Vatican News se rechaza (se conserva el dato anterior) |
| Falla alguna prueba del Evangelio sin conexión | Falta el Evangelio de hoy (la web muestra el último con su fecha real) |
| Enlaces o archivos rotos en el paquete | Quedan menos de 3 días de Evangelio por delante |
| Errores de JavaScript o bloqueos de la CSP en el navegador de pruebas | Las páginas de `main` no estaban regeneradas (se publican las regeneradas) |
| Paquete inválido: falta algo, enlaces simbólicos o archivos internos | Vatican News cambia la cita de un día futuro |
| — | **Alarma:** la verificación pública falla (lo publicado se queda) |

### Protección frente a respuestas externas manipuladas o incorrectas (`scripts/evangelio.py`)

- Solo HTTPS, con 20 s de tiempo máximo, 3 MB como máximo, código 200 y tipo HTML.
- La página debe declarar **una sola fecha, y la misma que se pidió**.
- La cita debe ser de Mateo, Marcos, Lucas o Juan, con versículos que **existan** en la Biblia local, en orden, y como máximo 80.
- El día litúrgico debe ser texto plano y corto: sin `<>`, llaves, corchetes ni enlaces.
- **El texto nunca viene de fuera**: sale siempre de la Biblia de Torres Amat incluida en `datos/biblia/`. Además, cada entrada debe coincidir exactamente con ese texto.
- Un día que ya ha empezado **no se vuelve a pedir ni se cambia**. Los futuros se actualizan si la fuente los corrige, con aviso.
- El archivo se escribe de forma **atómica**: un temporal que se valida y solo entonces sustituye al anterior. Las entradas dañadas se descartan sin perder las buenas.
- Pruebas: `python3 scripts/pruebas_evangelio.py`. Son 33 casos sin conexión, contra un servidor que imita a Vatican News: caída, error 500 pasajero, fecha falsa, cita inventada, inyección de HTML, respuesta gigante, cambios de hora y archivo dañado.

### La web en hora de Madrid

El «hoy» del Evangelio y de la agenda se calcula con `Intl.DateTimeFormat(…, { timeZone: "Europe/Madrid" })`, así que un visitante de otro huso horario ve el Evangelio del día de Viveiro.

### Tareas programadas: retrasos de GitHub y cómo comprobarlas

Diagnóstico del 7 de diciembre de 2026: la configuración era correcta.

- `main` es la rama predeterminada y el flujo está activo. Las expresiones cron están en UTC.
- El primer día parecía que no se ejecutaban porque GitHub las **retrasó unas cinco horas**:
  - la de las 22:17 UTC arrancó a las 03:32;
  - la de las 23:17 UTC arrancó a las 04:14.
- Las dos publicaron y la verificación pública salió en verde.
- Esos retrasos son normales en GitHub, sobre todo a medianoche UTC, y a veces descarta alguna ejecución.

Por eso:

- Hay nueve intentos al día, siempre en minutos que no son el comienzo de la hora.
- Cada intento empieza por `decidir`, que termina en segundos si la web ya está al día. Así un intento retrasado que se
  solapa con otro no repite trabajo, y `concurrency` nunca deja dos publicaciones a la vez.
- Se guardan 7 días de Evangelio por adelantado: un día entero sin ejecuciones no se nota.
- `decidir` anota en el resumen de cada ejecución qué programación la lanzó y **cuántos minutos tardó GitHub en
  arrancarla**. Si pasa de 3 horas, lo marca como aviso.
- `version.json` de la web pública dice de qué ejecución sale lo publicado (`evento`: `schedule`, `push`… · `ejecucion`
  · `programacion`).
- Para comprobar desde fuera que una tarea programada llegó a la web, abre
  `https://edgaarfdez.github.io/misericordia-viveiro/version.json`: tienes que ver `"evento": "schedule"`, una fecha
  `generado` de hoy y `evangelio_hasta` hoy + 6 días.
- **Ejecución manual** (no demuestra la automatización, pero publica): Actions → Publicar web → Run workflow.
- Si un día no se publica nada, el issue «Avisos de la web» no puede avisar, porque nada se ejecutó. La web sigue
  mostrando el Evangelio guardado, y cuando quedan menos de 3 días el aviso sale en la siguiente ejecución. La revisión
  semanal de Actions (guía del responsable, apartado 6) cubre ese hueco.

## Migración (requiere autorización del responsable)

1. Fusionar la rama `publicacion-con-actions` en `main`. Si en ese momento Pages sigue en «Deploy from a branch», `main` se publica por el sistema antiguo y el trabajo «desplegar» de la nueva tarea falla: el issue lo avisa, pero la web sigue bien.
2. **Settings → Pages → Build and deployment → Source: «GitHub Actions».**
3. Actions → Publicar web → **Run workflow** en `main`, y comprobar que «Verificar la web pública» termina en verde.
4. Comprobar tras el primer cambio de día, con la ejecución nocturna, que la URL pública sirve el nuevo día: `https://edgaarfdez.github.io/misericordia-viveiro/datos/evangelio.json` y `version.json`.

Orden alternativo, el 2 antes que el 1: entre el cambio de fuente y la fusión no se publica nada, pero la web sigue sirviendo la última versión.

## Volver atrás (respaldo)

Las páginas generadas se siguen guardando en `main`. Para volver al sistema anterior basta con:
- Settings → Pages → Source: «Deploy from a branch», `main`, `/ (root)`;
- desactivar la tarea «Publicar web» en Actions.

El Evangelio vuelve entonces a depender de pushes manuales, como antes.

## Comprobaciones a mano

    python3 scripts/pruebas_evangelio.py                    # Evangelio frente a fallos y manipulaciones
    python3 scripts/evangelio.py --comprobar-archivo        # integridad de datos/evangelio.json
    node scripts/paginas.mjs && python3 scripts/empaquetar.py _site && python3 scripts/comprobar.py --sitio _site
    python3 scripts/verificar_publicacion.py --url https://edgaarfdez.github.io/misericordia-viveiro/ --solo-evangelio
