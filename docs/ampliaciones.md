# Ampliaciones posibles: evaluación (sin implementar)

Punto 40 de la auditoría, 6 de diciembre de 2026. Ninguna de estas ampliaciones se ha hecho. Para cada una: qué necesidad resuelve, qué contenido real hace falta y quién la mantendría. Criterio general: **una web pequeña y al día vale más que una grande con apartados vacíos**. No se añade ninguna sección hasta tener su contenido y una persona responsable.

## Resumen y orden recomendado

| Ampliación | Necesidad real | Contenido disponible hoy | Esfuerzo de mantenimiento | Recomendación |
|---|---|---|---|---|
| 1. Dominio propio | Alta | No necesita contenido | Muy bajo (renovar una vez al año) | **Hacerlo primero**, cuando la Cofradía decida el nombre y quién lo registra |
| 2. Archivo histórico | Media | Parcial: programas de la Xunta de Cofradías de 2017 a 2026 | Bajo (una entrada al año, después de Semana Santa) | **Más adelante**, empezando pequeño |
| 3. Actividades del grupo joven | Media | Ninguno (las páginas del blog estaban vacías) | Medio (cada actividad) | **Solo como noticias**, cuando haya actividades y un responsable |
| 4. Sección de la banda | Baja para esta web | Muy poco (fundación en 2008 y conciertos benéficos) | Debe hacerlo la propia banda | **No por ahora**: basta lo que ya dice la página de Procesión |

## 1. Dominio propio (p. ej. un `.es` con el nombre de la Cofradía)

**Qué resuelve**
- Una dirección corta y fácil de recordar, para carteles y redes. La actual es `edgaarfdez.github.io/misericordia-viveiro`.
- **Independencia de una cuenta personal.** Hoy la web cuelga de la cuenta de GitHub de una persona. Con dominio propio, si mañana se cambia de alojamiento o de responsable, la dirección pública no cambia.
- Hace que funcione `robots.txt`, que los buscadores solo leen en la raíz de un dominio.

**Qué hace falta**
- Que la Cofradía elija el nombre y compruebe que está libre.
- Que lo **registre la propia Cofradía**, con sus datos y su NIF, y no una persona a título particular.
- Un pago anual. Un `.es` cuesta habitualmente entre 10 y 25 € al año, según el registrador; hay que mirar el precio de **renovación**, no solo el del primer año.
- GitHub Pages admite dominios propios sin coste añadido y con HTTPS.

**Quién lo mantiene:** un miembro de la Junta que guarde el acceso al registrador y se encargue de la renovación anual. Conviene que lo sepan al menos dos personas.

**Trabajo técnico (cuando se decida)**
- Comprobar el dominio en GitHub antes de asociarlo, como recomienda GitHub para evitar que otro se apropie de él.
- Configurar `www` y el dominio sin `www`.
- Activar «Enforce HTTPS».
- Cambiar `SITIO` en `scripts/paginas.mjs` y regenerar.

GitHub redirige solo la dirección antigua a la nueva. Es una mañana de trabajo.

**Relacionado:** valorar también pasar el repositorio a una cuenta u organización de GitHub de la Cofradía, por el mismo motivo de continuidad.

## 2. Archivo histórico

**Qué resuelve:** guardar la memoria de la Cofradía desde 2006 (procesiones, horarios, recorridos, carteles, estrenos) en un sitio que no dependa de redes sociales que se borran o cambian.

**Contenido real disponible hoy**
- **Programas oficiales (libros de actos) de la Xunta de Cofradías de la Semana Santa de Viveiro**, publicados en semanasantaviveiro.com. Hay al menos los de 2017, 2020, 2022, 2023, 2024 y 2026. Recogen, año a año, la hora y el itinerario de la Procesión de la Misericordia y los pasos con sus autores. Ejemplos comprobados:
  - 2026: Jueves Santo 2 de abril, 23:45, itinerario 4. Pasos: Ecce-Homo de la Misericordia (s. XVII) y Sacra Conversación de Nuestra Señora de la Clemencia (Francisco Gijón, 2004) con San Juan y Santa María Magdalena (Andrés López Rivera y Sebastián Montes Carpio, 2024).
  - 2023: salida de la Capilla por el Puente de Viveiro, Avda. de Galicia, Avda. Cervantes, Margarita Pardo de Cela, Plaza Mayor, María Sarmiento y Puerta de Carlos V.
  - 2017: «doce y media de la noche», es decir, otra hora que la actual.
- Las fotografías de María Simón, pero solo las que tengan año conocido.

**Qué falta:** el archivo propio de la Cofradía:
- carteles de cada año;
- fotos con fecha, autor y permiso de uso;
- fechas de estrenos y bendiciones;
- actas o crónicas.

No se debe rellenar ningún año con texto deducido.

**Formato propuesto (cuando haya material):** una sola página «La procesión año a año», con una línea por año (fecha, hora, recorrido, novedades y cartel) y la fuente de cada dato, por ejemplo el enlace al programa de la Xunta. Empezar por los años con fuente (2017-2026) y completar hacia atrás solo con documentos.

**Quién lo mantiene:** una persona de la Cofradía con interés por la historia. Una actualización al año, después de Semana Santa.

**Nota:** los programas de la Xunta aportan datos que hoy no están en la web, como la autoría de la Clemencia (Francisco Gijón, 2004) y de San Juan y la Magdalena (2024). Antes de añadirlos a «Sagrados Titulares», conviene que la Cofradía los confirme.

## 3. Actividades del grupo joven

**Qué resuelve:** dar a conocer el grupo y atraer a gente joven.

**Contenido disponible:** ninguno. En el blog antiguo, «¿Qué es?», «Cómo unirse» y «Actividades» estaban vacíos. Por eso la web solo dice ahora que el grupo existe y cómo contactar.

**Qué haría falta**
- Edades y quién puede participar.
- Una persona de contacto.
- Actividades reales con fecha.
- **Autorización de las familias para publicar fotos de menores.** Sin ella, no se publican imágenes de menores reconocibles.

**Formato propuesto:** no una sección aparte, sino **noticias** sobre cada actividad cuando ocurra. Si hay actividad regular durante un año, se puede ampliar la ficha del grupo joven en «Hermandad» con lo que de verdad hacen.

**Quién lo mantiene:** el responsable del grupo joven, que envía texto y fotos (con permiso) de cada actividad.

## 4. Sección de la banda

**Qué resuelve:** dar visibilidad a la Banda Nuestra Señora de la Misericordia y, quizá, buscar músicos.

**Contenido disponible:** muy poco.
- Fundada en 2008 y vinculada a la Cofradía (blog, /bandas/).
- Acompaña al Santísimo Ecce-Homo.
- Da cada Semana Santa un concierto benéfico, según los programas de la Xunta.

Todo eso ya está en la página de Procesión o cabe en la agenda.

**Qué haría falta para una sección propia:** que la banda aporte su historia, sus actuaciones, cómo unirse, ensayos y contacto, y que alguien de la banda lo mantenga al día. Sin eso, una sección quedaría vacía o desactualizada.

**Alternativa sin coste:**
- Añadir a la agenda el concierto benéfico de cada año cuando se confirme.
- Si la banda tiene redes propias, enlazarlas desde Procesión.

**Quién lo mantiene:** la propia banda. Si no puede, mejor no crear la sección.
