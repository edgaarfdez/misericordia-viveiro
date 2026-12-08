# Manual integral de mantenimiento de la web

Para quien tenga que mantener la web sin haber participado en su creación. La **parte A** son tareas habituales,
paso a paso. La **parte B** es para desarrolladores. Cuando un tema ya tiene su propio documento, aquí está el resumen y
el enlace: no se duplica.

Documentos de referencia: `LEEME.md` (qué se edita y dónde), `docs/guia-responsable.md` (tareas del responsable),
`docs/publicacion.md` (publicación y Evangelio), `docs/seguridad.md`, `docs/rendimiento.md`, `docs/pruebas.md`
(inventario de pruebas), `docs/archivo-historico.md`, `docs/documentacion-oficial.md`, `docs/juegos/*`,
`docs/revision-juridica.md` y `docs/verificacion-datos.md`.

---

## Parte A. Tareas habituales

### A1. Cómo se hace cualquier cambio
1. Nunca directamente en `main`: crea una rama (`git switch -c cambio-breve`).
2. Edita los **datos** (`datos/*.json`) o la **plantilla** (`plantilla.html`), nunca las páginas generadas.
3. `node scripts/paginas.mjs` regenera las 69 páginas y `python3 scripts/comprobar.py` lo comprueba.
4. Sube la rama y abre un PR. GitHub ejecuta las pruebas. Fusiona solo con autorización.
Desde el móvil, sin ordenador: `docs/guia-responsable.md` §0.

### A2. Publicar una noticia
`datos/noticias.json` (ejemplo y campos en `docs/guia-responsable.md` §1). Fotos en `img/` y después
`python3 scripts/imagenes.py`. Texto en castellano y gallego.

### A3. Añadir fotografías
1. Copia la foto original a `img/` o `img/galeria/` (no se recorta ni se deforma, menos aún las de los Titulares).
2. `python3 scripts/imagenes.py` crea las versiones WebP y quita los metadatos (incluido GPS).
3. Si es de la galería, añádela a `datos/galeria.json` con su `alt`, título y **autor**.
4. `python3 scripts/inventario_derechos.py` crea su ficha en `datos/derechos.json`. Revisa el **estado** de la autorización.
5. Sin ordenador: tarea «Fotos» de GitHub Actions (`docs/guia-responsable.md` §3).

### A4. Actualizar contenidos, horarios, agenda y calendario
`datos/sitio.json` (contacto, secretaría, procesión, agenda). Las fechas litúrgicas se calculan solas. Calendario:
`docs/guia-responsable.md` §12. Un dato sin confirmar se marca como pendiente (`docs/verificacion-datos.md`).

### A5. Archivo histórico
`datos/archivo/AAAA.json`, generado a partir del blog antiguo (`docs/archivo-historico.md`). El texto se publica como
texto: nunca HTML del blog. **No borres el blog antiguo** mientras el archivo lo enlace (INC-P24-012).

### A6. Traducciones
Cada texto visible tiene castellano (`es`) y gallego (`gl`). Las pruebas avisan si falta uno. Los juegos tienen los
suyos en `secciones/juegos/*-textos*.js` (CAR-D05 exige las mismas claves en los dos idiomas).

### A7. Evangelio diario
Automático cada noche (`docs/publicacion.md`). Si un día no aparece, la web muestra el último disponible **con su
fecha real** y un aviso; nunca lo presenta como el de hoy. Si Vatican News falla, se conserva lo anterior. No cambiar
la traducción bíblica (Torres Amat, dominio público) sin revisar los derechos de la nueva.

### A8. Juegos
- **Trivial**: preguntas en `datos/juegos/preguntas.json`. Solo se publican las `verificada`, con fuente y enlace
  (`docs/juegos/manual-preguntas.md`).
- **Cofradía Manager**: datos en `datos/juegos/manager/` y `datos/juegos/manager-carrera/`
  (`docs/juegos/manual-manager.md`). Lo simulado nunca se presenta como información de la Cofradía.
- Tras cambiar datos del Manager: `node scripts/pruebas_carrera.mjs` y `node scripts/fuzz_carrera.mjs` (≈12 min).

### A9. Registro de autorizaciones y derechos
`datos/derechos.json` (público y mínimo) y `FUENTES-Y-DERECHOS.md`. Los documentos firmados van **fuera** del
repositorio; aquí solo su referencia opaca (`AUT-2027-001`).

### A10. Copias de seguridad
`python3 scripts/copia_seguridad.py crear` cada mes y antes de cada publicación importante; `verificar` cada copia;
simulacro cada 6 meses (`COPIAS-Y-RECUPERACION.md`).

