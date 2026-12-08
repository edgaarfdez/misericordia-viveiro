# Manual de Cofradía Manager — Misericordia (versión 2.0)

Simulador de gestión de la Cofradía. Desde la 2.0 tiene dos modos:

- **Carrera 2027–2031**: cinco años con plan anual en enero, Cuaresma por semanas, Jueves Santo por horas, turnos
  mensuales de abril a diciembre, balance anual y, en 2031, el 25.º aniversario (22 de abril) y la memoria final.
- **Temporada independiente**: una sola Cuaresma y su Jueves Santo de cualquier año 2027–2031 (lo que era la 1.0).

Todo es ficticio salvo lo que se marca como real (fechas litúrgicas y oficiales, Titulares, bandas, recorrido, los
≈600 hermanos de referencia y los 17 miembros del Grupo Joven en 2026). Las secciones 1–7 describen el motor de
temporada (común a los dos modos); las 8–14, lo nuevo de la 2.0. La versión 1.0 se conserva en la rama
`cofradia-manager-v1` (commit `c019b78`).

## 1. Piezas

| Pieza | Dónde | Qué hace |
|---|---|---|
| Motor | `secciones/juegos/manager-motor.js` | Reglas puras, sin DOM: estado en JSON, azar con semilla (mulberry32), acciones, semanas, acontecimientos, Jueves Santo, informe, validación de datos y de partidas importadas |
| Textos | `secciones/juegos/manager-textos.js` | Toda la interfaz en `es` y `gl` (mismas claves) |
| Interfaz | `secciones/juegos/manager-ui.js` | Pantallas, pestañas, diálogos, plano y guardado. Solo `textContent`, nunca HTML |
| Estilos y página | `secciones/juegos/manager.css`, `manager.html` | Solo se cargan en `/juegos/cofradia-manager/` |
| Datos | `datos/juegos/manager/*.json` | Temporada, dificultades, equipos, patrimonio, bandas y cortejo, acciones, Grupo Joven, acontecimientos, Jueves Santo |
| Recorrido | `datos/recorrido.json` | El mismo que usa el plano de la web: el juego no tiene calles propias |
| Unión de datos | `scripts/juegos_datos.mjs` | Junta los JSON en un objeto, lo valida con el motor y lo publica como `juegos/cofradia-manager/datos.json` |
| Pruebas | `scripts/pruebas_manager.mjs`, `scripts/estrategias_manager.mjs` | Pruebas sin navegador y jugadores automáticos (planificado, al azar, «un botón», imprudente) |
| Calendario (2.0) | `secciones/juegos/manager-calendario.js` | Pascua (cómputo gregoriano), fechas litúrgicas, temporadas y turnos de cada año 2027–2031 |
| Motor de carrera (2.0) | `secciones/juegos/manager-carrera.js` | Envuelve el motor de temporada: plan, fondos, bandeja, proyectos, documental, turnos, balance, aniversario, memoria, guardado y migración |
| Textos 2.0 | `secciones/juegos/manager-textos2.js` | Textos de la carrera en `es` y `gl` (CAR-D05 exige las mismas claves) |
| Interfaz 2.0 | `manager-ui.js` (núcleo), `manager-ui-carrera.js` (departamentos y pantallas anuales), `manager-ui-jueves.js` (sala de control e informe) | Solo `textContent`; gráficos SVG propios sin librerías |
| Datos de carrera (2.0) | `datos/juegos/manager-carrera/*.json` | Calendario, configuración (economía, fichas, escenarios, objetivos, logros, actos), acciones, proyectos y acontecimientos de carrera. Se publican en `juegos/cofradia-manager/carrera.json` y la página solo los pide al empezar o continuar partida |
| Pruebas 2.0 | `scripts/pruebas_carrera.mjs`, `scripts/estrategias_carrera.mjs`, `scripts/generar_partidas_prueba.mjs` | 25 pruebas sin navegador, doce estrategias automáticas y las partidas avanzadas que usan las pruebas en navegador |

Los archivos de `datos/juegos/manager/` se pueden repartir como se quiera: el generador junta sus claves y avisa si
una clave aparece en dos archivos. La clave `_ayuda` de cada archivo es solo documentación.

## 2. Comprobar después de cualquier cambio

