# Mantenimiento de misericordiaviveiro.com

## Cómo se publica

| Pieza | Función |
|---|---|
| GitHub `edgaarfdez/misericordia-viveiro`, rama `main` | Fuente de la web |
| Netlify, proyecto `misericordiaviveiro` | Sirve https://misericordiaviveiro.com al avanzar la rama `produccion` |
| GitHub Actions «Publicar web» | Evangelio diario, pruebas y copia de respaldo en GitHub Pages |
| WordPress.com | Registrador del dominio y DNS. A `75.2.60.5`; CNAME `www` → `misericordiaviveiro.netlify.app` |

**Cambiar algo:** crear una rama, abrir un pull request, esperar las pruebas en verde, revisar la vista previa de Netlify y fusionar.

**Freno a publicaciones defectuosas.** La compilación de Netlify pasa las pruebas sin conexión (`netlify.toml`): si fallan,
sigue en línea la versión anterior. Las pruebas de navegador y de seguridad corren en GitHub y avanzan la rama
`produccion` solo cuando pasan **todas**. Netlify publica únicamente esa rama (configurado el 16-12-2026); `main` genera
vistas previas de rama. El distintivo «Powered by Netlify» está desactivado.

**Evangelio sin publicaciones.** La tarea diaria guarda `datos/evangelio.json` y lo publica en GitHub Pages. La web lo lee
desde allí (respaldo: `raw.githubusercontent.com`; último recurso: la copia publicada con la web, que muestra el último día
disponible con un aviso). El Evangelio no gasta créditos de Netlify. No desactivar GitHub Pages ni hacer privado el
repositorio: la web perdería la fuente diaria.

**Créditos de Netlify.** En el plan gratuito por créditos, cada publicación en producción cuesta 15 de 300 al mes (las vistas
previas, 0) y al agotarse se pausan las webs. También consumen el tráfico y las peticiones. Compruébalo en Netlify →
Usage & billing. `scripts/netlify_ignorar.py` no publica si solo cambian el Evangelio, la documentación o las tareas de
GitHub. Cada pull request que cambie la web es una publicación: agrupa los cambios.

**Semana Santa.** Netlify gratuito aguanta, según cálculo, unas 17.000 páginas vistas al mes sin publicar nada (ver
`cloudflare.md`, que compara la alternativa sin límite de tráfico). Revisar Usage & billing en febrero y en Semana Santa.

## Tareas habituales

Después de cualquier cambio en datos o plantilla: `node scripts/paginas.mjs` y `python3 scripts/comprobar.py`.

| Tarea | Qué editar |
|---|---|
| Publicar una noticia | `datos/noticias.json`, al principio, con `es` y `gl` (ver LEEME.md) |
| Añadir fotografías | Original en `img/galeria/`, ficha en `datos/galeria.json`, `python3 scripts/imagenes.py`. Solo fotos autorizadas |
| Horario de cultos | `datos/sitio.json` → `semanal` y `sin_culto` |
| Nueva Semana Santa | `datos/sitio.json` → `procesion` (inicio, fin, confirmada, anio_confirmada); `datos/recorrido.json` si cambia el itinerario; una noticia |
| Calendario | Se calcula solo (`docs/calendario.md`); cambios puntuales en `datos/calendario-excepciones.json` |

## Recuperar una versión anterior

1. Netlify → Deploys → elegir un despliegue que funcionaba → **Publish deploy** (no gasta créditos).
2. Para que no vuelva a publicarse el fallo, revertir el cambio en GitHub (botón **Revert** del pull request).
3. Netlify bloquea la publicación automática tras restaurar si se pulsa **Lock**; recuerda desbloquearla.

## Si algo falla

| Síntoma | Dónde mirar |
|---|---|
| La web no cambia | Netlify → Deploys. «Canceled» tras un commit del Evangelio o de documentación es normal (ahorro) |
| Publicación fallida | Netlify → Deploys → registro; y GitHub → Actions → «Publicar web» |
| No aparece el Evangelio de hoy | GitHub → Actions → «Publicar web» (trabajos «Evangelio» y «Vigilar el dominio oficial»). Comprobar que https://edgaarfdez.github.io/misericordia-viveiro/datos/evangelio.json tiene el día |
| Web pausada | Netlify → Usage & billing (créditos agotados) |

Las tareas programadas de GitHub se desactivan tras 60 días sin actividad en el repositorio y avisan por correo antes.

## Dominio

Registrado en WordPress.com el 04-03-2026. **Caduca el 04-03-2027**, tres semanas antes del Jueves Santo (25-03-2027).
La renovación automática está activada (16-12-2026; cargo previsto el 02-02-2027, 13 € más impuestos).
Antes de esa fecha, comprobar que la tarjeta sigue vigente.
No cancelar el plan de WordPress.com sin confirmar antes que dominio y DNS no dependen de él.

## Salud general, una vez al mes

- La portada muestra el Evangelio de hoy y el candado HTTPS.
- GitHub → Actions en verde; Issues sin avisos abiertos.
- Netlify → Usage: créditos restantes.
- Search Console: errores de cobertura.

## Webs anteriores

- WordPress (`misericordiaviveiro.wordpress.com`) y el blog (`misericordiaviveiro.blogspot.com`): no borrar.
- Copia: GitHub → Actions → «Copia de la web antigua» → ejecución → artefacto `copia-web-antigua`. **Caduca a los 90 días:
  descárgalo y guárdalo en Drive → Cofradía Misericordia → «Archivo histórico web».** Para la biblioteca completa, además: WordPress → Herramientas → Exportar.
- Redirecciones de las direcciones antiguas: `netlify.toml`.
- Museo Digital: partir de la copia, catalogando cada foto (año, acto, autor, autorización) con los campos de `datos/galeria.json`
  antes de publicarla.

## Google y Bing

Configurados el 16-12-2026: propiedad verificada en Search Console, sitemap leído (20 páginas) e importación en Bing.
Para repetirlo desde cero, sin tocar el DNS:

1. https://search.google.com/search-console → Añadir propiedad → **Prefijo de URL** → `https://misericordiaviveiro.com/`.
2. Elegir «Etiqueta HTML», copiar solo el valor de `content="…"` en `datos/sitio.json` → `verificacion.google`, publicar y pulsar Verificar.
3. Sitemaps → enviar `https://misericordiaviveiro.com/sitemap.xml`.
4. Bing: https://www.bing.com/webmasters → **Import from Google Search Console** (o su etiqueta en `verificacion.bing`).

## Historial de Git

Hay archivos antiguos, fuera de `main`, con datos de contacto antiguos
(rama `cmv3-fase-01-identidad` y pull requests cerrados #10 a #19). No se borran ramas ni se reescribe el historial.
`scripts/historico-revisado.txt` apunta, una por una, las versiones ya revisadas:

- cada línea acepta solo ese contenido exacto (huella SHA-1); cualquier archivo nuevo o modificado vuelve a fallar;
- no vale para nada de `main` ni para la comprobación de lo que se va a publicar;
- los secretos (claves, contraseñas) no se pueden apuntar: fallan siempre.

Si la auditoría vuelve a salir en rojo, es un hallazgo nuevo: hay que revisarlo, no añadirlo sin más. Las copias de los
pull requests antiguos siguen en GitHub; solo su soporte puede retirarlas.

## Cambiar la rama de producción en Netlify

Project configuration → Build & deploy → Continuous deployment → Branches and deploy contexts: **Production branch**
`produccion`, y en **Branch deploys** añadir `main` (si no, los pull requests hacia `main` dejan de tener vista previa).
