# Museo Digital

Direcciones: `/museo/`, las siete salas `/museo/<sala>/`, `/museo/catalogo/`, `/museo/cronologia/`, `/museo/pieza/<id>/` y `/museo/exposicion/<id>/`, con espejo en `/gl/`. Todo el contenido va en el HTML; JavaScript solo añade filtros y el resaltado del recorrido.

## Piezas

| Archivo | Qué hace |
|---|---|
| `datos/museo/museo.json` | Textos y fichas publicables (generado) |
| `datos/museo/estado.json` | `aprobado`: ver abajo |
| `scripts/museo/importar.py` | Importa el paquete de preproducción y deja fuera lo no publicable |
| `scripts/museo.mjs` | Genera las páginas (lo llama `scripts/paginas.mjs`) |
| `secciones/museo.css`, `secciones/museo.js` | Estilos e interacciones |

Las páginas usan la cabecera, el menú, el selector de idioma y el pie de `plantilla.html`, **sin ninguna fotografía** (ni escudo, ni fondos, ni visor).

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

`python3 scripts/museo/previa.py _site previa/index.html` (después de `node scripts/paginas.mjs` y `python3 scripts/empaquetar.py _site`) reúne las 82 páginas ES/GL del museo en un único `index.html` con rutas `#es-titulares`, `#gl-pieza-M-002`… Funciona abriéndolo con `file://` y dentro de un visor, sin red. Lleva `noindex` y no es la web publicada: los enlaces al resto de la web se muestran como texto.

## Fotografías retenidas

Las 22 fotografías «Archivo de la Cofradía» (2007 y 2008) quedan fuera de la web hasta comprobar su autorización: sus archivos están en `reservado/` (no se publica) y sus fichas en `reservado/galeria-retenida.json`. Las cifras de la sala VII salen de `datos/galeria.json` en cada generación. Para devolverlas: ver `_ayuda` de ese JSON.
