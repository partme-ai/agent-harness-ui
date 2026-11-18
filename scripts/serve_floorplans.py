"""Serve immutable, vendored MIT floorplan originals on a separate localhost origin.

Never proxy this origin through Agent Harness UI: upstream AI UI intentionally stores
its own optional API key in its own localStorage. This is a local development server,
not a credential gateway and not a production deployment recipe.
"""
import argparse
from threading import Thread
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--port-2d", type=int, default=5187)
parser.add_argument("--port-ai", type=int, default=5188)
args = parser.parse_args()
if args.port_2d == args.port_ai:
    parser.error("Each upstream editor requires a different port (localStorage isolation)")
root = Path(__file__).resolve().parents[1] / "dist" / "reference"
if not root.is_dir():
    parser.error("dist/reference missing: run npm run build first")

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "img-src 'self' data: blob: https:; "
            "font-src 'self' data: https:; "
            "connect-src 'self' https:; "
            "media-src 'self' blob:; "
            "frame-ancestors http://127.0.0.1:* http://localhost:*; "
            "base-uri 'self'; object-src 'none'"
        )
        super().end_headers()

servers = [
    ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(root)))
    for port in (args.port_2d, args.port_ai)
]
print(f"2D original: http://127.0.0.1:{args.port_2d}/floorplan-3d/index.html", flush=True)
print(f"AI original: http://127.0.0.1:{args.port_ai}/floorplan-3d-ai/index.html", flush=True)
Thread(target=servers[1].serve_forever, daemon=True).start()
try:
    servers[0].serve_forever()
finally:
    for server in servers:
        server.shutdown()
        server.server_close()
