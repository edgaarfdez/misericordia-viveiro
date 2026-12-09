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

// Fuentes: si la web ya tiene esa información en una página propia, se enlaza la propia (no se duplica el archivo)
const urlFuente = (id, f) => /^A\d{4}$/.test(id) ? `noticias/archivo/${id.slice(1)}/` : id === "WEB" ? "historia/" : id === "RRI" ? "documentacion/" : id === "RUTA" ? "procesion/#itinerario" : id === "GAL" ? "galeria/" : f.url;
function fuentes(ids, k) {
  const li = ids.map(id => {
    const f = M.fuentes[id]; if (!f) throw new Error("museo: fuente desconocida " + id);
    const u = urlFuente(id, f), gl = k ? GL.fuentes[id] : null;
    // En gallego: título traducido si es descriptivo; el título propio de una publicación se deja en su idioma
    const t = `<span${k && !gl ? ' lang="es"' : ""}>${esc(gl || f.titulo)}</span>`;
    return `<li>${u ? `<a href="${esc(u)}"${u.startsWith("https:") ? ' rel="noopener"' : ""}>${t}</a>` : t}${de(ACCESO, f.acceso, k) ? ` <span class="mu-acceso">· ${de(ACCESO, f.acceso, k)}</span>` : ""}</li>`;
  }).join("");
  return `<div class="mu-fuentes"><p class="mu-fuentes-tit">${["Fuentes", "Fontes"][k]}</p><ul>${li}</ul></div>`;
}
const nivel = (c, k) => `<p class="mu-nivel"><span class="mu-etq">${de(NIVEL, c, k)}</span></p>`;
const miga = (partes) => `<nav class="mu-miga" aria-label="${partes.label}"><ol>${partes.map(([t, u]) => u ? `<li><a href="${u}">${esc(t)}</a></li>` : `<li aria-current="page">${esc(t)}</li>`).join("")}</ol></nav>`;
const migas = (k, ...resto) => { const p = [[["Inicio", "Inicio"][k], "./"], ...resto]; p.label = ["Ruta de navegación", "Ruta de navegación"][k]; return miga(p); };
const NOMBRE_MUSEO = ["Museo Digital", "Museo Dixital"];
const subnav = (k, actual) => `<nav class="mu-nav" aria-label="${["Secciones del museo", "Seccións do museo"][k]}"><ul>${[
  ["museo/", ["Museo", "Museo"], "inicio"], ["museo/#salas", ["Salas", "Salas"], "sala"], ["museo/catalogo/", ["Catálogo", "Catálogo"], "catalogo"],
  ["museo/cronologia/", ["Cronología", "Cronoloxía"], "cronologia"], ["museo/#exposiciones", ["Recorridos", "Percorridos"], "exposicion"]
].map(([u, t, v]) => `<li><a href="${u}"${v === actual ? ' aria-current="page"' : ""}>${t[k]}</a></li>`).join("")}</ul></nav>`;
const aviso = k => APROBADO ? "" : `<p class="mu-aviso">${["Edición en revisión: los textos están pendientes de la revisión institucional final y de la revisión del gallego. No se muestran fotografías ni facsímiles hasta contar con autorización.",
  "Edición en revisión: os textos están pendentes da revisión institucional final e da revisión do galego. Non se mostran fotografías nin facsímiles ata contar con autorización."][k]}</p>`;
