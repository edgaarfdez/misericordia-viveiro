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
