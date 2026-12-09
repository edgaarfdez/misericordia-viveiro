// Museo Digital: páginas estáticas ES/GL a partir de datos/museo/ (ver docs/museo.md).
// Lo usa scripts/paginas.mjs. Todo el contenido va en el HTML; secciones/museo.js solo añade filtros y comodidades.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const leer = f => JSON.parse(readFileSync(join(BASE, f), "utf8"));
const M = leer("datos/museo/museo.json");
export const APROBADO = leer("datos/museo/estado.json").aprobado === true;
const RECORRIDO = leer("datos/recorrido.json");
const GL = leer("datos/museo/galego.json");
const FOTOS = leer("datos/galeria.json").fotos;
const CSS = readFileSync(join(BASE, "secciones/museo.css"), "utf8");
const JS = readFileSync(join(BASE, "secciones/museo.js"), "utf8");

const PIEZA = Object.fromEntries(M.catalogo.map(f => [f.id, f]));
const SALA = Object.fromEntries(M.salas.map(s => [s.id, s]));
// Cifras de la galería publicada, calculadas en cada generación («Archivo de la Cofradía» es una procedencia, no una autoría)
const CIFRAS = { total: FOTOS.length, sin: FOTOS.filter(f => !f.autor).length, archivo: FOTOS.filter(f => f.autor === "Archivo de la Cofradía").length };
CIFRAS.autor = CIFRAS.total - CIFRAS.sin - CIFRAS.archivo;
const PROCEDENCIA = { es: CIFRAS.archivo ? ` Otras ${CIFRAS.archivo} solo indican la procedencia «Archivo de la Cofradía».` : "", gl: CIFRAS.archivo ? ` Outras ${CIFRAS.archivo} só indican a procedencia «Arquivo da Confraría».` : "" };
for (const p of M.salas.flatMap(s => s.paneles)) for (const l of ["es", "gl"]) p.texto[l] = p.texto[l].replace(/\{(total|autor|sin|procedencia)\}/g, (_, c) => c === "procedencia" ? PROCEDENCIA[l] : CIFRAS[c]);
// Lectura de visitante (datos/museo/lectura.json): el texto principal cuenta lo que se sabe; las notas de investigación,
// las discrepancias y lo pendiente pasan a «Documentación y fuentes».
const LECT = leer("datos/museo/lectura.json").lectura, NOTAS = {};
{
  const dianas = {}, add = (id, o) => (dianas[id] ??= []).push(o);
  for (const p of M.salas.flatMap(s => s.paneles)) add(p.id, p.texto);
  for (const f of M.catalogo) for (const c of ["descripcion_breve", "descripcion_ampliada", "historia_documentada"]) add(f.id, f[c]);
  for (const t of M.cronologia) add(t.id, t.descripcion);
  add("cortejo", M.cortejo.nota);
  M.puntos.forEach((g, i) => g.puntos.forEach((p, j) => add(`punto:${i}:${j}`, p.texto)));
  for (const [id, e] of Object.entries(LECT)) {
    if (!dianas[id]) throw new Error(`museo: lectura.json nombra «${id}», que no existe`);
    for (const l of ["es", "gl"]) for (const [a, b] of e[l]) {
      let hallado = false;
      for (const o of dianas[id]) if (o[l].includes(a)) { o[l] = o[l].replace(a, b); hallado = true; }
      if (!hallado) throw new Error(`museo: lectura.json ${id}/${l}: no se encuentra «${a.slice(0, 50)}»`);
    }
    NOTAS[id] = e.notas || { es: [], gl: [] };
  }
}
const notasDe = (id, l) => (NOTAS[id] && NOTAS[id][l]) || [];
const PANEL = Object.fromEntries(M.salas.flatMap(s => s.paneles.map(p => [p.id, { ...p, sala: s }])));
// Datos de ficha escritos en castellano en el paquete: su versión gallega está en datos/museo/galego.json (si falta, se detiene)
const enGalego = v => { if (!(v in GL.datos)) throw new Error(`museo: falta en datos/museo/galego.json «${v}»`); return GL.datos[v]; };

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ROMANO = ["", "I", "II", "III", "IV", "V", "VI", "VII"];
const dos = n => String(n).padStart(2, "0");
const ICONO = n => readFileSync(join(BASE, "datos/museo/iconos", n + ".svg"), "utf8").trim()
  .replace(/<title>[^<]*<\/title>/, "").replace(' role="img"', ' class="mu-ico" aria-hidden="true" focusable="false"');

