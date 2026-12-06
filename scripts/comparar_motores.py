#!/usr/bin/env python3
"""Compara la portada en Chromium (Chrome) y WebKit (el motor de Safari) con Playwright, con red real.

    python3 scripts/comparar_motores.py --sitio antes=/ruta/_site --sitio despues=_site [--pasadas 5]

Sin limitación de CPU ni de red (WebKit no permite simularlas): sirve para ver diferencias entre motores y
comprobar que ambos eligen la foto adecuada, no para comparar con Lighthouse. Por cada carga anota:
primer pintado con contenido (FCP), LCP si el motor lo expone, DOMContentLoaded, load, foto de portada
elegida, bytes transferidos de la propia web y cuándo empieza a reproducirse el vídeo de YouTube.
"""
import argparse, json, statistics, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from medir_rendimiento import servidor   # mismo servidor que imita a GitHub Pages (gzip, caché)
from playwright.sync_api import sync_playwright

MEDIR = """() => new Promise(fin => {
  const r = { lcp: null };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) r.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); } catch (e) {}
  setTimeout(() => {
    const n = performance.getEntriesByType("navigation")[0] || {};
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    const propios = performance.getEntriesByType("resource").filter(x => x.name.startsWith(location.origin));
    const img = document.getElementById("cinePoster");
    fin({ fcp: fcp ? fcp.startTime : null, lcp: r.lcp, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd,
          bytes: propios.reduce((s, x) => s + (x.transferSize || x.encodedBodySize || 0), 0) + (n.transferSize || n.encodedBodySize || 0),
          foto: img ? (img.currentSrc || "").split("/").pop() : "", video: window.__videoInicio || null });
  }, 12000);
})"""
# Momento en que YouTube empieza a reproducir (la clase «ve» aparece en la caja del vídeo)
VIGILA = """addEventListener("DOMContentLoaded", () => { new MutationObserver(() => { const c = document.querySelector(".yt.ve");
  if (c && !window.__videoInicio) window.__videoInicio = performance.now(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] }); });"""


def cpu_navegador():
    """Segundos de CPU acumulados por todos los procesos de Chrome/Chromium (aproximación al gasto de batería)."""
    import os
    total, hz = 0, os.sysconf("SC_CLK_TCK")
    for d in os.listdir("/proc"):
        if not d.isdigit(): continue
        try:
            st = open(f"/proc/{d}/stat").read(); nombre = st[st.index("(") + 1:st.rindex(")")]
            if "chrom" in nombre.lower() or "chrome" in open(f"/proc/{d}/cmdline", "rb").read().decode(errors="ignore").lower():
                c = st[st.rindex(")") + 2:].split(); total += (int(c[11]) + int(c[12])) / hz
        except Exception: pass
    return total


def consumo(sitios, segundos):
    """30 s con la portada abierta (móvil 412 px): CPU de todos los procesos del navegador y bytes de todos los orígenes."""
    filas = {}
    with sync_playwright() as p:
        for n, url in sitios.items():
            for i in range(3):
                br = p.chromium.launch(channel="chrome") if __import__("shutil").which("google-chrome") else p.chromium.launch()
                ctx = br.new_context(viewport={"width": 412, "height": 823}, device_scale_factor=1.75, is_mobile=True, has_touch=True)
                ctx.add_init_script(VIGILA); pg = ctx.new_page(); hechas = []
                pg.on("requestfinished", lambda r: hechas.append(r))     # todas las peticiones, también las del marco de YouTube
                c0 = cpu_navegador(); pg.goto(url, wait_until="load"); pg.wait_for_timeout(segundos * 1000)
                c1 = cpu_navegador()
                total = 0
                for r in hechas:
                    try: z = r.sizes(); total += z["responseBodySize"] + z["responseHeadersSize"]
                    except Exception: pass
                bytes_ = {"n": total}
                estado = pg.evaluate("(() => { const v = document.querySelector('#cineMedio video'); if (v) return v.paused ? 'vídeo propio en pausa' : 'vídeo propio reproduciendo';"
                                     " const y = window.__cinePlayer; return y && y.getPlayerState ? 'YouTube estado ' + y.getPlayerState() : 'YouTube sin cargar'; })()")
                br.close()
                filas.setdefault(n, []).append((c1 - c0, bytes_["n"], estado))
                print(f"[consumo {i + 1}] {n:12} CPU {c1 - c0:5.1f} s en {segundos} s · {bytes_['n'] / 1048576:5.1f} MiB (todos los orígenes) · {estado}", flush=True)
    print(f"\n| versión | CPU del navegador en {segundos} s (mediana) | MiB descargados (todos los orígenes) | estado del vídeo |\n|---|---|---|---|")
    for n, f in filas.items():
        print(f"| {n} | {statistics.median(x[0] for x in f):.1f} s | {statistics.median(x[1] for x in f) / 1048576:.1f} | {f[-1][2]} |")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sitio", action="append", default=[])
    ap.add_argument("--pasadas", type=int, default=5)
    ap.add_argument("--salida", default="informe-rendimiento/motores.json")
    ap.add_argument("--consumo", type=int, default=0, help="segundos de la medición de consumo (0 = no medir)")
    a = ap.parse_args()
    sitios = {}
    for s in a.sitio:
        n, ruta = s.split("=", 1); sitios[n] = servidor(Path(ruta))[0]
    if a.consumo:
        consumo(sitios, a.consumo); return
    res = {}
    with sync_playwright() as p:
        for motor in ("chromium", "webkit"):
            br = getattr(p, motor).launch()
            for i in range(a.pasadas):
                for n, url in sitios.items():
                    ctx = br.new_context(viewport={"width": 412, "height": 823}, device_scale_factor=1.75, is_mobile=motor == "chromium", has_touch=True)
                    ctx.add_init_script(VIGILA); pg = ctx.new_page()
                    pg.goto(url, wait_until="commit"); r = pg.evaluate(MEDIR); ctx.close()
                    res.setdefault(f"{n}/{motor}", []).append(r)
                    print(f"[{i + 1}] {n:10} {motor:8} FCP {r['fcp'] or 0:6.0f} ms · LCP {r['lcp'] or 0:6.0f} ms · load {r['load'] or 0:6.0f} ms · "
                          f"vídeo {r['video'] or 0:6.0f} ms · {r['bytes'] / 1024:5.0f} KiB propios · foto {r['foto']}", flush=True)
            br.close()
    Path(a.salida).parent.mkdir(parents=True, exist_ok=True); Path(a.salida).write_text(json.dumps(res, indent=1))
    med = lambda v: statistics.median(v) if v else None
    print("\n| versión / motor | FCP ms | LCP ms | load ms | vídeo reproduciendo ms | KiB propios | foto de portada |")
    print("|---|---|---|---|---|---|---|")
    for k, rs in res.items():
        f = lambda c: (lambda m: "—" if m is None else f"{m:.0f}")(med([r[c] for r in rs if r[c]]))
        print(f"| {k} | {f('fcp')} | {f('lcp')} | {f('load')} | {f('video')} | {med([r['bytes'] for r in rs]) / 1024:.0f} | {statistics.mode([r['foto'] for r in rs])} |")


if __name__ == "__main__":
    main()
