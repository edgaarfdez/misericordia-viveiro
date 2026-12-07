# Posicionamiento (SEO) y dos idiomas

La estrategia completa y el plan por fases están en el informe de estrategia SEO del 7 de diciembre de 2026. Aquí va lo que hay que saber para mantenerlo.

## Direcciones: una por idioma

| Castellano (raíz, `x-default`) | Galego (`gl/`) |
|---|---|
| `/` | `/gl/` |
| `/la-cofradia/` | `/gl/la-cofradia/` |
| `/procesion/` | `/gl/procesion/` |
| `/noticias/` y `/noticias/<id>/` | `/gl/noticias/` y `/gl/noticias/<id>/` |
| `/galeria/`, `/hermandad/`, `/contacto/`, `/aviso-legal/` | las mismas bajo `/gl/` |

Las rutas son las mismas en los dos idiomas. Así el cambio de idioma es inmediato y no hay que mantener dos listas de rutas.

- **El generador saca dos páginas de cada una.** `node scripts/paginas.mjs` genera, a partir de `plantilla.html` (que ya lleva los dos idiomas en pares `<span class="es">…</span><span class="gl">…</span>`), una página por idioma con **solo** su idioma en el HTML. Cada página tiene su `<html lang>`, su título y descripción traducidos, su `canonical` y `hreflang` recíprocos (`es`, `gl` y `x-default` hacia el castellano) y su `og:locale`.
- **El selector ES/GL son enlaces normales** a la página equivalente. Funcionan sin JavaScript y se actualizan al cambiar de sección.
- **Enlaces antiguos.** Uno con `?lang=gl` (o `?lang=es`) lleva a la página del idioma pedido conservando el fragmento `#`. Por ejemplo, `/?lang=gl#procesion` acaba en `/gl/procesion/`. Los fragmentos antiguos (`/#procesion`, `/#noticia-…`) siguen funcionando en los dos idiomas.
- **La página de error es una sola** y elige el idioma por la dirección: bajo `gl/`, en galego.
- **`sitemap.xml` tiene las dos versiones de cada página**, con sus equivalencias (`xhtml:link`).

## Al añadir contenido

- **Texto en la plantilla:** siempre el par `<span class="es">…</span><span class="gl">…</span>` (o `class="… es"` / `class="… gl"` en otras etiquetas). El generador quita el idioma que no corresponde. **No anides** un elemento `es` dentro de uno `gl`, ni al revés.
- **Una noticia** necesita su texto en los dos idiomas (`es` y `gl` en `datos/noticias.json`). De ahí salen el título, la descripción y el contenido de cada versión.
- **Títulos y descripciones de las secciones:** en `PAGINAS` (`scripts/paginas.mjs`), con `titulo` y `desc` en castellano y `gl: { titulo, desc }` en galego. Conviene que los revise un hablante nativo.
- **Un enlace nuevo a una página de la web** desde la plantilla se escribe relativo a la raíz (`procesion/#bandas`). En galego se convierte solo en `gl/procesion/#bandas`. Si la sección es nueva, añade su ruta a `RUTA_PAGINA` en `paginas.mjs`.

## Datos estructurados

- **En todas las páginas:** `Organization` y `WebSite`.
- **En cada página:** `WebPage`, o `NewsArticle` en las noticias, con migas de pan en su idioma.
- **En Procesión, cuando proceda:** un `Event` con la fecha y el lugar. Solo se publica cuando `procesion.confirmada` es `true` en `datos/sitio.json`, para que una hora «prevista» no aparezca en Google como dato cierto.

## Lo que GitHub Pages en un subdirectorio no permite

- **El `robots.txt` que cuenta es el de la raíz del dominio** (`edgaarfdez.github.io/robots.txt`), que no existe y no depende de este repositorio. El de `/misericordia-viveiro/robots.txt` lo ignoran los buscadores, así que el sitemap **hay que enviarlo a mano** en Search Console y Bing.
- **No hay redirecciones 301:** GitHub Pages no las admite.
- **La herramienta «Cambio de dirección» de Search Console** no funciona con propiedades de ruta (`…github.io/misericordia-viveiro/`).

Las tres limitaciones desaparecen con un dominio propio, que está en la fase 2 del plan.
