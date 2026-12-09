# Cofrades y cuotas V3 (CMV3-04)

Rama `cmv3-04-cofrades-cuotas` (sobre `cmv3-02-arquitectura-guardados`; base afc5a10). Módulo sin DOM `secciones/juegos/manager-cofrades.js`, **no cargado por ninguna página**. Pruebas: `node scripts/pruebas_cofrades.mjs` (COF-A01..A10; T04-01..03 = A01..A03).

## Qué hay
- Porción `cofrades` (propietario «cofrades», opcional: los estados anteriores siguen siendo válidos): población agregada (total, grupos por función que pueden solaparse, noParticipantes), cuota `{vigente, proxima, efectivaDesde, ultimoCobrado}`, ejercicio, confianza, residuo, contadores del ejercicio (altas/bajas por causa, actividades, campañas), asignaciones por acto, cobros e historial. Sin personas ni datos personales; sin relevos de llevadores.
- Cuota: rango de referencia 10–30 € (`ctx.config`), en céntimos enteros. No hay cuota oficial por defecto (20 € solo aparece como dato de prueba). `cambiar-cuota` fija la próxima (rige desde el ejercicio siguiente) sin tocar caja ni lo ya cobrado. `cobrar-cuotas` ingresa total × cuota vigente una vez por ejercicio (ámbito ordinario, categoría «cuotas», proyecto `cuotas:<ejercicio>`); el invariante cruza `cobros` con el libro.
- Crecimiento: fórmula de referencia de la especificación con aritmética exacta (BigInt, base 1e-12): efecto de la cuota, confianza, actividades (máx. 4), campañas (máx. 2), amortiguación `1 − max(0, N−300)/900` solo si la tasa es positiva, tope ±0,15, `N' = max(0, N + trunc(N·tasa + residuo))` y residuo conservado como cadena. `cerrar-ejercicio` archiva (con causas y tasa exacta), reinicia contadores sin borrar historial y activa la cuota próxima.
- Participación: `asignar-funcion` por acto; nadie cuenta en dos funciones del mismo acto (suma ≤ total − noParticipantes) y cada función ≤ su grupo. Bajar la población no confisca instalaciones ni inventario.

## Resultados de las simulaciones (referencia, no el juego final)
- Sin crecimiento infinito: máximo observado ≤ 1.200 en todas las combinaciones (la tasa positiva se anula desde 1.200).
- Objetivos alcanzables: desde 300 con confianza 60, cuota 20 € y sin actividades: 500 en 15 ejercicios, 750 en 31 y 1.000 en 51. Con 10 €: 9/18/29. Con 20 €, 4 actividades y 2 campañas: 7/14/23.
- Hallazgo: con cuota 30 € y confianza 60 (o menos) sin actividades ni campañas la tasa es −0,11 anual y la población **se extingue** (0). La fórmula de referencia lo permite; conviene decidir si hace falta un suelo (propuesta, no implementada).
- Se estanca en 1.200 (límite blando candidato, no prohibición histórica).

## Pendiente / bloqueado
- Calendario y cierre automático del ejercicio (kit 09 no entregado): `cerrar-ejercicio` es un comando explícito que exige ejercicio cobrado (decisión de diseño que conviene validar) y no avanza fecha ni dispara actividades.
- Coste en acciones y tarifa de referencia de las campañas (original sin recuperar): la campaña se registra válida sin coste.
- Captación fuera de Viveiro (parámetro futuro), techo demográfico local y causas de alta/baja (catálogo no recuperado: ids libres).
- Fuente de la confianza (se registra su valor), efectos de la cuota sobre captación en la UI, Cofradía → Cuotas e Inicio (sin UI), requisitos de adquisición que dependan del número de cofrades.
- Revisión independiente pendiente. Sin conectar al motor 2.0.
