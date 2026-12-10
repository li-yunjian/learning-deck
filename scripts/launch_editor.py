#!/usr/bin/env python3
"""Loopback-only desktop editor launcher; no credentials, publishing, or git writes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import sys
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
URL = "http://localhost:8083/editor/"


class EditorHandler(SimpleHTTPRequestHandler):
    # Only application assets are served. No directory listing, dotfiles, or arbitrary exports.
    def permitted(self):
        path = unquote(urlsplit(self.path).path)
        parts = path.split("/")
        if any(p.startswith(".") for p in parts if p):
            return False
        if path == "/editor/":
            return True
        return path in {"/deck.js", "/sync.js", "/math.js", "/vendor/katex.min.js",
                        "/vendor/katex.min.css", "/editor/index.html", "/editor/editor.css",
                        "/editor/editor.js", "/editor/model.js", "/editor/publish.js"} or (
                            path.startswith("/vendor/fonts/") and path.endswith(".woff2")
                            and len(parts) == 4)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def do_GET(self):
        if not self.permitted():
            self.send_error(404)
            return
        super().do_GET()

    def do_HEAD(self):
        if not self.permitted():
            self.send_error(404)
            return
        super().do_HEAD()

    def list_directory(self, path):
        self.send_error(404)
        return None


def main():
    if not (ROOT / "editor" / "index.html").is_file():
        sys.exit("Run this launcher from the Learning Deck checkout.")
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8083), partial(EditorHandler, directory=str(ROOT)))
    except OSError as exc:
        sys.exit(f"Port 8083 could not be opened: {exc}. Stop your old editor server first. No process was terminated.")
    with server:
        print(f"Learning Deck desktop editor: {URL}\nKeep this window open. Press Control+C to stop.", flush=True)
        try:
            webbrowser.open(URL)
        except Exception:
            print("Open the URL manually in your usual browser.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nEditor stopped.")


if __name__ == "__main__":
    main()
