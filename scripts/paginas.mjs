#!/usr/bin/env node
// Genera las páginas de la web a partir de plantilla.html.
//
// Cada sección y cada noticia tiene su propia dirección (…/procesion/, …/noticias/nueva-web/) y su
// propio archivo, con título, descripción, imagen para redes y datos para buscadores. Todas son la misma
// web: al navegar dentro de ella no se recarga la página.
//
// Uso:  node scripts/paginas.mjs        (tras cambiar plantilla.html, una noticia o las fotos)
// Si se añaden o cambian fotos, antes:   python3 scripts/imagenes.py
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { datosManager, datosCarrera, cargarMotor, ARCHIVOS_MANAGER } from "./juegos_datos.mjs";

// Dirección pública de la web. Si la Cofradía estrena dominio propio, basta con cambiarla aquí y volver a generar.
const SITIO = "https://edgaarfdez.github.io/misericordia-viveiro/";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const plantilla = readFileSync(join(BASE, "plantilla.html"), "utf8");
const IMG = JSON.parse(readFileSync(join(BASE, "datos/imagenes.json"), "utf8"));
const leer = f => JSON.parse(readFileSync(join(BASE, "datos", f), "utf8"));
const SITIO_D = leer("sitio.json"), NOTICIAS = leer("noticias.json"), GALERIA = leer("galeria.json"), RECORRIDO = leer("recorrido.json");
// Archivo histórico (datos/archivo/AAAA.json, generados por scripts/archivo/publicar_archivo.py): fichas
// documentales del blog antiguo. No van dentro de DATOS (no pesan en el resto de páginas): cada año es su página.
const DIR_ARC = join(BASE, "datos/archivo");
const ARC_IND = existsSync(join(DIR_ARC, "indice.json")) ? JSON.parse(readFileSync(join(DIR_ARC, "indice.json"), "utf8")) : null;
const ARC = ARC_IND ? Object.keys(ARC_IND.anios).sort().map(a => JSON.parse(readFileSync(join(DIR_ARC, a + ".json"), "utf8"))) : [];
if (NOTICIAS.some(n => n.id === "archivo")) throw new Error("datos/noticias.json: el id «archivo» está reservado para el archivo histórico");
const esc0 = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
for (const [k, v] of Object.entries({ ...SITIO_D.redes, mapa: SITIO_D.sede.mapa }))
  if (!/^https:\/\/[^\s"<>]+$/.test(v)) throw new Error(`datos/sitio.json: el enlace «${k}» debe empezar por https:// (${v})`);
if (!/^\d{9,15}$/.test(SITIO_D.contacto.whatsapp)) throw new Error("datos/sitio.json: whatsapp debe ser solo cifras, con prefijo de país (p. ej. 34600000000)");
const misa = SITIO_D.semanal[0] || { hora: "", dias: ["", ""] };
// Documentación oficial (datos/documentos.json): solo se enlaza lo marcado como publicado; el tamaño sale del archivo
const DOCS = leer("documentos.json").documentos;
for (const d of DOCS) {
  if (!/^documentos\/[a-z0-9-]+\.pdf$/.test(d.archivo)) throw new Error(`datos/documentos.json: archivo no válido (${d.archivo})`);
  if (!existsSync(join(BASE, d.archivo))) throw new Error(`datos/documentos.json: falta ${d.archivo}`);
  d.bytes = statSync(join(BASE, d.archivo)).size;
}
const DOC = Object.fromEntries(DOCS.map(d => [d.id, d]));
// Historia y patrimonio: texto largo que solo va en su propia página (secciones/historia.html)
const HISTORIA = readFileSync(join(BASE, "secciones/historia.html"), "utf8");
const SEC = SITIO_D.secretaria;
// Donativos: el bloque solo aparece cuando la Cofradía facilita su código Bizum (5 cifras, el de las entidades sin ánimo de lucro)
const DON = SITIO_D.donativos || { bizum: "", texto: ["", ""] };
if (DON.bizum && !/^\d{5}$/.test(DON.bizum)) throw new Error("datos/sitio.json: donativos.bizum debe tener 5 cifras (o quedar vacío)");
for (const c of SEC.correos) if (!/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(c)) throw new Error(`datos/sitio.json: correo no válido (${c})`);

// ---------- Juegos (datos/juegos/juegos.json): cada juego publicado es su propia página, con su HTML, estilos y
// scripts de secciones/juegos/, que solo van en esa página (el resto de la web no carga nada de los juegos).
const DIR_JUEGOS = join(BASE, "secciones/juegos");
const JUEGOS = JSON.parse(readFileSync(join(BASE, "datos/juegos/juegos.json"), "utf8")).juegos.filter(j => j.publicado === true);
const MOTOR = (() => { const ctx = { console }; vm.createContext(ctx); vm.runInContext(readFileSync(join(DIR_JUEGOS, "motor-preguntas.js"), "utf8"), ctx); return ctx.MotorPreguntas; })();
for (const j of JUEGOS) {
  if (!/^[a-z][a-z0-9-]*$/.test(j.id) || j.ruta !== `juegos/${j.id}/`) throw new Error(`datos/juegos/juegos.json: id o ruta no válidos (${j.id})`);
  for (const f of [j.html, j.css, ...j.scripts]) if (!/^[a-z0-9-]+\.(html|css|js)$/.test(f) || !existsSync(join(DIR_JUEGOS, f))) throw new Error(`datos/juegos/juegos.json: falta secciones/juegos/${f}`);
  if (j.banco) {
    // Banco de preguntas: se valida entero con el mismo motor que usa la web; cualquier error detiene la generación.
    // Solo se publican las preguntas «verificada» (las de prueba, borrador o pendientes de revisar no salen de datos/).
    const datos = JSON.parse(readFileSync(join(BASE, j.banco.origen), "utf8"));
    const todas = MOTOR.validarBanco(datos, { estados: ["verificada", "revisar", "borrador"] });
    if (todas.errores.length) throw new Error(`${j.banco.origen}:\n  ${todas.errores.join("\n  ")}`);
    if (datos.preguntas.some(q => q.estado === "prueba")) throw new Error(`${j.banco.origen}: las preguntas de prueba van en datos/juegos/preguntas-prueba.json, no en el banco publicable`);
    const pub = { version: 1, categorias: datos.categorias, preguntas: datos.preguntas.filter(q => q.estado === "verificada").map(({ notas, ...q }) => q) };
    const v = MOTOR.validarBanco(pub);
    if (v.errores.length || !v.preguntas.length) throw new Error(`${j.banco.origen}: el banco publicado no es válido o está vacío`);
    j.publicado_banco = pub; j.n_preguntas = v.preguntas.length;
  }
  if (j.datos) {
    // Datos de un juego de simulación: se reúnen y se validan con su propio motor; cualquier error detiene la generación
    if (j.datos.generador !== "manager" || j.datos.destino !== `${j.ruta}datos.json` || j.datos.carrera !== `${j.ruta}carrera.json`) throw new Error(`datos/juegos/juegos.json: datos no válidos (${j.id})`);
    const motor = cargarMotor(BASE, ARCHIVOS_MANAGER), d = datosManager(BASE), err = motor.CofradiaManager.validarDatos(d);
    if (err.length) throw new Error(`datos/juegos/manager:\n  ${err.join("\n  ")}`);
    // Datos del modo carrera: se publican aparte y la página solo los pide al empezar o continuar una partida
    const dc = datosCarrera(BASE), errC = motor.ManagerCarrera.validarCarrera(d, dc);
    if (errC.length) throw new Error(`datos/juegos/manager-carrera:\n  ${errC.join("\n  ")}`);
    j.publicado_carrera = dc;
    // Tamaños de las fotos que usa el juego (para servir las variantes .webp como el resto de la web)
    const usadas = new Set(JSON.stringify([d, dc]).match(/galeria\/[a-z0-9-]+\.jpg/g).concat(["galeria/ecce-homo-frente.jpg", "galeria/clemencia-vertical.jpg"]));
    d.fotos = Object.fromEntries([...usadas].map(f => { if (!IMG[f]) throw new Error(`Cofradía Manager: falta la foto img/${f}`); return [f, IMG[f]]; }));
    j.publicado_datos = d;
  }
}
const PORTADA_JUEGOS = readFileSync(join(DIR_JUEGOS, "portada.html"), "utf8").replace(/^<!--[\s\S]*?-->\n/, "");
const ILUS = { candelabro: `<svg viewBox="-130 -120 260 230" aria-hidden="true" focusable="false"><path class="br" d="M-105 10 Q0 70 105 10 M0 40 V96 M-36 100 H36"/>${[["#d9b45a", -100], ["#c8323a", -60], ["#3f8fbf", -20], ["#9a6cc4", 20], ["#e08a3c", 60], ["#4fa36b", 100]].map(([c, x]) => { const t = (x + 105) / 210, y = (10 * (1 - t) * (1 - t) + 140 * t * (1 - t) + 10 * t * t - 30).toFixed(1); return `<g transform="translate(${x} ${y})"><rect class="ve" x="-7" y="-14" width="14" height="44" rx="2" fill="${c}"/><path class="ll" d="M0 -34 C-7 -24 -7 -18 0 -14 C7 -18 7 -24 0 -34Z"/></g>`; }).join("")}</svg>` };
ILUS.trono = `<svg viewBox="-130 -120 260 230" aria-hidden="true" focusable="false"><path class="br" d="M-100 60 H100 M-90 60 V96 M90 60 V96 M-80 40 H80 V60 H-80Z M-30 40 V0 H30 V40 M0 -60 V0 M-14 -44 H14"/>${[-70, -45, 45, 70].map(x => `<g transform="translate(${x} 6)"><rect class="ve" x="-5" y="-6" width="10" height="34" rx="2" fill="#d9b45a"/><path class="ll" d="M0 -24 C-6 -16 -6 -11 0 -7 C6 -11 6 -16 0 -24Z"/></g>`).join("")}<g fill="none" stroke="#d9b45a" stroke-width="3"><circle cx="0" cy="-92" r="14"/><path d="M0 -92 V-100 M0 -92 L7 -88"/></g></svg>`;
const tarjetaJuego = j => `<li class="jg-tarjeta"><div class="jg-ilus">${ILUS[j.ilustracion] || ""}</div><div class="jg-tx"><h2>${bi(esc(j.titulo.es), esc(j.titulo.gl))}</h2><p>${bi(esc(j.descripcion.es), esc(j.descripcion.gl))}</p>`
  + `<ul class="jg-datos">${j.etiquetas.es.map((e, i) => `<li>${bi(esc(e), esc(j.etiquetas.gl[i]))}</li>`).join("")}${j.n_preguntas ? `<li>${bi(`${j.n_preguntas} preguntas`, `${j.n_preguntas} preguntas`)}</li>` : ""}</ul>`
  + `<a class="btn" href="${j.ruta}">${bi("Jugar", "Xogar")}<span class="u-sr"> · ${bi(esc(j.titulo.es), esc(j.titulo.gl))}</span></a></div></li>`;
function juegosHTML(p) {
  if (p.vista !== "juegos") return "";
  if (!p.juego) return PORTADA_JUEGOS.replace("<!--tarjetas-->", JUEGOS.map(tarjetaJuego).join(""));
  const j = p.juego, leerJ = f => readFileSync(join(DIR_JUEGOS, f), "utf8");
  // Los scripts se juntan en uno: van en línea (la CSP los autoriza por su huella) y solo en la página del juego
  return leerJ(j.html).replace(/^<!--[\s\S]*?-->\n/, "") + `<style>${leerJ(j.css)}</style>` + `<script>${j.scripts.map(leerJ).join("\n").replace(/<\/(script)/gi, "<\\/$1")}</script>`;
}

// Marcas {{…}} de plantilla.html: cada dato se escribe una sola vez, en datos/sitio.json
const MARCAS = {
  whatsapp: SITIO_D.contacto.whatsapp, telefono: SITIO_D.contacto.telefono,
  instagram: SITIO_D.redes.instagram, facebook: SITIO_D.redes.facebook, x: SITIO_D.redes.x,
  mapa: SITIO_D.sede.mapa, direccion: SITIO_D.sede.direccion, localidad: SITIO_D.sede.localidad, cuota: SITIO_D.cuota,
  proc_anio: SITIO_D.procesion.inicio.slice(0, 4), inicio: SITIO_D.procesion.inicio,
  proc_hora: new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(new Date(SITIO_D.procesion.inicio)),
  tel: "+" + SITIO_D.contacto.whatsapp, correo1: SEC.correos[0], correo2: SEC.correos[1] || SEC.correos[0],
  sec_cuaresma_es: SEC.cuaresma[0], sec_cuaresma_gl: SEC.cuaresma[1], sec_resto_es: SEC.resto[0], sec_resto_gl: SEC.resto[1],
  bizum: DON.bizum, donativos_es: DON.texto[0], donativos_gl: DON.texto[1],
  sec_lugar_es: SEC.lugar[0], sec_lugar_gl: SEC.lugar[1], sec_anio: SEC.vigencia,
  misa_hora: misa.hora, misa_dias_es: misa.dias[0], misa_dias_gl: misa.dias[1], Misa_dias_es: capital(misa.dias[0]), Misa_dias_gl: capital(misa.dias[1])
};
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fechaLarga = (s, l = "es") => { const [y, m, d] = s.split("-").map(Number); return `${d} de ${(l === "gl" ? MESES_GL : MESES)[m - 1]} de ${y}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NOMBRE = "Cofradía de la Misericordia · Viveiro";
// Dos idiomas con direcciones propias: castellano en la raíz y gallego bajo gl/ (mismas rutas). Cada página lleva
// solo su idioma, su canonical y hreflang recíprocos (docs/seo.md).
const IDIOMAS = ["es", "gl"];
const PRE = { es: "", gl: "gl/" };
const NOMBRES = { es: NOMBRE, gl: "Confraría da Misericordia · Viveiro" };
const MESES_GL = ["xaneiro", "febreiro", "marzo", "abril", "maio", "xuño", "xullo", "agosto", "setembro", "outubro", "novembro", "decembro"];

// Solo datos que ya publica la propia web
const ORGANIZACION = {
  "@type": "Organization", "@id": SITIO + "#cofradia",
  name: "Cofradía de la Misericordia", alternateName: ["Confraría da Misericordia", "Cofradía del Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia"],
  url: SITIO, logo: SITIO + "img/logo.png",
  sameAs: Object.values(SITIO_D.redes),
  location: { "@type": "Place", name: SITIO_D.sede.nombre[0], address: { "@type": "PostalAddress", streetAddress: SITIO_D.sede.direccion, addressLocality: "Viveiro", addressRegion: "Lugo", addressCountry: "ES" } }
};

const PAGINAS = [
  { ruta: "", vista: "inicio", titulo: NOMBRE, og: "inicio", gl: { titulo: NOMBRES.gl, desc: `Confraría do Santísimo Ecce-Homo da Misericordia e Nosa Señora da Clemencia. Semana Santa de Viveiro: Procesión da Misericordia, Evanxeo do día e Eucaristía todos os ${misa.dias[1]} ás ${misa.hora}.` },
    desc: `Cofradía del Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia. Semana Santa de Viveiro: Procesión de la Misericordia, Evangelio del día y Eucaristía todos los ${misa.dias[0]} a las ${misa.hora}.` },
  { ruta: "la-cofradia/", vista: "la-cofradia", titulo: "La Cofradía", og: "la-cofradia", gl: { titulo: "A Confraría", desc: "Historia, Sagrados Titulares (Santísimo Ecce-Homo da Misericordia e Nosa Señora da Clemencia) e sede da Confraría na Capela da Misericordia de Viveiro." },
    desc: "Historia, Sagrados Titulares (Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia) y sede de la Cofradía en la Capilla de la Misericordia de Viveiro." },
  { ruta: "procesion/", vista: "procesion", titulo: "Procesión de la Misericordia", og: "procesion", gl: { titulo: "Procesión da Misericordia", desc: "A Procesión da Misericordia sae a noite do Xoves Santo desde a Capela da Misericordia de Viveiro. Día e hora, percorrido, información para asistir, cortexo e bandas." },
    desc: "La Procesión de la Misericordia sale la noche del Jueves Santo desde la Capilla de la Misericordia de Viveiro. Día y hora, recorrido, información para asistir, cortejo y bandas." },
  { ruta: "historia/", vista: "historia", titulo: "Historia y patrimonio", og: "la-cofradia", gl: { titulo: "Historia e patrimonio", desc: "Cronoloxía documentada desde a fundación da Capela da Misericordia en 1603, patrimonio da Confraría e investigación aberta." },
    desc: "Cronología documentada desde la fundación de la Capilla de la Misericordia en 1603, patrimonio de la Cofradía e investigación abierta." },
  { ruta: "documentacion/", vista: "documentacion", titulo: "Documentación oficial", og: "la-cofradia", gl: { titulo: "Documentación oficial", desc: "Estatutos, Regulamento de Réxime Interno, formularios e programacións da Confraría da Misericordia de Viveiro, en PDF para descargar." },
    desc: "Estatutos, Reglamento de Régimen Interno, formularios y programaciones de la Cofradía de la Misericordia de Viveiro, en PDF para descargar." },
  { ruta: "noticias/", vista: "noticias", titulo: "Noticias", og: "noticias", gl: { titulo: "Novas", desc: "Avisos, comunicados e actualidade da Confraría da Misericordia de Viveiro." },
    desc: "Avisos, comunicados y actualidad de la Cofradía de la Misericordia de Viveiro." },
  { ruta: "galeria/", vista: "galeria", titulo: "Galería", og: "galeria", gl: { titulo: "Galería", desc: "Fotografías do Santísimo Ecce-Homo, Nosa Señora da Clemencia, o cortexo e a Capela da Misericordia na Semana Santa de Viveiro." },
    desc: "Fotografías del Santísimo Ecce-Homo, Nuestra Señora de la Clemencia, el cortejo y la Capilla de la Misericordia en la Semana Santa de Viveiro." },
  { ruta: "hermandad/", vista: "hermandad", titulo: "Hermandad", og: "hermandad", gl: { titulo: "Irmandade", desc: "Como facerse irmán da Confraría da Misericordia de Viveiro e Grupo mozo." },
    desc: "Cómo hacerse hermano de la Cofradía de la Misericordia de Viveiro y Grupo joven." },
  { ruta: "contacto/", vista: "contacto", titulo: "Contacto", og: "contacto", gl: { titulo: "Contacto", desc: "Como contactar coa Confraría da Misericordia de Viveiro: WhatsApp, redes sociais e sede na Capela da Misericordia." },
    desc: "Cómo contactar con la Cofradía de la Misericordia de Viveiro: WhatsApp, redes sociales y sede en la Capilla de la Misericordia." },
  { ruta: "juegos/", vista: "juegos", titulo: "Juegos", og: "la-cofradia", gl: { titulo: "Xogos", desc: "Xogos para descubrir xogando a historia, os Titulares, a Capela e a Procesión da Misericordia de Viveiro. Sen rexistro nin publicidade." },
    desc: "Juegos para descubrir jugando la historia, los Titulares, la Capilla y la Procesión de la Misericordia de Viveiro. Sin registro ni publicidad." },
  ...JUEGOS.map(j => ({ ruta: j.ruta, vista: "juegos", juego: j, titulo: (j.titulo_corto || j.titulo).es, desc: j.seo.es, og: "la-cofradia", gl: { titulo: (j.titulo_corto || j.titulo).gl, desc: j.seo.gl } })),
  { ruta: "aviso-legal/", vista: "legal", titulo: "Aviso legal y privacidad", og: "inicio", gl: { titulo: "Aviso legal e privacidade", desc: "Aviso legal, privacidade e servizos externos da web da Confraría da Misericordia de Viveiro." },
    desc: "Aviso legal, privacidad y servicios externos de la web de la Cofradía de la Misericordia de Viveiro." },
  ...NOTICIAS.map(n => ({
    ruta: `noticias/${n.id}/`, vista: "noticia", noticia: n, titulo: n.es.t, desc: n.es.r, gl: { titulo: n.gl.t, desc: n.gl.r },
    og: n.img && existsSync(join(BASE, "img/og", n.img.replace(/\.\w+$/, ".jpg"))) ? n.img.replace(/\.\w+$/, "") : "noticias"
  })),
  ...(ARC.length ? [{ ruta: "noticias/archivo/", vista: "archivo", archivo: null, og: "noticias",
    titulo: "Archivo histórico de noticias", desc: `Más de ${Math.floor(ARC_IND.total_fichas / 100) * 100} publicaciones de la Cofradía de la Misericordia de Viveiro desde ${ARC[0].anio}: buscador, años, categorías y acontecimientos destacados.`,
    gl: { titulo: "Arquivo histórico de novas", desc: `Máis de ${Math.floor(ARC_IND.total_fichas / 100) * 100} publicacións da Confraría da Misericordia de Viveiro desde ${ARC[0].anio}: buscador, anos, categorías e acontecementos destacados.` } }] : []),
  ...ARC.map(A => ({ ruta: `noticias/archivo/${A.anio}/`, vista: "archivo", archivo: A, og: "noticias",
    titulo: `Archivo histórico · ${A.anio}`, desc: `${A.fichas.length} publicaciones de la Cofradía de la Misericordia de Viveiro en ${A.anio}, con su fecha original, un resumen y el enlace a la entrada original.`,
    gl: { titulo: `Arquivo histórico · ${A.anio}`, desc: `${A.fichas.length} publicacións da Confraría da Misericordia de Viveiro en ${A.anio}, coa súa data orixinal, un resumo e a ligazón á entrada orixinal.` } })),
  { ruta: "404.html", vista: "error", titulo: "Página no encontrada", og: "inicio", noindex: true,
    desc: "La dirección que buscas no existe o ha cambiado." }
];
const MIGAS = { es: { inicio: "Inicio", "la-cofradia": "La Cofradía", procesion: "Procesión", noticias: "Noticias", galeria: "Galería", hermandad: "Hermandad", contacto: "Contacto", legal: "Aviso legal y privacidad", documentacion: "Documentación oficial", historia: "Historia y patrimonio", juegos: "Juegos" },
  gl: { inicio: "Inicio", "la-cofradia": "A Confraría", procesion: "Procesión", noticias: "Novas", galeria: "Galería", hermandad: "Irmandade", contacto: "Contacto", legal: "Aviso legal e privacidade", documentacion: "Documentación oficial", historia: "Historia e patrimonio", juegos: "Xogos" } };

// Tamaño con el que se muestra cada foto (para que el navegador elija la versión justa)
const PORTADA_SIZES = "(max-width: 600px) max(100vw, min(69vh, 117vw)), 100vw";
const SIZES = {
  "logo.png": "(max-width: 760px) 48px, 104px",
  // Portada: la foto cubre la franja del vídeo (object-fit: cover, 3:2). En móvil la franja mide min(46vh, 78vw) de alto,
  // así que la foto necesita más ancho que la pantalla. Debe coincidir con la precarga (imagesizes).
  "portada.jpg": PORTADA_SIZES,
  "ecce-homo.jpg": "(max-width: 760px) 92vw, 530px", "clemencia.jpg": "(max-width: 760px) 92vw, 530px",
  // accesos de la portada: fotos oscurecidas de fondo, basta con menos resolución
  "galeria/hachones-calle.jpg": "(max-width: 760px) 60vw, 22vw", "galeria/ecce-homo-rostro.jpg": "(max-width: 760px) 60vw, 22vw", "galeria/capirotes-escudo.jpg": "(max-width: 760px) 60vw, 22vw",
  // fotos de noticias: tarjetas y artículo, con el margen lateral descontado en móvil (como foto() en plantilla.html)
  ...Object.fromEntries(NOTICIAS.filter(n => n.img).map(n => [n.img, "(max-width: 760px) calc(100vw - 36px), 640px"])),
  "sede.jpg": "(max-width: 900px) 90vw, 560px", "itinerario.jpg": "(max-width: 900px) 90vw, 480px"
};
const srcset = p => IMG[p][2].map(w => `img/v/${p.replace(/\.\w+$/, "")}-${w}.webp ${w}w`).join(", ");

function cabeza(p, url, l) {
  const t = l === "gl" ? p.gl : p, nombre = NOMBRES[l], base = SITIO + PRE[l];
  const titulo = p.vista === "inicio" ? nombre : `${t.titulo} · ${nombre}`;
  const imagen = `${SITIO}img/og/${p.og}.jpg`;
  const alt = Object.fromEntries(IDIOMAS.map(x => [x, SITIO + PRE[x] + p.ruta]));
  const pagina = { "@type": p.noticia ? "NewsArticle" : p.vista === "archivo" ? "CollectionPage" : "WebPage", "@id": url + "#pagina", url, name: titulo, description: t.desc, inLanguage: l, isPartOf: { "@id": SITIO + "#web" }, image: imagen };
  if (p.noticia) Object.assign(pagina, { headline: t.titulo, datePublished: p.noticia.fecha, dateModified: p.noticia.actualizado || p.noticia.fecha, author: { "@id": SITIO + "#cofradia" }, publisher: { "@id": SITIO + "#cofradia" } });
  if (p.vista !== "inicio" && !p.noindex) {
    const migas = [{ n: MIGAS[l].inicio, u: base }];
    if (p.noticia || p.vista === "archivo") migas.push({ n: MIGAS[l].noticias, u: base + "noticias/" });
    if (p.archivo) migas.push({ n: l === "gl" ? "Arquivo histórico" : "Archivo histórico", u: base + "noticias/archivo/" });
    if (p.juego) migas.push({ n: MIGAS[l].juegos, u: base + "juegos/" });
    migas.push({ n: p.noticia || p.vista === "archivo" || p.juego ? t.titulo : MIGAS[l][p.vista], u: url });
    pagina.breadcrumb = { "@type": "BreadcrumbList", itemListElement: migas.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.n, item: m.u })) };
  }
  const grafo = { "@context": "https://schema.org", "@graph": [ORGANIZACION, { "@type": "WebSite", "@id": SITIO + "#web", url: SITIO, name: NOMBRE, alternateName: NOMBRES.gl, inLanguage: ["es", "gl"], publisher: { "@id": SITIO + "#cofradia" } }, pagina, ...(p.vista === "procesion" && SITIO_D.procesion.confirmada ? [EVENTO(l)] : [])] };
  const m = [
    `<title>${esc(titulo)}</title>`,
    `<meta name="description" content="${esc(t.desc)}">`,
    p.noindex ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${url}">`,
    ...(p.noindex ? [] : [...IDIOMAS.map(x => `<link rel="alternate" hreflang="${x}" href="${alt[x]}">`), `<link rel="alternate" hreflang="x-default" href="${alt.es}">`]),
    `<meta property="og:type" content="${p.noticia ? "article" : "website"}">`,
    `<meta property="og:site_name" content="${nombre}">`,
    `<meta property="og:title" content="${esc(p.vista === "inicio" ? nombre : t.titulo)}">`,
    `<meta property="og:description" content="${esc(t.desc)}">`,
    p.noindex ? "" : `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${imagen}">`,
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`,
    `<meta property="og:locale" content="${l}_ES"><meta property="og:locale:alternate" content="${l === "es" ? "gl" : "es"}_ES">`,
    p.noticia ? `<meta property="article:published_time" content="${p.noticia.fecha}">` : "",
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@eccehomoviveiro">`,
    p.noindex ? "" : `<script type="application/ld+json">${JSON.stringify(grafo).replace(/</g, "\\u003c")}</script>`
  ];
  return m.filter(Boolean).join("\n");
}
// La procesión como evento (resultados enriquecidos de eventos). Solo datos que ya publica la web, y solo cuando
// sitio.json marca la procesión como confirmada: una hora «prevista» no debe salir en Google como dato cierto.
const EVENTO = l => ({
  "@type": "Event", "@id": SITIO + "#procesion-" + SITIO_D.procesion.inicio.slice(0, 4),
  name: l === "gl" ? "Procesión da Misericordia" : "Procesión de la Misericordia",
  startDate: SITIO_D.procesion.inicio, eventStatus: "https://schema.org/EventScheduled",
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", isAccessibleForFree: true, inLanguage: l,
  description: l === "gl" ? "Procesión do Xoves Santo da Semana Santa de Viveiro, coas imaxes do Santísimo Ecce-Homo da Misericordia e de Nosa Señora da Clemencia." : "Procesión del Jueves Santo de la Semana Santa de Viveiro, con las imágenes del Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia.",
  image: SITIO + "img/og/procesion.jpg", organizer: { "@id": SITIO + "#cofradia" },
  location: { "@type": "Place", name: SITIO_D.sede.nombre[l === "gl" ? 1 : 0], address: ORGANIZACION.location.address }
});

// Contenido que se ve aunque JavaScript no funcione (luego el script lo vuelve a pintar en el idioma elegido)
const fotoN = n => `<div class="ft"><svg aria-hidden="true"><use href="#corona"/></svg>${n.img ? `<img src="img/${esc(n.img)}" alt="" loading="lazy" data-fallo="quitar">` : ""}</div>`;
const tarjetaN = (n, clase = "tarjeta", l = "es") => `<a class="${clase}" href="noticias/${esc(n.id)}/">${fotoN(n)}<div class="txt"><time class="etq" datetime="${esc(n.fecha)}">${fechaLarga(n.fecha, l)}</time><h3>${esc(n[l].t)}</h3><p>${esc(n[l].r)}</p><span class="leer">${l === "gl" ? "Ler máis ›" : "Leer más ›"}</span></div></a>`;
function estaticos(l = "es") {
  const k = l === "gl" ? 1 : 0;
  const [d, ...resto] = NOTICIAS;
  const portada = (d ? tarjetaN(d, "destacada", l) : "") + `<div class="grid">${resto.slice(0, 4).map(n => tarjetaN(n, "tarjeta", l)).join("")}</div>`;
  const anios = [...new Set(NOTICIAS.map(n => n.fecha.slice(0, 4)))].sort().reverse();
  const todas = NOTICIAS.length ? anios.map(a => `<h2 class="anio">${a}</h2><div class="grid">${NOTICIAS.filter(n => n.fecha.startsWith(a)).map(n => tarjetaN(n, "tarjeta", l)).join("")}</div>`).join("") : `<p class="vacio">${l === "gl" ? "Aínda non hai novas publicadas." : "Todavía no hay noticias publicadas."}</p>`;
  const galeria = `<div class="galeria">${GALERIA.fotos.map((f, i) => `<figure><a href="img/galeria/${esc(f.archivo)}"><img src="img/galeria/${esc(f.archivo)}" alt="${esc(f.alt[k])}" ${i === 0 ? 'loading="eager" fetchpriority="high"' : i < 4 ? 'loading="eager"' : 'loading="lazy"'}></a><figcaption aria-hidden="true">${esc(f.titulo[k])}</figcaption></figure>`).join("")}</div>`;
  const ini = new Date(SITIO_D.procesion.inicio);
  const dia = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" }).format(ini);
  const diaGL = (() => { const [dd, , mm, , yy] = new Intl.DateTimeFormat("es", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Madrid" }).formatToParts(ini).map(x => x.value); return `${dd} de ${["xaneiro","febreiro","marzo","abril","maio","xuño","xullo","agosto","setembro","outubro","novembro","decembro"][mm - 1]} de ${yy}`; })();
  const hora = new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(ini);
  return {
    portadaNoticias: portada, todasNoticias: todas, galeriaGrid: galeria, archivoResumen: archivoResumen(l),
    fechaCorta: l === "gl" ? `Xoves Santo, ${diaGL} · ${hora}${SITIO_D.procesion.confirmada ? "" : " (hora prevista)"}` : `Jueves Santo, ${dia} · ${hora}${SITIO_D.procesion.confirmada ? "" : " (hora prevista)"}`,
    horaTxt: hora + " h",
    diaES: `Jueves Santo, ${dia}`, diaGL: `Xoves Santo, ${diaGL}`
  };
}
// ---------- Documentación oficial (HTML estático, en los dos idiomas: se ve igual sin JavaScript)
const bi = (es, gl) => `<span class="es">${es}</span><span class="gl">${gl}</span>`;
const tam = b => b >= 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.round(b / 1024) + " KB";
const IDIOMA_DOC = { es: ["castellano", "castelán"], gl: ["gallego", "galego"] };
function tarjetaDoc(d) {
  const meta = `<dl class="doc-meta"><div><dt>${bi("Fecha", "Data")}</dt><dd>${bi(esc(d.fecha[0]), esc(d.fecha[1]))}</dd></div>`
    + `<div><dt>${bi("Formato", "Formato")}</dt><dd>PDF · ${tam(d.bytes)} · ${d.paginas} ${bi(d.paginas === 1 ? "página" : "páginas", d.paginas === 1 ? "páxina" : "páxinas")}</dd></div>`
    + `<div><dt>${bi("Idioma", "Idioma")}</dt><dd>${bi(IDIOMA_DOC[d.idioma][0], IDIOMA_DOC[d.idioma][1])}</dd></div></dl>`;
  const boton = d.publicado
    ? `<a class="btn lleno" href="${esc(d.archivo)}" download type="application/pdf" hreflang="${d.idioma}">${bi("Descargar PDF", "Descargar PDF")}<span class="u-sr"> · ${bi(esc(d.titulo[0]), esc(d.titulo[1]))}, ${tam(d.bytes)}</span></a>`
    : `<p class="doc-secr">${bi("Mientras tanto, pide el formulario en la secretaría o por WhatsApp.", "Mentres tanto, pide o formulario na secretaría ou por WhatsApp.")}</p>`;
  return `<article class="doc doc-${d.estado}" id="doc-${esc(d.id)}"><div class="doc-ic" aria-hidden="true">PDF</div><div class="doc-tx">`
    + `<p class="doc-estado">${bi(esc(d.estado_txt[0]), esc(d.estado_txt[1]))}</p>`
    + `<h3>${bi(esc(d.titulo[0]), esc(d.titulo[1]))}</h3><p>${bi(esc(d.desc[0]), esc(d.desc[1]))}</p>`
    + (d.nota ? `<p class="doc-nota">${bi(esc(d.nota[0]), esc(d.nota[1]))}</p>` : "")
    + meta + boton + `</div></article>`;
}
const GRUPOS_DOC = [["normas", "Normas de la Cofradía", "Normas da Confraría"], ["formularios", "Formularios", "Formularios"], ["programaciones", "Programaciones anuales", "Programacións anuais"]];
function documentosHTML() {
  return GRUPOS_DOC.map(([g, es, gl]) => `<section class="docs-grupo" id="${g}" aria-labelledby="dg-${g}"><h2 class="anio" id="dg-${g}">${bi(es, gl)}</h2><div class="docs">${DOCS.filter(d => d.grupo === g).map(tarjetaDoc).join("")}</div></section>`).join("");
}
// Botones de descarga de un formulario en otras secciones (Hermandad, Procesión): solo si está publicado
function descargas(ids) {
  const pub = ids.map(i => DOC[i]).filter(d => d && d.publicado);
  if (!pub.length) return `<p class="nota">${bi("El formulario actualizado está pendiente de aprobación. Mientras tanto, pídelo en la secretaría o por WhatsApp.", "O formulario actualizado está pendente de aprobación. Mentres tanto, pídeo na secretaría ou por WhatsApp.")}</p>`;
  return `<p class="descargas">${pub.map(d => `<a class="btn" href="${esc(d.archivo)}" download type="application/pdf" hreflang="${d.idioma}">${bi("Descargar", "Descargar")} (${bi(IDIOMA_DOC[d.idioma][0], IDIOMA_DOC[d.idioma][1])}) · PDF ${tam(d.bytes)}</a>`).join(" ")}</p>`;
}

// ---------- Archivo histórico (HTML estático: se ve y se navega sin JavaScript)
const CAT = k => (ARC_IND.categorias[k] || [k, k]);
const ARC_TXT = {
  es: { arc: "Archivo histórico", ver: "Ver la entrada original", orig: "Archivo histórico de la Cofradía. Publicación original del", tor: "Título original", sint: "La entrada original no tenía título; se toma de su dirección.",
    anuncio: "Anuncio previo: la entrada anunciaba el acto; por sí sola no confirma que llegara a celebrarse.", fotos: "el original incluye fotografías",
    enlace: "Enlace a esta ficha", gen: "Archivo general", todas: "Todas", filtrar: "Filtrar por categoría", destacados: "Acontecimientos destacados" },
  gl: { arc: "Arquivo histórico", ver: "Ver a entrada orixinal", orig: "Arquivo histórico da Confraría. Publicación orixinal do", tor: "Título orixinal", sint: "A entrada orixinal non tiña título; tómase do seu enderezo.",
    anuncio: "Anuncio previo: a entrada anunciaba o acto; por si soa non confirma que chegase a celebrarse.", fotos: "o orixinal inclúe fotografías",
    enlace: "Ligazón a esta ficha", gen: "Arquivo xeral", todas: "Todas", filtrar: "Filtrar por categoría", destacados: "Acontecementos destacados" }
};
const MES_TIT = { es: MESES.map(capital), gl: MESES_GL.map(capital) };
function ficha(x, l, conAnio = false) {
  const T = ARC_TXT[l], k = l === "gl" ? 1 : 0, es = l === "es" ? "" : ' lang="es"';
  const resumen = l === "gl" && x.rg ? `<p>${esc(x.rg)}</p>` : `<p${es}>${esc(x.r)}</p>${l === "gl" ? '<p class="nt">Resumo dispoñible só en castelán (tradución pendente).</p>' : ""}`;
  const tor = "to" in x ? `<p class="tor">${x.to ? `${T.tor}: <span lang="es">«${esc(x.to)}»</span>` : T.sint}</p>` : "";
  return `<article class="ficha" id="${esc(x.id)}" data-c="${esc(x.c.join(" "))}"><time class="etq" datetime="${esc(x.f)}">${fechaLarga(x.f, l)}</time>`
    + `<h3 lang="es">${conAnio ? `<a href="noticias/archivo/${x.f.slice(0, 4)}/#${esc(x.id)}">${esc(x.t)}</a>` : esc(x.t)}</h3>${tor}${resumen}`
    + (x.a ? `<p class="anuncio">${T.anuncio}</p>` : "")
    + `<ul class="cats">${x.c.map(c => `<li>${esc(CAT(c)[k])}</li>`).join("")}</ul>`
    + `<p class="orig">${T.orig} ${fechaLarga(x.f, l)} · <a href="${esc(x.u)}" rel="noopener">${T.ver}</a>${x.fo ? ` (${T.fotos})` : ""} · <a href="noticias/archivo/${x.f.slice(0, 4)}/#${esc(x.id)}" class="perma">${T.enlace}</a></p></article>`;
}
function archivoAnio(A, l) {
  const T = ARC_TXT[l], k = l === "gl" ? 1 : 0, gl = l === "gl";
  const i = ARC.indexOf(A), ant = ARC[i - 1], sig = ARC[i + 1];
  const lista = [...A.fichas].sort((a, b) => a.f.localeCompare(b.f) || a.id.localeCompare(b.id));
  const cats = [...new Set(lista.flatMap(x => x.c))].sort((a, b) => CAT(a)[k].localeCompare(CAT(b)[k], l));
  const meses = [...new Set(lista.map(x => x.f.slice(5, 7)))];
  const dest = lista.filter(x => x.d);
  const nav = `<nav class="arc-nav" aria-label="${gl ? "Anos do arquivo" : "Años del archivo"}">${ant ? `<a class="btn" href="noticias/archivo/${ant.anio}/" rel="prev">‹ ${ant.anio}</a>` : "<span></span>"}<a class="btn" href="noticias/archivo/">${T.gen}</a>${sig ? `<a class="btn" href="noticias/archivo/${sig.anio}/" rel="next">${sig.anio} ›</a>` : "<span></span>"}</nav>`;
  return {
    titulo: `${T.arc} · ${A.anio}`,
    entradilla: `<p class="arc-cuenta">${gl ? `${lista.length} ${lista.length === 1 ? "publicación" : "publicacións"} da Confraría en ${A.anio}` : `${lista.length} ${lista.length === 1 ? "publicación" : "publicaciones"} de la Cofradía en ${A.anio}`}${A.no_publicadas ? (gl ? ` · ${A.no_publicadas} máis ${A.no_publicadas === 1 ? "pendente" : "pendentes"} de revisión` : ` · ${A.no_publicadas} más ${A.no_publicadas === 1 ? "pendiente" : "pendientes"} de revisión`) : ""}</p>`,
    cuerpo: nav
      + (dest.length ? `<h2 class="anio">${T.destacados}</h2><ul class="arc-dest">${dest.map(x => `<li><a href="noticias/archivo/${A.anio}/#${esc(x.id)}"><time datetime="${x.f}">${fechaLarga(x.f, l)}</time> · <span lang="es">${esc(x.t)}</span></a></li>`).join("")}</ul>` : "")
      + `<div class="chips arc-filtro solo-js" role="group" aria-label="${T.filtrar}"><button type="button" data-cat="" aria-pressed="true">${T.todas} (${lista.length})</button>${cats.map(c => `<button type="button" data-cat="${esc(c)}" aria-pressed="false">${esc(CAT(c)[k])} (${lista.filter(x => x.c.includes(c)).length})</button>`).join("")}</div><p class="arc-res solo-js" role="status"></p>`
      + meses.map(m => `<section class="arc-mes" aria-labelledby="m${A.anio}-${m}"><h2 class="anio" id="m${A.anio}-${m}">${MES_TIT[l][+m - 1]} ${A.anio}</h2>${lista.filter(x => x.f.slice(5, 7) === m).map(x => ficha(x, l)).join("")}</section>`).join("")
      + nav + arcNota(l)
  };
}
const arcNota = l => l === "gl"
  ? `<p class="nota arc-fuente">Fonte: <a href="https://misericordiaviveiro.blogspot.com/" rel="noopener">blog histórico da Confraría</a> (2009–2026). Cada ficha conserva a data e o título orixinais e enlaza coa entrada completa; o resumo é propio. Os textos e as fotografías do blog non se reproducen mentres a Xunta de Goberno non autorice a súa reprodución.</p>`
  : `<p class="nota arc-fuente">Fuente: <a href="https://misericordiaviveiro.blogspot.com/" rel="noopener">blog histórico de la Cofradía</a> (2009–2026). Cada ficha conserva la fecha y el título originales y enlaza con la entrada completa; el resumen es propio. Los textos y las fotografías del blog no se reproducen mientras la Junta de Gobierno no autorice su reproducción.</p>`;
function archivoIndice(l) {
  const T = ARC_TXT[l], k = l === "gl" ? 1 : 0, gl = l === "gl";
  const todas = ARC.flatMap(A => A.fichas), dest = todas.filter(x => x.d).sort((a, b) => a.f.localeCompare(b.f));
  const cats = Object.keys(ARC_IND.categorias).map(c => [c, todas.filter(x => x.c.includes(c)).length]).filter(([, n]) => n);
  return {
    titulo: gl ? "Arquivo histórico de novas" : "Archivo histórico de noticias",
    entradilla: `<p class="arc-cuenta">${gl ? `${todas.length} publicacións desde ${ARC[0].anio} ata ${ARC.at(-1).anio}` : `${todas.length} publicaciones desde ${ARC[0].anio} hasta ${ARC.at(-1).anio}`}</p>`,
    cuerpo: `<p class="arc-intro">${gl ? "A memoria da Confraría desde as primeiras publicacións do seu blog: anuncios, crónicas, cultos, procesións e patrimonio, coa data orixinal de cada unha." : "La memoria de la Cofradía desde las primeras publicaciones de su blog: anuncios, crónicas, cultos, procesiones y patrimonio, con la fecha original de cada una."}</p>`
      + `<div class="arc-buscador solo-js" role="search"><label for="arcQ">${gl ? "Buscar no arquivo" : "Buscar en el archivo"}</label><div class="arc-campos"><input id="arcQ" type="search" autocomplete="off" spellcheck="false" placeholder="${gl ? "Título, persoa, acto, ano…" : "Título, persona, acto, año…"}">`
      + `<select id="arcCat" aria-label="${gl ? "Categoría" : "Categoría"}"><option value="">${gl ? "Todas as categorías" : "Todas las categorías"}</option>${cats.map(([c, n]) => `<option value="${esc(c)}">${esc(CAT(c)[k])} (${n})</option>`).join("")}</select>`
      + `<select id="arcAnio" aria-label="${gl ? "Ano" : "Año"}"><option value="">${gl ? "Todos os anos" : "Todos los años"}</option>${[...ARC].reverse().map(A => `<option>${A.anio}</option>`).join("")}</select></div>`
      + `<p class="arc-res" id="arcRes" role="status"></p><ol class="arc-lista" id="arcLista"></ol><button type="button" class="btn" id="arcMas" hidden>${gl ? "Ver máis resultados" : "Ver más resultados"}</button></div>`
      + `<p class="nota sin-js">${gl ? "O buscador necesita JavaScript. Podes consultar todo o arquivo por anos:" : "El buscador necesita JavaScript. Puedes consultar todo el archivo por años:"}</p>`
      + `<h2 class="anio">${gl ? "Por anos" : "Por años"}</h2><ul class="arc-anios">${[...ARC].reverse().map(A => `<li><a href="noticias/archivo/${A.anio}/"><b>${A.anio}</b>${A.fichas.length} ${gl ? (A.fichas.length === 1 ? "publicación" : "publicacións") : (A.fichas.length === 1 ? "publicación" : "publicaciones")}</a></li>`).join("")}</ul>`
      + `<h2 class="anio">${T.destacados}</h2><p class="nota">${gl ? "Momentos clave para entender a historia da Confraría, en orde cronolóxica." : "Momentos clave para entender la historia de la Cofradía, en orden cronológico."}</p><div class="arc-destacadas">${dest.map(x => ficha(x, l, true)).join("")}</div>`
      + `<h2 class="anio">${gl ? "Categorías" : "Categorías"}</h2><ul class="cats arc-cats">${cats.map(([c, n]) => `<li>${esc(CAT(c)[k])} · ${n}</li>`).join("")}</ul>`
      + arcNota(l)
  };
}
function archivoResumen(l) {
  if (!ARC.length) return "";
  const gl = l === "gl";
  return `<section class="arc-resumen" aria-labelledby="arcResTit"><h2 class="anio" id="arcResTit">${gl ? "Arquivo histórico" : "Archivo histórico"} (${ARC[0].anio}–${ARC.at(-1).anio})</h2>`
    + `<p>${gl ? `${ARC_IND.total_fichas} publicacións do antigo blog da Confraría, ordenadas por anos e coa súa data orixinal, con buscador e acontecementos destacados.` : `${ARC_IND.total_fichas} publicaciones del antiguo blog de la Cofradía, ordenadas por años y con su fecha original, con buscador y acontecimientos destacados.`}</p>`
    + `<ul class="arc-anios arc-anios-mini">${[...ARC].reverse().map(A => `<li><a href="noticias/archivo/${A.anio}/"><b>${A.anio}</b>${A.fichas.length}</a></li>`).join("")}</ul>`
    + `<a class="btn" href="noticias/archivo/">${gl ? "Entrar no arquivo histórico ›" : "Entrar en el archivo histórico ›"}</a></section>`;
}
// Índice del buscador: un archivo pequeño que solo se descarga al usar el buscador
function indiceBusqueda() {
  return { v: 1, c: ARC_IND.categorias, e: ARC.flatMap(A => A.fichas.map(x => [x.id, x.f, x.t, x.to || "", x.r, x.rg || "", x.c, x.d ? 1 : 0])) };
}

// Plano del recorrido (SVG propio, sin mapas de terceros): se ve aunque no haya JavaScript
function plano(l = "es") {
  const T = Object.fromEntries(RECORRIDO.tramos.map(t => [t.id, t]));
  const d = pts => "M" + pts.map(p => p.join(" ")).join("L");
  const ruta = ["puente", "marina", "cervantes", "plaza", "puerta"].filter(k => T[k]);
  const flecha = (x, y, ang) => `<path class="pl-flecha" d="M-9 -7L3 0L-9 7" transform="translate(${x} ${y}) rotate(${ang})"/>`;
  const salida = T.salida.puntos[0], puerta = T.puerta && T.puerta.hito;
  const txt = (x, y, es, gl, extra = "", cls = "") => `<text x="${x}" y="${y}" ${extra} class="${cls} es">${esc(es)}</text><text x="${x}" y="${y}" ${extra} class="${cls} gl">${esc(gl)}</text>`;
  return `<svg class="plano-svg" viewBox="120 250 680 1180" role="img" aria-labelledby="planoTit planoDesc" focusable="false">
<title id="planoTit">${l === "gl" ? "Plano do percorrido da Procesión da Misericordia" : "Plano del recorrido de la Procesión de la Misericordia"}</title>
<desc id="planoDesc">${esc(RECORRIDO.tramos.map(t => t[l]).join(", "))}.</desc>
<rect x="120" y="250" width="680" height="1180" class="pl-tierra"/>
<path class="pl-agua" d="M120 600C170 560 230 545 262 580C282 610 288 650 290 700L292 1236L200 1256L120 1274Z"/>
<path class="pl-agua" d="M306 1225L304 900C312 885 322 882 330 880C345 840 360 790 380 750C420 680 470 610 560 530C620 490 700 440 800 410L800 1096C740 1100 700 1110 660 1120L500 1176L344 1230Z"/>
<path class="pl-arena" d="M330 940C420 880 560 820 700 790L800 762L800 850L700 870C560 900 420 920 320 985Z"/>
${txt(640, 660, "Ría de Viveiro", "Ría de Viveiro", 'text-anchor="middle"', "pl-rio")}
<g class="pl-ruta-fondo">${ruta.map(k => `<path d="${d(T[k].puntos)}"/>`).join("")}</g>
<g class="pl-ruta">${RECORRIDO.tramos.filter(t => t.puntos.length > 1).map(t => `<path data-tramo="${esc(t.id)}" d="${d(t.puntos)}"/>`).join("")}</g>
${flecha(470, 1249, 0)}${flecha(578, 1305, 90)}${flecha(455, 1361, 186)}${flecha(331, 1300, -100)}${flecha(287, 980, 90)}${flecha(282, 1040, -90).replace('class="pl-flecha"', 'class="pl-flecha pl-vuelta"')}
<g class="pl-hito" data-tramo="salida"><circle cx="${salida[0]}" cy="${salida[1]}" r="15"/><path d="M${salida[0]} ${salida[1] - 9}v18M${salida[0] - 6} ${salida[1] - 3}h12"/></g>
${puerta ? `<g class="pl-hito" data-tramo="puerta"><rect x="${puerta[0] - 12}" y="${puerta[1] - 12}" width="24" height="24" rx="3" transform="rotate(45 ${puerta[0]} ${puerta[1]})"/></g>` : ""}
<g class="pl-texto">
${txt(366, 288, "Capilla de la Misericordia", "Capela da Misericordia", "", "pl-fuerte")}
${txt(366, 316, "Salida y llegada", "Saída e chegada")}
${txt(266, 760, "Puente de la Misericordia", "Ponte da Misericordia", 'transform="rotate(-86 266 760)" text-anchor="middle"')}
${txt(232, 1008, "ida y vuelta", "ida e volta", 'transform="rotate(-88 232 1008)" text-anchor="middle"', "pl-sec")}
${txt(460, 1228, "Travesía da Mariña", "Travesía da Mariña", 'text-anchor="middle"')}
${txt(596, 1306, "Av. Cervantes", "Av. Cervantes")}
${txt(456, 1402, "Plaza Mayor · c/ María Sarmiento", "Praza Maior · r/ María Sarmiento", 'text-anchor="middle"')}
${puerta ? txt(304, 1296, "Puerta de", "Porta de", 'text-anchor="end"') + txt(304, 1322, "Carlos V", "Carlos V", 'text-anchor="end"') : ""}
</g>
<circle id="recLuz" class="pl-luz" r="11" cx="${salida[0]}" cy="${salida[1]}" visibility="hidden"/>
</svg>`;
}
const pasos = () => RECORRIDO.tramos.map((t, i) => `<li data-tramo="${esc(t.id)}"><button type="button" data-tramo="${esc(t.id)}"><span class="n">${i + 1}</span><span class="t"><span class="es">${esc(t.es)}</span><span class="gl">${esc(t.gl)}</span></span></button></li>`).join("");
const ESTATICOS = Object.fromEntries(IDIOMAS.map(l => [l, { ...estaticos(l), plano: plano(l), calles: pasos() }]));

// Quita del HTML los elementos del otro idioma (class="es" o class="gl"), sin tocar scripts ni estilos
const VACIOS = new Set(["img", "source", "br", "hr", "input", "meta", "link", "use", "path", "circle", "rect", "line"]);
function quitarIdioma(h, otro) {
  return h.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/).map((trozo, i) => {
    if (i % 2) return trozo;
    const re = new RegExp(`<([a-zA-Z][\\w-]*)\\b[^>]*\\sclass="(?:[^"]*\\s)?${otro}(?:\\s[^"]*)?"[^>]*>`, "g");
    let m;
    while ((m = re.exec(trozo))) {
      const tag = m[1], ini = m.index;
      let fin = ini + m[0].length;
      if (!VACIOS.has(tag.toLowerCase()) && !m[0].endsWith("/>")) {
        const t = new RegExp(`<(/?)${tag}\\b[^>]*?(/?)>`, "g"); t.lastIndex = fin; let prof = 1, x;
        while (prof && (x = t.exec(trozo))) { if (x[1]) prof--; else if (!x[2]) prof++; fin = t.lastIndex; }
        if (prof) throw new Error(`Etiqueta <${tag} class="…${otro}…"> sin cerrar`);
      }
      trozo = trozo.slice(0, ini) + trozo.slice(fin); re.lastIndex = ini;
    }
    return trozo;
  }).join("");
}
const RUTA_PAGINA = /^(\.\/|(la-cofradia|procesion|noticias|galeria|hermandad|contacto|aviso-legal|historia|documentacion|juegos)\/)/;

function pagina(p, l = "es") {
  const error = p.ruta === "404.html";
  const ruta = error ? "404.html" : PRE[l] + p.ruta;
  const prof = error ? -1 : ruta.split("/").filter(Boolean).length;
  const pref = prof === -1 ? new URL(SITIO).pathname : "../".repeat(prof);   // 404.html: GitHub la sirve en cualquier dirección
  const url = SITIO + (error ? "" : ruta);
  let h = plantilla;
  h = h.replace(/<!--cabeza[\s\S]*?<!--\/cabeza-->/, cabeza(p, url, l));
  // Página equivalente en cada idioma, relativa a esta (para redirigir los enlaces antiguos con ?lang=)
  const alt = error ? "" : IDIOMAS.map(x => ` data-alt-${x}="${(pref + PRE[x] + p.ruta) || "./"}"`).join("");
  h = h.replace('<html lang="es" data-lang="es">', `<html lang="${l}" data-lang="${l}"${pref ? ` data-raiz="${pref}"` : ""}${PRE[l] ? ` data-rutas="${PRE[l]}"` : ""}${alt}>`);
  h = h.replace("/*IMG*/{}", JSON.stringify(IMG));
  h = h.replace("/*DATOS*/{}", JSON.stringify({ sitio: SITIO_D, noticias: NOTICIAS, galeria: GALERIA, recorrido: RECORRIDO.tramos.map(({ id, es, gl, foto, puntos }) => ({ id, es, gl, foto, puntos })) }).replace(/</g, "\\u003c"));
  h = h.replace(/<!--(portadaNoticias|todasNoticias|archivoResumen|galeriaGrid|fechaCorta|calles|plano|horaTxt|diaES|diaGL)-->/g, (t, k) => k === "galeriaGrid" && p.vista !== "galeria" ? "" : ESTATICOS[l][k]);   // la galería estática solo en su página (el script la pinta al abrirla)
  h = h.replace(/placeholder="[^"]*" data-es-placeholder="([^"]*)" data-gl-placeholder="([^"]*)"/g, (t, es, gl) => `placeholder="${esc(l === "gl" ? gl : es)}"`);
  h = h.replace("<!--historia-->", p.vista === "historia" ? HISTORIA.replace(/^<!--[\s\S]*?-->\n/, "") : "");
  h = h.replace("<!--juegos-->", juegosHTML(p));
  h = h.replace("<!--documentos-->", p.vista === "documentacion" ? DOCUMENTOS_HTML : "").replace("<!--descargaSolicitud-->", descargas(["solicitud-es", "solicitud-gl"])).replace("<!--descargaAutorizacion-->", descargas(["autorizacion-es", "autorizacion-gl"]));
  // Archivo histórico: contenido solo en sus páginas
  {
    const A = p.vista === "archivo" ? (p.archivo ? archivoAnio(p.archivo, l) : archivoIndice(l)) : { titulo: "", entradilla: "", cuerpo: "" };
    const miga = p.archivo ? `<a href="noticias/archivo/">${ARC_TXT[l].arc}</a> › ${p.archivo.anio}` : (l === "gl" ? "Arquivo histórico" : "Archivo histórico");
    h = h.replace("<!--archivoMiga-->", p.vista === "archivo" ? miga : "").replace("<!--archivoTitulo-->", esc(A.titulo)).replace("<!--archivoEntradilla-->", A.entradilla).replace("<!--archivoCuerpo-->", A.cuerpo);
  }
  // Bloques condicionales <!--si:clave-->…<!--/si:clave-->: se quitan cuando la condición no se cumple
  const SI = { cuota_pendiente: !SITIO_D.cuota_confirmada, proc_pendiente: !SITIO_D.procesion.confirmada, archivo: p.vista === "archivo", donativos: !!DON.bizum };
  h = h.replace(/<!--si:(\w+)-->([\s\S]*?)<!--\/si:\1-->/g, (t, k, c) => { if (!(k in SI)) throw new Error("Condición desconocida: " + k); return SI[k] ? c : ""; });
  h = h.replace(/\/\*si:(\w+)\*\/([\s\S]*?)\/\*\/si:\1\*\//g, (t, k, c) => { if (!(k in SI)) throw new Error("Condición desconocida: " + k); return SI[k] ? c : ""; });
  h = h.replace(/\{\{(\w+)\}\}/g, (t, k) => { if (!(k in MARCAS)) throw new Error("Marca desconocida en plantilla.html: " + t); return esc0(MARCAS[k]); });
  // Sección visible en esta página
  if (p.vista !== "inicio") {
    h = h.replace('<section class="vista" data-vista="inicio" id="inicio">', '<section class="vista" data-vista="inicio" id="inicio" hidden>');
    h = h.replace(new RegExp(`(<section class="vista" data-vista="${p.vista}"[^>]*?) hidden>`), "$1>");
  }
  if (p.noticia) {   // contenido de la noticia ya en el HTML (luego el script lo pinta en el idioma elegido)
    const n = p.noticia;
    h = h.replace('<h1 id="notTit" tabindex="-1"></h1>', `<h1 id="notTit" tabindex="-1">${esc(n[l].t)}</h1>`);
    h = h.replace(/(<div class="etq" id="notFecha"[^>]*>)<\/div>/, `$1${l === "gl" ? "Publicada o" : "Publicada el"} ${fechaLarga(n.fecha, l)}${n.origen ? " · " + esc(n.origen[l === "gl" ? 1 : 0]) : ""}</div>`);
    h = h.replace('<article class="articulo" id="notCuerpo"></article>', `<article class="articulo" id="notCuerpo">${n.img ? fotoN(n) : ""}${n[l].c.map(x => `<p>${esc(x)}</p>`).join("")}</article>`);
  }
  // Fotos: versión WebP del tamaño justo, medidas reales y carga diferida fuera de la sección visible
  const tramos = [...h.matchAll(/<section class="vista" data-vista="([^"]+)"[^>]*>/g)].map(m => ({ i: m.index, v: m[1], oculta: /\shidden>$/.test(m[0]) }));
  const finMain = h.indexOf("</main>");
  h = h.replace(/<img\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (todo, attrs, pos) => {
    const src = (attrs.match(/\ssrc="img\/([^"]+)"/) || [])[1];
    if (!src || !IMG[src]) return todo;
    const t = tramos.filter(x => x.i < pos).pop();
    const oculta = (t && pos < finMain && t.oculta) || pos > finMain;
    let a = attrs;
    if (!/\swidth=/.test(a)) a += ` width="${IMG[src][0]}" height="${IMG[src][1]}"`;
    if (oculta && pos < finMain) a = a.replace(/\s(loading|fetchpriority)="[^"]*"/g, "").replace(' src="', ' data-src="') + ' loading="lazy"';
    else if (oculta) a = a.replace(/\s(loading|fetchpriority)="[^"]*"/g, "") + ' loading="lazy"';
    else if (!/\sloading=/.test(a) && !/fetchpriority/.test(a) && src !== "logo.png") a += ' loading="lazy"';
    if (!/\sdecoding=/.test(a)) a += ' decoding="async"';
    const propio = (a.match(/\sdata-sizes="([^"]*)"/) || [])[1];   // tamaño propio de esta imagen concreta
    if (propio) a = a.replace(/\sdata-sizes="[^"]*"/, "");
    const sizes = propio || SIZES[src] || (src.startsWith("galeria/") ? "(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 280px" : "(max-width: 760px) 100vw, 33vw");
    return `<picture><source type="image/webp" ${oculta && pos < finMain ? "data-srcset" : "srcset"}="${srcset(src)}" sizes="${sizes}"><img${a}></picture>`;
  });
  // Foto del día junto al Evangelio ya puesta (misma cuenta que plantilla.html, con el día de Madrid de la
  // generación, que se repite cada noche): así su hueco existe desde el primer pintado y nada se desplaza
  {
    const [yy, mm, dd] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" })
      .format(process.env.EVANGELIO_AHORA ? new Date(process.env.EVANGELIO_AHORA) : new Date()).split("-").map(Number);
    const fotos = GALERIA.fotos.filter(f => f.cat !== "archivo"), n = Math.round((Date.UTC(yy, mm - 1, dd) - Date.UTC(2026, 0, 1)) / 86400000);
    const f = fotos[((n % fotos.length) + fotos.length) % fotos.length], ruta = "galeria/" + f.archivo, m = IMG[ruta];
    const ALT = { ecce: "Santísimo Ecce-Homo de la Misericordia", clemencia: "Nuestra Señora de la Clemencia", cortejo: "Procesión de la Misericordia", capilla: "Capilla de la Misericordia" };
    if (m && h.includes('<img id="evFoto"')) {
      const visible = !/<section class="vista" data-vista="inicio"[^>]*\shidden>/.test(h);   // en Inicio: se carga ya
      h = h.replace('<source type="image/webp" id="evSrc" ', `<source type="image/webp" id="evSrc" ${visible ? "srcset" : "data-srcset"}="${srcset(ruta)}" `);
      h = h.replace('<img id="evFoto" alt=""', `<img id="evFoto" data-foto="${esc(f.archivo)}" ${visible ? "src" : "data-src"}="img/${esc(ruta)}" alt="${esc(ALT[f.cat] || "")}" width="${m[0]}" height="${m[1]}" class="${m[1] > m[0] ? "vert" : "hor"}"`);
      h = h.replace('<figcaption id="evCred"></figcaption>', `<figcaption id="evCred">${f.autor === GALERIA.autor_principal ? "Foto: María Simón" : ""}</figcaption>`);
    }
  }
  // La foto principal de la portada, cuanto antes
  if (p.vista === "inicio") h = h.replace("</title>", `</title>\n<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset("portada.jpg")}" imagesizes="${PORTADA_SIZES}" fetchpriority="high">`);
  // Solo el idioma de esta página (la 404 sirve para los dos: elige idioma por la dirección)
  if (!error) h = quitarIdioma(h, l === "es" ? "gl" : "es");
  // En gallego, los enlaces a páginas apuntan a las páginas en gallego (los de imágenes y datos, no)
  if (PRE[l]) h = h.replace(/\shref="([^"]*)"/g, (t, v) => RUTA_PAGINA.test(v) ? ` href="${PRE[l]}${v === "./" ? "" : v}"` : t);
  // Selector de idioma: enlaces de verdad a la página equivalente (funcionan sin JavaScript)
  const actual = x => !error && x === l ? ' aria-current="page"' : "";
  // El nombre accesible empieza por lo que se ve (ES/GL): quien usa control por voz dice «pulsar GL» (WCAG 2.5.3)
  h = h.replace("<!--idioma-->", `<div class="idioma" role="group" aria-label="Idioma · Lingua"><a href="${error ? "./" : p.ruta || "./"}" hreflang="es" lang="es" aria-label="ES · Castellano"${actual("es")}>ES</a><a href="${error ? "gl/" : "gl/" + p.ruta}" hreflang="gl" lang="gl" aria-label="GL · Galego"${actual("gl")}>GL</a></div>`);
  // Pie: enlace a esta misma página en el otro idioma (la 404, que lleva los dos, ofrece los dos)
  h = h.replace("<!--pieIdioma-->", error ? `<a class="pie-lang" href="gl/" hreflang="gl" lang="gl">Galego</a>`
    : l === "es" ? `<a class="pie-lang" href="gl/${p.ruta}" hreflang="gl" lang="gl">Galego</a>` : `<a class="pie-lang" href="${p.ruta || "./"}" hreflang="es" lang="es">Castellano</a>`);
  // Rutas relativas a la raíz de la web
  if (pref) {
    const fuera = /^(https?:|mailto:|tel:|data:|#|\$|\/|javascript:)/;
    h = h.replace(/\s(href|src|data-src|poster)="([^"]*)"/g, (t, at, v) => fuera.test(v) ? t : ` ${at}="${v === "./" ? pref : pref + v}"`);
    h = h.replace(/\s(srcset|data-srcset|imagesrcset)="([^"$]*)"/g, (t, at, v) => ` ${at}="${v.split(", ").map(x => pref + x).join(", ")}"`);
    h = h.replace(/url\((?!["']?(https?:|data:|#))/g, "url(" + pref);
  }
  // Política de seguridad del contenido (CSP). GitHub Pages no permite cabeceras propias, así que va en una
  // etiqueta <meta> (ahí no funcionan frame-ancestors, report-uri ni sandbox: ver docs/seguridad.md).
  // Todo prohibido salvo lo que se lista: scripts y estilos solo de esta página (por su huella sha256),
  // y de YouTube solo el cargador del reproductor y los archivos del propio reproductor.
  const huella = t => `'sha256-${createHash("sha256").update(t, "utf8").digest("base64")}'`;
  if (/<(script|style)\s[^>]*>/.test(h.replace(/<script type="application\/ld\+json">/g, ""))) throw new Error("Las etiquetas <script> y <style> deben ir sin atributos (la CSP las autoriza por su huella)");
  if (/\sstyle="/.test(h.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, ""))) throw new Error("No se permiten atributos style=\"…\" (la CSP no admite estilos en línea): usa una clase");
  const huellasJS = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => huella(m[1]));
  const huellasCSS = [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => huella(m[1]));
  const csp = [
    "default-src 'none'",
    `script-src ${huellasJS.join(" ")} https://www.youtube.com/iframe_api https://www.youtube.com/s/player/`,
    `style-src ${huellasCSS.join(" ")}`,
    "img-src 'self'", "font-src 'self'", "connect-src 'self'", "media-src 'self'",
    "frame-src https://www.youtube-nocookie.com",
    "object-src 'none'", "base-uri 'none'", "form-action 'none'",
    "upgrade-insecure-requests", "require-trusted-types-for 'script'"
  ].join("; ");
  h = h.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`);
  return h;
}

let n = 0;
const DOCUMENTOS_HTML = documentosHTML();
for (const p of PAGINAS) for (const l of p.ruta === "404.html" ? ["es"] : IDIOMAS) {
  const destino = p.ruta === "404.html" ? join(BASE, "404.html") : join(BASE, PRE[l], p.ruta, "index.html");
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, pagina(p, l)); n++;
}
// Noticias borradas: quitar su carpeta (en los dos idiomas)
for (const l of IDIOMAS) {
  const dir = join(BASE, PRE[l], "noticias");
  for (const d of readdirSync(dir, { withFileTypes: true }))
    if (d.isDirectory() && d.name !== "archivo" && !NOTICIAS.some(x => x.id === d.name)) rmSync(join(dir, d.name), { recursive: true });
  const arc = join(dir, "archivo");
  if (existsSync(arc)) for (const d of readdirSync(arc, { withFileTypes: true }))
    if (d.isDirectory() && !ARC.some(A => String(A.anio) === d.name)) rmSync(join(arc, d.name), { recursive: true });
}
// Bancos de preguntas publicados (solo las verificadas), junto a la página de su juego
for (const j of JUEGOS) if (j.publicado_datos) { mkdirSync(dirname(join(BASE, j.datos.destino)), { recursive: true }); writeFileSync(join(BASE, j.datos.destino), JSON.stringify(j.publicado_datos)); writeFileSync(join(BASE, j.datos.carrera), JSON.stringify(j.publicado_carrera)); }
for (const j of JUEGOS) if (j.publicado_banco) { mkdirSync(dirname(join(BASE, j.banco.destino)), { recursive: true }); writeFileSync(join(BASE, j.banco.destino), JSON.stringify(j.publicado_banco)); }
// Juegos retirados del catálogo: quitar su carpeta (en los dos idiomas)
for (const l of IDIOMAS) { const dir = join(BASE, PRE[l], "juegos"); if (existsSync(dir)) for (const d of readdirSync(dir, { withFileTypes: true })) if (d.isDirectory() && !JUEGOS.some(j => j.id === d.name)) rmSync(join(dir, d.name), { recursive: true }); }
if (ARC.length) writeFileSync(join(BASE, "noticias/archivo/buscar.json"), JSON.stringify(indiceBusqueda()));
else rmSync(join(BASE, "noticias/archivo"), { recursive: true, force: true });

// Mapa de la web para buscadores: cada dirección con sus equivalentes en el otro idioma (hreflang)
const urls = PAGINAS.filter(p => !p.noindex).flatMap(p => IDIOMAS.map(l => `  <url><loc>${SITIO}${PRE[l]}${p.ruta}</loc>${p.noticia ? `<lastmod>${p.noticia.actualizado || p.noticia.fecha}</lastmod>` : ""}${IDIOMAS.map(x => `<xhtml:link rel="alternate" hreflang="${x}" href="${SITIO}${PRE[x]}${p.ruta}"/>`).join("")}<xhtml:link rel="alternate" hreflang="x-default" href="${SITIO}${p.ruta}"/></url>`));
writeFileSync(join(BASE, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`);
writeFileSync(join(BASE, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITIO}sitemap.xml\n`);
writeFileSync(join(BASE, ".nojekyll"), "");
console.log(`${n} páginas generadas · sitemap.xml con ${urls.length} direcciones`);
