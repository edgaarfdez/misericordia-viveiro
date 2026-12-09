# Logros y niveles V3 (CMV3-06)

Rama `cmv3-04-cofrades-cuotas` (apilada: 02 → 03 → 04 → 05 → 06). Módulo sin DOM `secciones/juegos/manager-progresion.js` (porción `progresion`, propietario «progresion»); **no cargado por ninguna página**. Pruebas: `node scripts/pruebas_progresion.mjs` (PRO-A01..A09; T06-01..03 = A01..A03). Datos del kit copiados en `scripts/datos-prueba/progresion/`.

## Aprobado y comprobado
- 100 niveles con XP acumulada 100(n−1)+5(n−1)(n−2)/2: los 100 umbrales coinciden con `niveles.json`; nivel 100 = 34.155 XP.
- Premios de nivel (11) = 17.950 €; logros 40/30/20/10 × 100/250/500/2.500 € = 46.500 € y 9.800 XP; total 64.450 €, ámbito «recompensa», nunca ingreso ordinario ni recortado (`auditarRecompensas`).
- Subir varios niveles en una operación los procesa en orden, con un premio por nivel (marcador `premiosNivel` + movimiento `nivel:N`); la XP solo entra con id de fuente único (`xpFuentes`), nunca baja y el invariante exige `xp = Σ fuentes` y `nivel = nivelDe(xp)`.
- Evaluación al completar la operación (`evaluar-logros` por momento entrega/cierre/acto/hito), nunca por render; condiciones como datos (`all/any/metrica`), tri-estado (dato desconocido no cumple), requisitos previos y detección de circularidad; el avance parcial y los objetivos destacados no cobran.
- Perfil: `exportarPerfil` sin dinero; `importar-perfil` solo añade reconocimientos (no paga, no da XP, no marca logros de la carrera); una carrera nueva no hereda caja, XP ni premios. Tarjeta de resultados manual sin nombres ni garantía anti trampas.

## No recuperado / pendiente (no inventado)
- **Los 100 ACH_001–ACH_100 originales** (nombres, condiciones, datos, ámbito): todos «no_recuperado». Un logro sin entrada completa o con recompensa distinta de la aprobada no se evalúa ni paga (T06-03). Los logros de las pruebas son fixtures inventados. `validarCatalogoLogros` nunca declara completo un catálogo parcial.
- **XP faltante:** los logros aportan 9.800 de 34.155; faltan 24.355. Las demás fuentes (valoración anual, proyectos completados) no están definidas: solo existen si `ctx.config.fuentesXp` las autoriza con tope por evento. El nivel 100 **no** se declara alcanzable (`auditarXp`).
- Ámbito original del premio (carrera frente a perfil local): propuesta conservadora aplicada (una vez por carrera, sin herencia); requiere validación antes de cerrar el bloque.
- Diez récords personales, rangos de experiencia con nombre, objetivos personales editables, notificaciones/animación y pantalla Trayectoria: sin datos o sin UI.
- Alcanzabilidad de los logros difíciles (necesita las condiciones reales); revisión independiente; sin conectar al motor 2.0 ni al reloj (09).