// Láminas: composiciones geométricas propias, una por sala. Decorativas; no representan imágenes ni edificios concretos.
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const TRAZOS = [
  "",
  `<path d="M150 40v190M250 40v190"/>${rep(5, i => `<circle cx="150" cy="${70 + i * 8}" r="${14 + i * 13}"/><circle cx="250" cy="${200 - i * 8}" r="${14 + i * 13}"/>`)}`,
  rep(6, i => `<path d="M${50 + i * 24} 250V${140 - (5 - i) * 4}a${150 - i * 24} ${150 - i * 24} 0 0 1 ${300 - i * 48} 0V250"/>`),
  `${rep(19, i => { const a = Math.PI * (1 + i / 18); return `<path d="M${200 + 40 * Math.cos(a)} ${210 + 40 * Math.sin(a)}L${200 + 170 * Math.cos(a)} ${210 + 170 * Math.sin(a)}"/>`; })}<path d="M30 210h340"/>`,
  rep(7, i => `<path d="M${40 + i * 46} 250V${220 - i * 28}h46"/><circle cx="${40 + i * 46}" cy="${220 - i * 28}" r="4"/>`),
  rep(8, i => `<path d="M20 ${70 + i * 24}q45 -26 90 0t90 0t90 0t90 0"/>`),
  `<path d="M60 240C60 150 190 190 190 120S320 110 340 40"/>${rep(11, i => `<circle cx="${60 + i * 28}" cy="${252 - i * 9}" r="3"/>`)}`,
  rep(6, i => `<path d="M${70 + i * 16} ${60 + i * 18}h190v130h-190z"/>`)
];
const lamina = (n, lema) => `<div class="mu-lamina" aria-hidden="true"><svg viewBox="0 0 400 270" preserveAspectRatio="xMidYMid meet" focusable="false">${TRAZOS[n]}</svg><b>${ROMANO[n]}</b><span>${esc(lema)}</span></div>`;
const tarjeta = (url, arriba, titulo, texto, extra = "") => `<li class="mu-card"${extra}><p class="mu-num">${arriba}</p><h3><a href="${url}">${esc(titulo)}</a></h3>${texto ? `<p>${esc(texto)}</p>` : ""}</li>`;
const rejilla = (items, clase = "") => `<ul class="mu-rejilla ${clase}">${items.join("")}</ul>`;
const piezas = (ids, k) => ids.length ? rejilla(ids.map(id => { const f = PIEZA[id]; return tarjeta(`museo/pieza/${id}/`, de(CATEGORIA, f.categoria, k), f.titulo[k ? "gl" : "es"], f.descripcion_breve[k ? "gl" : "es"]); })) : "";
const salas = (k, h = "h3") => rejilla(M.salas.map(s => tarjeta(`museo/${s.slug}/`, `${ICONO("sala")} ${["Sala", "Sala"][k]} ${ROMANO[s.numero]}`, s.titulo[k ? "gl" : "es"], s.subtitulo[k ? "gl" : "es"])), "mu-salas").replace(/<(\/?)h3/g, `<$1${h}`);

// ---------- Portada
function portada(l, k) {
  const hito = ["T-015", "T-018", "T-020", "T-024", "T-030"].map(id => M.cronologia.find(t => t.id === id));
  return migas(k, [NOMBRE_MUSEO[k]]) + subnav(k, "inicio")
    + `<div class="mu-portada"><div><p class="mu-ojo">1603 — 2031 · Viveiro</p><h1 tabindex="-1">${["Una memoria que sigue viva", "Unha memoria que segue viva"][k]}</h1>`
    + `<p class="mu-entrada">${["Historia, arte y devoción de la Misericordia. Siete salas para mirar de cerca lo que nos une.", "Historia, arte e devoción da Misericordia. Sete salas para mirar de preto o que nos une."][k]}</p>`
    + `<p class="mu-acciones"><a class="mu-btn" href="museo/#salas">${["Entrar en el museo", "Entrar no museo"][k]}</a><a class="mu-btn sec" href="museo/cronologia/">${["Recorrer la historia", "Percorrer a historia"][k]}</a></p></div>`
    + lamina(1, SALA.S1.titulo[l]) + `</div>` + aviso(k)
    + `<section aria-labelledby="mu-hitos"><h2 id="mu-hitos">${["Cinco fechas para empezar", "Cinco datas para comezar"][k]}</h2><ol class="mu-breve">${hito.map(t => `<li><time datetime="${t.fecha}">${t.fecha.slice(0, 4)}</time> <a href="museo/cronologia/#${t.id}">${esc(t.titulo[l])}</a></li>`).join("")}</ol></section>`
    + `<section id="salas" aria-labelledby="mu-salas"><h2 id="mu-salas">${["Siete puertas a nuestra historia", "Sete portas á nosa historia"][k]}</h2>${salas(k)}</section>`
    + `<section aria-labelledby="mu-col"><h2 id="mu-col">${["Colección documentada", "Colección documentada"][k]}</h2><p class="mu-acciones"><a class="mu-btn sec" href="museo/catalogo/">${ICONO("lupa")} ${["Buscar en el catálogo", "Buscar no catálogo"][k]}</a><a class="mu-btn sec" href="museo/cronologia/">${ICONO("tiempo")} ${["Cronología", "Cronoloxía"][k]}</a></p></section>`
    + `<section id="exposiciones" aria-labelledby="mu-expos"><h2 id="mu-expos">${["Cinco miradas a la Misericordia", "Cinco olladas á Misericordia"][k]}</h2>${rejilla(M.exposiciones.map((e, i) => tarjeta(`museo/exposicion/${e.id}/`, dos(i + 1), e.titulo[l], e.texto_curatorial[l])))}</section>`;
}

