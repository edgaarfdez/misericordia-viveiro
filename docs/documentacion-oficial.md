# Documentación oficial (`/documentacion/`)

Página con los Estatutos, el Reglamento de Régimen Interno, los formularios y las programaciones anuales en PDF.

## Cómo funciona

- **`datos/documentos.json`**: un registro por documento con título, descripción, fecha o versión, idioma del documento,
  número de páginas, estado (`vigente`, `consulta`, `historico`, `borrador`), texto del estado en castellano y gallego,
  nota opcional y `publicado`. El tamaño se calcula del archivo al generar.
- **`documentos/`**: los PDF. Solo se enlazan y se publican los que tienen `"publicado": true`
  (`scripts/paginas.mjs` y `scripts/empaquetar.py`). Las propuestas de formularios están en el repositorio para su
  revisión, pero no llegan a la web.
- La lista solo va en la propia página `/documentacion/` (como el archivo histórico): no pesa en las demás. Por eso los
  enlaces a ella hacen una carga normal.
- **DOC-02** (bloqueante) comprueba que cada documento está completo en los dos idiomas, que los PDF no llevan metadatos
  personales, JavaScript, campos rellenables ni adjuntos, que lo publicado está enlazado y que ninguna propuesta se enlaza
  ni entra en el paquete. **CON-02** comprueba que todos los botones usan el teléfono oficial, que no aparecen los
  teléfonos particulares de la circular y que solo aparecen los correos de la Cofradía.

## Rehacer los PDF

Originales (fuera del repositorio): `estatutos.doc`, `reglamento.doc` y `circular-2026.pdf` en una carpeta, y

    python3 scripts/documentos.py originales CARPETA   # convierte, recorta la circular a la página 2 y borra metadatos
    python3 scripts/formularios.py                     # propuestas de formularios (marca «PROPUESTA · NO OFICIAL»)
    python3 scripts/documentos.py revisar              # metadatos, contenido activo y datos personales en el texto

Necesita LibreOffice, `pikepdf`, `pypdf`, `reportlab` y las fuentes DejaVu. No hace falta en GitHub Actions: los PDF ya
están en el repositorio.

## Tareas habituales

- **Aprobar un formulario**: `python3 scripts/formularios.py --oficial AAAA-MM-DD`; en `documentos.json`, `"publicado": true`,
  `"aprobado": "AAAA-MM-DD"`, `"estado": "vigente"` y `estado_txt` («Vigente» / «Vixente»). Luego `node scripts/paginas.mjs`.
  En Hermandad y Procesión aparecen solos los botones de descarga.
- **Programación de un año nuevo**: PDF a `documentos/programacion-anual-AAAA.pdf` (solo la programación, sin la carta si
  lleva cuenta o teléfonos particulares), pasar el del año anterior a `historico` y añadir la entrada.
- **Nuevo Reglamento**: sustituir el PDF y cambiar fecha, estado (`vigente`) y la nota.

Fuentes y decisiones de cada dato: `docs/verificacion-datos.md` y `datos/verificacion.json`. Revisión de los formularios
y contradicciones entre normas: `docs/revision-juridica.md`.
