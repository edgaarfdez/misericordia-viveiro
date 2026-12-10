/* Cofradía Manager V3 · versión 3.0 jugable. En la web pública se sirve incrustada por scripts/paginas.mjs.
 * Capa visual sobre los módulos reales (ManagerContratos/REGISTRO, ManagerOrquestador, ManagerGuardado). Una sola autoridad por dato: el estado V3.
 * Compras y obras usan FIXTURES identificados. Textos GL = propuesta pendiente de revisión humana. Sin innerHTML. */
(function () {
  "use strict";
  const X = ManagerContratos, E = ManagerEconomia, O = ManagerOrquestador, R = ManagerReloj, REG = ManagerProcesion.REGISTRO, F = window.FIXTURES_V3 || {}, PUB = !window.FIXTURES_V3;   // PUB: compilación pública, sin datos de prueba ni gancho de depuración
  const CTX = { catalogo: F.catalogo, edificios: F.edificios, actividades: F.actividades, espacioLibre: e => ManagerInstalaciones.espacioLibre(e, CTX), config: { fuentesXp: { "gestion-anual": { max: 500 } }, indicadorBase: 50, actividadesMax: 4 } };   // el espacio libre se calcula sobre el estado vigente en cada orden
  const K = "cmv3dev:", DESTINOS = ["inicio", "cofradia", "economia", "patrimonio", "instalaciones", "tienda", "agenda", "trayectoria"];
  const T = {
    es: { avisoPub: "Simulación: cantidades, fechas y nombres son ficticios; no son cuentas reales de la Cofradía.", aviso: "VERSIÓN DE DESARROLLO — datos de prueba (FIXTURES). No es el juego publicado.", titulo: "Cofradía Manager 3.0", nueva: "Nueva carrera", continuar: "Continuar", ayuda: "Ayuda", ajustes: "Ajustes", sinGuardado: "No hay carrera guardada.", volver: "Portada",
      inicio: "Inicio", cofradia: "Cofradía", economia: "Economía", patrimonio: "Patrimonio", instalaciones: "Instalaciones", tienda: "Tienda", agenda: "Agenda", trayectoria: "Trayectoria",
      libre: "Dinero libre", cofrades: "Cofrades", fecha: "Fecha", acciones: "Acciones", semana: "Avanzar semana", cuatro: "Avanzar 4 semanas", desconocido: "desconocido", cancelar: "Cancelar", confirmar: "Confirmar", cerrar: "Cerrar",
      tareas: "Tareas pendientes", ninguna: "Nada pendiente ahora.", proximos: "Próximos vencimientos", cerrarAnio: "Cerrar ejercicio", reglas: "Reglas pendientes de definir", ir: "Ir",
      cuota: "Cuota", vigente: "Vigente", proxima: "Próxima", efectiva: "Efectiva desde el ejercicio", cambiarCuota: "Cambiar cuota", cuotaEuros: "Cuota (€ por cofrade)", confianza: "Confianza", ejercicio: "Ejercicio",
      tesoreria: "Tesorería", comprometido: "Comprometido", ingresos: "Ingresos ordinarios", gastos: "Gastos ordinarios", inversiones: "Inversiones", deuda: "Deuda (préstamos)", movimientos: "Movimientos recientes", sinMov: "Aún no hay movimientos.",
      protegido: "Protegido", noVenta: "Patrimonio protegido: no se compra ni se vende.", vestidor: "Vestidor", imagen: "Imagen", pieza: "Pieza", vestir: "Vestir (sin coste ni acciones)", sinPiezas: "No hay piezas poseídas para vestir.",
      obras: "Obras", encargos: "Encargos", sinObras: "Sin obras.", sinEncargos: "Sin encargos.", contratar: "Contratar obra", coste: "Coste", plazo: "Plazo", semanasU: "semanas",
      comprar: "Encargar", requisitos: "Requisitos", fixtureNota: "Catálogo de pruebas: el catálogo original (100 adquisiciones) sigue pendiente.", resultado: "Resultado",
      procesion: "Procesión", jornada: "Jornada", pronostico: "Generar pronóstico", salir: "Salir", aplazar: "Aplazar una semana", suspender: "Suspender", preparacion: "Preparación (0–100, la introduces tú)", balance: "Cerrar balance", avanzarCortejo: "Avanzar cortejo 50 m",
      nivel: "Nivel", xp: "XP", logros: "Logros", sinLogros: "Catálogo de logros ausente: no hay logros disponibles todavía.", objetivos: "Objetivos", sinObjetivos: "Sin objetivos definidos.",
      idioma: "Idioma", tema: "Tema", texto: "Tamaño de texto", movReducido: "Movimiento reducido", claro: "Claro", oscuro: "Oscuro", auto: "Automático",
      herramientas: "Guardar, exportar e importar", repetir: "Repetir última orden", decisionPrueba: "Abrir decisión de prueba (FIXTURE)", importar: "Importar partida", importarTxt: "Pega aquí el contenido del archivo", importarBtn: "Importar sin tocar la partida actual",
      guardado: "Guardado.", respaldo: "Se ha guardado una copia de la carrera anterior.", sinMotorPantalla: "Faltan datos esenciales: no se simula.",
      ayudaTxt: "Gestiona la cofradía: cobra cuotas, encarga piezas, avanza semana a semana y decide si la procesión sale, se aplaza o se suspende. Tienes 5 acciones por semana. Esta versión es de desarrollo y usa datos de prueba.", costeAcc: "Acciones", dinero: "Importe" },
    gl: { avisoPub: "Simulación: cantidades, datas e nomes son ficticios; non son contas reais da Confraría.", aviso: "VERSIÓN DE DESENVOLVEMENTO — datos de proba (FIXTURES). Non é o xogo publicado.", titulo: "Cofradía Manager 3.0", nueva: "Nova carreira", continuar: "Continuar", ayuda: "Axuda", ajustes: "Axustes", sinGuardado: "Non hai carreira gardada.", volver: "Portada",
      inicio: "Inicio", cofradia: "Confraría", economia: "Economía", patrimonio: "Patrimonio", instalaciones: "Instalacións", tienda: "Tenda", agenda: "Axenda", trayectoria: "Traxectoria",
      libre: "Diñeiro libre", cofrades: "Confrades", fecha: "Data", acciones: "Accións", semana: "Avanzar semana", cuatro: "Avanzar 4 semanas", desconocido: "descoñecido", cancelar: "Cancelar", confirmar: "Confirmar", cerrar: "Pechar",
      tareas: "Tarefas pendentes", ninguna: "Nada pendente agora.", proximos: "Próximos vencementos", cerrarAnio: "Pechar exercicio", reglas: "Regras pendentes de definir", ir: "Ir",
      cuota: "Cota", vigente: "Vixente", proxima: "Próxima", efectiva: "Efectiva desde o exercicio", cambiarCuota: "Cambiar cota", cuotaEuros: "Cota (€ por confrade)", confianza: "Confianza", ejercicio: "Exercicio",
      tesoreria: "Tesouraría", comprometido: "Comprometido", ingresos: "Ingresos ordinarios", gastos: "Gastos ordinarios", inversiones: "Investimentos", deuda: "Débeda (préstamos)", movimientos: "Movementos recentes", sinMov: "Aínda non hai movementos.",
      protegido: "Protexido", noVenta: "Patrimonio protexido: non se merca nin se vende.", vestidor: "Vestiario", imagen: "Imaxe", pieza: "Peza", vestir: "Vestir (sen custo nin accións)", sinPiezas: "Non hai pezas posuídas para vestir.",
      obras: "Obras", encargos: "Encargos", sinObras: "Sen obras.", sinEncargos: "Sen encargos.", contratar: "Contratar obra", coste: "Custo", plazo: "Prazo", semanasU: "semanas",
      comprar: "Encargar", requisitos: "Requisitos", fixtureNota: "Catálogo de probas: o catálogo orixinal (100 adquisicións) segue pendente.", resultado: "Resultado",
      procesion: "Procesión", jornada: "Xornada", pronostico: "Xerar pronóstico", salir: "Saír", aplazar: "Aprazar unha semana", suspender: "Suspender", preparacion: "Preparación (0–100, introdúcela ti)", balance: "Pechar balance", avanzarCortejo: "Avanzar cortexo 50 m",
      nivel: "Nivel", xp: "XP", logros: "Logros", sinLogros: "Catálogo de logros ausente: aínda non hai logros dispoñibles.", objetivos: "Obxectivos", sinObjetivos: "Sen obxectivos definidos.",
      idioma: "Idioma", tema: "Tema", texto: "Tamaño de texto", movReducido: "Movemento reducido", claro: "Claro", oscuro: "Escuro", auto: "Automático",
      herramientas: "Gardar, exportar e importar", repetir: "Repetir última orde", decisionPrueba: "Abrir decisión de proba (FIXTURE)", importar: "Importar partida", importarTxt: "Pega aquí o contido do ficheiro", importarBtn: "Importar sen tocar a partida actual",
      guardado: "Gardado.", respaldo: "Gardouse unha copia da carreira anterior.", sinMotorPantalla: "Faltan datos esenciais: non se simula.",
      ayudaTxt: "Xestiona a confraría: cobra cotas, encarga pezas, avanza semana a semana e decide se a procesión sae, se apraza ou se suspende. Tes 5 accións por semana. Esta versión é de desenvolvemento e usa datos de proba.", costeAcc: "Accións", dinero: "Importe" }
  };
  let alm; try { alm = window.localStorage; alm.setItem(K + "t", "1"); alm.removeItem(K + "t"); } catch (e) { const m = {}; alm = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, key: i => Object.keys(m)[i] ?? null, get length() { return Object.keys(m).length; } }; }
  const GU = ManagerGuardado.crear({ almacen: alm });
  const paginaGL = () => document.documentElement.getAttribute("data-lang") === "gl" ? "gl" : "es";   // en la web pública el idioma lo marca la dirección (/ o /gl/)
  const cargarAj = () => { let a; try { a = Object.assign({ idioma: "es", tema: "auto", texto: 100, reducido: false }, JSON.parse(alm.getItem(K + "ajustes") || "{}")); } catch (e) { a = { idioma: "es", tema: "auto", texto: 100, reducido: false }; } if (PUB && document.documentElement.hasAttribute("data-lang")) a.idioma = paginaGL(); return a; };
  let aj = cargarAj(), estado = null, vista = "portada", destino = "inicio", recorrido = null, anuncio = "", n = 0, procesando = false, ultima = null, dialogoAbierto = null;
  const sesion = Date.now().toString(36).slice(-6);
  const t = k => T[aj.idioma][k] !== undefined ? T[aj.idioma][k] : T.es[k];
  const op = p => p + "-" + sesion + "-" + String(++n).padStart(4, "0");
  const eur = c => (c === null || c === undefined ? t("desconocido") : new Intl.NumberFormat(aj.idioma === "gl" ? "gl-ES" : "es-ES", { style: "currency", currency: "EUR" }).format(c / 100));
  const h = (tag, a, ...kids) => { const x = document.createElement(tag); for (const k of Object.keys(a || {})) { const v = a[k]; if (v === false || v === null || v === undefined) continue; if (k === "class") x.className = v; else if (k.startsWith("on")) x.addEventListener(k.slice(2), v); else x.setAttribute(k, v === true ? "" : v); } for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) x.append(c.nodeType ? c : document.createTextNode(String(c))); return x; };
  const btn = (txt, fn, a) => h("button", Object.assign({ type: "button", onclick: fn }, a || {}), txt);

  let modo = "normal";   // "normal" = carrera sin datos de prueba; "pruebas" = datos FIXTURE (ranura propia)
  const RANURA = () => (modo === "pruebas" ? "pruebas" : "carrera");
  // Catálogo de la carrera normal: paquete EUR + mantos simulados y encargos personalizados (misma versión de catálogo)
  let catNormal = null; const CATALOGO_NORMAL = () => catNormal || (catNormal = Object.assign({}, window.CATALOGO_V3_EUR, { articulos: window.CATALOGO_V3_EUR.articulos.concat(window.CONTENIDO_V3.textiles.articulos) }));
  const aplicarModo = () => { const P = modo === "pruebas"; CTX.catalogo = P ? F.catalogo : CATALOGO_NORMAL(); CTX.edificios = P ? F.edificios : window.CONTENIDO_V3.edificios; CTX.actividades = P ? F.actividades : window.CONTENIDO_V3.actividades; CTX.procesion = { secciones: P ? F.secciones : window.CONTENIDO_V3.procesion.secciones }; if (P) { delete CTX.ordinario; delete CTX.hitosReales; delete CTX.config.extraordinaria; } else { CTX.ordinario = window.CONTENIDO_V3.ordinario; CTX.hitosReales = window.CONTENIDO_V3.hitosReales; CTX.config.extraordinaria = window.CONTENIDO_V3.extraordinaria; } if (P) { delete CTX.eventos; delete CTX.hitos; CTX.config.probEventoSemana = 0; } else { CTX.eventos = window.EVENTOS_V3_EUR; CTX.hitos = window.HITOS_V3_EUR; CTX.config.probEventoSemana = 0.15; CTX.config.contextualesPorSemana = 1; } };
  // ---- Guardado y órdenes ----
  const orq = ManagerOrquestador.crear({ ctx: CTX, guardar: e => GU.guardar(e, { ranura: RANURA(), reemplazar: true }), notificar: () => { anuncio = t("guardado"); } });
  function ajustar() { try { alm.setItem(K + "ajustes", JSON.stringify(aj)); } catch (e) { /* sin almacenamiento */ } document.documentElement.lang = aj.idioma; document.documentElement.dataset.tema = aj.tema; document.documentElement.style.fontSize = aj.texto + "%"; document.documentElement.dataset.reducido = aj.reducido ? "1" : "0"; }
  function resultado(r, titulo) {
    if (r.estado) estado = r.estado;
    if (!r.ok) anuncio = (titulo ? titulo + ": " : "") + (r.mensaje || r.codigo || "error");
    else { const f = (r.faltantes || []).map(x => x.mensaje); anuncio = (r.repetida ? "Orden ya aplicada: no se repite. " : "") + (r.parada ? "Parada: " + (r.parada.motivo === "decision-obligatoria" ? "decisión obligatoria" : r.parada.motivo) + ". " : "") + (r.faltantes && r.faltantes.length ? f.length + " regla(s) pendiente(s) sin aplicar. " : "") + (anuncio === t("guardado") ? t("guardado") : ""); }
    ultimoFaltantes = (r.faltantes || []).map(x => x.mensaje);
  }
  let ultimoFaltantes = [];
  function ejecutar(titulo, fn, reutilizar) { if (!estado || procesando) return; procesando = true; try { const o = reutilizar && ultima ? ultima.op : op(titulo.replace(/[^a-z]/gi, "").toLowerCase().slice(0, 6).padEnd(3, "x")); if (!reutilizar) ultima = { op: o, titulo, fn }; anuncio = ""; resultado(fn(o), titulo); } finally { procesando = false; } pintar(); }
  const cmd = (o, tipo, carga) => ({ operationId: o, careerId: estado.careerId, revisionEsperada: estado.revision, tipo, carga });
  const ordenar = (tipo, carga) => o => orq.ordenar(estado, cmd(o, tipo, carga));
  const paso = (e, tipo, carga) => { const r = X.ejecutar(e, { operationId: op("ini"), careerId: e.careerId, revisionEsperada: e.revision, tipo, carga }, REG, CTX); if (!r.ok) throw new Error(tipo + ": " + r.codigo); return r.estado; };

  function nuevaCarrera(m) {
    modo = m === "pruebas" && !PUB ? "pruebas" : "normal"; aplicarModo();
    const previo = GU.cargar({ ranura: RANURA() });
    if (previo.ok && previo.estado) { GU.guardar(previo.estado, { ranura: modo === "pruebas" ? "respaldo-pruebas" : "respaldo", reemplazar: true }); }
    let e = X.sellar(X.estadoNuevo({ careerId: "carrera-dev-" + sesion, gameDate: "2027-02-01", semilla: 2027, catalogoVersion: modo === "pruebas" ? F.catalogo.version : window.CATALOGO_V3_EUR.version, fondos: { caja: 1000000 } }));
    const INI = { recorrido, secciones: modo === "pruebas" ? F.secciones : window.CONTENIDO_V3.procesion.secciones, limites: modo === "pruebas" ? F.limites : window.CONTENIDO_V3.procesion.limites, jornada: "2027-03-25", inicio: { fecha: "2027-03-25", minuto: 1260 } };
    for (const [tp, c] of [["iniciar-reloj", {}], ["iniciar-patrimonio", {}], ["iniciar-instalaciones", { reservaInicial: 25 }], ["iniciar-eventos", {}], ["iniciar-agenda", {}], ["iniciar-reputacion", { dificultad: "normal" }], ["establecer-poblacion", { total: 600 }], ["establecer-cuota-inicial", { cuota: 2000 }], ["establecer-confianza", { valor: 60 }], ["iniciar-procesion", INI], ["cobrar-cuotas", { conceptoEs: "Cuotas del ejercicio 1 (inicio de carrera)", conceptoGl: "Cotas do exercicio 1 (inicio de carreira)" }]]) e = paso(e, tp, c);
    estado = e; GU.guardar(e, { ranura: RANURA(), reemplazar: true }); anuncio = (previo.ok && previo.estado ? t("respaldo") + " " : "") + t("guardado"); vista = "juego"; destino = "inicio"; pintar();
  }
  function continuar(m) { modo = m === "pruebas" && !PUB ? "pruebas" : "normal"; aplicarModo(); const r = GU.cargar({ ranura: RANURA() }); if (r.ok && r.estado) { estado = r.estado; vista = "juego"; destino = "inicio"; anuncio = ""; } else anuncio = t("sinGuardado"); pintar(); }

  // ---- Migración de partidas del Manager 2.0 (D: política 100 € por unidad; el original nunca se toca) ----
  const mg = { res: [], msg: "", datos: null, copia: "", resumen: "" };
  const datosV2 = () => (mg.datos ? Promise.resolve(mg.datos) : fetch(PUB ? "datos/v2.json" : "../datos-prueba/datos-v2.json").then(r => r.json()).then(j => (mg.datos = j)));
  const guMig = () => ManagerGuardado.crear({ almacen: alm, D: mg.datos.D, C: mg.datos.C });
  function resumirRes(r, g) {
    const base = { ok: !!r.ok, origen: r.origen || "texto", ranura: r.ranura || null, repetida: !!r.repetida, mensaje: r.mensaje || r.codigo || "", preservado: r.preservado };
    if (r.ok && r.ranura) { const c = g.cargar({ ranura: r.ranura, reparar: false }); if (c.ok && c.estado && c.estado.activo) { base.anio = c.estado.activo.anio; base.hermanos = c.estado.activo.hermandad && c.estado.activo.hermandad.hermanos; } }
    return base;
  }
  function buscarV2(texto) {
    datosV2().then(() => { const g = guMig(), pol = ManagerMigracion.POLITICA; const rs = texto ? [g.importar(texto, { politica: pol })] : g.importarLegado({ politica: pol });
      mg.res = rs.map(r => resumirRes(r, g)); mg.msg = mg.res.length ? "" : L("No hay partidas del Manager 2.0 en este navegador.", "Non hai partidas do Manager 2.0 neste navegador."); pintar(); })
      .catch(() => { mg.msg = L("No se pudieron cargar los catálogos del motor 2.0.", "Non se puideron cargar os catálogos do motor 2.0."); pintar(); });
  }
  function crearDesdeV2(r, opener) {
    const g = guMig(), c = g.cargar({ ranura: r.ranura, reparar: false }); if (!c.ok || !c.estado) { mg.msg = L("La partida migrada ya no está disponible.", "A partida migrada xa non está dispoñible."); pintar(); return; }
    confirmar(L("Crear carrera V3 desde la partida 2.0", "Crear carreira V3 desde a partida 2.0"), [
      L("Se crea una partida V3 NUEVA y aparte. No modifica tu partida del Manager 2.0 ni su copia migrada.", "Créase unha partida V3 NOVA e á parte. Non modifica a túa partida do Manager 2.0 nin a súa copia migrada."),
      L("Conversión: 1 unidad del motor 2.0 = 100 €. Lo que no se puede convertir se conserva aparte, solo para consulta.", "Conversión: 1 unidade do motor 2.0 = 100 €. O que non se pode converter consérvase á parte, só para consulta."),
      L("Recomendado: exporta antes una copia de la partida 2.0 (botón «Copia para exportar» de la lista).", "Recomendado: exporta antes unha copia da partida 2.0 (botón «Copia para exportar» da lista)."),
      L("Se trasladan: hermanos (", "Trasládanse: irmáns (") + r.hermanos + L("), semilla, año y dinero total de los fondos a 100 € por unidad.", "), semente, ano e diñeiro total dos fondos a 100 € por unidade."),
      L("No se trasladan: indicadores, patrimonio, historial, logros ni bandeja (siguen guardados dentro de la carrera, solo para consulta).", "Non se trasladan: indicadores, patrimonio, historial, logros nin bandexa (seguen gardados dentro da carreira, só para consulta)."),
      L("Cuota inicial (20 €) y confianza (60) son valores de simulación, no datos de tu partida.", "Cota inicial (20 €) e confianza (60) son valores de simulación, non datos da túa partida."),
      L("Si ya tienes una carrera normal, se guarda antes una copia de respaldo.", "Se xa tes unha carreira normal, gárdase antes unha copia de respaldo.")], () => {
        try { modo = "normal"; aplicarModo(); const previo = GU.cargar({ ranura: "carrera" }); if (previo.ok && previo.estado) GU.guardar(previo.estado, { ranura: "respaldo", reemplazar: true });
          const rs = ManagerMigracion.construir(c.estado, { X, catalogoVersion: window.CATALOGO_V3_EUR.version, recorrido, secciones: window.CONTENIDO_V3.procesion.secciones, limites: window.CONTENIDO_V3.procesion.limites, paso });
          if (!rs.ok) { mg.msg = rs.codigo; pintar(); return; } estado = rs.estado; GU.guardar(estado, { ranura: "carrera", reemplazar: true }); mg.resumen = L("Carrera V3 creada desde la partida 2.0: ", "Carreira V3 creada desde a partida 2.0: ") + r.hermanos + L(" hermanos, año ", " irmáns, ano ") + r.anio + L(", dinero total convertido a 100 € por unidad. Tu partida 2.0 sigue intacta.", ", diñeiro total convertido a 100 € por unidade. A túa partida 2.0 segue intacta."); anuncio = mg.resumen; vista = "juego"; destino = "inicio"; pintar();
        } catch (e) { mg.msg = String(e.message); pintar(); } }, opener);
  }
  function pMigrar() {
    const ta = h("textarea", { id: "mig-texto", rows: 5, "aria-label": L("Partida 2.0 exportada (texto)", "Partida 2.0 exportada (texto)") });
    return h("main", { id: "principal", tabindex: "-1" }, h("h1", { id: "titulo", tabindex: "-1" }, L("Importar partidas del Manager 2.0", "Importar partidas do Manager 2.0")),
      h("p", null, L("Busca las partidas guardadas por el Manager 2.0 en este navegador. Se conserva siempre el original y se convierte con una política explícita: 1 unidad del motor 2.0 = 100 €.", "Busca as partidas gardadas polo Manager 2.0 neste navegador. Consérvase sempre o orixinal e convértese cunha política explícita: 1 unidade do motor 2.0 = 100 €.")),
      btn(L("Buscar partidas 2.0", "Buscar partidas 2.0"), () => buscarV2(null), { id: "btn-buscar-v2" }), h("h2", null, L("O pega una partida exportada", "Ou pega unha partida exportada")), ta, btn(L("Importar texto", "Importar texto"), () => buscarV2(ta.value), { id: "btn-importar-v2" }),
      mg.msg ? h("p", { id: "mig-msg", role: "status" }, mg.msg) : null,
      mg.copia ? h("div", null, h("label", { for: "mig-copia" }, L("Copia del original (selecciona y copia este texto; no se modifica nada)", "Copia do orixinal (selecciona e copia este texto; non se modifica nada)")), h("textarea", { id: "mig-copia", rows: 5, readonly: "readonly" }, mg.copia)) : null,
      h("ul", { id: "mig-lista" }, mg.res.map((r, i) => h("li", { "data-mig": String(i) }, r.ok ? [L("Partida 2.0", "Partida 2.0") + " (" + r.origen + ") · " + (r.anio || "?") + " · " + (r.hermanos || "?") + " " + L("hermanos", "irmáns") + (r.repetida ? " · " + L("ya importada", "xa importada") : "") + " ", btn(L("Copia para exportar", "Copia para exportar"), () => { let tx = ""; try { tx = r.origen && r.origen !== "texto" ? (alm.getItem(r.origen) || "") : (document.getElementById("mig-texto") || {}).value || ""; } catch (e) { tx = ""; } mg.copia = tx || L("No hay texto original disponible para esta partida; copia el contenido desde donde la exportaste.", "Non hai texto orixinal dispoñible para esta partida."); pintar(); }, { class: "mig-copia" }), " ", btn(L("Crear carrera V3", "Crear carreira V3"), ev => crearDesdeV2(r, ev && ev.currentTarget), { class: "mig-crear" })] : L("No importada: ", "Non importada: ") + r.mensaje + (r.preservado ? " · " + L("el original se ha conservado", "o orixinal conservouse") : "")))),
      btn(t("volver"), () => { vista = "portada"; pintar(); }, { id: "btn-volver" }));
  }
  // ---- Diálogo de confirmación con coste, acciones, requisitos y resultado ----
  function confirmar(titulo, lineas, alOk, opener) {
    const d = h("dialog", { "aria-labelledby": "dlg-t", class: "dlg" });
    d.append(h("h2", { id: "dlg-t" }, titulo), h("ul", null, lineas.map(l => h("li", null, l))), h("div", { class: "fila" }, btn(t("confirmar"), () => { d.close(); alOk(); }), btn(t("cancelar"), () => d.close())));
    d.addEventListener("close", () => { d.remove(); if (opener && document.body.contains(opener)) opener.focus(); });
    document.body.append(d); d.showModal(); dialogoAbierto = d;
  }

  // ---- Piezas de interfaz ----
  function cabecera() {
    const r = E.resumen(estado), c = estado.cofrades, bloq = !estado.calendario.reloj;
    const cel = (id, et, v) => h("div", { id: "cab-" + id }, h("small", null, et), h("strong", null, v));
    return h("header", { class: "cab", role: "banner" }, h("button", { type: "button", class: "mini", onclick: () => { vista = "portada"; pintar(); } }, "☰ " + t("volver")), modo === "pruebas" ? h("strong", { id: "cab-modo", class: "etq" }, L("MODO DE PRUEBAS", "MODO DE PROBAS")) : null,
      cel("dinero", t("libre"), eur(r.libre)), cel("cofrades", t("cofrades"), c.total === null ? t("desconocido") : String(c.total)), cel("fecha", t("fecha"), estado.calendario.gameDate), cel("acciones", t("acciones"), estado.acciones.disponibles + " / 5"),
      btn(t("semana"), () => ejecutar("Avanzar semana", o => orq.avanzar(estado, { opId: o, semanas: 1 })), { id: "cab-avanzar-semana", disabled: bloq || procesando }));
  }
  function nav() { return h("nav", { class: "nav", "aria-label": "Principal" }, DESTINOS.map(d => h("button", { type: "button", id: "nav-" + d, "aria-current": destino === d ? "page" : false, onclick: () => { destino = d; pintar(); document.getElementById("titulo").focus(); } }, t(d)))); }
  const tarjeta = (titulo, ...c) => h("section", { class: "card" }, h("h2", null, titulo), c);
  const L = (es, gl) => aj.idioma === "gl" ? gl : es;
  const tarjetaFx = (titulo, ...c) => h("section", { class: "card fixture" }, h("h2", null, titulo), h("p", { class: "etq" }, L("DATOS DE PRUEBA (FIXTURE): no son datos reales de la Cofradía ni parte de la carrera normal.", "DATOS DE PROBA (FIXTURE): non son datos reais da Confraría nin parte da carreira normal.")), c);
  const dato = (k, v) => h("div", { class: "dato" }, h("small", null, k), h("strong", null, v));
  const vacio = txt => h("p", { class: "vacio" }, txt);

  function pInicio() {
    const tareas = [], dec = orq.decisionesPendientes(estado), c = estado.cofrades, RE = estado.calendario.reloj;
    for (const id of dec) { const ev = CTX.eventos && CTX.eventos.items.find(x => x.id === id); if (ev) { tareas.push(h("li", { class: "evento", "data-evento": id }, h("strong", null, L(ev.name.es, ev.name.gl)), h("p", null, L(ev.description.es, ev.description.gl)), h("p", { class: "etq" }, (PUB ? L("Elige una opción: cada una muestra su coste y su resultado.", "Escolle unha opción: cada unha mostra o seu custo e o seu resultado.") : L("Acontecimiento adaptado del paquete EUR (propuesta de simulación, no el banco original). Sin imagen recuperada.", "Acontecemento adaptado do paquete EUR (proposta de simulación, non o banco orixinal). Sen imaxe recuperada."))),
        ev.options.map(o => h("div", { class: "fila" }, btn(L(o.label.es, o.label.gl) + (o.cost_cents ? " · " + eur(o.cost_cents) : ""), op => confirmar(L("Decidir: ", "Decidir: ") + L(ev.name.es, ev.name.gl), [L(o.label.es, o.label.gl), L(o.result.es, o.result.gl), L("Coste: ", "Custo: ") + eur(o.cost_cents), L("Efectos: ", "Efectos: ") + (o.effects.map(f => f.tipo === "indicador" ? f.id + " " + (f.delta > 0 ? "+" : "") + f.delta : f.tipo === "programar" ? L("sigue en ", "segue en ") + f.meses + L(" mes(es)", " mes(es)") : null).filter(Boolean).join(", ") || L("ninguno", "ningún"))], () => ejecutar(L("Decidir acontecimiento", "Decidir acontecemento"), ordenar("elegir-opcion", { id, opcion: o.id, conceptoEs: ev.name.es.slice(0, 80), conceptoGl: ev.name.gl.slice(0, 80), fondo: "caja" })), op && op.currentTarget), { class: "ev-op" }))),
        btn("Aplazar una semana", () => ejecutar("Aplazar decisión", ordenar("aplazar-evento", { id, hasta: R.sumarDias(estado.calendario.gameDate, 8) }))))); continue; }
      tareas.push(h("li", null, "Decisión obligatoria: " + id + " ", btn("Aplazar una semana", () => ejecutar("Aplazar decisión", ordenar("aplazar-evento", { id, hasta: R.sumarDias(estado.calendario.gameDate, 8) }))))); }
    const anioEj = RE ? Number(RE.inicio.slice(0, 4)) + c.ejercicio - 1 : null;
    if (RE && RE.cierres[String(anioEj)]) tareas.push(h("li", null, t("cerrarAnio") + " " + c.ejercicio + " (" + anioEj + ") ", btn(t("cerrarAnio"), () => ejecutar("Cerrar ejercicio", o => orq.cerrarAnio(estado, { opId: o })), { id: "btn-cerrar-anio" })));
    const P = estado.procesion; if (P && P.estado === "listo") tareas.push(h("li", null, t("procesion") + ": " + t("jornada") + " " + P.jornada + (P.meteo.decision ? "" : " · pendiente de decidir"), " ", btn(t("ir"), () => { destino = "agenda"; pintar(); })));
    const venc = RE ? R.vencimientos(estado).slice(0, 5) : [];
    return [tarjeta(t("tareas"), tareas.length ? h("ul", null, tareas) : vacio(t("ninguna"))), tarjeta(t("proximos"), venc.length ? h("ul", null, venc.map(v => h("li", null, v.fecha + " · " + v.tipo + " · " + v.id))) : vacio(t("ninguna")), btn(t("cuatro"), () => ejecutar("Avanzar 4 semanas", o => orq.avanzar(estado, { opId: o, semanas: 4 })), { id: "btn-cuatro" })),
      PUB ? null : h("details", { class: "card" }, h("summary", null, t("reglas")), h("ul", null, Object.values(O.REGLAS_AUSENTES).map(x => h("li", null, x))))];   // aviso técnico: solo en desarrollo
  }
  // Previsión de la fórmula de crecimiento (referencia, no aprobada como dato real): cuánto cambiarían los cofrades en un año con la cuota indicada
  function prevCuota(c, inp) {
    const p = h("p", { id: "prev-cuota", role: "status" }); if (c.total === null || c.confianza === null) return p;
    const act = Math.min((c.contadores.actividades || []).length, 4), cam = Math.min((c.contadores.campanas || []).length, 2);
    const calc = () => { const q = Math.round(Number(inp.value) * 100); if (!(q >= 1000 && q <= 3000)) { p.textContent = ""; return; } const n = ManagerCofrades.simular({ N: c.total, c: c.confianza, qCents: q, a: act, p: cam, anios: 1 })[1], d = n - c.total;
      p.textContent = L("Previsión al cierre con esta cuota y las actividades hechas este año: ", "Previsión ao peche con esta cota e as actividades feitas este ano: ") + (d >= 0 ? "+" : "") + d + L(" cofrades. Más cuota = más ingresos pero menos altas; actividades y campañas atraen cofrades.", " confrades. Máis cota = máis ingresos pero menos altas; actividades e campañas atraen confrades."); };
    inp.addEventListener("input", calc); calc(); return p;
  }
  function pCofradia() {
    const c = estado.cofrades, inp = h("input", { id: "in-cuota", type: "number", min: "10", max: "30", step: "0.5", value: c.cuota.proxima === null ? "" : String(c.cuota.proxima / 100) });
    return [tarjeta("Datos", h("div", { class: "datos" }, dato(t("cofrades"), c.total === null ? t("desconocido") : String(c.total)), dato(t("confianza"), c.confianza === null ? t("desconocido") : String(c.confianza)), dato(t("ejercicio"), String(c.ejercicio)))),
      modo !== "pruebas" ? indicadoresTarjeta() : null,
      tarjeta(t("cuota"), h("p", null, c.cuota.ultimoCobrado === c.ejercicio ? L("La cuota del ejercicio " + c.ejercicio + " ya se cobró al inicio del ejercicio (una sola vez; no se vuelve a cobrar al cerrar el año).", "A cota do exercicio " + c.ejercicio + " cobrouse ao inicio do exercicio (unha soa vez; non se volve cobrar ao pechar o ano).") : L("Cuota del ejercicio " + c.ejercicio + " aún sin cobrar.", "Cota do exercicio " + c.ejercicio + " aínda sen cobrar.")), h("div", { class: "datos" }, dato(t("vigente"), eur(c.cuota.vigente)), dato(t("proxima"), eur(c.cuota.proxima)), dato(t("efectiva"), String(c.cuota.efectivaDesde))),
        h("label", { for: "in-cuota" }, t("cuotaEuros")), inp, prevCuota(c, inp), btn(t("cambiarCuota"), ev => { const cents = Math.round(Number(inp.value) * 100); confirmar(t("cambiarCuota"), [t("cuota") + ": " + eur(cents), "Sin cobro nuevo: el cambio rige en el siguiente ejercicio.", t("costeAcc") + ": 0"], () => ejecutar("Cambiar cuota", ordenar("cambiar-cuota", { cuota: cents })), ev.currentTarget); }, { id: "btn-cuota" }))];
  }
  function pEconomia() {
    const r = E.resumen(estado), mv = estado.libro.movimientos.slice(-15).reverse();
    return [tarjeta("Resumen", h("div", { class: "datos" }, dato(t("tesoreria"), eur(r.tesoreria)), dato(t("comprometido"), eur(r.comprometido)), dato(t("libre"), eur(r.libre)), dato(t("ingresos"), eur(r.ingresosOrdinarios)), dato(t("gastos"), eur(r.gastosOrdinarios)), dato(t("inversiones"), eur(r.inversiones)), dato(t("deuda"), eur(r.deuda)))),
      tarjeta(L("Préstamos, obligaciones y mantenimiento", "Préstamos, obrigas e mantemento"), (() => { const pr = Object.entries(estado.economia.prestamos || {}), ob = Object.values(estado.economia.obligaciones || {}), dv = Object.entries(estado.instalaciones.devengos || {}); const it = [];
        for (const [id, l] of pr) it.push(h("li", null, id + " · " + L("firmado ", "asinado ") + (l.firma || L("sin fecha (contrato antiguo)", "sen data (contrato antigo)")) + (l.calendario && l.calendario[l.pagadas] && l.calendario[l.pagadas].fecha ? " · " + L("próximo vencimiento ", "próximo vencemento ") + l.calendario[l.pagadas].fecha + " · " + eur(l.calendario[l.pagadas].principal) + " + " + eur(l.calendario[l.pagadas].interes) : "") + " · " + l.pagadas + "/" + (l.calendario ? l.calendario.length : "?")));
        for (const o of ob) it.push(h("li", { class: "aviso-b" }, L("Obligación pendiente: ", "Obriga pendente: ") + (o.tipo || "") + " · " + eur(o.importe)));
        for (const [y, d] of dv) it.push(h("li", null, L("Mantenimiento ", "Mantemento ") + y + ": " + eur(d.total) + (d.pendiente > 0 ? " · " + L("pendiente ", "pendente ") + eur(d.pendiente) : "") + (d.desconocidos && d.desconocidos.length ? " · " + L("importes desconocidos (no son 0): ", "importes descoñecidos (non son 0): ") + d.desconocidos.length : "")));
        return it.length ? h("ul", null, it) : vacio(L("Sin préstamos, obligaciones ni mantenimiento devengado.", "Sen préstamos, obrigas nin mantemento devindicado.")); })()),
      tarjeta(t("movimientos"), mv.length ? h("table", null, h("tbody", null, mv.map(m => h("tr", null, h("td", null, m.fecha || ""), h("td", null, m.concepto || m.conceptoEs || m.categoria || ""), h("td", { class: "num" }, eur(m.importe)))))) : vacio(t("sinMov")))];
  }
  function pPatrimonio() {
    const inv = estado.inventario, im = inv.filter(x => x.tipo === "imagen"), pz = inv.filter(x => !x.protegido && Array.isArray(x.compatibleCon) && ManagerPatrimonio.SLOTS.includes(x.tipo)), s1 = h("select", { id: "sel-imagen" }, im.map(x => h("option", { value: x.id }, x.nombre ? x.nombre[aj.idioma] || x.nombre.es : x.id))), s2 = h("select", { id: "sel-pieza" }, pz.map(x => h("option", { value: x.id }, x.nombre ? x.nombre[aj.idioma] || x.nombre.es : x.id)));
    return [tarjeta("Inventario", h("ul", { class: "lista" }, inv.map(x => h("li", null, (x.nombre ? x.nombre[aj.idioma] || x.nombre.es : x.id) + " ", x.protegido ? h("span", { class: "etq" }, "🔒 " + t("protegido")) : null, x.ubicacion ? " · " + x.ubicacion : "")), ), h("p", null, t("noVenta"))),
      tarjeta(L("Cesiones y préstamos de piezas", "Cesións e préstamos de pezas"), (() => { const P = estado.patrimonio, pr = Object.entries(P.prestamos || {}), ce = Object.entries(P.donaciones || {}).filter(([, d]) => d.estado === "cesion"), it = [];
        for (const [id, x] of pr) it.push(h("li", null, id + " · " + (x.direccion === "entrada" ? L("pieza ajena recibida de ", "peza allea recibida de ") : L("pieza propia prestada a ", "peza propia prestada a ")) + x.entidad + " · " + L("retorno ", "retorno ") + x.retorno));
        for (const [id, d] of ce) it.push(h("li", null, id + " · " + L("cesión propia a ", "cesión propia a ") + d.cesion.entidad + " · " + L("retorno ", "retorno ") + d.cesion.retorno + " · " + L("espacio reservado", "espazo reservado")));
        return h("div", null, it.length ? h("ul", { id: "lista-cesiones" }, it) : vacio(L("Sin cesiones ni préstamos en curso.", "Sen cesións nin préstamos en curso.")), h("p", { class: "vacio" }, L("Al vencer, la pieza propia vuelve al inventario con su identidad e historial; la ajena se devuelve sin venta ni ingreso. Nuevas cesiones: pendiente de definir entidades y condiciones.", "Ao vencer, a peza propia volve ao inventario coa súa identidade e historial; a allea devólvese sen venda nin ingreso. Novas cesións: pendente de definir entidades e condicións."))); })()),
      tarjeta(t("vestidor"), pz.length ? [h("label", { for: "sel-imagen" }, t("imagen")), s1, h("label", { for: "sel-pieza" }, t("pieza")), s2, btn(t("vestir"), () => ejecutar("Vestir", ordenar("vestir-imagen", { imagen: s1.value, pieza: s2.value })), { id: "btn-vestir" })] : vacio(t("sinPiezas")))];
  }
  function obrasNormales() {
    const I = estado.instalaciones, Mi = ManagerInstalaciones, sp = Mi.espacio(estado, CTX), activo = I.edificios[I.principal], enObra = Object.values(I.obras || {}).some(o => o.estado === "en-obra" || o.estado === "entregada");
    const motivo = d => { if (enObra) return L("Ya hay una obra en marcha.", "Xa hai unha obra en marcha."); if (d.capacidad <= activo.capacidad) return L("No aumenta la capacidad actual.", "Non aumenta a capacidade actual."); if (d.requierePrincipal && I.principal !== d.requierePrincipal) return L("Exige tener activo el almacén.", "Esixe ter activo o almacén."); if (ManagerEconomia.resumen(estado).libre < d.precioCents) return L("Caja libre insuficiente (el precio total debe estar disponible).", "Caixa libre insuficiente (o prezo total debe estar dispoñible)."); return null; };
    const fila = d => { const m = motivo(d), nom = d.name[aj.idioma], ant = Math.floor(d.precioCents * d.anticipoBps / 10000);
      return h("article", { class: "art", id: "obra-" + d.id }, h("h3", null, nom), h("div", { class: "datos" }, dato(L("Capacidad", "Capacidade"), String(d.capacidad)), dato(t("coste"), eur(d.precioCents)), dato(L("Al formalizar (30 %)", "Ao formalizar (30 %)"), eur(ant)), dato(L("A la entrega (70 %)", "Na entrega (70 %)"), eur(d.precioCents - ant)), dato(t("plazo"), d.semanas + " " + t("semanasU")), dato(L("Mantenimiento anual", "Mantemento anual"), eur(d.mantenimientoCents))),
        d.modo === "ampliacion" ? h("p", { class: "vacio" }, L("Ampliación: pagas solo el incremento; el mantenimiento total es el del almacén más el 2 % del incremento.", "Ampliación: pagas só o incremento; o mantemento total é o do almacén máis o 2 % do incremento.")) : null,
        m ? h("p", { class: "aviso-b" }, m) : btn(t("contratar"), ev => confirmar(t("contratar") + ": " + nom, [t("coste") + ": " + eur(d.precioCents), L("Ahora (30 %): ", "Agora (30 %): ") + eur(ant), L("A la entrega (70 %): ", "Na entrega (70 %): ") + eur(d.precioCents - ant), t("plazo") + ": " + d.semanas + " " + t("semanasU"), L("Mantenimiento anual desde la entrega (prorrateado): ", "Mantemento anual desde a entrega (prorrateado): ") + eur(d.mantenimientoCents), L("Sustituye al edificio actual: este deja de generar mantenimiento nuevo.", "Substitúe ao edificio actual: este deixa de xerar mantemento novo.")],
          () => ejecutar("Contratar obra", ordenar("contratar-obra", { edificio: d.id, conceptoEs: "Obra: " + d.name.es, conceptoGl: "Obra: " + d.name.gl })), ev.currentTarget), { id: "btn-obra-" + d.id })); };
    return tarjeta(L("Obras e instalaciones", "Obras e instalacións"), h("div", { class: "datos" }, dato(L("Edificio actual", "Edificio actual"), activo.capacidad + " " + L("unidades", "unidades")), dato(L("Ocupación", "Ocupación"), sp ? sp.ocupado + " + " + sp.reservaInicial + " " + L("(reserva histórica)", "(reserva histórica)") : "—"), dato(L("Libre", "Libre"), sp && sp.libre !== null ? String(sp.libre) : t("desconocido"))),
      h("p", { class: "vacio" }, L("Importes de referencia de simulación (no son cuentas reales). El nivel inicial ya existe y conserva sus gastos actuales.", "Importes de referencia de simulación (non son contas reais). O nivel inicial xa existe e conserva os seus gastos actuais.")), ...CTX.edificios.items.map(fila)); }
  function pInstalaciones() {
    const ob = Object.entries(estado.instalaciones.obras || {}), en = estado.encargos, ed = F.edificios ? F.edificios.items[0] : null;
    return [tarjeta("Capacidad", h("div", { class: "datos" }, dato("Reserva inicial", String(estado.instalaciones.reserva === undefined ? t("desconocido") : estado.instalaciones.reserva)))),
      tarjeta(t("obras"), ob.length ? h("ul", null, ob.map(([id, o]) => h("li", null, id + " · " + o.estado + " · " + (o.fechaFin || "")))) : vacio(t("sinObras"))),
      modo !== "pruebas" ? obrasNormales() : tarjetaFx(L("Obras de prueba", "Obras de proba"), btn(t("contratar") + " (FIXTURE: " + ed.id + ")", ev => confirmar(t("contratar") + " · FIXTURE", [t("coste") + ": " + eur(ed.precioCents), t("plazo") + ": " + ed.semanas + " " + t("semanasU"), t("costeAcc") + ": ver motor"], () => ejecutar("Contratar obra", ordenar("contratar-obra", { edificio: ed.id, conceptoEs: "Obra (fixture)", conceptoGl: "Obra (fixture)" })), ev.currentTarget), { id: "btn-obra", class: "fix" })),
      tarjeta(t("encargos"), en.length ? h("ul", null, en.map(x => h("li", null, (x.articuloId || x.id) + " · " + (x.estado || "") + " · " + (x.fechaEntrega || "")))) : vacio(t("sinEncargos")))];
  }
  // ---- Tienda de la carrera normal: catálogo EUR previo (72 adquisiciones), con filtros, ficha bajo demanda y bloqueos explícitos ----
  let filtroGrupo = "todos", soloAdq = false;
  const IND = () => ({ memoria: L("Memoria", "Memoria"), coordinacion: L("Coordinación", "Coordinación"), seguridad: L("Seguridad", "Seguridade"), comunicacion: L("Comunicación", "Comunicación"), convivencia: L("Convivencia", "Convivencia") });
  function indicadoresTarjeta() {
    const I = ManagerIndicadores.calcular(estado, CTX), n = Object.values(I).reduce((s, x) => s + x.fuentes.length + x.caducados.length, 0), M = ManagerIndicadores.MAPA;
    return tarjeta(L("Indicadores de preparación", "Indicadores de preparación"), h("p", { class: "vacio" }, L("Valor inicial de simulación 50/100 (no es una medición real). Las mejoras solo cuentan desde la recepción y mientras estén activas; tope +12 por indicador. Coordinación alimenta la reputación (organización · coordinación) solo cuando hay mejoras activas; convivencia equivale a la confianza de los cofrades pero no se suma a ella.", "Valor inicial de simulación 50/100 (non é unha medición real). As melloras só contan desde a recepción e mentres estean activas; tope +12 por indicador. Coordinación alimenta a reputación (organización · coordinación) só cando hai melloras activas; convivencia equivale á confianza dos cofrades pero non se suma a ela.")),
      h("ul", { id: "lista-indicadores" }, ManagerIndicadores.IDS.map(id => h("li", { id: "ind-" + id }, IND()[id] + ": " + I[id].valor + " / 100 (+" + I[id].bonus + " " + L("de mejoras", "de melloras") + ")" + (I[id].caducados.length ? " · " + I[id].caducados.length + " " + L("caducada(s)", "caducada(s)") : "") + (M[id].integrado ? " · " + L("integrado en reputación", "integrado en reputación") : "")))), n === 0 ? vacio(L("Sin mejoras recibidas todavía.", "Sen melloras recibidas aínda.")) : null); }
  function estadoArticulo(a) {
    const Tn = ManagerTienda, T = estado.tienda || {}, recibido = estado.inventario.some(b => b.articuloId === a.id), ped = Object.values(T.pedidos || {}).find(p => p.articuloId === a.id && p.estado === "pendiente");
    if (recibido) return { clave: "recibido", txt: L("Recibido", "Recibido") }; if (ped) return { clave: "encargado", txt: L("Encargado · entrega " + (ped.entrega || ped.fechaEntrega || ""), "Encargado · entrega " + (ped.entrega || ped.fechaEntrega || "")), ped };
    const bl = Tn.ficha(estado, a, CTX).bloqueos; if (bl.length) return { clave: "bloqueado", txt: L("Bloqueado", "Bloqueado"), bl }; return { clave: "disponible", txt: L("Disponible", "Dispoñible"), bl: [] };
  }
  // Encargo personalizado de manto: material, color y bordado → presupuesto, adelanto (30 %) y plazo antes de confirmar
  function encargoTarjeta() {
    const O = window.CONTENIDO_V3.textiles.opciones, sel = (id, lab, ops, nom) => [h("label", { for: id }, lab), h("select", { id }, Object.keys(ops).map(k => h("option", { value: k }, nom(k, ops[k]))))];
    const [lm, sm] = sel("enc-mat", L("Material", "Material"), O.material, (k, v) => L(v[1], v[2])), [lc, sc] = sel("enc-col", L("Color", "Cor"), O.color, (k, v) => L(v[0], v[1])), [lb, sb] = sel("enc-bor", L("Bordado", "Bordado"), O.bordado, (k, v) => L(v[2], v[3]));
    const res = h("p", { id: "enc-res", role: "status" }), boton = h("div");
    const art = () => CTX.catalogo.articulos.find(a => a.id === "enc-manto-" + sm.value + "-" + sc.value + "-" + sb.value);
    const calc = () => { const a = art(); if (!a) return; res.textContent = L("Presupuesto: ", "Orzamento: ") + eur(a.price_cents) + L(" · Adelanto ahora (30 %): ", " · Adianto agora (30 %): ") + eur(Math.floor(a.price_cents * 0.3)) + L(" · Plazo: ", " · Prazo: ") + a.weeks + " " + t("semanasU");
      boton.replaceChildren(btn(L("Encargar este manto", "Encargar este manto"), ev => confirmar(L("Encargo personalizado", "Encargo personalizado") + ": " + a.name[aj.idioma], [t("coste") + ": " + eur(a.price_cents), L("Ahora (30 %): ", "Agora (30 %): ") + eur(Math.floor(a.price_cents * 0.3)) + " · " + L("A la entrega (70 %): ", "Na entrega (70 %): ") + eur(a.price_cents - Math.floor(a.price_cents * 0.3)), t("plazo") + ": " + a.weeks + " " + t("semanasU"), t("costeAcc") + ": " + a.actions, L("Cancelar antes de empezar la fabricación devuelve el adelanto.", "Cancelar antes de comezar a fabricación devolve o adianto."), L("Al recibirlo aparece en el vestidor de la Clemencia.", "Ao recibilo aparece no vestidor da Clemencia.")],
        () => ejecutar("Encargar", o => { const id = "cot-" + o.slice(-10), r = orq.ordenar(estado, cmd(o + "a", "cotizar-articulo", { id, articuloId: a.id })); if (!r.ok) return r; return orq.ordenar(r.estado, { operationId: o + "b", careerId: estado.careerId, revisionEsperada: r.estado.revision, tipo: "confirmar-compra", carga: { cotizacionId: id, conceptoEs: a.name.es.slice(0, 80), conceptoGl: a.name.gl.slice(0, 80) } }); }), ev.currentTarget), { id: "btn-encargo" })); };
    for (const x of [sm, sc, sb]) x.addEventListener("change", calc); calc();
    return tarjeta(L("Encargo personalizado de manto", "Encargo personalizado de manto"), h("p", { class: "vacio" }, L("Elige material, color y bordado. Precios y plazos de simulación.", "Escolle material, cor e bordado. Prezos e prazos de simulación.")), h("div", { class: "fila" }, lm, sm, lc, sc, lb, sb), res, boton);
  }
  function tiendaNormal() {
    const Tn = ManagerTienda, K = CTX.catalogo, G = K.grupos, nombre = id => { const a = K.articulos.find(x => x.id === id); return a ? a.name[aj.idioma] : id; };
    const reqTxt = r => !r || r.ninguno ? L("Sin requisitos", "Sen requisitos") : r.activo ? L("Requiere haber recibido: ", "Require ter recibido: ") + nombre(r.activo) : (r.all || []).map(x => nombre(x.activo)).join(", ");
    const filas = K.articulos.filter(a => !a.encargo && (filtroGrupo === "todos" || a.category === filtroGrupo) && (!soloAdq || estadoArticulo(a).clave === "disponible"));
    const sel = h("select", { id: "sel-grupo", onchange: ev => { filtroGrupo = ev.target.value; pintar(); document.getElementById("sel-grupo").focus(); } }, h("option", { value: "todos" }, L("Todas las categorías", "Todas as categorías")), Object.entries(G).map(([k, v]) => h("option", { value: k, selected: k === filtroGrupo }, v[aj.idioma])));
    const chk = h("input", { type: "checkbox", id: "chk-adq", checked: soloAdq, onchange: ev => { soloAdq = ev.target.checked; pintar(); document.getElementById("chk-adq").focus(); } });
    const ped = Object.values((estado.tienda || {}).pedidos || {}).filter(p => p.estado === "pendiente");
    const ficha = a => { const st = estadoArticulo(a), nom = a.name[aj.idioma], ef = (a.effects || []).map(e => "+" + e.valor + " " + IND()[e.indicador]).join(", ");
      const comprar = st.clave === "disponible" ? btn(t("comprar"), ev => confirmar(t("comprar") + ": " + nom, [t("coste") + ": " + eur(a.price_cents), L("Ahora (30 %): ", "Agora (30 %): ") + eur(Math.floor(a.price_cents * 0.3)) + " · " + L("A la entrega (70 %): ", "Na entrega (70 %): ") + eur(a.price_cents - Math.floor(a.price_cents * 0.3)), L("Mantenimiento anual: ", "Mantemento anual: ") + eur(a.recurring_cents), t("costeAcc") + ": " + a.actions + " · " + L("Espacio reservado: ", "Espazo reservado: ") + a.espacio, t("plazo") + ": " + a.plazoMeses + " " + L("mes(es) de calendario", "mes(es) de calendario"), L("Cancelar antes de que empiece la fabricación (14 días tras formalizar) devuelve el adelanto; después no es reembolsable y se libera el saldo.", "Cancelar antes de que empece a fabricación (14 días tras formalizar) devolve o adiantamento; despois non é reembolsable e libérase o saldo."), L("No se cobra el resto sin entregar.", "Non se cobra o resto sen entregar.")],
        () => ejecutar("Encargar", o => { const id = "cot-" + o.slice(-10), r = orq.ordenar(estado, cmd(o + "a", "cotizar-articulo", { id, articuloId: a.id })); if (!r.ok) return r; return orq.ordenar(r.estado, { operationId: o + "b", careerId: estado.careerId, revisionEsperada: r.estado.revision, tipo: "confirmar-compra", carga: { cotizacionId: id, conceptoEs: "Encargo: " + a.name.es, conceptoGl: "Encargo: " + a.name.gl } }); }), ev.currentTarget), { id: "btn-comprar-" + a.id }) : null;
      return h("details", { class: "art", id: "art-" + a.id }, h("summary", null, h("strong", null, nom), " · " + eur(a.price_cents) + " · ", h("span", { class: "etq", "data-estado": st.clave }, st.txt)),
        h("p", null, a.description[aj.idioma]), h("div", { class: "datos" }, dato(t("coste"), eur(a.price_cents)), dato(L("Mantenimiento anual", "Mantemento anual"), eur(a.recurring_cents)), dato(t("plazo"), a.plazoMeses + " " + L(a.plazoMeses === 1 ? "mes" : "meses", a.plazoMeses === 1 ? "mes" : "meses")), dato(t("costeAcc"), String(a.actions)), dato(L("Espacio", "Espazo"), String(a.espacio)), dato(L("Utilidad", "Utilidade"), ef || L("sin efecto", "sen efecto")), a.vidaMeses ? dato(L("Vigencia", "Vixencia"), a.vidaMeses + " " + L("meses", "meses") + (a.efectoPersiste ? " · " + L("el efecto se conserva", "o efecto consérvase") : "")) : null),
        h("p", null, reqTxt(a.requirements)), st.bl && st.bl.length ? h("p", { class: "aviso-b" }, st.bl.map(b => b.codigo === "requisito_no_cumplido" ? L("Falta cumplir un requisito.", "Falta cumprir un requisito.") : Tn.mensaje(b.codigo, aj.idioma)).join(" ")) : null, comprar); };
    return [tarjeta(t("tienda"), h("p", { class: "vacio" }, L("Catálogo previo de " + window.CATALOGO_V3_EUR.articulos.length + " adquisiciones en euros y 5 mantos simulados (paquete EUR, revisión " + K.version + "). No son las 100 originales ni cuentas reales de la Cofradía. Los efectos (+N) son mejoras de preparación; tope +12 por indicador.", "Catálogo previo de " + window.CATALOGO_V3_EUR.articulos.length + " adquisicións en euros e 5 mantos simulados (paquete EUR, revisión " + K.version + "). Non son as 100 orixinais nin contas reais da Confraría. Os efectos (+N) son melloras de preparación; tope +12 por indicador.")),
        h("div", { class: "fila" }, h("label", { for: "sel-grupo" }, L("Categoría", "Categoría")), sel, h("label", { for: "chk-adq" }, chk, " " + L("Solo las que puedo encargar ahora", "Só as que podo encargar agora")))),
      tarjeta(L("Pedidos en curso", "Pedidos en curso"), ped.length ? h("ul", { id: "lista-pedidos" }, Object.entries(estado.tienda.pedidos).filter(([, p]) => p.estado === "pendiente").map(([id, p]) => { const fase = ManagerTienda.faseDe(p, estado.calendario.gameDate); return h("li", { id: "ped-" + p.articuloId }, nombre(p.articuloId) + " · " + L("entrega ", "entrega ") + p.fechaEntrega + (fase ? " · " + (fase === "formalizado" ? L("formalizado (se puede cancelar con reembolso)", "formalizado (pódese cancelar con reembolso)") : L("en fabricación (sin reembolso)", "en fabricación (sen reembolso)")) : "") + " ", btn(L("Cancelar", "Cancelar"), ev => confirmar(L("Cancelar encargo", "Cancelar encargo") + ": " + nombre(p.articuloId), [fase === "formalizado" ? L("Se devuelve el adelanto y se libera el saldo.", "Devólvese o adiantamento e libérase o saldo.") : L("El adelanto no es reembolsable; se libera el saldo no ejecutado.", "O adiantamento non é reembolsable; libérase o saldo non executado.")], () => ejecutar("Cancelar encargo", ordenar("cancelar-compra", { id, conceptoEs: "Cancelación de encargo", conceptoGl: "Cancelación de encargo" })), ev.currentTarget), { id: "btn-cancelar-" + p.articuloId })); })) : vacio(L("Sin pedidos pendientes.", "Sen pedidos pendentes."))),
      tarjeta(L("Catálogo", "Catálogo") + " (" + filas.length + ")", filas.length ? h("div", { id: "lista-catalogo" }, filas.map(ficha)) : vacio(L("Ningún artículo cumple el filtro.", "Ningún artigo cumpre o filtro.")))];
  }
  function pTienda() {
    if (modo !== "pruebas") return [].concat(tiendaNormal(), encargoTarjeta());
    const Tn = ManagerTienda, a = F.catalogo.articulos[0], f = Tn.ficha(estado, a, CTX), nom = a.name[aj.idioma], bl = f.bloqueos;
    return [tarjetaFx("Catálogo de pruebas", h("p", { class: "vacio" }, t("fixtureNota")),
      h("article", { class: "art" }, h("h3", null, nom), h("p", null, a.description[aj.idioma]), h("div", { class: "datos" }, dato(t("coste"), eur(f.precio)), dato(t("plazo"), f.plazoSemanas + " " + t("semanasU")), dato(t("costeAcc"), String(f.acciones))),
        bl.length ? h("p", { class: "aviso-b" }, bl.map(b => b.codigo).join(", ")) : null,
        btn(t("comprar"), ev => confirmar(t("comprar") + ": " + nom, [t("coste") + ": " + eur(f.precio), t("costeAcc") + ": " + f.acciones, t("plazo") + ": " + f.plazoSemanas + " " + t("semanasU"), t("resultado") + ": encargo pendiente de entrega"], () => ejecutar("Encargar", o => { const id = "cot-" + o.slice(-10), r = orq.ordenar(estado, cmd(o + "a", "cotizar-articulo", { id, articuloId: a.id })); if (!r.ok) return r; return orq.ordenar(r.estado, { operationId: o + "b", careerId: estado.careerId, revisionEsperada: r.estado.revision, tipo: "confirmar-compra", carga: { cotizacionId: id, conceptoEs: "Encargo (fixture)", conceptoGl: "Encargo (fixture)" } }); }), ev.currentTarget), { id: "btn-comprar", class: "fix", disabled: bl.length > 0 }) ))];
  }
  // ---- Carlos V: subfases de los pasos con comandos reales; sin relevos, velocidad ni geometría inventada ----
  const SUBL = () => ({ "llegada-segura": L("Llegada segura", "Chegada segura"), ruedas: L("A ruedas", "A rodas"), "columna-bajada": L("Descenso de la segunda columna", "Descenso da segunda columna"), "cruce-arco": L("Cruce del arco", "Cruce do arco"), "salida-despejada": L("Salida despejada del arco", "Saída despexada do arco"), hombros: L("Regreso a hombros", "Regreso a ombros") });
  const PASOL = id => ({ "ecce-homo": "Ecce-Homo", clemencia: L("Clemencia", "Clemencia") })[id] || id;
  const arista = (P, id) => P.grafo.aristas.find(a => a.id === id);
  function avanzarMetros(o, falta) {   // varias órdenes "avanzar" encadenadas con ids deterministas; se detiene en el primer fallo
    let s = estado, r = null; const max = Math.min(50, estado.procesion.limites.avanceMax || 50);
    for (let i = 0; falta > 0 && i < 60; i++) { const d = Math.min(falta, max); r = orq.ordenar(s, { operationId: o + "-" + String(i).padStart(2, "0"), careerId: s.careerId, revisionEsperada: s.revision, tipo: "avanzar", carga: { todos: d } }); if (!r.ok) return r; s = r.estado; falta -= d; }
    return r || { ok: true, estado: s };
  }
  function metasCortejo(P) {
    const pend = P.secciones.filter(x => ManagerProcesion.PASOS.includes(x.tipo) && !(P.pasos[x.tipo] && P.pasos[x.tipo].completado));
    if (P.estado === "en-marcha" && pend.length) { const x = pend[0], pu = arista(P, "puerta"); return { id: "btn-hasta-paso", texto: L("Avanzar hasta la puerta de Carlos V (" + PASOL(x.tipo) + ")", "Avanzar ata a porta de Carlos V (" + PASOL(x.tipo) + ")"), falta: Math.max(0, pu.inicio - x.cabeza) }; }
    if (P.estado === "en-marcha") { const pv = arista(P, "puente-vuelta"); return { id: "btn-hasta-puente", texto: L("Avanzar hasta el puente de vuelta", "Avanzar ata a ponte de volta"), falta: Math.max(0, pv.inicio - P.secciones[0].cabeza) }; }
    if (P.estado === "retorno") return { id: "btn-hasta-capilla", texto: L("Avanzar hasta la capilla", "Avanzar ata a capela"), falta: Math.max(0, P.grafo.longitud - P.secciones[0].cabeza) };
    return null;
  }
  function tarjetaCarlosV(P) {
    const ps = P.secciones.filter(x => ManagerProcesion.PASOS.includes(x.tipo)); if (!ps.length) return null; const SL = SUBL();
    const filas = ps.map(x => { const st = P.pasos[x.tipo] || { idx: -1, progreso: 0, completado: false }, lista = ManagerProcesion.SUBFASES[x.tipo], sig = lista[st.idx + 1];
      const estadoTxt = st.completado ? L("completado", "completado") : st.idx < 0 ? L("sin iniciar", "sen iniciar") : SL[lista[st.idx]] + " · " + st.progreso + " %";
      const acc = [];
      if (P.estado === "maniobra" && !st.completado) {
        if (st.idx >= 0 && st.progreso < 100) acc.push(btn(L("Completar animación", "Completar animación"), () => ejecutar("Animación " + x.tipo, ordenar("avanzar-animacion", { paso: x.tipo, progreso: 100 })), { id: "btn-anim-" + x.tipo }));
        else if (sig) acc.push(btn(L("Siguiente: ", "Seguinte: ") + SL[sig], () => ejecutar("Subfase " + x.tipo, ordenar("avanzar-subfase", { paso: x.tipo, subfase: sig })), { id: "btn-sub-" + x.tipo }));
      }
      return h("li", { id: "paso-" + x.tipo }, h("strong", null, PASOL(x.tipo) + ": "), estadoTxt, " ", acc); });
    return tarjeta("Carlos V", h("ul", { id: "lista-carlosv" }, filas), P.arco && P.arco.ocupadoPor ? h("p", null, L("Arco ocupado por: ", "Arco ocupado por: ") + PASOL(P.arco.ocupadoPor)) : null,
      h("p", { class: "vacio" }, P.estado === "maniobra" ? L("Cada subfase se guarda al confirmarse; al continuar la partida se retoma exactamente donde la dejaste. No hay relevos de llevadores, pruebas de velocidad ni premios por maniobras peligrosas; las dimensiones del arco no están verificadas.", "Cada subfase gárdase ao confirmarse; ao continuar a partida retómase exactamente onde a deixaches. Non hai relevos de levadores, probas de velocidade nin premios por manobras perigosas; as dimensións do arco non están verificadas.") : L("Entra en maniobra cuando el paso esté en la puerta de Carlos V.", "Entra en manobra cando o paso estea na porta de Carlos V.")));
  }
  // Oportunidad extraordinaria: solo con hito real verificado, en su año y con requisitos estrictos; rechazar no penaliza
  function extraordinariaTarjeta() {
    const H = (CTX.hitosReales || {}).items || [], k = CTX.config.extraordinaria; if (!H.length || !k || !estado.eventos || !estado.eventos.extraordinario) return null;
    const S = estado.eventos.extraordinario, anio = Number(estado.calendario.gameDate.slice(0, 4));
    return tarjeta(L("Procesión extraordinaria", "Procesión extraordinaria"), ...H.map(x => { const inv = S.invitaciones[x.id];
      const req = L("Requisitos: año " + x.anio + ", " + eur(k.cajaMinCents) + " libres, " + k.cofradesMin + " cofrades y coordinación ≥ " + k.organizacionMin + ".", "Requisitos: ano " + x.anio + ", " + eur(k.cajaMinCents) + " libres, " + k.cofradesMin + " confrades e coordinación ≥ " + k.organizacionMin + ".");
      const acc = !inv ? btn(L("Solicitar la oportunidad", "Solicitar a oportunidade"), () => ejecutar("Extraordinaria", ordenar("solicitar-extraordinaria", { hito: x.id })), { id: "btn-extra-" + x.id, disabled: anio !== x.anio })
        : inv.estado === "ofrecida" ? [btn(L("Aceptar", "Aceptar"), ev => confirmar(L("Aceptar la invitación", "Aceptar a invitación"), [L("Podrás programar la procesión extraordinaria en Agenda (coste y acciones a la vista).", "Poderás programar a procesión extraordinaria na Axenda (custo e accións á vista)."), L("Invitación ficticia del juego ligada a un aniversario real.", "Invitación ficticia do xogo ligada a un aniversario real.")], () => ejecutar("Aceptar", ordenar("responder-invitacion", { hito: x.id, aceptar: true })), ev.currentTarget), { id: "btn-extra-si" }), btn(L("Rechazar sin penalización", "Rexeitar sen penalización"), () => ejecutar("Rechazar", ordenar("responder-invitacion", { hito: x.id, aceptar: false })), { id: "btn-extra-no" })]
        : h("p", null, inv.estado === "aceptada" ? L("Aceptada: prográmala en las actividades.", "Aceptada: prográmaa nas actividades.") : L("Rechazada.", "Rexeitada."));
      return h("div", { id: "extra-" + x.id }, h("p", null, h("strong", null, x.nombre[aj.idioma])), h("p", { class: "etq" }, L("Fuente: ", "Fonte: ") + x.fuente), h("p", null, req), acc); }));
  }
  function actividadesNormales(A, tit) {
    const hoy = estado.calendario.gameDate, prog = Object.entries(A.programadas || {}), anio = hoy.slice(0, 4), cuenta = id => Object.values(A.programadas).filter(x => x.actividadId === id && x.fecha.slice(0, 4) === anio).length;
    const prevista = a => { if (!a.fechaRegla) return hoy; const y = Number(hoy.slice(0, 4)); let x = ManagerCalendario.liturgicas(y)[a.fechaRegla]; if (x < hoy) x = ManagerCalendario.liturgicas(y + 1)[a.fechaRegla]; return x; };
    const fila = a => { const nom = a.name[aj.idioma], f = h("input", { type: "date", id: "f-" + a.id, value: prevista(a), min: hoy, readonly: a.fechaRegla ? "readonly" : null }), v = a.costeVariable ? h("input", { type: "number", id: "c-" + a.id, min: a.costeVariable.minCents / 100, max: a.costeVariable.maxCents / 100, step: 1, value: a.costeVariable.minCents / 100 }) : null;
      const lim = [a.maxTemporada ? cuenta(a.id) + "/" + a.maxTemporada + " " + L("esta temporada", "esta tempada") : null, a.unaAlMes ? L("máx. una al mes", "máx. unha ao mes") : null].filter(Boolean).join(" · ");
      return h("li", { id: "act-" + a.id }, h("strong", null, nom), " · " + (a.costeVariable ? eur(a.costeVariable.minCents) + "–" + eur(a.costeVariable.maxCents) : eur(a.costeCents)) + " · " + a.acciones + " " + L("acción(es)", "acción(s)") + (lim ? " · " + lim : ""), h("br"),
        h("label", { for: "f-" + a.id }, L("Fecha", "Data")), f, v ? [h("label", { for: "c-" + a.id }, L("Aportación (€)", "Achega (€)")), v] : null,
        btn(L("Programar", "Programar"), ev => { const coste = v ? Math.round(Number(v.value) * 100) : a.costeCents; confirmar(L("Programar actividad", "Programar actividade") + ": " + nom, [L("Coste: ", "Custo: ") + eur(coste), t("costeAcc") + ": " + a.acciones, L("Fecha: ", "Data: ") + f.value, L("El coste se paga ahora; al realizarla no se cobra otra vez. Sin retorno económico automático.", "O custo págase agora; ao realizala non se cobra outra vez. Sen retorno económico automático.")],
          () => ejecutar("Programar actividad", ordenar("programar-actividad", Object.assign({ actividadId: a.id, fecha: f.value, conceptoEs: "Actividad: " + a.name.es, conceptoGl: "Actividade: " + a.name.gl }, v ? { costeCents: coste } : {}))), ev.currentTarget); }, { id: "btn-prog-" + a.id })); };
    return tarjeta(tit, h("p", { class: "vacio" }, L("Opciones de simulación (no son acuerdos reales ni fechas oficiales). Los actos ordinarios del calendario no añaden coste por su edición básica. Realizar una actividad cuenta como participación, con el límite de la fórmula de crecimiento: repetir clics no suma más.", "Opcións de simulación (non son acordos reais nin datas oficiais). Os actos ordinarios do calendario non engaden custo pola súa edición básica. Realizar unha actividade conta como participación, co límite da fórmula de crecemento: repetir clics non suma máis.")),
      h("ul", { id: "lista-act" }, CTX.actividades.items.map(fila)),
      prog.length ? h("ul", { id: "lista-prog" }, prog.map(([k, x]) => h("li", null, k + " · " + x.estado + " · " + eur(x.costePagado) + " ", x.estado === "programada" && x.fecha <= hoy ? btn(L("Realizar", "Realizar"), () => ejecutar("Realizar actividad", ordenar("realizar-actividad", { clave: k })), { id: "btn-real-" + x.actividadId }) : null))) : vacio(L("Sin actividades programadas.", "Sen actividades programadas."))); }
  function tarjetaActividades() {
    const A = estado.calendario.agenda, tit = L("Actividades de la cofradía", "Actividades da confraría");
    if (!A) return tarjeta(tit, vacio(L("Agenda no iniciada en esta partida.", "Axenda non iniciada nesta partida.")));
    if (modo !== "pruebas") return [actividadesNormales(A, tit), extraordinariaTarjeta()];
    const hoy = estado.calendario.gameDate, cat = F.actividades ? F.actividades.items : [], prog = Object.entries(A.programadas || {});
    return tarjetaFx(tit,
      h("ul", { id: "lista-act" }, cat.map(a => h("li", null, a.name[aj.idioma] + " · " + eur(a.costeCents) + " · " + a.acciones + " " + L("acción", "acción") + " ", btn(L("Programar hoy", "Programar hoxe"), ev => confirmar(L("Programar actividad", "Programar actividade") + " · FIXTURE", [a.name[aj.idioma], L("Coste: ", "Custo: ") + eur(a.costeCents), t("costeAcc") + ": " + a.acciones, L("Fecha: ", "Data: ") + hoy, L("El coste se paga ahora; al realizarla no se cobra otra vez.", "O custo págase agora; ao realizala non se cobra outra vez.")], () => ejecutar("Programar actividad", ordenar("programar-actividad", { actividadId: a.id, fecha: hoy, conceptoEs: "Actividad (fixture)", conceptoGl: "Actividade (fixture)" })), ev.currentTarget), { id: "btn-prog-" + a.id })))),
      prog.length ? h("ul", { id: "lista-prog" }, prog.map(([k, x]) => h("li", null, k + " · " + x.estado + " ", x.estado === "programada" && x.fecha <= hoy ? btn(L("Realizar", "Realizar"), () => ejecutar("Realizar actividad", ordenar("realizar-actividad", { clave: k })), { id: "btn-real-" + x.actividadId }) : null))) : vacio(L("Sin actividades programadas.", "Sen actividades programadas.")));
  }
  function pAgenda() {
    const P = estado.procesion, pr = P.meteo.pronostico, dec = P.meteo.decision;
    const ETQ = { "iniciar-marcha": L("Iniciar la marcha", "Iniciar a marcha"), pausar: L("Pausar", "Pausar"), reanudar: L("Reanudar", "Reanudar"), "entrar-maniobra": L("Entrar en maniobra (Carlos V)", "Entrar en manobra (Carlos V)"), "salir-maniobra": L("Salir de la maniobra", "Saír da manobra"), "iniciar-retorno": L("Iniciar el regreso por el puente", "Iniciar o regreso pola ponte"), finalizar: L("Finalizar en la capilla", "Finalizar na capela") };
    const TR = { "iniciar-marcha": ["listo"], pausar: ["en-marcha"], reanudar: ["pausa"], "entrar-maniobra": ["en-marcha"], "salir-maniobra": ["maniobra"], "iniciar-retorno": ["en-marcha"], finalizar: ["retorno"] };
    const proc = [dato(t("jornada"), P.jornada), dato("Estado", P.estado), dato("Cabeza", String(P.secciones[0].cabeza))];
    const ctrl = [];
    if (P.estado === "listo" && !dec) {
      ctrl.push(btn(t("pronostico"), () => ejecutar("Pronóstico", ordenar("generar-pronostico", {})), { id: "btn-pron", disabled: !!pr }));
      if (pr) {
        const riesgo = ["alto", "grave"].includes(pr.riesgo);
        ctrl.push(btn(t("salir"), ev => confirmar(t("salir"), ["Riesgo: " + pr.riesgo + " (" + pr.probabilidadPct + " %, simulado)", riesgo ? "Salir con riesgo alto no es premiable." : "Salida sin penalización.", t("costeAcc") + ": 0"], () => ejecutar("Salir", o => orq.procesion(estado, { opId: o, paso: "decidir", opcion: "salir", confirmarRiesgo: riesgo })), ev.currentTarget), { id: "btn-salir" }),
          btn(t("aplazar"), ev => confirmar(t("aplazar"), ["Nueva jornada: " + R.sumarDias(P.jornada, 7), "La fecha de juego no cambia."], () => ejecutar("Aplazar procesión", o => orq.procesion(estado, { opId: o, paso: "decidir", opcion: "aplazar", nuevaJornada: R.sumarDias(P.jornada, 7) })), ev.currentTarget), { id: "btn-aplazar" }),
          btn(t("suspender"), ev => confirmar(t("suspender"), ["Una suspensión responsable (riesgo alto o grave) no penaliza.", "Se registra una sola vez."], () => ejecutar("Suspender", o => orq.procesion(estado, { opId: o, paso: "decidir", opcion: "suspender" })), ev.currentTarget), { id: "btn-suspender" }));
      }
    }
    const meta = metasCortejo(P); if (meta && meta.falta > 0) ctrl.push(btn(meta.texto, () => ejecutar(meta.texto, o => avanzarMetros(o, meta.falta)), { id: meta.id }));
    for (const [nombre, desde] of Object.entries(TR)) if (desde.includes(P.estado) && !(P.estado === "listo" && !dec)) ctrl.push(btn(ETQ[nombre] || nombre, () => ejecutar(nombre, ordenar(nombre, {})), { id: "btn-tr-" + nombre }));
    if (["en-marcha", "retorno"].includes(P.estado)) ctrl.push(btn(t("avanzarCortejo"), () => ejecutar("Avanzar cortejo", ordenar("avanzar", { todos: 50 })), { id: "btn-cortejo" }));
    const term = ["suspendido", "finalizado"].includes(P.estado);
    return [tarjeta(t("procesion"), h("div", { class: "datos" }, proc), pr ? h("p", null, "Pronóstico (simulado): riesgo " + pr.riesgo + " · " + pr.probabilidadPct + " %") : null, dec ? h("p", null, "Decisión: " + dec.opcion) : null, h("div", { class: "fila" }, ctrl)),
      tarjeta(L("Preparación procesional", "Preparación procesional"), ...(() => { const pp = orq.preparacion(estado), ET = { resuelto: L("resuelto", "resolto"), pendiente: L("pendiente", "pendente"), no_evaluable: L("no evaluable", "non avaliable") }, NT = { participantes: L("Participantes", "Participantes"), bandas: L("Bandas", "Bandas"), patrimonio: L("Patrimonio", "Patrimonio"), logistica: L("Logística", "Loxística"), recorrido: L("Recorrido", "Percorrido") };
        return [h("ul", { id: "lista-prep" }, pp.tareas.map(x => h("li", null, NT[x.id] + ": " + ET[x.estado]))), h("p", null, pp.porcentaje === null ? L("Evaluación parcial: no se inventa una nota.", "Avaliación parcial: non se inventa unha nota.") : L("Preparación ", "Preparación ") + pp.porcentaje + " %")]; })()),
      term && !P.balance ? tarjeta(t("balance"), btn(t("balance"), () => ejecutar("Cerrar balance", o => orq.procesion(estado, { opId: o, paso: "finalizar" })), { id: "btn-balance", disabled: false })) : null,
      P.balance ? tarjeta(t("balance"), h("p", null, "Estado final: " + P.balance.estadoFinal + " · " + (P.balance.preparacion === null ? L("preparación parcial (sin nota)", "preparación parcial (sen nota)") : "preparación " + P.balance.preparacion)), P.balance.suspension || P.balance.estadoFinal === "suspendido" ? h("p", null, L("La suspensión no añade penalización; los gastos y obligaciones ya contraídos se conservan.", "A suspensión non engade penalización; os gastos e obrigas xa contraídos consérvanse.")) : null) : null,
      tarjetaCarlosV(P)].concat(tarjetaActividades()).filter(Boolean);
  }
  function hitosTarjeta() {
    if (!CTX.hitos) return null; const hs = ManagerProgresion.estadoHitos(estado, CTX), ok = hs.filter(x => x.logrado).length, ev = hs.filter(x => x.evaluable).length;
    return h("section", { class: "card", id: "hitos" }, h("h2", null, L("Hitos de la carrera", "Fitos da carreira") + " · " + ok + "/" + ev), h("p", { class: "etq" }, (PUB ? L("Metas de tu carrera. Cada una se consigue una sola vez.", "Metas da túa carreira. Cada unha conséguese unha soa vez.") : L("Adaptación del paquete EUR (propuesta de simulación): no son los logros originales; sin rareza, premio ni XP. Se registran una vez por carrera. Los indicadores solo cuentan con un efecto recibido.", "Adaptación do paquete EUR (proposta de simulación): non son os logros orixinais; sen raridade, premio nin XP. Rexístranse unha vez por carreira. Os indicadores só contan cun efecto recibido."))),
      h("ul", null, hs.map(x => h("li", { "data-hito": x.id, class: x.logrado ? "logrado" : "" }, L(x.nombre.es, x.nombre.gl) + " — " + (x.logrado ? L("conseguido el ", "conseguido o ") + x.fecha : x.evaluable ? (x.avanceBps === null ? L("pendiente", "pendente") : Math.round(x.avanceBps / 100) + " %") : L("no evaluable: ", "non avaliable: ") + x.motivo)))));
  }
  const NMET = { "economia.pagos": ["Pagos", "Pagos"], "economia.conciliacion": ["Conciliación", "Conciliación"], "economia.reserva": ["Reserva de caja", "Reserva de caixa"], "economia.resultado": ["Resultado del ejercicio", "Resultado do exercicio"], "organizacion.preparacion": ["Preparación", "Preparación"], "organizacion.decision": ["Decisión meteorológica", "Decisión meteorolóxica"], "organizacion.coordinacion": ["Coordinación", "Coordinación"], "cofrades.confianza": ["Confianza", "Confianza"], "cofrades.participacion": ["Participación", "Participación"], "cofrades.captacion": ["Captación", "Captación"], "patrimonio.revisiones": ["Revisiones del patrimonio", "Revisións do patrimonio"], "patrimonio.conservacion": ["Conservación del patrimonio", "Conservación do patrimonio"], "actividades.plan": ["Plan de actividades", "Plan de actividades"], "actividades.participacion": ["Participación en actividades", "Participación en actividades"] };
  function valoracionTarjeta() {
    const hs = (estado.reputaciones && estado.reputaciones.historial) || []; if (!hs.length) return null; const u = hs[hs.length - 1], fal = (u.faltan || []).map(k => NMET[k] ? L(NMET[k][0], NMET[k][1]) : k);
    return h("section", { class: "card", id: "valoracion" }, h("h2", null, L("Valoración anual · ejercicio ", "Valoración anual · exercicio ") + u.ejercicio), h("p", null, (u.global === null ? "—" : u.global + "/100") + (u.parcial ? " · " + L("valoración parcial", "valoración parcial") : "")),
      u.parcial ? h("p", null, L("Se calcula solo con las métricas disponibles. Faltan: ", "Calcúlase só coas métricas dispoñibles. Faltan: ") + (fal.length ? fal.join(", ") : "—") + ". " + L("No se concede XP anual ni hay consecuencias irreversibles con una valoración parcial.", "Non se concede XP anual nin hai consecuencias irreversibles cunha valoración parcial.")) : null,
      u.reglaValoracion ? h("p", { class: "etq" }, L("Regla de valoración: ", "Regra de valoración: ") + u.reglaValoracion + L(" (provisional y configurable)", " (provisional e configurable)")) : null);
  }
  function pTrayectoria() {
    const p = estado.progresion || {};
    return [tarjeta("Progreso", h("div", { class: "datos" }, dato(t("nivel"), p.nivel === undefined ? t("desconocido") : String(p.nivel)), dato(t("xp"), p.xp === undefined ? t("desconocido") : String(p.xp)))), hitosTarjeta(), valoracionTarjeta(), tarjeta(t("logros"), vacio(t("sinLogros"))), tarjeta(t("objetivos"), vacio(t("sinObjetivos")))];
  }
  const PANELES = { inicio: pInicio, cofradia: pCofradia, economia: pEconomia, patrimonio: pPatrimonio, instalaciones: pInstalaciones, tienda: pTienda, agenda: pAgenda, trayectoria: pTrayectoria };

  function ajustesUI() {
    const sel = (id, lab, opts, val, fn) => h("div", { class: "campo" }, h("label", { for: id }, lab), h("select", { id, onchange: ev => fn(ev.target.value) }, opts.map(([v, tx]) => h("option", { value: v, selected: String(v) === String(val) }, tx))));
    return h("section", { class: "card", id: "ajustes" }, h("h2", null, t("ajustes")),
      sel("aj-idioma", t("idioma"), [["es", "Español"], ["gl", "Galego"]], aj.idioma, v => { aj.idioma = v; ajustar(); pintar(); }),
      sel("aj-tema", t("tema"), [["auto", t("auto")], ["claro", t("claro")], ["oscuro", t("oscuro")]], aj.tema, v => { aj.tema = v; ajustar(); pintar(); }),
      sel("aj-texto", t("texto"), [[100, "100 %"], [150, "150 %"], [200, "200 %"]], aj.texto, v => { aj.texto = Number(v); ajustar(); pintar(); }),
      h("label", { class: "chk" }, h("input", { type: "checkbox", id: "aj-red", checked: aj.reducido, onchange: ev => { aj.reducido = ev.target.checked; ajustar(); pintar(); } }), " " + t("movReducido")));
  }
  function herramientas() {
    const ta = h("textarea", { id: "ta-import", rows: "3", "aria-label": t("importarTxt") }), res = h("p", { id: "res-import", role: "status" });
    const exp = h("textarea", { id: "ta-export", rows: "3", readonly: "readonly", "aria-label": L("Partida exportada (texto para copiar)", "Partida exportada (texto para copiar)") }); exp.hidden = true;
    const bajar = h("a", { id: "a-export", download: "cofradia-manager-3-0-partida.json", href: "#" }, L("Descargar archivo", "Descargar arquivo")); bajar.hidden = true;
    const jugarImp = btn(L("Jugar la partida importada", "Xogar a partida importada"), ev => confirmar(L("Jugar la partida importada", "Xogar a partida importada"), [L("Tu carrera actual se guarda antes como respaldo.", "A túa carreira actual gárdase antes como respaldo."), L("La partida importada pasa a ser tu carrera.", "A partida importada pasa a ser a túa carreira.")], () => {
      const c = GU.cargar({ ranura: "importada" }); if (!c.ok || !c.estado) { anuncio = L("La partida importada ya no está disponible.", "A partida importada xa non está dispoñible."); pintar(); return; }
      modo = "normal"; aplicarModo(); const previo = GU.cargar({ ranura: "carrera" }); if (previo.ok && previo.estado) GU.guardar(previo.estado, { ranura: "respaldo", reemplazar: true });
      const g = GU.guardar(c.estado, { ranura: "carrera", reemplazar: true }); if (!g.ok) { anuncio = L("No se pudo guardar: ", "Non se puido gardar: ") + g.codigo; pintar(); return; } estado = c.estado; vista = "juego"; destino = "inicio"; anuncio = t("guardado"); pintar(); }, ev && ev.currentTarget), { id: "btn-jugar-importada" }); jugarImp.hidden = true;
    return h("details", { class: "card", id: "herr" }, h("summary", null, t("herramientas")),
      PUB ? null : btn(t("repetir"), () => { if (ultima) ejecutar(ultima.titulo, ultima.fn, true); }, { id: "btn-repetir" }),
      modo !== "pruebas" ? null : btn(t("decisionPrueba"), () => { const s = JSON.parse(JSON.stringify(estado)); s.eventos.abiertos["decision-fixture"] = { desde: s.calendario.gameDate, aplazadoHasta: null }; estado = X.sellar(s); pintar(); }, { id: "btn-decision", class: "fix" }),
      h("h3", null, L("Exportar partida", "Exportar partida")), btn(L("Exportar partida", "Exportar partida"), () => { const tx = JSON.stringify(estado); exp.value = tx; exp.hidden = false; try { const u = URL.createObjectURL(new Blob([tx], { type: "application/json" })); bajar.href = u; bajar.hidden = false; } catch (e) { /* sin descarga: queda el texto para copiar */ } }, { id: "btn-exportar" }), exp, bajar,
      h("h3", null, t("importar")), ta, btn(t("importarBtn"), () => { const r = GU.importar(ta.value, { ranura: "importada" }); res.textContent = r.ok ? L("Importada en una ranura aparte. Tu partida actual no se ha tocado.", "Importada nunha ranura á parte. A túa partida actual non se tocou.") : L("Bloqueada: ", "Bloqueada: ") + (r.mensaje || r.codigo) + L(". La partida actual no se ha tocado.", ". A partida actual non se tocou."); jugarImp.hidden = !r.ok; }, { id: "btn-importar" }), res, jugarImp);
  }

  function portada() {
    const hay = m => { const r = GU.cargar({ ranura: m === "pruebas" ? "pruebas" : "carrera" }); return !!(r.ok && r.estado); };
    return h("main", { id: "principal", class: "portada", tabindex: "-1" }, h("h1", { id: "titulo", tabindex: "-1" }, t("titulo")), h("p", { class: "lema" }, "Hermandad de la Misericordia · Viveiro"),
      h("div", { class: "col" }, btn(t("nueva"), () => { try { nuevaCarrera("normal"); } catch (e) { anuncio = String(e.message); pintar(); } }, { id: "btn-nueva", disabled: !recorrido }), btn(t("continuar"), () => continuar("normal"), { id: "btn-continuar", disabled: !hay("normal") }), btn(L("Importar partida 2.0", "Importar partida 2.0"), () => { vista = "migrar"; pintar(); }, { id: "btn-migrar" }), btn(t("ayuda"), () => { vista = "ayuda"; pintar(); }, { id: "btn-ayuda" }), btn(t("ajustes"), () => { vista = "ajustes"; pintar(); }, { id: "btn-ajustes" })), !hay("normal") ? h("p", { class: "vacio" }, t("sinGuardado")) : null,
      PUB ? null : h("section", { class: "card fixture", "aria-labelledby": "h-pruebas" }, h("h2", { id: "h-pruebas" }, L("Modo de pruebas", "Modo de probas")), h("p", { class: "etq" }, L("Carrera aparte con artículos y obras FIXTURE para probar compras y obras. No son datos reales ni catálogo definitivo; no se mezcla con la carrera normal.", "Carreira á parte con artigos e obras FIXTURE para probar compras e obras. Non son datos reais nin catálogo definitivo; non se mestura coa carreira normal.")),
        h("div", { class: "col" }, btn(L("Nueva carrera de pruebas", "Nova carreira de probas"), () => { try { nuevaCarrera("pruebas"); } catch (e) { anuncio = String(e.message); pintar(); } }, { id: "btn-pruebas", disabled: !recorrido }), btn(L("Continuar pruebas", "Continuar probas"), () => continuar("pruebas"), { id: "btn-continuar-pruebas", disabled: !hay("pruebas") }))));
  }
  function pintar() {
    const app = document.getElementById("app"), foco = document.activeElement && document.activeElement.id; app.replaceChildren();
    app.append(h("aside", { class: "aviso", "aria-label": "Aviso" }, t(PUB ? "avisoPub" : "aviso")));
    if (vista === "portada") app.append(portada());
    else if (vista === "migrar") app.append(pMigrar());
    else if (vista === "ayuda") app.append(h("main", { id: "principal", tabindex: "-1" }, h("h1", { id: "titulo", tabindex: "-1" }, t("ayuda")), h("p", null, t("ayudaTxt")), btn(t("volver"), () => { vista = "portada"; pintar(); }, { id: "btn-volver" })));
    else if (vista === "ajustes") app.append(h("main", { id: "principal", tabindex: "-1" }, h("h1", { id: "titulo", tabindex: "-1" }, t("ajustes")), ajustesUI(), btn(t("volver"), () => { vista = "portada"; pintar(); }, { id: "btn-volver" })));
    else { app.append(cabecera(), h("div", { class: "marco" }, nav(), h("main", { id: "principal", tabindex: "-1" }, h("h1", { id: "titulo", tabindex: "-1" }, t(destino)), PANELES[destino](), destino === "inicio" ? [ajustesUI(), herramientas()] : null))); }
    app.append(h("div", { id: "anuncio", role: "status", "aria-live": "polite", class: "anuncio" }, anuncio));
    if (foco) { const x = document.getElementById(foco); if (x && !x.disabled) x.focus(); }
    if (!PUB) window.__v3 = { CTX, get modo() { return modo; }, get estado() { return estado; }, get vista() { return vista; }, orq, GU, T };
    document.body.dataset.listo = "1";
  }
  ajustar();
  fetch(PUB ? "datos/recorrido.json" : "../datos-prueba/procesion/recorrido-repositorio.json").then(r => r.json()).then(j => { recorrido = j; pintar(); }).catch(() => { anuncio = "No se pudo cargar el recorrido de la procesión."; pintar(); });
  pintar();
})();
