# Seguridad de la web

La auditoría completa con evidencias, del 6 de diciembre de 2026, está en el informe de seguridad. Este documento recoge lo que hay que saber para mantener la web sin perder lo conseguido.

## Qué protege la web

| Capa | Qué hace | Dónde |
|---|---|---|
| CSP estricta | `default-src 'none'`: solo se carga lo que se lista. Los scripts y estilos de la propia página se autorizan por su huella sha256, calculada al generar, sin `'unsafe-inline'`. De YouTube solo se admiten `iframe_api` y `/s/player/`, y como marco `youtube-nocookie.com`. Sin formularios, plugins ni `<base>`. Además lleva `upgrade-insecure-requests` | `scripts/paginas.mjs` |
| Trusted Types | `require-trusted-types-for 'script'`: el navegador rechaza HTML o scripts creados a partir de texto que no pase por la política `web`. Todo `innerHTML` usa `html()`, y cada dato dentro va escapado con `esc()` | `plantilla.html` |
| Datos | El Evangelio externo se valida al recibirlo, y su texto sale siempre de la Biblia local. Fotos, vídeo y enlaces de `datos/*.json` se validan al generar y al comprobar | `scripts/evangelio.py`, `scripts/comprobar.py`, `scripts/paginas.mjs` |
| Paquete publicado | Solo lo público, con tipos de archivo permitidos y sin ocultos, enlaces simbólicos ni fuentes. `version.json` lleva la huella de cada archivo de texto | `scripts/empaquetar.py` |
| Verificación pública | Tras cada publicación se descarga cada página de la URL pública y se exige que sea idéntica byte a byte a la publicada | `scripts/verificar_publicacion.py` |
| GitHub Actions | Sin permisos por defecto y con permisos mínimos por trabajo. Acciones de `actions/*` fijadas por SHA, sin `${{ }}` en órdenes y sin token guardado en disco. El paquete se genera sin código de terceros; Playwright va en otro trabajo, con huellas fijadas | `.github/workflows/publicar.yml` |

## Pruebas de seguridad

```
python3 scripts/pruebas_seguridad.py --estatico _site    # CSP, URLs, sumideros de XSS, contenido mixto, metadatos de fotos
python3 scripts/pruebas_seguridad.py --repositorio       # tareas de GitHub y todas las referencias locales
python3 scripts/pruebas_seguridad.py --repositorio --solo-candidato  # HEAD y su historial completo
python3 scripts/pruebas_seguridad.py --navegador _site   # XSS con datos y direcciones manipuladas; CSP y Trusted Types activas
python3 scripts/mutaciones_seguridad.py                  # reintroduce 19 problemas y comprueba que se detectan
```

La publicación y las PR revisan el historial completo del commit candidato y bloquean ante detecciones. La tarea «Auditar referencias de Git» revisa todas las ramas y etiquetas descargadas en cada push, semanalmente y bajo demanda. Sus fallos requieren revisión aunque el candidato sea publicable. Las referencias internas de PR y las cachés de GitHub quedan fuera de esa descarga.

Las pruebas del paquete, del candidato y del navegador son **bloqueantes** en cada publicación. Además hay dos pruebas con red que **solo informan**:
- `--youtube`: el reproductor arranca con la CSP;
- `--publica URL`: qué cabeceras pone GitHub Pages y qué archivos sirve.

## Reglas al cambiar el código

- **Nada de `style="…"`**: usa una clase. El generador lo rechaza.
- **Nada de `onclick=`** ni otros manejadores en el HTML: usa `addEventListener`.
- Todo HTML generado con JavaScript va así: `elemento.innerHTML = html(\`…${esc(dato)}…\`)`. Para texto, mejor `textContent`.
- Un script o estilo nuevo escrito dentro de la página no necesita nada: el generador calcula su huella. **Un script de otro sitio** requiere añadirlo a `script-src` en `paginas.mjs` y a `CSP_EXACTA` en `pruebas_seguridad.py`: es una decisión de seguridad, no un trámite.
- Un enlace a un dominio externo nuevo requiere añadirlo a `DOMINIOS_ENLACE` en `pruebas_seguridad.py`.
- Las fotos nuevas pasan por `python3 scripts/imagenes.py`, que quita los metadatos. La prueba rechaza cualquier foto con EXIF, XMP o GPS.

## Lo que GitHub Pages no permite (sin cambiar de alojamiento)

GitHub Pages no admite cabeceras HTTP propias. Lo que solo funciona como cabecera **no se puede poner**; ponerlo en `<meta>` no tiene efecto:
- Protección frente a la inserción en marcos ajenos: `frame-ancestors`, `X-Frame-Options`.
- Informes de infracciones de la CSP: `report-uri`, `report-to`.
- `X-Content-Type-Options`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.
- HSTS con `includeSubDomains` y precarga: lo decide GitHub. Hoy envía `max-age=31556952` sin subdominios.

La web no tiene formularios, sesiones ni acciones que cambien nada, así que el riesgo de que otra página la incruste (*clickjacking*) es bajo. Sí permite que alguien la muestre dentro de una página propia.

## Si la web aparece modificada sin autorización

1. **Detectar.** La verificación pública de cada noche compara cada página servida con la publicada y abre un issue si no coinciden. También se puede lanzar a mano con Actions → Publicar web → Run workflow.
2. **Ver qué cambió**:
   - commits recientes de `main` (`git log`);
   - Settings → Pages: origen «GitHub Actions» y sin dominio desconocido;
   - Settings → Environments → github-pages: solo `main` puede publicar.
3. **Restaurar**: `git revert` de los commits no autorizados, subir a `main` y comprobar que la verificación pública sale en verde.
4. **Si la cuenta pudo estar comprometida**:
   - cambiar la contraseña y revisar la verificación en dos pasos;
   - cerrar sesiones abiertas (Settings → Sessions);
   - revisar tokens personales, claves SSH, aplicaciones autorizadas, *deploy keys*, *webhooks* y colaboradores;
   - revisar los cambios en `.github/workflows/`.
5. **Volver atrás de emergencia**: Settings → Pages → «Deploy from a branch» publica `main` tal cual, incluidas las páginas generadas.
