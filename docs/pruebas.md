# Comprobaciones antes de publicar

Toda publicación (cada noche y cada cambio en `main`) pasa por estas pruebas. Si falla una **bloqueante**, no se
publica nada y la web sigue con la última versión buena. Un **aviso** se publica y queda anotado en el issue de avisos.
Lo **manual** no lo puede comprobar una máquina y tiene su calendario.

## Cómo se ejecutan

| Dónde | Qué | Cuándo |
|---|---|---|
| `python3 scripts/comprobar.py --sin-navegador` | datos, enlaces, idiomas, SEO, presupuestos (segundos) | antes de subir cualquier cambio |
| `python3 scripts/comprobar.py` | lo anterior + todas las pruebas en Chromium (≈ 6 min) | antes de subir cambios de la plantilla |
| `python3 scripts/pruebas_navegador.py --sitio _site --motor firefox` | pruebas en un navegador concreto | si algo falla solo en un navegador |
| `node scripts/pruebas_juegos.mjs` (`--banco` para el informe del banco) | motor de preguntas y reglas del Trivial, sin navegador (segundos; también lo lanza JUE-PUB) | al tocar `secciones/juegos/` o `datos/juegos/` |
| `node scripts/pruebas_manager.mjs` (`--informe` para la tabla de equilibrio) | datos, motor, guardado, Jueves Santo y equilibrio de Cofradía Manager con temporadas simuladas (segundos; también lo lanza JUE-PUB) | al tocar `secciones/juegos/manager-*` o `datos/juegos/manager/` |
| GitHub Actions, «Publicar web» | todo, en Chromium, Firefox y WebKit a la vez | automático |
| GitHub Actions, trabajo «Pruebas sobre la web publicada» | las marcadas para la web pública | después de cada publicación |
| GitHub Actions, «Prueba de las pruebas» | `scripts/mutaciones_pruebas.py` y `scripts/mutaciones_seguridad.py` | el día 3 de cada mes y a mano |

Antes de la primera ejecución local: `pip install -r scripts/requisitos-pruebas.txt --require-hashes`,
`python3 -m playwright install chromium` y `npm ci --prefix scripts/accesibilidad`.

**Sin depender de servicios externos.** En las pruebas, todo lo que no es la propia web se corta. YouTube se sustituye por un
reproductor simulado (`scripts/pruebas/youtube_simulado.js`) que apunta lo que la web le pide (reproducir, pausar,
silenciar). Así se prueban la reproducción, la pausa y la recuperación sin red. El YouTube real solo se prueba como aviso
(SEG-YT), y Vatican News solo en las pruebas del Evangelio con respuestas simuladas.

**Reintentos.** Una prueba de navegador que falla se repite una vez. Si pasa al repetirla queda como «inestable»: se
publica, pero hay que mirarla, porque una prueba inestable acaba por no proteger nada.

## Problemas conocidos (excepciones con fecha)

`scripts/pruebas/excepciones.json` recoge problemas reales ya identificados que no se pueden corregir sin cambiar el
aspecto de la web. Cada uno lleva su motivo y una fecha `revisar`. Mientras no caduca, ese problema concreto (ese
elemento, en esa página) aparece como «conocido» en cada ejecución, pero no bloquea. Cualquier otro problema de la misma
prueba sigue bloqueando. Al caducar, vuelve a bloquear. **No es una forma de ocultar fallos.** Se borra la excepción en
cuanto se corrige y nunca se añade una sin decisión expresa del responsable.

## Mantenimiento

- **Aspecto (VIS-02)**: en cada pull request, Chromium genera en la misma máquina la versión aprobada (la de `main`) y la
  nueva, y compara 10 pantallas. Si algo cambia, avisa y deja en el artefacto «pruebas-chromium» (carpeta `visual/`) la
  imagen aprobada, la nueva y las diferencias. Es un **aviso**: un cambio de aspecto puede ser buscado, y lo aprueba la
  persona que revisa el pull request mirando esas imágenes. No hay capturas guardadas que mantener. En local:
  `python3 scripts/pruebas_navegador.py --sitio _site --solo VIS-02 --referencia-git origin/main`.
- **Presupuestos** (REN-02, REN-03): están en `PRESUPUESTO` (comprobar.py) y `PRESUPUESTO_RED` (pruebas_navegador.py).
  Subirlos ha de ser una decisión consciente, anotada en el commit.
