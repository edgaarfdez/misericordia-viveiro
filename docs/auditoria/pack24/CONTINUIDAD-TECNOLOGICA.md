# Continuidad tecnológica — Pack 24

Objetivo: que la web siga funcionando y se pueda mantener aunque cambie la persona responsable. Este documento no
contiene contraseñas, códigos de recuperación, claves ni tokens, y no debe contenerlos nunca. Amplía
`docs/guia-responsable.md` §10 («Traspasar la responsabilidad») y su tabla de contactos.

## 1. Inventario

| Elemento | Qué es | Titular / responsable | Coste | Riesgo si se pierde |
|---|---|---|---|---|
| Repositorio `edgaarfdez/misericordia-viveiro` | Todo el código, contenidos y fotos | Cuenta personal de GitHub de Edgar | 0 € | **Alto**: depende de una sola persona |
| GitHub Pages | Alojamiento de `edgaarfdez.github.io/misericordia-viveiro/` | La misma cuenta | 0 € | La dirección depende del nombre de la cuenta |
| GitHub Actions | Publicación, Evangelio diario, pruebas, mutaciones mensuales | La misma cuenta | 0 € (repositorio público) | Sin Actions no se actualiza el Evangelio |
| Dominio propio | **No hay** | — | — | — |
| Vatican News | Fuente del nombre litúrgico y la cita del día | Santa Sede | 0 € | Si cae, se conserva lo anterior y la web avisa con la fecha real |
| YouTube | Vídeo de portada (Xunta de Cofradías) | Xunta de Cofradías | 0 € | Se muestra la foto de portada |
| Biblia de Torres Amat | Texto del Evangelio, en el repositorio | Dominio público | 0 € | — |
| Redes sociales (Instagram, Facebook, X) | Solo enlaces | Cofradía | 0 € | — |
| Copias de seguridad | Archivo `.bundle` | **Pendiente de destino autorizado** | 0 € | Ver `COPIAS-Y-RECUPERACION.md` |

Costes recurrentes: **ninguno**.

## 2. Sistemas automáticos

| Tarea | Cuándo | Qué hace | Si falla |
|---|---|---|---|
| Publicar web (`publicar.yml`) | 9 intentos al día y en cada cambio de `main` | Evangelio, pruebas, publicación y verificación | Abre un issue de aviso; la web sigue con la última versión |
| Mutaciones (`mutaciones.yml`) | Día 3 de cada mes | Comprueba que las pruebas detectan fallos | Solo informa |
| Medir rendimiento (`rendimiento.yml`) | A mano | Lighthouse comparando versiones | Solo informa |
| Fotos (`fotos.yml`) | A mano | Prepara las versiones de las fotos sin ordenador | Solo informa |

Estado al 8-12-2026: «Publicar web» falla en todas las ejecuciones (INC-P24-001). El Evangelio se sigue guardando
cada noche porque su trabajo va antes, y GitHub Pages volvió a publicarse tras ese commit (8-12, 00:04).

## 3. Dependencias críticas

- **Una sola cuenta personal** es dueña de todo. Recomendación (decisión de la Junta, D-6): crear una organización
  de GitHub de la Cofradía, con dos personas administradoras, y transferir allí el repositorio. La dirección pasaría a
  ser `<organizacion>.github.io/misericordia-viveiro/` (o un dominio propio, si la Junta lo decide).
- Verificación en dos pasos en las cuentas con acceso, con los códigos de recuperación guardados por la Cofradía.
- Node.js y Python solo se usan para generar y probar; la web publicada no depende de ninguna librería.

## 4. Decisiones que corresponden a la Junta de Gobierno

1. Titularidad de la web (organización de GitHub) y personas autorizadas.
2. Destino autorizado de las copias y de la documentación privada (autorizaciones, contratos).
3. Dominio propio sí/no y su renovación.
4. Revisión jurídica (NIF, protección de datos, formularios, consentimiento del vídeo).
5. Publicación de cada versión candidata (fusión de PR) y política de derechos de imagen.

## 5. Traspaso en una tarde

Seguir `docs/guia-responsable.md` §10 y, después, `MANUAL-MANTENIMIENTO.md` de esta carpeta. Comprobar con un
simulacro de recuperación (`COPIAS-Y-RECUPERACION.md` §3) que la persona nueva puede regenerar y publicar.
