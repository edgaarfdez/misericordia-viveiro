# Auditoría de accesibilidad — Pack 24 (referencia: WCAG 2.2 AA)

**Alcance real**: pruebas automáticas en Chromium y revisión del código. **No** se ha probado con VoiceOver,
TalkBack, NVDA ni JAWS, ni en Safari o un iPhone real. Que axe no encuentre errores **no** significa conformidad
WCAG completa: muchos criterios (orden de lectura con sentido, textos alternativos adecuados, comprensión) requieren
revisión humana.

## Qué se ha comprobado

| Criterio | Cómo | Resultado |
|---|---|---|
| Infracciones automáticas (A/AA, 2.0–2.2) | axe en las 69 páginas a 390 y 1440 px; axe en cada pantalla del Trivial (A11Y-05) y del Manager (A11Y-06) | 0 infracciones |
| Reflujo (1.4.10) | Barrido a 320 px | Sin desbordes horizontales en ninguna página |
| Espaciado de texto (1.4.12) | LEC-03 (nueva) con interlineado 1,5, letras 0,12 em y palabras 0,16 em | Sin cortes en el Evangelio, 320–1440 px |
| Interlineado y tamaño para personas mayores | LEC-01 | Corregido el Evangelio; quedan las notas «pendiente» de 13 px (excepción registrada hasta el 31-1-2027, decisión de diseño) |
| Teclado, orden y visibilidad del foco | TEC-01–03, MEN-01–02, pruebas de los juegos | Correcto |
| Diálogos | Visor de la galería y diálogos de los juegos (modales nativos, foco dentro, Escape) | Correcto |
| Anuncios dinámicos | Regiones `role=status` en juegos y buscadores | Presentes |
| Movimiento reducido | MOV-01 y pruebas de los juegos | Sin animaciones; el vídeo no arranca solo |
| Objetivos táctiles | 44 px en los juegos (CMG-FIN) y axe 2.5.8 | Correcto |
| Alternativas al color | Estados con icono y texto (juegos, avisos) | Correcto |
| Textos alternativos | Todas las imágenes tienen `alt` (las decorativas, vacío) | Presente; su calidad se revisó al crearlos |

## Para personas mayores
- Texto de lectura ≥ 16 px y botones grandes; el calendario y el Evangelio se pueden leer sin desplegar nada técnico.
- Pendiente de decisión: subir a 16 px las notas de «pendiente de confirmación» (INC-P24-011).
- Recomendado: pedir a dos o tres hermanos mayores que hagan las comprobaciones de `PRUEBAS-PENDIENTES-IPHONE.md`.
