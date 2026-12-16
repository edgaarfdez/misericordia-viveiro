# Rendimiento de la web

El informe completo con mediciones, del 6 de diciembre de 2026, está en el informe de rendimiento. Aquí va lo necesario para mantener la web rápida.

## Qué hace rápida la primera pantalla

| Medida | Por qué | Dónde |
|---|---|---|
| **El arranque va en tareas cortas** (`await ceder()` en `iniciar`) | Menos bloqueo del hilo principal en móvil: en laboratorio, el 16-12-2026, TBT de 276 a 97 ms y rendimiento móvil de 92 a 97 (mediana de 5 pasadas); ordenador 100 | `plantilla.html` |
| **Primero se pinta, después se arranca.** El JavaScript principal se ejecuta justo después del primer pintado | La foto de portada no espera a que se rellenen noticias, agenda o calendario | `plantilla.html` (`iniciar`) |
| El idioma se fija en la cabecera, antes de pintar | Evita que el gallego aparezca un instante en castellano | Primer `<script>` de `plantilla.html` |
| La foto del Evangelio y la cuenta atrás ya vienen en el HTML | Su hueco existe desde el primer pintado: nada se desplaza (CLS 0) | `paginas.mjs` y el script junto a `#reloj` |
| Fotos del tamaño justo: versiones de 400, 720, 860, 1080 y 1600 px (portada también 1400; logotipo 96 y 160), con `sizes` medidos | Un móvil de 412 px a 1,75× necesita 721 px: sin la de 860 se descargaba la de 1080 | `imagenes.py`, `SIZES` en `paginas.mjs` |
| La portada tiene en cuenta el recorte del vídeo (`object-fit: cover`) y su precarga usa exactamente los mismos `srcset`/`sizes` | Si no coinciden, el navegador descarga la foto dos veces | `PORTADA_SIZES` en `paginas.mjs` |
| YouTube empieza a cargarse en cuanto la foto de portada está pintada (como mucho 2,5 s después) | El reproductor (≈1,1 MB de terceros) no compite con la foto | `plantilla.html` (`cargarYT`) |
| Sin maquetación forzada al cargar: la escala del vídeo se calcula en el `ResizeObserver` y las direcciones se fijan al primer cambio de sección | Ahorra trabajo del hilo principal justo cuando más se nota | `plantilla.html` |
| Fuente de texto recortada a los pesos 400-700 (51 → 35 KB); precarga de las tres fuentes de la primera pantalla | Menos bytes compitiendo con la foto; sin la precarga de Cormorant el LCP empeora | `scripts/fuentes.py`, `fuentes/` |

`comprobar.py` comprueba en cada publicación que la precarga coincide con la foto, que la foto del Evangelio llega con sus medidas, que la cuenta atrás tiene fecha y que se usa la fuente recortada.

## Al añadir o cambiar cosas

- **Fotos nuevas**: `python3 scripts/imagenes.py` genera todas las versiones y quita los metadatos. Si una foto se muestra a un tamaño distinto del habitual, añade su `sizes` en `SIZES` (`paginas.mjs`) o, para una sola imagen, con `data-sizes="…"` en la plantilla.
- **Algo nuevo en la primera pantalla de Inicio que dependa del JavaScript** (texto, foto o caja cuyo tamaño cambie): debe venir ya en el HTML generado. Si no, se desplazará al arrancar.
- **Fuentes**: un peso nuevo de la fuente de texto fuera de 400-700 obliga a cambiar el recorte en `scripts/fuentes.py`.

## Cómo medir

GitHub → Actions → **Medir rendimiento** → Run workflow. La tarea sirve cada versión igual que GitHub Pages, en la misma máquina, con varias pasadas alternadas y **con YouTube real**. Mide también la web publicada, compara Chrome con el motor de Safari y el consumo de CPU y datos. El resumen aparece en la propia ejecución.

En local se puede medir con `python3 scripts/medir_rendimiento.py --sitio nombre=_site` (Lighthouse instalado).

Hay que comparar siempre versiones medidas en las mismas condiciones. Las cifras absolutas cambian según la máquina, la red y la herramienta: PageSpeed Insights, Lighthouse local o GitHub Actions.

## Evaluado y no aplicado (sin beneficio medible o con coste mayor)

- **AVIF.** Con la misma calidad objetiva (SSIM), ahorra solo un 7 % en la portada y un 10-20 % en el resto. A cambio, duplica los archivos y su decodificación pesa más en móviles, sobre todo en Safari.
- **`content-visibility: auto`** en los bloques de Inicio fuera de pantalla: sin diferencia medible (TBT 184 frente a 180 ms, el mismo LCP).
- **Minificar CSS y HTML.** Ahorra de 1 a 3 KB comprimidos de 47. Quitar comentarios del JavaScript sin una herramienta es arriesgado.
- **CSS y JavaScript en archivos aparte, cacheables entre páginas.** GitHub Pages fija una caché de solo 10 minutos y la web cambia de sección sin recargar. Saldría una petición más, que bloquearía el pintado en la primera visita, a cambio de ahorrar unos 30 KB solo en recargas completas.
