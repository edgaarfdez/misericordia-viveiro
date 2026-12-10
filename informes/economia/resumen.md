# Simulación económica (motor real, dificultad experimentado, 10 semillas)

Comando: `node scripts/simular_economia.mjs --n=10 --dif=experimentado`

Límite del calendario: el motor cubre 2027–2031 (5 temporadas). Diez temporadas consecutivas exigen ampliar ANIOS; no se ha hecho para conservar los valores.

| Estrategia (motor) | Tesorería de cierre 2030 (comparable) | Tesorería al fin de carrera 2031 (sin cierre, no comparable) | Quiebras (semillas) | Pedidos pendientes medios |
|---|---|---|---|---|
| conservadora (largoplazo) | 39 € | 115 € | 0/10 | 0.0 |
| equilibrada (equilibrada) | 39 € | 94 € | 0/10 | 0.0 |
| expansionista (equipos) | 30 € | 106 € | 0/10 | 0.0 |
