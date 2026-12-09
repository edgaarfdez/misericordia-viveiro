# Museo Digital

Direcciones: `/museo/`, las siete salas `/museo/<sala>/` y las fichas `/museo/pieza/<id>/`, con espejo en `/gl/`. Todo el contenido va en el HTML; no hay JavaScript propio del museo. Menú: «Museo» despliega las siete salas.

## Piezas

| Archivo | Qué hace |
|---|---|
| `datos/museo/museo.json` | Textos y fichas publicables (generado) |
| `datos/museo/estado.json` | `aprobado`: ver abajo |
| `scripts/museo/importar.py` | Importa el paquete de preproducción y deja fuera lo no publicable |
| `datos/museo/lectura.json` | Texto de ficha de visitante (pares antes/después). Las notas de investigación se conservan en los datos y no se muestran |
| `datos/museo/salas.json` | Texto corto de cada sala (entrada y tres bloques, ES/GL), textos alternativos de las fotografías y foto de cada ficha |
| `img/museo/` | 29 fotografías del cortejo de 2026 en WebP (1400 px y miniatura de 640 px) |
| `scripts/museo.mjs` | Genera las páginas (lo llama `scripts/paginas.mjs`) |
| `secciones/museo.css`, `secciones/museo.js` | Estilos e interacciones |

Las páginas son una sección más de la web: usan la cabecera, el menú, el selector de idioma y el pie de `plantilla.html`. Cada página lleva una fotografía grande, una frase de entrada y tres bloques cortos; las fichas muestran foto (si existe) y sus datos conocidos. No hay catálogo, cronología ni «Documentación y fuentes» a la vista: esa información sigue en `museo.json`/`lectura.json` para quien deba revisarla.

## Publicación en dos pasos

Mientras `datos/museo/estado.json` tenga `"aprobado": false`, las páginas llevan `noindex`, no entran en `sitemap.xml` y muestran el aviso «Edición en revisión». **Ojo:** eso no las oculta. Si esta rama se fusiona y se publica, cualquiera puede entrar por el menú. Tras la revisión institucional de los textos y del gallego, cambia a `true` y vuelve a generar.

Edgar aprobó la publicación de los textos corregidos el 9-12-2026 (`aprobado: true`). Esa aprobación no convierte en confirmado ningún dato: cada panel, ficha e hito conserva su nivel de evidencia.

- Correcciones editoriales: lista `CORRECCIONES` de `scripts/museo/importar.py` (se vuelven a aplicar al reimportar).
- Gallego de los datos de ficha y de los títulos de fuentes: `datos/museo/galego.json`.
- Cifras de fotografías de la sala VII: se calculan en cada generación desde `datos/galeria.json`.
- Peso: de los estilos de la plantilla solo se publican las reglas que usa el museo (`podar` en `scripts/museo.mjs`).

## Actualizar los textos

    python3 -I scripts/museo/importar.py /ruta/al/paquete
    node scripts/paginas.mjs && python3 scripts/comprobar.py --solo MUS

El importador se detiene si el paquete trae fotografías autorizadas, facsímiles, pares para el comparador, coordenadas de puntos o panoramas: esos visores **no están implementados** y hay que diseñarlos antes de publicar ese material.

## Pendiente

- Revisión del gallego por una persona (la hecha el 9-12-2026 es de Claude).
- Autoría, fecha, materiales, procedencia, datos pendientes, nombres de las fuentes y de las bandas solo existen en castellano (en gallego van marcados con `lang="es"` cuando son texto suelto).
- Algunos nombres de fuentes usan lenguaje de trabajo («de main», «preparados en desarrollo»).
- El panel S7-P2 habla de veinticinco fotografías (las de `main`); la galería de esta rama tiene más. Menciona además el alcance contractual de las compras: confirmar que debe publicarse.
- Ficha M-019 sin publicar (original pendiente de cotejo).
- Fotografías, visor, comparador, puntos sobre imagen, facsímiles y 360.
- Lectores de pantalla reales (VoiceOver, NVDA), iPhone y Safari reales.

## Vista previa en un solo archivo

`python3 scripts/museo/previa.py _site previa/index.html` (después de `node scripts/paginas.mjs` y `python3 scripts/empaquetar.py _site`) reúne las páginas ES/GL del museo y las 10 páginas habituales de la web en un solo archivo navegable.

## Fotografías retenidas

Las 22 fotografías «Archivo de la Cofradía» (2007 y 2008) quedan fuera de la web hasta comprobar su autorización: sus archivos están en `reservado/` (no se publica) y sus fichas en `reservado/galeria-retenida.json`. Las cifras de la sala VII salen de `datos/galeria.json` en cada generación. Para devolverlas: ver `_ayuda` de ese JSON.

## Fotografías de 2026

Las 29 fotografías de `img/museo/` proceden de la carpeta compartida de fotos de este año (carpeta «FOTOS MISE maria»). **Autoría pendiente de confirmar:** las páginas no llevan crédito. Las fotos del álbum de 2017 de terceros (Pedro Michelena) no se usan. Se evitaron primeros planos de personas reconocibles. Pendiente: fotos de la Capilla por dentro (nave, bóveda, reja, cúpula, altar), de la ría/Celeiro y de documentos.

## Texto de visitante

El texto de sala está en `datos/museo/salas.json` y solo dice lo que ya figura en los datos. Se muestran en línea solo los matices que afectan a una atribución, una fecha o a si algo es tradición o proyecto.
