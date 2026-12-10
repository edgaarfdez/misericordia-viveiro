# Instalaciones V3 (CMV3-08)

Módulos: `manager-instalaciones.js` (08-A) y `manager-plano.js` (08-B). Sin DOM; la interfaz usará estas mismas operaciones.

## 08-A · Capacidad, obras y sustituciones
- Capacidades abstractas 40/65/100/180/260/400 por nivel; precio, semanas y mantenimiento = null (desconocidos) → no contratable sin datos en `ctx.edificios`.
- Comandos: iniciar-instalaciones, contratar-obra, entregar-obra, verificar-obra. Un edificio activo ⇒ un mantenimiento futuro. `reservaInicial` null ⇒ espacio libre desconocido.

## 08-B · Plano abstracto 2D
- Estado `instalaciones.plano = {v, version, unidad:"celda", colores, vigente, edicion}`. Unidad en celdas, independiente del zoom; no son metros reales.
- Habitaciones poligonales, puertas, zonas reservadas, mobiliario (huella rectangular, rotación 0/90/180/270, color permitido).
- Comandos: iniciar-plano, abrir-edicion, colocar/mover/rotar/retirar-mueble, cambiar-acabado (no compra), vincular/desvincular-pieza, guardar-plano, cancelar-edicion, importar-plano.
- Rechazos con causa: fuera_de_limites, fuera_de_habitacion, zona_reservada, solapa (indica con qué), puerta_bloqueada, bloquea_acceso (conectividad BFS: todas las celdas libres en una sola zona con todas las puertas; cada vitrina alcanzable).
- Vínculo pieza–vitrina: pieza recibida, no prestada, tipo conocido y aceptado; una pieza en una sola vitrina.
- Guardar solo si el plano es válido; cancelar restaura el vigente. Mover por posición (ratón) o pasos dx/dy (teclado/táctil); `listaMuebles`/`siguienteSeleccion` para recorrer con teclado.
- Exportar/importar validados, idempotentes por operationId.

## Pruebas
`node scripts/pruebas_instalaciones.mjs` → 9/9 (INS-A01..A04, PLA-B01..B05; T08-01, T08-02).

## Pendiente
Pantalla/interfaz (arrastre, teclado, táctil), planos reales, medidas, fotografías y autorización, precios/semanas/mantenimiento originales, tamaños de huella finales (configuración).