```bash
node scripts/pruebas_manager.mjs             # datos, motor, guardado, Jueves Santo y equilibrio (unos segundos)
node scripts/pruebas_manager.mjs --informe   # además, tabla de equilibrio con 80 temporadas por dificultad
node scripts/paginas.mjs                     # regenera las páginas; se detiene si los datos no son válidos
python3 scripts/comprobar.py                 # todo (JUE-PUB lanza también las pruebas del Manager)
node scripts/pruebas_carrera.mjs             # modo carrera: datos, calendario, motor, guardado y 12 estrategias (≈1–3 min)
node scripts/pruebas_carrera.mjs --informe --n=30   # tabla de equilibrio con 30 carreras por caso
node scripts/generar_partidas_prueba.mjs     # rehace las partidas de prueba si cambia la forma del estado
python3 scripts/pruebas_navegador.py --solo "CMG-|A11Y-06"   # temporada y carrera reales en navegador y accesibilidad
```

La generación **se detiene** con un mensaje claro si los datos no son válidos (identificador inexistente, efecto
desconocido, texto vacío en un idioma, evento con menos de 2 o más de 4 opciones…). Nunca se publica a medias.

## 3. Lenguaje de los datos

### Efectos (`efectos: [...]`, en acciones, opciones de acontecimientos e incidencias)

| `t` | Campos | Efecto |
|---|---|---|
| `recursos` | `v` | Suma o resta recursos (unidades ficticias) |
| `acciones` | `v` | Acciones extra (o menos) en el turno |
| `clima` | `v` | Empuja la tendencia del tiempo para el Jueves Santo (negativo = mejor) |
| `tramo` | `id` o `"*"`, `v` | Revisión de un tramo del recorrido (0–100) |
| `bandera` | `id`, `valor` (opcional) | Marca un hecho (`plan-b`, `plan-lluvia`…); `valor: false` lo quita |
| `indicador` | `id`, `v` | `comunicacion`, `coordinacion`, `seguridad`, `memoria`, `convivencia` |
| `equipo` | `id` (equipo, `"*"` o `"llevadores"`), `campo`, `v` | `miembros`, `preparacion`, `experiencia`, `carga`, `penal` |
| `patrimonio` | `id`, `v` o `estado` | Avance o estado (`necesita`, `revisado`, `listo`) |
| `banda` | `id`, `v`, `confirmar` | Coordinación de una banda o confirmarla |
| `azar` | `p`, `base`, `si`, `no` | Probabilidad (opcionalmente basada en un indicador: `"base": "ind:seguridad"`) con dos listas de efectos |
| `evento` | `id`, `semanas` | Programa un acontecimiento encadenado para dentro de N semanas |

### Condiciones (`condiciones: [...]`, todas deben cumplirse)

`semana` (`min`, `max`), `recursos` (`min`/`max`), `dificultad` (`id`), `bandera` (`id`, `valor`), `equipo`,
`patrimonio`, `banda`, `indicador` (`id`, `min`/`max`), `clima`, `gj` y `tramo_bajo`. El motor rechaza cualquier
otra.

## 4. Añadir un acontecimiento

Copia uno parecido de `datos/juegos/manager/eventos.json` y cambia su `id` (minúsculas y guiones, único):

```json
{
  "id": "ensayo-con-lluvia",
  "titulo": {"es": "Llueve el día del ensayo", "gl": "Chove o día do ensaio"},
  "texto": {"es": "…", "gl": "…"},
  "tipo": "negativo", "peso": 1, "icono": "lluvia",
  "condiciones": [{"t": "semana", "min": 6, "max": 11}],
  "opciones": [
    {"texto": {"es": "Ensayar bajo techo", "gl": "…"}, "resultado": {"es": "…", "gl": "…"},
     "efectos": [{"t": "equipo", "id": "llevadores", "campo": "preparacion", "v": 3}], "respuesta": 2, "coste": {"recursos": 3}},
    {"texto": {"es": "Suspender el ensayo", "gl": "…"}, "resultado": {"es": "…", "gl": "…"},
     "efectos": [], "respuesta": 1}
  ]
}
```

- `tipo`: `positivo`, `negativo` o `neutro`. Los negativos pesan más en las dificultades altas (`severidad`).
- `respuesta` (0–2) mide lo acertada que es la opción; alimenta el indicador «Respuesta ante imprevistos». No hace
  falta que la mejor sea siempre la más cara.
