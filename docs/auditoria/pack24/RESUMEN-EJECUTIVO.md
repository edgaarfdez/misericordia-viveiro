# Resumen ejecutivo — Pack 24: auditoría integral, seguridad y consolidación

Rama `auditoria-integral-pack24` (sobre `cofradia-manager-v2` + `main`). Nada fusionado ni publicado. Ninguna rama,
etiqueta, archivo histórico ni versión anterior se ha borrado y no se ha reescrito el historial.

## Dictamen: **GO CON CONDICIONES**

El candidato está preparado para pedir autorización de publicación **cuando** se cumplan estas condiciones:

1. **Aprobar los cambios de las listas de seguridad** (D-1, `AUDITORIA-SEGURIDAD.md` §2). Sin ellos, la tarea «Publicar
   web» seguirá fallando en la cadena de PR y, al fusionar, también en `main`.
2. **Ver en verde las pruebas en Firefox y WebKit** en GitHub Actions. Nunca se han ejecutado sobre la cadena de PR.
3. **Hacer las 10 comprobaciones en iPhone** de `PRUEBAS-PENDIENTES-IPHONE.md`.

Evidencias del «GO»:
- 0 incidencias P0.
- Las P1 técnicas están corregidas y cada una tiene una prueba que la vigila: Evangelio, interlineado, documental
  imposible y doble descarga de fotos (esta última es P2, de rendimiento).
- Barrido de las 69 páginas a 7 anchos sin errores.
- axe sin infracciones.
- 432 carreras del Manager sin romper ninguna invariante.
- Recuperación desde copia probada en menos de 1 minuto.

Las condiciones existen porque no se ha podido probar ni WebKit, ni Safari, ni Firefox, ni un iPhone, y porque el
paso de seguridad de la tarea necesita una decisión humana.

## Estado inicial → final

| | Inicio | Final |
|---|---|---|
| Tarea «Publicar web» | Falla en todo (Evangelio, historial, paquete) | Evangelio e historial de correos corregidos; quedan 2 listas de excepciones por aprobar |
| Evangelio publicado | Hasta el 14-12; la tarea diaria lo sigue guardando | Igual, y sus pruebas ya no dependen del día |
| LEC-01 | Falla (liturgia larga apretada en móvil) | Corregido en su causa; LEC-03 determinista |
| Manager | Documental de 2031 imposible (0/432) | Alcanzable (29/36 con la estrategia documental); CAR-B08 |
| Rendimiento | Doble descarga de fondos JPG con red lenta; CLS 0,043 en el Trivial | Corregido; REN-05 |
| Derechos | Créditos en texto | Inventario de 77 fichas con estado (DER-01) |
| Copias | Script existente, sin simulacro | Simulacro completo hecho y documentado |

## Incidencias (detalle en `REGISTRO-INCIDENCIAS.md`)

| Gravedad | Detectadas | Corregidas | Pendientes |
|---|---|---|---|
| P0 | 0 | — | — |
| P1 | 7 | 4 (+ INC-003 corregida en el árbol y pendiente en el historial; + INC-001 parcial) | INC-005, que es una decisión: listas de seguridad |
| P2 | 8 | 3 | 5 (decisiones, revisión jurídica, derechos, compatibilidad) |
| P3 | 4 | 0 | 2 pendientes, 1 anotada y 1 abierta a propósito (Ortegal/Ortigueira) |

Vulnerabilidades: ninguna explotable encontrada. Sin secretos en el historial. Sin dependencias en la web publicada.

## Pruebas ejecutadas (Chromium; ver `REGISTRO-INCIDENCIAS.md` y `docs/pruebas.md`)

Ver la tabla final en el informe del PR: comprobar.py, pruebas en navegador completas, juegos, Manager (temporada y
carrera), Evangelio, seguridad (estática, navegador y repositorio), inventario de derechos, barrido de 69 páginas,
simulación de 432 carreras, Lighthouse (3 pasadas × 3 versiones) y simulacro de recuperación.

Pruebas nuevas: **LEC-03, REN-05, CAR-B08, DER-01** y `scripts/fuzz_carrera.mjs`. Cada una se comprobó con el fallo
original: con LEC-01 sin corregir, con los fondos JPG de antes y con los datos antiguos del documental falla, y con
la versión corregida pasa.

## Decisiones

**De Edgar**:
- **D-1**: aprobar o rechazar los cambios de las listas de seguridad (dominio del blog antiguo, PDF y revisión de
  PDF por texto) y revisar el cambio ya hecho (correos oficiales admitidos en la revisión del historial).
- **D-2**: no borrar el blog antiguo mientras el archivo lo enlace.
- **D-3**: qué hacer con el teléfono particular que quedó en el historial de las ramas: fusionar con «Squash and
  merge» y borrar las ramas, reescribir el historial o documentar una excepción.
- **D-4**: tamaño de las notas «pendiente de confirmación» y frecuencia de suspensiones en el Manager.

**De la Junta de Gobierno**: titularidad de la web (organización de GitHub, D-6); destino autorizado de copias y
documentación privada (D-5); revisión jurídica (NIF, protección de datos, consentimiento del vídeo); cesiones de
derechos de las fotos; publicación de la versión candidata.

## Próximos packs (recomendado)

1. Rendimiento del HTML común: el pie y la agenda pasan a un JSON (Galería y Procesión, +0,5 s de LCP desde el PR #9).
2. Ampliación del Trivial, con los huecos y las pistas involuntarias de `AUDITORIA-JUEGOS.md`.
3. Museo virtual sobre el inventario de derechos (`PREPARACION-FUTUROS-PACKS.md`).
