# Archivo histórico de noticias

La sección **Noticias** tiene dos partes que comparten diseño, menú y direcciones:

- **Noticias actuales** (`datos/noticias.json`): las que publica la web nueva, cada una con su página
  (`noticias/<id>/`). Son las únicas que salen en la portada.
- **Archivo histórico** (`datos/archivo/AAAA.json`): las publicaciones del blog antiguo
  (misericordiaviveiro.blogspot.com, 2009–2026), una página por año (`noticias/archivo/AAAA/`) y un índice
  con buscador (`noticias/archivo/`). Al final de Noticias hay un acceso al archivo con todos los años.

## Qué se publica y qué no

Cada entrada del blog se publica como **ficha documental**: fecha original, título original (y, si tenía
erratas evidentes, el título corregido con el original a la vista), un **resumen propio**, categorías, si era un
anuncio previo y el **enlace a la entrada original**. Cada ficha tiene dirección permanente
(`noticias/archivo/2010/#2010-02-solemne-bendicion-y-consagracion-de`).

No se publican:

- **El texto íntegro ni las fotografías del blog.** Las entradas están firmadas por personas concretas (las
  leídas, por un mismo autor; su nombre consta en el inventario privado) y las fotos no indican autor. Hace falta autorización de la Junta (y de los autores de
  las fotos) para reproducirlos. Cuando exista, ver «Publicar el texto completo».
- **Las fichas de fallecimientos de personas concretas ni las que nombran a alguien en un cese** (12 entradas):
  quedan «pendientes de revisión» en el archivo privado hasta que la Junta decida. La página de cada año dice
  cuántas faltan, sin dar títulos.

Las comprobaciones lo vigilan: **ARC-01** rechaza cualquier campo que no sea de ficha (texto, fotos), datos
personales (teléfonos, correos, DNI, cuentas), HTML o enlaces peligrosos y fechas que no sean la original.

## Por qué una página por año y no una por entrada

Cada página de la web lleva dentro todo su estilo y su código (unos 180 KB). Con 408 fichas y dos idiomas
serían 816 páginas y más de 120 MB, por encima del límite del paquete; además, una página por ficha de cinco
líneas no aporta nada. Las fichas de un año caben en una página de ~55 KB comprimida, que se lee y se navega
sin JavaScript. Si en el futuro se autoriza el texto completo de una entrada, esa entrada pasa a ser una
**noticia** con página propia (ver abajo) y su ficha enlaza con ella.

## Archivo privado (fuera del repositorio)

Lo que no es público vive en una carpeta fuera del repositorio (por defecto `../archivo-privado`; se cambia
con la variable `ARCHIVO_PRIVADO`). Los scripts se niegan a crearla dentro del repositorio.

| Archivo | Qué es |
|---|---|
| `inventario.json` | Todas las entradas descubiertas (las 420), con lo recuperado de cada una |
| `decisiones.json` | Decisiones manuales por entrada: tienen prioridad sobre las reglas automáticas |
| `inventario_documental.csv` | Inventario completo con estados de derechos, revisión, traducción y publicación |
| `informe_por_anios.md` | Tabla por años: descubiertas, recuperadas, revisadas, publicables, pendientes |
| `pendientes_revision.md` | Entradas retenidas y por qué |
| `inventario_fotografias.csv` | Entradas con fotografías, autoría y situación de derechos |
| `informe_importacion.json` | Resultado de la última importación: errores, avisos, duplicadas |
| `crudo/`, `estado_descarga.json` | Copia del feed descargado y punto por el que va (si se usa `--descargar`) |

Guarda una copia de esta carpeta con la copia de seguridad del repositorio, **no** en GitHub.

## Importar o actualizar (procedimiento reutilizable)

```bash
export ARCHIVO_PRIVADO=/ruta/fuera/del/repo/archivo-privado
python3 scripts/archivo/importar_blogger.py --descargar      # feed oficial de Blogger (2 s entre peticiones, reanudable)
python3 scripts/archivo/publicar_archivo.py                  # → datos/archivo/*.json + informes privados
node scripts/paginas.mjs && python3 scripts/comprobar.py     # páginas y comprobaciones
```

- **Idempotente**: cada entrada se identifica por su dirección original (`año-mes-nombre`). Repetir la
  importación no crea copias; actualiza lo de origen y nunca pisa las decisiones editoriales.
