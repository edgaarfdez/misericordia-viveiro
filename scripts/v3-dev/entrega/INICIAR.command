#!/bin/bash
# Lanzador macOS de la versión de desarrollo de Cofradía Manager V3 (servidor local; no publica nada).
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then echo "Falta python3. Instala las herramientas de línea de comandos de Apple (xcode-select --install) y vuelve a abrir este archivo."; read -r -p "Pulsa Intro para salir"; exit 1; fi
PUERTO="${PUERTO:-8765}"
URL="http://localhost:${PUERTO}/scripts/v3-dev/index.html"
echo "Cofradía Manager V3 · versión de desarrollo (datos de prueba)"
echo "Abriendo ${URL}"
echo "Para DETENER el servidor: pulsa Ctrl+C en esta ventana o ciérrala."
[ -z "$NO_ABRIR" ] && ( sleep 1; open "$URL" 2>/dev/null ) &
exec python3 -m http.server "$PUERTO" --bind 127.0.0.1