### A11. Errores frecuentes
| Síntoma | Causa habitual | Qué hacer |
|---|---|---|
| La tarea de GitHub falla en «Seguridad del paquete» con «enlace a dominio no revisado» | Un enlace nuevo a un sitio externo | Revisar el sitio y, si es de confianza, añadirlo a `DOMINIOS_ENLACE` en `scripts/pruebas_seguridad.py` (cambio de seguridad: con aprobación) |
| Falla «Pruebas del Evangelio» | Ver el log; nunca desactivar la prueba | `python3 scripts/pruebas_evangelio.py` en local |
| Una página no cambia tras editar | No se regeneró | `node scripts/paginas.mjs` |
| La web muestra «Último evangelio disponible» | La tarea nocturna no se ejecutó | Actions → Publicar web → Run workflow |
| Prueba visual (VIS) falla | Un cambio de diseño | Revisar las capturas del artefacto de la tarea |

## Parte B. Documentación técnica

### B1. Arquitectura
Web estática. `scripts/paginas.mjs` combina `plantilla.html`, `secciones/` y `datos/` y genera cada página en
castellano (raíz) y gallego (`gl/`). Sin dependencias en la web publicada. CSP estricta: los scripts y estilos van en
línea con huella sha256 (no se puede cargar JavaScript de otro archivo); los datos grandes se piden con `fetch` al
mismo origen. Los juegos solo se cargan en sus páginas.

### B2. Organización del repositorio
`datos/` contenidos · `secciones/` HTML, CSS y JS de secciones y juegos · `img/` fotos (y `img/v/` versiones) ·
`documentos/` PDF · `fuentes/` tipografías · `scripts/` generación, pruebas y herramientas · `docs/` documentación ·
`.github/workflows/` tareas.

### B3. Publicación y ramas
`main` es lo publicado. Cada cambio en su rama y PR; la tarea «Publicar web» genera, comprueba (bloqueante), publica en
Pages y verifica la web pública (`docs/publicacion.md`). Hay PR encadenados (cada uno sobre el anterior): se fusionan
en orden. Ninguna tarea publica desde un PR.

### B4. Pruebas
`docs/pruebas.md` tiene el inventario completo. Resumen:
- `python3 scripts/comprobar.py`: generación, datos, enlaces, presupuestos de peso y suites (`--sin-navegador` rápido).
- `python3 scripts/pruebas_navegador.py [--solo REGEX]`: navegador real (Chromium; en Actions también Firefox y WebKit).
- `node scripts/pruebas_juegos.mjs`, `pruebas_manager.mjs`, `pruebas_carrera.mjs`, `fuzz_carrera.mjs`.
- `python3 scripts/pruebas_evangelio.py`, `pruebas_seguridad.py`, `mutaciones_pruebas.py` y `mutaciones_seguridad.py`.
Una prueba no se borra porque falle. Si es incorrecta, se corrige y se explica el motivo en el commit.

### B5. Seguridad
`docs/seguridad.md`. Reglas: nada de `innerHTML` con datos, ningún script externo, acciones fijadas por SHA, permisos
mínimos, ningún secreto en el repositorio. Las listas de excepciones de `pruebas_seguridad.py` solo cambian con
aprobación.

### B6. Actualizar dependencias (cada trimestre)
- Acciones de GitHub: cambiar el SHA por el de la versión nueva (comprobado en el repositorio de la acción) y su comentario.
- `scripts/requisitos-pruebas.txt`: versión y huellas sha256 de PyPI.
- `scripts/accesibilidad/package.json`: versión exacta de axe-core y `npm install` para el `package-lock.json`.
- Tras cualquier cambio: todas las pruebas y las mutaciones.

### B7. Protocolo ante incidentes
1. **Contener**: si la web muestra algo indebido, revertir el último commit de `main` (`docs/guia-responsable.md` §7) o
   desactivar Pages temporalmente.
2. **Evaluar**: qué se expuso, desde cuándo y a quién (logs de Actions, historial de Git).
3. **Credenciales**: si se filtró un token o una contraseña, revocarlo en el servicio y crear otro. Nunca copiarlo
   en un informe ni en un issue.
4. **Datos personales**: avisar a la Junta; puede haber obligación de notificación (revisión jurídica).
5. **Corregir** en una rama, con una prueba que lo detecte, y publicar con autorización.
6. **Registrar** lo ocurrido (fecha, alcance, medidas) en la documentación privada de la Cofradía.