- **Actualizar Playwright o Pillow**: se cambia la versión y las huellas en `scripts/requisitos-pruebas.txt`, se ejecuta todo y
  las mutaciones. **axe-core**: `npm install axe-core@<versión> --prefix scripts/accesibilidad`, que actualiza el
  `package-lock.json` con su huella. Las reglas nuevas de axe pueden encontrar problemas nuevos, y eso es bueno.
- **Prueba nueva**: con `@prueba` (sin navegador) o `@nprueba` (navegador), indicando qué protege y su nivel. Añade su
  fallo provocado a `scripts/mutaciones_pruebas.py` y regenera la tabla de abajo con `python3 scripts/comprobar.py --inventario`
  (la prueba DOC-01 avisa si está desfasada).
- **Si una prueba falla en un navegador y no en otro**: suele ser un problema real de compatibilidad. No se desactiva; se
  corrige o se anota como excepción con fecha.

## Lo que estas pruebas no garantizan

- **Accesibilidad.** axe-core encuentra aproximadamente un tercio de los problemas WCAG. El resto lo cubren las pruebas
  propias (teclado, foco, contraste sobre fotos, 320 px, zoom, espaciado, movimiento) y las comprobaciones manuales. Ninguna
  de ellas sustituye a una persona usando un lector de pantalla (MAN-01).
- **Contraste sobre el vídeo.** A11Y-04 mide sobre la foto de portada. Los fotogramas del vídeo cambian y no se miden.
- **Navegadores.** WebKit de Playwright no es Safari de iPhone, Firefox de Linux no es Firefox de Windows, y no se prueban
  navegadores antiguos (sí lo que ocurre cuando el JavaScript no se ejecuta: FAL-01 y SJS-01).
- **Regresión visual.** Se compara en Chromium para Linux y solo en las ejecuciones con una versión anterior (pull
  requests y cambios en `main`). Una diferencia de tipografía solo en Mac o Windows no se ve.
- **Rendimiento.** Los presupuestos de peso son exactos. Los tiempos dependen de la máquina y solo se informan (REN-04).
  La medición seria es Lighthouse en «Medir rendimiento».
- **Contenido.** Las pruebas comprueban que los datos tienen el formato correcto, no que sean ciertos (MAN-09).

## Inventario

