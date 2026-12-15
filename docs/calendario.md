# Calendario perpetuo de cultos y actos

Las fechas de cada celebración se **calculan por reglas** cada vez que se genera la web. No hay que escribir ningún año a mano: el calendario se desplaza solo con el paso del tiempo.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Reglas, cálculo de Pascua, fusión de coincidencias, excepciones, ICS | `scripts/calendario.mjs` |
| Pruebas (15) | `scripts/pruebas_calendario.test.mjs` · `node --test scripts/pruebas_calendario.test.mjs` |
| Excepciones y modificaciones puntuales | `datos/calendario-excepciones.json` (lista vacía al inicio) |
| Eucaristía semanal (día y hora) | `datos/sitio.json`, campo `semanal` |
| Calendario descargable | `calendario.ics` (castellano) y `gl/calendario.ics` (gallego) |

La web genera el calendario para **tres años** a partir del año en curso (desde el 1 de enero del año actual hasta el 31 de diciembre de dos años después). Cada generación diaria (la del Evangelio) desplaza la ventana sola.

## Reglas

| Celebración | Fecha | Hora |
|---|---|---|
| Eucaristía semanal | Todos los sábados | 19:00 (`datos/sitio.json`) |
| Tres Gracias | Primer viernes de marzo | 09:00, 12:00, 17:00, 19:00, 21:00 |
| Procesión de la Misericordia | Jueves Santo (Pascua − 3 días) | 23:45 |
| Divina Misericordia | Sábado anterior al segundo domingo de Pascua (Pascua + 6 días) | 19:00 |
| Novena al Santísimo Ecce-Homo | Del 6 al 14 de septiembre | 19:00, cada día |
| Exaltación de la Santa Cruz y clausura de la Novena | 14 de septiembre | 19:00 |
| Misa de Réquiem | Primer sábado de noviembre | 19:00 |
| Misa en honor a San Juan Evangelista | 26 de diciembre | 19:00 |

La Pascua se calcula con el algoritmo de Meeus/Jones/Butcher (calendario gregoriano). Está probada con fechas conocidas (2024–2030 y 2038).

## Coincidencias

Si dos celebraciones caen en la misma fecha y hora, **sale una sola entrada**, la de mayor prioridad. La otra queda anotada en la ganadora y su nota lo dice: por ejemplo, «Incluye la Eucaristía semanal de este día». Así ocurre con la Divina Misericordia o el Réquiem cuando caen en sábado, y con la Exaltación del día 14 de septiembre.

Prioridades: Procesión > Exaltación, Divina Misericordia, Tres Gracias, Réquiem, San Juan > Novena > Eucaristía semanal.

## Zona horaria

Todas las horas son la hora de Viveiro (Europe/Madrid). El archivo `.ics` lleva la zona de Europe/Madrid con sus cambios de horario. La cuenta atrás de la portada usa la hora de la procesión con su desfase correcto.

## Excepciones y modificaciones

Las excepciones se escriben en `datos/calendario-excepciones.json`, como una lista. **No cambian las reglas**: solo afectan a la fecha indicada. Acciones:

```json
[
  { "fecha": "2027-09-08", "regla": "novena", "accion": "cancelar", "motivo_es": "…", "motivo_gl": "…" },
  { "fecha": "2027-03-05", "regla": "tres-gracias", "accion": "modificar", "horas": ["10:00", "12:00", "17:00", "19:00", "21:00"] },
  { "fecha": "2027-11-06", "regla": "requiem", "accion": "mover", "fecha_nueva": "2027-11-13" },
  { "fecha": "2027-05-01", "accion": "anadir", "hora": "19:00", "es": "Acto extraordinario", "gl": "Acto extraordinario" }
]
```

- `regla` es opcional en `cancelar`, `modificar` y `mover`. Sin ella, afecta a todos los actos de esa fecha.
- `modificar` admite `hora`, `horas`, `dur`, `es`, `gl`, `pendiente`, `lugar`, `nota_es` y `nota_gl`.
- `anadir` necesita `es`, `gl` y `hora`.
- Una excepción que no corresponde a ningún acto **hace fallar la generación**. Así se detectan las fechas mal escritas.
- Cancelar un acto que incluye la Eucaristía semanal también suprime esa Eucaristía ese día. Hay que tenerlo en cuenta al cancelar.

## Verificación antes de publicar

```
node --test scripts/pruebas_calendario.test.mjs
node scripts/paginas.mjs && python3 scripts/empaquetar.py _site && python3 scripts/comprobar.py --sitio _site --sin-navegador
```

Para probar otra fecha de «hoy» sin cambiar el reloj: `CALENDARIO_HOY=2027-01-02 node scripts/paginas.mjs`.

## Textos

Cada celebración tiene su nombre en castellano y en gallego en `scripts/calendario.mjs` (`REGLAS_TEXTO`). Las pruebas comprueban que ningún acto se quede sin texto en uno de los dos idiomas.

## Pendiente de confirmación

Los nombres y horarios son los indicados en las reglas de la Cofradía. La hora de la procesión sigue como «prevista» mientras no esté confirmada en `datos/sitio.json` (`procesion.confirmada`).
