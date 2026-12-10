# Cobertura real de los 33 casos extremos (16_AUDITORIA_FINAL/CASOS_EXTREMOS.md)
Estado tras la integración (rama `cmv3-integracion`). «Probado» = hay una prueba ejecutada y leída en esta sesión; «Por módulo» = la suite del módulo cubre el ámbito, pero NO se ha mapeado caso a caso; «No ejecutable» = falta contenido o interfaz.

| Caso | Estado | Evidencia |
|---|---|---|
| 001 compra sin dinero | Probado | INT-13 |
| 002 sin acciones | Probado | INT-13, V3D-04 |
| 003 requisito incumplido | Por módulo | pruebas_tienda |
| 004 pieza única | Por módulo | pruebas_tienda (T05) |
| 005 vender antiguo trono | Probado | INT-13 |
| 006 pieza expuesta | Por módulo | pruebas_patrimonio |
| 007 huella ocupada | Por módulo | pruebas_instalaciones (plano) |
| 008 manto encargado sin entrega | Por módulo | pruebas_patrimonio |
| 009 capacidad insuficiente | Por módulo | pruebas_instalaciones |
| 010 sexto manto | Por módulo | pruebas_patrimonio |
| 011 préstamo para gasto no elegible | Por módulo | pruebas_financiacion (+ INT-16/17 vencimientos e impago) |
| 012 cancelar encargo con adelanto | Por módulo | pruebas_tienda |
| 013 donación mayor que el espacio | Por módulo | pruebas_patrimonio |
| 014 baja de cofrades con edificio | Por módulo | pruebas_instalaciones |
| 015 cambio de cuota tras cobro | Probado | V3D-05 (sin cobro, efecto el ejercicio siguiente) |
| 016 logro premiado y recarga | No ejecutable | no hay catálogo de logros |
| 017 importar de nuevo | Por módulo | pruebas_arquitectura |
| 018 JSON manipulado | Probado (parcial) | V3D-10 (texto dañado bloqueado sin tocar la partida) + pruebas_arquitectura |
| 019 cierre ya ejecutado | Probado | INT-06, INT-21, V3D-06 (sin cobro al cerrar; repetir no repite efectos) |
| 020 pedido listo antes de entrega + guardar/cargar | Probado (parcial) | INT-07, INT-02 |
| 021 pedido entregado y pagado + guardar/cargar | Probado (parcial) | INT-07 |
| 022 Carlos V en ruedas + guardar/cargar | Probado | V3D-14 (recarga a mitad de subfase: misma revisión, subfase y progreso; luego se completa) + pruebas_procesion |
| 023 reabrir procesión terminal | Por módulo | pruebas_procesion |
| 024 medianoche | Por módulo | pruebas_procesion |
| 025 31 dic 23:59 → 1 ene | Probado | INT-14 (cierre de reloj único por año) |
| 026 29 feb | Probado (parcial) | INT-16 (`fechaVto` 29-feb en vencimientos de préstamo) + pruebas_reloj |
| 027 jugar 2032 tras 2031 | Probado | INT-14 |
| 028 carrera en 2126 | Por módulo | pruebas_carrera |
| 029 XP 34155 | Por módulo | pruebas_progresion |
| 030 100 logros | No ejecutable | catálogo original pendiente |
| 031 grandes proyectos completados | No ejecutable | contenido pendiente |
| 032 todos los objetivos | No ejecutable | objetivos pendientes |
| 033 destitución | No ejecutable | criterios originales ausentes (no se habilita) |

Las 270 carreras previstas NO se han ejecutado: faltan estrategias y catálogos reales; no se sustituyen por cálculos simplificados.

## Pruebas añadidas con las reglas V3 y la interfaz (sin caso numerado propio)
- Cuota una sola vez al inicio / sin cobro retroactivo: INT-06, INT-14, INT-21. Impago de préstamo con avance continuo: INT-17. Cesiones y préstamos ajenos idempotentes con guardar/cargar: INT-18. Mantenimiento sin duplicar ni tomar lo desconocido como 0: INT-19. Suspensión responsable sin penalización: INT-09, INT-20, V3D-07.
- Interfaz: carrera normal sin FIXTURE y modo de pruebas separado con ranura propia (V3D-15); actividades sin catálogo → pendiente explicada (V3D-16); ES→GL→ES sin alterar el estado (V3D-09); importación dañada sin tocar la partida (V3D-10).

## Añadidos 09/12/2026 (D7/D8)
- Evento programado hacia un id excluido: el generador descarta el efecto y los encadenados huérfanos (INT-27).
- Repetir una decisión con el mismo `operationId`: no reaplica efectos ni coste (INT-27).
- Hito logrado cuya métrica baja después: persiste (INT-28). Reservas de caja sin ejercicio cerrado: no se reconocen (INT-28).
- XP anual: repetir el cierre u otro `opId` del mismo ejercicio no duplica; valoración parcial no concede (INT-26).
- Avance con decisión abierta: se detiene y la UI ofrece decidir o aplazar (V3D-21).
