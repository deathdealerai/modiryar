#!/usr/bin/env python3
"""
سرور محلی که فایل‌های dist را با همان هدرهای امنیتی vercel.json سرو می‌کند
تا بتوان CSP را روی build واقعی آزمود (بدون نیاز به انتشار).

اجرا: python3 scripts/serve_with_headers.py dist 4191
"""
import http.server
import os
import socketserver
from http.server import ThreadingHTTPServer
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else "dist"
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 4191

CSP = (
    "default-src 'self'; script-src 'self' 'unsafe-inline'; "
    "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
    "media-src 'self' data: blob:; font-src 'self' data:; "
    "connect-src 'self' blob: data:; worker-src 'self' blob:; "
    "frame-src 'self' blob: data:; object-src 'none'; base-uri 'self'; "
    "form-action 'none'; frame-ancestors 'self'"
)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Content-Security-Policy", os.environ.get("TEST_CSP", CSP))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        if self.path in ("/sw.js",):
            self.send_header("Service-Worker-Allowed", "/")
            self.send_header("Cache-Control", "public, max-age=0, must-revalidate")
        super().end_headers()

    def log_message(self, *a):
        pass


# چندریسمانی: مرورگر باندل اصلی و چانک‌ها را هم‌زمان می‌خواهد؛ سرور تک‌ریسمانی قفل می‌کند
ThreadingHTTPServer.allow_reuse_address = True
ThreadingHTTPServer.daemon_threads = True
with ThreadingHTTPServer(("0.0.0.0", PORT), Handler) as httpd:
    print(f"serving {ROOT} on :{PORT} with CSP")
    httpd.serve_forever()