// ---------- Salas
const panel = (p, l, k, h = "h2") => `<section class="mu-panel" id="${p.id}" aria-labelledby="${p.id}-t"><${h} id="${p.id}-t">${esc(p.titulo[l])}</${h}><p>${esc(p.texto[l])}</p>${nivel(p.estado, k)}${fuentes(p.fuentes, k)}</section>`;
function lugares(tipos, k, l) {
  const x = M.lugares.filter(p => tipos.includes(p.tipo));
  return `<section class="mu-bloque" aria-labelledby="mu-lugares"><h2 id="mu-lugares">${["Lugares relacionados", "Lugares relacionados"][k]}</h2><p class="mu-meta">${["Lugares que aparecen en esta historia.", "Lugares que aparecen nesta historia."][k]}</p>`
    + `<ul class="mu-lugares">${x.map(p => `<li><span class="mu-num">${de(LUGAR, p.tipo, k)}</span><strong>${esc(p.nombre[l])}</strong></li>`).join("")}</ul>${fuentes([...new Set(x.flatMap(p => p.fuentes))], k)}</section>`;
}
const capilla = (k, l) => `<section class="mu-bloque" id="recorrido-capilla" aria-labelledby="mu-capilla"><h2 id="mu-capilla">${["Recorrido documental por la Capilla", "Percorrido documental pola Capela"][k]}</h2>`
  + `<p>${["Seis paradas para leer el edificio, de la fachada al altar.", "Seis paradas para ler o edificio, da fachada ao altar."][k]}</p>`
  + `<ol class="mu-etapas">${M.capilla.map((id, i) => `<li><p class="mu-num">${dos(i + 1)}</p><h3><a href="museo/pieza/${id}/">${esc(PIEZA[id].titulo[l])}</a></h3><p>${esc(PIEZA[id].descripcion_ampliada[l])}</p></li>`).join("")}</ol></section>`;
const observar = (k, l) => `<section class="mu-bloque" aria-labelledby="mu-observar"><h2 id="mu-observar">${["Detalles para observar", "Detalles para observar"][k]}</h2>`
  + M.puntos.map(g => `<h3><a href="museo/pieza/${g.pieza}/">${esc(PIEZA[g.pieza].titulo[l])}</a></h3><dl class="mu-datos">${g.puntos.map(p => `<dt>${esc(p.titulo[l])}</dt><dd>${esc(p.texto[l])}</dd>`).join("")}</dl>`).join("") + `</section>`;
