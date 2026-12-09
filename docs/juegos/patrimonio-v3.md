# Patrimonio V3 (CMV3-07)

Módulo `secciones/juegos/manager-patrimonio.js` (sin DOM, propietario `patrimonio`, porción opcional `patrimonio` + `inventario`). Pruebas: `node scripts/pruebas_patrimonio.mjs` (10/10).

## A · Inventario protegido, vestidor y conservación
- `iniciar-patrimonio`: cinco piezas protegidas (Ecce-Homo, Clemencia, trono actual de cada una y antiguo trono del Ecce-Homo, ya en almacén). Sin compra, cargo, acciones ni capacidad consumida. Estado, material, dimensiones, valor y ubicación (salvo el almacén del antiguo trono) quedan `null`.
- Protegidas: no se venden ni compran (`bien_protegido`). Se pueden restaurar, exponer y prestar sin dejar de ser protegidas.
- `catalogar-pieza` fija tipo y compatibilidad con imágenes; sin compatibilidad conocida no se viste.
- `vestir-imagen` / `desvestir-imagen`: cambiar una pieza poseída cuesta 0 € y 0 acciones; una pieza no puede estar en dos imágenes ni en uso incompatible.
- Restauración (`solicitar-` / `finalizar-restauracion`): exige presupuesto, plazo y profesional; paga una vez (gasto `patrimonio`) y deja la pieza `comprometida`.
- Exposición y préstamo de salida con fecha de retorno; mientras duran, la pieza no se vende (`bien_no_vendible`, también en `vender-bien`).
- `revisar-lote`: una operación para muchas piezas. `revisionesPendientes` solo con un intervalo recibido por parámetro.
- Fichas históricas separadas del estado de simulación (eventos con fecha de juego). No hay deterioro físico simulado.

## B · Entregas, donaciones y tercer paso
- `aplazar-entrega`: aviso sobre un pedido pendiente; no crea otra obligación ni toca compromisos.
- Donaciones: `recibir-donacion` (si `ctx.espacioLibre` desconocido → rechazo; si cabe → pieza con coste 0; si no → `diferida`), `aceptar-donacion` cuando haya hueco, `ceder-donacion` (cesión temporal documentada). Nunca desaparece.
- Tercer paso (referencia del kit): 6 fases secuenciales TP_01..TP_06, 100.000 / 1.200.000 / 1.500.000 / 700.000 / 500.000 / 500.000 cént. (45.000 €). `iniciar-tercer-paso` exige `ctx.config.tercerPaso` con miembros, organización, coste recurrente, espacio, financiación aprobada y participación; falta cualquiera → `tercer_paso_bloqueado`. Las semanas de cada fase salen de `config.tercerPaso.semanasFase` (el kit las deja `null`); si faltan → `semanas_desconocidas`. Cada fase paga como inversión (`compra-bien`, proyecto `tercer-paso:TP_0n`); al cerrar TP_06 se añade una pieza ficticia y la carrera sigue.
- `estudiar-antiguo-trono`: solo anota; ahorro y compatibilidad quedan `null`.

## Pendientes / supuestos
- Los valores 650 cofrades y organización 80 no están en los JSON del kit (solo los nombres de parámetro): se reciben por config; las pruebas usan fixtures marcados.
- La fecha actual la fija el calendario (kit 09, no entregado).
- Entrega aplazada: la decisión de cuándo aplazar la toma quien llama (no hay cálculo automático de espacio).
