> **Documento histórico:** la migración a Netlify ya está hecha. El procedimiento vigente es `docs/mantenimiento.md`.

# Guía paso a paso: lanzamiento de la web en Netlify

Esta guía es para hacerla tú, sin conocimientos técnicos. Cada paso dice dónde pulsar, qué escribir y cómo comprobar que ha salido bien.
**GitHub Pages sigue activo como respaldo.** No lo apagues en ningún momento.

Antes de empezar necesitas: acceso a tu cuenta de GitHub, la cuenta de Netlify de la Cofradía y el acceso al panel donde se gestiona el dominio misericordiaviveiro.com (el proveedor donde lo compraste).

---

## Parte 1. Crear el sitio en Netlify (≈ 15 minutos)

1. Abre **https://app.netlify.com** e inicia sesión.
2. Pulsa **Add new project** → **Import an existing project**.
3. Pulsa **Deploy with GitHub** y autoriza a Netlify si te lo pide.
4. Busca y elige el repositorio **edgaarfdez/misericordia-viveiro**.
5. En la pantalla de configuración comprueba que aparecen estos valores (no los cambies):
   - **Branch to deploy:** `main`
   - **Build command:** `node scripts/paginas.mjs && python3 scripts/empaquetar.py _site`
   - **Publish directory:** `_site`
6. Pulsa **Deploy misericordia-viveiro** (o **Deploy site**).
7. Espera a que el estado pase a **Published** (suele tardar 1–3 minutos).
8. Anota la dirección que aparece arriba, de la forma `https://algo.netlify.app`. La usaremos para comprobar.

**Comprobación:** abre esa dirección en el móvil y en el ordenador. Deben verse la portada, la procesión, la galería y el aviso legal, en castellano y en gallego (`/gl/`).

Si el estado aparece como **Failed**, pulsa el despliegue fallido, copia el texto rojo y envíamelo.

---

## Parte 2. Forzar HTTPS en la dirección de prueba

1. En Netlify, entra en tu sitio → **Domain management**.
2. Pulsa **Options** junto a tu dirección `*.netlify.app`.
3. Activa **Force HTTPS** si no está activo.

---

## Parte 3. Comprobar que el Evangelio diario publica en Netlify

Este punto **no está garantizado todavía**. Se verifica en el primer ciclo real.

1. En Netlify, entra en tu sitio → **Site configuration** → **Build & deploy** → **Continuous deployment**.
2. Comprueba que aparece **Branch to deploy: main** y que los despliegues se activan con cada cambio en la rama.
3. Espera a que se actualice el Evangelio. Se intenta varias veces al día, hacia las 23:17, 00:17, 06:47 y 12:47 (hora de Madrid, en invierno).
4. Entra en **Deploys** y comprueba que aparece un despliegue nuevo, con un texto que empieza por «Evangelio del día» o con la fecha de hoy.
5. Si **no aparece** ningún despliegue nuevo tras la primera actualización, **no hagas nada en GitHub**: avísame con el día y la hora.

---

## Parte 4. Conectar el dominio propio (el día del lanzamiento)

Hazlo **solo** cuando las Partes 1 a 3 estén comprobadas.

1. En Netlify, entra en tu sitio → **Domain management** → pulsa **Add a domain**.
2. Escribe `misericordiaviveiro.com` y confirma. Netlify te pedirá también `www.misericordiaviveiro.com`: añádelo.
3. Netlify te mostrará los registros DNS que hay que poner. **Copia exactamente lo que te muestre Netlify**: los valores de estos pasos son ejemplos.
4. Entra en el panel de tu proveedor del dominio (donde lo compraste) → busca **Zona DNS** o **DNS records**.
5. Sustituye los registros que apuntan a GitHub Pages por los que indica Netlify:
   - Registro **A** para el dominio sin `www` → la IP que muestre Netlify.
   - Registro **CNAME** para `www` → la dirección `*.netlify.app` que muestre Netlify.
6. Guarda los cambios. **No borres nada que no sea de la web** (correo, por ejemplo).
7. Vuelve a Netlify → **Domain management** y pulsa **Verify DNS configuration**. Puede tardar entre unos minutos y unas horas.
8. Cuando Netlify muestre el dominio como verificado, espera a que emita el certificado HTTPS (aparece como **Certificate provisioned**).
9. Activa **Force HTTPS** para el dominio propio (en el mismo menú).

**Comprobación:** abre `https://misericordiaviveiro.com` y `https://misericordiaviveiro.com/gl/`. Deben cargar la web con candado.

**Si algo falla:** no toques más registros. Vuelve a poner los valores anteriores de GitHub Pages y avísame.

---

## Parte 5. Volver atrás (si hace falta)

- **En Netlify:** entra en **Deploys**, abre un despliegue anterior que funcionara y pulsa **Publish deploy**. Vuelve en segundos.
- **En el DNS:** vuelve a poner los registros de GitHub Pages (la configuración de Pages de GitHub te indica los valores).
- **No apagues GitHub Pages** hasta que la web en Netlify haya funcionado varios días sin problemas.

---

## Lo que solo puedes hacer tú

| Paso | Dónde | Cuándo |
|---|---|---|
| Crear el sitio en Netlify (Parte 1) | app.netlify.com | Hoy, antes de las 20:00 |
| Forzar HTTPS en la dirección de prueba (Parte 2) | Netlify | Tras la Parte 1 |
| Comprobar el primer Evangelio automático en Netlify (Parte 3) | Netlify | Tras la primera actualización |
| Cambiar los registros DNS (Parte 4) | Panel de tu proveedor del dominio | Solo el día del lanzamiento |
| Confirmar los datos identificativos y fiscales (NIF, responsable) | Cuando los tengas | Pendiente de recibirlos |

Yo no tengo acceso a tu cuenta de Netlify ni al panel del dominio, por eso estos pasos son tuyos.
