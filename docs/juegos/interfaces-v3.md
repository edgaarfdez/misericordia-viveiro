# Interfaces V3 (CMV3-13) — modelo sin pantalla

Módulo `manager-interfaz.js` (lógica pura, sin DOM) y datos en `scripts/datos-prueba/interfaces/` (copia de `13_INTERFACES/03_DATOS`). Pruebas: `node scripts/pruebas_interfaz.mjs` → 6/6 (INT-A01..A02, B01, C01..C03; T13-01..03).

**Estado: PARCIAL.** Existe el modelo comprobable; NO existe la capa visual V3 (HTML/CSS/eventos), por lo que ninguna pantalla queda demostrada.

## Cubierto
- **A · Navegación y cabecera**: ocho destinos (tokens.json); escritorio con menú lateral; móvil con barra inferior Inicio/Agenda/Tienda/Trayectoria + Más (propuesta técnica, corte 768 px); cambiar idioma/ajustes conserva la posición; cabecera con dinero libre, cofrades (desconocido ≠ 0), fecha y acciones, y «avanzar semana» según el reloj; formatos de dinero y fecha ES/GL.
- **B · Inventario**: 74 vistas validadas (campos obligatorios, sin menús nuevos); cada vista se conecta a porciones reales del estado (economía, patrimonio, agenda/procesión, tienda…); estados vacío/datos/sin motor; Descubre Viveiro, Cofradías, Entorno e Iglesias quedan «sin motor» (sin catálogo).
- **C · Accesibilidad e idiomas**: diálogos con pila de foco (Escape devuelve el foco al botón de origen, no cierra mientras se procesa), atajos desactivados al escribir, reflow a 320 px/200 % con cabecera que no tapa el foco, contraste calculado (el dorado NO pasa sobre marfil), idioma sin tocar estado, premios, pedido ni RNG; 253 mensajes del motor con ES y GL.

## Pendiente
Capa visual y portada (foto autorizada), tareas accionables de Inicio y presupuesto desplegable, tienda/fichas con fotografía, tutorial, enciclopedia, notificaciones, animaciones de logros, aria-live real, alt ES/GL de imágenes, revisión del gallego por una persona (las 74 traducciones siguen como propuesta), nombres GL de Economía y Trayectoria sin fuente, pruebas en navegador (teclado, móvil, lector de pantalla), SECCION_51 citada pero no incluida en el kit.
