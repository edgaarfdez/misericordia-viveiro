#!/usr/bin/env node
// Genera las páginas de la web a partir de plantilla.html.
//
// Cada sección y cada noticia tiene su propia dirección (…/procesion/, …/noticias/nueva-web/) y su
// propio archivo, con título, descripción, imagen para redes y datos para buscadores. Todas son la misma
// web: al navegar dentro de ella no se recarga la página.
//
// Uso:  node scripts/paginas.mjs        (tras cambiar plantilla.html, una noticia o las fotos)
// Si se añaden o cambian fotos, antes:   python3 scripts/imagenes.py
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { generarCalendario, paraPagina, generarIcs } from "./calendario.mjs";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

// Dirección pública de la web. Si la Cofradía estrena dominio propio, basta con cambiarla aquí y volver a generar.
const SITIO = "https://misericordiaviveiro.com/";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const plantilla = readFileSync(join(BASE, "plantilla.html"), "utf8");
const IMG = JSON.parse(readFileSync(join(BASE, "datos/imagenes.json"), "utf8"));
const leer = f => JSON.parse(readFileSync(join(BASE, "datos", f), "utf8"));
const SITIO_D = leer("sitio.json"), NOTICIAS = leer("noticias.json"), GALERIA = leer("galeria.json"), RECORRIDO = leer("recorrido.json");
// La confirmación de horario y bandas vale solo para el año indicado en «anio_confirmada». Otros años quedan pendientes.
SITIO_D.procesion.confirmada = SITIO_D.procesion.confirmada === true && SITIO_D.procesion.anio_confirmada === +SITIO_D.procesion.inicio.slice(0, 4);
// Calendario perpetuo: fechas calculadas por reglas para tres años a partir de hoy (hora de Viveiro).
// CALENDARIO_HOY permite fijar la fecha en pruebas; por defecto, el día de Europe/Madrid en la generación.
const HOY_MADRID = process.env.CALENDARIO_HOY || new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const CALENDARIO = generarCalendario({ hoy: HOY_MADRID, cfg: SITIO_D, excepciones: leer("calendario-excepciones.json") });
const CAL_PAGINA = paraPagina(CALENDARIO);
const esc0 = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
for (const [k, v] of Object.entries({ ...SITIO_D.redes, mapa: SITIO_D.sede.mapa }))
  if (!/^https:\/\/[^\s"<>]+$/.test(v)) throw new Error(`datos/sitio.json: el enlace «${k}» debe empezar por https:// (${v})`);
if (!/^\d{9,15}$/.test(SITIO_D.contacto.whatsapp)) throw new Error("datos/sitio.json: whatsapp debe ser solo cifras, con prefijo de país (p. ej. 34600000000)");
const misa = SITIO_D.semanal[0] || { hora: "", dias: ["", ""] };
// Códigos de verificación de Search Console y Bing (públicos). Con ellos no hace falta tocar el DNS.
const VERIFICACION = Object.entries({ google: "google-site-verification", bing: "msvalidate.01" }).map(([k, nombre]) => {
  const v = (SITIO_D.verificacion || {})[k] || "";
  if (v && !/^[\w-]{10,100}$/.test(v)) throw new Error(`datos/sitio.json: verificacion.${k} debe ser solo el código (el valor de content="…")`);
  return v ? `\n<meta name="${nombre}" content="${v}">` : "";
}).join("");
// Marcas {{…}} de plantilla.html: cada dato se escribe una sola vez, en datos/sitio.json
const MARCAS = {
  whatsapp: SITIO_D.contacto.whatsapp, telefono: SITIO_D.contacto.telefono,
  instagram: SITIO_D.redes.instagram, facebook: SITIO_D.redes.facebook, x: SITIO_D.redes.x,
  mapa: SITIO_D.sede.mapa, direccion: SITIO_D.sede.direccion, localidad: SITIO_D.sede.localidad, cuota: SITIO_D.cuota,
  proc_anio: SITIO_D.procesion.inicio.slice(0, 4), inicio: SITIO_D.procesion.inicio,
  proc_hora: new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(new Date(SITIO_D.procesion.inicio)),
  misa_hora: misa.hora, misa_dias_es: misa.dias[0], misa_dias_gl: misa.dias[1], Misa_dias_es: capital(misa.dias[0]), Misa_dias_gl: capital(misa.dias[1])
};
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fechaLarga = (s, l = "es") => { const [y, m, d] = s.split("-").map(Number); return `${d} de ${(l === "gl" ? MESES_GL : MESES)[m - 1]} de ${y}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NOMBRE = "Cofradía de la Misericordia · Viveiro";
// Dos idiomas con direcciones propias: castellano en la raíz y gallego bajo gl/ (mismas rutas). Cada página lleva
// solo su idioma, su canonical y hreflang recíprocos (docs/seo.md).
const IDIOMAS = ["es", "gl"];
// Los juegos solo se generan en entornos internos (JUEGOS_DEV=1). En la web pública no existen ni aparecen en menús ni sitemap.
const JUEGOS_DEV = process.env.JUEGOS_DEV === "1";
const PRE = { es: "", gl: "gl/" };
const NOMBRES = { es: NOMBRE, gl: "Confraría da Misericordia · Viveiro" };
const MESES_GL = ["xaneiro", "febreiro", "marzo", "abril", "maio", "xuño", "xullo", "agosto", "setembro", "outubro", "novembro", "decembro"];

// Solo datos que ya publica la propia web
const ORGANIZACION = {
  "@type": "Organization", "@id": SITIO + "#cofradia",
  name: "Cofradía de la Misericordia", alternateName: ["Cofradía de la Misericordia de Viveiro", "Confraría da Misericordia de Viveiro", "Confraría da Misericordia", "Cofradía del Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia"],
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
  { ruta: "noticias/", vista: "noticias", titulo: "Noticias", og: "noticias", gl: { titulo: "Novas", desc: "Avisos, comunicados e actualidade da Confraría da Misericordia de Viveiro." },
    desc: "Avisos, comunicados y actualidad de la Cofradía de la Misericordia de Viveiro." },
  { ruta: "galeria/", vista: "galeria", titulo: "Galería", og: "galeria", gl: { titulo: "Galería", desc: "Fotografías do Santísimo Ecce-Homo, Nosa Señora da Clemencia, o cortexo e a Capela da Misericordia na Semana Santa de Viveiro." },
    desc: "Fotografías del Santísimo Ecce-Homo, Nuestra Señora de la Clemencia, el cortejo y la Capilla de la Misericordia en la Semana Santa de Viveiro." },
  { ruta: "hermandad/", vista: "hermandad", titulo: "Hazte cofrade", og: "hermandad", gl: { titulo: "Fai-te confrade", desc: "Como facerse confrade da Confraría da Misericordia de Viveiro e Grupo mozo." },
    desc: "Cómo hacerse cofrade de la Cofradía de la Misericordia de Viveiro y Grupo joven." },
  { ruta: "contacto/", vista: "contacto", titulo: "Contacto", og: "contacto", gl: { titulo: "Contacto", desc: "Como contactar coa Confraría da Misericordia de Viveiro: WhatsApp, redes sociais e sede na Capela da Misericordia." },
    desc: "Cómo contactar con la Cofradía de la Misericordia de Viveiro: WhatsApp, redes sociales y sede en la Capilla de la Misericordia." },
  { ruta: "aviso-legal/", vista: "legal", titulo: "Aviso legal y privacidad", og: "inicio", gl: { titulo: "Aviso legal e privacidade", desc: "Aviso legal, privacidade e servizos externos da web da Confraría da Misericordia de Viveiro." },
    desc: "Aviso legal, privacidad y servicios externos de la web de la Cofradía de la Misericordia de Viveiro." },
  ...(JUEGOS_DEV ? [
  { ruta: "juegos/", vista: "juegos", titulo: "Juegos", og: "la-cofradia", gl: { titulo: "Xogos", desc: "Cofradía Manager 3.0: simulación de gestión de la Cofradía de la Misericordia de Viveiro. Sin registro ni publicidad." },
    desc: "Cofradía Manager 3.0: simulación de gestión de la Cofradía de la Misericordia de Viveiro. Sin registro ni publicidad." },
  { ruta: "juegos/manager/", vista: "manager", titulo: "Cofradía Manager 3.0", og: "la-cofradia", gl: { titulo: "Cofradía Manager 3.0", desc: "Xoga unha carreira de xestión da Confraría da Misericordia de Viveiro: tenda, obras, actividades, acontecementos e Xoves Santo. Simulación sen datos persoais." },
    desc: "Juega una carrera de gestión de la Cofradía de la Misericordia de Viveiro: tienda, obras, actividades, acontecimientos y Jueves Santo. Simulación sin datos personales." },
  ] : []),
  ...NOTICIAS.map(n => ({
    ruta: `noticias/${n.id}/`, vista: "noticia", noticia: n, titulo: n.es.t, desc: n.es.r, gl: { titulo: n.gl.t, desc: n.gl.r },
    og: n.img && existsSync(join(BASE, "img/og", n.img.replace(/\.\w+$/, ".jpg"))) ? n.img.replace(/\.\w+$/, "") : "noticias"
  })),
  { ruta: "404.html", vista: "error", titulo: "Página no encontrada", og: "inicio", noindex: true,
    desc: "La dirección que buscas no existe o ha cambiado." }
];
const MIGAS = { es: { inicio: "Inicio", "la-cofradia": "La Cofradía", procesion: "Procesión", noticias: "Noticias", galeria: "Galería", hermandad: "Cofrades", contacto: "Contacto", legal: "Aviso legal y privacidad", juegos: "Juegos", manager: "Cofradía Manager 3.0" },
  gl: { inicio: "Inicio", "la-cofradia": "A Confraría", procesion: "Procesión", noticias: "Novas", galeria: "Galería", hermandad: "Confrades", contacto: "Contacto", legal: "Aviso legal e privacidade", juegos: "Xogos", manager: "Cofradía Manager 3.0" } };

// Tamaño con el que se muestra cada foto (para que el navegador elija la versión justa)
const PORTADA_SIZES = "(max-width: 650px) max(100vw, min(118vw, 75vh, 540px)), 100vw";
const SIZES = {
  "logo.png": "42px",
  // El recorte vertical de portada necesita más píxeles que el ancho del móvil.
  // El mismo valor se usa en la precarga para compartir la descarga.
  "portada.jpg": PORTADA_SIZES,
  "ecce-homo.jpg": "(max-width: 760px) 92vw, 530px", "clemencia.jpg": "(max-width: 760px) 92vw, 530px",
  // accesos de la portada: fotos oscurecidas de fondo, basta con menos resolución
  "galeria/hachones-calle.jpg": "(max-width: 760px) 50vw, 22vw", "galeria/ecce-homo-rostro.jpg": "(max-width: 760px) 50vw, 22vw", "galeria/capirotes-escudo.jpg": "(max-width: 760px) 50vw, 22vw",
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
  const pagina = { "@type": p.noticia ? "NewsArticle" : "WebPage", "@id": url + "#pagina", url, name: titulo, description: t.desc, inLanguage: l, isPartOf: { "@id": SITIO + "#web" }, image: imagen };
  if (p.noticia) Object.assign(pagina, { headline: t.titulo, datePublished: p.noticia.fecha, dateModified: p.noticia.actualizado || p.noticia.fecha, author: { "@id": SITIO + "#cofradia" }, publisher: { "@id": SITIO + "#cofradia" } });
  if (p.vista !== "inicio" && !p.noindex) {
    const migas = [{ n: MIGAS[l].inicio, u: base }];
    if (p.noticia) migas.push({ n: MIGAS[l].noticias, u: base + "noticias/" });
    if (p.vista === "manager") migas.push({ n: MIGAS[l].juegos, u: base + "juegos/" });
    migas.push({ n: p.noticia ? t.titulo : MIGAS[l][p.vista], u: url });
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

// Las tarjetas y la galería se generan una sola vez, también para navegadores sin JavaScript.
const fotoN = n => `<div class="ft"><svg aria-hidden="true"><use href="#corona"/></svg>${n.img ? `<img src="img/${esc(n.img)}" alt="" loading="lazy" data-fallo="quitar">` : ""}</div>`;
const tarjetaN = (n, clase = "tarjeta", l = "es") => `<a class="${clase}" href="noticias/${esc(n.id)}/">${fotoN(n)}<div class="txt"><time class="etq" datetime="${esc(n.fecha)}">${fechaLarga(n.fecha, l)}</time><h3>${esc(n[l].t)}</h3><p>${esc(n[l].r)}</p><span class="leer">${l === "gl" ? "Ler máis ›" : "Leer más ›"}</span></div></a>`;
function estaticos(l = "es") {
  const k = l === "gl" ? 1 : 0;
  const [d, ...resto] = NOTICIAS;
  const portada = (d ? tarjetaN(d, "destacada", l) : "") + `<div class="grid">${resto.slice(0, 4).map(n => tarjetaN(n, "tarjeta", l)).join("")}</div>`;
  const anios = [...new Set(NOTICIAS.map(n => n.fecha.slice(0, 4)))].sort().reverse();
  const todas = NOTICIAS.length ? anios.map(a => `<h2 class="anio">${a}</h2><div class="grid">${NOTICIAS.filter(n => n.fecha.startsWith(a)).map(n => tarjetaN(n, "tarjeta", l)).join("")}</div>`).join("") : `<p class="vacio">${l === "gl" ? "Aínda non hai novas publicadas." : "Todavía no hay noticias publicadas."}</p>`;
  const filtros = Object.entries(GALERIA.categorias).map(([id, nombre]) =>
    `<button type="button" data-cat="${esc(id)}" aria-pressed="${id === "todas"}">${esc(nombre[k])}</button>`).join("");
  const galeria = `<div class="chips">${filtros}</div><div class="galeria">${GALERIA.fotos.map((f, i) =>
    `<figure><a href="img/galeria/${esc(f.archivo)}" data-i="${i}" aria-label="Ampliar foto: ${esc(f.alt[k])}"><img src="img/galeria/${esc(f.archivo)}" data-sizes="(max-width:350px) 92vw, (max-width:700px) 45vw, (max-width:1020px) 30vw, 268px" alt="${esc(f.alt[k])}" loading="lazy"></a><figcaption aria-hidden="true">${esc(f.titulo[k])}</figcaption></figure>`).join("")}</div>`;
  const ini = new Date(SITIO_D.procesion.inicio);
  const dia = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" }).format(ini);
  const diaGL = (() => { const [dd, , mm, , yy] = new Intl.DateTimeFormat("es", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Madrid" }).formatToParts(ini).map(x => x.value); return `${dd} de ${["xaneiro","febreiro","marzo","abril","maio","xuño","xullo","agosto","setembro","outubro","novembro","decembro"][mm - 1]} de ${yy}`; })();
  const hora = new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(ini);
  return {
    portadaNoticias: portada, todasNoticias: todas, galeriaGrid: galeria,
    fechaCorta: l === "gl" ? `Xoves Santo, ${diaGL} · ${hora}${SITIO_D.procesion.confirmada ? "" : " (hora prevista)"}` : `Jueves Santo, ${dia} · ${hora}${SITIO_D.procesion.confirmada ? "" : " (hora prevista)"}`,
    horaTxt: hora + " h",
    diaES: `Jueves Santo, ${dia}`, diaGL: `Xoves Santo, ${diaGL}`
  };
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
const RUTA_PAGINA = /^(\.\/|(la-cofradia|procesion|noticias|galeria|hermandad|contacto|aviso-legal|juegos)\/)/;


// ---------- Cofradía Manager 3.0 (juegos/manager/) y su portada (juegos/) ----------
// Página propia y mínima (no usa la plantilla de la web: su interfaz tiene estilos y comportamiento propios), con la misma CSP por huellas:
// los scripts del juego se juntan en uno solo en línea y su CSS va en un <style>. Los datos que carga por fetch (recorrido de Carlos V y catálogos
// del motor 2.0 para migrar partidas) se copian junto a la página en cada idioma. La carrera usa solo contenido de datos/ y secciones/juegos/ (sin fixtures).
const DIR_JUEGOS = join(BASE, "secciones/juegos");
const MODULOS_MANAGER = ["manager-motor", "manager-calendario", "manager-carrera", "manager-contratos", "manager-economia", "manager-financiacion", "manager-existencias", "manager-cofrades", "manager-tienda", "manager-progresion", "manager-patrimonio", "manager-reloj", "manager-agenda", "manager-eventos", "manager-instalaciones", "manager-plano", "manager-reputacion", "manager-procesion", "manager-orquestador", "manager-guardado", "manager-catalogo-eur", "manager-contenido-v3", "manager-eventos-eur", "manager-hitos-eur", "manager-migracion", "manager-indicadores"];
const VERSION_MANAGER = "3.0";
const TXT_JUEGOS = {
  es: { volver: "Cofradía de la Misericordia · Viveiro", juegos: "Juegos", idioma: "Idioma", pie: "Simulación: los datos de la partida se guardan solo en tu navegador. Las cantidades, fechas y nombres del juego son de simulación y no son cuentas reales de la Cofradía.", legal: "Aviso legal y privacidad", sinjs: "Para jugar hay que activar JavaScript en el navegador.", saltar: "Saltar al contenido",
    h1: "Juegos", intro: "Simulación de gestión de la Cofradía: tienda, obras, actividades, acontecimientos, cierres anuales y Jueves Santo.", jugar: "Jugar a Cofradía Manager 3.0", desc: "Versión 3.0. Carrera nueva o importación de partidas del Manager 2.0 guardadas en este navegador." },
  gl: { volver: "Confraría da Misericordia · Viveiro", juegos: "Xogos", idioma: "Lingua", pie: "Simulación: os datos da partida gárdanse só no teu navegador. As cantidades, datas e nomes do xogo son de simulación e non son contas reais da Confraría.", legal: "Aviso legal e privacidade", sinjs: "Para xogar hai que activar JavaScript no navegador.", saltar: "Saltar ao contido",
    h1: "Xogos", intro: "Simulación de xestión da Confraría: tenda, obras, actividades, acontecementos, peches anuais e Xoves Santo.", jugar: "Xogar a Cofradía Manager 3.0", desc: "Versión 3.0. Carreira nova ou importación de partidas do Manager 2.0 gardadas neste navegador." }
};
const CSS_BARRA = ".barra-web{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;justify-content:space-between;padding:.6rem 1rem;background:#2b1d3a;color:#fff;font:600 1rem/1.3 system-ui,sans-serif}.barra-web a{color:#fff;text-decoration:underline;text-underline-offset:3px}.barra-web a:focus-visible{outline:3px solid #ffd54a;outline-offset:2px}.barra-web .idioma a{margin-left:.6rem;padding:.35rem .6rem;min-height:44px;display:inline-flex;align-items:center}.barra-web .idioma a[aria-current]{background:#fff;color:#2b1d3a;text-decoration:none;border-radius:4px}.pie-web{padding:1rem;font:.9rem/1.5 system-ui,sans-serif;max-width:60rem;margin:1rem auto}.pie-web a{color:inherit}.portada-juegos{max-width:40rem;margin:1.5rem auto;padding:0 1rem;font:1.05rem/1.6 system-ui,sans-serif}.portada-juegos .jugar{display:inline-block;margin-top:1rem;padding:.8rem 1.2rem;background:#2b1d3a;color:#fff;border-radius:6px;text-decoration:none;font-weight:700;min-height:44px}.portada-juegos .jugar:focus-visible{outline:3px solid #ffd54a;outline-offset:2px}";
function datosManager() {
  const v2 = readFileSync(join(BASE, "scripts/datos-prueba/datos-v2.json"), "utf8"), rec = readFileSync(join(BASE, "scripts/datos-prueba/procesion/recorrido-repositorio.json"), "utf8");
  JSON.parse(v2); JSON.parse(rec);
  for (const l of IDIOMAS) { const d = join(BASE, PRE[l], "juegos/manager/datos"); mkdirSync(d, { recursive: true }); writeFileSync(join(d, "v2.json"), v2); writeFileSync(join(d, "recorrido.json"), rec); }
}
function paginaJuego(p, l) {
  const T = TXT_JUEGOS[l], t = l === "gl" ? p.gl : p, ruta = PRE[l] + p.ruta, prof = ruta.split("/").filter(Boolean).length, pref = "../".repeat(prof), url = SITIO + ruta, esManager = p.vista === "manager";
  const alt = IDIOMAS.map(x => ` data-alt-${x}="${pref + PRE[x] + p.ruta}"`).join("");
  let css = CSS_BARRA, js = "";
  if (esManager) {
    css = readFileSync(join(BASE, "scripts/v3-dev/app.css"), "utf8") + "\n" + CSS_BARRA;
    js = [...MODULOS_MANAGER.map(m => readFileSync(join(DIR_JUEGOS, m + ".js"), "utf8")), readFileSync(join(BASE, "scripts/v3-dev/app.js"), "utf8")].join("\n;\n");
    if (/<\/script/i.test(js) || /fixtures-dev/.test(js)) throw new Error("Cofradía Manager: el script contiene </script> o referencias a fixtures");
  }
  const barra = `<header class="barra-web"><a href="${pref}${PRE[l] ? PRE[l] : ""}" lang="${l}">${T.volver}</a><nav class="idioma" role="group" aria-label="${T.idioma}"><a href="${pref}${p.ruta}" hreflang="es" lang="es" aria-label="ES, castellano"${l === "es" ? ' aria-current="true"' : ""}>ES</a><a href="${pref}gl/${p.ruta}" hreflang="gl" lang="gl" aria-label="GL, galego"${l === "gl" ? ' aria-current="true"' : ""}>GL</a></nav></header>`;
  const cuerpo = esManager ? `<div id="app"><noscript><main id="principal" tabindex="-1"><p>${T.sinjs}</p></main></noscript></div>` : `<main id="principal" class="portada-juegos" tabindex="-1"><h1>${T.h1}</h1><p>${T.intro}</p><p>${T.desc}</p><a class="jugar" href="manager/">${T.jugar}</a></main>`;
  const pie = `<footer class="pie-web"><p>${T.pie}</p><p><a href="${pref}${PRE[l]}aviso-legal/">${T.legal}</a></p></footer>`;
  const huella = x => `'sha256-${createHash("sha256").update(x, "utf8").digest("base64")}'`;
  const csp = ["default-src 'none'", `script-src ${js ? huella(js) : "'none'"}`, `style-src ${huella(css)}`, "img-src 'self'", "font-src 'self'", "connect-src 'self'", "media-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "upgrade-insecure-requests", "require-trusted-types-for 'script'"].join("; ");
  const cab = cabeza(p, url, l);
  return `<!doctype html>\n<html lang="${l}" data-lang="${l}"${PRE[l] ? ` data-rutas="${PRE[l]}"` : ""} data-raiz="${pref}"${alt}>\n<head>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="strict-origin-when-cross-origin">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${cab}\n<style>${css}</style>\n</head>\n<body>\n<a class="salto" href="#principal">${T.saltar}</a>\n${barra}\n${cuerpo}\n${pie}\n${js ? `<script>${js}</script>\n` : ""}</body>\n</html>\n`;
}

function pagina(p, l = "es") {
  if (p.vista === "juegos" || p.vista === "manager") return paginaJuego(p, l);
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
  h = h.replace("/*DATOS*/{}", JSON.stringify({ sitio: SITIO_D, calendario: CAL_PAGINA, noticias: NOTICIAS, galeria: GALERIA, recorrido: RECORRIDO.tramos.map(({ id, es, gl, foto, puntos }) => ({ id, es, gl, foto, puntos })) }).replace(/</g, "\\u003c"));
  h = h.replace(/<!--(portadaNoticias|todasNoticias|galeriaGrid|fechaCorta|calles|plano|horaTxt|diaES|diaGL)-->/g, (t, k) => ESTATICOS[l][k]);
  // Bloques condicionales <!--si:clave-->…<!--/si:clave-->: se quitan cuando la condición no se cumple
  const SI = { cuota_confirmada: !!SITIO_D.cuota_confirmada, cuota_pendiente: !SITIO_D.cuota_confirmada, proc_pendiente: !SITIO_D.procesion.confirmada, juegos: JUEGOS_DEV };
  h = h.replace(/<!--si:(\w+)-->([\s\S]*?)<!--\/si:\1-->/g, (t, k, c) => { if (!(k in SI)) throw new Error("Condición desconocida: " + k); return SI[k] ? c : ""; });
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
  const accesos = h.indexOf('<nav class="accesos"');
  h = h.replace(/<img\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (todo, attrs, pos) => {
    const src = (attrs.match(/\ssrc="img\/([^"]+)"/) || [])[1];
    if (!src || !IMG[src]) return todo;
    const t = tramos.filter(x => x.i < pos).pop();
    // En otra sección la portada también está oculta. La navegación interna la activa al volver.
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
    const diferida = t?.v === "inicio" && pos >= accesos && pos < finMain && !oculta;
    const conjunto = srcset(src);
    const normal = `<picture><source type="image/webp" srcset="${conjunto}" sizes="${sizes}"><img${a}></picture>`;
    if (diferida) {
      const diferir = a.replace(' src="', ' data-src="');
      return `<picture class="diferida"><source type="image/webp" data-srcset="${conjunto}" sizes="${sizes}"><img${diferir}></picture><noscript>${normal}</noscript>`;
    }
    return oculta && pos < finMain ? normal.replace(" srcset=", " data-srcset=") : normal;
  });
  // Foto del día junto al Evangelio ya puesta (misma cuenta que plantilla.html, con el día de Madrid de la
  // generación, que se repite cada noche): así su hueco existe desde el primer pintado y nada se desplaza
  {
    const [yy, mm, dd] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" })
      .format(process.env.EVANGELIO_AHORA ? new Date(process.env.EVANGELIO_AHORA) : new Date()).split("-").map(Number);
    const fotos = GALERIA.fotos, n = Math.round((Date.UTC(yy, mm - 1, dd) - Date.UTC(2026, 0, 1)) / 86400000);
    const f = fotos[((n % fotos.length) + fotos.length) % fotos.length], ruta = "galeria/" + f.archivo, m = IMG[ruta];
    const ALT = l === "gl"
      ? { ecce: "Santísimo Ecce-Homo da Misericordia", clemencia: "Nosa Señora da Clemencia", cortejo: "Procesión da Misericordia", capilla: "Capela da Misericordia" }
      : { ecce: "Santísimo Ecce-Homo de la Misericordia", clemencia: "Nuestra Señora de la Clemencia", cortejo: "Procesión de la Misericordia", capilla: "Capilla de la Misericordia" };
    if (m && h.includes('<img id="evFoto"')) {
      const visible = !/<section class="vista" data-vista="inicio"[^>]*\shidden>/.test(h);   // en Inicio: se carga ya
      h = h.replace('<source type="image/webp" id="evSrc" ', `<source type="image/webp" id="evSrc" ${visible ? "srcset" : "data-srcset"}="${srcset(ruta)}" `);
      h = h.replace('<img id="evFoto" alt=""', `<img id="evFoto" data-foto="${esc(f.archivo)}" ${visible ? "src" : "data-src"}="img/${esc(ruta)}" alt="${esc(ALT[f.cat] || "")}" width="${m[0]}" height="${m[1]}" class="${m[1] > m[0] ? "vert" : "hor"}"`);
      h = h.replace('<figcaption id="evCred"></figcaption>', `<figcaption id="evCred">${f.autor === GALERIA.autor_principal ? "Foto: María Simón" : ""}</figcaption>`);
    }
  }
  // La foto principal de la portada, cuanto antes
  // Cabecera de las subpáginas: fondo CSS, así que se precarga aquí para que no tarde en descubrirse
  if (p.vista !== "inicio" && h.includes('class="cabpag"')) h = h.replace("</title>", `</title>\n<link rel="preload" as="image" type="image/webp" href="img/v/cabecera-1080.webp" fetchpriority="high">`);
  if (p.vista === "inicio") h = h.replace("</title>", `</title>${VERIFICACION}\n<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset("portada.jpg")}" imagesizes="${PORTADA_SIZES}" fetchpriority="high">`);
  // Solo el idioma de esta página (la 404 sirve para los dos: elige idioma por la dirección)
  if (!error) h = quitarIdioma(h, l === "es" ? "gl" : "es");
  // En gallego, los enlaces a páginas apuntan a las páginas en gallego (los de imágenes y datos, no)
  if (PRE[l]) h = h.replace(/\shref="([^"]*)"/g, (t, v) => RUTA_PAGINA.test(v) ? ` href="${PRE[l]}${v === "./" ? "" : v}"` : t);
  // Selector de idioma: enlaces de verdad a la página equivalente (funcionan sin JavaScript)
  const actual = x => !error && x === l ? ' aria-current="page"' : "";
  h = h.replace("<!--idioma-->", `<div class="idioma" role="group" aria-label="Idioma · Lingua"><a href="${error ? "./" : p.ruta || "./"}" hreflang="es" lang="es" aria-label="ES, castellano"${actual("es")}>ES</a><a href="${error ? "gl/" : "gl/" + p.ruta}" hreflang="gl" lang="gl" aria-label="GL, galego"${actual("gl")}>GL</a></div>`);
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
  const huella = t => `'sha256-${createHash("sha256").update(t, "utf8").digest("base64")}'`;
  if (/<(script|style)\s[^>]*>/.test(h.replace(/<script type="application\/ld\+json">/g, ""))) throw new Error("Las etiquetas <script> y <style> deben ir sin atributos (la CSP las autoriza por su huella)");
  if (/\sstyle="/.test(h.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, ""))) throw new Error("No se permiten atributos style=\"…\" (la CSP no admite estilos en línea): usa una clase");
  const huellasJS = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => huella(m[1]));
  const huellasCSS = [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => huella(m[1]));
  const csp = [
    "default-src 'none'",
    `script-src ${huellasJS.join(" ")}`,
    `style-src ${huellasCSS.join(" ")}`,
    "img-src 'self'", "font-src 'self'", "connect-src 'self' https://edgaarfdez.github.io https://raw.githubusercontent.com", "media-src 'self'",
    "object-src 'none'", "base-uri 'none'", "form-action 'none'",
    "upgrade-insecure-requests", "require-trusted-types-for 'script'"
  ].join("; ");
  h = h.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`);
  return h;
}

datosManager();
let n = 0;
for (const p of PAGINAS) for (const l of p.ruta === "404.html" ? ["es"] : IDIOMAS) {
  const destino = p.ruta === "404.html" ? join(BASE, "404.html") : join(BASE, PRE[l], p.ruta, "index.html");
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, pagina(p, l)); n++;
}
// Noticias borradas: quitar su carpeta (en los dos idiomas)
for (const l of IDIOMAS) {
  const dir = join(BASE, PRE[l], "noticias");
  for (const d of readdirSync(dir, { withFileTypes: true }))
    if (d.isDirectory() && !NOTICIAS.some(x => x.id === d.name)) rmSync(join(dir, d.name), { recursive: true });
}

// Mapa de la web para buscadores: cada dirección con sus equivalentes en el otro idioma (hreflang)
const urls = PAGINAS.filter(p => !p.noindex).flatMap(p => IDIOMAS.map(l => `  <url><loc>${SITIO}${PRE[l]}${p.ruta}</loc>${p.noticia ? `<lastmod>${p.noticia.actualizado || p.noticia.fecha}</lastmod>` : ""}${IDIOMAS.map(x => `<xhtml:link rel="alternate" hreflang="${x}" href="${SITIO}${PRE[x]}${p.ruta}"/>`).join("")}<xhtml:link rel="alternate" hreflang="x-default" href="${SITIO}${p.ruta}"/></url>`));
// Calendario descargable en cada idioma (mismos actos, textos en castellano o gallego)
{
  // Sello estable (día de Madrid, no la hora exacta): así dos generaciones del mismo día dan el mismo paquete
  const DTSTAMP = HOY_MADRID.replace(/-/g, "") + "T000000Z";
  const sede = [SITIO_D.sede.nombre[0] + ", " + SITIO_D.sede.direccion + ", " + SITIO_D.sede.localidad, SITIO_D.sede.nombre[1] + ", " + SITIO_D.sede.direccion + ", " + SITIO_D.sede.localidad];
  writeFileSync(join(BASE, "calendario.ics"), generarIcs(CALENDARIO, "es", { dtstamp: DTSTAMP, lugarSede: sede, nombre: "Cofradía de la Misericordia · Cultos y actos" }));
  writeFileSync(join(BASE, "gl", "calendario.ics"), generarIcs(CALENDARIO, "gl", { dtstamp: DTSTAMP, lugarSede: sede, nombre: "Cofradía da Misericordia · Cultos e actos" }));
}
writeFileSync(join(BASE, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`);
writeFileSync(join(BASE, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITIO}sitemap.xml\n`);
writeFileSync(join(BASE, ".nojekyll"), "");
console.log(`${n} páginas generadas · sitemap.xml con ${urls.length} direcciones`);