function recorrido(k, l) {
  const t = RECORRIDO.tramos, d = p => p.map(q => q.join(",")).join(" ");
  return `<section class="mu-bloque" id="recorrido" aria-labelledby="mu-ruta"><h2 id="mu-ruta">${["Del puente a la ciudad", "Da ponte á cidade"][k]}</h2><p class="mu-aviso">${["Esquema orientativo. El recorrido de 2027 está por confirmar.", "Esquema orientativo. O percorrido de 2027 está por confirmar."][k]}</p>`
    + `<div class="mu-dos"><svg class="mu-plano" viewBox="240 250 400 1190" aria-hidden="true" focusable="false">${t.map(s => s.puntos.length > 1 ? `<polyline data-tramo="${esc(s.id)}" points="${d(s.puntos)}"/>` : `<circle data-tramo="${esc(s.id)}" cx="${s.puntos[0][0]}" cy="${s.puntos[0][1]}" r="14"/>`).join("")}</svg>`
    + `<ol class="mu-tramos">${t.map((s, i) => `<li><button type="button" class="mu-tramo" data-tramo="${esc(s.id)}" aria-pressed="false" disabled><span class="mu-num">${i + 1}</span> ${esc(s[l])}</button></li>`).join("")}</ol></div></section>`
    + `<section class="mu-bloque" id="cortejo" aria-labelledby="mu-cortejo"><h2 id="mu-cortejo">${["Tres referencias del cortejo de 2026", "Tres referencias do cortexo de 2026"][k]}</h2><p>${esc(M.cortejo.nota[l])}</p>`
    + `<ol class="mu-etapas">${M.cortejo.grupos.map((g, i) => `<li><p class="mu-num">${dos(i + 1)}</p><h3>${esc(g.titulo[l])}</h3><p lang="es">${esc(g.banda_2026)}</p></li>`).join("")}</ol>${fuentes(M.cortejo.fuentes, k)}</section>`;
}
const MAS = { S1: [], S2: [], S3: [], S4: [["historia/", ["Historia y patrimonio", "Historia e patrimonio"]]], S5: [], S6: [["procesion/", ["Información de la procesión", "Información da procesión"]]], S7: [["noticias/archivo/", ["Archivo histórico de noticias", "Arquivo histórico de novas"]], ["documentacion/", ["Documentación oficial", "Documentación oficial"]]] };
function sala(s, l, k) {
  const i = M.salas.indexOf(s), ant = M.salas[i - 1], sig = M.salas[i + 1];
  const extra = { S1: () => observar(k, l), S2: () => capilla(k, l), S3: () => lugares(["procedencia_trono", "taller"], k, l), S5: () => lugares(["lugar", "devocion", "fundacion"], k, l), S6: () => recorrido(k, l) }[s.id];
  return migas(k, [NOMBRE_MUSEO[k], "museo/"], [s.titulo[l]]) + subnav(k, "sala")
    + `<header class="mu-cab"><p class="mu-ojo">${["Sala", "Sala"][k]} ${ROMANO[s.numero]}</p><h1 tabindex="-1">${esc(s.titulo[l])}</h1><p class="mu-entrada">${esc(s.subtitulo[l])}</p></header>` + lamina(s.numero, s.subtitulo[l]).replace("mu-lamina", "mu-lamina ancha").replace(/<span>[^<]*<\/span>/, "") + aviso(k)
    + s.paneles.map(p => panel(p, l, k)).join("") + (extra ? extra() : "")
    + (s.piezas.length ? `<section class="mu-bloque" aria-labelledby="mu-piezas"><h2 id="mu-piezas">${["Piezas de esta sala", "Pezas desta sala"][k]}</h2>${piezas(s.piezas, k)}</section>` : "")
    + (MAS[s.id].length ? `<p class="mu-acciones">${MAS[s.id].map(([u, t]) => `<a class="mu-btn sec" href="${u}">${t[k]}</a>`).join("")}</p>` : "")
    + `<nav class="mu-pasar" aria-label="${["Otras salas", "Outras salas"][k]}">${ant ? `<a href="museo/${ant.slug}/" rel="prev">‹ ${ROMANO[ant.numero]} · ${esc(ant.titulo[l])}</a>` : "<span></span>"}${sig ? `<a href="museo/${sig.slug}/" rel="next">${ROMANO[sig.numero]} · ${esc(sig.titulo[l])} ›</a>` : "<span></span>"}</nav>`;
}