- **Reanudable**: si se corta, `--descargar` sigue por la última página guardada.
- **Limpieza**: el HTML de Blogger pasa por una lista blanca (sin scripts, iframes, estilos, formularios,
  comentarios ni manejadores de eventos); las fotos solo se registran.
- **Validaciones**: direcciones del blog normalizadas (https, sin `?m=1`), fechas, entradas sin título,
  fecha que no cuadra con el mes de la dirección, duplicadas (mismo título el mismo día).
- **Sin sincronización permanente**: se ejecuta a mano. La web nueva es la fuente de las noticias desde 2026.

La primera importación (diciembre de 2026) se hizo desde el feed oficial a través de listados de resumen
(`--lotes`), porque el entorno de trabajo no tenía acceso directo a Blogger: hay título, fecha, dirección e
indicación de fotos de las 420 entradas, y lectura completa de 11. Ejecutar `--descargar` desde un ordenador con
acceso completa el texto en el archivo privado (no en la web).

## Decisiones manuales

`decisiones.json` (en el archivo privado), por id de entrada:

```json
{
  "2013-12-fallece-d-melchor-roel-rivas-alcalde-de": {"estado": "ficha", "categorias": ["in-memoriam"], "resumen_es": "…"},
  "2011-03-programa-adral-2011": {"destacada": true, "resumen_gl": "…"}
}
```

Campos: `estado` (`ficha`, `pendiente_revision`, `excluida`…), `categorias`, `tipo` (`anuncio`/`entrada`),
`destacada`, `titulo`, `resumen_es`, `resumen_gl`, `motivo`. Después: `publicar_archivo.py` y `paginas.mjs`.

## Publicar el texto completo de una entrada (cuando haya autorización)

1. Autorización escrita de la Junta para el texto y de cada autor para las fotos (modelos del dossier).
2. Crear una noticia en `datos/noticias.json` con id propio, la **fecha original** en `fecha`, `origen`
   «Blog de la Cofradía (publicación original)», el texto revisado en `c` y las fotos autorizadas en `img/`.
3. Añadir en `decisiones.json` `"estado": "excluida", "motivo": "publicada como noticia <id>"` para no duplicar.
4. Regenerar y comprobar. No sale en la portada como reciente si su fecha es antigua (las noticias se
   ordenan por fecha).

## Publicar una noticia nueva (lo de siempre)

1. Añadir al principio de `datos/noticias.json`: `id` (minúsculas y guiones), `fecha` (AAAA-MM-DD),
   `origen`, `img` (opcional, en `img/`, con autor y permiso anotados) y los textos `es` y `gl`
   (`t` título, `r` resumen, `c` párrafos). Si el gallego no está revisado, que lo revise una persona nativa.
2. Foto nueva: `python3 scripts/imagenes.py`.
3. `node scripts/paginas.mjs` y `python3 scripts/comprobar.py`.
4. Propuesta de cambio (pull request): las comprobaciones de GitHub deciden si se puede publicar.

## Categorías

Historia de la Cofradía · Santísimo Ecce-Homo · Nuestra Señora de la Clemencia · Semana Santa · Procesiones ·
Cultos y Eucaristías · Tres Gracias · Patrimonio · Tronos · Orfebrería · Acompañamiento musical · Grupo Joven ·
Vida de Hermandad · Actividades · Obra social · Comunicados oficiales · Nombramientos · Aniversarios ·
In memoriam · Procesiones extraordinarias.

Se asignan por palabras del título y del resumen (`scripts/archivo/clasificar.py`) y se corrigen a mano en
`decisiones.json`. «Grupo Joven» no tiene ahora ninguna entrada: el blog no usa esa expresión.

## Lo que falta (diciembre de 2026)

- Autorización de la Junta para reproducir textos; autoría y permiso de las fotos del blog.
- Decisión sobre las 12 fichas retenidas (fallecimientos y un cese).
- Traducción al gallego de 379 resúmenes (hay 29, los destacados; revisión nativa pendiente de todos).
- Lectura completa de las 409 entradas no leídas (hoy los resúmenes proceden del feed oficial).
- Aviso en el blog antiguo (texto propuesto en el dossier) y, con dominio propio, valorar la redirección.
- Sin redirección 301: Blogger no la permite a otra dirección sin cerrar el blog, y no se ha configurado nada.
