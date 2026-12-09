# Interfaces V3 (CMV3-13) — modelo sin pantalla

Módulo `manager-interfaz.js` (lógica pura, sin DOM) y datos en `scripts/datos-prueba/interfaces/` (copia de `13_INTERFACES/03_DATOS`). Pruebas: `node scripts/pruebas_interfaz.mjs` → 6/6 (INT-A01..A02, B01, C01..C03; T13-01..03).

**Estado: PARCIAL.** Modelo comprobable + **banco de pruebas visual aislado** (`scripts/banco-v3/`, ver abajo). Sigue sin existir la pantalla V3 del juego: el banco no forma parte del sitio ni lo carga ninguna página.

## Cubierto
- **A · Navegación y cabecera**: ocho destinos (tokens.json); escritorio con menú lateral; móvil con barra inferior Inicio/Agenda/Tienda/Trayectoria + Más (propuesta técnica, corte 768 px); cambiar idioma/ajustes conserva la posición; cabecera con dinero libre, cofrades (desconocido ≠ 0), fecha y acciones, y «avanzar semana» según el reloj; formatos de dinero y fecha ES/GL.
- **B · Inventario**: 74 vistas validadas (campos obligatorios, sin menús nuevos); cada vista se conecta a porciones reales del estado (economía, patrimonio, agenda/procesión, tienda…); estados vacío/datos/sin motor; Descubre Viveiro, Cofradías, Entorno e Iglesias quedan «sin motor» (sin catálogo).
- **C · Accesibilidad e idiomas**: diálogos con pila de foco (Escape devuelve el foco al botón de origen, no cierra mientras se procesa), atajos desactivados al escribir, reflow a 320 px/200 % con cabecera que no tapa el foco, contraste calculado (el dorado NO pasa sobre marfil), idioma sin tocar estado, premios, pedido ni RNG; 253 mensajes del motor con ES y GL.

## Pendiente
Capa visual y portada (foto autorizada), tareas accionables de Inicio y presupuesto desplegable, tienda/fichas con fotografía, tutorial, enciclopedia, notificaciones, animaciones de logros, aria-live real, alt ES/GL de imágenes, revisión del gallego por una persona (las 74 traducciones siguen como propuesta), nombres GL de Economía y Trayectoria sin fuente, pruebas en navegador (teclado, móvil, lector de pantalla), SECCION_51 citada pero no incluida en el kit.

## Banco de pruebas visual (primera capa conectada)
`scripts/banco-v3/banco.html` + `banco.js` + `banco.css`: página de desarrollo (CSP propia, sin red externa) que conecta `ManagerInterfaz` con el motor real: cabecera (caja libre, cofrades «desconocido», fecha, acciones, avanzar semana), navegación lateral/barra inferior + «Más», Inicio (nueva/cargar/reloj/idioma/texto), Economía (libro), Tienda (**un artículo fixture**, no catálogo real) con diálogo de confirmación, Agenda (programa 2027 simulado) y paneles sin datos honestos. Guardado atómico en localStorage vía `ManagerGuardado`.
Pruebas en Chromium real: `python3 scripts/pruebas_banco_v3.py` → **6/6** (BAN-01..06: foco con Escape, cancelar sin cobro, doble clic = un cargo, recarga + carga con estado idéntico, ES→GL→ES sin tocar estado, 320/360/768 px con texto 100–200 %, teclado). axe-core (instalado fuera del repo, script en `docs/juegos/auditoria-final/axe_banco_v3.py.txt`): 0 violaciones WCAG 2.2 A/AA en 20 estados (5 pantallas × ES/GL × 1280/320 px).
**Sigue pendiente**: Firefox/WebKit (no disponibles aquí), lector de pantalla y dispositivos reales, pantallas de Cofradía/Patrimonio/Instalaciones/Trayectoria, la ficha de tienda con catálogo real, procesión visual, tutorial/enciclopedia/portada, revisión humana del gallego, y conectar este flujo a la página real del juego.
