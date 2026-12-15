# Guía de migración a Netlify (preparada, no ejecutada)

Estado: **preparada**. No se ha migrado nada, no se ha cambiado el DNS y **GitHub Pages sigue activo**.
Las operaciones manuales están en `docs/netlify/OPERACIONES-MANUALES.md`. La configuración ya está en `netlify.toml`.

## 1. Datos del despliegue

| Concepto | Valor |
|---|---|
| Comando de compilación | `node scripts/paginas.mjs && python3 scripts/empaquetar.py _site` |
| Directorio de publicación | `_site` |
| Versiones de entorno | Node 22, Python 3.12 (`NODE_VERSION`, `PYTHON_VERSION` en `netlify.toml`) |
| Configuración | `netlify.toml` (raíz; sin efecto hasta conectar Netlify) |
| Página 404 | `404.html` del paquete; Netlify la sirve automáticamente |
| Rutas ES/GL | `/` (castellano) y `/gl/` (gallego), con las mismas rutas internas. Netlify no necesita reglas: son carpetas reales |
| HTTPS | Certificado automático de Netlify (Let's Encrypt). Activar «Force HTTPS» tras la primera verificación |
| Cabeceras | Las de `netlify.toml.propuesta`. La CSP estricta ya va en `<meta>` de cada página |

## 2. Evangelio diario y despliegues

Netlify **no programa compilaciones** por sí mismo. El Evangelio se actualiza en GitHub Actions
(`publicar.yml`, tarea «Evangelio»), y eso debe disparar un despliegue en Netlify:

1. Crear en Netlify un **build hook** (Site configuration → Build & deploy → Build hooks).
2. Guardar la URL del hook como secreto de GitHub (`NETLIFY_BUILD_HOOK`), nunca en el repositorio.
3. Tras cada commit automático del Evangelio, la tarea hace `curl -X POST -d '{}' "$NETLIFY_BUILD_HOOK"`.
4. Comprobar en Netlify que cada día aparece «Deploy triggered by build hook».

Sin este paso, el Evangelio se actualizaría en GitHub pero Netlify seguiría sirviendo la versión anterior.
Este punto es de los que hay que verificar en el primer ciclo de prueba, no darlo por supuesto.

## 3. Despliegue y verificación

1. Conectar el repositorio en Netlify **sin** cambiar el dominio. Se obtiene una URL `*.netlify.app`.
2. Dejar que compile y revisar el registro de compilación (debe producir las mismas páginas que GitHub Pages).
3. Comparar el paquete servido con el paquete aprobado:
   `python3 scripts/verificar_publicacion.py --url <URL_netlify> --commit <sha> --sha256 <huella del Evangelio>`.
4. Ejecutar las pruebas públicas contra la URL de Netlify: `python3 scripts/pruebas_seguridad.py --publica <URL>` y el resto de comprobaciones de `publicar.yml`.
5. Solo entonces, decidir el cambio de DNS (encargo aparte).

## 4. Procedimiento de migración (encargo aparte)

1. Congelar cambios en `main` durante la ventana de migración.
2. Verificar el despliegue de prueba (punto 3).
3. Añadir el dominio personalizado en Netlify y apuntar el DNS (la propia Netlify indica los registros).
4. Esperar la emisión del certificado y activar «Force HTTPS».
5. Comprobar la web real por el dominio.
6. **No desactivar GitHub Pages** hasta confirmar varios días de funcionamiento estable en Netlify.

## 5. Recuperación de la versión anterior

- **En Netlify:** cada despliegue queda registrado. «Publish deploy» en un despliegue anterior restaura la versión en segundos.
- **En GitHub:** cualquier commit publicado puede reconstruirse; `version.json` identifica el commit y la huella exacta.
- **Mientras GitHub Pages siga activo**, sirve de respaldo: basta con apuntar el DNS de nuevo.

## 6. Límites conocidos

- El Evangelio diario supone una compilación nueva al día. Antes de migrar, revisar en Netlify los límites de compilaciones de la cuenta.
- Las pruebas que dependen de YouTube solo informan: YouTube puede rechazar la conexión desde algunos entornos.