// ---------- Fichas
function pieza(f, l, k) {
  const s = SALA[f.sala];
  const dato = v => v ? esc(k ? enGalego(v) : v) : "";
  // Solo los datos que constan
  const filas = [[["Autoría", "Autoría"], dato(f.autoria)], [["Fecha", "Data"], /^\d{4}-\d\d-\d\d$/.test(f.fecha || "") ? fecha(f.fecha, k) : dato(f.fecha)],
    [["Materiales", "Materiais"], esc((f.materiales || []).map(m => k ? enGalego(m) : m).join("; "))], [["Procedencia", "Procedencia"], dato(f.procedencia)], [["Estado", "Estado"], de(NIVEL, f.estado_verificacion, k)]].filter(x => x[1]);
  const porSaber = f.pendientes.filter(p => !/Fotografía autorizada|visor|facsímil|derechos de grabación|audiovisual autorizada/.test(p)).map(p => p === "Fotografía e inventario" ? "Inventario" : p);
  const ampl = f.descripcion_ampliada[l], hist = f.historia_documentada[l];
  return migas(k, [NOMBRE_MUSEO[k], "museo/"], [s.titulo[l], `museo/${s.slug}/`], [f.titulo[l]]) + subnav(k, "pieza")
    + `<header class="mu-cab"><p class="mu-ojo">${de(CATEGORIA, f.categoria, k)}</p><h1 tabindex="-1">${esc(f.titulo[l])}</h1><p class="mu-entrada">${esc(f.descripcion_breve[l])}</p></header>` + aviso(k)
    + `<div class="mu-dos">${lamina(s.numero, s.titulo[l])}<div><p>${esc(ampl)}</p>${hist !== ampl ? `<p>${esc(hist)}</p>` : ""}<dl class="mu-datos">${filas.map(([t, v]) => `<dt>${t[k]}</dt><dd>${v}</dd>`).join("")}</dl>${fuentes(f.fuentes, k)}`
    + (porSaber.length ? `<div class="mu-aviso"><p>${["Por investigar", "Por investigar"][k]}:</p><ul>${porSaber.map(p => `<li>${esc(k ? enGalego(p) : p)}</li>`).join("")}</ul></div>` : "") + `</div></div>`
    + (f.relacionadas.length ? `<section class="mu-bloque" aria-labelledby="mu-rel"><h2 id="mu-rel">${["Fichas relacionadas", "Fichas relacionadas"][k]}</h2>${piezas(f.relacionadas, k)}</section>` : "")
    + `<p class="mu-acciones"><a class="mu-btn sec" href="museo/${s.slug}/">${["Volver a la sala", "Volver á sala"][k]}</a><a class="mu-btn sec" href="museo/catalogo/">${["Catálogo", "Catálogo"][k]}</a></p>`;
}

// ---------- Catálogo
function catalogo(l, k) {
  const cats = [...new Set(M.catalogo.map(f => f.categoria))].sort((a, b) => de(CATEGORIA, a, k).localeCompare(de(CATEGORIA, b, k), l));
  const items = M.catalogo.map(f => tarjeta(`museo/pieza/${f.id}/`, `${de(CATEGORIA, f.categoria, k)} · ${de(NIVEL, f.estado_verificacion, k)}`, f.titulo[l], f.descripcion_breve[l],
    ` data-sala="${f.sala}" data-cat="${f.categoria}" data-q="${esc([f.titulo[l], f.descripcion_breve[l], f.descripcion_ampliada[l], f.autoria || "", f.procedencia || "", f.id].join(" "))}"`));
  const opciones = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  return migas(k, [NOMBRE_MUSEO[k], "museo/"], [["Catálogo", "Catálogo"][k]]) + subnav(k, "catalogo")
    + `<header class="mu-cab"><p class="mu-ojo">${["Colección documentada", "Colección documentada"][k]}</p><h1 tabindex="-1">${["Buscar en el catálogo", "Buscar no catálogo"][k]}</h1>`
    + `<p class="mu-entrada">${[`${M.catalogo.length} fichas sobre las imágenes, la Capilla, los tronos, los enseres, los documentos y las tradiciones.`, `${M.catalogo.length} fichas sobre as imaxes, a Capela, os tronos, os aveños, os documentos e as tradicións.`][k]}</p></header>` + aviso(k)
    + `<div class="mu-filtros solo-js" role="search"><label>${["Palabras", "Palabras"][k]}<input id="muQ" type="search" autocomplete="off" spellcheck="false" placeholder="${["Título, historia, autor…", "Título, historia, autor…"][k]}"></label>`
    + `<label>${["Sala", "Sala"][k]}<select id="muSala">${opciones("", ["Todas", "Todas"][k])}${M.salas.filter(s => M.catalogo.some(f => f.sala === s.id)).map(s => opciones(s.id, `${ROMANO[s.numero]} · ${s.titulo[l]}`)).join("")}</select></label>`
    + `<label>${["Tipo", "Tipo"][k]}<select id="muCat">${opciones("", ["Todos", "Todos"][k])}${cats.map(c => opciones(c, de(CATEGORIA, c, k))).join("")}</select></label></div>`
    + `<p class="mu-meta solo-js" id="muRes" role="status" aria-live="polite" data-uno="${["resultado", "resultado"][k]}" data-varios="${["resultados", "resultados"][k]}"></p>`
    + `<div id="muVacio" class="mu-vacio" hidden><p>${["No hay coincidencias. Cambia las palabras o los filtros.", "Non hai coincidencias. Cambia as palabras ou os filtros."][k]}</p><button type="button" class="mu-btn sec" id="muLimpiar">${["Quitar filtros", "Quitar filtros"][k]}</button></div>`
    + `<h2 class="u-sr">${["Fichas", "Fichas"][k]}</h2>` + rejilla(items, "mu-resultados");
}

