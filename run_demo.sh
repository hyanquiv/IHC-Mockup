#!/usr/bin/env bash
# Script para iniciar el servidor local de DATAFORGE (Usuario: index.html | Diseñador: designer.html)
cd "$(dirname "$0")"
chmod +x run_demo.py
echo "Iniciando DATAFORGE (Usuario: /index.html | Diseñador: /designer.html)..."
if command -v python3 &>/dev/null; then
    python3 run_demo.py
elif command -v deno &>/dev/null; then
    deno serve --port 3000 index.html
else
    xdg-open index.html
fi
