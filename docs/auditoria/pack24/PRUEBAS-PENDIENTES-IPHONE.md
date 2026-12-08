# Comprobaciones para hacer desde un iPhone (Edgar) — Pack 24

**Lo que NO se ha podido comprobar**: Safari ni WebKit (no se pueden instalar en este entorno y en GitHub Actions no
llegan a ejecutarse mientras falle el paso de seguridad, INC-P24-005), Firefox, un iPhone real, VoiceOver ni otros
lectores de pantalla. Todo lo demás se ha probado con **Chromium automatizado**, simulando móviles por anchura
(320, 375, 390, 430 px) y tablet (768 px). Eso no equivale a un dispositivo físico.

Abre la **vista previa** (enlace en el PR) en Safari del iPhone. Si algo falla, haz una captura y apunta el modelo,
la versión de iOS y el paso.

## Diez minutos, en este orden

1. **Portada**: el vídeo arranca solo, se puede pausar con el botón y la foto de portada aparece si no hay vídeo.
   Con «Reducir movimiento» activado (Ajustes → Accesibilidad → Movimiento) el vídeo no debe arrancar solo.
2. **Evangelio**: sale la fecha de hoy y el título litúrgico se lee bien, sin cortarse, en vertical y en horizontal.
3. **Tamaño de texto**: Ajustes → Pantalla → Tamaño del texto al máximo y en Safari «aA» → 150 %: la portada, el
   Evangelio y el menú se leen y no hay que desplazarse en horizontal.
4. **Menú**: se abre y se cierra, y cada sección se abre con un toque.
5. **Galería**: abre una foto, pasa a la siguiente y cierra el visor.
6. **Trivial**: «Partida rápida» de 10 preguntas hasta el final; los botones responden a la primera.
7. **Cofradía Manager**: «Nueva partida → Temporada independiente», juega dos semanas, abre el menú de departamentos
   (desplegable) y entra en Centro procesional. Después «Partida → Guardar en la ranura 1», cierra Safari y vuelve:
   «Continuar» debe recuperar la semana.
8. **Exportar partida** en el Manager: comprueba que se descarga el archivo (en iPhone va a «Descargas»).
9. **Idioma**: cambia a Galego y vuelve: el texto cambia sin recargar la página.
10. **VoiceOver** (Ajustes → Accesibilidad → VoiceOver, triple clic del botón lateral para activarlo y desactivarlo):
    en la portada, desliza a la derecha: debe leer el menú, el título y el Evangelio en orden y con sentido.

Si todo va bien, escribe en el PR: «Comprobado en iPhone <modelo>, iOS <versión>, <fecha>».
