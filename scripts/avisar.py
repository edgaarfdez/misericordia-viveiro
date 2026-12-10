#!/usr/bin/env python3
"""Avisa al responsable mediante un issue del repositorio (GitHub envía el correo).

Lo ejecuta el último trabajo de .github/workflows/publicar.yml con el GITHUB_TOKEN (permiso issues: write).
- Si hay errores o avisos importantes: abre un issue con la etiqueta «publicacion-web», o lo actualiza.
  Solo añade un comentario, que mencionando al responsable genera el correo, cuando la lista de problemas CAMBIA:
  así no llega un correo en cada ejecución nocturna por el mismo problema.
- Si todo está bien y había un issue abierto, comenta que se ha resuelto y lo cierra.

Entradas por variables de entorno (nunca interpoladas en el script de la tarea):
  RESULTADO_EVANGELIO, RESULTADO_CONSTRUIR, RESULTADO_NAVEGADOR, RESULTADO_DESPLEGAR, RESULTADO_VERIFICAR, RESULTADO_TRAS_PUBLICAR  (success/failure/skipped/cancelled)
  ESTADO_EVANGELIO (JSON de evangelio.py --estado), VERIFICACION (JSON de verificar_publicacion.py)
  GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_REPOSITORY_OWNER, GITHUB_SERVER_URL, GITHUB_RUN_ID, AVISAR_A (opcional)
  --prueba: no llama a GitHub; imprime lo que haría.
"""
import hashlib
import json
import os
import re
import sys
import urllib.request

E = os.environ
PRUEBA = "--prueba" in sys.argv
ETIQUETA = "publicacion-web"
TITULO = "Publicación de la web: requiere atención"
REPO = E.get("GITHUB_REPOSITORY", "")
API = f"https://api.github.com/repos/{REPO}"
RESPONSABLE = E.get("AVISAR_A") or E.get("GITHUB_REPOSITORY_OWNER", "")
EJECUCION = f"{E.get('GITHUB_SERVER_URL', 'https://github.com')}/{REPO}/actions/runs/{E.get('GITHUB_RUN_ID', '')}"


def leer_json(nombre):
    try:
        return json.loads(E.get(nombre) or "{}")
    except ValueError:
        return {}


def limpio(t: str) -> str:
    """Texto externo (mensajes de error) sin menciones, enlaces ni formato que pueda engañar."""
    t = re.sub(r"[@`<>\[\]]", "", str(t))
    return t[:300]


r = {k: E.get(f"RESULTADO_{k.upper()}", "skipped") for k in ("evangelio", "construir", "navegador", "desplegar", "verificar", "tras_publicar")}
estado, verif = leer_json("ESTADO_EVANGELIO"), leer_json("VERIFICACION")
problemas, avisos = [], []

if r["evangelio"] == "failure":
    problemas.append("El trabajo del Evangelio falló (archivo dañado o no se pudo guardar). Se publicó con los datos anteriores si la construcción fue bien.")
if r["construir"] == "failure":
    problemas.append("**No se publicó nada**: una comprobación bloqueante falló. La web sigue con la última versión buena.")
if r["navegador"] == "failure":
    problemas.append("**No se publicó nada**: falló una comprobación en navegador (funcionamiento o seguridad). La web sigue con la última versión buena.")
if r["desplegar"] == "failure":
    problemas.append("**El despliegue en GitHub Pages falló.** La web sigue con la versión anterior.")
if r["verificar"] == "failure":
    problemas.append("**La web pública no sirve lo que se acaba de publicar** (comprobado en la URL pública).")
if r["tras_publicar"] == "failure":
    problemas.append("**La web pública falla alguna prueba en el navegador** (secciones, idioma, Evangelio, accesibilidad o conexiones). Lo publicado se queda; revisa la ejecución.")
for x in verif.get("errores", []):
    problemas.append("Verificación pública: " + limpio(x))
for x in estado.get("avisos", []):
    avisos.append(limpio(x))
for x in verif.get("avisos", []):
    avisos.append("Verificación pública: " + limpio(x))
# Avisos que merecen correo: falta el de hoy o quedan pocos días. Un día futuro suelto sin obtener no.
importantes = [x for x in avisos if re.search(r"falta el evangelio de hoy|solo quedan|no tiene el Evangelio de hoy|ilegible", x)]

hay_algo = bool(problemas or importantes)
huella = hashlib.sha256(json.dumps([problemas, importantes]).encode()).hexdigest()[:16]
lineas = [f"<!-- huella:{huella} -->", f"Última ejecución: {EJECUCION}", ""]
if problemas:
    lineas += ["### Errores", *[f"- {x}" for x in problemas], ""]
if avisos:
    lineas += ["### Avisos", *[f"- {x}" for x in avisos], ""]
if estado:
    lineas += [f"Evangelio disponible hasta: {estado.get('hasta')} · hoy (Madrid): {estado.get('hoy')} · ¿está el de hoy?: {'sí' if estado.get('hay_hoy') else 'no'}", ""]
lineas += ["Qué hacer: abre la ejecución enlazada. Si Vatican News no responde, no hay que hacer nada: la tarea lo reintenta varias veces al día y la web mantiene los días ya guardados. "
           "Para publicar una noticia urgente sin depender del Evangelio: Actions → Publicar web → Run workflow → marcar «saltar_evangelio»."]
cuerpo = "\n".join(lineas)


def gh(metodo, ruta, datos=None):
    if PRUEBA:
        print(f"[prueba] {metodo} {ruta} {json.dumps(datos, ensure_ascii=False)[:300] if datos else ''}")
        return [] if metodo == "GET" else {"number": 0}
    req = urllib.request.Request(f"{API}{ruta}", method=metodo, data=json.dumps(datos).encode() if datos else None,
                                 headers={"Authorization": f"Bearer {E['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json",
                                          "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "publicar-web"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read() or b"{}")


abiertos = gh("GET", f"/issues?state=open&labels={ETIQUETA}&per_page=5")
abierto = abiertos[0] if abiertos else None
print(f"Resultados: {r} · problemas: {len(problemas)} · avisos importantes: {len(importantes)}")

if hay_algo:
    if not abierto:
        try:
            gh("POST", "/labels", {"name": ETIQUETA, "color": "8e1d22", "description": "Avisos automáticos de la publicación de la web"})
        except Exception:
            pass                                                # la etiqueta ya existe
        gh("POST", "/issues", {"title": TITULO, "labels": [ETIQUETA], "body": cuerpo + f"\n\nAviso para @{RESPONSABLE}."})
        print("Issue abierto.")
    else:
        anterior = re.search(r"huella:([0-9a-f]+)", abierto.get("body") or "")
        gh("PATCH", f"/issues/{abierto['number']}", {"body": cuerpo})
        if not anterior or anterior.group(1) != huella:
            gh("POST", f"/issues/{abierto['number']}/comments", {"body": f"@{RESPONSABLE} la situación ha cambiado:\n\n" + cuerpo})
            print("Issue actualizado con comentario (cambio de situación).")
        else:
            print("Issue actualizado sin comentario (misma situación).")
elif abierto:
    gh("POST", f"/issues/{abierto['number']}/comments", {"body": f"Resuelto: la última ejecución ({EJECUCION}) publicó y verificó la web sin problemas."})
    gh("PATCH", f"/issues/{abierto['number']}", {"state": "closed", "state_reason": "completed"})
    print("Issue cerrado: todo correcto.")
else:
    print("Todo correcto; nada que avisar.")
