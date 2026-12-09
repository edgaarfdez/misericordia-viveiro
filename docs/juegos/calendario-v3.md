# Calendario y actividades V3 (CMV3-09)

Módulos `manager-reloj.js` (09-A) y `manager-agenda.js` (09-B), sin DOM. Estado en `calendario.reloj` y `calendario.agenda` (opcionales: los estados anteriores siguen válidos). Pruebas: `node scripts/pruebas_reloj.mjs` (5/5) y `node scripts/pruebas_agenda.mjs` (5/5).

## A · Reloj
- `iniciar-reloj`, `avanzar-calendario` (`dias`, `semanas`, `fecha`, `vencimiento`; máx. 366 días por operación). Único comando que cambia `gameDate`.
- Intervalo semiabierto (anterior, nueva], día a día. Reposición de acciones al cruzar el lunes, una vez, fijando el máximo (5 por defecto, `ctx.config.accionesSemana`): sin acumulación y sin reposición por días (Semana Santa incluida).
- Cola de vencimientos (entregas, fin de restauración y fases del tercer paso, retornos de préstamo y cesión). El reloj se detiene en el primer instante con vencimientos y devuelve fecha exacta, `vencidos` y cola restante; no cobra, entrega ni paga (lo hacen sus módulos). 4 semanas ≡ 4×1 hasta la parada.
- Cierre anual: al pasar el 31-dic se guarda una vez por año la instantánea (`reloj.cierres[año]`), sin mover dinero. Sin final automático en 2031 ni 2126; bisiestos por fecha gregoriana.
## B · Agenda
- Fechas calculadas: Dolores Pascua−9, Jueves Santo −3, Misericordia +7 (más Ramos, Viernes/Sábado Santo, Pascua). Tres Gracias, novena, réquiem y cultos: `pendiente_fuente`, sin fecha. Los horarios históricos 2026 no se trasladan a 2027; el programa futuro queda pendiente.
- Actividades como datos (`ctx.actividades`): `programar-actividad` exige coste, acciones y categoría conocidos (si no, `actividad_pendiente`); paga una vez, consume acciones; `realizar-actividad` no vuelve a cobrar.
- Documental 2031: `registrar-documental` conserva los ids de fase; `asignar-coste-documental` a fase o pedido, nunca ambos; el reloj lo archiva al cerrar 2031.

## No cubierto / pendiente
- Cierre del ejercicio de otros módulos (cofrades, progresión) en cada cierre anual: los invoca el integrador; el reloj solo marca el cierre. Orden completo de §43 (logros, recompensas, notificaciones) depende de los kits 10 y 11.
- Avance «hasta la próxima decisión significativa»: requiere decisiones (kit 10).
- Catálogo original de actividades, programa completo de Semana Santa, duración 45–60 min y mapeo de las 20 tareas del documental: sin datos.
- Horas del día no se modelan: el reloj es de fecha.
