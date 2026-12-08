# Inventario de funcionalidades y estado — Pack 24

## 1. Situación inicial (8-12-2026, 23:00)

| | Commit | Estado |
|---|---|---|
| **Publicado** (`main`, GitHub Pages) | `bcd75de` «Evangelio del día 2026-12-08» | Contiene solo los PR #1–#4. 20 páginas en el paquete |
| PR #5 `tarea-diaria`, #6 `comprobaciones`, #7 `accesibilidad-portada`, #8 `datos-verificados` | abiertos, no borrador | Incluidos en la cadena (son antecesores de la candidata) |
| Cadena #9 → #10 → #11 → #12 → #14 → #15 → #16 | todos abiertos en borrador, **sin cambios** desde el último pack | #16 `cofradia-manager-v2` en `1ca6cb2` |
| **Candidata más avanzada** | `cofradia-manager-v2` (`1ca6cb2`) | Base de esta rama |
| Manager 1.0 | rama `cofradia-manager-v1` (`c019b78`) | Conservada; también la 2.0 en `cofradia-manager-v2` |
| Otros agentes trabajando | Ningún commit ajeno a esta línea desde el pack anterior, salvo el Evangelio diario en `main` | — |

Esta rama: `auditoria-integral-pack24`, creada desde `cofradia-manager-v2` y con `main` fusionado (sin reescribir historial)
para tener el Evangelio publicado del día 8. Copia recuperable de todo antes de cambiar nada:
`copias/misericordia-viveiro-2026-12-08.bundle` (18 ramas; ver `COPIAS-Y-RECUPERACION.md`).

## 2. Funcionalidades auditadas

Barrido automático (Chromium) de **las 69 páginas** (68 del sitemap y la 404) a **7 anchos** (320, 375, 390, 430,
768, 1024 y 1440 px): errores de consola y de JavaScript, recursos que fallan, desbordes horizontales, elementos que
salen de pantalla, textos cortados, imágenes sin `alt` y sin medidas, y axe (WCAG 2.2 A/AA) a 390 y 1440 px.
**Resultado: 0 errores** salvo los esperados (vídeo de YouTube bloqueado a propósito en el barrido y el 404 de la
página «no existe»). Además, las pruebas funcionales de cada sección (`docs/pruebas.md`).

| Funcionalidad | Funciona | Consola | Enlaces | es/gl | Móvil | Accesible | Datos | Observaciones |
|---|---|---|---|---|---|---|---|---|
| Portada, vídeo, cuenta atrás | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Vídeo con pausa y movimiento reducido |
| Navegación y menús | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | |
| Evangelio diario | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (LEC-01 corregido) | ✔ hasta el 14-12 | Muestra el último con su fecha real si falta el de hoy |
| Historia, cronología, titulares, patrimonio, capilla | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Distinción de datos confirmados y pendientes en `datos/verificacion.json` |
| Procesión y recorrido interactivo | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Plano esquemático, se indica |
| Galería y visor | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Corregida la carga de las primeras fotos |
| Noticias, archivo histórico y buscadores | ✔ | ✔ | ✔ (internos) | ✔ | ✔ | ✔ | ✔ | Los enlaces al blog antiguo bloquean la tarea de seguridad (INC-P24-005) |
| Hermandad, Grupo Joven, cuota | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | |
| Documentación y formularios | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Formularios: propuesta pendiente de aprobación |
| Contacto | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Solo teléfono y correos oficiales |
| Calendario | ✔ | ✔ | — | ✔ | ✔ | ✔ | ✔ | |
| Páginas legales | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Actualizada | NIF y revisión jurídica pendientes |
| 404 | ✔ | — | ✔ | ✔ | ✔ | ✔ | — | |
| Juegos, Trivial | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Ver `AUDITORIA-JUEGOS.md` |
| Cofradía Manager 2.0 | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | Documental de 2031 corregido |

«✔ Accesible» significa: sin infracciones de axe y con las pruebas de teclado, foco y lectura; **no** es una
declaración de conformidad WCAG completa (ver `AUDITORIA-ACCESIBILIDAD.md`).

No se encontraron funciones aparentemente activas pero inutilizables. La única que lo es dentro de la vista previa
de Claude (no en la web) es «Exportar la partida» (el visor no permite descargas).

## 3. Coherencia histórica (sin resolver nada por suposición)

Comprobado en todas las páginas: fundación el 22-4-2006 en Santiago de Compostela; primera salida con la Cofradía el
6-4-2007 (Viernes Santo, integrada en la procesión de la Pasión de la Cofradía de la Piedad, coherente con el Trivial);
primera procesión propia en 2011 (Jueves Santo, con el Ecce-Homo y la Clemencia); llegada del trono de la Clemencia
en julio de 2010 desde una cofradía de Córdoba; trono del Ecce-Homo de José Sanjuan (1962). **Sin contradicciones**
entre páginas. Sigue abierta la discrepancia Ortegal/Ortigueira (INC-P24-018). Las fechas «pendientes» siguen
marcadas como tales en `datos/verificacion.json`; lo simulado del Manager se presenta siempre como simulación.