// ---------- Cronología (en el orden del paquete; el futuro, siempre aparte)
const PERIODOS = [["antes", "1603–2004", "0000", "2005"], ["origenes", "2005–2011", "2005", "2012"], ["reciente", "2012–2026", "2012", "2027"]];
function hito(t, l, k) {
  return `<li id="${t.id}"><p class="mu-fecha"><time datetime="${t.fecha}">${fecha(t.fecha, k)}</time></p><h3>${esc(t.titulo[l])}</h3><p>${esc(t.descripcion[l])}</p>`
    + (t.futuro ? `<p class="mu-nivel"><span class="mu-etq futuro">${["Futuro · sin programa aprobado", "Futuro · sen programa aprobado"][k]}</span></p>` : "")
    + (t.tipo === "convocatoria" ? `<p class="mu-nivel"><span class="mu-etq futuro">${["Convocatoria: por sí sola no confirma que el acto se celebrase", "Convocatoria: por si soa non confirma que o acto se celebrase"][k]}</span></p>` : "")
    + nivel(t.certeza, k) + (t.piezas.length ? `<p class="mu-meta">${["Fichas", "Fichas"][k]}: ${t.piezas.map(id => `<a href="museo/pieza/${id}/">${esc(PIEZA[id].titulo[l])}</a>`).join(" · ")}</p>` : "") + fuentes(t.fuentes, k) + `</li>`;
}
function cronologia(l, k) {
  const pasado = M.cronologia.filter(t => !t.futuro);
  return migas(k, [NOMBRE_MUSEO[k], "museo/"], [["Cronología", "Cronoloxía"][k]]) + subnav(k, "cronologia")
    + `<header class="mu-cab"><p class="mu-ojo">1603 — 2031</p><h1 tabindex="-1">${["El tiempo de la Misericordia", "O tempo da Misericordia"][k]}</h1></header>` + aviso(k)
    + `<p class="mu-meta">${["Las referencias discrepantes sobre los tronos se explican en", "As referencias discrepantes sobre os tronos explícanse en"][k]} <a href="museo/${SALA.S3.slug}/#S3-P1">${esc(SALA.S3.titulo[l])}</a>.</p>`
    + `<div class="mu-filtros solo-js"><label>${["Periodo", "Período"][k]}<select id="muPeriodo"><option value="">${["Toda la historia", "Toda a historia"][k]}</option>${PERIODOS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}<option value="futuro">2031 · ${["Futuro", "Futuro"][k]}</option></select></label></div>`
    + `<p class="mu-meta solo-js" id="muRes" role="status" aria-live="polite" data-uno="${["hito", "fito"][k]}" data-varios="${["hitos", "fitos"][k]}"></p>`
    + PERIODOS.map(([v, t, desde, hasta]) => `<section class="mu-periodo" data-periodo="${v}" aria-labelledby="mu-p-${v}"><h2 id="mu-p-${v}">${t}</h2><ol class="mu-tiempo">${pasado.filter(x => x.fecha >= desde && x.fecha < hasta).map(x => hito(x, l, k)).join("")}</ol></section>`).join("")
    + `<section class="mu-periodo" data-periodo="futuro" aria-labelledby="mu-p-futuro"><h2 id="mu-p-futuro">${["Futuro", "Futuro"][k]}</h2><ol class="mu-tiempo">${M.cronologia.filter(t => t.futuro).map(x => hito(x, l, k)).join("")}</ol></section>`;
}

