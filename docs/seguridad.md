# Revisión de seguridad

Revisión del 6 de diciembre de 2026 (punto 37 de la auditoría) sobre el repositorio completo. Solo se recogen hallazgos comprobados, con su archivo y evidencia.

## Resultado

No se ha encontrado ninguna vulnerabilidad explotable. Se han aplicado varias medidas de refuerzo.

| # | Qué se revisó | Evidencia | Resultado |
|---|---|---|---|
| 1 | Secretos publicados (claves, tokens, contraseñas, cuentas bancarias) | Búsqueda en todo el repositorio, sin contar Biblia, imágenes y fuentes | No hay ninguno |
| 2 | Inserción de HTML con datos variables (`innerHTML`) | `plantilla.html`: noticias, galería, agenda, calles y calendario pasan siempre por `esc()`; el resto de `innerHTML` son textos fijos | Correcto |
| 3 | Evangelio, que llega de fuera (Vatican News) | La web lo pinta con `textContent`. Probado con una cita `<img src=x onerror=…>`: se muestra como texto y no se ejecuta | Correcto. **Refuerzo:** `scripts/evangelio.py` valida ahora formato y tamaño de liturgia, cita y texto antes de guardar (`validar()`) |
| 4 | Datos editables (`datos/sitio.json`) | Redes y mapa iban directos a `href` | **Refuerzo:** `scripts/paginas.mjs` rechaza enlaces que no sean `https://` y teléfonos que no sean solo cifras |
| 5 | Manejadores `onerror` escritos en el HTML | 6 en `plantilla.html` | **Cambiado** por `data-fallo` y un único manejador, para poder aplicar una CSP estricta |
| 6 | Política de seguridad del contenido (CSP) | No había | **Añadida** en `<meta http-equiv>`. Solo se ejecutan los scripts de la propia página, identificados por su huella sha256 calculada al generar, y los de YouTube. Marcos permitidos: solo YouTube. Sin formularios ni plugins |
| 7 | Permisos de las tareas de GitHub | `.github/workflows/publicar.yml`: `permissions: {}` global; `contents: write` solo en el trabajo del Evangelio, `pages: write` e `id-token: write` solo en el despliegue, `issues: write` solo en el aviso | Correcto |
| 8 | Acciones de terceros en las tareas | `actions/checkout@v4` y `actions/setup-python@v5`, por etiqueta | **Refuerzo:** `checkout` queda fijada por commit (v4.4.0). `setup-python` se ha quitado porque el script solo usa la biblioteca estándar |
| 9 | Dependencias | La web no carga ninguna librería. Los scripts de generación usan Node y Python estándar; `imagenes.py` usa Pillow, solo en local | Nada innecesario |
| 10 | Enlaces externos | Ninguno abre pestaña nueva (`target="_blank"`), así que no hay riesgo de que la página abierta controle la nuestra (*tabnabbing*) | Correcto |
| 11 | Servicios de terceros | YouTube (modo de privacidad mejorada), solo en Inicio. Las fuentes ya están alojadas en la web | Correcto |

## Lo que no se puede aplicar en GitHub Pages

GitHub Pages no permite cabeceras HTTP propias, y una etiqueta `<meta>` no las sustituye todas:

- **Protección contra la inserción de la web en marcos ajenos** (`frame-ancestors`, `X-Frame-Options`): solo funciona como cabecera. La web no tiene formularios ni inicio de sesión, así que el riesgo es bajo.
- **HSTS**: GitHub sirve `github.io` por HTTPS. Con dominio propio, hay que activar «Enforce HTTPS» en Settings → Pages.
- **Avisos de infracciones de la CSP** (`report-uri`): no funcionan en `<meta>`.

## Observación fuera del repositorio

La solicitud de inscripción en PDF del blog antiguo publica el número de cuenta bancaria de la Cofradía. Es decisión de la Cofradía; la web nueva no lo incluye.

## Si se cambia el código

- Cualquier dato nuevo que se pinte con `innerHTML` debe pasar por `esc()`.
- Los scripts escritos dentro de la página se autorizan solos al generar (por su huella). Un script nuevo de otro sitio hay que añadirlo a `script-src` en `scripts/paginas.mjs`.
