# Migración de misericordiaviveiro.com — preparación

Estado: **preparada, no ejecutada**. No se ha cambiado ningún DNS, WordPress sigue activo y GitHub Pages sigue activo.

## 1. Situación comprobada (16-12-2026)

| Elemento | Estado |
|---|---|
| `https://misericordiaviveiro.com/` | Sirve el WordPress antiguo (la URL final es `misericordiaviveiro.wordpress.com`). Las rutas de la web nueva devuelven 404 en ese dominio. |
| `https://edgaarfdez.github.io/misericordia-viveiro/` | Web nueva, correcta, con descarga del formulario y la publicación del 16-12 verificada. |
| WordPress antiguo | 25 páginas en su sitemap (ver `docs/netlify/redirecciones.propuesta.toml`). |
| Netlify | Configuración preparada (`docs/netlify/`), no conectada. |
| DNS (NS, A, CNAME, MX, TXT) | **No verificado desde esta sesión**: las consultas DNS no devuelven respuesta. Hay que leer los registros en el panel del proveedor del dominio. |
| Correo del dominio | **Desconocido**: no hay registros MX visibles desde aquí. Antes de cambiar nada hay que copiar los registros MX, SPF, DKIM y DMARC. |

## 2. Infraestructura definitiva propuesta

**Netlify**, por estas razones: HTTPS automático, cabeceras propias (la web de GitHub Pages no permite cabeceras; aquí la CSP va en `<meta>`), redirecciones 301 en `netlify.toml`, y el historial de despliegues permite volver atrás en segundos. GitHub Pages se mantiene como respaldo hasta comprobar varios días de estabilidad.

## 3. Requisitos y cómo se cumplen

| Requisito | Cómo |
|---|---|
| Posicionamiento histórico | Redirecciones 301 de las 25 páginas antiguas (tabla de `redirecciones.propuesta.toml`). Confirmar las marcadas «revisar». |
| Redirecciones 301 | Propuesta lista; se activa copiándola a `netlify.toml` en el encargo. |
| Noticias, fotos y contenidos | Ya están en la web nueva (`noticias/`, `galeria/`, `noticias/archivo/`). Falta confirmar que las fotos de WordPress (`wp-content/uploads`) no tienen páginas propias indexadas. |
| HTTPS | Certificado Let's Encrypt automático en Netlify; «Force HTTPS» tras la primera verificación. |
| Con y sin www | Un dominio canónico (`https://misericordiaviveiro.com/`) y una redirección 301 de `www` al dominio sin www. |
| Correo | Los registros MX/SPF/DKIM/DMARC **no se tocan**: solo se cambian los registros web (A/AAAA/CNAME). |
| Sitemap y robots | `robots.txt` apunta todavía a `edgaarfdez.github.io`. Debe apuntar a `https://misericordiaviveiro.com/sitemap.xml` **en el momento del cambio de DNS**. |
| SEO | Canonical y `og:url` deben usar el dominio definitivo; Google Search Console: añadir la propiedad y enviar el sitemap tras la migración. |
| Reversibilidad | Volver a apuntar el DNS a GitHub Pages (sigue activo) o publicar un despliegue anterior en Netlify. |
| Sin interrupciones | Se baja el TTL de los registros web a 300 s un día antes; el cambio se hace con el correo intacto; se verifica desde el móvil y el ordenador. |

## 4. Secuencia de la migración (encargo aparte, con su confirmación)

1. Copiar y guardar los registros DNS actuales (todos, incluido correo).
2. Bajar el TTL a 300 s y esperar al menos un TTL antiguo.
3. Conectar el repositorio en Netlify sin tocar DNS; comprobar la URL `*.netlify.app` (pruebas públicas y `verificar_publicacion.py`).
4. Activar `netlify.toml` con las redirecciones y la canonical; verificar las 25 redirecciones con su código 301.
5. Añadir el dominio en Netlify; cambiar solo los registros web; esperar el certificado; activar «Force HTTPS».
6. Verificar `https://misericordiaviveiro.com/`, `www.` y `/gl/` desde ordenador y móvil; correo enviado y recibido.
7. Enviar el sitemap a Search Console.
8. Mantener GitHub Pages y WordPress durante varios días; desactivar WordPress solo después.

## 5. Decisiones que necesita la Cofradía

- Confirmar las redirecciones marcadas «revisar» en la tabla propuesta (`ventajas`, `titulares`, `bandas`, `videos`).
- Confirmar qué se hace con los artículos individuales de WordPress, si los hay: el sitemap del WordPress solo lista páginas, no entradas. Hace falta una exportación del WordPress (Herramientas → Exportar) para comprobar si hay URLs de entradas que redirigir.
- Facilitar el panel del proveedor del dominio y la lista de registros DNS, incluido el correo.

## 6. Lo que no he podido comprobar desde esta sesión

- Los registros DNS del dominio y el proveedor del correo.
- Las entradas individuales de WordPress (solo sitemap de páginas).
- La reputación SEO y los enlaces entrantes actuales (requiere Search Console).
