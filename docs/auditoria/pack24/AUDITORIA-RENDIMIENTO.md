# Auditoría de rendimiento — Pack 24

## Cómo se midió

- **Lighthouse 12.8.2** con su configuración por defecto para móvil (Moto G Power simulado, CPU 4×, red 4G lenta
  simulada) y `scripts/medir_rendimiento.py` (cada versión servida como GitHub Pages: prefijo, gzip y caché de 10 min).
- **3 pasadas** por versión y página, alternando versiones; se da la **mediana**. Mismo equipo y condiciones para todas.
- Versiones: **producción** = `main` (`bcd75de`, solo 20 páginas: Trivial y Manager no existen allí) · **antes** =
  candidata al empezar este pack (`e90ee4e`) · **final** = esta rama.
- YouTube no está disponible desde este entorno (su coste no cuenta en Inicio, igual para las tres versiones).
  Para medirlo con YouTube real: GitHub → Actions → «Medir rendimiento».
- Una primera tanda se descartó porque coincidió con la simulación del Manager (CPU ocupada).

## Resultados (mediana de 3; móvil)

| Página | Versión | Rendimiento | LCP | TBT | CLS | Peso |
|---|---|---|---|---|---|---|
| Inicio | producción | 88 | 2,85 s | 242 ms | 0 | 697 KiB |
| | antes | 93 | 3,08 s | 27 ms | 0 | 646 KiB |
| | final | 93 | 3,15 s | 7 ms | 0 | 646 KiB |
| Galería | producción | 97 | 2,26 s | 107 ms | 0 | 565 KiB |
| | antes | 94 | 3,15 s* | 25 ms | 0 | 569 KiB* |
| | final | 92 | 3,30 s | 31 ms | 0 | 569 KiB |
| Procesión | producción | 98 | 2,26 s | 0 ms | 0 | 342 KiB |
| | antes | 96 | 2,78 s | 0 ms | 0 | 307 KiB |
| | final | 95 | 2,85 s | 29 ms | 0 | 307 KiB |
| Trivial | antes | 94 | 3,00 s | 55 ms | **0,043** | 338 KiB |
| | final | 94 | 3,00 s | 79 ms | **0** | 338 KiB |
| Cofradía Manager | antes | 92 | 3,23 s* | 80 ms | 0 | 505 KiB* |
| | final | 93 | 3,23 s | 49 ms | 0 | 505 KiB |

\* En algunas pasadas la versión «antes» pesaba el doble (Galería 1.019 KiB y LCP 6,2 s; Manager 988 KiB y LCP
6,2–6,5 s): eran los JPG de los fondos descargados además de su WebP (INC-P24-008). Con la versión final no ha vuelto a
pasar en ninguna medición, y REN-05 lo comprueba con red y CPU lentas.

## Mejoras reales de este pack

1. **Fondos sin doble descarga** (INC-P24-008): hasta ≈480 KB menos por página interior con conexión lenta, también en la
   web publicada hoy cuando se fusione.
2. **CLS del Trivial 0,043 → 0** (INC-P24-009): presentación en el HTML y hueco reservado.
3. Probado y **descartado**: quitar la carga diferida de la primera foto de la galería y de la portada del Manager. En
   Lighthouse no mejoró (galería +150 ms), así que se dejó como estaba.

## Diferencias que vienen de antes de este pack (cadena de PR #9–#16)

Galería y Procesión tienen un LCP ≈0,5–0,9 s mayor que producción. El LCP de Procesión es la cabecera y el retraso está
en el pintado (1,33 → 1,73 s): el HTML de las páginas pasó de ≈44 a ≈55 KB comprimidos con el pie nuevo, la agenda y el
acceso al archivo (presupuesto `html_gz_kb` 56). Siguen por encima de 90. Propuesta para un pack de rendimiento: sacar
del HTML común lo que no se ve en la primera pantalla (pie y agenda en un JSON que se pide después) y volver a medir.

## Presupuestos

Se mantienen por tipo de página (`scripts/comprobar.py`, `PRESUPUESTO`): página 210/56 KB, página con contenido propio
235/62, 404 240/60, juego 390/110, simulador 600/165, datos de juego 35 KB gz, datos de carrera 42 KB gz, banco de
preguntas 40 KB gz. Todos se cumplen. Los motores de los juegos solo se cargan en sus páginas (JUE-PUB).

## Fotografías y vídeo

- 70 JPG originales y 229 versiones WebP (400–1600 px), con medidas declaradas y sin metadatos (`scripts/imagenes.py`).
  El barrido no encontró imágenes sin `alt` ni sin medidas. Los originales se conservan. No se ha recortado ninguna foto
  de los Titulares.
- AVIF y `content-visibility` ya se evaluaron y se descartaron (`docs/rendimiento.md`).
- Vídeo: YouTube (no hay archivos de vídeo propios). Empieza a cargarse después de pintar la foto de portada, tiene
  botón de pausa visible y respeta «reducir movimiento» (VID-01–09). Con conexión lenta o sin YouTube queda la foto.
