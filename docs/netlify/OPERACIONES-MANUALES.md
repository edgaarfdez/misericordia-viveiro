# Operaciones manuales para Netlify y DNS

Documento único. Todo lo que hay que hacer a mano, en orden. Lo demás ya está preparado en el repositorio.
GitHub Pages sigue activo hasta que se decida lo contrario: no desactivarlo.

## Qué ya está preparado en el repositorio

- `netlify.toml` en la raíz: comando de compilación, carpeta `_site`, versiones de Node y Python, cabeceras.
  No tiene efecto hasta conectar el repositorio en Netlify.
- GitHub no contiene ningún secreto ni llamada a Netlify: la integración de Netlify compila al recibir cada
  `push` a `main`, también el commit diario del Evangelio.
- `scripts/pruebas_netlify.py`: comprueba la configuración y el paquete.

## 1. Crear el sitio en Netlify (panel de Netlify)

1. Entrar en Netlify con la cuenta de la Cofradía y elegir **Add new site → Import an existing project**.
2. Elegir GitHub y el repositorio `edgaarfdez/misericordia-viveiro`, rama **main**.
3. Netlify leerá `netlify.toml`. Comprobar que muestra:
   - Build command: `node scripts/paginas.mjs && python3 scripts/empaquetar.py _site`
   - Publish directory: `_site`
4. Pulsar **Deploy**. Se obtiene una URL `*.netlify.app`. **No añadir todavía el dominio propio.**
5. Revisar el registro de compilación: debe terminar sin errores.

## 2. Verificar el despliegue de prueba (en tu equipo, con la URL de Netlify)

```
python3 scripts/pruebas_seguridad.py --publica https://NOMBRE.netlify.app/
```

Y revisar en el navegador: portada, Procesión, Galería, Aviso legal y la versión gallega (`/gl/`).

## 3. Despliegue automático del Evangelio (panel de Netlify)

1. En Netlify: **Site configuration → Build & deploy → Continuous deployment**. Comprobar que la rama de producción es **main** y que los despliegues se activan con cada push.
2. Tras la primera actualización automática del Evangelio, comprobar en **Deploys** que aparece un despliegue
   nuevo con el commit «Evangelio del día…».
3. Si no aparece, **no** crear ningún secreto en GitHub: avisar y revisar la integración con GitHub en Netlify.

## 4. Forzar HTTPS (panel de Netlify)

1. Cuando el sitio de prueba esté verificado: **Domain management → HTTPS → Force HTTPS** (activar).

## 5. Dominio propio y DNS (solo en el encargo de migración)

Estas acciones cambian la web en directo. Hacerlas en una ventana acordada, con GitHub Pages activo.

1. En Netlify: **Domain management → Add a domain → misericordiaviveiro.com** (y `www`, si se usa).
2. Netlify indicará los registros. En el panel DNS del proveedor del dominio:
   - Registro **A** del dominio raíz hacia la IP que indique Netlify.
   - Registro **CNAME** de `www` hacia el subdominio `*.netlify.app` del sitio.
   - Usar exactamente los valores que muestre Netlify, no estos ejemplos.
3. Esperar la propagación (puede tardar horas). Comprobar el certificado en Netlify.
4. Activar **Force HTTPS** para el dominio propio.
5. Comprobar la web real en `https://misericordiaviveiro.com/` y `/gl/`.
6. **No desactivar GitHub Pages** hasta confirmar varios días de funcionamiento estable en Netlify.

## 6. Vuelta atrás

- En Netlify: en **Deploys**, abrir un despliegue anterior y pulsar **Publish deploy**.
- En DNS: volver a apuntar los registros a GitHub Pages (valores que indique GitHub en la configuración de Pages).

## 7. Datos que faltan para completar la web

- Datos identificativos y fiscales (NIF, responsable). Pendientes de recibir.
- Autor y autorización de la fotografía de portada. Pendiente de confirmar. Mientras tanto, no tiene atribución.