- `fijo: true` = solo sale cuando lo pide el calendario o un efecto `evento`; los demás salen al azar.
- Entre **2 y 4 opciones**, textos en los dos idiomas.
- **Reglas de contenido** (las vigilan las pruebas y la revisión): nada de nombres de hermanos reales, ni lesiones,
  sanciones, accidentes graves, acusaciones o polémicas atribuidas a personas reales; nada de euros ni cuentas
  reales; cualquier restauración de imágenes, solo como actuación de profesionales con autorización.

Después, `node scripts/pruebas_manager.mjs --informe`: si un acontecimiento descompensa el juego, lo dirá CMG-B01–B04.

## 5. Preparar una temporada nueva (por ejemplo, 2028)

1. Copia `datos/juegos/manager/temporada-2027.json` (y borra el antiguo: solo puede haber una `temporada`) y ajusta
   `id`, `titulo`, `jueves` (fecha AAAA-MM-DD), `salida`, `duracion_min`, las 12 semanas (`inicio`, `fin`,
   `titulo`), los hitos y los `eventos` fijos de cada semana. Tipos de hito: `confirmado` (dato oficial de la
   Cofradía, solo si está publicado), `liturgico` (calendario litúrgico) y `juego` (fecha inventada del simulador).
2. Ajusta los hitos de `procesion` y `epilogo`, y los textos de `manager-textos.js` que nombran el año
   (buscar `2027`).
3. Si cambian bandas, recorrido o cortejo, cámbialos **solo con datos verificados** (`bandas-cortejo.json`,
   campo `verificado` con la fuente) y en `datos/recorrido.json` (el plano de la web y el del juego son el mismo).
4. Pasa las pruebas con `--informe` y compara con la tabla de equilibrio del informe.

## 6. Equilibrio

Valores a vigilar (80 temporadas por caso; `node scripts/pruebas_manager.mjs --informe`):

| Dificultad | Planificada | Al azar | Imprudente |
|---|---|---|---|
| Hermano principiante | ≈ 88 ± 2 | ≈ 61 | ≈ 85 ± 11 (mín. 45) |
| Hermano experimentado | ≈ 84 ± 3 | ≈ 56 | ≈ 80 ± 10 (mín. 45) |
| Hermano Mayor | ≈ 81 ± 3 | ≈ 54 | ≈ 75 ± 12 (mín. 45) |

Las pruebas exigen: el planificador saca ≥ 20 puntos al azar con poca dispersión (planificar pesa más que la
suerte); repetir siempre la misma acción queda ≥ 25 puntos por debajo (no hay estrategias dominantes); las
dificultades se ordenan; salir con riesgo grave nunca pasa de 45; suspender con riesgo alto da de media ≥ 58 y
nunca «difícil». Si se toca un número del motor o de los datos y alguna falla, se ajusta antes de publicar.

Palancas principales: `dificultades.json` (acciones, recursos, ingreso semanal, número y severidad de
acontecimientos, probabilidad de lluvia), `acciones.json` (costes, carga, ventanas de semanas) y, en el motor,
los rendimientos decrecientes (`rendimiento`) y el peso de cada área en `resumen` y `evaluar`.

## 7. Guardado e importación

- 2.0: clave `misericordia-manager-v2` en `localStorage` con **tres ranuras**, escrita **solo** si la persona pulsa
  «Guardar en la ranura N» o activa el guardado automático (que usa la ranura 1). Sin cookies ni servidor.
- La clave de la 1.0 (`misericordia-manager-v1`) solo se **lee**: si existe, la portada ofrece migrarla (se abre como
  temporada independiente, sin perder nada), exportarla o dejarla. Nunca se borra ni se modifica.
- Si la clave 2.0 está dañada, la portada lo avisa y permite exportar el contenido original o borrarlo.
- Exportar descarga `{juego, version: 2, guardada, carrera}`. Importar acepta como máximo 700 000 caracteres y pasa
  por `validarEstado`: claves exactas (también dentro de cada mensaje, proyecto o resultado), números en rango,
  identificadores que existan en los datos, sin texto libre. Un archivo 1.0 (`{juego, guardada, partida}`) se
  valida con el validador de la 1.0 y se migra. Los informes y la memoria se recalculan.
