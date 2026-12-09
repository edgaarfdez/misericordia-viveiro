# Acontecimientos V3 (CMV3-10)

Módulo `secciones/juegos/manager-eventos.js` (sin DOM), porción `eventos` (propietario `despachador`; opcional, activada con `iniciar-eventos`). Pruebas: `node scripts/pruebas_eventos.mjs` (8/8).

## Banco
Objetivo 44 (8 inicial, 24 inesperado, 8 contextual, 4 extraordinario). **No recuperado**: `datos/acontecimientos-originales.json` está vacío. El motor solo usa el banco que recibe en `ctx.eventos.items`; `estadoBanco(ctx)` indica qué falta y no cuenta los `fixture:true`. Contrato por evento: id, category, requirements, activation, period (MM-DD, admite cruzar el fin de año), cost_cents, actions 0–3, options (≤4, con efectos inmediatos y diferidos), consequences, frequency, cooldown (semanas), unique, links (excluye/requiere/dispara), persistence, name/description ES/GL, asset_id. Los incompletos no se activan (`evento_invalido`).

## Comandos
`iniciar-eventos`, `activar-evento`, `elegir-problema-inicial` (RNG guardado: misma semilla, misma selección; descarta candidatos con coste superior a la caja libre), `aplazar-evento` (sin penalización), `elegir-opcion` (una por evento y operación; coste, acciones, efectos y diferidos atómicos), `aplicar-diferidos` (una vez cada efecto, en su fecha; sin fondos o acciones se rechaza y quedan pendientes), `solicitar-extraordinaria` / `responder-invitacion`.
- Elegibilidad: requisitos tri-estado (desconocido ⇒ no elegible), ventana, cooldown, únicos, enlaces, tope de 2 inesperados importantes por temporada (año natural; cuentan los abiertos), cuota semanal de avisos contextuales solo si `config.contextualesPorSemana`.
- Efectos soportados: dinero (categorías ordinarias), acciones y banderas.
- Extraordinarias: hito con fuente, año y confirmación `verificada` (`ctx.hitos`) → separación (`config.extraordinaria.separacionTemporadas`) → caja, cofrades y organización; sin parámetros ⇒ `parametros_pendientes`. Invitación siempre `ficticia`; rechazar no cambia nada; aceptar no genera ingreso ni recompensa.
- El reloj incluye los diferidos en su cola de vencimientos (`evento-diferido`) y se detiene en su fecha; sobreviven al cierre anual y a guardar/cargar.
- Crónica Cofrade: `cronica(e, idioma, ctx)` con plantillas locales ES/GL sobre el historial guardado (máx. 200), solo texto plano (se eliminan etiquetas), sección «en esta partida» separada del contexto histórico (no se genera); `agruparAvisos`.

## Pendiente / sin datos
- Los 44 acontecimientos originales, sus IDs y decisiones.
- Efectos sobre confianza, cuotas, XP y reputación (los módulos propietarios deben exponer su comando); conservación patrimonial y participación para las extraordinarias; imágenes; UI.
- Umbrales propuestos (2 importantes, separación, cuota de avisos) son configurables, no decisiones originales.