<!-- inventario: generado con python3 scripts/comprobar.py --inventario; no editar a mano -->
| Id | Qué protege | Nivel | Dónde | Norma |
|---|---|---|---|---|
| DAT-01 | Datos generales (sitio.json): contacto, redes, cultos, procesión, agenda y vídeo bien escritos | bloqueante | sin navegador |  |
| DAT-02 | Recorrido de la procesión (recorrido.json): tramos completos, en los dos idiomas y unidos entre sí | bloqueante | sin navegador |  |
| DAT-03 | Noticias (noticias.json): ids únicos y válidos, fechas, textos en los dos idiomas, fotos existentes, orden | bloqueante | sin navegador |  |
| DAT-04 | Galería (galeria.json): fotos existentes, sin repetir, con categoría, título y descripción en los dos idiomas y versión optimizada | bloqueante | sin navegador |  |
| DAT-05 | Evangelio (evangelio.json): estructura válida día a día, hoy presente y margen de días por delante | bloqueante | sin navegador | ver también scripts/pruebas_evangelio.py |
| ENL-01 | Cada enlace, foto, fuente y recurso que usan las páginas existe en la web (sin 404 internos) | bloqueante | sin navegador |  |
| ENL-02 | Anclas de la misma página (#…) apuntan a un elemento que existe (saltar al contenido, índices, notas) | bloqueante | sin navegador | WCAG 2.4.1 |
| ENL-03 | Identificadores HTML únicos en cada página (etiquetas, aria-controls, anclas y scripts dependen de ellos) | bloqueante | sin navegador | WCAG 4.1.1 (obsoleto en 2.2) · HTML |
| ENL-04 | Botón de inscripción por WhatsApp presente con mensaje prellenado | bloqueante | sin navegador |  |
| IDI-01 | Cada página está entera en su idioma: lang correcto y sin bloques del otro idioma (fuera de los scripts) | bloqueante | sin navegador |  |
| SEO-01 | sitemap.xml válido: XML correcto, todas las páginas indexables y solo ellas, con sus alternativas de idioma | bloqueante | sin navegador |  |
| SEO-02 | Dirección canónica: una sola por página, absoluta, https y apuntando a sí misma; la 404 no se indexa | bloqueante | sin navegador |  |
| SEO-03 | hreflang recíproco: cada página enlaza su equivalente es/gl y x-default, y la otra le devuelve el enlace | bloqueante | sin navegador |  |
| SEO-04 | Títulos y descripciones propios de cada página e idioma, de longitud útil en los resultados de búsqueda | aviso | sin navegador |  |
| CON-01 | Ningún dato sin confirmar se presenta como hecho: hora, recorrido, bandas y cuota llevan su aviso mientras no estén confirmados | bloqueante | sin navegador | veracidad (docs/verificacion-datos.md) |
| VER-01 | Registro de verificación (verificacion.json): entradas completas, sin datos personales, y ninguna bandera «confirmada» de sitio.json sin su entrada confirmada con fuente | bloqueante | sin navegador | veracidad (docs/verificacion-datos.md) |
| VER-02 | Datos oficiales al día: ninguna revisión vencida, ninguna previsión caducada y ningún dato publicado sin respaldo | aviso | sin navegador | veracidad (docs/verificacion-datos.md) |
| DOC-02 | Documentación oficial: cada documento completo en los dos idiomas, PDF sin metadatos personales ni contenido activo, y ninguna propuesta de formulario enlazada ni publicada | bloqueante | sin navegador | RGPD art. 5.1.c (minimización); docs/documentacion-oficial.md |
| CON-02 | Contacto: todos los botones de WhatsApp y teléfono usan el número oficial, no se publican los teléfonos particulares de la circular y solo aparecen los correos oficiales | bloqueante | sin navegador | veracidad; RGPD art. 5.1.c |
| ARC-01 | Archivo histórico (datos/archivo/): fichas únicas, fecha original válida y en su año, orden cronológico, enlace a la entrada original, categorías válidas y solo los campos autorizados | bloqueante | sin navegador | fidelidad documental · derechos |
| ARC-02 | Archivo histórico en la web: una página por año y por idioma, cada ficha con su fecha original, su enlace original y su ancla; navegación entre años e índice completo | bloqueante | sin navegador | fidelidad documental · WCAG 2.4.5 |
| ARC-03 | Las noticias antiguas no aparecen como recientes: ni en la portada ni en la lista de noticias actuales, ni dentro de los datos que llevan todas las páginas | bloqueante | sin navegador | veracidad |
| ARC-04 | Importador del archivo: limpia HTML peligroso, normaliza direcciones, rechaza fechas malas, no duplica al repetir la importación y nunca escribe dentro del repositorio | bloqueante | sin navegador | seguridad · idempotencia |
| JUE-PUB | Juegos publicados: solo preguntas verificadas (nada de prueba ni pendiente), enlaces de las explicaciones a páginas y anclas que existen, tarjetas solo de juegos con página, y el código de los juegos solo en su página | bloqueante | sin navegador | veracidad · seguridad |
| REN-01 | La primera pantalla conserva las mejoras medidas: precarga = foto de portada, foto del Evangelio con medidas, cuenta atrás pintada, fuente recortada | bloqueante | sin navegador |  |
| REN-02 | Presupuestos de peso: HTML de cada página, fuentes, foto de portada en móvil, variantes de fotos y paquete completo | bloqueante | sin navegador |  |
| PKG-01 | El paquete que se publica lleva el Evangelio del repositorio y su huella en version.json | bloqueante | sin navegador |  |
| DER-01 | Inventario de fuentes y derechos al día: cada foto y documento publicado tiene ficha en datos/derechos.json, con un estado válido y sin documentación privada (pack 24) | bloqueante | sin navegador | derechos de autor e imagen |
| DOC-01 | docs/pruebas.md recoge el inventario actual de pruebas (la documentación no se desfasa del código) | aviso | sin navegador |  |
| NAV-01 | Cada dirección (36 páginas en castellano y gallego) abre su sección, con su h1, su título y su idioma | bloqueante | Chromium · Firefox · Webkit |  |
| NAV-02 | Navegación interna sin recargar, Atrás/Adelante y foco en el encabezado de la sección nueva (lo anuncia el lector de pantalla) | bloqueante | Chromium · Firefox · Webkit | WCAG 2.4.3 |
| NAV-03 | Idiomas: el selector lleva a la misma página en el otro idioma, marca el actual y respeta los enlaces antiguos ?lang= y # | bloqueante | Chromium · Firefox · Webkit |  |
| NAV-04 | Una dirección inexistente responde 404 con la página «no encontrada» en el idioma de la dirección | bloqueante | Chromium · Firefox · Webkit |  |
| MEN-01 | Menú móvil: abre como diálogo, foco dentro y atrapado, fondo inerte, submenús, Escape devuelve el foco, enlaces navegan | bloqueante | Chromium · Firefox · Webkit | WCAG 2.1.2 · 2.4.3 · 4.1.2 |
| MEN-02 | Menú de escritorio con teclado: los apartados se alcanzan con Tab y Escape cierra el desplegable | bloqueante | Chromium · Firefox · Webkit | WCAG 2.1.1 · 1.4.13 |
| VIS-01 | Visor de fotos: abre con teclado, título y descripción, flechas, foco atrapado, fondo inerte, Escape y foco de vuelta a la miniatura | bloqueante | Chromium · Firefox · Webkit | WCAG 2.1.1 · 2.1.2 · 2.4.3 · 1.1.1 |
| PLA-01 | Plano del recorrido: cada tramo se elige con teclado y muestra su ficha; «Recorrer» avanza, pausa y se detiene al salir | bloqueante | Chromium · Firefox · Webkit | WCAG 2.1.1 · 2.2.2 · 4.1.2 |
| PLA-02 | Plano con movimiento reducido: «Recorrer» avanza tramo a tramo sin animación y se puede parar | bloqueante | Chromium · Firefox · Webkit | WCAG 2.3.3 · 2.2.2 |
| INS-01 | Inscripción: el botón de WhatsApp se ve y lleva el mensaje prellenado | bloqueante | Chromium · Firefox · Webkit |  |
| VID-01 | El vídeo arranca solo, sin sonido, desde youtube-nocookie, y la portada da paso al vídeo | bloqueante | Chromium · Firefox · Webkit |  |
| VID-02 | Pausa con teclado: el botón aparece al recibir el foco, para y reanuda el vídeo y anuncia su estado | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2.2 · 2.1.1 · 2.4.7 · 4.1.2 |
| VID-03 | Pausa con ratón o dedo: tocar el vídeo lo para y lo reanuda | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2.2 |
| VID-04 | Recuperación: se pausa al cambiar de pestaña, de sección o al salir de la pantalla y se reanuda al volver; si lo pausó la persona, sigue pausado | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2.2 |
| VID-05 | Movimiento reducido: el vídeo nunca arranca solo (ni al volver a la pestaña o a Inicio) y la portada queda fija | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2.2 · 2.3.3 |
| VID-06 | YouTube caído, lento o con error: la portada sigue a la vista, sin errores y con la página usable | bloqueante | Chromium · Firefox · Webkit | resiliencia |
| VID-07 | El marco de YouTube no recibe el foco ni se anuncia: es decorativo y el control es el botón propio | bloqueante | Chromium · Firefox · Webkit | WCAG 2.4.3 · 2.4.7 · 4.1.2 |
| VID-08 | Pausa descubrible sin teclado: con ratón aparece un control visible al pasar por el vídeo, y en pausa queda a la vista cómo reanudar | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2.2 (mecanismo que todos puedan encontrar) |
| VID-09 | Pausa en pantallas táctiles: el control se ve al empezar el vídeo, un toque en la portada lo muestra (sin pausar), tocarlo pausa y en pausa sigue a la vista | bloqueante | Chromium | WCAG 2.2.2 · 2.5.8 · en iPhone real: MAN-07 |
| VID-10 | El control de pausa para lectores de pantalla: es un botón con nombre que dice el estado y está en el árbol de accesibilidad aunque no se vea | bloqueante | Chromium · Firefox · Webkit | WCAG 4.1.2 · 2.2.2 |
| FEC-01 | Evangelio del día según la fecha de Madrid, también a medianoche, en los cambios de hora y para quien visita desde otro huso | bloqueante | Chromium · Firefox · Webkit | requisito del proyecto |
| FEC-02 | Evangelio mostrado = evangelio.json publicado: misma cita, liturgia y texto completo, párrafo a párrafo | bloqueante | Chromium · Firefox · Webkit |  |
| FEC-03 | Cuenta atrás de la procesión: correcta en cualquier huso, sin números negativos; «en la calle» y «concluida» solo con horario confirmado | bloqueante | Chromium · Firefox · Webkit |  |
| ICS-01 | Botón «Añadir al calendario»: el .ics descargado cumple RFC 5545 (huso, repetición, excepciones, escapes, líneas) | bloqueante | Chromium · Firefox · Webkit | RFC 5545 |
| CAL-01 | Agenda: el calendario marca los días con culto y actos, y «Próximos actos» empieza en el día de hoy de Madrid | bloqueante | Chromium · Firefox · Webkit |  |
| A11Y-01 | axe-core sin infracciones WCAG 2.2 A/AA en todas las secciones, en los dos idiomas, modo claro y oscuro, escritorio y móvil | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2 A y AA (reglas automáticas) |
| A11Y-02 | axe-core con el menú móvil abierto y con el visor de fotos abierto (los diálogos también cumplen) | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2 A y AA |
| JUE-NAV | Trivial en navegador real: partidas rápida, personalizada, reto y clásica (1 y 2 jugadores) hasta el final, con ratón y con teclado, sin errores | bloqueante | Chromium · Firefox · Webkit |  |
| JUE-OPC | Trivial: gallego completo, cronómetro (agota, pausa con la pestaña oculta), récords solo si se activan y se borran al desactivarlos, compartir sin datos personales | bloqueante | Chromium · Firefox · Webkit |  |
| A11Y-05 | axe-core en cada pantalla del Trivial (menú, configuración, pregunta, explicación, tablero y resultados), claro y oscuro, escritorio y móvil | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2 A y AA |
| CMG-NAV | Cofradía Manager, temporada independiente en navegador real: elección de modo, acontecimientos en diálogo, departamentos, cortejo, sala de control del Jueves Santo e informe, con foco correcto y sin errores | bloqueante | Chromium · Firefox · Webkit |  |
| CMG-CAR | Cofradía Manager 2.0, carrera en navegador real: tutorial, planificación anual con validación, trece departamentos, bandeja, proyectos y delegación, reasignación de fondos, Cuaresma, Jueves Santo, turnos mensuales y balance hasta el plan del año siguiente | bloqueante | Chromium · Firefox · Webkit |  |
| CMG-FIN | Cofradía Manager 2.0: partidas avanzadas importadas (estadísticas con gráficos de 2027–2028, aniversario de 2031 con capacidad de voluntarios y memoria final), móvil con menú de departamentos | bloqueante | Chromium · Firefox · Webkit |  |
| CMG-OPC | Cofradía Manager: gallego, tres ranuras de guardado solo si se pide, autoguardado opcional, migración de partidas 1.0, recuperación de un guardado dañado, importación con validación estricta y movimiento reducido | bloqueante | Chromium · Firefox · Webkit |  |
| A11Y-06 | axe-core en cada pantalla de Cofradía Manager 2.0 (portada, elección, tutorial, plan, trece departamentos, acontecimiento, Jueves Santo, informe, balance, aniversario y memoria), escritorio y móvil | bloqueante | Chromium · Firefox · Webkit | WCAG 2.2 A y AA |
| A11Y-03 | Buenas prácticas de axe (no son WCAG): avisos para revisar | aviso | Chromium | axe best-practice |
| A11Y-04 | Contraste del texto sobre fotos, degradados y vídeo (lo que axe no puede medir): se mide píxel a píxel el fondo real | bloqueante | Chromium | WCAG 1.4.3 · 1.4.11 |
| ARC-05 | Buscador del archivo: encuentra por título, persona, año y categoría sin distinguir tildes ni mayúsculas, en castellano y gallego, y lleva a la ficha | bloqueante | Chromium · Firefox · Webkit |  |
| ARC-06 | Cada año del archivo: filtros por categoría, fichas con fecha original, navegación entre años y regreso a Noticias sin errores; sin JavaScript se lee todo | bloqueante | Chromium · Firefox · Webkit | mejora progresiva |
| TEC-01 | Navegación completa con teclado en escritorio: todo control visible se alcanza, sin trampas, foco visible y nunca tapado por el menú fijo | bloqueante | Chromium · Firefox | WCAG 2.1.1 · 2.1.2 · 2.4.3 · 2.4.7 · 2.4.11 |
| TEC-02 | Navegación completa con teclado en móvil (320 y 390 px), con el contenido desplazándose bajo el menú fijo | bloqueante | Chromium | WCAG 2.1.1 · 2.4.7 · 2.4.11 |
| TEC-03 | «Saltar al contenido» es lo primero, se ve al recibir el foco y lleva al contenido principal | bloqueante | Chromium · Firefox · Webkit | WCAG 2.4.1 · 2.4.7 |
| PAN-01 | Pantallas de 320 px (y zoom al 400 %): nada obliga a desplazarse en horizontal y todo cabe | bloqueante | Chromium · Firefox · Webkit | WCAG 1.4.10 |
| PAN-02 | Zoom al 200 % (ventana de 1280 px): sin desplazamiento horizontal y el menú fijo deja ver el contenido | bloqueante | Chromium · Firefox · Webkit | WCAG 1.4.4 · 1.4.10 · 2.4.11 |
| PAN-03 | Móvil en horizontal: cabecera y menú fijos no tapan más de un tercio, el menú abierto se puede recorrer entero | bloqueante | Chromium · Firefox · Webkit | WCAG 1.3.4 · 1.4.10 |
| PAN-04 | Espaciado de texto aumentado (interlineado 1,5, letras +0,12 em…): ningún texto queda cortado | bloqueante | Chromium | WCAG 1.4.12 |
| LEC-01 | Letra adecuada para personas mayores: nada por debajo de 12 px y textos largos de al menos 16 px con interlineado ≥ 1,4 | bloqueante | Chromium · Firefox · Webkit | criterio del proyecto (WCAG no fija mínimo) |
| LEC-03 | Evangelio con títulos litúrgicos inyectados (muy largo, corto, con palabra larga y cita larga), en castellano y gallego, de 320 a 1440 px y con espaciado de texto ampliado (WCAG 1.4.12): interlineado ≥ 1,4, sin cortes ni desbordes | bloqueante | Chromium · Firefox · Webkit | WCAG 1.4.10 · 1.4.12 · criterio del proyecto |
| LEC-02 | Estructura para lectores de pantalla: zonas (cabecera, navegación, principal, pie), encabezados sin saltos y nombres en todos los controles | bloqueante | Chromium · Firefox · Webkit | WCAG 1.3.1 · 2.4.6 · 4.1.2 |
| MOV-01 | Movimiento reducido: sin animaciones ni transiciones en marcha al abrir menú, cambiar de sección o abrir el visor | bloqueante | Chromium · Firefox · Webkit | WCAG 2.3.3 · preferencia del sistema |
| SJS-01 | Sin JavaScript: todas las páginas muestran su contenido, el menú son enlaces que funcionan y el selector de idioma también | bloqueante | Chromium · Firefox · Webkit | mejora progresiva |
| FAL-01 | JavaScript que no llega a ejecutarse (bloqueado o con error al arrancar): el contenido de cada página sigue a la vista | bloqueante | Chromium · Firefox · Webkit | mejora progresiva |
| FAL-02 | Fallos del entorno: Evangelio dañado o ausente, almacenamiento bloqueado, fotos o fuentes que no cargan, navegadores sin IntersectionObserver | bloqueante | Chromium · Firefox · Webkit | resiliencia |
| RED-01 | Ninguna conexión inesperada: la web solo pide sus propios archivos, y YouTube solo en Inicio | bloqueante | Chromium · Firefox · Webkit | privacidad · CSP |
| PRI-01 | Privacidad: la web no guarda nada en el navegador (ni cookies ni almacenamiento local), como dice el aviso legal | bloqueante | Chromium · Firefox · Webkit | aviso legal · LSSI art. 22.2 |
| REN-03 | Presupuesto de primera carga en Inicio (sin contar YouTube): peticiones y kilobytes en móvil y escritorio | bloqueante | Chromium |  |
| REN-05 | Con conexión lenta y CPU lenta (4G, 4×) ninguna página interior descarga la versión JPG de un fondo que tiene WebP (cabecera, banner, menú): el WebP va en la misma regla que su JPG | bloqueante | Chromium | presupuesto de peso del proyecto |
| REN-04 | Tiempos en un navegador sin limitar (orientativo): primera pintura con contenido y LCP de Inicio | informe | Chromium | Lighthouse en rendimiento.yml |
| VIS-02 | Regresión visual: 10 pantallas clave (modo claro y oscuro) comparadas con la versión aprobada (main), generadas las dos en la misma máquina | aviso | Chromium |  |
| SEG-EST | CSP exacta con huellas, sin manejadores en línea, sin javascript:/http:, enlaces externos solo a dominios revisados, target=_blank con noopener, sin metadatos GPS en fotos, sin archivos internos publicados | bloqueante | `scripts/pruebas_seguridad.py --estatico` | |
| SEG-REP | Tareas de GitHub con permisos mínimos, acciones fijadas por SHA, sin expresiones peligrosas en run:, sin secretos ni datos personales en el historial | bloqueante | `scripts/pruebas_seguridad.py --repositorio` | |
| SEG-NAV | XSS con datos y direcciones manipuladas, CSP y Trusted Types aplicadas de verdad | bloqueante | `scripts/pruebas_seguridad.py --navegador` | |
| SEG-YT | El reproductor real de YouTube arranca con la CSP estricta (red real) | aviso | `scripts/pruebas_seguridad.py --youtube` | |
| EVA-PRU | Fuente caída o manipulada, cambios de hora, medianoche de Madrid, decisión de publicar | bloqueante | `scripts/pruebas_evangelio.py` | |
| EVA-ARC | evangelio.json íntegro antes de generar | bloqueante | `scripts/evangelio.py --comprobar-archivo` | |
| PUB-VER | La URL pública sirve exactamente el paquete aprobado (commit, huella del Evangelio y de cada archivo de texto) | alarma tras publicar | `scripts/verificar_publicacion.py` | |
| MUT | Prueba de las pruebas: se rompe a propósito una copia y cada comprobación debe detectarlo | manual / periódica | `scripts/mutaciones_seguridad.py · scripts/mutaciones_pruebas.py` | |

| Id | Comprobación manual | Cómo | Cuándo |
|---|---|---|---|
| MAN-01 | Lectores de pantalla reales | NVDA + Firefox y JAWS + Chrome en Windows; VoiceOver + Safari en macOS e iPhone; TalkBack + Chrome en Android. Recorrer Inicio, menú, visor, plano y Evangelio: que se anuncie el cambio de sección, el título del diálogo, el estado del botón del vídeo y el paso del plano. | Antes de cada cambio de diseño o de estructura, y una vez al año |
| MAN-02 | Calidad de los textos alternativos y de las traducciones | Que cada descripción de foto diga lo que aporta la imagen (no «foto 3») y que el gallego lo revise una persona nativa. | Cada vez que se añadan fotos o textos |
| MAN-03 | Control por voz (Voice Control, Voice Access) | Decir «pulsar ES», «pulsar Menú», «pulsar Pausar vídeo»: el nombre accesible debe coincidir con lo visible. | Antes de cada cambio de controles |
| MAN-04 | Uso real en móviles de gama baja y con conexión lenta | Abrir Inicio con datos móviles en un Android barato: que la portada aparezca pronto y el vídeo no bloquee el desplazamiento. | Antes de Semana Santa |
| MAN-05 | Tamaño de letra del sistema | Android con «Tamaño de fuente» al máximo e iPhone con zoom de pantalla: que nada se corte ni se superponga. | Una vez al año |
| MAN-06 | Modo de alto contraste de Windows (colores forzados) | Edge con un tema de contraste: iconos, botones y bordes visibles; el plano distinguible. | Una vez al año |
| MAN-07 | Comprensión y descubribilidad de la pausa del vídeo, también en iPhone | Pedir a 2-3 personas (una mayor) que paren el vídeo sin ayuda, en un ordenador y en un iPhone (el toque en Safari real no se puede automatizar aquí); anotar si lo consiguen y cuánto tardan. | Tras cambiar el vídeo o su control |
| MAN-08 | Calendario en aplicaciones reales | Abrir el .ics en Google Calendar, Apple Calendar y Outlook: hora correcta (Madrid), repetición semanal y días sin culto. | Cuando cambie el horario de culto |
| MAN-09 | Exactitud del contenido | Fechas de la agenda, hora de la procesión y datos de contacto, revisados por la Junta de Gobierno. | Cada vez que cambien |
| MAN-10 | Cofradía Manager con lector de pantalla y en Safari/Firefox reales | Jugar una temporada corta (principiante) con VoiceOver en iPhone y NVDA + Firefox: que se anuncien las acciones hechas, el motivo de las bloqueadas, cada acontecimiento y cada fase del Jueves Santo; guardar, exportar e importar en Safari. Revisar con la Junta que ningún texto parezca un dato real de la Cofradía. | Antes de publicar el juego y cada vez que cambien sus datos |
<!-- /inventario -->
