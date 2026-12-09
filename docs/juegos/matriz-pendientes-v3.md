# Matriz de trabajo CMV3 (19:59) — estado real por capa

Capas: M = modelo · I = integración (orquestador/guardado) · U = interfaz de carrera normal · T = prueba.

| Requisito | Fuente | M | I | U | T | Pendiente / dato que falta |
|---|---|---|---|---|---|---|
| Tienda: catálogo, encargo, plazo, entrega, único | EUR (72) + 05_TIENDA | sí | sí | sí (8 destinos → Tienda) | INT-22, V3D-18 | Catálogo original de 100 no recuperado; `espacio`, condiciones de contrato y vida de servicios son **propuestas** (D3, D4, D6) |
| Efectos de adquisiciones (+12 tope) | EUR | parcial | no | informativo en Cofradía | V3D-18 | Indicadores base V3 (D5) |
| Obras (6 niveles de capacidad) | 08_INSTALACIONES §48 | sí (instalaciones) | sí | **sin contenido normal** | fixtures | Mantenimiento y plazo nulos en la fuente (D1) |
| Actividades (besapiés, besamanos, Grupo Joven…) | 09 + V2 | sí (agenda) | sí | **sin contenido normal** | fixtures | Tarifas/efectos no convertibles sin inventar (D2) |
| Eventos (80), logros (32) | bancos previos | no | no | no | no | Adaptador al contrato V3 y conjunto original 44/100 (D7, D8) |
| Ciclo, cuotas, préstamos, cierre, procesión, Carlos V | 16:50 y 19:39 | sí | sí | sí | INT-01..22, V3D-01..18 | — |
| Publicación web | sección 12 | — | — | — | — | **No cumple criterios** (obras y actividades sin contenido normal) |

## Decisiones que necesitan respuesta de Edgar (agrupadas)
- **D1 Obras:** mantenimiento anual (€) y plazo (semanas) por nivel de capacidad 40/65/100/180/260/400. Propuesta: plazo 8/12/16/24/32/48 semanas, mantenimiento 2 % del precio §47 al año; efecto económico: p. ej. nivel 100 → ~1.500 €/año según precio de referencia.
- **D2 Actividades:** coste por celebración, requisitos, efectos y frecuencia. Propuesta: coste fijo en € por acto, máx. una vez por mes y tipo, efecto en reputación solo tras definir D5.
- **D3 Espacio por artículo:** hoy 0 (sin ocupación). Propuesta: asignar unidades abstractas por categoría.
- **D4 Contrato EUR:** hoy pago 100 % al encargar, sin reembolso. Alternativa: anticipo 30 % y resto a la entrega.
- **D5 Indicadores base V3** (memoria, coordinación, seguridad, comunicación, convivencia): valor inicial y efecto en reputación.
- **D6 Vida de servicios** (`vida_turnos`): hoy ignorada; propuesta: caducidad a 4 semanas × turnos.
- **D7/D8 Eventos y logros:** adaptador y XP recurrente; los bancos de 80 y 32 no son los originales.
Búsqueda realizada en: paquete EUR (data, docs, sources/baseline), 05, 08, 09 (especificaciones, datos y REQUISITOS_FUENTE). No encontrado: acontecimientos.json y carpetas 06/07/10–13 no se importaron al contenedor.
