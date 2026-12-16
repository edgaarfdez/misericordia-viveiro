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

## Escenarios de Semana Santa (cálculo con 0,5 MB y 17 peticiones por página vista)

| Páginas vistas al mes | Créditos en Netlify sin publicar nada (tiene 300) | Netlify gratuito | Cloudflare gratuito |
|---|---|---|---|
| 10.000 | ~135 | Aguanta, con margen para ~10 publicaciones | Aguanta |
| 25.000 | ~340 | **Se pausa** | Aguanta |
| 50.000 | ~680 | **Se pausa** | Aguanta |
| 100.000 | ~1.350 | **Se pausa** | Aguanta |

Las visitas que repiten gastan menos (imágenes y fuentes en caché). Sustituye a la estimación de capacidad de más arriba.
Plan de emergencia sin mover los servidores DNS: GitHub Pages ya tiene la web al día (límite orientativo 100 GB/mes, unas
200.000 páginas vistas); exigiría cambiar los registros A y `www` en WordPress.com, y allí se pierden las redirecciones 301 y
las cabeceras. No aplicar sin autorización.

## Conclusión

Cloudflare es superior para aguantar picos sin coste. El único coste técnico es mover los servidores DNS de WordPress.com
a Cloudflare (el dominio sigue registrado y se renueva en WordPress.com). **No se ha cambiado nada.**

## Lo probado

En local con `wrangler pages dev` (16-12-2026): 271 archivos servidos idénticos, 21 redirecciones 301 correctas,
404 propia y cabeceras de seguridad. Falta probarlo en la red de Cloudflare (necesita una cuenta).

## Crear el entorno de prueba (sin tocar el dominio)

1. Crear una cuenta gratuita en dash.cloudflare.com.
2. Workers & Pages → Create → **Import a repository** → `edgaarfdez/misericordia-viveiro`, rama `produccion`.
   El nombre, la compilación y la carpeta están en `wrangler.jsonc`; dejar el comando de despliegue propuesto (`npx wrangler deploy`).
3. Revisar la dirección `….workers.dev`. No añadir el dominio todavía.

## Antes de un posible cambio

Copiar todos los registros DNS actuales, redirigir `www` al dominio sin www, redirigir `netlify.app` y `workers.dev`, probar en
`workers.dev`, y conservar Netlify sin borrar para poder volver.
