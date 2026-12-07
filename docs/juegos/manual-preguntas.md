# Manual: preguntas y categorías del Trivial

Las preguntas viven en **`datos/juegos/preguntas.json`**. No hace falta tocar código para añadir, corregir o retirar
preguntas ni para cambiar categorías. Esquema exacto: [`esquema-preguntas.json`](esquema-preguntas.json).

## Qué se publica

| Estado | Qué significa | ¿Sale en la web? |
|---|---|---|
| `verificada` | Dato contrastado con una fuente que se cita (`fuente`) y fecha de revisión (`revisada`) | Sí |
| `revisar` | Dato con fuente pendiente de cotejar, o con fuentes que se contradicen | No |
| `borrador` | En redacción | No |
| `prueba` | Datos inventados para las pruebas automáticas. **Solo** en `preguntas-prueba.json` | Nunca |

Al generar la web (`node scripts/paginas.mjs`) se valida el banco entero con el mismo motor que usa el juego y se
escribe `juegos/trivial/preguntas.json` **solo con las verificadas**. Si hay un error (respuesta repetida, categoría
inexistente, HTML…), la generación se detiene y dice qué pregunta falla.

## Añadir una pregunta

Copia una existente y cambia todos los campos:

```json
{
 "id": "pat-cupula",
 "categoria": "patrimonio",
 "dificultad": 3,
 "estado": "verificada",
 "enunciado": {"es": "¿Qué pintor hizo los frescos de la cúpula…?", "gl": "Que pintor fixo os frescos da cúpula…?"},
 "respuestas": [
  {"es": "Camilo Díaz Baliño", "gl": "Camilo Díaz Baliño"},
  {"es": "Francisco Gijón", "gl": "Francisco Gijón"},
  {"es": "Juan Sarmiento", "gl": "Juan Sarmiento"},
  {"es": "José Sanjuan", "gl": "José Sanjuan"}
 ],
 "correcta": 0,
 "explicacion": {"es": "El presbiterio está cubierto por…", "gl": "O presbiterio está cuberto por…"},
 "fuente": {"es": "Estatutos (2023), reseña histórica", "gl": "Estatutos (2023), recensión histórica"},
 "enlace": "historia/#capilla",
 "revisada": "2026-12-07"
}
```

- **`id`**: único y estable, en minúsculas con guiones. Prefijo por categoría (`his-`, `tit-`, `pat-`, `pro-`, `cul-`,
  `vid-`). Si se retira una pregunta, su id no se reutiliza.
- **`correcta`**: posición (0–3) de la buena en `respuestas`. Da igual cuál: el juego baraja y reparte la correcta por
  igual entre A, B, C y D.
- **`dificultad`**: 1 fácil (lo que sabe un visitante tras leer la web), 2 media, 3 difícil (fechas exactas, nombres
  propios, reglas concretas). La partida clásica pide preguntas más difíciles a medida que se encienden velas, y la
  pregunta final siempre es difícil, así que conviene que cada categoría tenga varias de nivel 3.
- **`explicacion`**: lo que se aprende al responder, no solo «la correcta es X». Una o dos frases.
- **`fuente`**: documento y lugar exacto (artículo, regla, fecha de la entrada del blog…).
- **`enlace`** (opcional): página de esta web donde ampliar, con ancla si existe (`historia/#cronologia`). Se
  comprueba que la página y el ancla existen en los dos idiomas.
- Solo texto: sin etiquetas HTML ni entidades (`&amp;`). Comillas « » y tildes, sin problema.

## Normas de contenido

1. **Solo datos contrastados.** Si la única fuente es la investigación de diciembre de 2026 sin cotejar, o dos fuentes
   se contradicen (p. ej., el año del trono del Ecce-Homo, 1962/1964), la pregunta va como `revisar` con una nota.
   La comprobación `JUE-PUB` impide publicar como verificada una pregunta cuya fuente o nota diga «pendiente», «sin
   cotejar» o «contradictoria».
2. **Tradición ≠ historia.** Las leyendas («traída por el mar») se preguntan como leyenda («Según la leyenda
   popular…») y la explicación lo dice.
3. **Distractores verosímiles pero inequívocamente falsos.** Mejor nombres o fechas de la propia historia de la
   Cofradía que estén en otro sitio (otro obispo, otro año) que inventos absurdos. Nunca un distractor que pueda ser
   también verdad.
4. **Datos con fecha.** Lo que cambia (bandas, horarios, número de hermanos) se pregunta con su año: «En 2026, ¿…?».
5. **Personas.** No se preguntan nombres de personas vivas salvo cargos o autores que publica la propia Cofradía.
6. **Nada casi repetido.** `node scripts/pruebas_juegos.mjs --banco` lista las preguntas con enunciados parecidos.
7. **Gallego.** Revisar con criterio de la RAG (Coresma, Xoves Santo, Venres Santo, irmán, confraría, portador…).
   El nombre jurídico de la Cofradía se mantiene en castellano tal como figura en los Estatutos.

## Categorías

Están al principio del mismo archivo (`categorias`): id, nombre largo y corto en los dos idiomas, color e icono
(`libro`, `columna`, `capilla`, `farol`, `caliz`, `medalla`). El Trivial usa hasta seis; una categoría sin preguntas
verificadas no aparece y su capilla del tablero pasa a ser casilla de pregunta libre. Cambiar el color: debe
distinguirse sobre el fondo oscuro `#141010` (A11Y-05 lo comprueba).

## Importar un lote preparado por ChatGPT Work u otra persona

1. Pedir el lote **en este esquema** (`docs/juegos/esquema-preguntas.json`), en un archivo aparte, con
   `"estado": "revisar"` en todas las preguntas.
2. Validarlo:
   ```bash
   python3 -c "import json,jsonschema; jsonschema.validate(json.load(open('lote.json')), json.load(open('docs/juegos/esquema-preguntas.json')))"
   ```
3. Copiar sus preguntas al final de `preguntas` en `datos/juegos/preguntas.json`, comprobar que ningún `id` choca y
   ejecutar `node scripts/paginas.mjs` (valida duplicados y formato) y `node scripts/pruebas_juegos.mjs --banco`
   (parecidas y reparto por dificultad).
4. Revisar cada pregunta contra su fuente. Solo entonces cambiar a `"estado": "verificada"` y poner `revisada`.
5. `python3 scripts/comprobar.py --sin-navegador` y abrir la página del juego para probar unas partidas.

## Comprobaciones que protegen el banco

`JUE-PUB` (comprobar.py): banco publicado = verificadas; nada de prueba; enlaces y anclas existentes; tamaño máximo
(`banco_gz_kb`); y las pruebas del motor (`scripts/pruebas_juegos.mjs`). `JUE-NAV`, `JUE-OPC` y `A11Y-05`
(navegador): partidas reales y accesibilidad de cada pantalla.
