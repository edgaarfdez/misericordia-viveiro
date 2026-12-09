# Arquitectura V3: contratos y guardados (CMV3-02)

Rama `cmv3-02-arquitectura-guardados`, desde `auditoria-integral-pack24` (afc5a10). Pruebas: `node scripts/pruebas_arquitectura.mjs`.
Estado: **parcial** (ver «Alcance y pendientes»). Nada de esto está cargado por ninguna página: no cambia la web, la CSP ni el motor 2.0.

## A · Contratos (`secciones/juegos/manager-contratos.js`, global `ManagerContratos`)

**Dinero.** Todo importe del motor nuevo son **céntimos enteros** (`Number.isSafeInteger`). Redondeo único: mitad hacia fuera del cero, con aritmética entera (`proporcion`, `porcentajeBps`). Los porcentajes, indicadores, acciones, trabajo y tiempos **no son dinero** y no se convierten. `deEuros` solo acepta importes exactos en céntimos; `deUnidades` convierte unidades ficticias del motor 2.0 **solo con una política explícita** (`centimosPorUnidad`), nunca 1:1.

**Texto de redondeo inconsistente (documentado).** `reference/runtime.mjs` del paquete de expansión en EUR redondea a **dos** decimales (`round1`, aunque su nombre sugiere uno), mientras que `docs/IMPLEMENTACION.md` del mismo paquete dice «redondeo a una decimal». Para V3 prevalece el céntimo entero; ninguna de las dos cosas se hereda.

**Envoltorio** (`estadoNuevo`, `validarEstado`): `schemaVersion` 3, `unidad` `centimos-eur`, `catalogoVersion`, `careerId`, `revision`, fecha de juego, RNG, libro contable (apertura, saldos y movimientos), marcadores de operaciones, porciones para cada módulo y `checksum` CRC-32 (detecta errores, no manipulación: los datos locales son manipulables y no se promete antifraude).

**RNG** explícito `{algoritmo:"mulberry32", version, semilla, estado}`, mismo algoritmo y avance que el motor 2.0 (probado contra `nuevaCarrera`). No se regenera al cargar.

**Propietarios** (de `CONTRATOS_ENTRE_MODULOS.md` y §42): libro→economía, fecha→calendario, acciones→planificador, encargos→tienda, inventario→patrimonio, instalaciones, progresión (XP/logros), reputaciones→evaluación, eventos→despachador, procesión→motor procesional, `activo`→motor legado (provisional). La UI no escribe saldo, fecha ni XP: solo solicita comandos.

**Comandos** `{operationId, careerId, revisionEsperada, tipo, carga}`. `ejecutar` valida todo antes de aplicar; un rechazo devuelve el **mismo** objeto de estado. Repetir un `operationId` devuelve el resultado previo (también tras guardar y recargar); reutilizarlo con otra carga se rechaza; una revisión obsoleta obliga a refrescar. El saldo solo cambia por **movimientos** del libro (sin negativos salvo `permiteNegativo`); la fecha solo la cambia el calendario. `ejecutarYGuardar` persiste antes de notificar y no promueve un estado no guardado.

## B · Guardados y migraciones (`secciones/juegos/manager-guardado.js`, global `ManagerGuardado`)

`ManagerGuardado.crear({almacen, D, C})` trabaja sobre un almacén con `getItem/setItem/removeItem` (localStorage en el navegador). Claves nuevas `misericordia-manager-v3:<ranura>:{actual,anterior,tmp}`, `…:registro`, `…:danados`, `…:pendientes`, `…:copia:<huella>`. **No escribe nunca** en `misericordia-manager-v1/v2` (solo las lee).

**Guardar** (tmp → anterior → actual, cada paso releído): ante cuota, escritura parcial, escritura silenciosa truncada o caída, el guardado válido anterior queda intacto y sin restos en `tmp`; si ni siquiera se puede restaurar el actual, `anterior` (escrito antes) permite recuperar. Control de revisión: una pestaña atrasada o una bifurcación se rechaza (`revision_obsoleta`); otra carrera en la misma ranura se rechaza salvo `reemplazar`.

**Cargar/recuperar**: si el actual está dañado (truncado, JSON roto, checksum, libro que no cuadra), su texto exacto se conserva en `danados` **antes** de tocar nada (si no se puede conservar, no se sobrescribe), se recupera la mejor copia válida (`tmp` o `anterior`) y se repara el actual. Si nada es válido: error `sin_guardado_valido` y ningún texto se borra.

**Importar/migrar** (`importar`, `importarLegado`): identifica tipo, versión y unidad (`legado-carrera` v2, `legado-temporada` v1, `expansion-eur` v2, `v3`) antes de convertir. La conversión unidades→céntimos **exige una política explícita** `{id, centimosPorUnidad}` (sin valor por defecto; la propuesta de 100 €/unidad del paquete EUR sigue sin aprobarse) y es exacta o se rechaza. El estado legado se conserva completo en `activo` (compras, pagos, contratos, historial); el libro se abre con los fondos convertidos (el de funcionamiento sale de `temporada.recursos` durante semanas/jueves) y `migraciones[0]` registra origen, política, importes originales y convertidos. La extensión del paquete EUR se conserva sin convertir. Un estado ya en céntimos nunca se multiplica (`ya_en_centimos`). La huella del original queda dentro del guardado y en un registro: repetir la importación devuelve el mismo `careerId` sin reiniciar ni reconvertir, aunque el registro se borre o se corrompa o se cambie la política. Una migración incierta (sin política, política inválida, conversión no exacta, formato desconocido) conserva el original en `pendientes` y **bloquea solo esa importación**; las demás siguen.

## Alcance y pendientes

- Módulos aislados: ninguna página los carga (`datos/juegos/juegos.json` sin cambios, CSP sin cambios); el motor 2.0 y la interfaz siguen usando sus ranuras propias. Conectar la UI al guardado v3 es trabajo posterior.
- Mientras exista `activo`, el motor 2.0 sigue calculando en unidades y su RNG interno; el libro es la autoridad del saldo. El motor económico en céntimos y el equilibrio integral corresponden al bloque 03.
- Factor unidad→céntimo sin aprobar; fecha de juego de una migración = 1 de enero del año de la carrera (provisional).
- Formato del sobre del paquete EUR tomado de `reference/adapter-v2.mjs` (`cm-expansion-eur` v2); el bundle/patch/rama EUR no se han localizado.
- Retención de copias: una `anterior` por ranura; `danados` (8) y `pendientes` (6) acotados. No se ha medido cuota real de localStorage en navegador.
- Sin prueba en navegador (Playwright no disponible aquí); las pruebas usan un almacén simulado con fallos inyectados.
