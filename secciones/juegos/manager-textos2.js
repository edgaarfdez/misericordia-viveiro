/* Textos de la interfaz de Cofradía Manager 2.0 (modo carrera), en castellano y gallego. Completan ManagerTextos. */
(function (global) {
  "use strict";
  const n = (k, uno, varios) => k === 1 ? uno : varios.replace("#", k);
  global.ManagerTextos2 = Object.freeze({
    es: {
      subtitulo2: "Misericordia · El camino hacia 2031",
      intro2: "Te pones en el papel del Cofrade Mayor (en los Estatutos, «Cofrade Mayor»). Dirige la Cofradía desde 2027 hasta el 25.º aniversario de su fundación, el 22 de abril de 2031: cada Cuaresma y cada Jueves Santo, pero también el resto del año —conservación, formación, archivo, Grupo Joven, el documental— con decisiones que se notan en los años siguientes.",
      modos: { carrera: ["Carrera 2027–2031", "Cinco temporadas con calendario anual completo, proyectos, documental y el gran final del aniversario."], temporada: ["Temporada independiente", "Prepara una Cuaresma y dirige la procesión del Jueves Santo en una partida corta."] },
      elegirModo: "¿Qué quieres jugar?", elegirEscenario: "Escenario", elegirAnio: "Año de la temporada", empezarCarrera: "Empezar la carrera", empezarTemporada: "Empezar la temporada",
      cargandoCarrera: "Preparando la carrera…", errorCarrera: "No se han podido cargar los datos de la carrera. Comprueba la conexión y vuelve a intentarlo.",
      ranuras: "Partidas guardadas", ranura: k => `Ranura ${k}`, ranuraVacia: "Vacía", guardarEn: k => `Guardar en la ranura ${k}`, cargar: "Continuar", borrarRanura: "Borrar", confirmarBorrar: "¿Borrar esta partida guardada? No se puede deshacer.", si: "Sí", no: "No",
      resumenRanura: (modo, anio, etapa, fecha) => `${modo} · ${anio} · ${etapa} · guardada el ${fecha}`, guardadaEn: k => `Partida guardada en la ranura ${k} de este navegador.`, autoRanura: "Guardar automáticamente en la ranura 1 al terminar cada turno",
      v1Titulo: "Hay una partida de la versión 1.0 en este navegador", v1Texto: "Puedes seguir jugándola como temporada independiente, exportarla tal como está o dejarla donde está. No se borra nada sin preguntarte.", v1Migrar: "Abrirla en la versión 2.0", v1Exportar: "Exportar la partida original", v1Dejar: "Dejarla como está",
      migrada: "Partida de la versión 1.0 abierta como temporada independiente.", archivoDanado: "La partida guardada está dañada o no es válida. Se ha conservado; puedes exportarla para revisarla o borrarla.", exportarOriginal: "Exportar el original",
      // Etapas y navegación
      etapas: { plan: "Planificación anual", semanas: "Cuaresma", jueves: "Jueves Santo", informe: "Informe de la Semana Santa", post: "Turno mensual", balance: "Balance anual", aniversario: "25.º aniversario", fin: "Memoria final" },
      deptos: { inicio: "Inicio", bandeja: "Bandeja de entrada", calendario: "Calendario", hermandad: "Hermandad", equipos: "Equipos", patrimonio: "Patrimonio", bandas: "Bandas", recursos: "Recursos", procesion: "Centro procesional", gj: "Grupo Joven", p2031: "Proyecto 2031", estadisticas: "Estadísticas", archivo: "Archivo histórico" },
      grupos: { gestion: "Gestión", personas: "Personas", patrimonio: "Patrimonio y procesión", futuro: "Proyectos y memoria" }, menuDeptos: "Departamentos", irA: "Ir a",
      // Cabecera
      temporadaN: y => `Temporada ${y}`, diasSS: k => k <= 0 ? "Semana Santa en curso" : n(k, "1 día para el Jueves Santo", "# días para el Jueves Santo"), diasAniv: k => k <= 0 ? "¡Aniversario!" : n(k, "1 día para el aniversario", "# días para el aniversario"),
      accionesTurno: (k, t) => `${k} de ${t} acciones este turno`, terminarTurno: t => `Terminar: ${t}`, finTurnoSeguro: k => `Te ${k === 1 ? "queda 1 acción" : `quedan ${k} acciones`} sin usar. ¿Terminar el turno?`, decisionesPendientes: k => n(k, "1 decisión pendiente en la bandeja", "# decisiones pendientes en la bandeja"),
      continuarBtn: "Continuar", siguienteAnio: y => `Empezar ${y}`, verAniversario: "Preparar el aniversario", proximo: "Próximo", fecha: "Fecha", hoy: "Ahora",
      // Planificación anual
      planTitulo: y => `Asamblea y planificación de ${y}`, planIntro: "Reparte los recursos del año entre los fondos, elige dos objetivos secundarios y decide qué proyectos se ponen en marcha. Lo que asignas a un fondo solo sirve para eso: priorizar es renunciar.",
      presu: { base: "Base del año", hermanos: "Aportaciones según los hermanos", comunicacion: "Por la comunicación", remanente: "Remanente del año anterior", fijos: "Gastos de funcionamiento simulados", total: "Disponible para repartir", reserva: "Reserva acumulada" },
      fondos: { funcionamiento: ["Funcionamiento", "La Cuaresma y las actividades del año."], conservacion: ["Conservación", "Mantenimiento y revisiones del patrimonio."], formacion: ["Formación", "Cursos, mentorías y escuela de llevadores."], proyectos: ["Proyectos", "Las fases de los proyectos y el documental."], reserva: ["Reserva", "Para imprevistos. Lo que sobre se conserva."] },
      suma: v => `Total: ${v} %`, sumaMal: "El reparto debe sumar 100 %.", minimoFunc: v => `Funcionamiento: mínimo ${v} %.`, subir: x => `Subir ${x}`, bajar: x => `Bajar ${x}`, unidades: v => `${v} €`,
      secundarios: "Objetivos secundarios del año (elige dos)", principales: "Objetivos principales (siempre)", proyectosIniciar: "Proyectos que se ponen en marcha", sinProyectosNuevos: "No hay proyectos nuevos disponibles este año.",
      empezarCuaresma: "Aprobar el plan y empezar la Cuaresma", costeFase: v => `Primera fase: ${v} € de proyectos`,
      // Bandeja
      bandejaIntro: "Comunicaciones de los responsables de cada área (personajes ficticios identificados por su función). Las que piden respuesta tienen plazo: si no respondes, pasa lo que dice «Si no respondes».",
      filtros: { todos: "Todos", pendientes: "Pendientes", decision: "Decisiones", info: "Informes" }, prioridad: { alta: "Prioridad alta", media: "Prioridad media", baja: "Prioridad baja" },
      vence: k => k <= 0 ? "Responder en este turno" : n(k, "Plazo: 1 turno más", "Plazo: # turnos más"), caducado: "Sin respuesta: se aplicó la consecuencia", resuelto: "Respondido", sinRespuesta: "Si no respondes", deQuien: "De", tema: "Área",
      sinMensajes: "No hay mensajes.", urgenteTemporada: "Acontecimiento de la Cuaresma: hay que decidir antes de seguir.", abrir: "Abrir", respondido: op => `Elegiste: ${op}`,
      cats: { organizacion: "Organización", patrimonio: "Patrimonio", voluntariado: "Voluntariado", bandas: "Bandas", formacion: "Formación", meteorologia: "Meteorología", comunicacion: "Comunicación", "grupo-joven": "Grupo Joven", documental: "Documental", archivo: "Archivo histórico", hermandad: "Hermandad", logistica: "Logística", institucional: "Colaboraciones", aniversario: "Aniversario" },
      plantillas: {
        fase: (p, f) => `Terminada la fase «${f}» de ${p}.`, hecho: p => `Proyecto terminado: ${p}.`, retrasado: p => `${p} no se terminó a tiempo: se aplican las consecuencias del retraso.`, revision: (x, v) => `Revisión de ${x}: estado simulado ${v}. Conviene programar conservación.`,
        asesoramiento: x => `Los especialistas han revisado ${x} y han hecho su trabajo con su método (simulado).`, logro: x => `Logro del juego: ${x}.`, anual: y => `Balance del año ${y} disponible.`
      },
      // Asistente
      asistenteTitulo: "Asistente de gestión", asistenteNota: "Recomendaciones del juego, con su porqué. No decide por ti.", sinAvisos: "Nada urgente: buen momento para adelantar proyectos.",
      nivelAviso: { critico: "Importante", aviso: "Aviso", consejo: "Consejo" }, hacerlo: "Hacerlo",
      asistente: {
        agotado: x => `${x} está agotado: rinde menos y puede perder gente. Un descanso esta semana lo recupera.`,
        tarea: (x, k) => k <= 0 ? `Vence esta semana: ${x}.` : `Queda ${k === 1 ? "una semana" : k + " semanas"} para: ${x}.`,
        recorrido: () => "El recorrido tiene tramos sin revisar y se acerca la Semana Santa: revisarlo reduce riesgos.",
        lluvia: () => "No hay plan de lluvia. Si llueve el Jueves Santo, tendrás menos opciones seguras.",
        fatiga: x => `${x} acumula mucha fatiga organizativa. Un turno de descanso evita bajas y errores.`,
        "revision-especial": x => `Toca la revisión periódica de ${x} por profesionales (calendario del juego). Llegará como propuesta en la bandeja.`,
        conservar: (x, v) => `${x} está en estado simulado ${v}: si llega así a la Cuaresma, necesitará mantenimiento urgente.`,
        revisar: x => `${x} lleva tiempo sin revisión: lo revisado a tiempo se desgasta menos.`,
        "sin-proyectos": () => "No hay ningún proyecto en marcha: los meses tranquilos son para avanzar en ellos.",
        documental: x => `La etapa del documental de este año (${x}) aún no ha empezado.`,
        "proyecto-fondos": (x, v) => `${x} está parado: su fase necesita ${v} € del fondo de proyectos. Puedes reasignar recursos en «Recursos».`,
        "proyecto-bloqueado": x => `${x} espera a otro proyecto o a una decisión: revisa sus dependencias.`,
        "proyecto-retraso": x => `${x} va con retraso respecto a su fecha límite.`,
        aniversario: () => "El programa del 25.º aniversario aún no ha empezado: lo necesitarás para el gran final.",
        prerrequisito: (x, y) => `${y} necesitará antes «${x}». Conviene empezarlo con tiempo.`
      },
      // Hermandad y equipos
      hermanos: "Hermanos", voluntarios: "Bolsa de voluntarios", acogida: "Acogida", altas: "Altas del año", bajas: "Bajas del año", convivencia: "Convivencia", comunicacionI: "Comunicación", coordinacionI: "Coordinación", seguridadI: "Seguridad", memoriaI: "Memoria histórica",
      hermandadNota: "El tamaño no es el objetivo: una hermandad pequeña y bien organizada puede hacerlo mejor que una grande mal gestionada. No se valora la devoción.",
      formacionE: "Formación", coordinacionE: "Coordinación", fatigaE: "Fatiga organizativa", capacidadE: "Capacidad para nuevas tareas", necesidades: "Necesidades",
      necesita: { personas: "Faltan personas", descanso: "Necesita descanso", formacion: "Le vendría bien formación", coordinacion: "Necesita coordinarse" }, sinNecesidades: "Sin necesidades urgentes",
      capacidadNivel: v => v >= 70 ? "puede asumir más" : v >= 45 ? "al límite" : "no puede asumir más", enCuaresma: "En la Cuaresma, el detalle de cada equipo (ensayos, carga semanal) está en esta misma pestaña.",
      // Patrimonio
      cond: "Estado de conservación (simulado)", condNivel: v => v >= 80 ? "muy bueno" : v >= 60 ? "bueno" : v >= 40 ? "mejorable" : "delicado", ultima: "Última revisión", proxima: "Próxima revisión recomendada", historia: "Historia documentada", procedencia: "Procedencia", proyectosAsoc: "Proyectos asociados",
      revisionProf: "Última revisión profesional", ficha: "Ficha", inventario: "Inventario patrimonial", accionesTurno2: "Acciones de este turno",
      // Recursos
      presupuestoAnio: "Presupuesto del año", gastadoAnio: "Gastado", disponible: "Disponible", reasignar: "Reasignar entre fondos", reasignarAyuda: p => `Cuesta una acción y se pierde el ${p} % de lo que se mueve: es el coste de cambiar de planes.`, de: "De", a: "A", cantidad: "Cantidad", mover: "Mover", historicoEco: "Años anteriores", repartoAnio: "Reparto del año",
      // Centro procesional
      centroIntro: "Todo lo que hay que tener a punto para el Jueves Santo. Esquema simplificado del juego, no la organización real.",
      cuadrillas: "Cuadrillas", relevos: k => n(k, "1 llevador de relevo", "# llevadores de relevo"), tronos: "Tronos", vestimenta: "Túnicas y hábitos", comprobaciones: "Comprobaciones de seguridad", incidenciasP: "Incidencias pendientes", horarios: "Horarios", llegadaPart: "Llegada de participantes: 22:00 (como en 2026)",
      previsionDias: "Previsión para los últimos días (simulada)", diasPrev: ["Domingo de Ramos", "Lunes Santo", "Martes Santo", "Miércoles Santo", "Jueves Santo"], viento: v => `viento ${v} km/h`, previsionNota: "Datos meteorológicos ficticios del juego: no son una previsión real de Viveiro.", previsionLejos: "La previsión por días se conoce en las dos últimas semanas.",
      fueraCuaresma: "Fuera de la Cuaresma, el Centro procesional muestra cómo quedó la última Semana Santa y lo que se puede ir preparando.", ultimaSS: "Última Semana Santa",
      // Proyecto 2031
      p2031Intro: "Proyectos a medio y largo plazo. Cada fase cuesta recursos al empezarla y trabajo del equipo responsable. Puedes delegar hasta dos: avanzan solos cada turno, con menos cuidado y algo más de cansancio.",
      estadosP: { activo: "En marcha", bloqueado: "Esperando un requisito", "sin-fondos": "Parado por falta de fondos", hecho: "Terminado", disponible: "Disponible", pronto: "Aún no disponible", requisito: "Requiere otro proyecto" },
      faseN: (k, t) => `Fase ${k} de ${t}`, calidad: "Calidad", progresoP: "Progreso", delegado: "Delegado", delegar: "Delegar", dejarDelegar: "Dejar de delegar", trabajar: "Trabajar en la fase", iniciar: "Poner en marcha", limite: "Fecha límite", equipoResp: "Responsable", riesgos: "Riesgos", beneficios: "Al terminarlo", dependencias: "Necesita", retrasadoP: "Con retraso", limiteDelegados: "Ya hay dos proyectos delegados.",
      documentalT: "Documental del 25.º aniversario", gantt: "Calendario del documental 2027–2031", entrevistas: "Entrevistas", material: "Material recuperado", audiovisual: "Horas grabadas", nivelDoc: "Nivel de preparación", avanceDoc: "Avance", proximoHito: "Próximo hito",
      aniversarioT: "25.º aniversario · 22 de abril de 2031", campanas: "Campañas", otros: "Otros proyectos", hechos: "Terminados",
      // Archivo y estadísticas
      archivoCampos: { documentos: "Documentos", fotos: "Fotografías", entrevistas: "Entrevistas", audiovisual: "Grabaciones (h)", digitalizado: "Digitalizado" }, historialT: "Historial de la carrera", historialVacio: "Todavía no hay historia que contar.",
      series: { hermanos: "Hermanos (simulado)", voluntarios: "Bolsa de voluntarios", experiencia: "Experiencia media", fatiga: "Fatiga media", patrimonio: "Patrimonio (estado medio)", procesion: "Valoración de la Semana Santa", anual: "Balance anual", documental: "Documental", gastado: "Recursos usados", proyectos: "Proyectos terminados", relevo: "Relevo del Grupo Joven", eventos: "Acontecimientos resueltos" },
      comparar: "Comparar años", sinDatos: "Los datos aparecen al cerrar el primer año.", graficoDe: (x, v) => `${x}: ${v}`,
      // Balance anual
      balanceTitulo: y => `Balance del año ${y}`, indAnual: { procesion: "Semana Santa", patrimonio: "Conservación patrimonial", equipos: "Equipos sostenibles", recursos: "Gestión de recursos", proyectos: "Proyectos", documental: "Documental", archivo: "Archivo histórico", hermandad: "Hermandad y acogida", grupoJoven: "Grupo Joven y relevo", imprevistos: "Respuesta ante imprevistos" },
      cumplido: "Cumplido", noCumplido: "No cumplido", logrosNuevos: "Logros del juego", comparadoCon: y => `frente a ${y}`, objetivosT: "Objetivos",
      // Aniversario y final
      anivIntro: "Ha llegado el 22 de abril de 2031. Elige los actos del programa (propuestas ficticias): solo puedes celebrar lo que se preparó a tiempo, con los recursos y voluntarios que hay.",
      capacidadVol: (a, b) => `Voluntarios: ${a} de ${b} disponibles`, recursosDisp: (a, b) => `Recursos: ${a} de ${b} €`, celebrar: "Celebrar el aniversario", noPreparado: "No se preparó", excesoVol: "Hay más actos de los que pueden atender los voluntarios: la calidad bajará.",
      memoriaTitulo: "Memoria de gestión 2027–2031", legado: { documental: "Documental", aniversario: "Aniversario", patrimonio: "Patrimonio conservado", relevo: "Relevo generacional", archivo: "Archivo recuperado", proyectos: "Proyectos terminados" },
      resultadosAnuales: "Resultados año a año", evolucionH: (a, b) => `Hermanos: de ${a} a ${b} (simulado)`, aprendizajes: "Aprendizajes y recomendaciones", decisionesRelevantes: "Decisiones especialmente relevantes",
      recoFinal: { documental: "El documental necesita empezar cada etapa a tiempo y prever sus requisitos.", patrimonio: "La conservación preventiva constante evita urgencias en la Cuaresma.", relevo: "El relevo generacional se construye cada año con el Grupo Joven y la mentoría.", archivo: "Recuperar y digitalizar el archivo da material a todo lo demás.", descansos: "Los equipos agotados un año rinden menos el siguiente: reparte la carga.", prudencia: "Salir con riesgo grave pesa más que cualquier otro logro: la seguridad, primero.", "bien-suspender": "Suspender o acortar a tiempo fue una buena decisión: la prudencia también es gestión." },
      nuevaCarrera: "Empezar otra carrera", memoriaNota: "Memoria de una carrera simulada: no describe la gestión real de la Cofradía.",
      // Jueves Santo 2.0
      horas: { meteo: "09:00", llevadores: "11:00", patrimonio: "13:00", bandas: "17:00", cortejo: "22:00", seguridad: "22:30", decision: "23:30", procesion: "23:45", regreso: "03:00", evaluacion: "04:00" },
      horasTxt: { meteo: "Preparativos y previsión", llevadores: "Revisión de cuadrillas", patrimonio: "Montaje y enseres", bandas: "Coordinación con las bandas", cortejo: "Llegada de participantes y cortejo", seguridad: "Reunión final de seguridad", decision: "Decisión de salida", procesion: "Procesión", regreso: "Regreso y desmontaje", evaluacion: "Evaluación" },
      salaControl: "Sala de control procesional", progresoProc: "Recorrido", horaEstimada: "Llegada estimada", coordEstado: "Coordinación", seguridadEstado: "Seguridad", vientoJ: v => `Viento: ${v} km/h${v >= 50 ? " (fuerte)" : v >= 38 ? " (moderado)" : ""}`,
      sinPasos: "Ningún trono está en condiciones de salir: aunque elijas salir, la procesión quedará suspendida (y contará como una suspensión evitable).", opJ2: { pausado: ["Ritmo pausado en este tramo", "Relevos con calma: más seguro, algo más tarde."], acelerar: ["Recuperar horario", "Menos tiempo en el tramo: un poco menos seguro."] },
      cortejoMapa: "Representación esquemática del cortejo (siluetas genéricas, no las imágenes)",
      // Historial
      hist: {
        inicio: "Empieza la carrera.", plan: x => `Plan del año aprobado (${x} € repartidas).`, temporada: () => "Empieza la Cuaresma.", jueves: (g, s) => `Jueves Santo: valoración ${g}${s ? " (procesión suspendida)" : ""}.`, turno: x => `Turno: ${x}.`,
        accion: x => `${x}.`, respuesta: (t, o) => `${t}: ${o}.`, caduca: t => `Sin respuesta: ${t}.`, proyecto: p => `Proyecto en marcha: ${p}.`, fase: (p, f) => `${p}: terminada la fase «${f}».`, hecho: p => `Proyecto terminado: ${p}.`,
        retraso: p => `Retraso: ${p}.`, trabajo: (p, v) => `Trabajo en ${p} (+${v}).`, delegar: (p, si) => `${si ? "Delegado" : "Ya no se delega"}: ${p}.`, reasignar: (a, b, v) => `Reasignadas ${v} € de ${a} a ${b}.`, balance: (g) => `Balance anual: ${g}.`,
        anio: y => `Empieza ${y}.`, logro: x => `Logro: ${x}.`, aniversario: q => `Se celebra el 25.º aniversario (calidad del programa ${q}).`, migrada: "Partida migrada de la versión 1.0."
      },
      // Tutorial y guía
      tutorial: [
  [
    "Así se juega un año",
    "Cada año tiene cinco etapas. Lo que haces en una prepara la siguiente."
  ],
  [
    "Qué puedes hacer esta semana",
    "Cada actividad gasta puntos de acción y, a veces, euros. Son contadores distintos."
  ],
  [
    "Atiende los mensajes a tiempo",
    "Cada mensaje tiene un plazo. Si no respondes a tiempo, se aplica la opción por defecto."
  ],
  [
    "Haz avanzar un proyecto",
    "El inventario sirve para saber qué piezas tiene la Cofradía y en qué estado están."
  ],
  [
    "Decide si sale la procesión",
    "Mira el riesgo antes de decidir. Suspender protege a las personas y a las imágenes."
  ]
],
      tutVis: {
  "tiempo": [
    [
      "Asamblea",
      "Eliges cuota, presupuesto y proyectos."
    ],
    [
      "Cuaresma",
      "Cada semana gastas puntos de acción."
    ],
    [
      "Jueves Santo",
      "Decides si la procesión sale."
    ],
    [
      "Resto del año",
      "Cada mes gastas acciones de turno."
    ],
    [
      "Balance",
      "Ves cómo quedó el año."
    ]
  ],
  "ejemplo": "Ejemplo",
  "tieneN": "Tienes {n} puntos",
  "usas": "Usas {c} en «{a}»",
  "quedan": "Te quedan {n}",
  "puntosLeyenda": "Puntos de acción: vuelven cada semana.",
  "eurosLeyenda": "Euros: salen de un fondo del presupuesto.",
  "venceUno": "Vence este turno",
  "venceN": "Vence en {n} turnos",
  "prio": {
    "alta": "Prioridad alta",
    "media": "Prioridad media",
    "baja": "Prioridad baja"
  },
  "decision": "Qué decides",
  "porDefecto": "Si no respondes",
  "fases": "Fases del proyecto",
  "decideAqui": "Decides aquí",
  "sigue": "Siguiente paso: Proyectos y documental",
  "juevesEj": "Con riesgo alto, suspender es una decisión responsable: sube la seguridad y la conservación. Salir así limita la nota del año.",
  "paraVer": "Qué mirar",
  "msgAviso": "Responde antes de terminar el turno",
  "msgPregunta": "¿Cómo quieres hacer las fichas del inventario?",
  "opAQue": "Sube la calidad del inventario, pero cuesta más trabajo.",
  "opBQue": "Es más rápida y no sube la calidad.",
  "msgConsec": "Si terminas el turno sin responder, se hace la ficha sencilla.",
  "decideEn1": "Decides aquí: cómo hacer las fichas",
  "sigueEn": "Consulta el avance en «Proyecto 2031».",
  "riesgoAlto": "Riesgo alto",
  "salirQue": "Sale a la hora prevista. Con riesgo alto es la opción más arriesgada.",
  "aplazarQue": "Esperas un turno a ver cómo cambia el tiempo.",
  "suspenderQue": "Con riesgo alto, suspender protege a las personas y las imágenes.",
  "suspenderPasa": "Suspender sube la seguridad y la conservación."
},
      tutSiguiente: "Siguiente", tutAnterior: "Anterior", tutCerrar: "Empezar a jugar", tutOmitir: "Omitir la introducción", entendido: "Entendido", guia: "Guía del juego", guiaVolver: "Cerrar la guía",
      consejosDepto: {
        inicio: "El panel resume el estado de la Cofradía. Los avisos del asistente explican por qué recomiendan cada cosa.",
        bandeja: "Responde primero lo de prioridad alta y lo que vence en este turno.",
        recursos: "Si un proyecto se para por falta de fondos, aquí puedes reasignar, con una pérdida: planificar bien en enero sale más barato.",
        p2031: "Mira las dependencias: algunas etapas del documental necesitan que otro proyecto esté terminado antes.",
        patrimonio: "Los estados son simulados. Revisar a tiempo reduce el desgaste del año; la conservación lo recupera.",
        equipos: "La fatiga organizativa pasa de un año a otro. Un equipo descansado y formado empieza mejor la Cuaresma.",
        procesion: "Aquí está todo lo que se comprobará el Jueves Santo."
      },
      guiaManual: {
  "titulo": "Cómo jugar",
  "intro": "Diriges la Cofradía. Organiza a tus equipos, cuida el presupuesto y prepara la procesión del Jueves Santo.",
  "primera": {
    "titulo": "Tu primera partida",
    "pasos": [
      {
        "t": "En la Asamblea",
        "x": "Elige la **cuota** que pagan los cofrades, reparte el **presupuesto** entre los fondos y marca los proyectos que quieres empezar. Pulsa **Confirmar planificación**."
      },
      {
        "t": "Durante una semana",
        "x": "Mira el contador de **puntos de acción** y elige actividades. Cada una te dice cuántos puntos cuesta. Cuando no te quedan puntos, las demás aparecen bloqueadas y explican por qué."
      },
      {
        "t": "Antes de avanzar",
        "x": "Revisa **Tareas pendientes** y las decisiones abiertas. Cuando estés listo, pulsa **Terminar la semana**."
      }
    ]
  },
  "tiempo": {
    "titulo": "Cómo avanza el tiempo",
    "etapas": [
      {
        "i": "asamblea",
        "t": "Asamblea",
        "x": "Enero: planificas el año con la cuota, el presupuesto y los proyectos."
      },
      {
        "i": "cruz",
        "t": "Cuaresma",
        "x": "Doce semanas. Cada semana tienes puntos de acción para equipos, patrimonio y proyectos."
      },
      {
        "i": "vela",
        "t": "Jueves Santo",
        "x": "La procesión se vive por horas: tiempo, cortejo y una decisión sobre la salida."
      },
      {
        "i": "calendario",
        "t": "Resto del año",
        "x": "De abril a diciembre hay seis turnos mensuales. Cada turno tiene sus propias acciones."
      },
      {
        "i": "grafica",
        "t": "Balance",
        "x": "Al cerrar el año se valoran diez apartados de gestión. En 2031, un acto de aniversario y una memoria final."
      }
    ]
  },
  "fichas": [
    {
      "icono": "rayo",
      "t": "Acciones de la semana",
      "ideas": [
        "Empiezas la semana con **5 puntos de acción** en Hermano principiante y Hermano experimentado, o con **3** en Hermano Mayor.",
        "Cada actividad te dice cuántos **puntos** cuesta. Si tienes 5 y eliges una que cuesta 2, te quedan **3**.",
        "Algunas actividades también cuestan **euros** del presupuesto."
      ],
      "detalle": [
        [
          "Turnos mensuales",
          "Después de la Cuaresma, cada turno tiene sus propias **acciones de turno**: 5 en principiante y 4 en experimentado y Hermano Mayor. Cada una cuesta **1 acción**."
        ],
        [
          "Si no te queda ninguna",
          "La actividad aparece bloqueada con su motivo. Al terminar la semana recuperas todos los puntos: 5, 5 o 3 según la dificultad."
        ]
      ]
    },
    {
      "icono": "cartera",
      "t": "De dónde sale el dinero",
      "ideas": [
        "La Cofradía reparte sus euros en **fondos**: funcionamiento, conservación, formación, proyectos y reserva. Cada compra o actividad sale de uno de ellos.",
        "Los ingresos vienen de la base de la Cofradía, de las cuotas de los cofrades, de la comunicación y del remanente del año anterior. Los gastos fijos se descuentan antes de repartir.",
        "Si un fondo se queda sin euros, lo que depende de él se para."
      ],
      "detalle": [
        [
          "Remanente",
          "Al cerrar el año, el **30 %** de lo que sobra en funcionamiento, conservación, formación y proyectos pasa al año siguiente, con un tope del **20 %** de la base de la dificultad."
        ],
        [
          "Reserva",
          "Al planificar, la reserva puede tener como máximo el **30 %** del presupuesto. Lo que se pase vuelve a funcionamiento."
        ]
      ]
    },
    {
      "icono": "personas",
      "t": "Equipos y descanso",
      "ideas": [
        "Cada equipo tiene **fatiga**. Lo que le pides lo cansa y un equipo muy cansado rinde menos.",
        "Descansar baja la fatiga. Fuera de la Cuaresma los equipos se recuperan solos en cada turno, y en verano algo más.",
        "Repetir la misma actividad en el mismo turno rinde menos cada vez."
      ],
      "ejemplo": "Ejemplo: el equipo de montaje ha hecho dos formaciones seguidas. La segunda rinde menos: dale un turno de descanso antes de repetirla.",
      "detalle": [
        [
          "Límite del año",
          "Algunas actividades solo se pueden hacer un número limitado de veces al año."
        ]
      ]
    },
    {
      "icono": "escudo",
      "t": "Patrimonio",
      "ideas": [
        "Cada pieza (tronos, mantos, enseres) tiene una ficha con su historia documentada y su estado simulado.",
        "Con el tiempo las piezas se desgastan. Revisarlas y mantenerlas frena el desgaste.",
        "Lo que no tiene fuente documentada es simulado, y el juego lo indica."
      ],
      "detalle": [
        [
          "Revisión profesional",
          "Las piezas especiales necesitan una revisión profesional cada cierto número de años."
        ]
      ]
    },
    {
      "icono": "carpeta",
      "t": "Proyectos",
      "ideas": [
        "Un proyecto tiene **fases**, **coste**, responsables y una **fecha límite**.",
        "Al empezar cada fase decides cómo hacerla. La decisión cambia su calidad, su coste o su duración."
      ],
      "ejemplo": "Antes de elegir un proyecto, mira la fecha límite y si el fondo de proyectos tiene euros para la primera fase.",
      "detalle": [
        [
          "Dependencias",
          "Algunas etapas, como las del documental, necesitan que otro proyecto esté terminado antes."
        ]
      ]
    },
    {
      "icono": "mapa",
      "t": "Procesión y seguridad",
      "ideas": [
        "El Jueves Santo miras el tiempo y el cortejo, y decides si **sales**, **suspendes** la salida o **aplazas** la procesión.",
        "Salir con riesgo **alto o grave** pide confirmación. Si sales así, la nota del año en la carrera no puede pasar de **50**.",
        "Suspender con riesgo alto o grave es una decisión responsable: sube la seguridad y la conservación."
      ],
      "detalle": [
        [
          "Salir con precaución",
          "Hay opciones como «Salir y extremar la precaución» o «Salir con relevos más cortos». Cada una cambia el resultado de la jornada."
        ]
      ]
    },
    {
      "icono": "grafica",
      "t": "Balance del año",
      "ideas": [
        "Al cerrar el año se valoran **diez apartados** de gestión, como la procesión, el patrimonio, los equipos o los recursos.",
        "La devoción no se valora. Se valora cómo organizas la Cofradía.",
        "En 2031 eliges un acto para el aniversario del **22 de abril** y la carrera termina con una memoria final."
      ]
    }
  ],
  "guardar": {
    "titulo": "Guardar y recuperar",
    "ideas": [
      "**Guardar**: pulsa Guardar y elige una ranura. Se guarda solo en este navegador, y solo si lo pides.",
      "**Exportar la partida (.json)**: descarga un archivo para tener una copia de seguridad.",
      "**Importar una partida (.json)**: carga un archivo guardado. Si el archivo no es válido, tu partida actual no se pierde."
    ]
  },
  "palabras": {
    "titulo": "Palabras de la Cofradía",
    "lista": [
      [
        "Asamblea",
        "La reunión de enero en la que planificas el año."
      ],
      [
        "Cofrades",
        "Los miembros de la Cofradía. Pagan una cuota."
      ],
      [
        "Cuaresma",
        "Las semanas entre el Miércoles de Ceniza y el Jueves Santo."
      ],
      [
        "Jueves Santo",
        "El día de la procesión, en el que decides si sales."
      ],
      [
        "Cortejo",
        "El orden de quienes acompañan los tronos en la procesión."
      ],
      [
        "Llevadores",
        "Los cofrades que llevan los tronos."
      ],
      [
        "Fondos",
        "Las partidas de euros del juego: funcionamiento, conservación, formación, proyectos y reserva."
      ],
      [
        "Fatiga",
        "El cansancio de un equipo por el trabajo acumulado."
      ]
    ]
  },
  "masDetalle": "Más detalle"
},
      sonido: "Sonido", sinSonido: "El juego no tiene sonido: no hay grabaciones propias o autorizadas que se puedan usar.",
      juevesDe: (f, y) => `Jueves Santo · ${f} de ${y}`, informeDe: y => `Informe de la Semana Santa ${y}`, recorridoDe: y => `Recorrido de 2026 (${y === 2027 ? "pendiente de confirmación oficial para 2027" : "en el juego se usa el mismo; el real lo fija la Cofradía cada año"}). Plano esquemático, no a escala.`, subtituloDe: y => `Misericordia · Temporada ${y}`,
      motivosC: { fase: "No es el momento", "sin-acciones": "No quedan acciones en este turno", turno: "Solo en otros meses del año", "sin-fondos": "No hay fondos suficientes", "este-turno": "Ya se ha hecho en este turno", incompatible: "No es compatible con lo ya hecho en este turno", limite: "Ya se ha hecho las veces permitidas este año", "sin-fatiga": "El equipo no lo necesita", agotado: "El equipo está demasiado cansado", "nada-que-digitalizar": "No hay nada nuevo que digitalizar", hecha: "Ya está hecho este año", "no-iniciado": "El proyecto no está en marcha", requisito: "Falta un requisito", acontecimiento: "Resuelve antes el acontecimiento pendiente", hecho: "Terminado", bloqueado: "Esperando un requisito", iniciado: "Ya está en marcha", pronto: "Aún no se puede empezar", desconocido: "No disponible" },
      partida2: "Partida", salirMenu: "Salir al menú", guardarRanura: "Guardar", exportarCarrera: "Exportar la partida (.json)", importarCarrera: "Importar una partida (.json)", guardarAyuda2: "Se guarda solo en este navegador, si tú lo pides. Nada se envía a ningún servidor. Puedes exportar la partida a un archivo y borrarla cuando quieras.",
      nuevaPartida: "Nueva partida", continuarPartida: "Continuar una partida", accionesDisponibles: "Acciones disponibles", recomendado: "Recomendado", todos: "Todas", verTodo: "Ver todo", menos: "Ver menos", proyectosActivos: "Proyectos en marcha", ninguno: "Ninguno", turnoActual: "Turno actual", hitos: "Fechas del turno", leyenda: "Tipos de fecha"
    },
    gl: {
      subtitulo2: "Misericordia · O camiño cara a 2031",
      intro2: "Pós no papel do Cofrade Maior (nos Estatutos, «Cofrade Maior»). Dirixe a Confraría desde 2027 ata o 25.º aniversario da súa fundación, o 22 de abril de 2031: cada Coresma e cada Xoves Santo, pero tamén o resto do ano —conservación, formación, arquivo, Grupo Xove, o documental— con decisións que se notan nos anos seguintes.",
      modos: { carrera: ["Carreira 2027–2031", "Cinco tempadas con calendario anual completo, proxectos, documental e o gran final do aniversario."], temporada: ["Tempada independente", "Prepara unha Coresma e dirixe a procesión do Xoves Santo nunha partida curta."] },
      elegirModo: "Que queres xogar?", elegirEscenario: "Escenario", elegirAnio: "Ano da tempada", empezarCarrera: "Comezar a carreira", empezarTemporada: "Comezar a tempada",
      cargandoCarrera: "Preparando a carreira…", errorCarrera: "Non se puideron cargar os datos da carreira. Comproba a conexión e volve intentalo.",
      ranuras: "Partidas gardadas", ranura: k => `Rañura ${k}`, ranuraVacia: "Baleira", guardarEn: k => `Gardar na rañura ${k}`, cargar: "Continuar", borrarRanura: "Borrar", confirmarBorrar: "Borrar esta partida gardada? Non se pode desfacer.", si: "Si", no: "Non",
      resumenRanura: (modo, anio, etapa, fecha) => `${modo} · ${anio} · ${etapa} · gardada o ${fecha}`, guardadaEn: k => `Partida gardada na rañura ${k} deste navegador.`, autoRanura: "Gardar automaticamente na rañura 1 ao rematar cada quenda",
      v1Titulo: "Hai unha partida da versión 1.0 neste navegador", v1Texto: "Podes seguir xogándoa como tempada independente, exportala tal como está ou deixala onde está. Non se borra nada sen preguntarche.", v1Migrar: "Abrila na versión 2.0", v1Exportar: "Exportar a partida orixinal", v1Dejar: "Deixala como está",
      migrada: "Partida da versión 1.0 aberta como tempada independente.", archivoDanado: "A partida gardada está danada ou non é válida. Conservouse; podes exportala para revisala ou borrala.", exportarOriginal: "Exportar o orixinal",
      etapas: { plan: "Planificación anual", semanas: "Coresma", jueves: "Xoves Santo", informe: "Informe da Semana Santa", post: "Quenda mensual", balance: "Balance anual", aniversario: "25.º aniversario", fin: "Memoria final" },
      deptos: { inicio: "Inicio", bandeja: "Caixa de entrada", calendario: "Calendario", hermandad: "Irmandade", equipos: "Equipos", patrimonio: "Patrimonio", bandas: "Bandas", recursos: "Recursos", procesion: "Centro procesional", gj: "Grupo Xove", p2031: "Proxecto 2031", estadisticas: "Estatísticas", archivo: "Arquivo histórico" },
      grupos: { gestion: "Xestión", personas: "Persoas", patrimonio: "Patrimonio e procesión", futuro: "Proxectos e memoria" }, menuDeptos: "Departamentos", irA: "Ir a",
      temporadaN: y => `Tempada ${y}`, diasSS: k => k <= 0 ? "Semana Santa en curso" : n(k, "1 día para o Xoves Santo", "# días para o Xoves Santo"), diasAniv: k => k <= 0 ? "Aniversario!" : n(k, "1 día para o aniversario", "# días para o aniversario"),
      accionesTurno: (k, t) => `${k} de ${t} accións nesta quenda`, terminarTurno: t => `Rematar: ${t}`, finTurnoSeguro: k => `${k === 1 ? "Quédache 1 acción" : `Quédanche ${k} accións`} sen usar. Rematar a quenda?`, decisionesPendientes: k => n(k, "1 decisión pendente na caixa", "# decisións pendentes na caixa"),
      continuarBtn: "Continuar", siguienteAnio: y => `Comezar ${y}`, verAniversario: "Preparar o aniversario", proximo: "Próximo", fecha: "Data", hoy: "Agora",
      planTitulo: y => `Asemblea e planificación de ${y}`, planIntro: "Reparte os recursos do ano entre os fondos, escolle dous obxectivos secundarios e decide que proxectos se poñen en marcha. O que asignas a un fondo só serve para iso: priorizar é renunciar.",
      presu: { base: "Base do ano", hermanos: "Achegas segundo os cofrades", comunicacion: "Pola comunicación", remanente: "Remanente do ano anterior", fijos: "Gastos de funcionamento simulados", total: "Dispoñible para repartir", reserva: "Reserva acumulada" },
      fondos: { funcionamiento: ["Funcionamento", "A Coresma e as actividades do ano."], conservacion: ["Conservación", "Mantemento e revisións do patrimonio."], formacion: ["Formación", "Cursos, mentorías e escola de portadores."], proyectos: ["Proxectos", "As fases dos proxectos e o documental."], reserva: ["Reserva", "Para imprevistos. O que sobre consérvase."] },
      suma: v => `Total: ${v} %`, sumaMal: "O reparto debe sumar 100 %.", minimoFunc: v => `Funcionamento: mínimo ${v} %.`, subir: x => `Subir ${x}`, bajar: x => `Baixar ${x}`, unidades: v => `${v} €`,
      secundarios: "Obxectivos secundarios do ano (escolle dous)", principales: "Obxectivos principais (sempre)", proyectosIniciar: "Proxectos que se poñen en marcha", sinProyectosNuevos: "Non hai proxectos novos dispoñibles este ano.",
      empezarCuaresma: "Aprobar o plan e comezar a Coresma", costeFase: v => `Primeira fase: ${v} € de proxectos`,
      bandejaIntro: "Comunicacións dos responsables de cada área (personaxes ficticios identificados pola súa función). As que piden resposta teñen prazo: se non respondes, pasa o que di «Se non respondes».",
      filtros: { todos: "Todos", pendientes: "Pendentes", decision: "Decisións", info: "Informes" }, prioridad: { alta: "Prioridade alta", media: "Prioridade media", baja: "Prioridade baixa" },
      vence: k => k <= 0 ? "Responder nesta quenda" : n(k, "Prazo: 1 quenda máis", "Prazo: # quendas máis"), caducado: "Sen resposta: aplicouse a consecuencia", resuelto: "Respondido", sinRespuesta: "Se non respondes", deQuien: "De", tema: "Área",
      sinMensajes: "Non hai mensaxes.", urgenteTemporada: "Acontecemento da Coresma: hai que decidir antes de seguir.", abrir: "Abrir", respondido: op => `Escolliches: ${op}`,
      cats: { organizacion: "Organización", patrimonio: "Patrimonio", voluntariado: "Voluntariado", bandas: "Bandas", formacion: "Formación", meteorologia: "Meteoroloxía", comunicacion: "Comunicación", "grupo-joven": "Grupo Xove", documental: "Documental", archivo: "Arquivo histórico", hermandad: "Irmandade", logistica: "Loxística", institucional: "Colaboracións", aniversario: "Aniversario" },
      plantillas: {
        fase: (p, f) => `Rematada a fase «${f}» de ${p}.`, hecho: p => `Proxecto rematado: ${p}.`, retrasado: p => `${p} non se rematou a tempo: aplícanse as consecuencias do atraso.`, revision: (x, v) => `Revisión de ${x}: estado simulado ${v}. Convén programar conservación.`,
        asesoramiento: x => `Os especialistas revisaron ${x} e fixeron o seu traballo co seu método (simulado).`, logro: x => `Logro do xogo: ${x}.`, anual: y => `Balance do ano ${y} dispoñible.`
      },
      asistenteTitulo: "Asistente de xestión", asistenteNota: "Recomendacións do xogo, co seu porqué. Non decide por ti.", sinAvisos: "Nada urxente: bo momento para adiantar proxectos.",
      nivelAviso: { critico: "Importante", aviso: "Aviso", consejo: "Consello" }, hacerlo: "Facelo",
      asistente: {
        agotado: x => `${x} está esgotado: rende menos e pode perder xente. Un descanso esta semana recupérao.`,
        tarea: (x, k) => k <= 0 ? `Vence esta semana: ${x}.` : `Queda ${k === 1 ? "unha semana" : k + " semanas"} para: ${x}.`,
        recorrido: () => "O percorrido ten tramos sen revisar e achégase a Semana Santa: revisalo reduce riscos.",
        lluvia: () => "Non hai plan de choiva. Se chove o Xoves Santo, terás menos opcións seguras.",
        fatiga: x => `${x} acumula moita fatiga organizativa. Unha quenda de descanso evita baixas e erros.`,
        "revision-especial": x => `Toca a revisión periódica de ${x} por profesionais (calendario do xogo). Chegará como proposta na caixa.`,
        conservar: (x, v) => `${x} está en estado simulado ${v}: se chega así á Coresma, precisará mantemento urxente.`,
        revisar: x => `${x} leva tempo sen revisión: o revisado a tempo desgástase menos.`,
        "sin-proyectos": () => "Non hai ningún proxecto en marcha: os meses tranquilos son para avanzar neles.",
        documental: x => `A etapa do documental deste ano (${x}) aínda non comezou.`,
        "proyecto-fondos": (x, v) => `${x} está parado: a súa fase precisa ${v} € do fondo de proxectos. Podes reasignar recursos en «Recursos».`,
        "proyecto-bloqueado": x => `${x} agarda por outro proxecto ou por unha decisión: revisa as súas dependencias.`,
        "proyecto-retraso": x => `${x} vai con atraso respecto da súa data límite.`,
        aniversario: () => "O programa do 25.º aniversario aínda non comezou: precisaralo para o gran final.",
        prerrequisito: (x, y) => `${y} precisará antes «${x}». Convén comezalo con tempo.`
      },
      hermanos: "Cofrades", voluntarios: "Bolsa de voluntarios", acogida: "Acollida", altas: "Altas do ano", bajas: "Baixas do ano", convivencia: "Convivencia", comunicacionI: "Comunicación", coordinacionI: "Coordinación", seguridadI: "Seguridade", memoriaI: "Memoria histórica",
      hermandadNota: "O tamaño non é o obxectivo: unha irmandade pequena e ben organizada pode facelo mellor ca unha grande mal xestionada. Non se valora a devoción.",
      formacionE: "Formación", coordinacionE: "Coordinación", fatigaE: "Fatiga organizativa", capacidadE: "Capacidade para novas tarefas", necesidades: "Necesidades",
      necesita: { personas: "Faltan persoas", descanso: "Precisa descanso", formacion: "Viríalle ben formación", coordinacion: "Precisa coordinarse" }, sinNecesidades: "Sen necesidades urxentes",
      capacidadNivel: v => v >= 70 ? "pode asumir máis" : v >= 45 ? "ao límite" : "non pode asumir máis", enCuaresma: "Na Coresma, o detalle de cada equipo (ensaios, carga semanal) está nesta mesma lapela.",
      cond: "Estado de conservación (simulado)", condNivel: v => v >= 80 ? "moi bo" : v >= 60 ? "bo" : v >= 40 ? "mellorable" : "delicado", ultima: "Última revisión", proxima: "Próxima revisión recomendada", historia: "Historia documentada", procedencia: "Procedencia", proyectosAsoc: "Proxectos asociados",
      revisionProf: "Última revisión profesional", ficha: "Ficha", inventario: "Inventario patrimonial", accionesTurno2: "Accións desta quenda",
      presupuestoAnio: "Orzamento do ano", gastadoAnio: "Gastado", disponible: "Dispoñible", reasignar: "Reasignar entre fondos", reasignarAyuda: p => `Custa unha acción e pérdese o ${p} % do que se move: é o custo de cambiar de plans.`, de: "De", a: "A", cantidad: "Cantidade", mover: "Mover", historicoEco: "Anos anteriores", repartoAnio: "Reparto do ano",
      centroIntro: "Todo o que hai que ter a punto para o Xoves Santo. Esquema simplificado do xogo, non a organización real.",
      cuadrillas: "Cuadrillas", relevos: k => n(k, "1 portador de relevo", "# portadores de relevo"), tronos: "Tronos", vestimenta: "Túnicas e hábitos", comprobaciones: "Comprobacións de seguridade", incidenciasP: "Incidencias pendentes", horarios: "Horarios", llegadaPart: "Chegada de participantes: 22:00 (como en 2026)",
      previsionDias: "Previsión para os últimos días (simulada)", diasPrev: ["Domingo de Ramos", "Luns Santo", "Martes Santo", "Mércores Santo", "Xoves Santo"], viento: v => `vento ${v} km/h`, previsionNota: "Datos meteorolóxicos ficticios do xogo: non son unha previsión real de Viveiro.", previsionLejos: "A previsión por días coñécese nas dúas últimas semanas.",
      fueraCuaresma: "Fóra da Coresma, o Centro procesional mostra como quedou a última Semana Santa e o que se pode ir preparando.", ultimaSS: "Última Semana Santa",
      p2031Intro: "Proxectos a medio e longo prazo. Cada fase custa recursos ao comezala e traballo do equipo responsable. Podes delegar ata dous: avanzan sós cada quenda, con menos coidado e algo máis de cansazo.",
      estadosP: { activo: "En marcha", bloqueado: "Agardando un requisito", "sin-fondos": "Parado por falta de fondos", hecho: "Rematado", disponible: "Dispoñible", pronto: "Aínda non dispoñible", requisito: "Require outro proxecto" },
      faseN: (k, t) => `Fase ${k} de ${t}`, calidad: "Calidade", progresoP: "Progreso", delegado: "Delegado", delegar: "Delegar", dejarDelegar: "Deixar de delegar", trabajar: "Traballar na fase", iniciar: "Poñer en marcha", limite: "Data límite", equipoResp: "Responsable", riesgos: "Riscos", beneficios: "Ao rematalo", dependencias: "Precisa", retrasadoP: "Con atraso", limiteDelegados: "Xa hai dous proxectos delegados.",
      documentalT: "Documental do 25.º aniversario", gantt: "Calendario do documental 2027–2031", entrevistas: "Entrevistas", material: "Material recuperado", audiovisual: "Horas gravadas", nivelDoc: "Nivel de preparación", avanceDoc: "Avance", proximoHito: "Próximo fito",
      aniversarioT: "25.º aniversario · 22 de abril de 2031", campanas: "Campañas", otros: "Outros proxectos", hechos: "Rematados",
      archivoCampos: { documentos: "Documentos", fotos: "Fotografías", entrevistas: "Entrevistas", audiovisual: "Gravacións (h)", digitalizado: "Dixitalizado" }, historialT: "Historial da carreira", historialVacio: "Aínda non hai historia que contar.",
      series: { hermanos: "Cofrades (simulado)", voluntarios: "Bolsa de voluntarios", experiencia: "Experiencia media", fatiga: "Fatiga media", patrimonio: "Patrimonio (estado medio)", procesion: "Valoración da Semana Santa", anual: "Balance anual", documental: "Documental", gastado: "Recursos usados", proyectos: "Proxectos rematados", relevo: "Relevo do Grupo Xove", eventos: "Acontecementos resoltos" },
      comparar: "Comparar anos", sinDatos: "Os datos aparecen ao pechar o primeiro ano.", graficoDe: (x, v) => `${x}: ${v}`,
      balanceTitulo: y => `Balance do ano ${y}`, indAnual: { procesion: "Semana Santa", patrimonio: "Conservación patrimonial", equipos: "Equipos sostibles", recursos: "Xestión de recursos", proyectos: "Proxectos", documental: "Documental", archivo: "Arquivo histórico", hermandad: "Irmandade e acollida", grupoJoven: "Grupo Xove e relevo", imprevistos: "Resposta ante imprevistos" },
      cumplido: "Cumprido", noCumplido: "Non cumprido", logrosNuevos: "Logros do xogo", comparadoCon: y => `fronte a ${y}`, objetivosT: "Obxectivos",
      anivIntro: "Chegou o 22 de abril de 2031. Escolle os actos do programa (propostas ficticias): só podes celebrar o que se preparou a tempo, cos recursos e voluntarios que hai.",
      capacidadVol: (a, b) => `Voluntarios: ${a} de ${b} dispoñibles`, recursosDisp: (a, b) => `Recursos: ${a} de ${b} €`, celebrar: "Celebrar o aniversario", noPreparado: "Non se preparou", excesoVol: "Hai máis actos dos que poden atender os voluntarios: a calidade baixará.",
      memoriaTitulo: "Memoria de xestión 2027–2031", legado: { documental: "Documental", aniversario: "Aniversario", patrimonio: "Patrimonio conservado", relevo: "Relevo xeracional", archivo: "Arquivo recuperado", proyectos: "Proxectos rematados" },
      resultadosAnuales: "Resultados ano a ano", evolucionH: (a, b) => `Cofrades: de ${a} a ${b} (simulado)`, aprendizajes: "Aprendizaxes e recomendacións", decisionesRelevantes: "Decisións especialmente relevantes",
      recoFinal: { documental: "O documental precisa comezar cada etapa a tempo e prever os seus requisitos.", patrimonio: "A conservación preventiva constante evita urxencias na Coresma.", relevo: "O relevo xeracional constrúese cada ano co Grupo Xove e a mentoría.", archivo: "Recuperar e dixitalizar o arquivo dá material a todo o demais.", descansos: "Os equipos esgotados un ano renden menos o seguinte: reparte a carga.", prudencia: "Saír con risco grave pesa máis ca calquera outro logro: a seguridade, primeiro.", "bien-suspender": "Suspender ou acurtar a tempo foi unha boa decisión: a prudencia tamén é xestión." },
      nuevaCarrera: "Comezar outra carreira", memoriaNota: "Memoria dunha carreira simulada: non describe a xestión real da Confraría.",
      horas: { meteo: "09:00", llevadores: "11:00", patrimonio: "13:00", bandas: "17:00", cortejo: "22:00", seguridad: "22:30", decision: "23:30", procesion: "23:45", regreso: "03:00", evaluacion: "04:00" },
      horasTxt: { meteo: "Preparativos e previsión", llevadores: "Revisión de cuadrillas", patrimonio: "Montaxe e enxoval", bandas: "Coordinación coas bandas", cortejo: "Chegada de participantes e cortexo", seguridad: "Reunión final de seguridade", decision: "Decisión de saída", procesion: "Procesión", regreso: "Regreso e desmontaxe", evaluacion: "Avaliación" },
      salaControl: "Sala de control procesional", progresoProc: "Percorrido", horaEstimada: "Chegada estimada", coordEstado: "Coordinación", seguridadEstado: "Seguridade", vientoJ: v => `Vento: ${v} km/h${v >= 50 ? " (forte)" : v >= 38 ? " (moderado)" : ""}`,
      sinPasos: "Ningún trono está en condiciones de saír: aínda que escollas saír, a procesión quedará suspendida (e contará como unha suspensión evitable).", opJ2: { pausado: ["Ritmo pausado neste tramo", "Relevos con calma: máis seguro, algo máis tarde."], acelerar: ["Recuperar horario", "Menos tempo no tramo: un pouco menos seguro."] },
      cortejoMapa: "Representación esquemática do cortexo (siluetas xenéricas, non as imaxes)",
      hist: {
        inicio: "Comeza a carreira.", plan: x => `Plan do ano aprobado (${x} € repartidas).`, temporada: () => "Comeza a Coresma.", jueves: (g, s) => `Xoves Santo: valoración ${g}${s ? " (procesión suspendida)" : ""}.`, turno: x => `Quenda: ${x}.`,
        accion: x => `${x}.`, respuesta: (t, o) => `${t}: ${o}.`, caduca: t => `Sen resposta: ${t}.`, proyecto: p => `Proxecto en marcha: ${p}.`, fase: (p, f) => `${p}: rematada a fase «${f}».`, hecho: p => `Proxecto rematado: ${p}.`,
        retraso: p => `Atraso: ${p}.`, trabajo: (p, v) => `Traballo en ${p} (+${v}).`, delegar: (p, si) => `${si ? "Delegado" : "Xa non se delega"}: ${p}.`, reasignar: (a, b, v) => `Reasignadas ${v} € de ${a} a ${b}.`, balance: (g) => `Balance anual: ${g}.`,
        anio: y => `Comeza ${y}.`, logro: x => `Logro: ${x}.`, aniversario: q => `Celébrase o 25.º aniversario (calidade do programa ${q}).`, migrada: "Partida migrada da versión 1.0."
      },
      tutorial: [
  [
    "Así se xoga un ano",
    "Cada ano ten cinco etapas. O que fas nunha prepara a seguinte."
  ],
  [
    "Que podes facer esta semana",
    "Cada actividade gasta puntos de acción e, ás veces, euros. Son contadores distintos."
  ],
  [
    "Atende as mensaxes a tempo",
    "Cada mensaxe ten un prazo. Se non respondes a tempo, aplícase a opción por defecto."
  ],
  [
    "Fai avanzar un proxecto",
    "O inventario serve para saber que pezas ten a Cofradía e en que estado están."
  ],
  [
    "Decide se sae a procesión",
    "Mira o risco antes de decidir. Suspender protexe ás persoas e ás imaxes."
  ]
],
      tutVis: {
  "tiempo": [
    [
      "Asemblea",
      "Escolles cota, orzamento e proxectos."
    ],
    [
      "Coresma",
      "Cada semana gastas puntos de acción."
    ],
    [
      "Xoves Santo",
      "Decides se a procesión sae."
    ],
    [
      "Resto do ano",
      "Cada mes gastas accións de quenda."
    ],
    [
      "Balance",
      "Ves como quedou o ano."
    ]
  ],
  "ejemplo": "Exemplo",
  "tieneN": "Tes {n} puntos",
  "usas": "Usas {c} en «{a}»",
  "quedan": "Quédanche {n}",
  "puntosLeyenda": "Puntos de acción: volven cada semana.",
  "eurosLeyenda": "Euros: saen dun fondo do orzamento.",
  "venceUno": "Vence neste turno",
  "venceN": "Vence en {n} turnos",
  "prio": {
    "alta": "Prioridade alta",
    "media": "Prioridade media",
    "baja": "Prioridade baixa"
  },
  "decision": "Que decides",
  "porDefecto": "Se non respondes",
  "fases": "Fases do proxecto",
  "decideAqui": "Decides aquí",
  "sigue": "Seguinte paso: Proxectos e documental",
  "juevesEj": "Con risco alto, suspender é unha decisión responsable: sube a seguridade e a conservación. Saír así limita a nota do ano.",
  "paraVer": "Que mirar",
  "msgAviso": "Responde antes de rematar o quenda",
  "msgPregunta": "Como queres facer as fichas do inventario?",
  "opAQue": "Sube a calidade do inventario, pero custa máis traballo.",
  "opBQue": "É máis rápida e non sube a calidade.",
  "msgConsec": "Se rematas o quenda sen responder, faise a ficha sinxela.",
  "decideEn1": "Decides aquí: como facer as fichas",
  "sigueEn": "Consulta o avance en «Proxecto 2031».",
  "riesgoAlto": "Risco alto",
  "salirQue": "Sae á hora prevista. Con risco alto é a opción máis arriscada.",
  "aplazarQue": "Esperas un quenda a ver como cambia o tempo.",
  "suspenderQue": "Con risco alto, suspender protexe as persoas e as imaxes.",
  "suspenderPasa": "Suspender sube a seguridade e a conservación."
},
      tutSiguiente: "Seguinte", tutAnterior: "Anterior", tutCerrar: "Comezar a xogar", tutOmitir: "Omitir a introdución", entendido: "Entendido", guia: "Guía do xogo", guiaVolver: "Pechar a guía",
      consejosDepto: {
        inicio: "O panel resume o estado da Confraría. Os avisos do asistente explican por que recomendan cada cousa.",
        bandeja: "Responde primeiro o de prioridade alta e o que vence nesta quenda.",
        recursos: "Se un proxecto se para por falta de fondos, aquí podes reasignar, cunha perda: planificar ben en xaneiro sae máis barato.",
        p2031: "Mira as dependencias: algunhas etapas do documental precisan que outro proxecto estea rematado antes.",
        patrimonio: "Os estados son simulados. Revisar a tempo reduce o desgaste do ano; a conservación recupérao.",
        equipos: "A fatiga organizativa pasa dun ano a outro. Un equipo descansado e formado comeza mellor a Coresma.",
        procesion: "Aquí está todo o que se comprobará o Xoves Santo."
      },
      guiaManual: {
  "titulo": "Como xogar",
  "intro": "Diriges a Confraría. Organiza os teus equipos, coida o orzamento e prepara a procesión do Xoves Santo.",
  "primera": {
    "titulo": "A túa primeira partida",
    "pasos": [
      {
        "t": "Na Asemblea",
        "x": "Escolle a **cota** que pagan os cofrades, reparte o **orzamento** entre os fondos e marca os proxectos que queres comezar. Preme **Confirmar a planificación**."
      },
      {
        "t": "Durante unha semana",
        "x": "Mira o contador de **puntos de acción** e escolle actividades. Cada unha indícache cantos puntos custa. Cando non che quedan puntos, as demais aparecen bloqueadas e explican por que."
      },
      {
        "t": "Antes de avanzar",
        "x": "Revisa as **Tarefas pendentes** e as decisións abertas. Cando esteas listo, preme **Rematar a semana**."
      }
    ]
  },
  "tiempo": {
    "titulo": "Como avanza o tempo",
    "etapas": [
      {
        "i": "asamblea",
        "t": "Asemblea",
        "x": "Xaneiro: planificas o ano coa cota, o orzamento e os proxectos."
      },
      {
        "i": "cruz",
        "t": "Coresma",
        "x": "Doce semanas. Cada semana tes puntos de acción para os equipos, o patrimonio e os proxectos."
      },
      {
        "i": "vela",
        "t": "Xoves Santo",
        "x": "A procesión vívese por horas: tempo, cortexo e unha decisión sobre a saída."
      },
      {
        "i": "calendario",
        "t": "Resto do ano",
        "x": "De abril a decembro hai seis quendas mensuais. Cada quenda ten as súas propias accións."
      },
      {
        "i": "grafica",
        "t": "Balance",
        "x": "Ao pechar o ano valóranse dez apartados de xestión. En 2031, un acto de aniversario e unha memoria final."
      }
    ]
  },
  "fichas": [
    {
      "icono": "rayo",
      "t": "Accións da semana",
      "ideas": [
        "Comezas a semana con **5 puntos de acción** en Irmán principiante e Irmán experimentado, ou con **3** en Irmán Maior.",
        "Cada actividade indícache cantos **puntos** custa. Se tes 5 e escolles unha que custa 2, quedanche **3**.",
        "Algunhas actividades custan tamén **euros** do orzamento."
      ],
      "detalle": [
        [
          "Quendas mensuais",
          "Despois da Coresma, cada quenda ten as súas **accións de quenda**: 5 en principiante e 4 en experimentado e Irmán Maior. Cada unha custa **1 acción**."
        ],
        [
          "Se non che queda ningunha",
          "A actividade aparece bloqueada co seu motivo. Ao rematar a semana recuperas todos os puntos: 5, 5 ou 3 segundo a dificultade."
        ]
      ]
    },
    {
      "icono": "cartera",
      "t": "De onde sae o diñeiro",
      "ideas": [
        "A Confraría reparte os seus euros en **fondos**: funcionamento, conservación, formación, proxectos e reserva. Cada compra ou actividade sae dun deles.",
        "Os ingresos veñen da base da Confraría, das cotas dos cofrades, da comunicación e do remanente do ano anterior. Os gastos fixos descóntanse antes de repartir.",
        "Se un fondo se queda sen euros, o que depende del para."
      ],
      "detalle": [
        [
          "Remanente",
          "Ao pechar o ano, o **30 %** do que sobra en funcionamento, conservación, formación e proxectos pasa ao ano seguinte, cun tope do **20 %** da base da dificultade."
        ],
        [
          "Reserva",
          "Ao planificar, a reserva pode ter como máximo o **30 %** do orzamento. O que se pase volve a funcionamento."
        ]
      ]
    },
    {
      "icono": "personas",
      "t": "Equipos e descanso",
      "ideas": [
        "Cada equipo ten **fatiga**. O que lle pides cánsao e un equipo moi cansado rende menos.",
        "Descansar baixa a fatiga. Fóra da Coresma os equipos recupéranse sós en cada quenda, e no verán algo máis.",
        "Repetir a mesma actividade na mesma quenda rende menos cada vez."
      ],
      "ejemplo": "Exemplo: o equipo de montaxe fixo dúas formacións seguidas. A segunda rende menos: dálle unha quenda de descanso antes de repetila.",
      "detalle": [
        [
          "Límite do ano",
          "Algunhas actividades só se poden facer un número limitado de veces ao ano."
        ]
      ]
    },
    {
      "icono": "escudo",
      "t": "Patrimonio",
      "ideas": [
        "Cada peza (tronos, mantos, enseres) ten unha ficha coa súa historia documentada e o seu estado simulado.",
        "Co tempo as pezas desgástanse. Revisalas e mantelas freas o desgaste.",
        "O que non ten fonte documentada é simulado, e o xogo indícao."
      ],
      "detalle": [
        [
          "Revisión profesional",
          "As pezas especiais necesitan unha revisión profesional cada certo número de anos."
        ]
      ]
    },
    {
      "icono": "carpeta",
      "t": "Proxectos",
      "ideas": [
        "Un proxecto ten **fases**, **custo**, responsables e unha **data límite**.",
        "Ao comezar cada fase decides como facela. A decisión cambia a súa calidade, o seu custo ou a súa duración."
      ],
      "ejemplo": "Antes de escoller un proxecto, mira a data límite e se o fondo de proxectos ten euros para a primeira fase.",
      "detalle": [
        [
          "Dependencias",
          "Algunhas etapas, como as do documental, precisan que outro proxecto estea rematado antes."
        ]
      ]
    },
    {
      "icono": "mapa",
      "t": "Procesión e seguridade",
      "ideas": [
        "O Xoves Santo miras o tempo e o cortexo, e decides se **saes**, **suspendes** a saída ou **aprazas** a procesión.",
        "Saír con risco **alto ou grave** pide confirmación. Se sais así, a nota do ano na carreira non pode pasar de **50**.",
        "Suspender con risco alto ou grave é unha decisión responsable: sobe a seguridade e a conservación."
      ],
      "detalle": [
        [
          "Saír con precaución",
          "Hai opcións como «Saír e extremar a precaución» ou «Saír con relevos máis curtos». Cada unha cambia o resultado da xornada."
        ]
      ]
    },
    {
      "icono": "grafica",
      "t": "Balance do ano",
      "ideas": [
        "Ao pechar o ano valóranse **dez apartados** de xestión, como a procesión, o patrimonio, os equipos ou os recursos.",
        "A devoción non se valora. Valórase como organizas a Confraría.",
        "En 2031 escolles un acto para o aniversario do **22 de abril** e a carreira remata cunha memoria final."
      ]
    }
  ],
  "guardar": {
    "titulo": "Gardar e recuperar",
    "ideas": [
      "**Gardar**: preme Gardar e escolle unha ranura. Gárdase só neste navegador, e só se o pides.",
      "**Exportar a partida (.json)**: descarga un ficheiro para ter unha copia de seguridade.",
      "**Importar unha partida (.json)**: carga un ficheiro gardado. Se o ficheiro non é válido, a túa partida actual non se perde."
    ]
  },
  "palabras": {
    "titulo": "Palabras da Confraría",
    "lista": [
      [
        "Asemblea",
        "A reunión de xaneiro na que planificas o ano."
      ],
      [
        "Cofrades",
        "Os membros da Confraría. Pagan unha cota."
      ],
      [
        "Coresma",
        "As semanas entre o Mércores de Cinza e o Xoves Santo."
      ],
      [
        "Xoves Santo",
        "O día da procesión, no que decides se saes."
      ],
      [
        "Cortexo",
        "A orde de quen acompaña os tronos na procesión."
      ],
      [
        "Portadores",
        "Os cofrades que levan os tronos."
      ],
      [
        "Fondos",
        "As partidas de euros do xogo: funcionamento, conservación, formación, proxectos e reserva."
      ],
      [
        "Fatiga",
        "O cansazo dun equipo polo traballo acumulado."
      ]
    ]
  },
  "masDetalle": "Máis detalle"
},
      sonido: "Son", sinSonido: "O xogo non ten son: non hai gravacións propias ou autorizadas que se poidan usar.",
      juevesDe: (f, y) => `Xoves Santo · ${f} de ${y}`, informeDe: y => `Informe da Semana Santa ${y}`, recorridoDe: y => `Percorrido de 2026 (${y === 2027 ? "pendente de confirmación oficial para 2027" : "no xogo úsase o mesmo; o real fíxao a Confraría cada ano"}). Plano esquemático, non a escala.`, subtituloDe: y => `Misericordia · Tempada ${y}`,
      motivosC: { fase: "Non é o momento", "sin-acciones": "Non quedan accións nesta quenda", turno: "Só noutros meses do ano", "sin-fondos": "Non hai fondos suficientes", "este-turno": "Xa se fixo nesta quenda", incompatible: "Non é compatible co xa feito nesta quenda", limite: "Xa se fixo as veces permitidas este ano", "sin-fatiga": "O equipo non o precisa", agotado: "O equipo está demasiado canso", "nada-que-digitalizar": "Non hai nada novo que dixitalizar", hecha: "Xa está feito este ano", "no-iniciado": "O proxecto non está en marcha", requisito: "Falta un requisito", acontecimiento: "Resolve antes o acontecemento pendente", hecho: "Rematado", bloqueado: "Agardando un requisito", iniciado: "Xa está en marcha", pronto: "Aínda non se pode comezar", desconocido: "Non dispoñible" },
      partida2: "Partida", salirMenu: "Saír ao menú", guardarRanura: "Gardar", exportarCarrera: "Exportar a partida (.json)", importarCarrera: "Importar unha partida (.json)", guardarAyuda2: "Gárdase só neste navegador, se ti o pides. Nada se envía a ningún servidor. Podes exportar a partida a un arquivo e borrala cando queiras.",
      nuevaPartida: "Nova partida", continuarPartida: "Continuar unha partida", accionesDisponibles: "Accións dispoñibles", recomendado: "Recomendado", todos: "Todas", verTodo: "Ver todo", menos: "Ver menos", proyectosActivos: "Proxectos en marcha", ninguno: "Ningún", turnoActual: "Quenda actual", hitos: "Datas da quenda", leyenda: "Tipos de data"
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
