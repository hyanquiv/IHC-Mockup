#!/usr/bin/env python3
"""
DATAFORGE — Servidor local del prototipo interactivo + Evaluación Empírica UX
- Crea automáticamente la carpeta evaluaciones_usuarios/
- Expone POST /api/save-session para guardar el archivo ZIP local con fecha y hora
- Abre automáticamente http://localhost:3000/index.html?eval=1 con calibración y botón Empezar
"""

import datetime
import http.server
import json
import mimetypes
import os
import re
import socketserver
import sys
import urllib.parse
import webbrowser

PORT = 3000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))
EVAL_DIR = os.path.join(DIRECTORY, "evaluaciones_usuarios")
FILENAME_PATTERN = re.compile(
    r"^evaluacion_dataforge_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.zip$"
)
MAX_UPLOAD_BYTES = 100 * 1024 * 1024  # 100 MB

# Registrar explícitamente tipos MIME para MediaPipe / WebAssembly
mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("application/octet-stream", ".data")
mimetypes.add_type("application/octet-stream", ".binarypb")


def ensure_eval_dir() -> str:
    os.makedirs(EVAL_DIR, exist_ok=True)
    return EVAL_DIR


def resolve_safe_zip_filename(candidate: str) -> str:
    clean = os.path.basename((candidate or "").strip())
    if FILENAME_PATTERN.match(clean):
        return clean
    stamp = datetime.datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
    return f"evaluacion_dataforge_{stamp}.zip"


class ReusableThreadingHTTPServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


class DataforgeHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".zip": "application/zip",
        ".wasm": "application/wasm",
        ".data": "application/octet-stream",
        ".binarypb": "application/octet-stream",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self) -> None:
        parsed_path = urllib.parse.urlparse(self.path).path.lower()
        if parsed_path.endswith((".html", ".js", ".mjs", ".css", ".json")) or parsed_path in ("", "/"):
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
        super().end_headers()

    def _send_json(self, status_code: int, payload: dict) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/api/save-session":
            self._send_json(404, {"ok": False, "error": "Endpoint no encontrado"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            content_length = 0

        if content_length <= 0 or content_length > MAX_UPLOAD_BYTES:
            self._send_json(
                400,
                {"ok": False, "error": "Tamaño de archivo ZIP inválido o vacío"},
            )
            return

        body = self.rfile.read(content_length)
        if len(body) < 4 or not body.startswith(b"PK"):
            self._send_json(
                400,
                {"ok": False, "error": "El contenido recibido no es un archivo ZIP válido"},
            )
            return

        query = urllib.parse.parse_qs(parsed.query)
        header_name = self.headers.get("X-Session-Filename", "")
        query_name = query.get("filename", [""])[0]
        safe_filename = resolve_safe_zip_filename(header_name or query_name)

        ensure_eval_dir()
        dest_path = os.path.join(EVAL_DIR, safe_filename)

        # Evitar colisión si dos exportaciones ocurren en el mismo segundo
        if os.path.exists(dest_path):
            stamp = datetime.datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
            dest_path = os.path.join(EVAL_DIR, f"evaluacion_dataforge_{stamp}.zip")
            safe_filename = os.path.basename(dest_path)

        with open(dest_path, "wb") as fp:
            fp.write(body)

        print(
            f"[DATAFORGE UX] Evaluación ZIP guardada en: {dest_path} ({len(body)} bytes)",
            flush=True,
        )
        self._send_json(
            200,
            {
                "ok": True,
                "filename": safe_filename,
                "path": dest_path,
                "bytes": len(body),
            },
        )


def run() -> None:
    os.chdir(DIRECTORY)
    ensure_eval_dir()

    no_browser = (
        "--no-browser" in sys.argv
        or os.environ.get("DATAFORGE_NO_BROWSER", "").strip() in ("1", "true", "yes")
    )

    global PORT
    server_cls = (
        ReusableThreadingHTTPServer
        if hasattr(http.server, "ThreadingHTTPServer")
        else socketserver.TCPServer
    )

    for attempt_port in range(3000, 3015):
        try:
            with server_cls(("", attempt_port), DataforgeHandler) as httpd:
                PORT = attempt_port
                eval_url = f"http://localhost:{PORT}/index.html?eval=1"
                user_url = f"http://localhost:{PORT}/index.html"
                designer_url = f"http://localhost:{PORT}/designer.html"

                print("=" * 76, flush=True)
                print(
                    "DATAFORGE — Prototipo Interactivo + Sistema de Evaluación Empírica UX",
                    flush=True,
                )
                print(f"  • Evaluación UX (Calibración + ZIP): {eval_url}", flush=True)
                print(f"  • Vista Usuario (Sin telemetría):    {user_url}", flush=True)
                print(f"  • Vista Diseñador / Evaluador:       {designer_url}", flush=True)
                print(f"  • Carpeta de evaluaciones (.zip):    {EVAL_DIR}", flush=True)
                print("=" * 76, flush=True)

                if not no_browser:
                    print(
                        "Abriendo la vista de Evaluación UX (index.html?eval=1) en el navegador...",
                        flush=True,
                    )
                    try:
                        webbrowser.open(eval_url)
                    except Exception:
                        print(f"Abre manualmente tu navegador en: {eval_url}", flush=True)

                print("Presiona Ctrl+C para detener el servidor.\n", flush=True)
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
