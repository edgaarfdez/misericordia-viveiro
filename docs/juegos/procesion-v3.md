# Procesión V3 (CMV3-12)

Módulo `manager-procesion.js` (porción `procesion`, propietario «procesional»). Pruebas: `node scripts/pruebas_procesion.mjs` → 10/10 (PRO-A01..A04, B01..B02, C01..C02, D01..D02; T12-01..04).

## A · Recorrido y motor
- Grafo de 7 aristas (salida, puente-ida, marina, cervantes, plaza, puerta, puente-vuelta) ↔ 7 tramos de referencia; polilíneas del repositorio SIN modificar; unidades de plano (no GPS). Capilla = punto (longitud 0, sin división). Puente de ida y vuelta son aristas distintas con las mismas coordenadas.
- Discrepancias registradas (no corregidas): «Travesía da Mariña» frente a Avenida de Galicia; Cervantes sin Margarita Pardo de Cela; María Sarmiento dentro de «plaza»; cotejo con el itinerario oficial 4 pendiente; ruta 2027 NO confirmada.
- Secciones con posición propia (cabeza/largo) por distancia; sin adelantar, sin solapar, separación mínima/máxima y ritmo máximo configurables (`limites`). Orden del cortejo NO verificado (`ordenVerificado:false`).
- Estados listo/en-marcha/pausa/maniobra/retorno/suspendido/finalizado con transiciones explícitas; terminal: `reabrir-procesion` se rechaza (solo balance).
- Reloj procesional en minutos: 25-mar 23:59 + 2 min = 26-mar 00:01 en la misma jornada.

## B · Meteorología e incidencias
Pronóstico simulado (RNG guardado, incertidumbre explícita); decidir salir/aplazar/suspender; salir con riesgo alto/grave exige confirmación y no es premiable; suspensión responsable sin coste ni penalización. Incidencias por preparación y semilla (propuesta: prob. = 40 − 0,4·preparación, 0 con preparación 100); reconocer → resolver → volver; coste una sola vez (ordinario/procesion-bandas). Umbrales de riesgo e incidencias: PROPUESTA no aprobada (configurable); catálogo de incidencias por `ctx.incidencias` (no se inventa).

## C · Carlos V
Ecce-Homo: llegada segura → ruedas → columna bajada → cruce del arco → salida despejada → hombros. Clemencia: llegada → ruedas → cruce → salida → hombros. Arco de un solo paso, orden procesional, sin repetir subfases, sin salir de la maniobra a medias; progreso de animación guardado. No existen relevos de llevadores.

## D · Presentación y cierre
Movimiento reducido = pasos estáticos con el mismo estado lógico; cinemática opcional y saltable, efectos desactivados por defecto, sin música. Mapa accesible textual ES/GL, recursos neutrales pendientes de autorización (miniaturas, escudos, fotos sin ubicación verificada), capas visuales que no bloquean controles. Balance único con la procesión terminada, sin recompensa por velocidad ni riesgo. Contrato de extensión para control directo/levantás (no implementado).

## Pendiente
Orden oficial del cortejo; cotejo con mapa/itinerario oficial; umbrales y catálogo originales de incidencias; duración 5–10 min a medir con personas; miniaturas/escudos autorizados y fotos verificadas; interfaz del mapa (13); exigir en el integrador que ambos pasos crucen el arco antes del retorno (hoy solo se bloquea si una maniobra queda a medias); vínculo con reputación (registrar suspensión responsable) y calendario por el integrador.
