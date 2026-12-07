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
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

// Dirección pública de la web. Si la Cofradía estrena dominio propio, basta con cambiarla aquí y volver a generar.
const SITIO = "https://edgaarfdez.github.io/misericordia-viveiro/";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const plantilla = readFileSync(join(BASE, "plantilla.html"), "utf8");
const IMG = JSON.parse(readFileSync(join(BASE, "datos/imagenes.json"), "utf8"));
const leer = f => JSON.parse(readFileSync(join(BASE, "datos", f), "utf8"));
const SITIO_D = leer("sitio.json"), NOTICIAS = leer("noticias.json"), GALERIA = leer("galeria.json"), RECORRIDO = leer("recorrido.json");
const esc0 = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
for (const [k, v] of Object.entries({ ...SITIO_D.redes, mapa: SITIO_D.sede.mapa }))
  if (!/^https:\/\/[^\s"<>]+$/.test(v)) throw new Error(`datos/sitio.json: el enlace «${k}» debe empezar por https:// (${v})`);
if (!/^\d{9,15}$/.test(SITIO_D.contacto.whatsapp)) throw new Error("datos/sitio.json: whatsapp debe ser solo cifras, con prefijo de país (p. ej. 34600000000)");
const misa = SITIO_D.semanal[0] || { hora: "", dias: ["", ""] };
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
const fechaLarga = s => { const [y, m, d] = s.split("-").map(Number); return `${d} de ${MESES[m - 1]} de ${y}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NOMBRE = "Cofradía de la Misericordia · Viveiro";

// Solo datos que ya publica la propia web
const ORGANIZACION = {
  "@type": "Organization", "@id": SITIO + "#cofradia",
  name: "Cofradía de la Misericordia", alternateName: ["Confraría da Misericordia", "Cofradía del Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia"],
  url: SITIO, logo: SITIO + "img/logo.png",
  sameAs: Object.values(SITIO_D.redes),
  location: { "@type": "Place", name: SITIO_D.sede.nombre[0], address: { "@type": "PostalAddress", streetAddress: SITIO_D.sede.direccion, addressLocality: "Viveiro", addressRegion: "Lugo", addressCountry: "ES" } }
};

const PAGINAS = [
  { ruta: "", vista: "inicio", titulo: NOMBRE, og: "inicio",
    desc: `Cofradía del Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia. Semana Santa de Viveiro: Procesión de la Misericordia, Evangelio del día y Eucaristía todos los ${misa.dias[0]} a las ${misa.hora}.` },
  { ruta: "la-cofradia/", vista: "la-cofradia", titulo: "La Cofradía", og: "la-cofradia",
    desc: "Historia, Sagrados Titulares (Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia) y sede de la Cofradía en la Capilla de la Misericordia de Viveiro." },
  { ruta: "procesion/", vista: "procesion", titulo: "Procesión de la Misericordia", og: "procesion",
    desc: "La Procesión de la Misericordia sale la noche del Jueves Santo desde la Capilla de la Misericordia de Viveiro. Día y hora, recorrido, información para asistir, cortejo y bandas." },
  { ruta: "noticias/", vista: "noticias", titulo: "Noticias", og: "noticias",
    desc: "Avisos, comunicados y actualidad de la Cofradía de la Misericordia de Viveiro." },
  { ruta: "galeria/", vista: "galeria", titulo: "Galería", og: "galeria",
    desc: "Fotografías del Santísimo Ecce-Homo, Nuestra Señora de la Clemencia, el cortejo y la Capilla de la Misericordia en la Semana Santa de Viveiro." },
  { ruta: "hermandad/", vista: "hermandad", titulo: "Hermandad", og: "hermandad",
    desc: "Cómo hacerse hermano de la Cofradía de la Misericordia de Viveiro y Grupo joven." },
  { ruta: "contacto/", vista: "contacto", titulo: "Contacto", og: "contacto",
    desc: "Cómo contactar con la Cofradía de la Misericordia de Viveiro: WhatsApp, redes sociales y sede en la Capilla de la Misericordia." },
  { ruta: "aviso-legal/", vista: "legal", titulo: "Aviso legal y privacidad", og: "inicio",
    desc: "Aviso legal, privacidad y servicios externos de la web de la Cofradía de la Misericordia de Viveiro." },
  ...NOTICIAS.map(n => ({
    ruta: `noticias/${n.id}/`, vista: "noticia", noticia: n, titulo: n.es.t, desc: n.es.r,
    og: n.img && existsSync(join(BASE, "img/og", n.img.replace(/\.\w+$/, ".jpg"))) ? n.img.replace(/\.\w+$/, "") : "noticias"
  })),
  { ruta: "404.html", vista: "error", titulo: "Página no encontrada", og: "inicio", noindex: true,
    desc: "La dirección que buscas no existe o ha cambiado." }
];
const MIGAS = { "la-cofradia": "La Cofradía", procesion: "Procesión", noticias: "Noticias", galeria: "Galería", hermandad: "Hermandad", contacto: "Contacto", legal: "Aviso legal y privacidad" };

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

function cabeza(p, url) {
  const titulo = p.vista === "inicio" ? NOMBRE : `${p.titulo} · ${NOMBRE}`;
  const imagen = `${SITIO}img/og/${p.og}.jpg`;
  const pagina = { "@type": p.noticia ? "NewsArticle" : "WebPage", "@id": url + "#pagina", url, name: titulo, description: p.desc, inLanguage: "es", isPartOf: { "@id": SITIO + "#web" }, image: imagen };
  if (p.noticia) Object.assign(pagina, { headline: p.titulo, datePublished: p.noticia.fecha, dateModified: p.noticia.actualizado || p.noticia.fecha, author: { "@id": SITIO + "#cofradia" }, publisher: { "@id": SITIO + "#cofradia" } });
  if (p.vista !== "inicio" && !p.noindex) {
    const migas = [{ n: "Inicio", u: SITIO }];
    if (p.noticia) migas.push({ n: "Noticias", u: SITIO + "noticias/" });
    migas.push({ n: p.noticia ? p.titulo : MIGAS[p.vista], u: url });
    pagina.breadcrumb = { "@type": "BreadcrumbList", itemListElement: migas.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.n, item: m.u })) };
  }
  const grafo = { "@context": "https://schema.org", "@graph": [ORGANIZACION, { "@type": "WebSite", "@id": SITIO + "#web", url: SITIO, name: NOMBRE, inLanguage: ["es", "gl"], publisher: { "@id": SITIO + "#cofradia" } }, pagina] };
  const m = [
    `<title>${esc(titulo)}</title>`,
    `<meta name="description" content="${esc(p.desc)}">`,
    p.noindex ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="${p.noticia ? "article" : "website"}">`,
    `<meta property="og:site_name" content="${NOMBRE}">`,
    `<meta property="og:title" content="${esc(p.vista === "inicio" ? NOMBRE : p.titulo)}">`,
    `<meta property="og:description" content="${esc(p.desc)}">`,
    p.noindex ? "" : `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${imagen}">`,
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`,
    `<meta property="og:locale" content="es_ES"><meta property="og:locale:alternate" content="gl_ES">`,
    p.noticia ? `<meta property="article:published_time" content="${p.noticia.fecha}">` : "",
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@eccehomoviveiro">`,
    p.noindex ? "" : `<script type="application/ld+json">${JSON.stringify(grafo).replace(/</g, "\\u003c")}</script>`
  ];
  return m.filter(Boolean).join("\n");
}

// Contenido que se ve aunque JavaScript no funcione (luego el script lo vuelve a pintar en el idioma elegido)
const fotoN = n => `<div class="ft"><svg aria-hidden="true"><use href="#corona"/></svg>${n.img ? `<img src="img/${esc(n.img)}" alt="" loading="lazy" data-fallo="quitar">` : ""}</div>`;
const tarjetaN = (n, clase = "tarjeta") => `<a class="${clase}" href="noticias/${esc(n.id)}/">${fotoN(n)}<div class="txt"><time class="etq" datetime="${esc(n.fecha)}">${fechaLarga(n.fecha)}</time><h3>${esc(n.es.t)}</h3><p>${esc(n.es.r)}</p><span class="leer">Leer más ›</span></div></a>`;
function estaticos() {
  const [d, ...resto] = NOTICIAS;
  const portada = (d ? tarjetaN(d, "destacada") : "") + `<div class="grid">${resto.slice(0, 4).map(n => tarjetaN(n)).join("")}</div>`;
  const anios = [...new Set(NOTICIAS.map(n => n.fecha.slice(0, 4)))].sort().reverse();
  const todas = NOTICIAS.length ? anios.map(a => `<h2 class="anio">${a}</h2><div class="grid">${NOTICIAS.filter(n => n.fecha.startsWith(a)).map(n => tarjetaN(n)).join("")}</div>`).join("") : `<p class="vacio">Todavía no hay noticias publicadas.</p>`;
  const galeria = `<div class="galeria">${GALERIA.fotos.map(f => `<figure><a href="img/galeria/${esc(f.archivo)}"><img src="img/galeria/${esc(f.archivo)}" alt="${esc(f.alt[0])}" loading="lazy"></a><figcaption aria-hidden="true">${esc(f.titulo[0])}</figcaption></figure>`).join("")}</div>`;
  const ini = new Date(SITIO_D.procesion.inicio);
  const dia = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" }).format(ini);
  const diaGL = (() => { const [dd, , mm, , yy] = new Intl.DateTimeFormat("es", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Madrid" }).formatToParts(ini).map(x => x.value); return `${dd} de ${["xaneiro","febreiro","marzo","abril","maio","xuño","xullo","agosto","setembro","outubro","novembro","decembro"][mm - 1]} de ${yy}`; })();
  const hora = new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(ini);
  return {
    portadaNoticias: portada, todasNoticias: todas, galeriaGrid: galeria,
    fechaCorta: `Jueves Santo, ${dia} · ${hora}${SITIO_D.procesion.confirmada ? "" : " (hora prevista)"}`,
    horaTxt: hora + " h",
    diaES: `Jueves Santo, ${dia}`, diaGL: `Xoves Santo, ${diaGL}`
  };
}
// Plano del recorrido (SVG propio, sin mapas de terceros): se ve aunque no haya JavaScript
function plano() {
  const T = Object.fromEntries(RECORRIDO.tramos.map(t => [t.id, t]));
  const d = pts => "M" + pts.map(p => p.join(" ")).join("L");
  const ruta = ["puente", "marina", "cervantes", "plaza", "puerta"].filter(k => T[k]);
  const flecha = (x, y, ang) => `<path class="pl-flecha" d="M-9 -7L3 0L-9 7" transform="translate(${x} ${y}) rotate(${ang})"/>`;
  const salida = T.salida.puntos[0], puerta = T.puerta && T.puerta.hito;
  const txt = (x, y, es, gl, extra = "", cls = "") => `<text x="${x}" y="${y}" ${extra} class="${cls} es">${esc(es)}</text><text x="${x}" y="${y}" ${extra} class="${cls} gl">${esc(gl)}</text>`;
  return `<svg class="plano-svg" viewBox="120 250 680 1180" role="img" aria-labelledby="planoTit planoDesc" focusable="false">
<title id="planoTit">Plano del recorrido de la Procesión de la Misericordia</title>
<desc id="planoDesc">${esc(RECORRIDO.tramos.map(t => t.es).join(", "))}.</desc>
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
const ESTATICOS = { ...estaticos(), plano: plano(), calles: pasos() };

function pagina(p) {
  const prof = p.ruta === "404.html" ? -1 : p.ruta.split("/").filter(Boolean).length;
  const pref = prof === -1 ? new URL(SITIO).pathname : "../".repeat(prof);   // 404.html: GitHub la sirve en cualquier dirección
  const url = SITIO + (p.ruta === "404.html" ? "" : p.ruta);
  let h = plantilla;
  h = h.replace(/<!--cabeza[\s\S]*?<!--\/cabeza-->/, cabeza(p, url));
  if (pref) h = h.replace('<html lang="es" data-lang="es">', `<html lang="es" data-lang="es" data-raiz="${pref}">`);
  h = h.replace("/*IMG*/{}", JSON.stringify(IMG));
  h = h.replace("/*DATOS*/{}", JSON.stringify({ sitio: SITIO_D, noticias: NOTICIAS, galeria: GALERIA, recorrido: RECORRIDO.tramos.map(({ id, es, gl, foto, puntos }) => ({ id, es, gl, foto, puntos })) }).replace(/</g, "\\u003c"));
  h = h.replace(/<!--(portadaNoticias|todasNoticias|galeriaGrid|fechaCorta|calles|plano|horaTxt|diaES|diaGL)-->/g, (t, k) => ESTATICOS[k]);
  // Bloques condicionales <!--si:clave-->…<!--/si:clave-->: se quitan cuando la condición no se cumple
  const SI = { cuota_pendiente: !SITIO_D.cuota_confirmada, proc_pendiente: !SITIO_D.procesion.confirmada };
  h = h.replace(/<!--si:(\w+)-->([\s\S]*?)<!--\/si:\1-->/g, (t, k, c) => { if (!(k in SI)) throw new Error("Condición desconocida: " + k); return SI[k] ? c : ""; });
  h = h.replace(/\{\{(\w+)\}\}/g, (t, k) => { if (!(k in MARCAS)) throw new Error("Marca desconocida en plantilla.html: " + t); return esc0(MARCAS[k]); });
  // Sección visible en esta página
  if (p.vista !== "inicio") {
    h = h.replace('<section class="vista" data-vista="inicio" id="inicio">', '<section class="vista" data-vista="inicio" id="inicio" hidden>');
    h = h.replace(new RegExp(`(<section class="vista" data-vista="${p.vista}"[^>]*?) hidden>`), "$1>");
  }
  if (p.noticia) {   // contenido de la noticia ya en el HTML (luego el script lo pinta en el idioma elegido)
    const n = p.noticia;
    h = h.replace('<h1 id="notTit" tabindex="-1"></h1>', `<h1 id="notTit" tabindex="-1">${esc(n.es.t)}</h1>`);
    h = h.replace(/(<div class="etq" id="notFecha"[^>]*>)<\/div>/, `$1Publicada el ${fechaLarga(n.fecha)}${n.origen ? " · " + esc(n.origen[0]) : ""}</div>`);
    h = h.replace('<article class="articulo" id="notCuerpo"></article>', `<article class="articulo" id="notCuerpo">${n.img ? fotoN(n) : ""}${n.es.c.map(x => `<p>${esc(x)}</p>`).join("")}</article>`);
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
    const fotos = GALERIA.fotos, n = Math.round((Date.UTC(yy, mm - 1, dd) - Date.UTC(2026, 0, 1)) / 86400000);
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
for (const p of PAGINAS) {
  const destino = p.ruta === "404.html" ? join(BASE, "404.html") : join(BASE, p.ruta, "index.html");
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, pagina(p)); n++;
}
// Noticias borradas: quitar su carpeta
for (const d of readdirSync(join(BASE, "noticias"), { withFileTypes: true }))
  if (d.isDirectory() && !NOTICIAS.some(x => x.id === d.name)) rmSync(join(BASE, "noticias", d.name), { recursive: true });

// Mapa de la web para buscadores
const urls = PAGINAS.filter(p => !p.noindex).map(p => `  <url><loc>${SITIO}${p.ruta}</loc>${p.noticia ? `<lastmod>${p.noticia.actualizado || p.noticia.fecha}</lastmod>` : ""}</url>`);
writeFileSync(join(BASE, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
writeFileSync(join(BASE, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITIO}sitemap.xml\n`);
writeFileSync(join(BASE, ".nojekyll"), "");
console.log(`${n} páginas generadas · sitemap.xml con ${urls.length} direcciones`);