- Si se cambia la forma del estado, sube `VERSION` en el motor de carrera y escribe la migración.

## 8. Calendario anual (2.0)

`datos/juegos/manager-carrera/calendario.json` tiene una **plantilla** de 12 semanas, los hitos de procesión y
epílogo, los del plan de enero y los 6 turnos mensuales (abril, mayo-junio, julio-agosto, septiembre,
octubre-noviembre, diciembre; en 2031 el año termina en el aniversario del 22 de abril). Para cada año, el
calendario calcula la Pascua y sitúa la Cuaresma: la semana 1 empieza 77 días antes del Lunes Santo y la 12 acaba
el Miércoles Santo (la Ceniza cae siempre en la semana 6). 2027 usa tal cual `temporada-2027.json` de la 1.0.

Fechas relativas: `pascua+7`, `jueves-1`, `MM-DD`, `sab1-MM` (primer sábado del mes), `vie1-MM`. En los textos,
`{clave}` se sustituye por la fecha resuelta y `{anio}` por el año.

Tipos de hito (se ven con su etiqueta en el calendario):

| Tipo | Uso |
|---|---|
| `liturgico` | Calculado (Pascua y lo que depende de ella) |
| `tradicion` | Actividad documentada en años anteriores con su patrón (Tres Gracias, Réquiem, Novena…); la fecha es prevista |
| `confirmado` | Dato oficial o histórico publicado por la Cofradía |
| `juego` | Fecha simulada del juego |

## 9. Departamentos y bandeja

La carrera tiene 13 departamentos (Inicio, Bandeja, Calendario, Hermandad, Equipos, Patrimonio, Bandas, Recursos,
Centro procesional, Grupo Joven, Proyecto 2031, Estadísticas, Archivo histórico). En móvil se eligen con un menú
desplegable agrupado (Gestión, Personas, Patrimonio y procesión, Futuro). La temporada independiente muestra solo
los siete que tienen sentido en ella.

La bandeja recibe los acontecimientos de carrera (`eventos-carrera.json`) como mensajes con prioridad,
departamento, **remitente por su función** (nunca nombres de personas), plazo en turnos y consecuencia si no se
responde (`sin_respuesta` es el índice de la opción que se aplica al caducar).

### Acontecimiento de carrera

Campos: `id`, `cat` (14 categorías), `clase` (`inmediato`, `diferido`, `encadenado`, `condicionado`,
`oportunidad`, `temporada`, `equipos`, `aniversario`), `remitente`, `prioridad` (`alta`/`media`/`baja`), `titulo`,
`texto`, `etapas` (`semanas` y/o `post`), `turnos` (opcional: en qué turnos puede salir), `plazo`, `peso` (≥ 5 =
fijo cuando se cumplen las condiciones), `repite`, `fase_de` (sale al llegar a una fase de un proyecto),
`condiciones`, 2–4 `opciones` (`texto`, `resultado`, `efectos`, `respuesta` 0–2, `coste {fondo, v}` opcional),
`sin_respuesta` y `consecuencia` (texto opcional).

Condiciones de carrera: `anio`, `archivo`, `bandera`, `delegados-activos`, `documental-activo`, `equipo`,
`fatiga-media`, `gj`, `hermandad`, `ind`, `patrimonio`, `revision-especial`, y `alguno` (cualquiera de una lista).

Efectos de carrera: `fondo`, `equipo`, `patrimonio`, `archivo`, `hermandad`, `ind`, `gj`, `bandera`,
`bandera-anio`, `evento` (encadena otro en N turnos), `clima`, `especial` (revisión profesional de imágenes y
elementos escultóricos), `proyecto` (`v`, `calidad`, `trabajo` o `coste`), `proyecto-doc`, `documental`,
`delegados`, `temporada` (efectos de la 1.0 aplicados a la Cuaresma en curso o a la siguiente) y `azar`.

Reglas de contenido (CAR-D04 vigila parte): sin euros ni cifras reales; ningún daño inventado en las imágenes;
cualquier intervención en ellas solo como actuación profesional autorizada; sin milagros como recompensa ni
puntuaciones espirituales; sin conflictos atribuidos a personas reales; remitentes por su función.

