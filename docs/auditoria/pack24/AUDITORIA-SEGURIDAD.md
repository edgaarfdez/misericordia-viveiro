# Auditoría de seguridad y privacidad — Pack 24

Complementa `docs/seguridad.md` (qué protege la web y cómo) y `docs/revision-juridica.md` (cuestiones legales). No se
ha atacado la web publicada ni ningún servicio externo: todo se ha probado en local, sobre copias del paquete.

## 1. Resultado

| Control | Resultado | Cómo se comprobó |
|---|---|---|
| CSP estricta (`script-src` y `style-src` solo con huellas, Trusted Types, sin `unsafe-*`) | Correcta en las 69 páginas | `pruebas_seguridad.py --estatico` |
| XSS con datos y direcciones manipuladas, sumideros DOM, Trusted Types aplicadas | Sin fallos | `pruebas_seguridad.py --navegador` (en la copia de la web) |
| Importación de partidas del Manager | Sin fallos | CAR-G01–G03, CMG-OPC: JSON sin revivir, claves exactas, `<img onerror>` y `__proto__` rechazados sin ejecutar nada |
| Guardado de partidas leído al arrancar | Corregido en el pack 2.0 | Las ranuras se validan al leerlas; si no cuadran, se trata como guardado dañado |
| Contenido del blog antiguo | Se publica como texto (`textContent` / escapado en la generación) | Pruebas de seguridad en navegador y generación (`esc()`) |
| Parámetros de URL | Ninguno se inserta como HTML | Pruebas de direcciones manipuladas |
| Dependencias de la web | Ninguna (cero librerías de terceros en lo publicado) | Inventario |
| Dependencias de las pruebas | `axe-core 4.14.1` (npm audit: 0 vulnerabilidades) y Playwright, greenlet, pyee, typing-extensions y Pillow con versión y huella sha256 fijadas | `npm audit`, `scripts/requisitos-pruebas.txt` |
| GitHub Actions | `permissions: {}` global, permisos por trabajo, acciones fijadas por SHA, `persist-credentials: false`, sin `pull_request_target`, sin `secrets.`, sin `${{ }}` dentro de `run:` | `pruebas_seguridad.py --repositorio` (parte de tareas) |
| Secretos en el árbol y en todo el historial | Ninguno | Patrones de AWS, Google, Slack, JWT, claves privadas, credenciales en URL y asignadas |
| Metadatos de fotos (GPS, cámara) | Ninguna foto con GPS en el historial | `--repositorio` y `--estatico` |
| Datos personales en PDF publicados | Solo los correos y el teléfono oficiales | `pdftotext` de las 13 versiones de PDF del historial |

## 2. Hallazgos que bloquean la publicación automática (necesitan decisión)

La tarea «Publicar web» falla en todos los PR desde el #9 y en `main` desde el 7-12. Dos causas eran fallos de las
pruebas y se han corregido (INC-P24-002 y 004). Las restantes están en **listas de excepciones de seguridad**, que no
se han tocado en este pack porque cambiarlas es una decisión de quien responde de la seguridad:

1. **Dominio del blog antiguo** (`misericordiaviveiro.blogspot.com`), enlazado como fuente de cada noticia del archivo
   (912 enlaces). Es el blog propio de la Cofradía. Propuesta: añadirlo a `DOMINIOS_ENLACE` de `scripts/pruebas_seguridad.py`
   **mientras el blog exista**. Si se cierra, no borrarlo (riesgo de que otro registre el subdominio) o cambiar antes
   los enlaces por texto (INC-P24-012).
2. **PDF publicados** (`documentos/*.pdf`, 7 archivos). Propuesta: añadir `pdf` a `EXTENSIONES` solo para la carpeta
   `documentos/`, que ya limpia `scripts/documentos.py` (metadatos y datos personales).
3. **Historial**: los bytes de los PDF dan cientos de falsos «teléfonos» (tablas de referencias, coordenadas). Propuesta:
   en los PDF, revisar el texto extraído (`pdftotext`, paquete `poppler-utils` en Ubuntu) en lugar de los bytes. El
   texto real de todas las versiones está limpio.
4. **Historial**: el teléfono particular de INC-P24-003 y el correo público de la Xunta de Cofradías en
   `docs/investigacion.md`. Opciones: (a) reescribir el historial de las ramas no publicadas (prohibido sin
   autorización; afectaría a todos los PR abiertos), (b) fusionar los PR con «Squash and merge», para que `main` no
   herede esos commits, y borrar las ramas después, o (c) registrar una excepción documentada, solo para el historial.

Al aprobarse estos cambios, la tarea de GitHub volverá a pasar y ejecutará por primera vez las pruebas en Firefox y
WebKit de toda la cadena de PR.

## 3. Cambio hecho en un control de seguridad (revísalo)

`scripts/pruebas_seguridad.py`: la revisión del historial ya no marca como fallo los correos que figuran en
`datos/sitio.json → secretaria.correos`. Son los dos correos oficiales que la web publica a propósito y que CON-02 exige.
Si en el futuro se añade ahí un correo, dejará de avisarse también en el historial.

## 4. Privacidad: lo técnico frente a lo publicado

| Qué | En la web | ¿Lo dice el aviso legal? |
|---|---|---|
| Cookies propias | Ninguna | Sí |
| `localStorage` del Trivial (`misericordia-trivial-v1`) | Solo si se activa «Guardar mis récords»; sin nombres | Sí |
| `localStorage` del Manager (`misericordia-manager-v2`; lectura de `…-v1`) | Solo si se pulsa «Guardar» o se activa el autoguardado | Sí (actualizado en este pack a tres ranuras y migración) |
| `sessionStorage`, IndexedDB | No se usan | — |
| YouTube (youtube-nocookie) | Se carga al abrir Inicio | Sí. Si hace falta consentimiento previo es una cuestión jurídica (INC-P24-013) |
| Mapas | Plano propio, sin servicio de mapas; Google Maps solo como enlace | Sí |
| GitHub Pages | Registros técnicos del servidor | Sí |
| Formularios | PDF para imprimir; la web no recoge datos | Sí |

**No se puede dar por resuelto el cumplimiento legal**: faltan el NIF, la decisión sobre el marco de protección de
datos y la revisión jurídica de los formularios (`docs/revision-juridica.md`). El almacenamiento local no está exento
por sí mismo: aquí se usa solo a petición expresa de la persona, pero la valoración corresponde a quien haga la
revisión jurídica.

## 5. Recomendaciones

- Activar «Keep my email addresses private» en GitHub para los commits del responsable (aviso del escáner).
- Mantener las versiones fijadas de las acciones y dependencias; revisarlas cada trimestre (ver manual).
- No añadir servicios externos nuevos sin revisar su dominio, su privacidad y el aviso legal.
