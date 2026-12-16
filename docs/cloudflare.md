# Cloudflare Pages frente a Netlify (estudio de diciembre de 2026)

## Comparación en el plan gratuito

| | Netlify (actual) | Cloudflare Pages |
|---|---|---|
| Tráfico y transferencia | Se descuentan de 300 créditos/mes: 20 por GB y 2 por cada 10.000 peticiones | Archivos estáticos sin límite ni cargo |
| Publicaciones | 15 créditos cada una, del mismo cupo | 500 al mes |
| Al agotar el cupo | Se pausan todas las webs hasta el mes siguiente | No se pueden compilar más versiones; la web sigue en línea |
| Límites de archivos | — | 20.000 archivos, 25 MiB cada uno (la web usa unos 270) |
| GitHub y nuestro generador | Funciona | Compatible (Node y Python) |
| Dominio `misericordiaviveiro.com` | Funciona con el DNS actual | El dominio raíz exige pasar los servidores DNS a Cloudflare |

Fuentes: developers.cloudflare.com/pages/platform/limits, developers.cloudflare.com/pages/configuration/custom-domains,
docs.netlify.com (credit-based pricing plans). Cloudflare recomienda «Workers static assets» para proyectos nuevos; las
peticiones de archivos estáticos también son gratuitas y los mismos `_headers` y `_redirects` sirven de base.

## Capacidad de Netlify (cálculo, no medición real)

Una página pesa unos 0,7 MB y 17 peticiones en la primera visita (medido en local, sin compresión): unos 0,017 créditos.
Con 300 créditos: **unas 17.000 páginas vistas al mes sin publicar nada**, y unas 12.000 si hay 6 publicaciones.
En Semana Santa puede no bastar. Las visitas reales se ven en Netlify → Usage & billing.

## Conclusión

Cloudflare es superior para aguantar picos sin coste. El único coste técnico es mover los servidores DNS de WordPress.com
a Cloudflare (el dominio sigue registrado y se renueva en WordPress.com). **No se ha cambiado nada.**

## Lo probado

En local con `wrangler pages dev` (16-12-2026): 271 archivos servidos idénticos, 21 redirecciones 301 correctas,
404 propia y cabeceras de seguridad. Falta probarlo en la red de Cloudflare (necesita una cuenta).

## Crear el entorno de prueba (sin tocar el dominio)

1. Crear una cuenta gratuita en dash.cloudflare.com.
2. Workers & Pages → Create → Pages → Connect to Git → `edgaarfdez/misericordia-viveiro`, rama de producción `main`.
3. Build command: `node scripts/paginas.mjs && python3 scripts/empaquetar.py _site && python3 scripts/cloudflare_archivos.py _site`.
   Output directory: `_site`. Variables: `NODE_VERSION=22`, `PYTHON_VERSION=3.12`.
4. Revisar la dirección `….pages.dev`. No añadir el dominio todavía.

## Antes de un posible cambio

Copiar todos los registros DNS actuales, redirigir `www` al dominio sin www, redirigir `netlify.app` y `pages.dev`, probar en
`pages.dev`, y conservar Netlify sin borrar para poder volver.
