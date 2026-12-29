"""Loopback-only QA publisher. No test entry points in the shipped game."""
import contextlib
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import threading, os, re
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
GAME = REPO / 'sector-11'


@contextlib.contextmanager
def website(changes=None, folder=None):
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            path = urlsplit(self.path).path
            if '..' in path or '%' in path or not path.startswith(('/sector-11/', '/billiards/vendor/', '/icon-192.png')):
                return self.send_error(404)
            key = path[len('/sector-11/'):]
            if changes and key in changes:
                file = GAME / key
                replacement = changes[key]
                if callable(replacement):
                    value = replacement(file.read_text()).encode()
                elif isinstance(replacement, Path):
                    value = replacement.read_bytes()
                else:
                    value = replacement.encode()
                self.send_response(200)
                self.send_header('Content-Length', str(len(value)))
                self.send_header('Content-Type', self.guess_type(path))
                self.end_headers()
                self.wfile.write(value)
                return
            return super().do_GET()

    class LocalServer(ThreadingHTTPServer):
        request_queue_size = 128

    def handle(*a, **k):
        return Handler(*a, directory=folder or REPO, **k)

    server = LocalServer(('127.0.0.1', 0), handle)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    url = 'http://127.0.0.1:%s/sector-11/' % server.server_port
    try:
        yield url
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


@contextlib.contextmanager
def chrome():
    with sync_playwright() as pw:
        args = ['--ignore-gpu-blocklist', '--no-first-run', '--disable-dev-shm-usage', '--enable-webgl',
                '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
        if os.environ.get('SECTOR_GL') == 'mesa':
            args += ['--use-gl=angle', '--use-angle=gl', '--ozone-platform=x11', '--disable-software-rasterizer']
        else:
            args += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=args)
        try:
            yield browser
        finally:
            browser.close()


def new_page(browser, w=1280, h=720, touch=False, dpr=1, show=False):
    page = browser.new_page(viewport={'width': w, 'height': h}, has_touch=touch, device_scale_factor=dpr)
    page.set_default_timeout(180000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def log(msg):
        if show:
            print('>', msg.type, msg.text[:720], flush=True)
        if msg.type == 'error':
            errors.append(msg.text[:1200])
    page.on('console', log)
    return page, errors
