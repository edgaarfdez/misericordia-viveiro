#!/usr/bin/env python3
"""Mide el rendimiento con Lighthouse varias veces, alternando versiones, y resume mediana y dispersión.

    python3 scripts/medir_rendimiento.py --sitio antes=/ruta/_site --sitio despues=_site [--url publica=https://…/] \
        [--pasadas 5] [--salida informe-rendimiento] [--chrome /ruta/chrome] [--lighthouse /ruta/lighthouse]

- Cada sitio se sirve como lo hace GitHub Pages: bajo /misericordia-viveiro/, con gzip en los textos y
  Cache-Control: max-age=600. Así el tamaño transferido del HTML es comparable con el real.
- Lighthouse se usa con su configuración por defecto (móvil: Moto G Power simulado, 4× CPU, red 4G lenta
  simulada; escritorio: --preset=desktop). NO se bloquea YouTube: el coste del vídeo cuenta.
- Las pasadas se alternan (A, B, A, B…) para que cualquier variación del equipo afecte por igual a todas.
"""
import argparse, functools, gzip, http.server, json, os, shutil, statistics, subprocess, sys, tempfile, threading
from pathlib import Path

PREFIJO = "misericordia-viveiro"
TEXTO = (".html", ".css", ".js", ".json", ".xml", ".txt", ".svg")


def servidor(sitio: Path):
    raiz = Path(tempfile.mkdtemp()); (raiz / PREFIJO).symlink_to(sitio.resolve())

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def end_headers(self):
            self.send_header("Cache-Control", "max-age=600"); super().end_headers()
        def send_head(self):
            ruta = self.translate_path(self.path)
            if os.path.isdir(ruta): ruta = os.path.join(ruta, "index.html")
            if ruta.endswith(TEXTO) and os.path.isfile(ruta) and "gzip" in self.headers.get("Accept-Encoding", ""):
                if os.path.isdir(self.translate_path(self.path)) and not self.path.split("?")[0].endswith("/"):
                    return super().send_head()
                cuerpo = gzip.compress(Path(ruta).read_bytes(), 6)
                self.send_response(200); self.send_header("Content-Type", self.guess_type(ruta))
                self.send_header("Content-Encoding", "gzip"); self.send_header("Content-Length", str(len(cuerpo))); self.end_headers()
                import io; return io.BytesIO(cuerpo)
            return super().send_head()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(raiz)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_address[1]}/{PREFIJO}/", srv


def lighthouse(lh, chrome, url, movil, destino: Path):
    args = [lh, url, "--output=json", f"--output-path={destino}", "--only-categories=performance,accessibility,seo,best-practices",
            f"--chrome-flags=--headless=new --no-sandbox --disable-gpu", "--quiet"]
    if not movil: args.append("--preset=desktop")
    env = dict(os.environ, CHROME_PATH=chrome)
    r = subprocess.run(args, env=env, capture_output=True, text=True, timeout=300)
    if r.returncode or not destino.exists(): raise RuntimeError(r.stderr[-800:])
    d = json.loads(destino.read_text()); a = d["audits"]; c = d["categories"]
    lcp_el = (a.get("largest-contentful-paint-element", {}).get("details") or {}).get("items") or [{}]
    try: lcp_sel = lcp_el[0]["items"][0]["node"]["selector"]
    except Exception: lcp_sel = "?"
    fases = {}
    try:
        for it in lcp_el[1]["items"]: fases[it["phase"]] = round(it["timing"])
    except Exception: pass
    tam = {}
    for it in (a.get("resource-summary", {}).get("details") or {}).get("items", []):
        tam[it["resourceType"]] = (it["requestCount"], it["transferSize"])
    terceros = sum(it.get("transferSize", 0) for it in (a.get("third-party-summary", {}).get("details") or {}).get("items", []))
    hilo = {it["groupLabel"]: round(it["duration"]) for it in (a.get("mainthread-work-breakdown", {}).get("details") or {}).get("items", [])}
    return {
        "rendimiento": round(c["performance"]["score"] * 100), "accesibilidad": round(c["accessibility"]["score"] * 100),
        "seo": round(c["seo"]["score"] * 100), "buenas_practicas": round(c["best-practices"]["score"] * 100),
        "FCP": a["first-contentful-paint"]["numericValue"], "LCP": a["largest-contentful-paint"]["numericValue"],
        "TBT": a["total-blocking-time"]["numericValue"], "CLS": a["cumulative-layout-shift"]["numericValue"],
        "SI": a["speed-index"]["numericValue"], "TTI": a.get("interactive", {}).get("numericValue", 0),
        "bytes": a["total-byte-weight"]["numericValue"], "terceros_bytes": terceros,
        "hilo_ms": round(a.get("mainthread-work-breakdown", {}).get("numericValue", 0)), "hilo": hilo,
        "lcp_elemento": lcp_sel, "lcp_fases": fases, "recursos": tam,
    }