// Niveles de evidencia (panel, ficha e hito). Un código sin etiqueta detiene la generación: no se publica sin decirlo.
const DOC = ["Documentado", "Documentado"], INST = ["Fuente institucional", "Fonte institucional"], COTEJO = ["Pendiente de cotejo", "Pendente de cotexo"], TRAD = ["Tradición", "Tradición"], HIST = ["Referencia histórica", "Referencia histórica"];
const NIVEL = {
  verificado_documental: DOC, documental: DOC, verificado_metadatos: DOC, verificado_con_fuente_indexada: INST, institucional_indexada: INST, confirmacion_institucional_registrada: INST, transcripcion_institucional: INST, documental_y_indexada: DOC,
  propuesta_museografica: ["Propuesta de recorrido", "Proposta de percorrido"], discrepancia_documentada: ["Las fuentes discrepan", "As fontes discrepan"],
  metadatos_revisar_imagen: COTEJO, revision_original_pendiente: COTEJO, resumen_archivo: COTEJO, revision_institucional: COTEJO, mixto_documental_y_revision: ["Documentado en parte", "Documentado en parte"],
  tradicion_recogida_en_documento: TRAD, relato_devocional: ["Relato devocional", "Relato devocional"], criterio_curatorial: ["Lectura del museo", "Lectura do museo"],
  documentado_en_fuente_secundaria: ["Recogido en los Estatutos", "Recollido nos Estatutos"], referencia_historica_no_programa_futuro: HIST, referencia_historica: HIST, propuesta_futura: ["Proyecto futuro", "Proxecto futuro"],
  hemeroteca_citada_no_cotejada: ["Prensa citada, sin cotejar", "Prensa citada, sen cotexar"], convocatoria_y_testimonio_indexados: ["Convocatoria y testimonio posterior", "Convocatoria e testemuño posterior"], calculo_calendario: ["Fecha calculada", "Data calculada"]
};
// Solo se avisa cuando la consulta de la fuente fue incompleta
const ACCESO = { leida: ["", ""], indexado: ["", ""], transcripcion_web: ["", ""], parcial_indexado: ["consulta parcial", "consulta parcial"], referencia_previa: ["sin verificar", "sen verificar"] };
const CATEGORIA = { arquitectura: ["Arquitectura", "Arquitectura"], documento: ["Documento", "Documento"], enser: ["Enser", "Enser"], enser_documental: ["Enser documental", "Enser documental"],
  escultura: ["Escultura", "Escultura"], memoria_institucional: ["Memoria institucional", "Memoria institucional"], orfebreria: ["Orfebrería", "Ourivaría"], patrimonio_inmaterial: ["Patrimonio inmaterial", "Patrimonio inmaterial"],
  pintura: ["Pintura", "Pintura"], pintura_mural: ["Pintura mural", "Pintura mural"], publicacion: ["Publicación", "Publicación"], recorrido: ["Recorrido", "Percorrido"], trono: ["Trono", "Trono"] };
const LUGAR = { lugar: ["Lugar", "Lugar"], devocion: ["Devoción", "Devoción"], fundacion: ["Fundación", "Fundación"], procedencia_trono: ["Procedencia de un trono", "Procedencia dun trono"], taller: ["Taller", "Obradoiro"] };
const de = (tabla, clave, k) => { if (!tabla[clave]) throw new Error(`museo: falta la etiqueta de «${clave}»`); return tabla[clave][k]; };

