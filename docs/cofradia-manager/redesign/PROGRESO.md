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

## Sesión 2026-12-10 (rediseño visual, vista previa y auditoría)
- Rediseño (escritorio): franja de cabecera del juego con la fotografía de la Cofradía, accesos a departamentos como tarjetas con icono en lugar de lista lateral. Solo estilos; funciones intactas. CSP: hash de la hoja del juego actualizado y comprobado por `scripts/pruebas_equivalencia.py`.
- Vista previa jugable: `scripts/construir_vista_previa.py` genera `dist/cofradia-manager-vista-previa.zip` (135 imágenes, páginas en castellano y gallego). Probada en navegador (CMG-OPC, CMG-CAR, CMG-FIN); CMG-NAV solo falla en la copia por comprobar el enlace de la web oficial.
- Auditoría: pruebas de equivalencia y CSP; páginas internas noindex; pruebas de navegador del juego corregidas (botón por nombre accesible y acontecimientos cerrados antes del menú); axe-core instalado y A11Y-01..06 pasando.
- Pendiente: diseño móvil de los departamentos (sigue en lista); mejora gráfica de la tienda y escenas de almacén, casa de hermandad, cultos y procesiones; conectar `ManagerCulto` al juego (hoy no lo carga la página); pruebas de navegador de almacenes, patrimonio, cultos y procesiones; alojamiento como artefacto incompleto (21 de 142 archivos).

## Sesión 2026-12-10 (ManagerCulto conectado a la partida)
- Motor de carrera: `cultoAccion` (programar, celebrar, invitar, representar, colaborar, decidir, acontecimiento, solicitar extraordinaria, preparar/celebrar/evaluar procesión). Costes por `fondo()` (libro de movimientos), acciones de la semana, estado en `c.culto` (guardado, exportación e importación validados), cambio de año conserva relaciones y prestigio.
- Interfaz: departamento «Cultos y relaciones» (solo carrera), con actos, relaciones, acontecimientos y procesiones extraordinarias y procesión del año.
- Motor jugado generado desde los módulos (`scripts/sincronizar_motor.py`); equivalencia y CSP comprobadas.
- Pruebas: CAR-CU01..06 (motor), CMG-CUL (navegador: programar, invitar, procesión completa, guardar y recargar).
- Pendiente: mostrar en la interfaz el coste/efecto de cada decisión antes de confirmar; acontecimientos solo se registran por botón (sin disparo del propio juego); vista móvil sin probar en el visor real.

## Almacenes conectados a la partida (2026-12-10)
- Motor: `secciones/juegos/manager-almacen.js` (capacidad en plazas: base 12, tres ampliaciones de 6, anexo de 10; el trono del Ecce-Homo ocupa una plaza desde el inicio sin coste). `almacenAccion` en carrera: ampliar, anexo y revisar (acciones de temporada en semanas y de mes en turnos mensuales).
- Mantenimiento anual desde conservación; si no alcanza, el almacén queda descuidado y el patrimonio se desgasta más.
- La tienda ya no compra si no hay plaza libre (`almacen-lleno`).
- Interfaz: departamento «Almacenes» con escena de plazas (2.5D en escritorio, plana en móvil), selección con información y acciones.
- Pruebas: CAR-AL01..04 y CMG-ALM (navegador: trono presente, selección, ampliación con cobro y persistencia tras recargar).
- Pendiente: escena con objetos ilustrados propios (ahora plazas con color), estanterías y vitrinas diferenciadas, colocación manual de piezas, casa de hermandad (no iniciada).

## Rediseño visual de la partida (2026-12-10)
- Composición: en escritorio el menú de departamentos es una franja de fotografías con su icono y el nombre en Cinzel; en móvil se mantiene el desplegable.
- Cabecera y HUD con filete granate; tienda con imagen por categoría y títulos en serif.
- Capturas reales (escritorio y móvil) en docs/cofradia-manager/redesign/capturas/ (generadas por CMG-VIS).
- Corrección: la página gallega (gl/juegos/cofradia-manager/) estaba desactualizada y no tenía cultos ni almacenes. Ahora se genera desde la castellana con scripts/sincronizar_gl.py, comprobado por pruebas_equivalencia.py.
- Pendiente: ilustraciones propias (ahora se usan fotografías del propio sitio), escena de almacenes con objetos dibujados, pantallas de hermandad y procesión con la nueva composición.
