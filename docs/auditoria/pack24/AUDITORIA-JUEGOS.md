# Auditoría de los juegos — Pack 24

Versión auditada: Cofradía Manager 2.0 (PR #16) y Trivial (PR #14), tal como están en la rama `auditoria-integral-pack24`.

## 1. Cofradía Manager

### 1.1 Simulación masiva con invariantes (nuevo: `scripts/fuzz_carrera.mjs`)

432 carreras completas 2027–2031 (12 estrategias × 6 escenarios × 3 dificultades × 2 semillas) y **311 516 estados
revisados**: tras cada llamada al motor se comprueba que el estado pasa el validador estricto de la importación, que
todos los números son finitos, que fondos, indicadores, equipos y patrimonio están en rango, que la hermandad no se
queda sin hermanos, que exportar e importar no cambia nada (cada 97 estados) y que la carrera llega al final.

| Busqué | Resultado |
|---|---|
| Bloqueos de partida | Ninguno: las 432 carreras terminan |
| Recursos negativos o infinitos, `NaN` | Ninguno |
| Partidas corruptas (estado que no pasa la validación) | Ninguna |
| Pérdida de información al guardar y cargar | Ninguna (tras corregir la propia herramienta, que comparaba el envoltorio de `importar`) |
| Errores al cambiar de temporada | Ninguno (incluye migración de 1.0 en CAR-M y las partidas de prueba de 2029 y 2031) |
| Explotación (estrategia «explotar»: delega todo, inicia todo, reasigna y recauda sin parar) | 67,4 de media, 12 puntos por debajo de la equilibrada: no compensa |
| Imprudencia (sale siempre) | 28 de 36 carreras con salida imprudente, todas con memoria ≤ 60 |
| **Proyectos imposibles** | **Sí: el documental de 2031 (0 de 432).** Corregido (INC-P24-007) |

Equilibrio tras la corrección (memoria final 0–100; 36 carreras por estrategia: 6 escenarios × 3 dificultades × 2 semillas):

| Estrategia | Media ± desv. | Antes (informe 2.0, 16 carreras) |
|---|---|---|
| Equilibrada | 80,0 ± 2,8 | 79,9 |
| Documental | 79,9 ± 2,5 | 80,0 |
| Largo plazo | 78,2 ± 3,4 | 78,2 |
| Grupo Joven | 75,1 ± 2,3 | 75,8 |
| Explotar | 67,4 ± 2,7 | 68,8 |
| Imprudente | 64,6 ± 8,7 | 71,9 |
| Solo patrimonio | 64,3 ± 2,0 | 63,3 |
| Solo equipos | 63,3 ± 2,4 | 64,3 |
| Repetitiva | 59,4 ± 2,4 | 60,8 |
| Corto plazo | 54,8 ± 2,0 | 55,4 |
| Solo recursos | 51,7 ± 1,9 | 52,4 |
| Al azar | 49,4 ± 3,2 | 50,8 |

Por escenario (equilibrada): normal 80,8 · recursos limitados 80,0 · renovación 81,3 · patrimonio prioritario 76,0 ·
primaveras inestables 81,0 · rescate del archivo 80,8. Documental completo: estrategia documental 29/36 (antes 0/36).

### 1.2 Corrección del documental

`datos/juegos/manager-carrera/proyectos.json`, `doc-2031`: trabajo de las fases 40/20/20/30/15 → 26/12/14/18/8, inicio
en septiembre de 2030 (antes octubre-noviembre) y requisito «doc-2030 en su fase de índice 3» (antes 4, la última).
**CAR-B08** (nueva) exige que la estrategia documental lo termine en al menos la mitad de las carreras y que el trabajo
de cada proyecto quepa con margen en su plazo; con los datos antiguos falla.

### 1.3 Otras comprobaciones

- Interfaz: 13 departamentos sin errores de consola ni desbordes en 320–1440 px; axe sin infracciones en todas las
  pantallas (A11Y-06); botones de 44 px en móvil (CMG-FIN).
- Al hacer capturas apareció que «Salir a la hora» con ningún trono preparado suspendía sin explicarlo: aviso añadido
  (commit `1ca6cb2`).
- Rendimiento: la foto de portada se cargaba en diferido; corregido (INC-P24-008).

### 1.4 Pendiente de decisión de diseño (no es un fallo)

- La estrategia equilibrada suspende la procesión 1,9 veces de cada 5 años (siempre con riesgo real); puede parecer
  mucho para quien juega. Palanca: probabilidad de lluvia por dificultad en `datos/juegos/manager/dificultades.json`.
- Exposición y libro empiezan en 2029 y piden 140–145 de trabajo: caben en su plazo (CAR-B08), pero solo si se les
  dedica tiempo; ningún bot los termina porque ninguno los prioriza.

### 1.5 Preparación para el mercado, la economía avanzada y las bandas (sin construirlos)

- La economía ya está separada en fondos (`economia.fondos`) con historial anual: un mercado puede ser un nuevo tipo de
  efecto (`fondo`) y un catálogo en datos, sin tocar el motor de temporada.
- Las bandas están en datos (`bandas-cortejo.json`) con su verificación; una «contratación simulada» debe ir en un
  archivo aparte y marcarse como ficticia para no mezclarla con las bandas reales.
- El validador estricto (`validarEstado`) obliga a declarar cada campo nuevo: cualquier ampliación debe añadir su
  validación y una migración (`VERSION` 2 → 3).

## 2. Trivial

Pruebas: 23/23 sin navegador (motor, reparto, aleatorización con semilla, sin repeticiones en una partida, turnos,
victoria, récords) y JUE-NAV, JUE-OPC y A11Y-05 en navegador. Sin cambios en sus mecánicas.

### 2.1 Banco de preguntas (informe para la ampliación; no se ha inventado ni cambiado ninguna pregunta)

- 154 preguntas: **148 verificadas** (las únicas que se publican) y 6 en «revisar» (no se publican).
- Por categoría: vida cofrade 39 · procesiones 29 · patrimonio 24 · historia 19 · cultos 19 · titulares 18.
- Por dificultad: fácil 28 · media 67 · difícil 53. Huecos claros: **cultos fáciles (1)**, patrimonio fácil (2),
  historia fácil (4), titulares difíciles (4).
- Todas tienen castellano y gallego, explicación, fuente y enlace. Sin opciones repetidas ni «todas las anteriores».
- Fuentes: 63 de 148 salen de la reseña histórica de los Estatutos (43 %): conviene diversificar.
- Posición de la correcta en los datos: 46/41/30/37 (se baraja al jugar).
- Enunciados parecidos pero distintos (no son duplicados): «año de fundación de la Cofradía» (2006) y «de la Capilla»
  (1603). La segunda usa 2006 como distractor, lo que puede confundir.
- **Pista involuntaria**: en 25 preguntas la correcta es mucho más larga que el resto (> 1,6 veces la mayor):
  his-ciudad-fundacion, his-primera-salida-procesion, his-naturaleza, his-motivo, tit-clemencia-restaurador,
  tit-clemencia-madera, tit-clemencia-lugar, pat-trono-varales, pro-gaitas, pro-calzado, pro-menores, pro-prioridad,
  pro-comision, cul-barcos, cul-estatutos-cultos, vid-sacramentos, vid-menores, vid-negro, vid-escudo-centro,
  vid-latigos, vid-medalla, vid-medalla-uso, vid-consiliario, vid-impago, vid-mayordomo. Propuesta para la ampliación:
  igualar la longitud de los distractores, sin cambiar la respuesta verificada.
- Las 6 en «revisar» (his-idea-2005, his-junta-constitutiva, pat-reedificacion-1648, pat-local-2023, pat-trono-anio,
  pro-banda-2008) siguen sin publicarse hasta su confirmación.
