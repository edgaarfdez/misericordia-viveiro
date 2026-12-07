/* Motor de preguntas de los juegos de la Cofradía (reutilizable: Trivial, reto diario y futuros juegos).
 *
 * Sin dependencias ni acceso al DOM: valida el banco, elige preguntas sin repetir, reparte categorías y
 * dificultades, baraja las respuestas con la correcta repartida por igual entre las cuatro posiciones y
 * calcula puntuaciones. Todo el azar sale de un generador con semilla, así que una partida se puede
 * reproducir (pruebas, reto diario igual para todos sin servidor).
 *
 * Se carga como script clásico (la CSP de la web solo admite scripts en línea autorizados por su huella)
 * y deja un único objeto global: MotorPreguntas. Las pruebas lo cargan en node (scripts/pruebas_juegos.mjs).
 * Esquema del banco: docs/juegos/esquema-preguntas.json · Manual: docs/juegos/manual-preguntas.md
 */
(function (global) {
  "use strict";

  const IDIOMAS = ["es", "gl"];
  const LIMITES = { enunciado: 240, respuesta: 110, explicacion: 700, fuente: 240 };
  // Solo texto plano: nada que un navegador pudiera interpretar como etiqueta, entidad o dirección ejecutable
  const PELIGROSO = /[<>]|&[#a-z0-9]+;|javascript:|data:|\u0000/i;
  const ID = /^[a-z][a-z0-9-]{1,39}$/;
  const ENLACE = /^(la-cofradia|historia|documentacion|procesion|hermandad|galeria|contacto|noticias\/archivo(\/\d{4})?)\/(#[a-z0-9-]+)?$/;
  const ESTADOS = ["verificada", "revisar", "borrador", "prueba"];

  // ---------- Utilidades ----------
  const normalizar = s => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

  // Generador pseudoaleatorio con semilla (mulberry32) y semilla a partir de un texto (cyrb53 recortado)
  function semilla(texto) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (const ch of String(texto)) {
      const c = ch.codePointAt(0);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    return h1 >>> 0;
  }
  function crearAzar(s) {
    let a = (typeof s === "number" ? s : semilla(s)) >>> 0;
    const azar = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    azar.entero = n => Math.floor(azar() * n);            // 0 … n-1
    azar.barajar = lista => { const l = lista.slice(); for (let i = l.length - 1; i > 0; i--) { const j = azar.entero(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    azar.elegir = lista => lista[azar.entero(lista.length)];
    return azar;
  }
  const azarDelSistema = () => {
    if (global.crypto && global.crypto.getRandomValues) { const b = new Uint32Array(1); global.crypto.getRandomValues(b); return crearAzar(b[0]); }
    return crearAzar(Date.now() ^ Math.floor(Math.random() * 4294967296));
  };

  // ---------- Validación ----------
  const esTexto = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max && !PELIGROSO.test(v);
  const bilingue = (v, max) => v && typeof v === "object" && IDIOMAS.every(l => esTexto(v[l], max));

  /* Comprueba el banco y devuelve solo lo utilizable. No lanza nunca: una pregunta mal formada se descarta
   * con su motivo en `errores` (en la web, el juego sigue con las demás; al generar la web, cualquier error
   * detiene la publicación). Opciones: { estados: ["verificada"] } → estados admitidos. */
  function validarBanco(datos, opciones) {
    const op = Object.assign({ estados: ["verificada"] }, opciones || {});
    const errores = [], avisos = [], categorias = [], preguntas = [];
    if (!datos || typeof datos !== "object" || !Array.isArray(datos.categorias) || !Array.isArray(datos.preguntas)) {
      errores.push("el banco debe ser un objeto con las listas «categorias» y «preguntas»");
      return { categorias, preguntas, errores, avisos };
    }
    if (datos.version !== 1) errores.push(`versión de esquema no admitida: ${datos.version} (se esperaba 1)`);
    const idsCat = new Set();
    datos.categorias.forEach((c, i) => {
      const donde = `categoría ${i + 1}${c && c.id ? ` (${c.id})` : ""}`;
      if (!c || typeof c !== "object") return errores.push(`${donde}: no es un objeto`);
      if (!ID.test(c.id || "")) return errores.push(`${donde}: id no válido`);
      if (idsCat.has(c.id)) return errores.push(`${donde}: id repetido`);
      if (!bilingue(c.nombre, 60)) return errores.push(`${donde}: falta el nombre en castellano y gallego`);
      if (!bilingue(c.corto || c.nombre, 30)) return errores.push(`${donde}: nombre corto no válido`);
      if (!/^#[0-9a-f]{6}$/i.test(c.color || "")) return errores.push(`${donde}: color no válido (#rrggbb)`);
      if (!ID.test(c.icono || "")) return errores.push(`${donde}: icono no válido`);
      idsCat.add(c.id);
      categorias.push({ id: c.id, nombre: { es: c.nombre.es, gl: c.nombre.gl }, corto: { es: (c.corto || c.nombre).es, gl: (c.corto || c.nombre).gl }, color: c.color.toLowerCase(), icono: c.icono });
    });
    const ids = new Set(), enunciados = { es: new Map(), gl: new Map() };
    datos.preguntas.forEach((p, i) => {
      const donde = `pregunta ${i + 1}${p && p.id ? ` (${p.id})` : ""}`;
      const mal = m => errores.push(`${donde}: ${m}`);
      if (!p || typeof p !== "object") return mal("no es un objeto");
      if (!ID.test(p.id || "")) return mal("id no válido (minúsculas, cifras y guiones)");
      if (ids.has(p.id)) return mal("id repetido");
      ids.add(p.id);
      if (!ESTADOS.includes(p.estado)) return mal(`estado no válido: ${p.estado}`);
      if (!op.estados.includes(p.estado)) return;                         // fuera de este banco (p. ej. pendiente de revisar)
      if (!idsCat.has(p.categoria)) return mal(`categoría desconocida: ${p.categoria}`);
      if (![1, 2, 3].includes(p.dificultad)) return mal("dificultad debe ser 1, 2 o 3");
      if (!bilingue(p.enunciado, LIMITES.enunciado)) return mal("enunciado vacío, demasiado largo o con caracteres no permitidos");
      if (!Array.isArray(p.respuestas) || p.respuestas.length !== 4) return mal("debe tener exactamente cuatro respuestas");
      if (!p.respuestas.every(r => bilingue(r, LIMITES.respuesta))) return mal("alguna respuesta está vacía, es demasiado larga o tiene caracteres no permitidos");
      if (!Number.isInteger(p.correcta) || p.correcta < 0 || p.correcta > 3) return mal("«correcta» debe ser 0, 1, 2 o 3");
      for (const l of IDIOMAS) {
        const n = new Set(p.respuestas.map(r => normalizar(r[l])));
        if (n.size !== 4) return mal(`respuestas repetidas en ${l}`);
      }
      if (!bilingue(p.explicacion, LIMITES.explicacion)) return mal("falta la explicación en castellano y gallego");
      if (!bilingue(p.fuente, LIMITES.fuente)) return mal("falta la fuente en castellano y gallego");
      if (p.enlace != null && !ENLACE.test(p.enlace)) return mal(`enlace no válido: ${p.enlace} (solo páginas de la web, p. ej. historia/#cronologia)`);
      if (p.estado === "verificada" && !/^\d{4}-\d{2}-\d{2}$/.test(p.revisada || "")) return mal("una pregunta verificada necesita la fecha «revisada» (AAAA-MM-DD)");
      for (const l of IDIOMAS) {
        const k = normalizar(p.enunciado[l]);
        if (enunciados[l].has(k)) return mal(`enunciado idéntico al de ${enunciados[l].get(k)} (${l})`);
      }
      IDIOMAS.forEach(l => enunciados[l].set(normalizar(p.enunciado[l]), p.id));
      preguntas.push({
        id: p.id, categoria: p.categoria, dificultad: p.dificultad, estado: p.estado,
        enunciado: { es: p.enunciado.es, gl: p.enunciado.gl },
        respuestas: p.respuestas.map(r => ({ es: r.es, gl: r.gl })), correcta: p.correcta,
        explicacion: { es: p.explicacion.es, gl: p.explicacion.gl }, fuente: { es: p.fuente.es, gl: p.fuente.gl },
        enlace: p.enlace || null
      });
    });
    for (const c of categorias) {
      const n = preguntas.filter(p => p.categoria === c.id).length;
      if (!n) avisos.push(`la categoría «${c.id}» no tiene preguntas`);
    }
    return { categorias, preguntas, errores, avisos };
  }

  // Parecido entre enunciados (para detectar preguntas casi idénticas al revisar el banco; no se usa en la web)
  function similares(preguntas, umbral) {
    const u = umbral || 0.8, tok = s => new Set(normalizar(s).split(" ").filter(w => w.length > 2));
    const t = preguntas.map(p => [p.id, tok(p.enunciado.es)]), res = [];
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
      const a = t[i][1], b = t[j][1]; let comun = 0;
      a.forEach(w => { if (b.has(w)) comun++; });
      const parecido = comun / (a.size + b.size - comun || 1);
      if (parecido >= u) res.push([t[i][0], t[j][0], Math.round(parecido * 100) / 100]);
    }
    return res;
  }

  // ---------- Selección de preguntas ----------
  /* Selector sin repeticiones durante una partida. `siguiente` busca en las categorías pedidas la pregunta
   * no usada con la dificultad más cercana a la pedida (si no queda de esa dificultad, la más próxima).
   * Si una categoría se agota y `reciclar` es true, vuelve a usar sus preguntas (bancos pequeños), lo indica
   * en `reciclada` y nunca repite la pregunta inmediatamente anterior. */
  function crearSelector(preguntas, opciones) {
    const op = Object.assign({ azar: azarDelSistema(), reciclar: false }, opciones || {});
    const azar = op.azar, usadas = new Set(), porCat = new Map();
    let ultima = null;
    preguntas.forEach(p => { if (!porCat.has(p.categoria)) porCat.set(p.categoria, []); porCat.get(p.categoria).push(p); });
    const candidatas = (cats, libres) => {
      const lista = cats ? cats.flatMap(c => porCat.get(c) || []) : preguntas;
      return libres ? lista.filter(p => !usadas.has(p.id)) : lista;
    };
    function siguiente(pedido) {
      const q = pedido || {};
      const cats = q.categoria ? [q.categoria] : q.categorias || null;
      let lista = candidatas(cats, true), reciclada = false;
      if (!lista.length && op.reciclar) {
        const todas = candidatas(cats, false);
        todas.forEach(p => usadas.delete(p.id));
        lista = todas.filter(p => p.id !== ultima || todas.length === 1);
        reciclada = lista.length > 0;
      }
      if (!lista.length) return null;
      if (q.dificultad) {
        const dist = p => Math.abs(p.dificultad - q.dificultad);
        const minimo = Math.min(...lista.map(dist));
        if (q.estricta && minimo > 0) return null;
        lista = lista.filter(p => dist(p) === minimo);
      }
      const p = azar.elegir(lista);
      usadas.add(p.id); ultima = p.id;
      return reciclada ? Object.assign({}, p, { reciclada: true }) : p;
    }
    return {
      siguiente,
      disponibles: pedido => {
        const q = pedido || {}, cats = q.categoria ? [q.categoria] : q.categorias || null;
        return candidatas(cats, true).filter(p => !q.dificultad || !q.estricta || p.dificultad === q.dificultad).length;
      },
      total: pedido => {
        const q = pedido || {}, cats = q.categoria ? [q.categoria] : q.categorias || null;
        return candidatas(cats, false).filter(p => !q.dificultad || !q.estricta || p.dificultad === q.dificultad).length;
      },
      categoriasConPreguntas: () => [...porCat.keys()],
      usadas: () => usadas.size,
      marcar: id => usadas.add(id)
    };
  }

  /* Plan de una partida por preguntas (rápida, personalizada, reto diario): reparte las preguntas entre las
   * categorías por turnos (ninguna categoría saca dos de ventaja a otra mientras le queden preguntas) y sube la
   * dificultad a lo largo de la partida si `dificultad` es "progresiva". Devuelve como mucho `n` preguntas, sin
   * repetir: si el banco no llega, devuelve las que haya (la interfaz lo explica). */
  function planificar(preguntas, opciones) {
    const op = Object.assign({ n: 10, categorias: null, dificultad: "progresiva", azar: azarDelSistema() }, opciones || {});
    const azar = op.azar;
    const estricta = op.dificultad === 1 || op.dificultad === 2 || op.dificultad === 3;
    const banco = preguntas.filter(p => (!op.categorias || op.categorias.includes(p.categoria)) && (!estricta || p.dificultad === op.dificultad));
    const sel = crearSelector(banco, { azar });
    let cats = azar.barajar(sel.categoriasConPreguntas());
    const plan = [];
    let vuelta = 0;
    while (plan.length < op.n && cats.length) {
      if (vuelta > 0 && vuelta % cats.length === 0) cats = azar.barajar(cats);
      const c = cats[vuelta % cats.length];
      const objetivo = op.dificultad === "progresiva" ? 1 + Math.min(2, Math.floor(3 * plan.length / Math.max(op.n, 1))) : estricta ? op.dificultad : null;
      const p = sel.siguiente({ categoria: c, dificultad: objetivo });
      if (p) { plan.push(p); vuelta++; }
      else { cats = cats.filter(x => x !== c); }
    }
    return plan;
  }

  // Reto diario: mismas preguntas para todos el mismo día (en la hora de Madrid), sin servidor
  function retoDiario(preguntas, fechaISO, n) {
    return planificar(preguntas, { n: n || 5, dificultad: "progresiva", azar: crearAzar("reto-misericordia-" + fechaISO) });
  }

  // ---------- Respuestas ----------
  /* Barajador de respuestas: la posición de la correcta sale de una «bolsa» con las cuatro posiciones, que se
   * vacía y se rellena barajada; así, cada cuatro preguntas la correcta ha estado una vez en cada sitio y no
   * hay posiciones favoritas. Devuelve el orden: orden[i] = índice original de la respuesta mostrada en i. */
  function crearBarajador(azar) {
    const a = azar || azarDelSistema();
    let bolsa = [];
    return function ordenar(pregunta) {
      if (!bolsa.length) bolsa = a.barajar([0, 1, 2, 3]);
      const destino = bolsa.pop();
      const otras = a.barajar([0, 1, 2, 3].filter(i => i !== pregunta.correcta));
      const orden = [];
      for (let i = 0; i < 4; i++) orden.push(i === destino ? pregunta.correcta : otras.shift());
      return orden;
    };
  }

  // ---------- Puntuación ----------
  /* Acierto: 100 por nivel de dificultad (100, 200, 300) + hasta 50 por rapidez si hay cronómetro + 10 por
   * cada acierto seguido anterior (máximo 50). Fallo o tiempo agotado: 0. Así, una partida sin cronómetro
   * nunca está en desventaja salvo por la bonificación de rapidez, que se indica aparte. */
  function puntos(r) {
    if (!r || !r.acierto) return { total: 0, base: 0, rapidez: 0, racha: 0 };
    const base = 100 * (r.dificultad || 1);
    const rapidez = r.limite > 0 ? Math.round(50 * Math.max(0, Math.min(1, (r.restante || 0) / r.limite))) : 0;
    const racha = 10 * Math.min(5, Math.max(0, (r.rachaPrevia || 0)));
    return { total: base + rapidez + racha, base, rapidez, racha };
  }

  // Resumen de una lista de respuestas [{pregunta, acierto, elegida}] por categorías
  function estadisticas(respuestas) {
    const porCat = {};
    let aciertos = 0, mejorRacha = 0, racha = 0;
    for (const r of respuestas) {
      const c = r.pregunta.categoria;
      porCat[c] = porCat[c] || { total: 0, aciertos: 0 };
      porCat[c].total++;
      if (r.acierto) { porCat[c].aciertos++; aciertos++; racha++; mejorRacha = Math.max(mejorRacha, racha); } else racha = 0;
    }
    return { total: respuestas.length, aciertos, fallos: respuestas.length - aciertos, mejorRacha, porCategoria: porCat };
  }

  global.MotorPreguntas = Object.freeze({
    version: 1, IDIOMAS, normalizar, semilla, crearAzar, validarBanco, similares,
    crearSelector, planificar, retoDiario, crearBarajador, puntos, estadisticas
  });
})(typeof window !== "undefined" ? window : globalThis);
