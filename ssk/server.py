#!/usr/bin/env python3
"""Локальный сервер мока Строгино: статика + API подсветки как в Мытищах.

  python3 server.py          # http://127.0.0.1:8765/
  python3 server.py 9000

API:
  POST /clear
  POST /set   JSON-тело ["1.5.3"]  — иерархическая команда
  POST /rand
"""

from __future__ import annotations

import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b""
        path = self.path.split("?", 1)[0]

        if path == "/clear":
            print("← POST /clear", flush=True)
            self._ok()
            return
        if path == "/rand":
            print("← POST /rand", flush=True)
            self._ok()
            return
        if path == "/set":
            try:
                body = json.loads(raw.decode("utf-8") or "null")
            except json.JSONDecodeError:
                body = raw.decode("utf-8", errors="replace")
            print(f"← POST /set {body!r}", flush=True)
            self._ok()
            return

        self.send_error(404, "Not Found")

    def _ok(self):
        data = b"ok"
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt, *args):
        if self.command == "POST":
            return
        super().log_message(fmt, *args)


def main():
    httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Strogino mock → http://127.0.0.1:{PORT}/", flush=True)
    print("API: POST /clear, /set, /rand", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nstop", flush=True)


if __name__ == "__main__":
    main()
