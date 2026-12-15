#!/usr/bin/env bash
# Script para iniciar DATAFORGE con Evaluación Empírica UX (index.html?eval=1) y guardado ZIP local
set -e
cd "$(dirname "$0")"
chmod +x run_demo.py 2>/dev/null || true

echo "Iniciando DATAFORGE — Evaluación Empírica UX (http://localhost:3000/index.html?eval=1)..."
if command -v python3 &>/dev/null; then
    python3 run_demo.py "$@"
elif command -v python &>/dev/null; then
    python run_demo.py "$@"
else
    echo "Error: Python 3 es necesario para ejecutar el servidor local y guardar los ZIP en evaluaciones_usuarios/."
    exit 1
fi
