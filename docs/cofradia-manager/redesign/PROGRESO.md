# Progreso · rediseño Cofradía Manager 3.0

Rama: `cmv3-fase-01-identidad` (desde `cmv3-integracion`). Sin push ni merge.

## Fase 01 — identidad visual (en curso)
- [x] Referencia 2.0: la web institucional define la identidad (serif, terciopelo, negro de túnica). El artefacto «3.0 decepcionante» (1AiYeoKTg25YexLSTL8Qez) es un juego distinto del de la rama: tarjetas genéricas, botones de panel.
- [x] Portada propuesta (`portada-propuesta/index.html`): cabecera, menú con 7 entradas, ES/GL. Capturas a 390, 768 y 1440 px revisadas.
- [ ] Fotografía autorizada (placeholder rotulado).
- [ ] Fuentes autoalojadas de `fuentes/` (ahora Georgia/system-ui).
- [ ] Integrar en la página del juego (no tocado todavía).
- [ ] HUD de inicio, pantalla de configuración de partida, tema claro/oscuro verificado.

## Fases siguientes (sin empezar)
02 biblioteca gráfica · 04 almacenes interactivos · 05 patrimonio · 06 jugabilidad · 07 relaciones y cultos · 08 procesión · 09 auditoría final.
Bloqueos y decisiones: ver PENDIENTES.md.

## Sesión 2026-12-10 (cuotas y economía)
- [x] Cuota anual modificable en la Asamblea (10–40 €), con efecto en aportaciones, altas y bajas; mínimo de 50 hermanos conservado (commit 6b9ab1f).
- [x] Libro de movimientos del año, vista INGRESOS y GASTOS, balance e histórico, persistencia y validación (commit 8ae4b68). Comprobado en Chrome: cuota 20→30 €, guardado y vista.
- [ ] Tienda visual, almacenes 2.5D/3D, casa de hermandad, patrimonio visual, progresión, relaciones, cultos, procesiones extraordinarias y HUD: sin empezar.
- Comprobación completa (`scripts/comprobar.py`): 73 correctas, 12 fallos. CMG-CAR y CMG-OPC ya fallaban en de717c2 (clic en el asistente de planificación); A11Y-* falta `scripts/accesibilidad/node_modules/axe-core`; ENL-02, SEO-01 y SEO-02/03 señalan páginas de desarrollo (`v3-dev`, `portada-propuesta`) fuera del sitemap y del enlace #principal.

## Sesión 2026-12-10 (culto, relaciones y procesiones)
- Nuevo módulo puro `secciones/juegos/manager-culto.js` (global `ManagerCulto`) con pruebas `scripts/pruebas_culto.mjs` (15/15).
- Cubre: actos ordinarios y extraordinarios de culto (misa, besapiés, besamanos, réquiem, Tres Gracias), mantos por momento litúrgico, relaciones con hermandades vecinas simuladas (invitar, colaborar, representar, decidir), acontecimientos importantes, procesiones extraordinarias (concesión simulada, intervalo, coste) y procesiones ordinarias (preparar, ejecutar, evaluar).
- Sin fechas ni horarios de Tres Gracias, réquiem ni cultos: solo como acto simulado, sin fuente verificada.
- No hecho: la página de juego NO carga este módulo (el motor jugado está en línea en `index.html`). Falta conectarlo a la interfaz, la persistencia en el guardado y la CSP, y las escenas visuales e interactivas de cultos, relaciones y procesiones.
