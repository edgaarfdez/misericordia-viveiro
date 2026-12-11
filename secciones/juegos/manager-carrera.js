/* Cofradía Manager 2.0 — modo carrera 2027–2031 (sin DOM).
 *
 * Envuelve el motor de temporada (manager-motor.js, intacto en sus reglas) con lo que dura más de un año: calendario
 * anual con turnos mensuales, equipos que evolucionan, patrimonio con estado de conservación simulado, economía por
 * fondos, hermandad, archivo, proyectos por fases (con el documental y el aniversario como campañas), bandeja de
 * entrada, objetivos, asistente, estadísticas, logros y la memoria final de 2031.
 *
 * El estado es un objeto JSON (con su azar mulberry32 dentro); cada función pública devuelve una copia nueva.
 * Datos: D = datos de temporada (datos.json), C = datos de carrera (carrera.json). Global: ManagerCarrera.
 * Pruebas: scripts/pruebas_carrera.mjs · Manual: docs/juegos/manual-manager.md
 */
(function (global) {
  "use strict";
  const M = global.CofradiaManager, K = global.ManagerCalendario;
  const VERSION = 2;
  const copia = x => JSON.parse(JSON.stringify(x));
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = v => Math.round(v * 10) / 10;
  const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  function azar(c) {
    c.rng = (c.rng + 0x6D2B79F5) >>> 0;
    let t = c.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const entre = (c, a, b) => a + Math.floor(azar(c) * (b - a + 1));
  const ANIOS = [2027, 2028, 2029, 2030, 2031];
  const FONDOS = ["funcionamiento", "conservacion", "formacion", "proyectos", "reserva"];
  const IND = ["comunicacion", "coordinacion", "seguridad", "memoria", "convivencia"];
  const ARCHIVO = ["documentos", "fotos", "entrevistas", "audiovisual", "digitalizado"];
  const CAMPOS_EQ = ["miembros", "experiencia", "formacion", "coordinacion", "fatiga"];
  // Posición en el año: plan (0), Cuaresma (1–12), Jueves Santo (20), turnos mensuales (30–80)
  const ORD_TURNO = { "plan": 0, "semanas": 10, "jueves": 20, "abril": 30, "mayo-junio": 40, "julio-agosto": 50, "septiembre": 60, "octubre-noviembre": 70, "diciembre": 80 };
  const dific = (D, c) => D.dificultades.find(x => x.id === c.dificultad);
  const dA = (D, C, c) => K.datosAnio(D, C, c.anio);
  const turnoId = (C, c) => c.etapa === "post" ? K.turnosDe(C, c.anio)[c.turno].id : c.etapa;
  const posicion = (C, c) => c.anio * 100 + (c.etapa === "post" ? ORD_TURNO[turnoId(C, c)] : c.etapa === "semanas" ? 10 + (c.temporada ? c.temporada.semana : 0) / 2 : ["jueves", "informe"].includes(c.etapa) ? 20 : ["balance", "aniversario", "fin"].includes(c.etapa) ? 90 : 0);
  const posDe = (x) => x.anio * 100 + (x.turno ? ORD_TURNO[x.turno] : 0);
  function anotar(c, tipo, x) { c.historial.push(Object.assign({ r: c.reloj, a: c.anio, tipo }, x || {})); if (c.historial.length > 700) c.historial.shift(); }

  // ---------- Validación de los datos de carrera ----------
  const ID = /^[a-z][a-z0-9-]{1,39}$/;
  const TEXTO = /[<>]|&[#a-z0-9]+;|javascript:|data:/i;
  function validarCarrera(D, C) {
    const err = [];
    const bi = (v, donde, max) => { if (!v || typeof v !== "object" || ["es", "gl"].some(l => typeof v[l] !== "string" || !v[l].trim() || v[l].length > (max || 900) || TEXTO.test(v[l]))) err.push(`${donde}: texto bilingüe no válido`); };
    if (!C || C.version !== VERSION) return ["versión de datos de carrera no admitida"];
    const eqIds = new Set(D.equipos.map(q => q.id)), fichas = new Set((C.fichas || []).map(f => f.id));
    const ids = {};
    for (const [col, lista] of Object.entries({ acciones: C.acciones_carrera, eventos: C.eventos_carrera, proyectos: C.proyectos, fichas: C.fichas, escenarios: C.escenarios, logros: C.logros, secundarios: C.objetivos_secundarios, actos: C.actos_aniversario })) {
      if (!Array.isArray(lista) || !lista.length) { err.push(`falta la lista «${col}»`); continue; }
      ids[col] = new Set();
      lista.forEach((x, i) => { if (!x || !ID.test(x.id || "")) return err.push(`${col}[${i}]: id no válido`); if (ids[col].has(x.id)) err.push(`${col}: id repetido ${x.id}`); ids[col].add(x.id); if (x.nombre || x.titulo) bi(x.nombre || x.titulo, `${col}.${x.id}`, 160); });
    }
    if (err.length) return err;
    for (const f of D.patrimonio) if (!fichas.has(f.id)) err.push(`falta la ficha de patrimonio ${f.id}`);
    const v1Ef = ["recursos", "acciones", "clima", "equipo", "patrimonio", "banda", "indicador", "tramo", "bandera"];
    const okEq = id => id === "*" || id === "llevadores" || id === "$obj" || eqIds.has(id);
    function efectos(lista, donde) {
      if (!Array.isArray(lista)) return err.push(`${donde}: efectos debe ser una lista`);
      for (const o of lista) {
        const num = typeof o.v === "number" && isFinite(o.v) && Math.abs(o.v) <= 200;
        const ok = {
          fondo: () => FONDOS.includes(o.id) && num, equipo: () => okEq(o.id) && CAMPOS_EQ.includes(o.campo) && num,
          patrimonio: () => (o.id === "*" || fichas.has(o.id)) && num, archivo: () => ARCHIVO.includes(o.campo) && num,
          hermandad: () => ["hermanos", "voluntarios", "acogida"].includes(o.campo) && num, ind: () => IND.includes(o.id) && num,
          gj: () => ["miembros", "relevo"].includes(o.campo) && num, bandera: () => ID.test(o.id || ""), "bandera-anio": () => ID.test(o.id || ""),
          evento: () => ids.eventos.has(o.id) && o.turnos >= 1 && o.turnos <= 8, clima: () => num, especial: () => fichas.has(o.id),
          proyecto: () => ids.proyectos.has(o.id) && ["v", "calidad", "trabajo", "coste"].some(k => typeof o[k] === "number"), "proyecto-doc": () => num,
          documental: () => typeof o.calidad === "number", delegados: () => num,
          temporada: () => Array.isArray(o.efectos) && o.efectos.every(x => v1Ef.includes(x.t)),
          azar: () => o.p > 0 && o.p < 1 && (efectos(o.si || [], donde), efectos(o.no || [], donde), true)
        }[o.t];
        if (!ok || !ok()) err.push(`${donde}: efecto no válido (${o.t}${o.id ? " " + o.id : ""})`);
      }
    }
    function condiciones(lista, donde) {
      for (const q of lista || []) {
        const ok = {
          anio: () => true, turno: () => Array.isArray(q.ids), etapa: () => true, bandera: () => ID.test(q.id || ""), dificultad: () => true, escenario: () => ids.escenarios.has(q.id),
          proyecto: () => ids.proyectos.has(q.id), archivo: () => ARCHIVO.includes(q.campo), equipo: () => okEq(q.id) && CAMPOS_EQ.includes(q.campo), patrimonio: () => fichas.has(q.id),
          hermandad: () => ["hermanos", "voluntarios", "acogida", "altas"].includes(q.campo), ind: () => IND.includes(q.id), fondo: () => FONDOS.includes(q.id), gj: () => ["miembros", "relevo"].includes(q.campo),
          "fatiga-media": () => true, "revision-especial": () => fichas.has(q.id), "documental-activo": () => true, "delegados-activos": () => true,
          alguno: () => Array.isArray(q.de) && (condiciones(q.de, donde), true)
        }[q.t];
        if (!ok || !ok()) err.push(`${donde}: condición no válida (${q.t})`);
      }
    }
    for (const a of C.acciones_carrera) { bi(a.desc, `acción ${a.id}`, 400); efectos(a.efectos, `acción ${a.id}`); if (!FONDOS.includes(a.coste.fondo)) err.push(`acción ${a.id}: fondo`); }
    for (const ev of C.eventos_carrera) {
      bi(ev.texto, `evento ${ev.id}`, 600); condiciones(ev.condiciones, `evento ${ev.id}`);
      if (!C.remitentes[ev.remitente]) err.push(`evento ${ev.id}: remitente ${ev.remitente}`);
      if (!["alta", "media", "baja"].includes(ev.prioridad)) err.push(`evento ${ev.id}: prioridad`);
      if (!Array.isArray(ev.opciones) || ev.opciones.length < 2 || ev.opciones.length > 4) err.push(`evento ${ev.id}: de 2 a 4 opciones`);
      else ev.opciones.forEach((o, k) => { bi(o.texto, `evento ${ev.id} opción ${k}`, 200); bi(o.resultado, `evento ${ev.id} resultado ${k}`, 400); efectos(o.efectos, `evento ${ev.id} opción ${k}`); if (![0, 1, 2].includes(o.respuesta)) err.push(`evento ${ev.id}: respuesta`); if (o.coste && !FONDOS.includes(o.coste.fondo)) err.push(`evento ${ev.id}: fondo`); });
      if (!(ev.sin_respuesta >= 0 && ev.sin_respuesta < (ev.opciones || []).length)) err.push(`evento ${ev.id}: sin_respuesta`);
      if (!(ev.plazo >= 1 && ev.plazo <= 6)) err.push(`evento ${ev.id}: plazo`);
      if (ev.fase_de && !ids.proyectos.has(ev.fase_de)) err.push(`evento ${ev.id}: proyecto ${ev.fase_de}`);
      if (ev.consecuencia) bi(ev.consecuencia, `evento ${ev.id} consecuencia`, 300);
    }
    for (const p of C.proyectos) {
      bi(p.desc, `proyecto ${p.id}`, 500); efectos(p.beneficios, `proyecto ${p.id}`); efectos(p.retraso || [], `proyecto ${p.id} retraso`); condiciones(p.requiere, `proyecto ${p.id}`);
      if (!eqIds.has(p.depto)) err.push(`proyecto ${p.id}: equipo ${p.depto}`);
      if (!ANIOS.includes(p.desde.anio) || !ANIOS.includes(p.limite.anio)) err.push(`proyecto ${p.id}: años`);
      for (const f of p.fases) { bi(f.nombre, `proyecto ${p.id}.${f.id}`, 160); if (!(f.trabajo > 0)) err.push(`proyecto ${p.id}.${f.id}: trabajo`); if (f.equipo && !eqIds.has(f.equipo)) err.push(`proyecto ${p.id}.${f.id}: equipo`); if (f.decision && !(ids.eventos.has(f.decision) && C.eventos_carrera.find(e => e.id === f.decision).fase_de === p.id)) err.push(`proyecto ${p.id}.${f.id}: decisión ${f.decision}`); efectos(f.efectos || [], `proyecto ${p.id}.${f.id}`); condiciones(f.requiere, `proyecto ${p.id}.${f.id}`); }
    }
    for (const e of C.escenarios) efectos(e.efectos || [], `escenario ${e.id}`);
    for (const a of C.actos_aniversario) condiciones(a.requiere, `acto ${a.id}`);
    const cal = C.calendario;
    if (!cal || cal.semanas.length !== 12 || !Array.isArray(cal.turnos) || cal.turnos.length !== 6) err.push("calendario: 12 semanas y 6 turnos");
    else for (const t of cal.turnos) { if (!(t.id in ORD_TURNO)) err.push(`calendario: turno ${t.id}`); for (const h of t.hitos || []) { bi(h.texto, `turno ${t.id}`, 300); if (!["confirmado", "liturgico", "tradicion", "juego"].includes(h.tipo)) err.push(`turno ${t.id}: tipo de hito`); } }
    // Cada año genera una temporada válida para el motor de temporada
    if (!err.length) for (const y of ANIOS) { try { const e = M.validarDatos(K.datosAnio(D, C, y)); if (e.length) err.push(`temporada ${y}: ${e[0]}`); } catch (x) { err.push(`temporada ${y}: ${x.message}`); } }
    return err;
  }

  // ---------- Estado inicial ----------
  function nuevaCarrera(D, C, op) {
    const dif = D.dificultades.find(x => x.id === op.dificultad) || D.dificultades[1];
    const semilla = (op.semilla == null ? Math.floor(Math.random() * 4294967296) : typeof op.semilla === "number" ? op.semilla : M.semillaDe(op.semilla)) >>> 0;
    const modo = op.modo === "temporada" ? "temporada" : "carrera";
    const anio = modo === "temporada" && ANIOS.includes(op.anio) ? op.anio : 2027;
    const esc = C.escenarios.find(x => x.id === op.escenario) || C.escenarios[0];
    const H = C.hermandad;
    const c = {
      v: VERSION, modo, dificultad: dif.id, semilla, rng: (semilla ^ 0x9E3779B9) >>> 0, escenario: modo === "carrera" ? esc.id : "normal", anio, etapa: "plan", turno: 0, reloj: 0, acciones: 0,
      economia: { fondos: { funcionamiento: 0, conservacion: 0, formacion: 0, proyectos: 0, reserva: 0 }, presupuesto: 0, cuota: CUOTA_BASE, modelo: "v2", porRepartir: TESORERIA_INICIAL, movs: [{ a: anio, r: 0, f: "presupuesto", c: "inicial", v: TESORERIA_INICIAL }], inventario: [], pedidos: [], reparto: Object.assign({}, C.economia.reparto_inicial), remanente: 0, gastado: { funcionamiento: 0, conservacion: 0, formacion: 0, proyectos: 0, reserva: 0 }, historial: [] },
      hermandad: { hermanos: H.hermanos, voluntarios: H.voluntarios, acogida: H.acogida, altas: 0, bajas: 0 },
      equipos: {}, patrimonio: {}, archivo: { documentos: 10, fotos: 40, entrevistas: 0, audiovisual: 0, digitalizado: 10 },
      gj: { miembros: H.grupo_joven_inicial, relevo: 25, logros: 0 }, ind: { comunicacion: 30, coordinacion: 30, seguridad: 25, memoria: 10, convivencia: 50 },
      proyectos: {}, documental: { calidad: 50 }, bandeja: [], nMsg: 0, programados: [], vistos: [], vistosAnio: [], banderas: {}, banderasAnio: {}, usos: {}, usosTurno: {},
      mods: { lluvia: 0, presupuesto: 1, lluviaAnio: 0 }, pendTemporada: [], temporada: null, resultados: [], anuales: [], stats: [], historial: [], logros: [],
      objetivos: { secundarios: [] }, anioCont: { formacion: 0, "actividad-hermandad": 0, documentos: 0, digitalizado: 0, gjLogros: 0, respuestas: [] }, aniversario: null, final: null
    };
    if (esc.mods) Object.assign(c.mods, esc.mods);
    for (const q of D.equipos) { const b = (dif.inicio && dif.inicio[q.id]) || q.inicio; c.equipos[q.id] = { miembros: q.id === "grupo-joven" ? H.grupo_joven_inicial : b.miembros, experiencia: b.experiencia, formacion: 20, coordinacion: 40, fatiga: 10 }; }
    for (const f of C.fichas) c.patrimonio[f.id] = f.especial ? { prof: 2026 } : { cond: entre(c, 58, 82), ultima: 2026 };
    aplicar(D, C, c, esc.efectos || []);
    anotar(c, "inicio", { modo, dificultad: dif.id, escenario: c.escenario });
    if (modo === "temporada") return iniciarTemporada(D, C, c, true);
    return c;
  }

  // ---------- Efectos y condiciones ----------
  const equiposDe = (D, id, obj) => id === "*" ? D.equipos.map(q => q.id) : id === "llevadores" ? D.equipos.filter(q => q.llevadores).map(q => q.id) : [id === "$obj" ? obj : id];
  // Libro de movimientos (ingresos y gastos del año, máx. 400): cada entrada dice año, paso, fondo o concepto, fuente y cantidad
  function registrar(c, f, v, cat) {
    if (!v) return; const movs = (c.economia.movs = c.economia.movs || []);
    movs.push({ a: c.anio, r: c.reloj, f, c: cat || (v > 0 ? "otros" : "gasto"), v: Math.round(v) }); while (movs.length > 400) movs.shift();
  }
  // Tienda de la Cofradía: catálogo de simulación (precios ficticios, no de proveedores). Plazo en turnos mensuales; 0 = entrega inmediata.
  const TIENDA_CATEGORIAS = {"tunicas": {"es": "Túnicas y vestimenta", "gl": "Túnicas e vestimenta"}, "mantos": {"es": "Mantos y bordados", "gl": "Mantos e bordados"}, "orfebreria": {"es": "Orfebrería", "gl": "Ourivaría"}, "enseres": {"es": "Enseres procesionales", "gl": "Enseres procesionais"}, "cirios": {"es": "Cirios y ornamentación", "gl": "Cirios e ornamentación"}, "mobiliario": {"es": "Mobiliario", "gl": "Mobiliario"}, "conservacion": {"es": "Conservación y restauración", "gl": "Conservación e restauración"}, "tronos": {"es": "Tronos y encargos especiales", "gl": "Tronos e encargos especiais"}};
  const TIENDA = [
    { id: "tunica-nazareno", cat: "tunicas", calidad: "basica", icono: "ti-tunica", precio: 30, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Túnica de nazareno", gl: "Túnica de nazareno" }, desc: { es: "Túnica negra de paño, con la talla que cada cofrade elija.", gl: "Túnica negra de paño, coa talla que cada cofrade escolla." }, utilidad: { es: "Equipa a un cofrade para el cortejo.", gl: "Equipa a un cofrade para o cortexo." } },
    { id: "tunica-acolito", cat: "tunicas", calidad: "basica", icono: "ti-acolito", precio: 18, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Túnica de acólito", gl: "Túnica de acólito" }, desc: { es: "Túnica corta para acólitos y monaguillos del cortejo.", gl: "Túnica curta para acólitos e monaguillos do cortexo." }, utilidad: { es: "Viste a los acólitos del altar y del cortejo.", gl: "Veste aos acólitos do altar e do cortexo." } },
    { id: "tunica-paño-fino", cat: "tunicas", calidad: "alta", icono: "ti-tunica-fina", precio: 65, fondo: "funcionamiento", plazo: 1, requisito: {"prestigio": 40}, nombre: { es: "Túnica de paño fino", gl: "Túnica de paño fino" }, desc: { es: "Paño de lana fina con forro. Encargo a un taller local.", gl: "Paño de lá fina con forro. Encargo a un taller local." }, utilidad: { es: "Mejora la imagen del cortejo en las procesiones principales.", gl: "Mellora a imaxe do cortexo nas procesións principais." } },
    { id: "manto-clemencia-invierno", cat: "mantos", calidad: "alta", icono: "ti-manto-inv", precio: 90, fondo: "conservacion", plazo: 0, requisito: null, nombre: { es: "Manto de Clemencia (invierno)", gl: "Manto da Clemencia (inverno)" }, desc: { es: "Manto de terciopelo para los meses fríos, con bordado en oro.", gl: "Manto de veludo para os meses fríos, con bordado en ouro." }, utilidad: { es: "Protege la imagen y realza la salida de Clemencia en invierno.", gl: "Protexe a imaxe e realza a saída da Clemencia no inverno." } },
    { id: "manto-clemencia-verano", cat: "mantos", calidad: "media", icono: "ti-manto-ver", precio: 60, fondo: "conservacion", plazo: 0, requisito: null, nombre: { es: "Manto de Clemencia (verano)", gl: "Manto da Clemencia (verán)" }, desc: { es: "Manto de tela ligera para la primavera y el verano.", gl: "Manto de tea lixeira para a primavera e o verán." }, utilidad: { es: "Sustituye al de invierno en los cultos de primavera.", gl: "Substitúe o de inverno nos cultos de primavera." } },
    { id: "bordado-manto", cat: "mantos", calidad: "alta", icono: "ti-bordado", precio: 240, fondo: "conservacion", plazo: 2, requisito: {"prestigio": 55}, nombre: { es: "Bordado de oro para el manto", gl: "Bordado de ouro para o manto" }, desc: { es: "Bordado a mano sobre el manto de Clemencia, por encargo.", gl: "Bordado a man sobre o manto da Clemencia, por encargo." }, utilidad: { es: "Restaura el bordado dañado y eleva el valor patrimonial del manto.", gl: "Restaura o bordado danado e eleva o valor patrimonial do manto." } },
    { id: "juego-cirios", cat: "cirios", calidad: "basica", icono: "ti-cirios", foto: "galeria/nazarenos-cirios-720.webp", precio: 25, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Juego de cirios de procesión", gl: "Xogo de cirios de procesión" }, desc: { es: "Doce cirios de cera para el cortejo.", gl: "Doce cirios de cera para o cortexo." }, utilidad: { es: "Ilumina el cortejo y sustituye los cirios gastados.", gl: "Ilumina o cortexo e substitúe os cirios gastados." } },
    { id: "cirios-altar", cat: "cirios", calidad: "basica", icono: "ti-cirio-altar", foto: "galeria/capilla-velas-720.webp", precio: 40, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Cirios de altar", gl: "Cirios de altar" }, desc: { es: "Cuatro cirios altos de cera para la capilla.", gl: "Catro cirios altos de cera para a capela." }, utilidad: { es: "Mantiene el altar iluminado en los actos de culto.", gl: "Mantén o altar iluminado nos actos de culto." } },
    { id: "flores-paso", cat: "cirios", calidad: "basica", icono: "ti-flores", precio: 35, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Ramos de flores para el paso", gl: "Ramos de flores para o paso" }, desc: { es: "Ramos de flores de temporada para adornar el paso.", gl: "Ramos de flores de tempada para adornar o paso." }, utilidad: { es: "Mejora la presencia del paso y la valoración de la procesión.", gl: "Mellora a presenza do paso e a valoración da procesión." } },
    { id: "estandarte-cofradia", cat: "enseres", calidad: "media", icono: "ti-estandarte", precio: 120, fondo: "proyectos", plazo: 0, requisito: null, nombre: { es: "Estandarte de la Cofradía", gl: "Estandarte da Confraría" }, desc: { es: "Estandarte con el escudo bordado, para abrir el cortejo.", gl: "Estandarte co escudo bordado, para abrir o cortexo." }, utilidad: { es: "Encabeza el cortejo y mejora la imagen pública.", gl: "Encabeza o cortexo e mellora a imaxe pública." } },
    { id: "hachones", cat: "enseres", calidad: "basica", icono: "ti-hachon", foto: "galeria/hachones-calle-720.webp", precio: 45, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Juego de hachones", gl: "Xogo de fachóns" }, desc: { es: "Hachones de cera roja para el recorrido nocturno.", gl: "Fachóns de cera vermella para o percorrido nocturno." }, utilidad: { es: "Necesarios para el recorrido nocturno.", gl: "Necesarios para o percorrido nocturno." } },
    { id: "varas-presidencia", cat: "enseres", calidad: "basica", icono: "ti-varas", precio: 60, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Varas de presidencia", gl: "Varas de presidencia" }, desc: { es: "Varas de madera para los cargos del cortejo.", gl: "Varas de madeira para os cargos do cortexo." }, utilidad: { es: "Ordena el cortejo y marca los puestos de cada tramo.", gl: "Ordena o cortexo e marca os postos de cada tramo." } },
    { id: "faroles-procesion", cat: "enseres", calidad: "media", icono: "ti-farol", precio: 95, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Faroles de procesión", gl: "Faroles de procesión" }, desc: { es: "Faroles de metal y cristal para el tramo de los cofrades.", gl: "Faroles de metal e cristal para o tramo dos cofrades." }, utilidad: { es: "Iluminan el tramo de los cofrades en el recorrido nocturno.", gl: "Iluminan o tramo dos cofrades no percorrido nocturno." } },
    { id: "relicario-metal", cat: "orfebreria", calidad: "basica", icono: "ti-relicario", precio: 95, fondo: "proyectos", plazo: 0, requisito: null, nombre: { es: "Relicario de metal", gl: "Relicario de metal" }, desc: { es: "Relicario de metal plateado para exposición en la capilla.", gl: "Relicario de metal prateado para exposición na capela." }, utilidad: { es: "Enriquece la exposición de la capilla.", gl: "Enriquece a exposición da capela." } },
    { id: "candelabro-metal", cat: "orfebreria", calidad: "media", icono: "ti-candelabro", precio: 180, fondo: "proyectos", plazo: 1, requisito: null, nombre: { es: "Candelabro de metal plateado", gl: "Candelabro de metal prateado" }, desc: { es: "Candelabro de tres brazos para el altar mayor.", gl: "Candelabro de tres brazos para o altar maior." }, utilidad: { es: "Mejora el altar y la valoración de los cultos.", gl: "Mellora o altar e a valoración dos cultos." } },
    { id: "corona-orfebreria", cat: "orfebreria", calidad: "alta", icono: "ti-corona", precio: 650, fondo: "proyectos", plazo: 3, requisito: {"prestigio": 65}, nombre: { es: "Corona de orfebrería (réplica)", gl: "Coroa de ourivaría (réplica)" }, desc: { es: "Réplica de corona en plata, por encargo a un orfebre.", gl: "Réplica de coroa en prata, por encargo a un ourive." }, utilidad: { es: "Eleva el prestigio de la Cofradía en las grandes ocasiones.", gl: "Eleva o prestixio da Confraría nas grandes ocasións." } },
    { id: "atril-grupo-joven", cat: "mobiliario", calidad: "basica", icono: "ti-atril", precio: 70, fondo: "formacion", plazo: 0, requisito: null, nombre: { es: "Atril del Grupo Joven", gl: "Atril do Grupo Xove" }, desc: { es: "Atril de madera para las sesiones de formación.", gl: "Atril de madeira para as sesións de formación." }, utilidad: { es: "Facilita las sesiones de formación del Grupo Joven.", gl: "Facilita as sesións de formación do Grupo Xove." } },
    { id: "sillas-capilla", cat: "mobiliario", calidad: "basica", icono: "ti-sillas", precio: 180, fondo: "funcionamiento", plazo: 0, requisito: null, nombre: { es: "Sillas para la sala de juntas", gl: "Cadeiras para a sala de xuntas" }, desc: { es: "Juego de sillas apilables para asambleas y actos.", gl: "Xogo de cadeiras apilables para asembleas e actos." }, utilidad: { es: "Permite acoger más cofrades en las asambleas.", gl: "Permite acoller máis cofrades nas asembleas." } },
    { id: "armario-archivo", cat: "mobiliario", calidad: "media", icono: "ti-armario", precio: 320, fondo: "conservacion", plazo: 0, requisito: null, nombre: { es: "Armario de archivo ignífugo", gl: "Armario de arquivo ignífugo" }, desc: { es: "Armario metálico para documentos y fotografías.", gl: "Armario metálico para documentos e fotografías." }, utilidad: { es: "Protege el archivo y reduce el riesgo de pérdida documental.", gl: "Protexe o arquivo e reduce o risco de perda documental." } },
    { id: "vitrina-patrimonio", cat: "conservacion", calidad: "media", icono: "ti-vitrina", precio: 140, fondo: "conservacion", plazo: 0, requisito: null, nombre: { es: "Vitrina de exposición", gl: "Vitrina de exposición" }, desc: { es: "Vitrina con cierre y control de humedad para piezas pequeñas.", gl: "Vitrina con peche e control de humidade para pezas pequenas." }, utilidad: { es: "Protege las piezas pequeñas del patrimonio.", gl: "Protexe as pezas pequenas do patrimonio." } },
    { id: "kit-humedad", cat: "conservacion", calidad: "media", icono: "ti-humedad", precio: 110, fondo: "conservacion", plazo: 0, requisito: null, nombre: { es: "Kit de control de humedad", gl: "Kit de control de humidade" }, desc: { es: "Higrómetro y deshumidificador para los almacenes.", gl: "Hixrómetro e desumidificador para os almacéns." }, utilidad: { es: "Reduce el desgaste del patrimonio en el almacén.", gl: "Reduce o desgaste do patrimonio no almacén." } },
    { id: "restauracion-lienzo", cat: "conservacion", calidad: "alta", icono: "ti-restauracion", precio: 900, fondo: "conservacion", plazo: 3, requisito: {"nivelAlmacen": 1}, nombre: { es: "Restauración de un lienzo", gl: "Restauración dun lenzo" }, desc: { es: "Restauración de un lienzo del archivo por un taller especializado.", gl: "Restauración dun lenzo do arquivo por un taller especializado." }, utilidad: { es: "Recupera una pieza del archivo y mejora su estado de conservación.", gl: "Recupera unha peza do arquivo e mellora o seu estado de conservación." } },
    { id: "trono-restauracion", cat: "tronos", calidad: "alta", icono: "ti-trono", precio: 2400, fondo: "proyectos", plazo: 4, requisito: {"prestigio": 70}, nombre: { es: "Restauración del trono de Clemencia", gl: "Restauración do trono da Clemencia" }, desc: { es: "Restauración integral del trono, con taller y tiempo de secado.", gl: "Restauración integral do trono, con taller e tempo de secado." }, utilidad: { es: "Devuelve al trono su estado original y mejora la procesión.", gl: "Devolve ao trono o seu estado orixinal e mellora a procesión." } },
    { id: "paso-encargo", cat: "tronos", calidad: "alta", icono: "ti-paso", precio: 4200, fondo: "proyectos", plazo: 6, requisito: {"prestigio": 80}, nombre: { es: "Paso nuevo por encargo", gl: "Paso novo por encargo" }, desc: { es: "Paso nuevo para el cortejo, con diseño y ejecución por encargo.", gl: "Paso novo para o cortexo, con deseño e execución por encargo." }, utilidad: { es: "Amplía el cortejo con un nuevo paso. Requiere mucho espacio y mantenimiento.", gl: "Amplía o cortexo cun novo paso. Require moito espazo e mantemento." } },
  ];
  const tiendaItem = id => TIENDA.find(t => t.id === id);
  // Requisitos de compra: prestigio de la Cofradía o nivel del almacén; devuelve el motivo o null
  function requisitoCompra(c, it) {
    if (!it.requisito) return null;
    if (it.requisito.prestigio != null && cultoEstado(c).prestigio < it.requisito.prestigio) return "requisito-prestigio";
    if (it.requisito.nivelAlmacen != null && almacenEstado(c).nivel < it.requisito.nivelAlmacen) return "requisito-almacen";
    return null;
  }
  // Pedidos (encargos) pendientes de entrega
  const pedidosActivos = c => (c.economia.pedidos || []).length;
  function comprar(D, C, c0, id) {
    const c = copia(c0);
    if (c.etapa !== "post") throw new Error("solo en los turnos mensuales");
    const it = tiendaItem(id);
    if (!it) throw new Error("producto no válido");
    if (c.acciones < 1) throw new Error("sin-acciones");
    const req = requisitoCompra(c, it); if (req) throw new Error(req);
    if (c.economia.fondos[it.fondo] < it.precio) throw new Error("sin-fondos");
    // Cada compra ocupa una plaza, y los encargos ya comprometidos también la reservan
    if (ManagerAlmacen_.libres(almacenEstado(c), c.economia.inventario) - pedidosActivos(c) < 1) throw new Error("almacen-lleno");
    c.acciones--; fondo(c, it.fondo, -it.precio);
    if (it.plazo > 0) {
      c.economia.pedidos = (c.economia.pedidos || []).concat([{ id: it.id, restan: it.plazo }]);
      anotar(c, "compra", { id: it.id, precio: it.precio, plazo: it.plazo });
    } else {
      c.economia.inventario = (c.economia.inventario || []).concat([it.id]);
      anotar(c, "compra", { id: it.id, precio: it.precio });
    }
    return c;
  }
  // Al terminar un turno mensual, cada encargo avanza un turno; los que llegan pasan al inventario si hay plaza
  function entregarPedidos(c) {
    if (!(c.economia.pedidos || []).length) return;
    const quedan = [];
    for (const pd of c.economia.pedidos) {
      const restan = pd.restan - 1;
      if (restan > 0) { quedan.push({ id: pd.id, restan }); continue; }
      if (ManagerAlmacen_.libres(almacenEstado(c), c.economia.inventario) >= 1) { c.economia.inventario = c.economia.inventario.concat([pd.id]); anotar(c, "entrega", { id: pd.id }); }
      else quedan.push({ id: pd.id, restan: 0, espera: true });
    }
    c.economia.pedidos = quedan;
  }
  // Almacén: estado perezoso; ampliaciones y anexo cuestan conservación y acciones (solo en turnos mensuales)
  const ManagerAlmacen_ = global.ManagerAlmacen;
  function almacenEstado(c) { return c.almacen ? { nivel: c.almacen.nivel, anexo: c.almacen.anexo, descuidado: c.almacen.descuidado } : ManagerAlmacen_.estadoInicial(); }
  function almacenAccion(D, C, c0, tipo) {
    const c = copia(c0);
    if (!["semanas", "post"].includes(c.etapa)) throw new Error("fuera_de_etapa");
    const enSem = c.etapa === "semanas" && !!c.temporada;
    const accAl = () => (enSem ? c.temporada.acciones : c.acciones);
    const gastarAl = n => { if (enSem) c.temporada.acciones -= n; else c.acciones -= n; };
    const a = almacenEstado(c);
    if (tipo === "ampliar") {
      const x = ManagerAlmacen_.siguienteAmpliacion(a); if (!x) throw new Error("almacen-maximo");
      if (accAl() < x.acciones) throw new Error("sin-acciones");
      if (c.economia.fondos.conservacion < x.coste) throw new Error("sin-fondos");
      gastarAl(x.acciones); fondo(c, "conservacion", -x.coste); a.nivel++; anotar(c, "almacen", { id: x.id });
    } else if (tipo === "anexo") {
      if (!ManagerAlmacen_.puedeAnexo(a)) throw new Error("almacen-anexo-no-disponible");
      const x = ManagerAlmacen_.ANEXO;
      if (accAl() < x.acciones) throw new Error("sin-acciones");
      if (c.economia.fondos.conservacion < x.coste) throw new Error("sin-fondos");
      gastarAl(x.acciones); fondo(c, "conservacion", -x.coste); a.anexo = true; anotar(c, "almacen", { id: x.id });
    } else if (tipo === "mantener") {
      if (!a.descuidado) throw new Error("almacen-sin-revisar");
      const coste = Math.max(5, Math.round(ManagerAlmacen_.mantenimientoAnual(a) * 0.1));
      if (accAl() < 1) throw new Error("sin-acciones");
      if (c.economia.fondos.conservacion < coste) throw new Error("sin-fondos");
      gastarAl(1); fondo(c, "conservacion", -coste); a.descuidado = false; anotar(c, "almacen", { id: "mantenimiento" });
    } else throw new Error("carga_invalida");
    c.almacen = a;
    return c;
  }
  function registrarPlan(c, P) {
    registrar(c, "presupuesto", P.base, "base"); registrar(c, "presupuesto", P.hermanos, "cuota"); registrar(c, "presupuesto", P.comunicacion, "comunicacion");
    registrar(c, "presupuesto", P.remanente, "remanente"); registrar(c, "presupuesto", -P.fijos, "fijos");
  }
  function fondo(c, id, v) {
    if (c.etapa === "semanas" && id === "funcionamiento" && c.temporada) { c.temporada.recursos += v; if (v < 0) c.temporada.gastado -= v; else c.temporada.ingresado += v; registrar(c, id, v); return; }
    c.economia.fondos[id] = r1(c.economia.fondos[id] + v);
    if (v < 0) c.economia.gastado[id] = r1(c.economia.gastado[id] - v);
    registrar(c, id, v);
  }
  function aplicar(D, C, c, lista, ctx) {
    const x = ctx || {}, f = x.factor == null ? 1 : x.factor;
    for (const o of lista || []) {
      switch (o.t) {
        case "fondo": fondo(c, o.id, o.v > 0 ? Math.round(o.v * f) : o.v); break;
        case "equipo": for (const id of equiposDe(D, o.id, x.obj)) { const q = c.equipos[id]; if (!q) continue; const v = o.campo === "fatiga" || o.v < 0 ? o.v : o.v * f; q[o.campo] = o.campo === "miembros" ? Math.max(0, Math.round(q.miembros + v)) : r1(lim(q[o.campo] + v, 0, 100)); } break;
        case "patrimonio": for (const id of o.id === "*" ? Object.keys(c.patrimonio) : [o.id]) { const p = c.patrimonio[id]; if (p && p.cond != null) p.cond = r1(lim(p.cond + (o.v > 0 ? o.v * f : o.v), 0, 100)); } break;
        case "archivo": { const a = c.archivo, v = Math.round(o.v > 0 ? o.v * f : o.v); if (o.campo === "digitalizado") { a.digitalizado = r1(lim(a.digitalizado + v, 0, 100)); if (v > 0) c.anioCont.digitalizado += v; } else { a[o.campo] = Math.max(0, a[o.campo] + v); if (o.campo === "documentos" && v > 0) c.anioCont.documentos += v; } break; }
        case "hermandad": { const h = c.hermandad; h[o.campo] = o.campo === "acogida" ? r1(lim(h.acogida + o.v * (o.v > 0 ? f : 1), 0, 100)) : Math.max(0, Math.round(h[o.campo] + o.v)); break; }
        case "ind": c.ind[o.id] = r1(lim(c.ind[o.id] + (o.v > 0 ? o.v * f : o.v), 0, 100)); if (c.etapa === "semanas" && c.temporada && c.temporada.ind[o.id] != null) c.temporada.ind[o.id] = lim(c.temporada.ind[o.id] + o.v, 0, 100); break;
        case "gj": if (o.campo === "miembros") c.gj.miembros = Math.max(3, Math.round(c.gj.miembros + o.v)); else c.gj.relevo = r1(lim(c.gj.relevo + (o.v > 0 ? o.v * (1 - c.gj.relevo / 130) : o.v), 0, 100)); break;
        case "bandera": c.banderas[o.id] = o.valor !== false; break;
        case "bandera-anio": c.banderasAnio[o.id] = (c.banderasAnio[o.id] || 0) + 1; break;
        case "evento": c.programados.push({ id: o.id, reloj: c.reloj + o.turnos }); break;
        case "clima": c.mods.lluviaAnio = lim(c.mods.lluviaAnio + o.v / 100, -0.2, 0.3); break;
        case "especial": c.patrimonio[o.id].prof = c.anio; break;
        case "proyecto": { const p = c.proyectos[o.id]; if (!p) break; if (o.v) avanzarProyecto(D, C, c, o.id, o.v); if (o.calidad) p.calidad = lim(p.calidad + o.calidad, 0, 100); if (o.trabajo) p.extra += o.trabajo; if (o.coste) fondo(c, "proyectos", -o.coste); break; }
        case "proyecto-doc": { const id = docActivo(C, c); if (id) c.proyectos[id].progreso = Math.max(0, c.proyectos[id].progreso + o.v); break; }
        case "documental": c.documental.calidad = lim(c.documental.calidad + o.calidad, 0, 100); break;
        case "delegados": for (const p of Object.values(c.proyectos)) if (p && p.delegado) p.delegado = false; break;
        case "temporada": if (c.etapa === "semanas" && c.temporada) c.temporada = M.aplicarEfectos(dA(D, C, c), c.temporada, o.efectos); else c.pendTemporada.push(...copia(o.efectos)); break;
        case "azar": { let p = o.p; if (o.base) { const [t, id] = o.base.split(":"); p = lim(p + ((t === "ind" ? c.ind[id] : c.equipos[id] ? c.equipos[id].experiencia : 50) - 50) / 200, 0.05, 0.95); } aplicar(D, C, c, azar(c) < p ? o.si : o.no, x); break; }
      }
    }
  }
  const cmp = (a, op, b) => op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : op === "==" ? a === b : a >= b;
  const fatigaMedia = c => media(Object.values(c.equipos).map(q => q.fatiga));
  function cumple(D, C, c, lista) {
    const ord = ["principiante", "experimentado", "mayor"];
    return (lista || []).every(q => {
      switch (q.t) {
        case "anio": return c.anio >= (q.min || 0) && c.anio <= (q.max || 9999);
        case "turno": return q.ids.includes(turnoId(C, c));
        case "etapa": return c.etapa === q.v;
        case "bandera": return !!c.banderas[q.id] === (q.valor !== false);
        case "dificultad": return ord.indexOf(c.dificultad) >= ord.indexOf(q.min || "principiante");
        case "escenario": return c.escenario === q.id;
        case "proyecto": { const p = c.proyectos[q.id]; if (q.estado === "hecho") return !!p && p.estado === "hecho"; if (q.estado === "activo") return !!p && p.estado !== "hecho"; if (q.estado === "no-iniciado") return !p; if (q.fase != null) return !!p && (p.estado === "hecho" || p.fase >= q.fase); return !!p; }
        case "archivo": return cmp(c.archivo[q.campo], q.op, q.v);
        case "equipo": return equiposDe(D, q.id).some(id => cmp(c.equipos[id][q.campo], q.op, q.v));
        case "patrimonio": return c.patrimonio[q.id].cond != null && cmp(c.patrimonio[q.id].cond, q.op, q.v);
        case "hermandad": return cmp(c.hermandad[q.campo], q.op, q.v);
        case "ind": return cmp(c.ind[q.id], q.op, q.v);
        case "fondo": return cmp(c.economia.fondos[q.id], q.op, q.v);
        case "gj": return cmp(c.gj[q.campo], q.op, q.v);
        case "fatiga-media": return cmp(fatigaMedia(c), q.op, q.v);
        case "revision-especial": { const f = C.fichas.find(x => x.id === q.id); return c.anio - c.patrimonio[q.id].prof >= (f.revision || 2); }
        case "documental-activo": return !!docActivo(C, c);
        case "delegados-activos": return Object.values(c.proyectos).filter(p => p.delegado).length >= (q.v || 1);
        case "alguno": return q.de.some(x => cumple(D, C, c, [x]));
      }
      return false;
    });
  }

  // ---------- Economía y plan anual ----------
  // Cuota anual de cofrade (€): la fija la Asamblea al planificar; 20 € es la referencia del reglamento
  const CUOTA_BASE = 20, CUOTAS = [10, 15, 20, 25, 30, 35, 40];
  const cuotaDe = c => (c.economia && c.economia.cuota) || CUOTA_BASE;
  // Modelo v2 (carreras nuevas): 10.000 € de tesorería inicial, abonados una sola vez; cuota libre de 15 a 30 € (de 0,50 en 0,50)
  const TESORERIA_INICIAL = 10000, CUOTA_MIN = 15, CUOTA_MAX = 30, CUOTA_PASO = 0.01;
  const esV2 = c => !!(c && c.economia && c.economia.modelo === "v2");
  const cuotaValidaV2 = x => typeof x === "number" && x >= CUOTA_MIN && x <= CUOTA_MAX && Math.abs(Math.round(x * 100) - x * 100) < 1e-6;
  const cuotaValida = c => (esV2(c) ? cuotaValidaV2 : x => CUOTAS.includes(x));
  // Presupuesto de la Asamblea. v2: total = tesorería por repartir + cuotas (censo × cuota), sin base ni gastos fijos descontados
  function presupuesto(D, C, c) {
    if (esV2(c)) {
      const cuotas = Math.round(c.hermandad.hermanos * cuotaDe(c)), pool = Math.round(c.economia.porRepartir || 0);
      return { base: 0, hermanos: cuotas, comunicacion: 0, remanente: 0, fijos: 0, total: pool + cuotas, reserva: Math.round(c.economia.fondos.reserva), porRepartir: pool };
    }
    const E = C.economia, base = E.base[c.dificultad] * (c.mods.presupuesto || 1);
    const herm = Math.round(c.hermandad.hermanos / 100 * E.por_cien_hermanos * cuotaDe(c) / CUOTA_BASE), com = Math.round(c.ind.comunicacion * E.por_comunicacion);
    const bruto = base + herm + com + c.economia.remanente, fijos = Math.round(bruto * E.gastos_fijos);
    return { base: Math.round(base), hermanos: herm, comunicacion: com, remanente: Math.round(c.economia.remanente), fijos, total: Math.round(bruto - fijos), reserva: Math.round(c.economia.fondos.reserva) };
  }
  function validarReparto(C, rep) {
    if (!rep || typeof rep !== "object") throw new Error("reparto no válido");
    let s = 0;
    for (const f of FONDOS) { const v = rep[f]; if (typeof v !== "number" || v < 0 || v > 100 || v % 5) throw new Error("reparto no válido"); s += v; }
    if (s !== 100) throw new Error("el reparto debe sumar 100 %");
    if (rep.funcionamiento < C.economia.minimo_funcionamiento) throw new Error("funcionamiento demasiado bajo");
  }
  // Asamblea y planificación: reparto de fondos, objetivos secundarios y proyectos que se ponen en marcha
  function planificar(D, C, c0, op) {
    const c = copia(c0);
    if (c.etapa !== "plan") throw new Error("no es momento de planificar");
    validarReparto(C, op.reparto);
    const sec = (op.secundarios || []).slice(0, 2);
    if (sec.some(id => !C.objetivos_secundarios.some(o => o.id === id)) || new Set(sec).size !== sec.length) throw new Error("objetivo no válido");
    if (op.cuota != null) { if (!cuotaValida(c)(op.cuota)) throw new Error("cuota no válida"); c.economia.cuota = op.cuota; }
    const P = presupuesto(D, C, c), F = c.economia.fondos;
    registrarPlan(c, P);
    c.economia.presupuesto = P.total; c.economia.reparto = Object.assign({}, op.reparto); c.economia.remanente = 0;
    if (esV2(c)) {
      // Reparto sin perder céntimos: el resto de redondear va a funcionamiento; la tesorería por repartir queda a cero
      let dado = 0;
      for (const f of FONDOS) { if (f === "funcionamiento") continue; const v = Math.floor(P.total * op.reparto[f] / 100); F[f] += v; dado += v; }
      F.funcionamiento += P.total - dado; c.economia.porRepartir = 0;
    } else for (const f of FONDOS) { const v = Math.round(P.total * op.reparto[f] / 100); F[f] = f === "reserva" ? F.reserva + v : F[f] + v; }
    const cap = Math.round(P.total * C.economia.reserva_max);
    if (F.reserva > cap) { F.funcionamiento += F.reserva - cap; F.reserva = cap; }
    c.economia.gastado = { funcionamiento: 0, conservacion: 0, formacion: 0, proyectos: 0, reserva: 0 };
    c.objetivos = { secundarios: sec, inicio: { documentos: c.archivo.documentos, digitalizado: c.archivo.digitalizado } };
    anotar(c, "plan", { reparto: op.reparto, total: P.total, sec });
    let e = c;
    for (const pid of (op.proyectos || [])) e = iniciarProyecto(D, C, e, pid);
    return iniciarTemporada(D, C, e, false);
  }

  // ---------- Temporada (Cuaresma y Jueves Santo) ----------
  function iniciarTemporada(D, C, c0, suelta) {
    const c = copia(c0), d = dA(D, C, c), dif = dific(D, c);
    let e = M.nuevaPartida(d, { dificultad: c.dificultad, semilla: M.semillaDe(c.semilla + ":" + c.anio) });
    if (!suelta) {
      // Lo que viene de los años anteriores (equipos, patrimonio, recursos, indicadores, planes)
      for (const q of D.equipos) {
        const k = c.equipos[q.id], s = e.equipos[q.id], ini = (dif.inicio && dif.inicio[q.id]) || q.inicio;
        s.miembros = k.miembros; s.experiencia = k.experiencia;
        s.preparacion = r1(lim(ini.preparacion + (k.experiencia - ini.experiencia) * 0.25 + k.formacion * 0.12 + (k.coordinacion - 40) * 0.08 + (q.llevadores && c.banderas["escuela-llevadores"] ? 5 : 0), 0, 60));
        s.carga = r1(lim(10 + k.fatiga * 0.45, 0, 90)); s.penal = r1(lim(k.fatiga * 0.25, 0, 40)); s.disponibilidad = M.disponibilidad(s);
      }
      e.equipos["grupo-joven"].miembros = c.gj.miembros;
      for (const p of D.patrimonio) {
        if (p.especial) continue;
        const k = c.patrimonio[p.id], s = e.patrimonio[p.id];
        if (k.cond < 35) { s.estado = "necesita"; s.oculto = "necesita"; }
        else s.oculto = M.azarEstado(e) < (100 - k.cond) / 115 * dif.severidad ? "necesita" : "bien";
      }
      e.recursos = Math.round(c.economia.fondos.funcionamiento); e.historialRecursos = [e.recursos]; c.economia.fondos.funcionamiento = 0;
      e.ingreso = esV2(c) ? 0 : Math.round(dif.ingreso * 0.6);   // v2: las aportaciones del año ya están en el presupuesto de la Asamblea; no se suman otra vez
      for (const i of IND) e.ind[i] = r1(lim(c.ind[i], 0, 100));
      if (c.banderas["plan-seguridad-pro"]) { e.banderas["plan-b"] = true; e.ind.seguridad = lim(e.ind.seguridad + 8, 0, 100); }
      if (c.banderas["plan-seguridad"]) for (const t of Object.keys(e.tramos)) e.tramos[t] = lim(e.tramos[t] + 6, 0, 100);
      if (c.banderas["plan-anual"]) { e.acciones += 1; c.banderas["plan-anual"] = false; }
      if (c.banderas["bandas-contacto"]) { for (const b of Object.values(e.bandas)) b.coordinacion = 24; c.banderas["bandas-contacto"] = false; }
      const lluvia = (c.mods.lluvia || 0) + (c.mods.lluviaAnio || 0);
      if (lluvia) e.clima.tendencia = r1(lim(e.clima.tendencia + lluvia / 0.3, -1, 1));
      c.mods.lluviaAnio = 0;
      if (c.pendTemporada.length) { e = M.aplicarEfectos(d, e, c.pendTemporada); c.pendTemporada = []; }
    }
    c.temporada = e; c.etapa = "semanas";
    anotar(c, "temporada", { anio: c.anio });
    nuevosEventos(D, C, c);
    return c;
  }
  // Envoltorios de la temporada: el motor de temporada decide; la carrera lleva el reloj, la bandeja y los proyectos
  function enTemporada(D, C, c0, f) {
    const c = copia(c0);
    if (!c.temporada || !["semanas", "jueves"].includes(c.etapa)) throw new Error("no hay temporada en curso");
    const antesI = c.temporada.ingresado, antesG = c.temporada.gastado;
    c.temporada = f(dA(D, C, c), c.temporada, c);
    // Cada ingreso u gasto de la temporada queda en el historial de movimientos (otros ingresos, gastos)
    registrar(c, "funcionamiento", c.temporada.ingresado - antesI, "ingreso");
    registrar(c, "funcionamiento", -(c.temporada.gastado - antesG), "gasto");
    if (c.temporada.fase === "jueves") c.etapa = "jueves";
    if (c.temporada.fase === "fin") cerrarTemporada(D, C, c);
    return c;
  }
  const accionTemporada = (D, C, c, id, obj) => enTemporada(D, C, c, (d, e) => M.hacerAccion(d, e, id, obj));
  const resolverTemporada = (D, C, c, k) => enTemporada(D, C, c, (d, e, cc) => { const ev = e.pendientes[0]; const n = M.resolverEvento(d, e, k); cc.anioCont.respuestas.push(d.eventos.find(x => x.id === ev.id).opciones[k].respuesta); return n; });
  const moverCortejo = (D, C, c, i, dir) => enTemporada(D, C, c, (d, e) => M.moverCortejo(d, e, i, dir));
  const grupoJoven = (D, C, c, ids) => enTemporada(D, C, c, (d, e) => M.grupoJoven(d, e, ids));
  const aplazarPropuesta = (D, C, c, id) => enTemporada(D, C, c, (d, e) => M.aplazarPropuesta(d, e, id));
  const decidirJueves = (D, C, c, op) => enTemporada(D, C, c, (d, e) => M.decidirJueves(d, e, op));
  function faseJueves(D, C, c0) { const c = copia(c0); const r = M.faseJueves(dA(D, C, c), c.temporada); c.temporada = r.estado; return { estado: c, info: r.info }; }
  function terminarSemana(D, C, c0) {
    const c = enTemporada(D, C, c0, (d, e) => M.terminarSemana(d, e));
    if (c.etapa === "semanas" || c.etapa === "jueves") finTurno(D, C, c, true);
    if (c.etapa === "semanas") nuevosEventos(D, C, c);
    return c;
  }
  // Al terminar la temporada: lo que deja en equipos, patrimonio, recursos, archivo e indicadores
  function cerrarTemporada(D, C, c) {
    const e = c.temporada, I = e.informe, j = e.jueves || {};
    const res = { anio: c.anio, global: I.global, nivel: I.nivel, ind: I.ind, suspendida: I.suspendida, responsable: I.responsable, evitable: I.evitable, imprudente: I.imprudente, corto: I.corto, regreso: I.regresoAnticipado, tareas: I.tareas, cielo: I.cielo };
    c.resultados.push(res);
    anotar(c, "jueves", { global: I.global, nivel: I.nivel, susp: I.suspendida, resp: I.responsable, imp: I.imprudente });
    if (c.modo === "temporada") { c.etapa = "informe"; return; }
    for (const q of D.equipos) {
      const s = e.equipos[q.id], k = c.equipos[q.id];
      k.experiencia = r1(lim(s.experiencia - 2, 0, 100)); k.miembros = s.miembros;
      k.fatiga = r1(lim(k.fatiga * 0.5 + s.carga * 0.35 + (s.sobrecarga || 0) * 5, 0, 100));
    }
    c.gj.miembros = e.equipos["grupo-joven"].miembros; c.gj.relevo = r1(lim(c.gj.relevo + e.gj.hechas.length * 2, 0, 100)); c.gj.logros += e.gj.hechas.length; c.anioCont.gjLogros += e.gj.hechas.length;
    const decis = (j.notas || []).map(n => n.op);
    for (const p of D.patrimonio) {
      if (p.especial) continue;
      const k = c.patrimonio[p.id], s = e.patrimonio[p.id];
      if (["necesita", "preparacion"].includes(s.estado)) k.cond -= 8; else if (s.estado === "listo") k.cond += 2;
      if (["trono-ecce", "trono-clemencia", "mantos", "enseres"].includes(p.id)) { if (decis.includes("continuar-sin")) k.cond -= 15; if (decis.includes("fundas")) k.cond -= 3; if (I.imprudente) k.cond -= 8; }
      k.cond = r1(lim(k.cond, 0, 100));
    }
    for (const i of IND) c.ind[i] = r1(lim(e.ind[i], 0, 100));
    c.anioCont.respuestas.push(...(j.respuestas || []));
    // Rodaje del documental (si se planificó): queda material de la jornada, también si se suspendió
    if (c.banderas["rodaje-plan"] || c.banderas["rodaje-libre"]) { aplicar(D, C, c, [{ t: "archivo", campo: "audiovisual", v: I.suspendida ? 1 : 3 }, { t: "documental", calidad: c.banderas["rodaje-plan"] ? 3 : 0 }]); c.banderas["rodaje-plan"] = false; c.banderas["rodaje-libre"] = false; }
    c.economia.fondos.funcionamiento = Math.round(Math.max(0, e.recursos));
    if (e.recursos < 0) c.economia.fondos.reserva = Math.round(c.economia.fondos.reserva + e.recursos);
    c.etapa = "informe";
    logros(D, C, c);
  }
  // Tras ver el informe de la temporada: siguen los turnos mensuales (o el aniversario en 2031)
  function continuar(D, C, c0) {
    const c = copia(c0);
    if (c.etapa === "informe") {
      if (c.modo === "temporada") { c.etapa = "fin"; return c; }
      c.temporada = null;
      if (c.anio === 2031) { c.etapa = "aniversario"; c.aniversario = { opciones: actosDisponibles(D, C, c).map(a => a.id) }; return c; }
      c.etapa = "post"; c.turno = 0; iniciarTurno(D, C, c); return c;
    }
    if (c.etapa === "balance") {
      if (c.anio >= 2031) throw new Error("la carrera ha terminado");
      c.anio++; c.etapa = "plan"; c.turno = 0; c.banderasAnio = {}; c.vistosAnio = [];
      c.anioCont = { formacion: 0, "actividad-hermandad": 0, documentos: 0, digitalizado: 0, gjLogros: 0, respuestas: [] };
      anotar(c, "anio", { anio: c.anio });
      return c;
    }
    throw new Error("no se puede continuar ahora");
  }

  // ---------- Turnos mensuales ----------
  const turnosAnio = (C, c) => K.turnosDe(C, c.anio);
  function iniciarTurno(D, C, c) {
    c.acciones = C.acciones_turno[c.dificultad]; c.usosTurno = {};
    fondo(c, "funcionamiento", C.economia.ingreso_turno[c.dificultad]);
    // Fuera de la Cuaresma los equipos recuperan; en verano, más
    const t = turnoId(C, c);
    for (const q of Object.values(c.equipos)) q.fatiga = r1(lim(q.fatiga - (t === "julio-agosto" ? 9 : 6), 0, 100));
    revisarParados(D, C, c);
    nuevosEventos(D, C, c);
    anotar(c, "turno", { t });
  }
  function terminarTurno(D, C, c0) {
    const c = copia(c0);
    if (c.etapa !== "post") throw new Error("no hay turno mensual en curso");
    finTurno(D, C, c, false);
    entregarPedidos(c);
    const lista = turnosAnio(C, c);
    if (c.turno >= lista.length - 1) { cierreAnual(D, C, c); return c; }
    c.turno++;
    iniciarTurno(D, C, c);
    return c;
  }
  // Común a semanas y turnos: reloj, plazos de la bandeja, proyectos delegados y fechas límite
  function finTurno(D, C, c, semanal) {
    for (const m of c.bandeja) if (m.tipo === "decision" && m.estado !== "resuelto" && m.estado !== "caducado" && m.vence <= c.reloj) {
      const ev = C.eventos_carrera.find(x => x.id === m.ev), o = ev.opciones[ev.sin_respuesta];
      aplicar(D, C, c, o.efectos); m.estado = "caducado"; m.op = ev.sin_respuesta; c.anioCont.respuestas.push(Math.min(1, o.respuesta));
      anotar(c, "caduca", { ev: m.ev });
    }
    for (const [id, p] of Object.entries(c.proyectos)) {
      if (p.estado !== "activo" || !p.delegado) continue;
      const def = C.proyectos.find(x => x.id === id), f = def.fases[p.fase], eq = f.equipo || def.depto;
      const v = produccion(D, c, eq) * (semanal ? 0.3 : 0.55) * 22;
      if (semanal && c.temporada && c.temporada.equipos[eq]) c.temporada.equipos[eq].carga = lim(c.temporada.equipos[eq].carga + 5, 0, 100);
      else c.equipos[eq].fatiga = r1(lim(c.equipos[eq].fatiga + 4, 0, 100));
      avanzarProyecto(D, C, c, id, v, true);
    }
    const pos = posicion(C, c);
    for (const [id, p] of Object.entries(c.proyectos)) {
      const def = C.proyectos.find(x => x.id === id);
      if (p.estado !== "hecho" && !p.retrasado && pos >= posDe(def.limite)) { p.retrasado = true; p.calidad = lim(p.calidad - 10, 0, 100); aplicar(D, C, c, def.retraso || []); mensaje(c, "info", { plantilla: "retrasado", p: id, prioridad: "alta", depto: def.depto }); anotar(c, "retraso", { p: id }); }
    }
    c.reloj++;
    if (c.bandeja.length > 160) c.bandeja = c.bandeja.filter((m, i) => i >= c.bandeja.length - 160 || !["resuelto", "caducado", "leido"].includes(m.estado));
  }

  // ---------- Bandeja de entrada y acontecimientos ----------
  function mensaje(c, tipo, x) { c.nMsg++; c.bandeja.push(Object.assign({ n: c.nMsg, tipo, anio: c.anio, reloj: c.reloj, estado: "nuevo" }, x)); }
  function abrirEvento(D, C, c, id) {
    const ev = C.eventos_carrera.find(x => x.id === id);
    if (c.bandeja.some(m => m.ev === id && m.tipo === "decision" && !["resuelto", "caducado"].includes(m.estado))) return;
    mensaje(c, "decision", { ev: id, vence: c.reloj + ev.plazo - 1, prioridad: ev.prioridad, depto: ev.remitente, cat: ev.cat });
    if (!c.vistos.includes(id)) c.vistos.push(id);
    c.vistosAnio.push(id);
  }
  function nuevosEventos(D, C, c) {
    const etapa = c.etapa === "post" ? "post" : "semanas";
    for (const p of c.programados.filter(p => p.reloj <= c.reloj)) { const ev = C.eventos_carrera.find(x => x.id === p.id); if (cumple(D, C, c, ev.condiciones)) abrirEvento(D, C, c, p.id); }
    c.programados = c.programados.filter(p => p.reloj > c.reloj);
    const elegibles = C.eventos_carrera.filter(ev => ev.peso > 0 && !ev.fase_de && ev.etapas.includes(etapa) && (!ev.turnos || etapa === "post" && ev.turnos.includes(turnoId(C, c))) &&
      !c.vistosAnio.includes(ev.id) && (ev.repite || !c.vistos.includes(ev.id)) && cumple(D, C, c, ev.condiciones));
    // Fijos del turno (peso alto): siempre; aleatorios: uno o dos al mes, a veces uno en Cuaresma
    for (const ev of elegibles.filter(x => x.peso >= 5)) abrirEvento(D, C, c, ev.id);
    const resto = elegibles.filter(x => x.peso < 5);
    const dif = dific(D, c);
    let n = etapa === "post" ? entre(c, 1, 2) + (dif.id === "mayor" && azar(c) < 0.3 ? 1 : 0) : (azar(c) < 0.22 ? 1 : 0);
    while (n-- > 0 && resto.length) {
      const tot = resto.reduce((a, x) => a + x.peso, 0); let r = azar(c) * tot, k = 0;
      for (; k < resto.length - 1; k++) { r -= resto[k].peso; if (r <= 0) break; }
      abrirEvento(D, C, c, resto.splice(k, 1)[0].id);
    }
  }
  function responder(D, C, c0, n, op) {
    const c = copia(c0), m = c.bandeja.find(x => x.n === n);
    if (!m || m.tipo !== "decision" || ["resuelto", "caducado"].includes(m.estado)) throw new Error("mensaje no disponible");
    const ev = C.eventos_carrera.find(x => x.id === m.ev), o = ev.opciones[op];
    if (!o) throw new Error("opción no válida");
    if (o.coste) { if (disponible(c, o.coste.fondo) < o.coste.v) throw new Error("sin-fondos"); fondo(c, o.coste.fondo, -o.coste.v); }
    aplicar(D, C, c, o.efectos);
    m.estado = "resuelto"; m.op = op; c.anioCont.respuestas.push(o.respuesta);
    anotar(c, "respuesta", { ev: ev.id, op, imp: !!o.importante });
    logros(D, C, c);
    return c;
  }
  function leer(c0, n) { const c = copia(c0), m = c.bandeja.find(x => x.n === n); if (m && m.estado === "nuevo") m.estado = m.tipo === "info" ? "leido" : "visto"; return c; }
  const disponible = (c, f) => f === "funcionamiento" && c.etapa === "semanas" && c.temporada ? c.temporada.recursos : c.economia.fondos[f];

  // ---------- Acciones de los turnos mensuales ----------
  const rendimiento = (c, k) => { const n = (c.usos[k + "@" + (c.reloj - 1)] || 0) + (c.usos[k + "@" + c.reloj] || 0); return [1, 0.8, 0.6, 0.45, 0.35][Math.min(n, 4)]; };
  function objetivosAccion(D, C, a) {
    if (a.objetivo === "equipo") return D.equipos.map(q => q.id);
    if (a.objetivo === "patrimonio") return C.fichas.filter(f => a.especial === "asesoramiento" ? f.especial || ["trono-ecce", "trono-clemencia"].includes(f.id) : !f.especial).map(f => f.id);
    if (a.objetivo === "proyecto") return C.proyectos.map(p => p.id);
    return [null];
  }
  function costeAccion(C, a, obj) { let v = a.coste.v; if (a.especial === "conservacion") v = ["trono-ecce", "trono-clemencia"].includes(obj) ? 6 : 3; return { fondo: a.coste.fondo, v }; }
  function impedimentoCarrera(D, C, c, a, obj) {
    if (a.especial === "trabajar") return impedimentoProyecto(D, C, c, obj);
    if (c.etapa !== "post") return "fase";
    if (c.acciones < 1) return "sin-acciones";
    if (a.turnos && !a.turnos.includes(turnoId(C, c))) return "turno";
    const cs = costeAccion(C, a, obj);
    if (cs.v > disponible(c, cs.fondo)) return "sin-fondos";
    const k = a.id + ":" + obj;
    if (c.usosTurno[k]) return "este-turno";
    if ((a.incompatible || []).some(x => c.usosTurno[x + ":" + obj])) return "incompatible";
    if (a.limite_anio && (c.usos[k + "#" + c.anio] || 0) >= a.limite_anio) return "limite";
    if (a.objetivo === "equipo") { const q = c.equipos[obj]; if (a.id === "descanso" && q.fatiga < 12) return "sin-fatiga"; if (a.id === "formacion" && q.fatiga >= 80) return "agotado"; }
    if (a.especial === "digitalizar" && c.archivo.digitalizado >= Math.min(100, (c.archivo.documentos + c.archivo.fotos) / 3)) return "nada-que-digitalizar";
    if (a.especial === "revision" && c.patrimonio[obj].ultima >= c.anio) return "hecha";
    if (a.especial === "asesoramiento") { const p = c.patrimonio[obj]; if (p.prof != null && p.prof >= c.anio) return "hecha"; if (c.programados.some(x => x.id === "informe-titulares") && obj === "imagenes") return "hecha"; }
    return null;
  }
  function accionesCarrera(D, C, c) { const out = []; for (const a of C.acciones_carrera) if (a.especial !== "trabajar") for (const obj of objetivosAccion(D, C, a)) out.push({ id: a.id, objetivo: obj, motivo: impedimentoCarrera(D, C, c, a, obj), coste: costeAccion(C, a, obj) }); return out; }
  function hacerCarrera(D, C, c0, id, obj) {
    const c = copia(c0), a = C.acciones_carrera.find(x => x.id === id);
    if (!a) throw new Error("acción desconocida");
    if (a.especial === "trabajar") return trabajarProyecto(D, C, c0, obj);
    const m = impedimentoCarrera(D, C, c, a, obj == null ? null : obj);
    if (m) throw new Error("no se puede: " + m);
    const k = a.id + ":" + (obj == null ? null : obj), cs = costeAccion(C, a, obj), f = rendimiento(c, k);
    c.acciones--; if (cs.v) fondo(c, cs.fondo, -cs.v);
    c.usosTurno[k] = 1; c.usos[k + "@" + c.reloj] = (c.usos[k + "@" + c.reloj] || 0) + 1; c.usos[k + "#" + c.anio] = (c.usos[k + "#" + c.anio] || 0) + 1;
    if (c.anioCont[a.id] != null) c.anioCont[a.id]++;
    for (const [eq, v] of Object.entries(a.fatiga || {})) for (const id2 of equiposDe(D, eq, obj)) if (c.equipos[id2]) c.equipos[id2].fatiga = r1(lim(c.equipos[id2].fatiga + v, 0, 100));
    let res = null;
    const mon = c.equipos.montaje;
    switch (a.especial) {
      case "captacion": { const n = Math.round((4 + c.ind.comunicacion / 15 + entre(c, 0, 3) + (c.banderas["plan-comunicacion"] ? 2 : 0)) * f); c.hermandad.voluntarios += n; res = n; break; }
      case "conservacion": { const p = c.patrimonio[obj]; const v = (14 + mon.experiencia / 10 + mon.formacion / 12) * f * (1 - mon.fatiga / 200); p.cond = r1(lim(p.cond + v, 0, 100)); p.ultima = c.anio; res = Math.round(v); break; }
      case "revision": { const p = c.patrimonio[obj]; p.ultima = c.anio; p.revisada = c.anio; if (p.cond < 50) mensaje(c, "info", { plantilla: "revision", id: obj, cond: Math.round(p.cond), prioridad: p.cond < 35 ? "alta" : "media", depto: "patrimonio" }); res = Math.round(p.cond); break; }
      case "asesoramiento": { const p = c.patrimonio[obj]; if (p.cond == null) { c.programados.push({ id: "informe-titulares", reloj: c.reloj + 1 }); p.prof = c.anio; } else { p.cond = r1(lim(p.cond + 12, 0, 100)); p.ultima = c.anio; mensaje(c, "info", { plantilla: "asesoramiento", id: obj, prioridad: "media", depto: "patrimonio" }); } break; }
      case "investigacion": { const n = Math.round((entre(c, 2, 5) + (c.banderas["archivo-ordenado"] ? 1 : 0)) * f); aplicar(D, C, c, [{ t: "archivo", campo: "documentos", v: n }]); res = n; break; }
      case "digitalizar": { const v = 6 * f * (c.banderas["archivo-ordenado"] ? 1.25 : 1); aplicar(D, C, c, [{ t: "archivo", campo: "digitalizado", v }]); res = Math.round(v); break; }
      case "recaudar": { const n = Math.round((10 + c.ind.comunicacion / 10) * f); fondo(c, "funcionamiento", n); res = n; break; }
    }
    aplicar(D, C, c, a.efectos.map(o => Object.assign({}, o, { id: o.id === "$obj" ? obj : o.id })), { factor: f, obj });
    anotar(c, "accion", { id, obj, v: res });
    logros(D, C, c);
    return c;
  }
  // Reasignar recursos entre fondos: cuesta una acción y se pierde una parte (coste de oportunidad)
  function reasignar(D, C, c0, de, a, v) {
    const c = copia(c0);
    if (c.etapa !== "post") throw new Error("solo en los turnos mensuales");
    if (!FONDOS.includes(de) || !FONDOS.includes(a) || de === a || !(v >= 1) || v % 1) throw new Error("reasignación no válida");
    if (c.acciones < 1) throw new Error("sin-acciones");
    if (c.economia.fondos[de] < v) throw new Error("sin-fondos");
    c.acciones--; c.economia.fondos[de] -= v; c.economia.fondos[a] = r1(c.economia.fondos[a] + Math.floor(v * (1 - C.economia.perdida_reasignar)));
    registrar(c, de, -v, "reasignacion"); registrar(c, a, Math.floor(v * (1 - C.economia.perdida_reasignar)), "reasignacion");
    anotar(c, "reasignar", { de, a, v });
    revisarParados(D, C, c);
    return c;
  }

  // ---------- Proyectos ----------
  const defP = (C, id) => C.proyectos.find(p => p.id === id);
  function docActivo(C, c) { for (const p of C.proyectos) if (p.campana === "documental" && c.proyectos[p.id] && c.proyectos[p.id].estado !== "hecho") return p.id; return null; }
  function puedeIniciar(D, C, c, id) {
    const p = defP(C, id); if (!p) return "desconocido";
    if (c.modo !== "carrera") return "fase";
    if (c.proyectos[id]) return "iniciado";
    if (posicion(C, c) < posDe(p.desde) && !(c.etapa === "plan" && c.anio === p.desde.anio)) return "pronto";
    if (!cumple(D, C, c, p.requiere)) return "requisito";
    if (c.economia.fondos.proyectos < p.fases[0].coste && c.etapa !== "plan") return "sin-fondos";
    return null;
  }
  function iniciarProyecto(D, C, c0, id) {
    const c = copia(c0), m = puedeIniciar(D, C, c, id);
    if (m) throw new Error("no se puede iniciar: " + m);
    c.proyectos[id] = { estado: "activo", fase: 0, progreso: 0, calidad: 55, extra: 0, delegado: false, inicio: c.anio, pagada: -1, retrasado: false };
    entrarFase(D, C, c, id);
    anotar(c, "proyecto", { p: id });
    return c;
  }
  // Empezar una fase: pagar su coste, comprobar requisitos y abrir su decisión
  function entrarFase(D, C, c, id) {
    const p = c.proyectos[id], f = defP(C, id).fases[p.fase];
    if (f.requiere && !cumple(D, C, c, f.requiere)) { p.estado = "bloqueado"; return; }
    if (p.pagada < p.fase) { if (c.economia.fondos.proyectos < f.coste) { p.estado = "sin-fondos"; return; } fondo(c, "proyectos", -f.coste); p.pagada = p.fase; }
    p.estado = "activo";
    if (f.decision && !c.vistos.includes(f.decision)) abrirEvento(D, C, c, f.decision);
  }
  // Reanuda los proyectos parados por fondos o requisitos cuando ya se puede
  function revisarParados(D, C, c) { for (const [id, p] of Object.entries(c.proyectos)) if (["bloqueado", "sin-fondos"].includes(p.estado)) entrarFase(D, C, c, id); }
  // Capacidad de un equipo para producir trabajo: experiencia y formación suman, la fatiga resta
  function produccion(D, c, eq) { const q = c.equipos[eq]; return (0.6 + q.experiencia / 250 + q.formacion / 400) * (1 - q.fatiga / 160); }
  function avanzarProyecto(D, C, c, id, v, delegado) {
    const p = c.proyectos[id]; if (!p || p.estado !== "activo") return;
    const def = defP(C, id); let f = def.fases[p.fase];
    p.progreso = r1(p.progreso + v);
    if (delegado) p.calidad = r1(lim(p.calidad - 0.3, 0, 100));   // delegar avanza solo, pero con menos cuidado
    while (p.estado === "activo" && p.progreso >= Math.max(10, f.trabajo + p.extra)) {
      p.progreso = r1(p.progreso - Math.max(10, f.trabajo + p.extra)); p.extra = 0;
      aplicar(D, C, c, f.efectos || []);
      mensaje(c, "info", { plantilla: "fase", p: id, f: f.id, prioridad: "baja", depto: def.depto });
      anotar(c, "fase", { p: id, f: f.id });
      if (def.campana === "documental" || id === "fotografias" || id === "digitalizacion") c.anioCont.gjLogros += def.depto === "grupo-joven" ? 1 : 0;
      if (p.fase >= def.fases.length - 1) {
        p.estado = "hecho"; p.fin = c.anio; p.progreso = 0; p.delegado = false;
        aplicar(D, C, c, def.beneficios, { factor: 0.6 + p.calidad / 125 });
        if (def.campana === "documental") c.documental.calidad = lim(c.documental.calidad + (p.calidad - 55) / 6, 0, 100);
        mensaje(c, "info", { plantilla: "hecho", p: id, prioridad: "media", depto: def.depto });
        anotar(c, "hecho", { p: id, calidad: Math.round(p.calidad) });
        revisarParados(D, C, c);
        return;
      }
      p.fase++; f = def.fases[p.fase];
      entrarFase(D, C, c, id);
    }
  }
  function impedimentoProyecto(D, C, c, id) {
    const p = c.proyectos[id]; if (!p) return "no-iniciado";
    if (p.estado === "hecho") return "hecho";
    if (p.estado === "bloqueado") return "requisito";
    if (p.estado === "sin-fondos") return "sin-fondos";
    if (c.etapa === "post") { if (c.acciones < 1) return "sin-acciones"; }
    else if (c.etapa === "semanas") { const e = c.temporada; if (e.pendientes.length) return "acontecimiento"; if (e.acciones < 1) return "sin-acciones"; }
    else return "fase";
    if (c.usosTurno["trabajar:" + id]) return "este-turno";
    return null;
  }
  function trabajarProyecto(D, C, c0, id) {
    const c = copia(c0), m = impedimentoProyecto(D, C, c, id);
    if (m) throw new Error("no se puede: " + m);
    const def = defP(C, id), p = c.proyectos[id], eq = def.fases[p.fase].equipo || def.depto, k = "trabajar:" + id;
    const sem = c.etapa === "semanas";
    if (sem) { c.temporada.acciones--; if (c.temporada.equipos[eq]) c.temporada.equipos[eq].carga = lim(c.temporada.equipos[eq].carga + 12, 0, 100); }
    else { c.acciones--; c.equipos[eq].fatiga = r1(lim(c.equipos[eq].fatiga + 7, 0, 100)); }
    c.usosTurno[k] = 1; const f = rendimiento(c, k); c.usos[k + "@" + c.reloj] = (c.usos[k + "@" + c.reloj] || 0) + 1;
    const v = r1(24 * produccion(D, c, eq) * f * (sem ? 0.7 : 1));
    p.calidad = r1(lim(p.calidad + (c.equipos[eq].experiencia + c.equipos[eq].formacion / 2 - 55) / 60, 0, 100));
    avanzarProyecto(D, C, c, id, v);
    anotar(c, "trabajo", { p: id, v: Math.round(v) });
    logros(D, C, c);
    return c;
  }
  function delegar(D, C, c0, id, si) {
    const c = copia(c0), p = c.proyectos[id];
    if (!p || p.estado === "hecho") throw new Error("proyecto no disponible");
    if (si && Object.values(c.proyectos).filter(x => x.delegado).length >= 2) throw new Error("limite-delegados");
    p.delegado = !!si; anotar(c, "delegar", { p: id, si: !!si });
    return c;
  }
  // Nivel de preparación del documental (0–100): etapas terminadas, fases, calidad y material del archivo
  function documental(C, c) {
    const docs = C.proyectos.filter(p => p.campana === "documental");
    let fases = 0, tot = 0;
    for (const d of docs) { tot += d.fases.length; const p = c.proyectos[d.id]; if (p) fases += p.estado === "hecho" ? d.fases.length : p.fase + p.progreso / Math.max(10, d.fases[p.fase].trabajo + p.extra); }
    const avance = fases / tot, a = c.archivo;
    const material = lim(a.entrevistas * 3 + a.audiovisual * 2 + a.fotos / 10 + a.documentos / 5, 0, 100);
    return { avance: Math.round(avance * 100), calidad: Math.round(c.documental.calidad), material: Math.round(material), nivel: Math.round(lim(avance * 70 + c.documental.calidad * 0.2 + material * 0.1, 0, 100)), terminado: !!c.banderas["documental-terminado"] };
  }

  // ---------- Cierre del año ----------
  function cierreAnual(D, C, c) {
    // Patrimonio: desgaste simulado del año (menos con buen almacenamiento, inventario y revisiones)
    for (const f of C.fichas) {
      if (f.especial) continue;
      const p = c.patrimonio[f.id];
      let k = 1; if (c.banderas["almacen-mejorado"]) k *= 0.65; if (c.banderas["espacio-cedido"]) k *= 0.9; if (c.banderas["inventario"]) k *= 0.85; if (p.revisada === c.anio) k *= 0.8; if (c.banderas["plan-humedad"]) k *= 0.9; if (c.almacen && c.almacen.descuidado) k *= 1.2;
      p.cond = r1(lim(p.cond - f.desgaste * k * (0.8 + azar(c) * 0.4), 0, 100));
    }
    // Hermandad (evolución simulada): depende de comunicación, convivencia, acogida y relevo; no es el objetivo
    const h = c.hermandad;
    const dc = (cuotaDe(c) - CUOTA_BASE) / CUOTA_BASE; const tasa = -0.05 - Math.max(0, dc) * 0.04 + Math.max(0, -dc) * 0.01 + c.ind.comunicacion / 3000 + c.ind.convivencia / 3500 + h.acogida / 4000 + c.gj.relevo / 6000 + (c.banderas["programa-acogida"] ? 0.006 : 0) + (c.banderas["plan-comunicacion"] ? 0.004 : 0);
    const altas = Math.max(0, Math.round(h.hermanos * (0.03 + Math.max(0, tasa)))), bajas = Math.max(0, Math.round(h.hermanos * (0.03 - Math.min(0, tasa))));
    h.altas = altas; h.bajas = bajas; h.hermanos = Math.max(50, h.hermanos + altas - bajas);
    h.voluntarios = Math.max(5, Math.round(h.voluntarios * 0.85 + altas * (0.25 + h.acogida / 300)));
    h.acogida = r1(lim(h.acogida - 6, 0, 100));
    // Equipos: algo de experiencia se pierde, la coordinación baja si no se cuida; bajas por cansancio
    for (const q of D.equipos) {
      const k = c.equipos[q.id];
      k.coordinacion = r1(lim(k.coordinacion - 4, 0, 100)); k.formacion = r1(lim(k.formacion - 3, 0, 100));
      if (q.llevadores) { const baja = Math.round(k.miembros * (0.05 + k.fatiga / 700 - c.ind.convivencia / 3000)); k.miembros = Math.max(30, k.miembros - Math.max(0, baja)); }
    }
    c.gj.relevo = r1(lim(c.gj.relevo - 8, 0, 100));
    // Comunicación y coordinación se pierden si no se trabajan (menos con plan de comunicación)
    c.ind.comunicacion = r1(lim(c.ind.comunicacion - (c.banderas["plan-comunicacion"] ? 3 : 7), 0, 100)); c.ind.coordinacion = r1(lim(c.ind.coordinacion - 6, 0, 100));
    // Economía: lo que sobra de los fondos de uso pasa en parte al año siguiente; la reserva se conserva
    const F = c.economia.fondos, sobra = F.funcionamiento + F.conservacion + F.formacion + F.proyectos;
    // Almacén: mantenimiento anual desde conservación; si no alcanza, queda descuidado (más desgaste del patrimonio)
    { const a = almacenEstado(c), m = ManagerAlmacen_.mantenimientoAnual(a); if (m > 0) { const pagado = Math.min(m, Math.max(0, c.economia.fondos.conservacion)); if (pagado) fondo(c, "conservacion", -pagado); c.almacen = { ...a, descuidado: pagado < m }; } }
    const bal = balanceAnual(D, C, c);
    const movA = (c.economia.movs || []).filter(m => m.a === c.anio && !["reasignacion", "inicial"].includes(m.c));
    c.economia.historial.push({ anio: c.anio, ingresos: Math.round(movA.reduce((s, m) => s + (m.v > 0 ? m.v : 0), 0)), gastos: Math.round(movA.reduce((s, m) => s + (m.v < 0 ? -m.v : 0), 0)), cuota: cuotaDe(c), presupuesto: c.economia.presupuesto, gastado: copia(c.economia.gastado), sobrante: Math.round(sobra), reserva: Math.round(F.reserva), reparto: copia(c.economia.reparto) });
    c.economia.remanente = Math.max(0, Math.min(Math.round(sobra * 0.3), Math.round(C.economia.base[c.dificultad] * 0.2)));
    // Registro persistente de temporada: una entrada por año (sustituye la anterior, nunca duplica). Campos sin dato en el estado = null.
    { const hist = c.economia.historial.find(h => h.anio === c.anio) || null, fotos = c.stats || [], prev = fotos.length >= 2 ? fotos[fotos.length - 2] : null, res = c.resultados.find(r => r.anio === c.anio) || null;
      const rel = c.culto && Array.isArray(c.culto.relaciones) ? c.culto.relaciones : null;
      const entrada = { anio: c.anio,
        cofrades: { inicial: prev ? prev.hermanos : null, final: c.hermandad.hermanos },
        ingresos: hist ? hist.ingresos : null, gastos: hist ? hist.gastos : null,
        tesoreria: { inicio: null, fin: Math.round(Object.values(c.economia.fondos).reduce((a, b) => a + (+b || 0), 0)) },
        patrimonio: fotos.length ? { media: fotos[fotos.length - 1].patrimonio, minimo: fotos[fotos.length - 1].patrimonioMin } : null,
        restauraciones: null, instalaciones: null, cultos: null,
        procesiones: res ? res.global : null, donaciones: null,
        relaciones: rel ? rel.length : null, prestigio: c.culto && typeof c.culto.prestigio === "number" ? c.culto.prestigio : null,
        confianza: rel && rel.length ? Math.round(rel.reduce((a, r) => a + r.confianza, 0) / rel.length) : null,
        objetivos: null, hitos: c.historial.filter(h => h.a === c.anio && h.tipo === "hecho").map(h => ({ r: h.r, id: h.id || null })).slice(0, 10) };
      c.temporadas = (c.temporadas || []).filter(t => t.anio !== c.anio).concat([entrada]).sort((a, b) => a.anio - b.anio);
    }
    F.funcionamiento = 0; F.conservacion = 0; F.formacion = 0; F.proyectos = Math.round(Math.max(0, F.proyectos) * 0.5);
    c.anuales.push(bal);
    c.stats.push(foto(D, C, c));
    mensaje(c, "info", { plantilla: "anual", prioridad: "media", depto: "secretaria", anio: c.anio });
    anotar(c, "balance", { global: bal.global, nivel: bal.nivel });
    c.etapa = "balance";
    logros(D, C, c);
  }
  // Fotografía del año para las estadísticas
  function foto(D, C, c) {
    const eqs = Object.values(c.equipos), pat = C.fichas.filter(f => !f.especial).map(f => c.patrimonio[f.id].cond);
    const res = c.resultados.find(r => r.anio === c.anio);
    return {
      anio: c.anio, hermanos: c.hermandad.hermanos, voluntarios: c.hermandad.voluntarios, gj: c.gj.miembros, relevo: Math.round(c.gj.relevo),
      experiencia: Math.round(media(eqs.map(q => q.experiencia))), fatiga: Math.round(media(eqs.map(q => q.fatiga))), patrimonio: Math.round(media(pat)), patrimonioMin: Math.round(Math.min(...pat)),
      gastado: Math.round(Object.values(c.economia.gastado).reduce((a, x) => a + x, 0)), proyectos: Object.values(c.proyectos).filter(p => p.estado === "hecho").length,
      documental: documental(C, c).nivel, archivo: c.archivo.documentos + c.archivo.fotos, digitalizado: Math.round(c.archivo.digitalizado),
      eventos: c.historial.filter(h => h.a === c.anio && (h.tipo === "respuesta" || h.tipo === "caduca")).length,
      procesion: res ? res.global : null, anual: c.anuales.length ? c.anuales[c.anuales.length - 1].global : null
    };
  }
  // Evaluación del año: diez apartados de gestión (nunca la devoción)
  function balanceAnual(D, C, c) {
    const res = c.resultados.find(r => r.anio === c.anio);
    const pat = C.fichas.filter(f => !f.especial).map(f => c.patrimonio[f.id].cond);
    const eqs = D.equipos.map(q => c.equipos[q.id]);
    const F = c.economia.fondos, pres = Math.max(1, c.economia.presupuesto);
    const negativo = FONDOS.some(f => F[f] < 0);
    const pr = C.proyectos.filter(p => p.limite.anio === c.anio || (c.proyectos[p.id] && c.proyectos[p.id].fin === c.anio));
    const due = C.proyectos.filter(p => p.limite.anio === c.anio && (c.proyectos[p.id] || p.campana));
    const doc = C.proyectos.find(p => p.campana === "documental" && p.limite.anio === c.anio);
    const docP = doc && c.proyectos[doc.id];
    const resp = c.anioCont.respuestas;
    const espRev = C.fichas.filter(f => f.especial).every(f => c.anio - c.patrimonio[f.id].prof < (f.revision || 2) + 1);
    const ind = {
      procesion: res ? res.global : 40,
      patrimonio: media(pat) * 0.9 + 10 - pat.filter(v => v < 35).length * 8 + (espRev ? 5 : -5),
      equipos: 100 - media(eqs.map(q => q.fatiga)) * 0.7 + media(eqs.map(q => q.experiencia)) * 0.2 + media(eqs.map(q => q.coordinacion)) * 0.15 - D.equipos.filter(q => q.llevadores && c.equipos[q.id].miembros < q.minimo).length * 10 - 25,
      recursos: negativo ? 25 : 100 - Math.abs(F.reserva / pres - 0.15) * 120 - Math.max(0, (F.funcionamiento + F.conservacion + F.formacion) / pres - 0.3) * 120,
      // Proyectos: cumplir los plazos comprometidos y avanzar de verdad (fases terminadas en el año)
      proyectos: (due.length ? media(due.map(p => { const x = c.proyectos[p.id]; return !x ? 10 : x.estado === "hecho" ? (x.retrasado ? 60 : 85) + x.calidad * 0.15 : 25 + 50 * (x.fase / p.fases.length); })) : 50 + Math.min(40, pr.filter(p => c.proyectos[p.id] && c.proyectos[p.id].estado === "hecho").length * 15)) * 0.6 + Math.min(100, c.historial.filter(h => h.tipo === "fase" && h.a === c.anio).length * 10) * 0.4,
      documental: !doc ? 60 : !docP ? 10 : docP.estado === "hecho" ? (docP.retrasado ? 60 : 78) + c.documental.calidad * 0.22 : 20 + 45 * (docP.fase / doc.fases.length),
      archivo: c.archivo.digitalizado * 0.5 + Math.min(30, c.anioCont.documentos * 2) + c.ind.memoria * 0.25,
      hermandad: c.ind.convivencia * 0.45 + c.hermandad.acogida * 0.3 + Math.min(25, c.hermandad.voluntarios / 2),
      grupoJoven: c.gj.relevo * 0.65 + Math.min(1, c.gj.miembros / 17) * 20 + Math.min(15, c.anioCont.gjLogros * 5),
      imprevistos: resp.length ? media(resp) * 50 : 60
    };
    for (const k of Object.keys(ind)) ind[k] = Math.round(lim(ind[k], 0, 100));
    const peso = { procesion: 1.4, patrimonio: 1.2, equipos: 1, recursos: 0.7, proyectos: 0.9, documental: 0.7, archivo: 0.6, hermandad: 0.7, grupoJoven: 0.6, imprevistos: 0.8 };
    let global = Object.entries(ind).reduce((a, [k, v]) => a + v * peso[k], 0) / Object.values(peso).reduce((a, x) => a + x, 0);
    if (res && res.imprudente) global = Math.min(global, 50);
    global = Math.round(global);
    const nivel = global >= 85 ? "ejemplar" : global >= 72 ? "muy-buena" : global >= 58 ? "buena" : global >= 42 ? "mejorable" : "dificil";
    return { anio: c.anio, ind, global, nivel, objetivos: objetivos(D, C, c, ind) };
  }
  function objetivos(D, C, c, ind) {
    const res = c.resultados.find(r => r.anio === c.anio), F = c.economia.fondos, pres = Math.max(1, c.economia.presupuesto);
    const pat = C.fichas.filter(f => !f.especial).map(f => c.patrimonio[f.id].cond);
    const pri = {
      procesion: !!res && res.global >= 58 && !res.imprudente,
      patrimonio: media(pat) >= 60 && Math.min(...pat) >= 35,
      equipos: Object.values(c.equipos).every(q => q.fatiga <= 70),
      recursos: !FONDOS.some(f => F[f] < 0) && F.reserva / pres >= 0.05 && F.reserva / pres <= 0.3,
      proyectos: C.proyectos.filter(p => p.limite.anio === c.anio && c.proyectos[p.id]).every(p => c.proyectos[p.id].estado === "hecho" && !c.proyectos[p.id].retrasado)
    };
    const sec = {};
    for (const id of c.objetivos.secundarios || []) {
      const o = C.objetivos_secundarios.find(x => x.id === id), r = o.regla;
      sec[id] = r.t === "archivo" ? c.anioCont[r.campo] >= r.v : r.t === "usos" ? (c.anioCont[r.id] || 0) >= r.v : r.t === "ind" ? c.ind[r.id] >= r.v : r.t === "gj-logros" ? c.anioCont.gjLogros >= r.v : r.t === "bandera-anio" ? (c.banderasAnio[r.id] || 0) >= r.v : false;
    }
    return { principales: pri, secundarios: sec };
  }

  // ---------- Aniversario (2031) y memoria final ----------
  function actosDisponibles(D, C, c) { return C.actos_aniversario.filter(a => cumple(D, C, c, a.requiere)); }
  function capacidad(c) { return Math.round(14 + c.hermandad.voluntarios * 0.35 + c.gj.miembros * 0.5 - fatigaMedia(c) * 0.15); }
  function recursosAniversario(c) { const F = c.economia.fondos; return Math.round(Math.max(0, F.funcionamiento) + Math.max(0, F.reserva) + Math.max(0, F.proyectos) + Math.max(0, c.temporada ? c.temporada.recursos : 0)); }
  function celebrarAniversario(D, C, c0, ids) {
    const c = copia(c0);
    if (c.etapa !== "aniversario") throw new Error("no es el momento del aniversario");
    const disp = actosDisponibles(D, C, c).map(a => a.id);
    if (!Array.isArray(ids) || !ids.length || ids.some(id => !disp.includes(id)) || new Set(ids).size !== ids.length) throw new Error("actos no válidos");
    const actos = ids.map(id => C.actos_aniversario.find(a => a.id === id));
    const coste = actos.reduce((a, x) => a + x.coste, 0), vol = actos.reduce((a, x) => a + x.voluntarios, 0);
    if (coste > recursosAniversario(c)) throw new Error("sin-fondos");
    const cap = capacidad(c), prog = !!c.banderas["programa-aniversario"], calP = c.proyectos.aniversario ? c.proyectos.aniversario.calidad : 40;
    const calidadDe = id => id === "estreno" ? c.documental.calidad : id === "exposicion" && c.proyectos.exposicion ? c.proyectos.exposicion.calidad : id === "libro" && c.proyectos.libro ? c.proyectos.libro.calidad : id === "archivo" ? c.archivo.digitalizado : 60;
    let q = (prog ? 26 + calP * 0.1 : 8) + actos.reduce((a, x) => a + x.valor * (0.6 + calidadDe(x.id) / 250), 0);
    const exceso = Math.max(0, vol - cap);
    q -= exceso * 1.5;
    c.aniversario = { actos: ids, calidad: Math.round(lim(q, 0, 100)), capacidad: cap, voluntarios: vol, coste, exceso, programa: prog };
    let resto = coste; for (const f of ["reserva", "funcionamiento", "proyectos"]) { const u = Math.min(resto, Math.max(0, c.economia.fondos[f])); c.economia.fondos[f] -= u; resto -= u; }
    anotar(c, "aniversario", { actos: ids, calidad: c.aniversario.calidad });
    c.final = memoria(D, C, c);
    c.etapa = "fin";
    logros(D, C, c);
    return c;
  }
  function memoria(D, C, c) {
    const anual = c.anuales.map(a => a.global), proc = c.resultados.map(r => r.global);
    const doc = documental(C, c);
    const pat = C.fichas.filter(f => !f.especial).map(f => c.patrimonio[f.id].cond);
    const legado = {
      documental: doc.nivel, aniversario: c.aniversario ? c.aniversario.calidad : 0, patrimonio: Math.round(media(pat)),
      relevo: Math.round(c.gj.relevo), archivo: Math.round(lim(c.archivo.digitalizado * 0.6 + Math.min(40, (c.archivo.documentos + c.archivo.fotos / 4) / 3), 0, 100)),
      proyectos: Math.round(Object.values(c.proyectos).filter(p => p.estado === "hecho").length / C.proyectos.length * 100)
    };
    const leg = media(Object.values(legado));
    const prudencia = c.resultados.some(r => r.imprudente);
    let global = Math.round(media(anual.length ? anual : [50]) * 0.55 + media(proc) * 0.1 + leg * 0.35);
    if (prudencia) global = Math.min(global, 60);
    const nivel = global >= 85 ? "ejemplar" : global >= 72 ? "muy-buena" : global >= 58 ? "buena" : global >= 42 ? "mejorable" : "dificil";
    const reco = [];
    if (legado.documental < 60) reco.push("documental"); if (legado.patrimonio < 60) reco.push("patrimonio"); if (legado.relevo < 50) reco.push("relevo");
    if (legado.archivo < 50) reco.push("archivo"); if (c.stats.some(s => s.fatiga > 55)) reco.push("descansos"); if (prudencia) reco.unshift("prudencia");
    if (c.resultados.some(r => r.responsable)) reco.push("bien-suspender");
    const claves = c.historial.filter(h => (h.tipo === "respuesta" && h.imp) || h.tipo === "hecho" || (h.tipo === "jueves" && (h.resp || h.imp))).slice(-14);
    return { global, nivel, legado, anual, procesion: proc, documental: doc, hermanos: { inicio: C.hermandad.hermanos, fin: c.hermandad.hermanos }, prudencia, recomendaciones: reco.slice(0, 5), claves };
  }

  // ---------- Logros ----------
  function logros(D, C, c) {
    if (c.modo !== "carrera") return;
    for (const l of C.logros) {
      if (c.logros.includes(l.id)) continue;
      const r = l.regla, pat = C.fichas.filter(f => !f.especial).map(f => c.patrimonio[f.id].cond);
      const ok = {
        temporadas: () => c.resultados.length >= r.v, final: () => c.etapa === "fin", responsable: () => c.resultados.some(x => x.responsable || x.corto || x.regreso),
        "patrimonio-min": () => c.etapa === "balance" && Math.min(...pat) >= r.v, "archivo-total": () => c.archivo.documentos >= r.documentos && c.archivo.fotos >= r.fotos,
        "equipos-coord": () => Object.values(c.equipos).every(q => q.coordinacion >= r.v), gj: () => c.gj[r.campo] >= r.v, nivel: () => c.resultados.some(x => x.nivel === r.v),
        sostenible: () => { const a = c.stats.slice(-r.v); return a.length >= r.v && a.every(s => s.fatiga <= 55) && c.economia.historial.slice(-r.v).every(h => h.reserva >= 0); },
        "proyecto-alguno": () => r.ids.some(id => c.proyectos[id] && c.proyectos[id].estado === "hecho"), documental: () => !!c.banderas["documental-terminado"],
        aniversario: () => !!c.aniversario && c.aniversario.calidad >= r.v
      }[r.t];
      if (ok && ok()) { c.logros.push(l.id); mensaje(c, "info", { plantilla: "logro", id: l.id, prioridad: "baja", depto: "asistente" }); anotar(c, "logro", { id: l.id }); }
    }
  }

  // ---------- Asistente de gestión (reglas, sin servicios externos) ----------
  function asistente(D, C, c) {
    const out = [], dif = dific(D, c), add = (nivel, clave, x) => out.push(Object.assign({ nivel, clave }, x));
    const e = c.temporada;
    if (c.etapa === "semanas" && e) {
      for (const q of D.equipos) { const s = e.equipos[q.id]; if (s.carga >= 75) add("critico", "agotado", { eq: q.id, accion: { tipo: "temporada", id: "descanso", obj: q.id } }); }
      for (const t of M.tareas(dA(D, C, c), e)) if (!t.hecha && !t.vencida && t.limite - e.semana <= 1) add("aviso", "tarea", { tarea: t.id, semanas: t.limite - e.semana });
      if (e.semana >= 9 && media(Object.values(e.tramos)) < 55) add("aviso", "recorrido", { accion: { tipo: "temporada", id: "revisar-recorrido", obj: null } });
      if (e.semana >= 8 && !e.banderas["plan-lluvia"]) add(e.semana >= 10 ? "aviso" : "consejo", "lluvia", { accion: { tipo: "temporada", id: "plan-lluvia", obj: null } });
    }
    if (c.etapa === "post") {
      for (const q of D.equipos) if (c.equipos[q.id].fatiga >= 65) add("critico", "fatiga", { eq: q.id, accion: { tipo: "carrera", id: "descanso", obj: q.id } });
      for (const f of C.fichas) { const p = c.patrimonio[f.id]; if (f.especial) { if (c.anio - p.prof >= (f.revision || 2)) add("consejo", "revision-especial", { id: f.id }); continue; } if (p.cond < 40) add("critico", "conservar", { id: f.id, cond: Math.round(p.cond), accion: { tipo: "carrera", id: "conservacion", obj: f.id } }); else if (c.anio - p.ultima >= f.revision) add("consejo", "revisar", { id: f.id, accion: { tipo: "carrera", id: "revision", obj: f.id } }); }
      if (c.modo === "carrera" && !Object.values(c.proyectos).some(p => p.estado === "activo") && c.anio <= 2030) add("aviso", "sin-proyectos", {});
      const doc = C.proyectos.find(p => p.campana === "documental" && p.desde.anio === c.anio);
      if (doc && !c.proyectos[doc.id] && puedeIniciar(D, C, c, doc.id) == null && c.turno >= 1) add("critico", "documental", { p: doc.id });
    }
    for (const [id, p] of Object.entries(c.proyectos)) {
      const def = defP(C, id);
      if (p.estado === "sin-fondos") add("critico", "proyecto-fondos", { p: id, coste: def.fases[p.fase].coste });
      if (p.estado === "bloqueado") add("aviso", "proyecto-bloqueado", { p: id });
      if (p.estado === "activo" && !p.retrasado && def.limite.anio === c.anio && posicion(C, c) >= c.anio * 100 + 60 && p.fase < def.fases.length - 1) add("aviso", "proyecto-retraso", { p: id });
    }
    if (c.modo === "carrera" && c.anio >= 2030 && !c.proyectos.aniversario && puedeIniciar(D, C, c, "aniversario") == null) add("critico", "aniversario", {});
    // Requisitos que hay que preparar con un año de antelación (p. ej., la historia de los tronos para el documental de 2029)
    if (c.modo === "carrera") for (const p of C.proyectos.filter(p => p.campana && p.desde.anio >= c.anio && p.desde.anio <= c.anio + 1)) for (const f of p.fases) for (const r of f.requiere || []) {
      if (r.t !== "bandera" || r.valor === false || c.banderas[r.id]) continue;
      const fuente = C.proyectos.find(q => (q.beneficios || []).some(b => b.t === "bandera" && b.id === r.id));
      if (fuente && (!c.proyectos[fuente.id] || c.proyectos[fuente.id].estado !== "hecho")) add(c.proyectos[fuente.id] ? "consejo" : "aviso", "prerrequisito", { p: fuente.id, para: p.id });
    }
    // Cuanto más alta la dificultad, menos interviene
    const nivelMin = dif.id === "principiante" ? 0 : dif.id === "experimentado" ? 1 : 2, orden = { consejo: 0, aviso: 1, critico: 2 };
    return out.filter(x => orden[x.nivel] >= nivelMin).sort((a, b) => orden[b.nivel] - orden[a.nivel]).slice(0, 8).map(x => dif.ayudas ? x : Object.assign({}, x, { accion: undefined }));
  }

  // ---------- Guardar, exportar, importar y migrar ----------
  const LIM = 700000;
  // ---------- Dimensión religiosa y procesional (ManagerCulto conectado a la partida) ----------
  // Estado en c.culto (se guarda, exporta e importa con la partida). Los costes salen por fondo(): el libro los registra.
  // La caja de culto es el fondo de funcionamiento (o los recursos de la temporada en semanas); las acciones son c.acciones.
  const CULTO_ETAPAS = ["semanas", "post"];
  const CULTO_CLAVES = ["anio", "revision", "semilla", "actos", "procesiones", "extraordinarias", "eventosImportantes", "relaciones", "historial", "prestigio"];
  const potCulto = c => (c.etapa === "semanas" && c.temporada ? c.temporada.recursos : c.economia.fondos.funcionamiento);
  const accionesCulto = c => (c.etapa === "semanas" && c.temporada ? c.temporada.acciones : c.acciones);
  function cultoEstado(c) {
    const CU = global.ManagerCulto;
    if (!c.culto) return CU.crearEstado({ anio: c.anio, caja: 0, acciones: 0, hermanos: 1, prestigio: 40, semilla: c.rng % 100000 });
    if (c.culto.anio === c.anio) return c.culto;
    // Cambio de año: se conservan relaciones, prestigio, historial y acontecimientos; se reinician actos y procesiones.
    const v = c.culto;
    return { ...CU.crearEstado({ anio: c.anio, caja: 0, acciones: 0, hermanos: 1, prestigio: v.prestigio, semilla: v.semilla }), relaciones: v.relaciones, historial: v.historial, extraordinarias: v.extraordinarias, eventosImportantes: v.eventosImportantes, revision: v.revision };
  }
  const CULTO_ACCIONES = {
    programar: (CU, a) => CU.programarActo(a.sub, { actoId: a.id, fecha: a.fecha, simulado: !!a.simulado }),
    celebrar: (CU, a) => CU.ejecutarActo(a.sub, { actoId: a.id, fecha: a.fecha }),
    invitar: (CU, a) => CU.invitar(a.sub, a.id),
    representar: (CU, a) => CU.representar(a.sub, a.id),
    colaborar: (CU, a) => CU.colaborar(a.sub, a.id, a.acto),
    decidir: (CU, a) => CU.decidir(a.sub, a.id, a.decision),
    acontecimiento: (CU, a) => CU.registrarAcontecimiento(a.sub, a.evento),
    solicitarExtra: (CU, a) => CU.solicitarExtraordinaria(a.sub, a.evento),
    preparar: (CU, a) => CU.prepararProcesion(a.sub, a.datos),
    ejecutarProcesion: (CU, a) => CU.ejecutarProcesion(a.sub),
    evaluarProcesion: (CU, a) => CU.evaluarProcesion(a.sub)
  };
  // Operación única de culto: valida con ManagerCulto, cobra por fondo() y descuenta acciones. Lanza el código si se rechaza.
  function cultoAccion(D, C, c0, tipo, a) {
    const c = copia(c0);
    if (!CULTO_ETAPAS.includes(c.etapa)) throw new Error("fuera_de_etapa");
    if (!CULTO_ACCIONES[tipo]) throw new Error("carga_invalida");
    const cu = copia(cultoEstado(c)), caja0 = potCulto(c), enSem = c.etapa === "semanas" && !!c.temporada;
    const sub = { ...cu, caja: caja0, acciones: accionesCulto(c), hermanos: c.hermandad.hermanos };
    const r = CULTO_ACCIONES[tipo](global.ManagerCulto, { ...(a || {}), sub });
    if (!r || !r.ok) throw new Error(r ? r.codigo : "carga_invalida");
    const n = r.estado, delta = Math.round((n.caja - caja0) * 10) / 10;
    if (delta) fondo(c, "funcionamiento", delta);
    if (enSem) c.temporada.acciones = n.acciones; else c.acciones = n.acciones;
    const { caja, acciones, hermanos, ...resto } = n;
    c.culto = resto;
    return c;
  }
  function validarEstado(D, C, x) {
    const mal = m => { throw new Error(m); };
    const num = (v, a, b, n) => { if (typeof v !== "number" || !isFinite(v) || v < a || v > b) mal(`valor fuera de rango: ${n}`); };
    const obj = v => v && typeof v === "object" && !Array.isArray(v);
    const claves = (o, lista, n) => { if (!obj(o)) mal(n); for (const k of Object.keys(o)) if (!lista.includes(k)) mal(`${n}: campo inesperado`); };
    if (!obj(x) || x.v !== VERSION) mal("no es una partida de la versión 2");
    if (x.culto !== undefined) { claves(x.culto, CULTO_CLAVES, "culto"); if (typeof x.culto.anio !== "number" || typeof x.culto.prestigio !== "number" || x.culto.prestigio < 0 || x.culto.prestigio > 100) mal("culto: valores"); for (const k of ["actos", "procesiones", "extraordinarias", "eventosImportantes", "relaciones", "historial"]) if (!Array.isArray(x.culto[k])) mal("culto: " + k); }
    if (x.almacen !== undefined) { const e = ManagerAlmacen_.validar(x.almacen); if (e) mal(e); }
    claves(x, ["v", "modo", "dificultad", "semilla", "rng", "escenario", "anio", "etapa", "turno", "reloj", "acciones", "economia", "hermandad", "equipos", "patrimonio", "archivo", "gj", "ind", "proyectos", "documental", "bandeja", "nMsg", "programados", "vistos", "vistosAnio", "banderas", "banderasAnio", "usos", "usosTurno", "mods", "pendTemporada", "temporada", "resultados", "anuales", "stats", "historial", "logros", "objetivos", "anioCont", "aniversario", "final", "culto", "almacen", "temporadas"], "partida");
    if (x.temporadas !== undefined) { if (!Array.isArray(x.temporadas) || x.temporadas.length > 40) mal("temporadas: formato no válido"); const años = x.temporadas.map(t => { if (!obj(t) || !Number.isInteger(t.anio)) mal("temporadas: entrada no válida"); return t.anio; }); if (new Set(años).size !== años.length) mal("temporadas: duplicadas"); }
    if (!["carrera", "temporada"].includes(x.modo)) mal("modo");
    if (!D.dificultades.some(f => f.id === x.dificultad)) mal("dificultad");
    if (!C.escenarios.some(s => s.id === x.escenario)) mal("escenario");
    num(x.semilla, 0, 4294967295, "semilla"); num(x.rng, 0, 4294967295, "rng"); if (!ANIOS.includes(x.anio)) mal("año");
    if (!["plan", "semanas", "jueves", "informe", "post", "balance", "aniversario", "fin"].includes(x.etapa)) mal("etapa");
    num(x.turno, 0, 5, "turno"); num(x.reloj, 0, 400, "reloj"); num(x.acciones, 0, 10, "acciones"); num(x.nMsg, 0, 100000, "mensajes");
    claves(x.economia, ["fondos", "presupuesto", "cuota", "modelo", "porRepartir", "movs", "inventario", "pedidos", "reparto", "remanente", "gastado", "historial"], "economía");
    if (x.economia.modelo !== undefined && x.economia.modelo !== "v2") mal("modelo de economía");
    if (x.economia.porRepartir !== undefined) num(x.economia.porRepartir, 0, 100000, "porRepartir");
    claves(x.economia.fondos, FONDOS, "fondos"); for (const f of FONDOS) num(x.economia.fondos[f], -2000, 100000, "fondo");
    claves(x.economia.gastado, FONDOS, "gastado"); for (const f of FONDOS) num(x.economia.gastado[f], 0, 100000, "gastado");
    claves(x.economia.reparto, FONDOS, "reparto"); for (const f of FONDOS) num(x.economia.reparto[f], 0, 100, "reparto");
    num(x.economia.presupuesto, 0, 100000, "presupuesto"); num(x.economia.remanente, 0, 100000, "remanente");
    if (x.economia.cuota != null && !(x.economia.modelo === "v2" ? cuotaValidaV2(x.economia.cuota) : CUOTAS.includes(x.economia.cuota))) mal("cuota");
    if (x.economia.inventario != null && (!Array.isArray(x.economia.inventario) || x.economia.inventario.length > 60 || x.economia.inventario.some(id => !tiendaItem(id)))) mal("inventario");
    if (x.economia.pedidos != null && (!Array.isArray(x.economia.pedidos) || x.economia.pedidos.length > 30 || x.economia.pedidos.some(pd => typeof pd !== "object" || pd === null || !tiendaItem(pd.id) || !(tiendaItem(pd.id).plazo > 0) || !Number.isInteger(pd.restan) || pd.restan < 0 || pd.restan > 12))) mal("pedidos");
    if (x.economia.movs != null) { if (!Array.isArray(x.economia.movs) || x.economia.movs.length > 400) mal("movimientos"); for (const m of x.economia.movs) { claves(m, ["a", "r", "f", "c", "v"], "movimiento"); if (!ANIOS.includes(m.a) || ![...FONDOS, "presupuesto"].includes(m.f) || typeof m.c !== "string" || m.c.length > 20) mal("movimiento"); num(m.r, 0, 100000, "paso"); num(m.v, -100000, 100000, "cantidad"); } }
    if (!Array.isArray(x.economia.historial) || x.economia.historial.length > 6 || JSON.stringify(x.economia.historial).length > 6000) mal("historial económico");
    claves(x.hermandad, ["hermanos", "voluntarios", "acogida", "altas", "bajas"], "hermandad"); for (const [k, v] of Object.entries(x.hermandad)) num(v, 0, 100000, k);
    claves(x.equipos, D.equipos.map(q => q.id), "equipos"); if (Object.keys(x.equipos).length !== D.equipos.length) mal("equipos");
    for (const q of Object.values(x.equipos)) { claves(q, CAMPOS_EQ, "equipo"); for (const k of CAMPOS_EQ) num(q[k], 0, k === "miembros" ? 500 : 100, k); }
    claves(x.patrimonio, C.fichas.map(f => f.id), "patrimonio");
    for (const [id, p] of Object.entries(x.patrimonio)) { claves(p, ["cond", "ultima", "prof", "revisada"], "pieza"); if (p.cond != null) num(p.cond, 0, 100, id); for (const k of ["ultima", "prof", "revisada"]) if (p[k] != null) num(p[k], 2020, 2031, k); }
    claves(x.archivo, ARCHIVO, "archivo"); for (const k of ARCHIVO) num(x.archivo[k], 0, 100000, k);
    claves(x.gj, ["miembros", "relevo", "logros"], "Grupo Joven"); num(x.gj.miembros, 0, 500, "miembros"); num(x.gj.relevo, 0, 100, "relevo"); num(x.gj.logros, 0, 1000, "logros");
    claves(x.ind, IND, "indicadores"); for (const k of IND) num(x.ind[k], 0, 100, k);
    const prIds = new Set(C.proyectos.map(p => p.id));
    if (!obj(x.proyectos)) mal("proyectos");
    for (const [id, p] of Object.entries(x.proyectos)) { if (!prIds.has(id)) mal("proyecto desconocido"); claves(p, ["estado", "fase", "progreso", "calidad", "extra", "delegado", "inicio", "pagada", "retrasado", "fin"], "proyecto"); if (!["activo", "bloqueado", "sin-fondos", "hecho"].includes(p.estado)) mal("estado de proyecto"); num(p.fase, 0, defP(C, id).fases.length - 1, "fase"); num(p.progreso, 0, 1000, "progreso"); num(p.calidad, 0, 100, "calidad"); num(p.extra, -200, 200, "extra"); num(p.pagada, -1, 10, "pagada"); if (typeof p.delegado !== "boolean" || typeof p.retrasado !== "boolean") mal("proyecto"); }
    claves(x.documental, ["calidad"], "documental"); num(x.documental.calidad, 0, 100, "documental");
    const evIds = new Set(C.eventos_carrera.map(e => e.id));
    if (!Array.isArray(x.bandeja) || x.bandeja.length > 200) mal("bandeja");
    for (const m of x.bandeja) { claves(m, ["n", "tipo", "anio", "reloj", "estado", "ev", "vence", "prioridad", "depto", "cat", "op", "plantilla", "p", "f", "id", "cond", "anio"], "mensaje"); if (!["decision", "info"].includes(m.tipo) || !["nuevo", "visto", "leido", "resuelto", "caducado"].includes(m.estado)) mal("mensaje"); if (m.ev != null && !evIds.has(m.ev)) mal("mensaje: acontecimiento desconocido"); if (m.p != null && !prIds.has(m.p)) mal("mensaje: proyecto"); for (const k of ["plantilla", "f", "id", "depto", "cat", "prioridad"]) if (m[k] != null && !ID.test(m[k])) mal("mensaje: texto"); for (const k of ["n", "reloj", "vence", "op", "cond", "anio"]) if (m[k] != null) num(m[k], -1, 100000, "mensaje"); }
    if (!Array.isArray(x.programados) || x.programados.some(p => !obj(p) || !evIds.has(p.id) || typeof p.reloj !== "number")) mal("programados");
    for (const k of ["vistos", "vistosAnio"]) if (!Array.isArray(x[k]) || x[k].some(id => !evIds.has(id))) mal(k);
    for (const k of ["banderas"]) if (!obj(x[k]) || Object.entries(x[k]).some(([a, v]) => !ID.test(a) || typeof v !== "boolean")) mal(k);
    if (!obj(x.banderasAnio) || Object.entries(x.banderasAnio).some(([a, v]) => !ID.test(a) || typeof v !== "number")) mal("banderas del año");
    for (const k of ["usos", "usosTurno"]) if (!obj(x[k]) || Object.entries(x[k]).some(([a, v]) => !/^[a-z0-9:@#-]{1,80}$/.test(a) || typeof v !== "number" || v < 0 || v > 500)) mal(k);
    claves(x.mods, ["lluvia", "presupuesto", "lluviaAnio"], "modificadores"); num(x.mods.lluvia, -0.3, 0.3, "lluvia"); num(x.mods.presupuesto, 0.5, 1.5, "presupuesto"); num(x.mods.lluviaAnio, -0.3, 0.3, "lluvia");
    if (!Array.isArray(x.pendTemporada) || x.pendTemporada.length > 60) mal("pendientes");
    try { M.validarDatos(Object.assign({}, D, { eventos: [{ id: "comprobar-efectos", titulo: { es: "a", gl: "a" }, texto: { es: "a", gl: "a" }, peso: 1, opciones: [{ texto: { es: "a", gl: "a" }, resultado: { es: "a", gl: "a" }, efectos: x.pendTemporada, respuesta: 1 }, { texto: { es: "b", gl: "b" }, resultado: { es: "b", gl: "b" }, efectos: [], respuesta: 1 }] }] })).filter(m => m.includes("comprobar-efectos")).forEach(m => mal("efectos pendientes: " + m)); } catch (err) { mal(err.message); }
    if (x.temporada != null) M.validarPartida(K.datosAnio(D, C, x.anio), x.temporada);
    if (["semanas", "jueves", "informe"].includes(x.etapa) && !x.temporada) mal("falta la temporada");
    for (const k of ["resultados", "anuales", "stats"]) if (!Array.isArray(x[k]) || x[k].length > 6 || JSON.stringify(x[k]).length > 30000) mal(k);
    if (!Array.isArray(x.historial) || x.historial.length > 700 || x.historial.some(h => !obj(h) || !/^[a-z-]{2,20}$/.test(h.tipo) || JSON.stringify(h).length > 500)) mal("historial");
    if (!Array.isArray(x.logros) || x.logros.some(id => !C.logros.some(l => l.id === id))) mal("logros");
    if (!obj(x.objetivos) || !Array.isArray(x.objetivos.secundarios) || x.objetivos.secundarios.some(id => !C.objetivos_secundarios.some(o => o.id === id))) mal("objetivos");
    if (!obj(x.anioCont) || JSON.stringify(x.anioCont).length > 4000) mal("contadores");
    if (x.aniversario != null && (!obj(x.aniversario) || JSON.stringify(x.aniversario).length > 3000)) mal("aniversario");
    return true;
  }
  function exportar(c) { return JSON.stringify({ juego: "cofradia-manager", version: VERSION, guardada: new Date().toISOString().slice(0, 10), carrera: c }); }
  // Recalcula lo derivado (informes, memoria): nunca se muestra texto que venga del archivo
  function rehacer(D, C, c) {
    if (c.temporada && c.temporada.fase === "fin") c.temporada.informe = M.evaluar(K.datosAnio(D, C, c.anio), c.temporada);
    if (c.etapa === "fin" && c.modo === "carrera" && c.aniversario && Array.isArray(c.aniversario.actos)) c.final = memoria(D, C, c);
    return c;
  }
  // Partida de la versión 1.0: se convierte en una temporada independiente de 2027, sin perder nada
  function migrarV1(D, C, partida) {
    M.validarPartida(D, partida);
    const c = nuevaCarrera(D, C, { dificultad: partida.dificultad, semilla: partida.semilla, modo: "temporada", anio: 2027 });
    c.temporada = copia(partida);
    c.etapa = partida.fase === "semana" ? "semanas" : partida.fase === "jueves" ? "jueves" : "informe";
    if (partida.fase === "fin") { c.temporada.informe = M.evaluar(D, c.temporada); c.resultados = []; cerrarTemporada(D, C, c); }
    c.historial = [{ r: 0, a: 2027, tipo: "migrada" }];
    return c;
  }
  function importar(D, C, texto) {
    if (typeof texto !== "string" || texto.length > LIM) throw new Error("archivo demasiado grande o vacío");
    let x; try { x = JSON.parse(texto); } catch (err) { throw new Error("no es un archivo JSON válido"); }
    if (!x || typeof x !== "object" || Array.isArray(x) || x.juego !== "cofradia-manager") throw new Error("no es una partida de Cofradía Manager");
    if (x.guardada != null && (typeof x.guardada !== "string" || x.guardada.length > 40)) throw new Error("fecha de guardado no válida");
    if (x.version == null && "partida" in x) {
      for (const k of Object.keys(x)) if (!["juego", "guardada", "partida"].includes(k)) throw new Error("el archivo tiene datos que no son de una partida");
      return { carrera: migrarV1(D, C, x.partida), migrada: true };
    }
    for (const k of Object.keys(x)) if (!["juego", "version", "guardada", "carrera"].includes(k)) throw new Error("el archivo tiene datos que no son de una partida");
    if (x.version !== VERSION) throw new Error("versión de partida no compatible");
    validarEstado(D, C, x.carrera);
    return { carrera: rehacer(D, C, copia(x.carrera)), migrada: false };
  }

  global.ManagerCarrera = Object.freeze({
    VERSION, ANIOS, FONDOS, validarCarrera, nuevaCarrera, presupuesto, planificar, tienda: TIENDA, tiendaCategorias: TIENDA_CATEGORIAS, requisitoCompra, pedidosActivos, comprar, accionTemporada, resolverTemporada, moverCortejo, grupoJoven, aplazarPropuesta,
    terminarSemana, faseJueves, decidirJueves, continuar, accionesCarrera, impedimentoCarrera, hacerCarrera, reasignar, terminarTurno, responder, leer,
    puedeIniciar, iniciarProyecto, trabajarProyecto, impedimentoProyecto, delegar, documental, produccion, asistente, actosDisponibles, capacidad, recursosAniversario,
    celebrarAniversario, balanceAnual, memoria, exportar, importar, validarEstado, cultoAccion, cultoEstado, almacenAccion, almacenEstado, migrarV1, turnoId, posicion, datos: dA, cumple, disponible, fatigaMedia
  });
})(typeof window !== "undefined" ? window : globalThis);