def resumen(vals):
    m = statistics.median(vals)
    return {"mediana": m, "min": min(vals), "max": max(vals), "desv": statistics.pstdev(vals) if len(vals) > 1 else 0}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sitio", action="append", default=[], help="nombre=carpeta _site")
    ap.add_argument("--url", action="append", default=[], help="nombre=URL (p. ej. la web publicada)")
    ap.add_argument("--pasadas", type=int, default=5)
    ap.add_argument("--salida", default="informe-rendimiento")
    ap.add_argument("--chrome", default=os.environ.get("CHROME_PATH", shutil.which("google-chrome") or ""))
    ap.add_argument("--lighthouse", default=shutil.which("lighthouse") or "lighthouse")
    ap.add_argument("--solo", choices=["movil", "escritorio"])
    a = ap.parse_args()
    salida = Path(a.salida); salida.mkdir(parents=True, exist_ok=True)
    objetivos, servidores = {}, []
    for s in a.sitio:
        n, ruta = s.split("=", 1); url, srv = servidor(Path(ruta)); objetivos[n] = url; servidores.append(srv)
    for u in a.url:
        n, url = u.split("=", 1); objetivos[n] = url
    modos = [m for m in ("movil", "escritorio") if not a.solo or a.solo == m]
    res = {n: {m: [] for m in modos} for n in objetivos}
    for i in range(a.pasadas):
        for m in modos:
            for n, url in objetivos.items():     # alternando versiones en cada pasada
                try:
                    r = lighthouse(a.lighthouse, a.chrome, url, m == "movil", salida / f"{n}-{m}-{i + 1}.json")
                    res[n][m].append(r)
                    print(f"[{i + 1}/{a.pasadas}] {n:10} {m:10} rendimiento {r['rendimiento']:3} · LCP {r['LCP'] / 1000:.2f} s · TBT {r['TBT']:.0f} ms · CLS {r['CLS']:.3f} · {r['bytes'] / 1024:.0f} KiB · LCP en {r['lcp_elemento'][:40]}", flush=True)
                except Exception as e:
                    print(f"[{i + 1}/{a.pasadas}] {n} {m}: ERROR {str(e)[:300]}", flush=True)
    tabla = {}
    for n in objetivos:
        for m in modos:
            rs = res[n][m]
            if not rs: continue
            tabla[f"{n}/{m}"] = {k: resumen([r[k] for r in rs]) for k in ("rendimiento", "accesibilidad", "seo", "buenas_practicas", "FCP", "LCP", "TBT", "CLS", "SI", "bytes", "terceros_bytes", "hilo_ms")}
            tabla[f"{n}/{m}"]["pasadas"] = len(rs)
            tabla[f"{n}/{m}"]["lcp_elemento"] = statistics.mode([r["lcp_elemento"] for r in rs])
            tabla[f"{n}/{m}"]["ejemplo"] = sorted(rs, key=lambda r: r["rendimiento"])[len(rs) // 2]
    (salida / "resumen.json").write_text(json.dumps(tabla, ensure_ascii=False, indent=1))
    print("\n| versión / modo | pasadas | rendimiento (mediana, mín–máx) | LCP s | FCP s | TBT ms | CLS | SI s | KiB | KiB de terceros | accesib. | SEO | buenas pr. |")
    print("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
    for k, t in tabla.items():
        f = lambda x, d=1, e=1: f"{t[x]['mediana'] / d:.{e}f}"
        print(f"| {k} | {t['pasadas']} | {t['rendimiento']['mediana']:.0f} ({t['rendimiento']['min']:.0f}–{t['rendimiento']['max']:.0f}) | {f('LCP', 1000, 2)} (±{t['LCP']['desv'] / 1000:.2f}) | {f('FCP', 1000, 2)} | {f('TBT', 1, 0)} | {f('CLS', 1, 3)} | {f('SI', 1000, 2)} | {f('bytes', 1024, 0)} | {f('terceros_bytes', 1024, 0)} | {f('accesibilidad', 1, 0)} | {f('seo', 1, 0)} | {f('buenas_practicas', 1, 0)} |")
    for s in servidores: s.shutdown()


if __name__ == "__main__":
    main()
