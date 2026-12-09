# Realismo adicional V3 (CMV3-15)

`manager-realismo.js` (vistas de lectura, sin DOM, sin porción de estado) + datos en `scripts/datos-prueba/realismo/`. Pruebas: `node scripts/pruebas_realismo.mjs` → 5/5 (T15-01..03, comparación de presupuestos, registro de ideas).

**Estado: PARCIAL** (lo imprescindible para las pruebas; el resto son ampliaciones propuestas).

## Cubierto
- **Documentos** (factura/recibo/contrato): vistas del pedido y del libro; emitirlos NO crea movimiento, acción ni cambio de estado; deterministas y regenerables tras guardar/cargar; «Documento de simulación», sin NIF/firma/sello, proveedor ficticio.
- **Comparación de presupuestos**: precio/plazo/mantenimiento; coste total solo con horizonte explícito; proveedor ficticio obligatorio.
- **Consumibles**: comprobada con el motor real (`avanzar-calendario` por el cierre anual): existencias conservadas, sin negativos ni pagos.
- **Álbum**: todo hecho del motor (incluido 2031) = ficción; historia solo documentada con fuente; no se reescribe.
- **Ideas §23**: 40 conservadas con clasificación técnica PROPUESTA (6 V3.0: Carlos V, recogida, consumibles, sobrantes, avance diario Semana Santa, Jueves Santo por horas; 31 V3.1; 3 V3.2); ninguna aprobada; ningún número de medida M atribuido.

## Pendiente (no inventado)
Las 130 medidas numeradas no están recuperadas (solo 40 ideas con `original_measure_id` null); contratos con cláusulas, proveedores/artesanos, flores/altares, mapa/estaciones, préstamos temporales, insignias por antigüedad, efemérides con fuente, memorias anuales y carteles requieren decisión/datos; ninguna capa visual. Las decisiones de calendario, maniobras y retorno siguen en `manager-reloj`/`manager-procesion`.
