#!/usr/bin/env python3
"""
DATAFORGE — Servidor local del prototipo interactivo
Inicia un servidor HTTP local, abre la vista de Usuario (index.html) por defecto
e imprime ambas URLs locales (Usuario y Diseñador/Evaluador).
"""

import http.server
import socketserver
import webbrowser
import os
import sys

PORT = 3000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)


def run():
    os.chdir(DIRECTORY)
    global PORT
    for attempt_port in range(3000, 3015):
        try:
            with socketserver.TCPServer(("", attempt_port), Handler) as httpd:
                PORT = attempt_port
                user_url = f"http://localhost:{PORT}/index.html"
                designer_url = f"http://localhost:{PORT}/designer.html"
                print("=" * 72)
                print("DATAFORGE — Prototipo Interactivo de Diseño de Pipelines Big Data")
                print(f"  • Vista Usuario (Estudiante):   {user_url}")
                print(f"  • Vista Diseñador / Evaluador:  {designer_url}")
                print(f"  • Directorio raíz:              {DIRECTORY}")
                print("=" * 72)
                print("Abriendo la vista de Usuario (index.html) en el navegador...")
                try:
                    webbrowser.open(user_url)
                except Exception:
                    print(f"Abre manualmente tu navegador en: {user_url}")
                print("Presiona Ctrl+C para detener el servidor.\n")
                httpd.serve_forever()
                break
        except OSError:
            continue


if __name__ == "__main__":
    try:
        run()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
        sys.exit(0)
