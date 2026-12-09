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

// Fuentes: si la web ya tiene esa información en una página propia, se enlaza la propia (no se duplica el archivo)
const urlFuente = (id, f) => /^A\d{4}$/.test(id) ? `noticias/archivo/${id.slice(1)}/` : id === "WEB" ? "historia/" : id === "RRI" ? "documentacion/" : id === "RUTA" ? "procesion/#itinerario" : id === "GAL" ? "galeria/" : f.url;
// Niveles que el visitante debe ver junto al texto: afectan a una atribución, a una fecha o a si algo es tradición o proyecto.
const VISIBLE = new Set(["discrepancia_documentada", "tradicion_recogida_en_documento", "relato_devocional", "propuesta_futura", "hemeroteca_citada_no_cotejada", "convocatoria_y_testimonio_indexados", "calculo_calendario"]);
const etiqueta = (c, k) => VISIBLE.has(c) ? `<p class="etq mu-nivel">${de(NIVEL, c, k)}</p>` : "";
const NOMBRE_MUSEO = ["Museo Digital", "Museo Dixital"];
const TXT = {
  doc: ["Documentación y fuentes", "Documentación e fontes"], nivel: ["Nivel de evidencia", "Nivel de evidencia"], notas: ["Notas", "Notas"], pend: ["Datos por investigar", "Datos por investigar"],
  leer: ["Ver", "Ver"], entrar: ["Entrar", "Entrar"], recorrer: ["Recorrer", "Percorrer"]
};
const docsIntro = ["Notas de investigación, discrepancias entre fuentes y datos pendientes de cada apartado.", "Notas de investigación, discrepancias entre fontes e datos pendentes de cada apartado."];
const fuentes = (ids, k) => {
  if (!ids.length) return "";
  const li = ids.map(id => {
    const f = M.fuentes[id]; if (!f) throw new Error("museo: fuente desconocida " + id);
    const u = urlFuente(id, f), gl = k ? GL.fuentes[id] : null;
    const t = `<span${k && !gl ? ' lang="es"' : ""}>${esc(gl || f.titulo)}</span>`;
    return `<li>${u ? `<a href="${esc(u)}"${u.startsWith("https:") ? ' rel="noopener"' : ""}>${t}</a>` : t}${de(ACCESO, f.acceso, k) ? ` <span class="mu-acceso">· ${de(ACCESO, f.acceso, k)}</span>` : ""}</li>`;
  }).join("");
  return `<p class="mu-sub-t">${["Fuentes", "Fontes"][k]}</p><ul class="mu-fuentes">${li}</ul>`;
};
const lista = xs => xs.length ? `<ul class="mu-notas">${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
// Un apartado de «Documentación y fuentes»: nivel de evidencia, notas, datos pendientes y fuentes
const doc = (k, l, { titulo, nivel: n, notas = [], pend = [], fuentes: fs = [] }) => {
  const cuerpo = (n ? `<p class="mu-meta">${TXT.nivel[k]}: <strong>${de(NIVEL, n, k)}</strong></p>` : "")
    + (notas.length ? `<p class="mu-sub-t">${TXT.notas[k]}</p>${lista(notas)}` : "") + (pend.length ? `<p class="mu-sub-t">${TXT.pend[k]}</p>${lista(pend)}` : "") + fuentes(fs, k);
  return cuerpo ? `<div class="mu-doc">${titulo ? `<h3>${esc(titulo)}</h3>` : ""}${cuerpo}</div>` : "";
};
const seccionDocs = (k, apartados) => {
  const x = apartados.filter(Boolean).join("");
  return x ? `<section class="mu-docs" id="documentacion-y-fuentes" aria-labelledby="mu-docs-t"><h2 id="mu-docs-t">${TXT.doc[k]}</h2><p class="nota">${docsIntro[k]}</p><div class="mu-docs-g">${x}</div></section>` : "";
};
const subnav = (k, actual) => `<nav class="subnav" aria-label="${["Secciones del museo", "Seccións do museo"][k]}">${[
  ["museo/", ["Presentación", "Presentación"], "inicio"], ["museo/#salas", ["Salas", "Salas"], "sala"], ["museo/catalogo/", ["Catálogo", "Catálogo"], "catalogo"],
  ["museo/cronologia/", ["Cronología", "Cronoloxía"], "cronologia"], ["museo/#exposiciones", ["Recorridos", "Percorridos"], "exposicion"]
].map(([u, t, v]) => `<a href="${u}"${v === actual ? ' aria-current="page"' : ""}>${t[k]}</a>`).join("")}</nav>`;
const aviso = k => APROBADO ? "" : `<p class="nota mu-revision">${["Edición en revisión: los textos están pendientes de la revisión institucional final y de la revisión del gallego.",
  "Edición en revisión: os textos están pendentes da revisión institucional final e da revisión do galego."][k]}</p>`;
// Cabecera de página común a toda la web (.cabpag): ruta, título, entradilla y subnavegación del museo
const cab = (k, ruta, h1, lema, actual) => `<div class="cabpag"><div class="in"><nav class="miga" aria-label="${["Ruta de navegación", "Ruta de navegación"][k]}"><a href="./">Inicio</a> › ${ruta.map(([t, u]) => u ? `<a href="${u}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`).join(" › ")}</nav>`
  + `<h1 tabindex="-1">${esc(h1)}</h1>${lema ? `<p class="mu-lema">${lema}</p>` : ""}${subnav(k, actual)}</div></div>`;
const MUSEO = k => [NOMBRE_MUSEO[k], "museo/"];
const cuerpo = (...partes) => `<div class="in bloque mu-cuerpo">${partes.filter(Boolean).join("")}</div>`;
const tarjeta = (url, arriba, titulo, texto, leer, extra = "") => `<a class="tarjeta" href="${url}"${extra}><div class="txt"><span class="etq">${arriba}</span><h3>${esc(titulo)}</h3>${texto ? `<p>${esc(texto)}</p>` : ""}<span class="leer">${leer} →</span></div></a>`;
const rejilla = (items, clase = "") => `<div class="grid mu-g3 ${clase}">${items.join("")}</div>`;
const piezas = (ids, k) => ids.length ? rejilla(ids.map(id => { const f = PIEZA[id]; return tarjeta(`museo/pieza/${id}/`, de(CATEGORIA, f.categoria, k), f.titulo[k ? "gl" : "es"], f.descripcion_breve[k ? "gl" : "es"], TXT.leer[k]); })) : "";
const salas = (k) => rejilla(M.salas.map(s => tarjeta(`museo/${s.slug}/`, `${["Sala", "Sala"][k]} ${ROMANO[s.numero]}`, s.titulo[k ? "gl" : "es"], s.subtitulo[k ? "gl" : "es"], TXT.entrar[k])), "mu-salas");
const seccion = (id, titulo, cont) => `<section class="mu-sec" id="${id}" aria-labelledby="${id}-t"><h2 id="${id}-t">${esc(titulo)}</h2>${cont}</section>`;

// ---------- Portada
function portada(l, k) {
  const hito = ["T-015", "T-018", "T-020", "T-024", "T-030"].map(id => M.cronologia.find(t => t.id === id));
  return cab(k, [[NOMBRE_MUSEO[k]]], NOMBRE_MUSEO[k], ["Historia, arte y devoción de la Misericordia. Siete salas para mirar de cerca lo que nos une.", "Historia, arte e devoción da Misericordia. Sete salas para mirar de preto o que nos une."][k], "inicio")
    + cuerpo(aviso(k),
      `<div class="dos mu-intro"><div><svg class="orn" aria-hidden="true"><use href="#orn"/></svg><h2>${["Una memoria que sigue viva", "Unha memoria que segue viva"][k]}</h2>`
      + `<p>${["Desde la escritura de la Capilla en 1603 hasta la Cofradía de hoy: las imágenes, los tronos, los enseres, los documentos y las tradiciones que han llegado hasta nosotros, contados sala a sala.", "Desde a escritura da Capela en 1603 ata a Confraría de hoxe: as imaxes, os tronos, os aveños, os documentos e as tradicións que chegaron ata nós, contados sala a sala."][k]}</p>`
      + `<p class="mu-acciones"><a class="btn lleno" href="museo/#salas">${["Entrar en las salas", "Entrar nas salas"][k]}</a> <a class="btn" href="museo/cronologia/">${["Recorrer la historia", "Percorrer a historia"][k]}</a></p></div>`
      + `<dl class="cifras"><div><dt>1603</dt><dd>${["Escritura de la Capilla", "Escritura da Capela"][k]}</dd></div><div><dt>7</dt><dd>${["Salas", "Salas"][k]}</dd></div><div><dt>${M.catalogo.length}</dt><dd>${["Fichas del catálogo", "Fichas do catálogo"][k]}</dd></div><div><dt>${M.exposiciones.length}</dt><dd>${["Recorridos temáticos", "Percorridos temáticos"][k]}</dd></div></dl></div>`,
      seccion("salas", ["Siete puertas a nuestra historia", "Sete portas á nosa historia"][k], salas(k)),
      seccion("hitos", ["Cinco fechas para empezar", "Cinco datas para comezar"][k], `<ol class="linea mu-linea">${hito.map(t => `<li><span class="a">${t.fecha.slice(0, 4)}</span><h3><a href="museo/cronologia/#${t.id}">${esc(t.titulo[l])}</a></h3></li>`).join("")}</ol><p class="mu-acciones"><a class="btn" href="museo/cronologia/">${["Ver toda la cronología", "Ver toda a cronoloxía"][k]}</a></p>`),
      seccion("exposiciones", ["Cinco recorridos temáticos", "Cinco percorridos temáticos"][k], rejilla(M.exposiciones.map((e, i) => tarjeta(`museo/exposicion/${e.id}/`, `${["Recorrido", "Percorrido"][k]} ${i + 1}`, e.titulo[l], e.texto_curatorial[l], TXT.recorrer[k])), "mu-expos")),
      seccion("coleccion", ["Colección documentada", "Colección documentada"][k], `<p>${[`${M.catalogo.length} fichas sobre las imágenes, la Capilla, los tronos, los documentos y las tradiciones, con buscador y filtros.`, `${M.catalogo.length} fichas sobre as imaxes, a Capela, os tronos, os documentos e as tradicións, con buscador e filtros.`][k]}</p><p class="mu-acciones"><a class="btn lleno" href="museo/catalogo/">${["Buscar en el catálogo", "Buscar no catálogo"][k]}</a></p>`));
}

// ---------- Salas
const panel = (p, l, k) => `<section class="mu-panel" id="${p.id}" aria-labelledby="${p.id}-t"><h2 id="${p.id}-t">${esc(p.titulo[l])}</h2><p>${esc(p.texto[l])}</p>${etiqueta(p.estado, k)}</section>`;
const docPanel = (p, l, k) => doc(k, l, { titulo: p.titulo[l], nivel: p.estado, notas: notasDe(p.id, l), fuentes: p.fuentes });
function lugares(tipos, k, l) {
  const x = M.lugares.filter(p => tipos.includes(p.tipo));
  return seccion("lugares", ["Lugares de esta historia", "Lugares desta historia"][k], `<ul class="mu-lugares">${x.map(p => `<li><span class="etq">${de(LUGAR, p.tipo, k)}</span><strong>${esc(p.nombre[l])}</strong></li>`).join("")}</ul>`);
}
const capilla = (k, l) => seccion("recorrido-capilla", ["Recorrido por la Capilla", "Percorrido pola Capela"][k],
  `<p>${["Seis paradas para leer el edificio, de la fachada al altar.", "Seis paradas para ler o edificio, da fachada ao altar."][k]}</p><ol class="linea mu-linea">${M.capilla.map((id, i) => `<li><span class="a">${dos(i + 1)}</span><h3><a href="museo/pieza/${id}/">${esc(PIEZA[id].titulo[l])}</a></h3><p>${esc(PIEZA[id].descripcion_ampliada[l])}</p></li>`).join("")}</ol>`);
const observar = (k, l) => seccion("observar", ["Detalles para observar", "Detalles para observar"][k],
  M.puntos.map(g => `<h3><a href="museo/pieza/${g.pieza}/">${esc(PIEZA[g.pieza].titulo[l])}</a></h3><dl class="mu-datos">${g.puntos.map(p => `<dt>${esc(p.titulo[l])}</dt><dd>${esc(p.texto[l])}</dd>`).join("")}</dl>`).join(""));
function recorrido(k, l) {
  const t = RECORRIDO.tramos, d = p => p.map(q => q.join(",")).join(" ");
  return seccion("recorrido", ["Del puente a la ciudad", "Da ponte á cidade"][k], `<p class="nota">${["Esquema orientativo. El recorrido de 2027 aún no está confirmado.", "Esquema orientativo. O percorrido de 2027 aínda non está confirmado."][k]}</p>`
    + `<div class="dos"><svg class="mu-plano" viewBox="240 250 400 1190" aria-hidden="true" focusable="false">${t.map(s => s.puntos.length > 1 ? `<polyline data-tramo="${esc(s.id)}" points="${d(s.puntos)}"/>` : `<circle data-tramo="${esc(s.id)}" cx="${s.puntos[0][0]}" cy="${s.puntos[0][1]}" r="14"/>`).join("")}</svg>`
    + `<ol class="mu-tramos">${t.map((s, i) => `<li><button type="button" class="mu-tramo" data-tramo="${esc(s.id)}" aria-pressed="false" disabled><span class="etq">${i + 1}</span> ${esc(s[l])}</button></li>`).join("")}</ol></div>`)
    + seccion("cortejo", ["Tres referencias del cortejo de 2026", "Tres referencias do cortexo de 2026"][k], `<p>${esc(M.cortejo.nota[l])}</p>`
    + `<ol class="linea mu-linea">${M.cortejo.grupos.map((g, i) => `<li><span class="a">${dos(i + 1)}</span><h3>${esc(g.titulo[l])}</h3><p lang="es">${esc(g.banda_2026)}</p></li>`).join("")}</ol>`);
}
const MAS = { S1: [], S2: [], S3: [], S4: [["historia/", ["Historia y patrimonio", "Historia e patrimonio"]]], S5: [], S6: [["procesion/", ["Información de la procesión", "Información da procesión"]]], S7: [["noticias/archivo/", ["Archivo histórico de noticias", "Arquivo histórico de novas"]], ["documentacion/", ["Documentación oficial", "Documentación oficial"]]] };
const EXTRAS = { S1: ["observar", ["Detalles para observar", "Detalles para observar"]], S2: ["recorrido-capilla", ["Recorrido por la Capilla", "Percorrido pola Capela"]], S3: ["lugares", ["Lugares de esta historia", "Lugares desta historia"]], S5: ["lugares", ["Lugares de esta historia", "Lugares desta historia"]], S6: ["recorrido", ["Del puente a la ciudad", "Da ponte á cidade"]] };
function sala(s, l, k) {
  const i = M.salas.indexOf(s), ant = M.salas[i - 1], sig = M.salas[i + 1];
  const extra = { S1: () => observar(k, l), S2: () => capilla(k, l), S3: () => lugares(["procedencia_trono", "taller"], k, l), S5: () => lugares(["lugar", "devocion", "fundacion"], k, l), S6: () => recorrido(k, l) }[s.id];
  const indice = [...s.paneles.map(p => [p.id, p.titulo[l]]), ...(EXTRAS[s.id] ? [[EXTRAS[s.id][0], EXTRAS[s.id][1][k]]] : []), ...(s.piezas.length ? [["piezas", ["Piezas de esta sala", "Pezas desta sala"][k]]] : []), ["documentacion-y-fuentes", TXT.doc[k]]];
  const lado = `<aside class="mu-lado" aria-label="${["En esta sala", "Nesta sala"][k]}"><p class="etq">${["En esta sala", "Nesta sala"][k]}</p><ul>${indice.map(([id, t]) => `<li><a href="museo/${s.slug}/#${id}">${esc(t)}</a></li>`).join("")}</ul>`
    + (MAS[s.id].length ? `<p class="etq">${["Más en la web", "Máis na web"][k]}</p><ul>${MAS[s.id].map(([u, t]) => `<li><a href="${u}">${t[k]}</a></li>`).join("")}</ul>` : "") + `</aside>`;
  return cab(k, [MUSEO(k), [s.titulo[l]]], s.titulo[l], `<span class="etq">${["Sala", "Sala"][k]} ${ROMANO[s.numero]}</span> ${esc(s.subtitulo[l])}`, "sala")
    + cuerpo(aviso(k), `<div class="dos mu-sala"><div class="mu-texto">${s.paneles.map(p => panel(p, l, k)).join("")}</div>${lado}</div>`, extra && extra(),
      s.piezas.length ? seccion("piezas", ["Piezas de esta sala", "Pezas desta sala"][k], piezas(s.piezas, k)) : "",
      seccionDocs(k, [...s.paneles.map(p => docPanel(p, l, k)), ...(extra && s.id === "S6" ? [doc(k, l, { titulo: ["Cortejo", "Cortexo"][k], notas: notasDe("cortejo", l), fuentes: M.cortejo.fuentes })] : []),
        ...(s.id === "S3" || s.id === "S5" ? [doc(k, l, { titulo: ["Lugares", "Lugares"][k], fuentes: [...new Set(M.lugares.filter(p => (s.id === "S3" ? ["procedencia_trono", "taller"] : ["lugar", "devocion", "fundacion"]).includes(p.tipo)).flatMap(p => p.fuentes))] })] : [])]),
      `<nav class="mu-pasar" aria-label="${["Otras salas", "Outras salas"][k]}">${ant ? `<a class="btn" href="museo/${ant.slug}/" rel="prev">‹ ${ROMANO[ant.numero]} · ${esc(ant.titulo[l])}</a>` : "<span></span>"}${sig ? `<a class="btn" href="museo/${sig.slug}/" rel="next">${ROMANO[sig.numero]} · ${esc(sig.titulo[l])} ›</a>` : "<span></span>"}</nav>`);
}

// ---------- Fichas
const CON_AUTORIA = new Set(["escultura", "pintura", "pintura_mural", "orfebreria", "trono", "enser", "arquitectura"]);
function pieza(f, l, k) {
  const s = SALA[f.sala];
  const dato = v => v ? esc(k ? enGalego(v) : v) : "";
  const sin = ["Sin documentar", "Sen documentar"][k];
  const documental = CON_AUTORIA.has(f.categoria);
  const filas = [[["Sala", "Sala"], `<a href="museo/${s.slug}/">${ROMANO[s.numero]} · ${esc(s.titulo[l])}</a>`], [["Autoría", "Autoría"], dato(f.autoria) || (documental ? sin : "")],
    [["Fecha", "Data"], /^\d{4}-\d\d-\d\d$/.test(f.fecha || "") ? fecha(f.fecha, k) : dato(f.fecha) || (documental && f.estado_verificacion !== "discrepancia_documentada" ? sin : "")],
    [["Materiales", "Materiais"], esc((f.materiales || []).map(m => k ? enGalego(m) : m).join("; "))], [["Procedencia", "Procedencia"], dato(f.procedencia)],
    [["Estado", "Estado"], VISIBLE.has(f.estado_verificacion) ? de(NIVEL, f.estado_verificacion, k) : ""]].filter(x => x[1]);
  const porSaber = f.pendientes.filter(p => !/Fotografía autorizada|visor|facsímil|derechos de grabación|audiovisual autorizada/.test(p)).map(p => p === "Fotografía e inventario" ? "Inventario" : p).map(p => k ? enGalego(p) : p);
  const ampl = f.descripcion_ampliada[l], hist = f.historia_documentada[l], breve = f.descripcion_breve[l];
  const textos = [ampl, hist].filter((x, i, a) => x !== breve && a.indexOf(x) === i);
  return cab(k, [MUSEO(k), [s.titulo[l], `museo/${s.slug}/`], [f.titulo[l]]], f.titulo[l], `<span class="etq">${de(CATEGORIA, f.categoria, k)}</span> ${esc(breve)}`, "pieza")
    + cuerpo(aviso(k), `<div class="dos mu-pieza"><div class="mu-texto">${textos.map(x => `<p class="mu-lead">${esc(x)}</p>`).join("")}</div><div class="mu-ficha"><dl class="mu-datos">${filas.map(([t, v]) => `<dt>${t[k]}</dt><dd>${v}</dd>`).join("")}</dl></div></div>`,
      f.relacionadas.length ? seccion("rel", ["Fichas relacionadas", "Fichas relacionadas"][k], piezas(f.relacionadas, k)) : "",
      seccionDocs(k, [doc(k, l, { nivel: f.estado_verificacion, notas: notasDe(f.id, l), pend: porSaber, fuentes: f.fuentes })]),
      `<p class="mu-acciones"><a class="btn" href="museo/${s.slug}/">${["Volver a la sala", "Volver á sala"][k]}</a> <a class="btn" href="museo/catalogo/">${["Catálogo", "Catálogo"][k]}</a></p>`);
}

// ---------- Catálogo
function catalogo(l, k) {
  const cats = [...new Set(M.catalogo.map(f => f.categoria))].sort((a, b) => de(CATEGORIA, a, k).localeCompare(de(CATEGORIA, b, k), l));
  const items = M.catalogo.map(f => tarjeta(`museo/pieza/${f.id}/`, de(CATEGORIA, f.categoria, k), f.titulo[l], f.descripcion_breve[l], TXT.leer[k],
    ` data-sala="${f.sala}" data-cat="${f.categoria}" data-q="${esc([f.titulo[l], f.descripcion_breve[l], f.descripcion_ampliada[l], f.autoria || "", f.procedencia || "", f.id].join(" "))}"`));
  const opciones = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  return cab(k, [MUSEO(k), [["Catálogo", "Catálogo"][k]]], ["Catálogo", "Catálogo"][k], [`${M.catalogo.length} fichas sobre las imágenes, la Capilla, los tronos, los enseres, los documentos y las tradiciones.`, `${M.catalogo.length} fichas sobre as imaxes, a Capela, os tronos, os aveños, os documentos e as tradicións.`][k], "catalogo")
    + cuerpo(aviso(k), `<div class="mu-filtros solo-js" role="search"><label>${["Palabras", "Palabras"][k]}<input id="muQ" type="search" autocomplete="off" spellcheck="false" placeholder="${["Título, historia, autor…", "Título, historia, autor…"][k]}"></label>`
      + `<label>${["Sala", "Sala"][k]}<select id="muSala">${opciones("", ["Todas", "Todas"][k])}${M.salas.filter(s => M.catalogo.some(f => f.sala === s.id)).map(s => opciones(s.id, `${ROMANO[s.numero]} · ${s.titulo[l]}`)).join("")}</select></label>`
      + `<label>${["Tipo", "Tipo"][k]}<select id="muCat">${opciones("", ["Todos", "Todos"][k])}${cats.map(c => opciones(c, de(CATEGORIA, c, k))).join("")}</select></label></div>`
      + `<p class="nota solo-js" id="muRes" role="status" aria-live="polite" data-uno="${["resultado", "resultado"][k]}" data-varios="${["resultados", "resultados"][k]}"></p>`
      + `<div id="muVacio" class="mu-vacio" hidden><p>${["No hay coincidencias. Cambia las palabras o los filtros.", "Non hai coincidencias. Cambia as palabras ou os filtros."][k]}</p><button type="button" class="btn" id="muLimpiar">${["Quitar filtros", "Quitar filtros"][k]}</button></div>`
      + `<h2 class="u-sr">${["Fichas", "Fichas"][k]}</h2>` + rejilla(items, "mu-resultados"));
}

// ---------- Cronología (en el orden del paquete; el futuro, siempre aparte)
const PERIODOS = [["antes", "1603–2004", "0000", "2005"], ["origenes", "2005–2011", "2005", "2012"], ["reciente", "2012–2026", "2012", "2027"]];
function hito(t, l, k) {
  const completa = t.fecha.length > 4, aviso = t.tipo === "convocatoria" ? `<p class="etq mu-nivel">${["Convocatoria: por sí sola no confirma que el acto se celebrase", "Convocatoria: por si soa non confirma que o acto se celebrase"][k]}</p>` : "";
  const d = doc(k, l, { nivel: t.certeza, notas: notasDe(t.id, l), fuentes: t.fuentes });
  return `<li id="${t.id}"${t.futuro ? ' class="futuro"' : ""}><span class="a">${t.fecha.slice(0, 4)}</span>${completa ? `<span class="f"><time datetime="${t.fecha}">${fecha(t.fecha, k)}</time></span>` : ""}<h3>${esc(t.titulo[l])}</h3><p>${esc(t.descripcion[l])}</p>`
    + (t.futuro ? `<p class="etq mu-nivel">${["Futuro · sin programa aprobado", "Futuro · sen programa aprobado"][k]}</p>` : "") + aviso + etiqueta(t.certeza, k)
    + (t.piezas.length ? `<p class="nota">${["Fichas", "Fichas"][k]}: ${t.piezas.map(id => `<a href="museo/pieza/${id}/">${esc(PIEZA[id].titulo[l])}</a>`).join(" · ")}</p>` : "")
    + (d ? `<details class="mu-det"><summary>${TXT.doc[k]}</summary>${d}</details>` : "") + `</li>`;
}
function cronologia(l, k) {
  const pasado = M.cronologia.filter(t => !t.futuro);
  return cab(k, [MUSEO(k), [["Cronología", "Cronoloxía"][k]]], ["Cronología", "Cronoloxía"][k], ["Desde la escritura de la Capilla en 1603 hasta los proyectos de 2031.", "Desde a escritura da Capela en 1603 ata os proxectos de 2031."][k], "cronologia")
    + cuerpo(aviso(k), `<p class="nota">${["Las referencias discrepantes sobre los tronos se explican en", "As referencias discrepantes sobre os tronos explícanse en"][k]} <a href="museo/${SALA.S3.slug}/#S3-P1">${esc(SALA.S3.titulo[l])}</a>.</p>`
      + `<div class="mu-filtros solo-js"><label>${["Periodo", "Período"][k]}<select id="muPeriodo"><option value="">${["Toda la historia", "Toda a historia"][k]}</option>${PERIODOS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}<option value="futuro">2031 · ${["Futuro", "Futuro"][k]}</option></select></label></div>`
      + `<p class="nota solo-js" id="muRes" role="status" aria-live="polite" data-uno="${["hito", "fito"][k]}" data-varios="${["hitos", "fitos"][k]}"></p>`
      + PERIODOS.map(([v, t, desde, hasta]) => `<section class="mu-periodo" data-periodo="${v}" aria-labelledby="mu-p-${v}"><h2 id="mu-p-${v}">${t}</h2><ol class="linea mu-linea">${pasado.filter(x => x.fecha >= desde && x.fecha < hasta).map(x => hito(x, l, k)).join("")}</ol></section>`).join("")
      + `<section class="mu-periodo" data-periodo="futuro" aria-labelledby="mu-p-futuro"><h2 id="mu-p-futuro">${["Futuro", "Futuro"][k]}</h2><ol class="linea mu-linea">${M.cronologia.filter(t => t.futuro).map(x => hito(x, l, k)).join("")}</ol></section>`);
}

// ---------- Exposiciones (recorridos por etapas)
function exposicion(e, l, k) {
  const pasos = e.etapas.slice().sort((a, b) => a.orden - b.orden).map(x => PANEL[x.panel_ref]);
  const aqui = `museo/exposicion/${e.id}/`;
  const lado = `<aside class="mu-lado" aria-label="${["Etapas", "Etapas"][k]}"><p class="etq">${["Etapas", "Etapas"][k]}</p><ol>${pasos.map((p, i) => `<li><a href="${aqui}#etapa-${i + 1}">${esc(p.titulo[l])}</a></li>`).join("")}</ol></aside>`;
  return cab(k, [MUSEO(k), [e.titulo[l]]], e.titulo[l], esc(e.texto_curatorial[l]), "exposicion")
    + cuerpo(aviso(k), `<div class="dos mu-sala"><div class="mu-texto">` + pasos.map((p, i) => `<div class="mu-paso" id="etapa-${i + 1}"><p class="etq">${["Etapa", "Etapa"][k]} ${i + 1} / ${pasos.length}</p>${panel(p, l, k)}<p class="mu-pasar">${i ? `<a href="${aqui}#etapa-${i}">‹ ${["Etapa anterior", "Etapa anterior"][k]}</a>` : "<span></span>"}${i < pasos.length - 1 ? `<a href="${aqui}#etapa-${i + 2}">${["Etapa siguiente", "Etapa seguinte"][k]} ›</a>` : `<a href="museo/${p.sala.slug}/">${["Ir a la sala", "Ir á sala"][k]} ›</a>`}</p></div>`).join("") + `</div>${lado}</div>`,
      e.recurso_visual === "mapa-conceptual" ? lugares(["lugar", "devocion", "fundacion"], k, l) : "",
      e.recurso_visual === "cronologia" ? `<p class="mu-acciones"><a class="btn" href="museo/cronologia/">${["Ver la cronología", "Ver a cronoloxía"][k]}</a></p>` : "",
      e.piezas.length ? seccion("piezas", ["Piezas del recorrido", "Pezas do percorrido"][k], piezas(e.piezas, k)) : "",
      seccionDocs(k, pasos.map(p => docPanel(p, l, k))));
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