const MESES = [["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  ["xaneiro", "febreiro", "marzo", "abril", "maio", "xuño", "xullo", "agosto", "setembro", "outubro", "novembro", "decembro"]];
// Una fecha incompleta se muestra como está: nunca se inventa el día ni el mes
const fecha = (f, k) => { const [y, m, d] = f.split("-"); return d ? `${+d} de ${MESES[k][m - 1]} de ${y}` : m ? `${MESES[k][m - 1]} de ${y}` : y; };

const VISIBLE = new Set(["discrepancia_documentada", "tradicion_recogida_en_documento", "relato_devocional", "propuesta_futura", "hemeroteca_citada_no_cotejada", "convocatoria_y_testimonio_indexados", "calculo_calendario"]);
const etiqueta = (c, k) => VISIBLE.has(c) ? `<p class="etq mu-nivel">${de(NIVEL, c, k)}</p>` : "";
const NOMBRE_MUSEO = ["Museo Digital", "Museo Dixital"];

// Fotografías (datos/museo/salas.json): 29 imágenes del cortejo de 2026, optimizadas en img/museo/. El texto alternativo describe lo que se ve.
const SJ = leer("datos/museo/salas.json"), FOTO = SJ.fotos, PIEZA_FOTO = SJ.piezas_foto, VISTA = SJ.salas;
const foto = (id, k, { peq = false, prioridad = false, cls = "" } = {}) => {
  if (!FOTO[id]) throw new Error(`museo: fotografía desconocida ${id}`);
  return `<img${cls ? ` class="${cls}"` : ""} src="img/museo/m${id}${peq ? "-s" : ""}.webp" alt="${esc(FOTO[id][k])}" ${prioridad ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};
const TXT = { leer: ["Ver ficha", "Ver ficha"], entrar: ["Entrar", "Entrar"], sala: ["Sala", "Sala"] };
const aviso = k => APROBADO ? "" : `<p class="nota mu-revision">${["Edición en revisión: los textos están pendientes de la revisión institucional final y de la revisión del gallego.",
  "Edición en revisión: os textos están pendentes da revisión institucional final e da revisión do galego."][k]}</p>`;
// Cabecera con fotografía: ruta, título y entradilla sobre la imagen (misma .cabpag que el resto de la web)
const cab = (k, ruta, h1, lema, fotoId) => `<div class="cabpag mu-cab${fotoId ? " con-foto" : ""}">${fotoId ? foto(fotoId, k, { prioridad: true, cls: "mu-fondo" }) : ""}<div class="in"><nav class="miga" aria-label="${["Ruta de navegación", "Ruta de navegación"][k]}"><a href="./">Inicio</a> › ${ruta.map(([t, u]) => u ? `<a href="${u}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`).join(" › ")}</nav>`
  + `<h1 tabindex="-1">${esc(h1)}</h1>${lema ? `<p class="mu-lema">${lema}</p>` : ""}</div></div>`;
const MUSEO = k => [NOMBRE_MUSEO[k], "museo/"];
const cuerpo = (...partes) => `<div class="in bloque mu-cuerpo">${partes.filter(Boolean).join("")}</div>`;
const L = k => (k ? "gl" : "es");

// Tarjeta de pieza: con fotografía si la hay; sin ella, solo texto
const tarjetaPieza = (id, k, l) => {
  const f = PIEZA[id], ph = PIEZA_FOTO[id];
  return `<a class="tarjeta mu-pz${ph ? "" : " sin-foto"}" href="museo/pieza/${id}/">${ph ? foto(ph, k, { peq: true }) : ""}<div class="txt"><span class="etq">${de(CATEGORIA, f.categoria, k)}</span><h3>${esc(f.titulo[l])}</h3><p>${esc(f.descripcion_breve[l])}</p></div></a>`;
};
const piezas = (ids, k, l) => `<div class="mu-pzs">${ids.map(id => tarjetaPieza(id, k, l)).join("")}</div>`;

// ---------- Portada
function portada(l, k) {
  const tarjetas = M.salas.map(s => `<a class="mu-sala-t" href="museo/${s.slug}/">${foto(VISTA[s.id].portada, k, { peq: true })}<span class="mu-sala-n">${ROMANO[s.numero]}</span><span class="mu-sala-x"><strong>${esc(s.titulo[l])}</strong><em>${esc(s.subtitulo[l])}</em></span></a>`).join("");
  const destacadas = ["M-001", "M-002", "M-010", "M-011"];
  return cab(k, [[NOMBRE_MUSEO[k]]], NOMBRE_MUSEO[k], ["Siete salas para conocer la historia, el arte y la devoción de la Misericordia.", "Sete salas para coñecer a historia, a arte e a devoción da Misericordia."][k], "03669")
    + cuerpo(aviso(k), `<section class="mu-sec" id="salas" aria-labelledby="salas-t"><h2 id="salas-t">${["Elige una sala", "Elixe unha sala"][k]}</h2><div class="mu-salas">${tarjetas}</div></section>`,
      `<section class="mu-sec" aria-labelledby="piezas-t"><h2 id="piezas-t">${["Piezas para empezar", "Pezas para comezar"][k]}</h2>${piezas(destacadas, k, l)}</section>`);
}

// ---------- Salas: foto grande, una frase de entrada, tres bloques cortos y sus piezas
const PIE_WEB = { S4: ["historia/", ["Historia y patrimonio", "Historia e patrimonio"]], S6: ["procesion/", ["Información de la procesión", "Información da procesión"]], S7: ["documentacion/", ["Documentación oficial", "Documentación oficial"]] };
function sala(s, l, k) {
  const i = M.salas.indexOf(s), ant = M.salas[i - 1], sig = M.salas[i + 1], v = VISTA[s.id][l];
  const filas = v.bloques.map((b, j) => {
    const ph = VISTA[s.id].es.bloques[j].foto;
    const nivel = VISTA[s.id].es.bloques[j].nivel;
    return `<div class="mu-fila${ph ? "" : " sin-foto"}">${ph ? foto(ph, k) : ""}<div class="mu-fila-t"><h2>${esc(b.titulo)}</h2><p>${esc(b.texto)}</p>${nivel ? `<p class="etq mu-nivel">${de(NIVEL, nivel, k)}</p>` : ""}</div></div>`;
  }).join("");
  const mas = PIE_WEB[s.id] ? `<p class="mu-mas"><a href="${PIE_WEB[s.id][0]}">${["Más en la web", "Máis na web"][k]}: ${PIE_WEB[s.id][1][k]} →</a></p>` : "";
  return cab(k, [MUSEO(k), [s.titulo[l]]], s.titulo[l], `<span class="etq">${TXT.sala[k]} ${ROMANO[s.numero]}</span> ${esc(s.subtitulo[l])}`, VISTA[s.id].portada)
    + cuerpo(aviso(k), `<p class="mu-intro-t">${esc(v.intro)}</p>`, filas, mas,
      s.piezas.length ? `<section class="mu-sec" id="piezas" aria-labelledby="piezas-t"><h2 id="piezas-t">${["Piezas de esta sala", "Pezas desta sala"][k]}</h2>${piezas(s.piezas, k, l)}</section>` : "",
      `<nav class="mu-pasar" aria-label="${["Otras salas", "Outras salas"][k]}">${ant ? `<a class="btn" href="museo/${ant.slug}/" rel="prev">‹ ${ROMANO[ant.numero]} · ${esc(ant.titulo[l])}</a>` : "<span></span>"}${sig ? `<a class="btn" href="museo/${sig.slug}/" rel="next">${ROMANO[sig.numero]} · ${esc(sig.titulo[l])} ›</a>` : "<span></span>"}</nav>`);
}

// ---------- Fichas: foto, texto breve y los datos que se conocen
const CON_AUTORIA = new Set(["escultura", "pintura", "pintura_mural", "orfebreria", "trono", "enser", "arquitectura"]);
function pieza(f, l, k) {
  const s = SALA[f.sala];
  const dato = v => v ? esc(k ? enGalego(v) : v) : "";
  const filas = [[["Sala", "Sala"], `<a href="museo/${s.slug}/">${ROMANO[s.numero]} · ${esc(s.titulo[l])}</a>`], [["Autoría", "Autoría"], dato(f.autoria)],
    [["Fecha", "Data"], /^\d{4}-\d\d-\d\d$/.test(f.fecha || "") ? fecha(f.fecha, k) : dato(f.fecha)],
    [["Materiales", "Materiais"], esc((f.materiales || []).map(m => k ? enGalego(m) : m).join("; "))], [["Procedencia", "Procedencia"], dato(f.procedencia)],
    [["Estado", "Estado"], VISIBLE.has(f.estado_verificacion) ? de(NIVEL, f.estado_verificacion, k) : ""]].filter(x => x[1]);
  const ampl = f.descripcion_ampliada[l], hist = f.historia_documentada[l], breve = f.descripcion_breve[l];
  const textos = [ampl, hist].filter((x, i, a) => x !== breve && a.indexOf(x) === i);
  const ph = PIEZA_FOTO[f.id];
  const otras = s.piezas.filter(id => id !== f.id);
  return cab(k, [MUSEO(k), [s.titulo[l], `museo/${s.slug}/`], [f.titulo[l]]], f.titulo[l], `<span class="etq">${de(CATEGORIA, f.categoria, k)}</span> ${esc(breve)}`, ph)
    + cuerpo(aviso(k), `<div class="dos mu-pieza"><div class="mu-texto">${(textos.length ? textos : [breve]).map(x => `<p class="mu-lead">${esc(x)}</p>`).join("")}${etiqueta(f.estado_verificacion, k)}</div><div class="mu-ficha"><dl class="mu-datos">${filas.map(([t, v]) => `<dt>${t[k]}</dt><dd>${v}</dd>`).join("")}</dl></div></div>`,
      otras.length ? `<section class="mu-sec" aria-labelledby="otras-t"><h2 id="otras-t">${["Más piezas de esta sala", "Máis pezas desta sala"][k]}</h2>${piezas(otras.slice(0, 4), k, l)}</section>` : "",
      `<p class="mu-acciones"><a class="btn" href="museo/${s.slug}/">${["Volver a la sala", "Volver á sala"][k]}</a> <a class="btn" href="museo/#salas">${["Todas las salas", "Todas as salas"][k]}</a></p>`);
}


// ---------- Lista de páginas
const SUF = ["Museo de la Misericordia", "Museo da Misericordia"];
const titulo = (t, k) => `${t} | ${SUF[k]}`.length <= 68 ? `${t} | ${SUF[k]}` : t;
const recorta = s => s.length <= 168 ? s : s.slice(0, s.lastIndexOf(" ", 165)).replace(/[,;:.]$/, "") + "…";
function pag(ruta, tipo, migasLD, textos, cuerpo) {
  const [es, gl] = [0, 1].map(k => ({ titulo: textos[k][0], completo: textos[k][2] || titulo(textos[k][0], k), desc: textos[k][1], migas: migasLD.map(([t, u]) => ({ n: t[k], u })) }));
  return { ruta, vista: "museo", og: "museo", noindex: false, revision: !APROBADO, museo: { tipo, cuerpo }, titulo: es.titulo, desc: es.desc, completo: es.completo, migas: es.migas, gl };
}
const RAIZ_MIGA = [NOMBRE_MUSEO, "museo/"];
export const PAGINAS_MUSEO = [
  pag("museo/", "inicio", [RAIZ_MIGA], [["Museo Digital", "Siete salas con fotografías para conocer la historia, el arte y la devoción de la Misericordia de Viveiro: titulares, Capilla, tronos, orígenes, mar, procesión y memoria."],
    ["Museo Dixital", "Sete salas con fotografías para coñecer a historia, a arte e a devoción da Misericordia de Viveiro: titulares, Capela, tronos, orixes, mar, procesión e memoria."]], portada),
  ...M.salas.map(s => pag(`museo/${s.slug}/`, "sala", [RAIZ_MIGA, [[s.titulo.es, s.titulo.gl], `museo/${s.slug}/`]],
    ["es", "gl"].map(l => [s.titulo[l], M.seo[s.id].description[l], M.seo[s.id].title[l]]), (l, k) => sala(s, l, k))),
  ...M.catalogo.map(f => pag(`museo/pieza/${f.id}/`, "pieza", [RAIZ_MIGA, [[SALA[f.sala].titulo.es, SALA[f.sala].titulo.gl], `museo/${SALA[f.sala].slug}/`], [[f.titulo.es, f.titulo.gl], `museo/pieza/${f.id}/`]],
    ["es", "gl"].map(l => [f.titulo[l], recorta(`${f.titulo[l]}: ${f.descripcion_breve[l]} Ficha del ${l === "es" ? "Museo de la Misericordia de Viveiro" : "Museo da Misericordia de Viveiro"}.`)]), (l, k) => pieza(f, l, k)))
];
for (const p of PAGINAS_MUSEO) { const f = p.ruta.match(/pieza\/(M-\d+)\//); if (f) p.museo.ficha = PIEZA[f[1]]; }

// ---------- Estilos: del armazón solo se publican las reglas que pueden aplicarse a una página del museo (peso).
// Conservador: una regla se quita únicamente si todos sus selectores nombran una clase o id que el museo no usa.
function podar(css, usados) {
  let out = "", i = 0;
  while (i < css.length) {
    const a = css.indexOf("{", i); if (a < 0) break;
    let n = 1, j = a + 1;
    for (; j < css.length && n; j++) n += css[j] === "{" ? 1 : css[j] === "}" ? -1 : 0;
    let sel = css.slice(i, a).trim(); const cuerpo = css.slice(a + 1, j - 1); i = j;
    while (/^@(import|charset)[^;]*;/.test(sel)) { out += sel.slice(0, sel.indexOf(";") + 1); sel = sel.slice(sel.indexOf(";") + 1).trim(); }
    if (/^@(media|supports|layer|container)/.test(sel)) { const dentro = podar(cuerpo, usados); if (dentro) out += `${sel}{${dentro}}\n`; continue; }
    if (sel.startsWith("@")) { out += `${sel}{${cuerpo}}\n`; continue; }
    const vivos = sel.split(/,(?![^()]*\))/).filter(s => /:(is|where|has)\(/.test(s)
      || [...s.replace(/\[[^\]]*\]|:not\([^)]*\)/g, "").matchAll(/[.#]([A-Za-z_][\w-]*)/g)].every(m => usados.has(m[1])));
    if (vivos.length) out += `${vivos.join(",").trim()}{${cuerpo.trim()}}\n`;
  }
  return out;
}
const MJS = readFileSync(fileURLToPath(import.meta.url), "utf8");

// ---------- Armazón: la cabecera, el menú, el selector de idioma y el pie de plantilla.html tal cual (con su escudo y sus fondos); solo cambia el contenido de <main>
export function armazon(plantilla) {
  const entre = (a, b) => { const i = plantilla.indexOf(a), j = plantilla.indexOf(b, i); if (i < 0 || j < 0) throw new Error(`museo: no encuentro en plantilla.html el tramo «${a}»…«${b}»`); return plantilla.slice(i, j); };
  const menu = entre("// Menú móvil", '$("anio").textContent');
  const politica = entre("const esc = s => String(s)", "// Partes de la dirección")
    .replace(/const YT_API[^\n]*\n/, "").replace(/\n  createScriptURL:[^\n]*/, "").replace("createHTML: s => s,", "createHTML: s => s").replace(", createScriptURL: u => u", "");
  const guion = `<script>\nwindow.__web = 1;\n{\nconst $ = id => document.getElementById(id), root = document.documentElement, lang = () => root.dataset.lang;\n${politica}${menu}$("anio").textContent = new Date().getFullYear();\n${JS}\nwindow.__webLista = true;\n}\n</script>\n`;
  const ini = plantilla.indexOf('<main id="contenido"'), fin = plantilla.indexOf("</main>"), s0 = plantilla.indexOf("<script>\nwindow.__web"), s1 = plantilla.indexOf("</script>", s0);
  if (ini < 0 || fin < 0 || s0 < 0 || s1 < 0) throw new Error("museo: plantilla.html ha cambiado de estructura");
  // Los estilos de los componentes comunes (cabecera de página, botones, tarjetas, cifras…) viven dentro de <main>: se conservan
  const estilosMain = (plantilla.slice(ini, fin).match(/<style>[\s\S]*?<\/style>/g) || []).join("\n") + "\n";
  let h = plantilla.slice(0, ini) + `<main id="contenido" tabindex="-1">\n${estilosMain}<!--museo-->\n` + plantilla.slice(fin, s0) + guion + plantilla.slice(s1 + "</script>".length + 1);
  h = h.replace(/\n<div class="visor" id="visor"[^\n]*/, "");   // visor de fotos de la galería
  const usados = new Set((h.replace(/<style>[\s\S]*?<\/style>/g, "") + MJS + JS).match(/[A-Za-z_][\w-]*/g));
  h = h.replace(/<style>([\s\S]*?)<\/style>\n?/g, (_, c) => { const p = podar(c.replace(/\/\*[\s\S]*?\*\//g, ""), usados); return p ? `<style>\n${p}</style>\n` : ""; });
  h = h.replace("</head>", `<style>\n${CSS}</style>\n</head>`).replace("<body>", '<body class="museo">');
  h = h.replace('<li><a href="museo/"><span class="es">Museo</span>', '<li><a class="activo" href="museo/"><span class="es">Museo</span>');
  return h;
}
