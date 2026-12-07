# Manual de Cofradía Manager — Misericordia

Simulador de gestión de una temporada de Semana Santa: doce semanas de preparación (4 de enero – 24 de marzo de
2027) y la jornada del Jueves Santo (25 de marzo, salida prevista a las 23:45). Todo es ficticio salvo lo que se
marca como real (fechas oficiales, Titulares, bandas, recorrido). Este manual sirve para mantenerlo y para preparar
temporadas y acontecimientos nuevos sin tocar el código.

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

Los archivos de `datos/juegos/manager/` se pueden repartir como se quiera: el generador junta sus claves y avisa si
una clave aparece en dos archivos. La clave `_ayuda` de cada archivo es solo documentación.

## 2. Comprobar después de cualquier cambio

```bash
node scripts/pruebas_manager.mjs             # datos, motor, guardado, Jueves Santo y equilibrio (unos segundos)
node scripts/pruebas_manager.mjs --informe   # además, tabla de equilibrio con 80 temporadas por dificultad
node scripts/paginas.mjs                     # regenera las páginas; se detiene si los datos no son válidos
python3 scripts/comprobar.py                 # todo (JUE-PUB lanza también las pruebas del Manager)
python3 scripts/pruebas_navegador.py --solo "CMG-|A11Y-06"   # partida real en navegador y accesibilidad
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
| Cofrade Mayor | ≈ 81 ± 3 | ≈ 54 | ≈ 75 ± 12 (mín. 45) |

Las pruebas exigen: el planificador saca ≥ 20 puntos al azar con poca dispersión (planificar pesa más que la
suerte); repetir siempre la misma acción queda ≥ 25 puntos por debajo (no hay estrategias dominantes); las
dificultades se ordenan; salir con riesgo grave nunca pasa de 45; suspender con riesgo alto da de media ≥ 58 y
nunca «difícil». Si se toca un número del motor o de los datos y alguna falla, se ajusta antes de publicar.

Palancas principales: `dificultades.json` (acciones, recursos, ingreso semanal, número y severidad de
acontecimientos, probabilidad de lluvia), `acciones.json` (costes, carga, ventanas de semanas) y, en el motor,
los rendimientos decrecientes (`rendimiento`) y el peso de cada área en `resumen` y `evaluar`.

## 7. Guardado e importación

- Clave `misericordia-manager-v1` en `localStorage`, **solo** si la persona pulsa «Guardar» o activa el guardado
  automático. Se borra desde «Partida → Borrar la partida guardada». Sin cookies ni servidor.
- Exportar descarga un `.json` `{juego, guardada, partida}`. Importar acepta como máximo 250 000 caracteres y pasa
  por `validarPartida`: claves exactas, números en rango, identificadores que existan en los datos, sin texto libre.
  El informe de una partida terminada se recalcula: nunca se muestra texto que venga del archivo.
- Si se cambia la forma del estado, sube la versión (`v`) y la clave de almacenamiento, y decide si las partidas
  antiguas se convierten o se descartan.
