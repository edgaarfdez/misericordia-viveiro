# Pendientes y bloqueos

## Decisiones tuyas
- Conectar el motor económico, de cuotas y de logros a la página del juego (hoy no lo cargan). Desbloquea 04, 05, 06, 07 y 08.
- Suelo de población para cuota alta (simulación de cuotas: con 30 € y confianza ≤60 la población se extingue).
- Fotografías de María Simón: falta documento de compra/licencia con alcance (web, juego, edición, plazo) y revisar presencia de menores.
- Escudo oficial: no validado; se usa `img/logo.png`.

## Bloqueos técnicos
- Fuentes Cinzel/Cormorant: en el artefacto no están disponibles; la portada final debe usar `fuentes/` del repo.
- Pruebas de Firefox y WebKit: no ejecutadas (solo Chromium).

## Sin fuente verificada (no inventado)
- Denominaciones, horarios y recorridos oficiales de 2026; composición de bandas de 2026.

## Estado técnico (sesión 2026-12-10, madrugada)
- Decisiones del propietario recibidas: motor conectado (autorizado), suelo de población (autorizado), fotos María Simón (autorizadas, pero el conector de Drive no puede transferir archivos grandes: hace falta una exportación ≤1600 px en la carpeta del repo), escudo oficial (usado).
- La portada real del juego ya existe en `juegos/cofradia-manager/index.html` (función `portada()`, clase `mg-portada`, hero con `galeria/ecce-homo-noche.jpg`). La propuesta de `portada-propuesta/` NO está integrada todavía.
- Los módulos de `secciones/juegos/manager-*.js` no se cargan: el motor está en línea dentro de la página (~5.150 líneas). Conectarlos exige portar o cargar esos módulos y revisar guardados y CSP. No hecho.
- Siguiente paso recomendado: (1) integrar la cabecera y el menú de la propuesta en `portada()` manteniendo «Nueva partida» e «Importar»; (2) añadir suelo de población en `manager-cofrades.js` con prueba; (3) conectar los módulos de economía y cuotas al HUD.
