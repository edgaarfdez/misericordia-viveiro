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
import { fileURLToPath } from "node:url";

// Dirección pública de la web. Si la Cofradía estrena dominio propio, basta con cambiarla aquí y volver a generar.
const SITIO = "https://edgaarfdez.github.io/misericordia-viveiro/";

const BASE = join(dirname(fileURLToPath(import.meta.url)), "..");
const plantilla = readFileSync(join(BASE, "plantilla.html"), "utf8");
const IMG = JSON.parse(readFileSync(join(BASE, "datos/imagenes.json"), "utf8"));
const NOTICIAS = new Function("return " + plantilla.match(/const NOTICIAS = (\[[\s\S]*?\n\]);/)[1])();
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fechaLarga = s => { const [y, m, d] = s.split("-").map(Number); return `${d} de ${MESES[m - 1]} de ${y}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NOMBRE = "Cofradía de la Misericordia · Viveiro";

// Solo datos que ya publica la propia web
const ORGANIZACION = {
  "@type": "Organization", "@id": SITIO + "#cofradia",
  name: "Cofradía de la Misericordia", alternateName: ["Confraría da Misericordia", "Cofradía del Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia"],
  url: SITIO, logo: SITIO + "img/logo.png",
  sameAs: ["https://www.instagram.com/cofradiamisericordiaviveiro/", "https://www.facebook.com/coframisericordia", "https://x.com/eccehomoviveiro"],
  location: { "@type": "Place", name: "Capilla de la Misericordia", address: { "@type": "PostalAddress", streetAddress: "Rúa Misericordia, s/n", addressLocality: "Viveiro", addressRegion: "Lugo", addressCountry: "ES" } }
};

const PAGINAS = [
  { ruta: "", vista: "inicio", titulo: NOMBRE, og: "inicio",
    desc: "Cofradía del Santísimo Ecce-Homo de la Misericordia y Nuestra Señora de la Clemencia. Semana Santa de Viveiro: Procesión de la Misericordia, Evangelio del día y Eucaristía todos los sábados a las 19:00." },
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
const SIZES = {
  "logo.png": "(max-width: 760px) 48px, 104px", "portada.jpg": "100vw",
  "ecce-homo.jpg": "(max-width: 760px) 92vw, 530px", "clemencia.jpg": "(max-width: 760px) 92vw, 530px",
  // accesos de la portada: fotos oscurecidas de fondo, basta con menos resolución
  "galeria/hachones-calle.jpg": "(max-width: 760px) 60vw, 22vw", "galeria/ecce-homo-rostro.jpg": "(max-width: 760px) 60vw, 22vw", "galeria/capirotes-escudo.jpg": "(max-width: 760px) 60vw, 22vw",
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

function pagina(p) {
  const prof = p.ruta === "404.html" ? -1 : p.ruta.split("/").filter(Boolean).length;
  const pref = prof === -1 ? new URL(SITIO).pathname : "../".repeat(prof);   // 404.html: GitHub la sirve en cualquier dirección
  const url = SITIO + (p.ruta === "404.html" ? "" : p.ruta);
  let h = plantilla;
  h = h.replace(/<!--cabeza[\s\S]*?<!--\/cabeza-->/, cabeza(p, url));
  if (pref) h = h.replace('<html lang="es" data-lang="es">', `<html lang="es" data-lang="es" data-raiz="${pref}">`);
  h = h.replace("/*IMG*/{}", JSON.stringify(IMG));
  // Sección visible en esta página
  if (p.vista !== "inicio") {
    h = h.replace('<section class="vista" data-vista="inicio" id="inicio">', '<section class="vista" data-vista="inicio" id="inicio" hidden>');
    h = h.replace(new RegExp(`(<section class="vista" data-vista="${p.vista}"[^>]*?) hidden>`), "$1>");
  }
  if (p.noticia) {   // contenido de la noticia ya en el HTML (luego el script lo pinta en el idioma elegido)
    const n = p.noticia;
    h = h.replace('<h1 id="notTit" tabindex="-1"></h1>', `<h1 id="notTit" tabindex="-1">${esc(n.es.t)}</h1>`);
    h = h.replace(/(<div class="etq" id="notFecha"[^>]*>)<\/div>/, `$1Publicada el ${fechaLarga(n.fecha)}${n.origen ? " · " + esc(n.origen[0]) : ""}</div>`);
    h = h.replace('<article class="articulo" id="notCuerpo"></article>', `<article class="articulo" id="notCuerpo">${n.es.c.map(x => `<p>${esc(x)}</p>`).join("")}</article>`);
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
    const sizes = SIZES[src] || "(max-width: 760px) 100vw, 33vw";
    return `<picture><source type="image/webp" ${oculta && pos < finMain ? "data-srcset" : "srcset"}="${srcset(src)}" sizes="${sizes}"><img${a}></picture>`;
  });
  // La foto principal de la portada, cuanto antes
  if (p.vista === "inicio") h = h.replace("</title>", `</title>\n<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset("portada.jpg")}" imagesizes="100vw" fetchpriority="high">`);
  // Rutas relativas a la raíz de la web
  if (pref) {
    const fuera = /^(https?:|mailto:|tel:|data:|#|\$|\/|javascript:)/;
    h = h.replace(/\s(href|src|data-src|poster)="([^"]*)"/g, (t, at, v) => fuera.test(v) ? t : ` ${at}="${v === "./" ? pref : pref + v}"`);
    h = h.replace(/\s(srcset|data-srcset|imagesrcset)="([^"$]*)"/g, (t, at, v) => ` ${at}="${v.split(", ").map(x => pref + x).join(", ")}"`);
    h = h.replace(/url\((?!["']?(https?:|data:|#))/g, "url(" + pref);
  }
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
