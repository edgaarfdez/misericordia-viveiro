/* Textos de la interfaz de Cofradía Manager, en castellano y gallego (los de equipos, patrimonio, acontecimientos…
 * van en los datos del juego). */
(function (global) {
  "use strict";
  global.ManagerTextos = Object.freeze({
    es: {
      cargando: "Cargando la temporada…", errorCarga: "No se ha podido cargar el juego. Comprueba la conexión y vuelve a intentarlo.", reintentar: "Volver a intentarlo",
      titulo: "Cofradía Manager", subtitulo: "Misericordia · Temporada 2027",
      intro: "Te pones en el papel del Cofrade Mayor (en los Estatutos, «Cofrade Mayor»). Quedan doce semanas para el Jueves Santo y tienes que preparar la Procesión de la Misericordia: cuadrillas, patrimonio, bandas, cortejo, recorrido y todo lo que surja por el camino. No podrás hacerlo todo: elige bien.",
      aviso: "Simulador: los equipos, las cifras, los recursos y los acontecimientos son ficticios. Los datos reales (fechas oficiales, Titulares, bandas, recorrido) se señalan como tales.",
      nueva: "Nueva temporada", continuar: "Continuar la partida guardada", importar: "Importar una partida (.json)", eligeDificultad: "Elige la dificultad", empezar: "Empezar la temporada",
      comoSeJuega: "Cómo se juega",
      reglas: ["Cada turno es una semana, de enero al Jueves Santo. Cada semana tienes puntos de acción: 5 en Hermano principiante y experimentado, 3 en Hermano Mayor. Cada actividad gasta 1, 2 o 3 puntos según su coste, igual en todas las dificultades; si no te quedan puntos suficientes, aparece bloqueada con el motivo. Los turnos mensuales de la carrera tienen su propio contador: 5 acciones en principiante y 4 en experimentado y Hermano Mayor.", "Las acciones cuestan recursos (euros del juego) y cansan a los equipos. Un equipo cansado rinde menos.", "Cada semana pueden surgir acontecimientos: elige cómo responder. Tus decisiones tienen consecuencias.", "Hay plazos: algunas tareas solo se pueden hacer en ciertas semanas (los ensayos, en Cuaresma; el montaje de los tronos, al final).", "El Jueves Santo decides, fase a fase, si la procesión sale. Suspenderla por seguridad o por el cuidado de las imágenes no es una derrota.", "Al final verás el informe de la temporada. Cada partida es distinta."],
      semilla: "Semilla (opcional, para repetir una partida)",
      // HUD
      semana: (n, t) => `Semana ${n} de ${t}`, diasJueves: n => n === 1 ? "1 día para el Jueves Santo" : `${n} días para el Jueves Santo`, acciones: "Acciones", recursos: "Recursos", recursosAyuda: "Euros simulados del juego: no son las cuentas de la Cofradía.", preparacion: "Preparación",
      accionesQuedan: (n, t) => `${n} de ${t} acciones disponibles esta semana`,
      terminarSemana: n => `Terminar la semana ${n}`, irJueves: "Ir al Jueves Santo", seguroTerminar: n => `Te quedan ${n} ${n === 1 ? "acción" : "acciones"} sin usar. ¿Terminar la semana igualmente?`, siTerminar: "Sí, terminar", noSeguir: "No, seguir",
      partida: "Partida", guardar: "Guardar en este dispositivo", guardada: "Partida guardada en este navegador.", autoGuardar: "Guardar automáticamente al terminar cada semana", exportar: "Exportar la partida (.json)", borrar: "Borrar la partida guardada", borrada: "Partida guardada borrada.", salir: "Salir al menú del juego", guardarAyuda: "Se guarda solo en este navegador. Nada se envía a ningún sitio.",
      importada: "Partida importada.", importError: m => `No se ha podido importar: ${m}.`,
      // Pestañas
      tabs: { panel: "Panel", equipos: "Equipos", patrimonio: "Patrimonio", bandas: "Bandas", cortejo: "Cortejo", recorrido: "Recorrido", gj: "Grupo Joven", calendario: "Calendario", tablon: "Tablón" },
      // Panel
      estadoGeneral: "Estado general", proximos: "Próximos acontecimientos", pendientes: "Actividades pendientes", novedades: "Tablón de novedades", consejos: "Consejos", alertas: "Avisos", decisiones: "Decisiones rápidas",
      areas: { equipos: "Equipos", patrimonio: "Patrimonio", bandas: "Bandas", cortejo: "Cortejo", recorrido: "Recorrido y seguridad", comunicacion: "Comunicación", gj: "Grupo Joven" },
      hasta: n => `antes de la semana ${n + 1}`, vencida: "fuera de plazo", hecha: "hecha", prevision: (p, a, b) => `Previsión de lluvia para el Jueves Santo: ${p} % (entre ${a} y ${b} %)`, sinPrevision: "La previsión del Jueves Santo se conocerá en las últimas semanas.",
      historialRec: "Recursos semana a semana",
      sinNovedades: "Todavía no hay novedades.",
      // Equipos
      miembros: "Personas", objetivo: n => `objetivo ${n}`, disponibilidad: "Disponibilidad", experiencia: "Experiencia", carga: "Carga de trabajo", ensayos: n => n === 1 ? "1 ensayo" : `${n} ensayos`,
      nivelCarga: v => v >= 80 ? "agotado" : v >= 60 ? "muy cargado" : v >= 35 ? "ocupado" : "con margen",
      aviso80: "Equipo agotado: rinde menos y pueden fallar personas.",
      noPuntua: "El juego mide la organización de los equipos, nunca la fe ni la valía de nadie.",
      // Patrimonio
      estados: { pendiente: "Pendiente de revisión", necesita: "Necesita mantenimiento", preparacion: "En preparación", revisado: "Revisado", listo: "Preparado para la procesión" },
      responsable: "Equipo", preparar: "Preparar", ventana: (a, b) => `semanas ${a}–${b}`, requiereMaterial: "Requiere el material de montaje preparado",
      imagenesNota: "Las imágenes de los Sagrados Titulares nunca se tocan en el juego: solo se puede pedir una revisión a profesionales de la conservación, con autorización del Obispado.",
      fotoDe: "Foto: María Simón",
      // Bandas
      confirmada: "Confirmada", sinConfirmar: "Sin confirmar", coordinacion: "Coordinación", acompana: "Acompaña", verificada: "Denominación verificada",
      bandasNota: "Bandas que acompañaron la procesión en 2026; las de 2027 están por confirmar. El juego no reproduce música.",
      // Cortejo
      cortejoIntro: "Ordena el cortejo y apruébalo antes del Jueves Santo. Es un esquema simplificado del juego, no el orden litúrgico y procesional completo.",
      subir: x => `Subir: ${x}`, bajar: x => `Bajar: ${x}`, aprobado: "Orden aprobado", bienColocado: "en su sitio", malColocado: "fuera de su sitio", pista: "Pista",
      cortejoListo: "El orden es correcto: ya puedes aprobarlo.", cortejoMal: n => `Hay ${n} elementos fuera de su sitio.`, preparacionElem: "Preparación",
      // Recorrido
      recorridoIntro: "Recorrido de 2026 (pendiente de confirmación oficial para 2027). Plano esquemático, no a escala.", tramo: "Tramo", estadoTramo: v => v >= 75 ? "bien preparado" : v >= 55 ? "revisado" : v >= 35 ? "con detalles pendientes" : "sin revisar",
      planB: "Recorrido corto autorizado", planLluvia: "Plan de lluvia", si: "sí", no: "no", seguridad: "Seguridad",
      // Grupo Joven
      gjIntro: "El relevo generacional de la Cofradía. Las propuestas no gastan acciones, pero sí recursos y tiempo del Grupo Joven. Una por semana; si combinas dos con afinidad, rinden más.",
      aceptar: "Aceptar", aplazar: "Aplazar", combinar: "Combinar las dos", sinergia: "Combinan bien", enMarcha: "En marcha", terminadas: "Terminadas", termina: n => `termina en la semana ${n}`, sinPropuestas: "No hay propuestas nuevas esta semana.", gjSemana: "Esta semana el Grupo Joven ya tiene un proyecto en marcha.", coste: "Coste", duracion: n => n === 1 ? "1 semana" : `${n} semanas`,
      // Calendario
      tipos: { confirmado: "Dato oficial o histórico", liturgico: "Calendario litúrgico", tradicion: "Tradición documentada (fecha prevista)", juego: "Fecha del juego" }, ahora: "Semana actual",
      // Tablón
      reg: {
        inicio: "Empieza la temporada.", semana: n => `Empieza la semana ${n}.`, accion: (a, o, v) => `${a}${o ? ": " + o : ""}${v != null ? ` (${v})` : ""}.`, evento: (t, o) => `${t}: ${o}.`, plazo: t => `Fuera de plazo: ${t}.`, gj: t => `El Grupo Joven empieza: ${t}.`, "gj-hecha": t => `El Grupo Joven termina: ${t}.`, "gj-aplazar": t => `Propuesta aplazada: ${t}.`, jueves: "¡Llega el Jueves Santo!", fin: "Temporada terminada.", azar: ok => ok ? "Salió bien." : "No salió como se esperaba."
      },
      captados: n => `+${n} personas`, avance: n => `+${n} %`, averias: n => n ? `${n} con incidencias` : "todo en orden",
      // Acciones
      sinPuntos: (c, q) => `Cuesta ${c} ${c === 1 ? "punto" : "puntos"} de acción y te quedan ${q}.`, motivos: { "sin-acciones": "No te quedan puntos de acción esta semana", "sin-recursos": "No hay recursos suficientes", pronto: "Todavía no es el momento", tarde: "Ya ha pasado el plazo", hecha: "Ya está hecho", "esta-semana": "Ya lo has hecho esta semana", requisito: "Falta un paso previo", "sin-carga": "El equipo no lo necesita", "no-necesita": "No necesita mantenimiento", "sin-revisar": "Primero hay que revisarlo", "sin-confirmar": "Primero, confirma la banda", orden: "El orden todavía no es correcto", acontecimiento: "Resuelve antes el acontecimiento pendiente", fase: "La temporada de preparación ya ha terminado" },
      accionHecha: a => `Hecho: ${a}.`, costeAcc: n => n === 1 ? "1 acción" : `${n} acciones`, costeRec: n => `${n} recursos`, gratis: "sin coste de recursos", mas: "Más opciones",
      // Acontecimientos
      tipoEv: { positivo: "Buena noticia", negativo: "Imprevisto", neutro: "Decisión" }, acontecimiento: (i, n) => n > 1 ? `Acontecimiento ${i} de ${n}` : "Acontecimiento", seguir: "Continuar", sinRecursos: "No hay recursos suficientes",
      // Jueves Santo
      jueves: "Jueves Santo · 25 de marzo de 2027", juevesIntro: "La salida está prevista a las 23:45 desde la Capilla de la Misericordia. Revisa cada aspecto y decide.",
      fases: { meteo: "El tiempo", llevadores: "Llevadores", patrimonio: "Patrimonio y enseres", bandas: "Bandas", cortejo: "Cortejo", seguridad: "Seguridad", decision: "La decisión", procesion: "La procesión", regreso: "Regreso a la Capilla", evaluacion: "Informe" },
      cielos: { despejado: "Cielo despejado", nubes: "Nubes, sin lluvia", inestable: "Cielo inestable, amenaza lluvia", llovizna: "Llovizna", lluvia: "Lluvia", fuerte: "Lluvia fuerte" },
      probLluvia: p => `Probabilidad de lluvia durante la procesión: ${p} %`, riesgo: r => `Riesgo para las personas y las imágenes: ${r >= 60 ? "alto" : r >= 40 ? "importante" : r >= 25 ? "moderado" : "bajo"} (${r} %)`,
      presentes: (n, o) => `${n} de ${o} llevadores`, minimoSeguro: n => `mínimo seguro: ${n}`,
      opJ: {
        mantener: ["Mantener el plan", "Sin cambios por ahora."], avisar: ["Avisar a todos de una posible espera", "Los participantes vienen preparados para esperar."],
        confirmar: ["Confirmar y seguir", "Todo en orden."], reserva: ["Llamar a colaboradores con experiencia", "Completan las cuadrillas."], "relevos-cortos": ["Salir con relevos más cortos", "Más esfuerzo para cada llevador."], "un-paso": ["Que salga solo el paso que está completo", "El otro se queda en la Capilla."],
        "solo-preparado": ["Salir solo con lo que está preparado", "El trono que no está montado no sale."], "suspender-paso": ["Dejar en la Capilla el paso sin preparar", "La seguridad, primero."], urgente: ["Resolverlo deprisa con el equipo de montaje", "Quince minutos de retraso."], "sin-elemento": ["Salir sin ese elemento", "El cortejo saldrá incompleto."],
        "reunion-rapida": ["Reunión rápida con las bandas", "Diez minutos para ajustar tiempos."], seguir: ["Seguir así", "Ya se ajustarán por el camino."],
        "ordenar-ahora": ["Ordenar el cortejo ahora", "Quince minutos de retraso."],
        refuerzo: ["Reforzar los tramos flojos", "Diez minutos de retraso."], precaucion: ["Salir y extremar la precaución", "Sin retraso, con más riesgo."],
        salir: ["Salir a la hora", "El cortejo se pone en marcha."], esperar: ["Esperar media hora y volver a mirar el cielo", "Treinta minutos de espera."], "recorrido-corto": ["Salir con el recorrido corto autorizado", "Puente de la Misericordia, Travesía da Mariña y regreso."], suspender: ["Suspender la salida", "Acto en el interior de la Capilla."],
        avanzar: ["Avanzar", ""], regresar: ["Regresar ya a la Capilla", "Por el camino más corto del recorrido."], fundas: ["Cubrir los pasos con las fundas y seguir con precaución", "El plan de lluvia sirve para esto."], "continuar-sin": ["Seguir sin protección", "Las imágenes quedan expuestas."], continuar: ["Continuar", ""]
      },
      sinPreparar: "Sin preparar", todoListo: "Todo preparado.", bandasSinConfirmar: "Sin confirmar (no vendrán)", pocaCoord: "Con poca coordinación", ordenOk: "Orden aprobado.", ordenNo: "El orden no está aprobado.", tramosFlojos: "Tramos con detalles pendientes",
      empiezaLluvia: "Empieza a llover sobre el cortejo.", enTramo: t => `Tramo: ${t}`, salida: h => `Salida: ${h}`, llegada: h => `Llegada a la Capilla: ${h}`, retraso: m => `Retraso acumulado: ${m} minutos`,
      suspendidaTxt: "La procesión no sale. Los cofrades rezan juntos en el interior de la Capilla ante el Santísimo Ecce-Homo y Nuestra Señora de la Clemencia.", entradaTxt: "Los pasos entran en la Capilla de la Misericordia. Termina la procesión.",
      verInforme: "Ver el informe de la temporada",
      // Informe
      informe: "Informe de la temporada 2027", niveles: { ejemplar: "Temporada ejemplar", "muy-buena": "Muy buena temporada", buena: "Buena temporada", mejorable: "Temporada mejorable", dificil: "Temporada difícil" },
      indicadores: { organizacion: "Organización", equipos: "Preparación de los equipos", musica: "Coordinación musical", patrimonio: "Conservación patrimonial", recursos: "Gestión responsable de recursos", comunicacion: "Comunicación", grupoJoven: "Participación del Grupo Joven", imprevistos: "Respuesta ante imprevistos", seguridad: "Seguridad", tareas: "Tareas completadas" },
      resumenSalio: "La procesión salió y volvió a la Capilla.", resumenCorto: "La procesión salió con el recorrido corto autorizado.", resumenRegreso: "La lluvia obligó a regresar antes a la Capilla: decisión acertada.", resumenResponsable: "Suspender la salida fue una decisión responsable: la seguridad de las personas y el cuidado de las imágenes van primero.", resumenEvitable: "Se suspendió con un riesgo bajo: la próxima vez, valora esperar.", resumenImprudente: "Se salió con un riesgo alto: por buena que fuera la preparación, la seguridad pesa más que cualquier puntuación.", soloUnPaso: "Solo salió uno de los pasos.",
      tareasHechas: (a, b) => `${a} de ${b} tareas completadas`, decisionesClave: "Decisiones importantes", recomendaciones: "Para la próxima temporada", sinClaves: "Ninguna decisión destacada.",
      reco: { ensayos: "Empieza antes los ensayos y repártelos en varias semanas.", captacion: "Capta llevadores antes de la Cuaresma: las cuadrillas necesitan unos 70 por trono.", patrimonio: "Haz pronto la revisión general: así hay tiempo para el mantenimiento.", bandas: "Confirma las bandas pronto y ensaya con ellas.", cortejo: "Ordena y aprueba el cortejo antes de la Semana Santa.", recursos: "Equilibra el gasto: ni quedarse sin recursos ni guardarlos todos.", descansos: "Programa descansos: los equipos agotados rinden menos.", lluvia: "Prepara un plan de lluvia: da opciones si el tiempo empeora.", "grupo-joven": "Da espacio al Grupo Joven: es el relevo de la Cofradía.", comunicacion: "Cuida la comunicación con los hermanos: ayuda a captar y a coordinar.", prudencia: "Ante la lluvia, esperar o suspender es lo responsable." },
      otraTemporada: "Jugar otra temporada", otraDificultad: "Cambiar la dificultad", volverJuegos: "Volver a los juegos", puntuacion: "Valoración global",
      nota: "El informe valora la organización, nunca la devoción ni la vida espiritual de la Cofradía.",
      menuJuego: "Menú del juego"
    },
    gl: {
      cargando: "Cargando a tempada…", errorCarga: "Non se puido cargar o xogo. Comproba a conexión e volve intentalo.", reintentar: "Volver intentalo",
      titulo: "Cofradía Manager", subtitulo: "Misericordia · Tempada 2027",
      intro: "Pós no papel do Cofrade Maior (nos Estatutos, «Cofrade Maior»). Quedan doce semanas para o Xoves Santo e tes que preparar a Procesión da Misericordia: cuadrillas, patrimonio, bandas, cortexo, percorrido e todo o que xurda polo camiño. Non poderás facelo todo: escolle ben.",
      aviso: "Simulador: os equipos, as cifras, os recursos e os acontecementos son ficticios. Os datos reais (datas oficiais, Titulares, bandas, percorrido) sinálanse como tales.",
      nueva: "Nova tempada", continuar: "Continuar a partida gardada", importar: "Importar unha partida (.json)", eligeDificultad: "Escolle a dificultade", empezar: "Comezar a tempada",
      comoSeJuega: "Como se xoga",
      reglas: ["Cada quenda é unha semana, de xaneiro ao Xoves Santo. Cada semana tes puntos de acción: 5 en Irmán principiante e experimentado, 3 en Irmán Maior. Cada actividade gasta 1, 2 ou 3 puntos segundo o seu custo, igual en todas as dificultades; se non che quedan puntos abondo, aparece bloqueada co motivo. As quendas mensuais da carreira teñen o seu propio contador: 5 accións en principiante e 4 en experimentado e Irmán Maior.", "As accións custan recursos (euros do xogo) e cansan os equipos. Un equipo canso rende menos.", "Cada semana poden xurdir acontecementos: escolle como responder. As túas decisións teñen consecuencias.", "Hai prazos: algunhas tarefas só se poden facer en certas semanas (os ensaios, en Coresma; a montaxe dos tronos, ao final).", "O Xoves Santo decides, fase a fase, se a procesión sae. Suspendela por seguridade ou polo coidado das imaxes non é unha derrota.", "Ao final verás o informe da tempada. Cada partida é distinta."],
      semilla: "Semente (opcional, para repetir unha partida)",
      semana: (n, t) => `Semana ${n} de ${t}`, diasJueves: n => n === 1 ? "1 día para o Xoves Santo" : `${n} días para o Xoves Santo`, acciones: "Accións", recursos: "Recursos", recursosAyuda: "Euros simulados do xogo: non son as contas da Confraría.", preparacion: "Preparación",
      accionesQuedan: (n, t) => `${n} de ${t} accións dispoñibles esta semana`,
      terminarSemana: n => `Rematar a semana ${n}`, irJueves: "Ir ao Xoves Santo", seguroTerminar: n => `Quédanche ${n} ${n === 1 ? "acción" : "accións"} sen usar. Rematar a semana igualmente?`, siTerminar: "Si, rematar", noSeguir: "Non, seguir",
      partida: "Partida", guardar: "Gardar neste dispositivo", guardada: "Partida gardada neste navegador.", autoGuardar: "Gardar automaticamente ao rematar cada semana", exportar: "Exportar a partida (.json)", borrar: "Borrar a partida gardada", borrada: "Partida gardada borrada.", salir: "Saír ao menú do xogo", guardarAyuda: "Gárdase só neste navegador. Nada se envía a ningún sitio.",
      importada: "Partida importada.", importError: m => `Non se puido importar: ${m}.`,
      tabs: { panel: "Panel", equipos: "Equipos", patrimonio: "Patrimonio", bandas: "Bandas", cortejo: "Cortexo", recorrido: "Percorrido", gj: "Grupo Mozo", calendario: "Calendario", tablon: "Taboleiro" },
      estadoGeneral: "Estado xeral", proximos: "Próximos acontecementos", pendientes: "Actividades pendentes", novedades: "Taboleiro de novidades", consejos: "Consellos", alertas: "Avisos", decisiones: "Decisións rápidas",
      areas: { equipos: "Equipos", patrimonio: "Patrimonio", bandas: "Bandas", cortejo: "Cortexo", recorrido: "Percorrido e seguridade", comunicacion: "Comunicación", gj: "Grupo Mozo" },
      hasta: n => `antes da semana ${n + 1}`, vencida: "fóra de prazo", hecha: "feita", prevision: (p, a, b) => `Previsión de chuvia para o Xoves Santo: ${p} % (entre ${a} e ${b} %)`, sinPrevision: "A previsión do Xoves Santo coñecerase nas últimas semanas.",
      historialRec: "Recursos semana a semana",
      sinNovedades: "Aínda non hai novidades.",
      miembros: "Persoas", objetivo: n => `obxectivo ${n}`, disponibilidad: "Dispoñibilidade", experiencia: "Experiencia", carga: "Carga de traballo", ensayos: n => n === 1 ? "1 ensaio" : `${n} ensaios`,
      nivelCarga: v => v >= 80 ? "esgotado" : v >= 60 ? "moi cargado" : v >= 35 ? "ocupado" : "con marxe",
      aviso80: "Equipo esgotado: rende menos e poden faltar persoas.",
      noPuntua: "O xogo mide a organización dos equipos, nunca a fe nin a valía de ninguén.",
      estados: { pendiente: "Pendente de revisión", necesita: "Necesita mantemento", preparacion: "En preparación", revisado: "Revisado", listo: "Preparado para a procesión" },
      responsable: "Equipo", preparar: "Preparar", ventana: (a, b) => `semanas ${a}–${b}`, requiereMaterial: "Require o material de montaxe preparado",
      imagenesNota: "As imaxes dos Sagrados Titulares nunca se tocan no xogo: só se pode pedir unha revisión a profesionais da conservación, con autorización do Bispado.",
      fotoDe: "Foto: María Simón",
      confirmada: "Confirmada", sinConfirmar: "Sen confirmar", coordinacion: "Coordinación", acompana: "Acompaña", verificada: "Denominación verificada",
      bandasNota: "Bandas que acompañaron a procesión en 2026; as de 2027 están por confirmar. O xogo non reproduce música.",
      cortejoIntro: "Ordena o cortexo e apróbao antes do Xoves Santo. É un esquema simplificado do xogo, non a orde litúrxica e procesional completa.",
      subir: x => `Subir: ${x}`, bajar: x => `Baixar: ${x}`, aprobado: "Orde aprobada", bienColocado: "no seu sitio", malColocado: "fóra do seu sitio", pista: "Pista",
      cortejoListo: "A orde é correcta: xa podes aprobala.", cortejoMal: n => `Hai ${n} elementos fóra do seu sitio.`, preparacionElem: "Preparación",
      recorridoIntro: "Percorrido de 2026 (pendente de confirmación oficial para 2027). Plano esquemático, non a escala.", tramo: "Tramo", estadoTramo: v => v >= 75 ? "ben preparado" : v >= 55 ? "revisado" : v >= 35 ? "con detalles pendentes" : "sen revisar",
      planB: "Percorrido curto autorizado", planLluvia: "Plan de chuvia", si: "si", no: "non", seguridad: "Seguridade",
      gjIntro: "O relevo xeracional da Confraría. As propostas non gastan accións, pero si recursos e tempo do Grupo Mozo. Unha por semana; se combinas dúas con afinidade, renden máis.",
      aceptar: "Aceptar", aplazar: "Aprazar", combinar: "Combinar as dúas", sinergia: "Combinan ben", enMarcha: "En marcha", terminadas: "Rematadas", termina: n => `remata na semana ${n}`, sinPropuestas: "Non hai propostas novas esta semana.", gjSemana: "Esta semana o Grupo Mozo xa ten un proxecto en marcha.", coste: "Custo", duracion: n => n === 1 ? "1 semana" : `${n} semanas`,
      tipos: { confirmado: "Dato oficial ou histórico", liturgico: "Calendario litúrxico", tradicion: "Tradición documentada (data prevista)", juego: "Data do xogo" }, ahora: "Semana actual",
      reg: {
        inicio: "Comeza a tempada.", semana: n => `Comeza a semana ${n}.`, accion: (a, o, v) => `${a}${o ? ": " + o : ""}${v != null ? ` (${v})` : ""}.`, evento: (t, o) => `${t}: ${o}.`, plazo: t => `Fóra de prazo: ${t}.`, gj: t => `O Grupo Mozo comeza: ${t}.`, "gj-hecha": t => `O Grupo Mozo remata: ${t}.`, "gj-aplazar": t => `Proposta aprazada: ${t}.`, jueves: "Chega o Xoves Santo!", fin: "Tempada rematada.", azar: ok => ok ? "Saíu ben." : "Non saíu como se esperaba."
      },
      captados: n => `+${n} persoas`, avance: n => `+${n} %`, averias: n => n ? `${n} con incidencias` : "todo en orde",
      sinPuntos: (c, q) => `Custa ${c} ${c === 1 ? "punto" : "puntos"} de acción e che quedan ${q}.`, motivos: { "sin-acciones": "Non che quedan puntos de acción esta semana", "sin-recursos": "Non hai recursos abondo", pronto: "Aínda non é o momento", tarde: "Xa pasou o prazo", hecha: "Xa está feito", "esta-semana": "Xa o fixeches esta semana", requisito: "Falta un paso previo", "sin-carga": "O equipo non o necesita", "no-necesita": "Non necesita mantemento", "sin-revisar": "Primeiro hai que revisalo", "sin-confirmar": "Primeiro, confirma a banda", orden: "A orde aínda non é correcta", acontecimiento: "Resolve antes o acontecemento pendente", fase: "A tempada de preparación xa rematou" },
      accionHecha: a => `Feito: ${a}.`, costeAcc: n => n === 1 ? "1 acción" : `${n} accións`, costeRec: n => `${n} recursos`, gratis: "sen custo de recursos", mas: "Máis opcións",
      tipoEv: { positivo: "Boa noticia", negativo: "Imprevisto", neutro: "Decisión" }, acontecimiento: (i, n) => n > 1 ? `Acontecemento ${i} de ${n}` : "Acontecemento", seguir: "Continuar", sinRecursos: "Non hai recursos abondo",
      jueves: "Xoves Santo · 25 de marzo de 2027", juevesIntro: "A saída está prevista ás 23:45 desde a Capela da Misericordia. Revisa cada aspecto e decide.",
      fases: { meteo: "O tempo", llevadores: "Portadores", patrimonio: "Patrimonio e enseres", bandas: "Bandas", cortejo: "Cortexo", seguridad: "Seguridade", decision: "A decisión", procesion: "A procesión", regreso: "Regreso á Capela", evaluacion: "Informe" },
      cielos: { despejado: "Ceo despexado", nubes: "Nubes, sen chuvia", inestable: "Ceo inestable, ameaza chuvia", llovizna: "Babuxa", lluvia: "Chuvia", fuerte: "Chuvia forte" },
      probLluvia: p => `Probabilidade de chuvia durante a procesión: ${p} %`, riesgo: r => `Risco para as persoas e as imaxes: ${r >= 60 ? "alto" : r >= 40 ? "importante" : r >= 25 ? "moderado" : "baixo"} (${r} %)`,
      presentes: (n, o) => `${n} de ${o} portadores`, minimoSeguro: n => `mínimo seguro: ${n}`,
      opJ: {
        mantener: ["Manter o plan", "Sen cambios polo de agora."], avisar: ["Avisar a todos dunha posible espera", "Os participantes veñen preparados para agardar."],
        confirmar: ["Confirmar e seguir", "Todo en orde."], reserva: ["Chamar a colaboradores con experiencia", "Completan as cuadrillas."], "relevos-cortos": ["Saír con relevos máis curtos", "Máis esforzo para cada portador."], "un-paso": ["Que saia só o paso que está completo", "O outro queda na Capela."],
        "solo-preparado": ["Saír só co que está preparado", "O trono que non está montado non sae."], "suspender-paso": ["Deixar na Capela o paso sen preparar", "A seguridade, primeiro."], urgente: ["Resolvelo axiña co equipo de montaxe", "Quince minutos de atraso."], "sin-elemento": ["Saír sen ese elemento", "O cortexo sairá incompleto."],
        "reunion-rapida": ["Reunión rápida coas bandas", "Dez minutos para axustar tempos."], seguir: ["Seguir así", "Xa se axustarán polo camiño."],
        "ordenar-ahora": ["Ordenar o cortexo agora", "Quince minutos de atraso."],
        refuerzo: ["Reforzar os tramos fracos", "Dez minutos de atraso."], precaucion: ["Saír e extremar a precaución", "Sen atraso, con máis risco."],
        salir: ["Saír á hora", "O cortexo ponse en marcha."], esperar: ["Agardar media hora e volver mirar o ceo", "Trinta minutos de espera."], "recorrido-corto": ["Saír co percorrido curto autorizado", "Ponte da Misericordia, Travesía da Mariña e regreso."], suspender: ["Suspender a saída", "Acto no interior da Capela."],
        avanzar: ["Avanzar", ""], regresar: ["Regresar xa á Capela", "Polo camiño máis curto do percorrido."], fundas: ["Cubrir os pasos coas fundas e seguir con precaución", "O plan de chuvia serve para isto."], "continuar-sin": ["Seguir sen protección", "As imaxes quedan expostas."], continuar: ["Continuar", ""]
      },
      sinPreparar: "Sen preparar", todoListo: "Todo preparado.", bandasSinConfirmar: "Sen confirmar (non virán)", pocaCoord: "Con pouca coordinación", ordenOk: "Orde aprobada.", ordenNo: "A orde non está aprobada.", tramosFlojos: "Tramos con detalles pendentes",
      empiezaLluvia: "Comeza a chover sobre o cortexo.", enTramo: t => `Tramo: ${t}`, salida: h => `Saída: ${h}`, llegada: h => `Chegada á Capela: ${h}`, retraso: m => `Atraso acumulado: ${m} minutos`,
      suspendidaTxt: "A procesión non sae. Os cofrades rezan xuntos no interior da Capela ante o Santísimo Ecce-Homo e Nosa Señora da Clemencia.", entradaTxt: "Os pasos entran na Capela da Misericordia. Remata a procesión.",
      verInforme: "Ver o informe da tempada",
      informe: "Informe da tempada 2027", niveles: { ejemplar: "Tempada exemplar", "muy-buena": "Moi boa tempada", buena: "Boa tempada", mejorable: "Tempada mellorable", dificil: "Tempada difícil" },
      indicadores: { organizacion: "Organización", equipos: "Preparación dos equipos", musica: "Coordinación musical", patrimonio: "Conservación patrimonial", recursos: "Xestión responsable de recursos", comunicacion: "Comunicación", grupoJoven: "Participación do Grupo Mozo", imprevistos: "Resposta ante imprevistos", seguridad: "Seguridade", tareas: "Tarefas completadas" },
      resumenSalio: "A procesión saíu e volveu á Capela.", resumenCorto: "A procesión saíu co percorrido curto autorizado.", resumenRegreso: "A chuvia obrigou a regresar antes á Capela: decisión acertada.", resumenResponsable: "Suspender a saída foi unha decisión responsable: a seguridade das persoas e o coidado das imaxes van primeiro.", resumenEvitable: "Suspendeuse cun risco baixo: a próxima vez, valora agardar.", resumenImprudente: "Saíuse cun risco alto: por boa que fose a preparación, a seguridade pesa máis que calquera puntuación.", soloUnPaso: "Só saíu un dos pasos.",
      tareasHechas: (a, b) => `${a} de ${b} tarefas completadas`, decisionesClave: "Decisións importantes", recomendaciones: "Para a próxima tempada", sinClaves: "Ningunha decisión destacada.",
      reco: { ensayos: "Comeza antes os ensaios e repárteos en varias semanas.", captacion: "Capta portadores antes da Coresma: as cuadrillas necesitan uns 70 por trono.", patrimonio: "Fai pronto a revisión xeral: así hai tempo para o mantemento.", bandas: "Confirma as bandas pronto e ensaia con elas.", cortejo: "Ordena e aproba o cortexo antes da Semana Santa.", recursos: "Equilibra o gasto: nin quedar sen recursos nin gardalos todos.", descansos: "Programa descansos: os equipos esgotados renden menos.", lluvia: "Prepara un plan de chuvia: dá opcións se o tempo empeora.", "grupo-joven": "Dálle espazo ao Grupo Mozo: é o relevo da Confraría.", comunicacion: "Coida a comunicación cos cofrades: axuda a captar e a coordinar.", prudencia: "Ante a chuvia, agardar ou suspender é o responsable." },
      otraTemporada: "Xogar outra tempada", otraDificultad: "Cambiar a dificultade", volverJuegos: "Volver aos xogos", puntuacion: "Valoración global",
      nota: "O informe valora a organización, nunca a devoción nin a vida espiritual da Confraría.",
      menuJuego: "Menú do xogo"
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