// ---------- Exposiciones (recorridos por etapas)
function exposicion(e, l, k) {
  const pasos = e.etapas.slice().sort((a, b) => a.orden - b.orden).map(x => PANEL[x.panel_ref]);
  const aqui = `museo/exposicion/${e.id}/`;
  return migas(k, [NOMBRE_MUSEO[k], "museo/"], [e.titulo[l]]) + subnav(k, "exposicion")
    + `<header class="mu-cab"><p class="mu-ojo">${["Recorrido temático", "Percorrido temático"][k]}</p><h1 tabindex="-1">${esc(e.titulo[l])}</h1><p class="mu-entrada">${esc(e.texto_curatorial[l])}</p></header>` + aviso(k)
    + `<nav class="mu-indice" aria-label="${["Etapas", "Etapas"][k]}"><ol>${pasos.map((p, i) => `<li><a href="${aqui}#etapa-${i + 1}">${esc(p.titulo[l])}</a></li>`).join("")}</ol></nav>`
    + pasos.map((p, i) => `<div class="mu-paso" id="etapa-${i + 1}"><p class="mu-num">${["Etapa", "Etapa"][k]} ${i + 1} / ${pasos.length}</p>${panel(p, l, k)}<p class="mu-pasar">${i ? `<a href="${aqui}#etapa-${i}">‹ ${["Etapa anterior", "Etapa anterior"][k]}</a>` : "<span></span>"}${i < pasos.length - 1 ? `<a href="${aqui}#etapa-${i + 2}">${["Etapa siguiente", "Etapa seguinte"][k]} ›</a>` : `<a href="museo/${p.sala.slug}/">${["Ir a la sala", "Ir á sala"][k]} ›</a>`}</p></div>`).join("")
    + (e.recurso_visual === "mapa-conceptual" ? lugares(["lugar", "devocion", "fundacion"], k, l) : "")
    + (e.recurso_visual === "cronologia" ? `<p class="mu-acciones"><a class="mu-btn sec" href="museo/cronologia/">${["Ver la cronología", "Ver a cronoloxía"][k]}</a></p>` : "")
    + (e.piezas.length ? `<section class="mu-bloque" aria-labelledby="mu-piezas"><h2 id="mu-piezas">${["Piezas del recorrido", "Pezas do percorrido"][k]}</h2>${piezas(e.piezas, k)}</section>` : "");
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
  pag("museo/", "inicio", [RAIZ_MIGA], [["Museo Digital", "Siete salas con la historia, el arte y la devoción de la Misericordia de Viveiro, con fichas, cronología, recorridos y fuentes visibles."],
    ["Museo Dixital", "Sete salas coa historia, a arte e a devoción da Misericordia de Viveiro, con fichas, cronoloxía, percorridos e fontes visibles."]], portada),
  ...M.salas.map(s => pag(`museo/${s.slug}/`, "sala", [RAIZ_MIGA, [[s.titulo.es, s.titulo.gl], `museo/${s.slug}/`]],
    ["es", "gl"].map(l => [s.titulo[l], M.seo[s.id].description[l], M.seo[s.id].title[l]]), (l, k) => sala(s, l, k))),
  pag("museo/catalogo/", "catalogo", [RAIZ_MIGA, [["Catálogo", "Catálogo"], "museo/catalogo/"]], [["Catálogo del museo", "Catálogo documental de la Misericordia de Viveiro: imágenes, Capilla, tronos, enseres y documentos, con buscador y filtros por sala y tipo."],
    ["Catálogo do museo", "Catálogo documental da Misericordia de Viveiro: imaxes, Capela, tronos, aveños e documentos, con buscador e filtros por sala e tipo."]], catalogo),
  pag("museo/cronologia/", "cronologia", [RAIZ_MIGA, [["Cronología", "Cronoloxía"], "museo/cronologia/"]], [["Cronología del museo", "Hitos de la Capilla y de la Cofradía de la Misericordia de Viveiro desde 1603, con el nivel de evidencia y las fuentes de cada uno."],
    ["Cronoloxía do museo", "Fitos da Capela e da Confraría da Misericordia de Viveiro desde 1603, co nivel de evidencia e as fontes de cada un."]], cronologia),
  ...M.catalogo.map(f => pag(`museo/pieza/${f.id}/`, "pieza", [RAIZ_MIGA, [[SALA[f.sala].titulo.es, SALA[f.sala].titulo.gl], `museo/${SALA[f.sala].slug}/`], [[f.titulo.es, f.titulo.gl], `museo/pieza/${f.id}/`]],
    ["es", "gl"].map(l => [f.titulo[l], recorta(`${f.titulo[l]}: ${f.descripcion_breve[l]} Ficha documental del ${l === "es" ? "Museo de la Misericordia de Viveiro, con fuentes" : "Museo da Misericordia de Viveiro, con fontes"}.`)]), (l, k) => pieza(f, l, k))),
  ...M.exposiciones.map(e => pag(`museo/exposicion/${e.id}/`, "exposicion", [RAIZ_MIGA, [[e.titulo.es, e.titulo.gl], `museo/exposicion/${e.id}/`]],
    ["es", "gl"].map(l => [e.titulo[l], recorta(e.texto_curatorial[l])]), (l, k) => exposicion(e, l, k)))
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

// ---------- Armazón: la cabecera, el menú, el selector de idioma y el pie de plantilla.html, sin ninguna fotografía
export function armazon(plantilla) {
  const entre = (a, b) => { const i = plantilla.indexOf(a), j = plantilla.indexOf(b, i); if (i < 0 || j < 0) throw new Error(`museo: no encuentro en plantilla.html el tramo «${a}»…«${b}»`); return plantilla.slice(i, j); };
  const menu = entre("// Menú móvil", '$("anio").textContent');
  const politica = entre("const esc = s => String(s)", "// Partes de la dirección")
    .replace(/const YT_API[^\n]*\n/, "").replace(/\n  createScriptURL:[^\n]*/, "").replace("createHTML: s => s,", "createHTML: s => s").replace(", createScriptURL: u => u", "");
  const guion = `<script>\nwindow.__web = 1;\n{\nconst $ = id => document.getElementById(id), root = document.documentElement, lang = () => root.dataset.lang;\n${politica}${menu}$("anio").textContent = new Date().getFullYear();\n${JS}\nwindow.__webLista = true;\n}\n</script>\n`;
  const ini = plantilla.indexOf('<main id="contenido"'), fin = plantilla.indexOf("</main>"), s0 = plantilla.indexOf("<script>\nwindow.__web"), s1 = plantilla.indexOf("</script>", s0);
  if (ini < 0 || fin < 0 || s0 < 0 || s1 < 0) throw new Error("museo: plantilla.html ha cambiado de estructura");
  let h = plantilla.slice(0, ini) + `<main id="contenido" tabindex="-1" class="mu"><div class="mu-in"><!--museo--></div>\n` + plantilla.slice(fin, s0) + guion + plantilla.slice(s1 + "</script>".length + 1);
  h = h.replace(/\n<div class="visor" id="visor"[^\n]*/, "");   // visor de fotos de la galería
  h = h.replace(/<a class="escudo"[\s\S]*?<\/a>/, "").replace(/<img\b[^>]*>/g, "").replace(/<div class="foto" aria-hidden="true"><\/div>/, "");
  // Fondos fotográficos de la cabecera, el menú y el pie: fuera
  h = h.replace(/<style>[\s\S]*?<\/style>/g, c => c.replace(/image-set\((?:[^()]|\([^()]*\))*url\(img\/(?:[^()]|\([^()]*\))*\)/g, "none").replace(/url\(img\/[^)]*\)/g, "none"));
  const usados = new Set((h.replace(/<style>[\s\S]*?<\/style>/g, "") + MJS + JS).match(/[A-Za-z_][\w-]*/g));
  h = h.replace(/<style>([\s\S]*?)<\/style>\n?/g, (_, c) => { const p = podar(c.replace(/\/\*[\s\S]*?\*\//g, ""), usados); return p ? `<style>\n${p}</style>\n` : ""; });
  h = h.replace("</head>", `<style>\n${CSS}</style>\n</head>`).replace("<body>", '<body class="museo">');
  h = h.replace('<li><a href="la-cofradia/"><span', '<li><a class="activo" href="la-cofradia/"><span');
  return h;
}