## 10. Proyectos, Proyecto 2031 y documental

`proyectos.json`: 18 proyectos con `depto`, `desde`, `limite {anio, turno}`, `fases` (`trabajo`, `coste` en unidades
del fondo de proyectos, `decision` opcional que abre un acontecimiento con `fase_de`, `equipo` que trabaja esa fase,
`requiere`), `requiere`, `beneficios` (efectos al terminar), `retraso` (efectos si se pasa la fecha), `prioridad` y
`campana` (`documental` o `aniversario`). Se puede trabajar un proyecto con acciones o **delegarlo** (máx. 2 a la
vez): avanza solo cada turno con algo menos de calidad.

La campaña documental son cinco proyectos (`doc-2027` … `doc-2031`); cada uno exige el anterior en su fase 4.
`doc-2027` incluye la fase «Entrevista a José Bello Lagüela (primer hito previsto)». **El juego no inventa
declaraciones, opiniones ni circunstancias personales de entrevistados reales**: solo registra que la entrevista
se planifica y se graba (material del archivo). El estreno de 2031 exige que la música tenga autorización
(bandera `musica-sin-licencia` en falso). Proyecto 2031 muestra un diagrama de Gantt de la campaña con la línea de
«hoy».

## 11. Economía

Unidades ficticias (nunca euros). Presupuesto anual = base por dificultad + 5 por cada 100 hermanos + comunicación
+ remanente − gastos fijos. Se reparte en enero en cinco fondos (funcionamiento ≥ 30 %, conservación, formación,
proyectos y reserva); lo asignado a un fondo solo sirve para eso. Reasignar a mitad de año pierde el 20 %. La
reserva no puede pasar del 30 % del presupuesto. Todos los textos lo recuerdan: no son las cuentas de la Cofradía.

## 12. Escenarios, objetivos, logros y aniversario

- 6 escenarios en `config.json`: Carrera clásica, Recursos limitados, Renovación generacional, Patrimonio prioritario, Primaveras inestables y Rescate del archivo.
- 5 objetivos principales siempre y 2 secundarios elegidos cada enero (de 7).
- 12 logros **no oficiales**, sin rachas, avisos insistentes ni recompensas que empujen a seguir jugando.
- 10 actos posibles del aniversario; solo se pueden celebrar los preparados (proyectos y banderas) y la suma de
  voluntarios necesarios no puede pasar de la capacidad de la hermandad.

## 13. Equilibrio de la carrera

`node scripts/pruebas_carrera.mjs --informe --n=16` (semillas `5000 + i·101`). Medición del 8-12-2026,
experimentado, escenario normal, 16 carreras por estrategia (memoria final, 0–100):

| Estrategia | Media |
|---|---|
| Equilibrada | 79,9 ± 1,2 |
| Documental | 80,0 |
| Largo plazo | 78,2 |
| Grupo Joven | 75,8 |
| Imprudente (sale con riesgo grave) | 71,9 ± 9,3 (tope 60 si hubo salida imprudente) |
| Explotar (acaparar proyectos) | 68,8 |
| Solo equipos | 64,3 |
| Solo patrimonio | 63,3 |
| Repetir lo mismo | 60,8 |
| Corto plazo | 55,4 |
| Solo recursos | 52,4 |
| Al azar | 50,8 |

Equilibrada por dificultad: principiante 81,8 · Hermano Mayor 78,4. CAR-B01–B07 exigen que planificar supere al
azar en ≥ 15, que ninguna estrategia de un solo aspecto domine (≥ 8 puntos por debajo), que haya ≥ 3 estrategias
viables, que la imprudencia nunca gane a la prudencia, progresión sin desbordes, que una hermandad pequeña y bien
llevada pueda superar a una grande mal llevada, y que ningún escenario o dificultad se bloquee.

Palancas: `config.json` (economía, desgaste ×1,6 de las fichas, acciones por turno), los rendimientos decrecientes
del motor de carrera `[1, .8, .6, .45, .35]`, los pesos de `balanceAnual` y de `memoria`.

## 14. Sonido

La 2.0 **no tiene sonido**: no hay grabaciones autorizadas de las bandas ni de la Cofradía. Si algún día se
autorizan, deberán ir con control de volumen, apagado por defecto y sin música protegida sin permiso.
