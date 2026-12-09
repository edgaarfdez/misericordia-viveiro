// Museo: filtros del catálogo y de la cronología, y tramos del recorrido. Sin JavaScript todo el contenido está igual.
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// El selector de idioma conserva los filtros y el ancla
const idiomas = [...document.querySelectorAll(".idioma a[hreflang], a.pie-lang[hreflang]")].map(a => [a, a.getAttribute("href")]);
const contexto = () => idiomas.forEach(([a, h]) => { a.href = h + location.search + location.hash; });
contexto(); addEventListener("hashchange", contexto);
const direccion = valores => {
  const q = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(valores)) v ? q.set(k, v) : q.delete(k);
  const s = q.toString();
  history.replaceState(null, "", location.pathname + (s ? "?" + s : "") + location.hash);
  contexto();
};
const contar = n => { const r = $("muRes"), t = n + " " + r.dataset[n === 1 ? "uno" : "varios"]; if (r.textContent !== t) r.textContent = t; };

if ($("muQ")) {
  const q = $("muQ"), sala = $("muSala"), cat = $("muCat"), fichas = [...document.querySelectorAll(".mu-resultados > li")];
  const textos = fichas.map(f => norm(f.dataset.q));
  const filtrar = guardar => {
    const p = norm(q.value).split(/\s+/).filter(Boolean);
    let n = 0;
    fichas.forEach((f, i) => {
      const ok = (!sala.value || f.dataset.sala === sala.value) && (!cat.value || f.dataset.cat === cat.value) && p.every(x => textos[i].includes(x));
      f.hidden = !ok; n += ok;
    });
    $("muVacio").hidden = n > 0;
    contar(n);
    if (guardar) direccion({ q: q.value.trim(), sala: sala.value, categoria: cat.value });
  };
  const leer = () => {
    const u = new URLSearchParams(location.search);
    q.value = (u.get("q") || "").slice(0, 80);
    for (const [el, k] of [[sala, "sala"], [cat, "categoria"]]) el.value = [...el.options].some(o => o.value === u.get(k)) ? u.get(k) : "";
  };
  let espera = 0;
  q.addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(() => filtrar(true), 150); });
  sala.addEventListener("change", () => filtrar(true)); cat.addEventListener("change", () => filtrar(true));
  $("muLimpiar").addEventListener("click", () => { q.value = sala.value = cat.value = ""; filtrar(true); q.focus(); });
  leer(); filtrar(false);
}

if ($("muPeriodo")) {
  const sel = $("muPeriodo"), bloques = [...document.querySelectorAll(".mu-periodo")];
  const filtrar = guardar => {
    let n = 0;
    bloques.forEach(b => { b.hidden = !!sel.value && b.dataset.periodo !== sel.value; if (!b.hidden) n += b.querySelectorAll(".mu-tiempo > li").length; });
    contar(n);
    if (guardar) direccion({ periodo: sel.value });
  };
  const v = new URLSearchParams(location.search).get("periodo");
  sel.value = [...sel.options].some(o => o.value === v) ? v : "";
  sel.addEventListener("change", () => filtrar(true));
  filtrar(false);
}

{
  const botones = [...document.querySelectorAll(".mu-tramo")];
  botones.forEach(b => {
    b.disabled = false;
    b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      botones.forEach(x => x.setAttribute("aria-pressed", on && x === b));
      document.querySelectorAll(".mu-plano [data-tramo]").forEach(x => x.classList.toggle("activo", on && x.dataset.tramo === b.dataset.tramo));
    });
  });
}
