"""Local development only. Run from the repository root. No remote data API."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import mimetypes

ROOT = Path(__file__).resolve().parents[2]
GAME = ROOT / 'brain-lift'
SHARED = {'icon-192.png', 'asobi-runtime.js',
          'billiards/vendor/three.module.min.js', 'billiards/vendor/three.core.min.js'}
WATCH = b"""<script type="module">
const baseline = "STAMP";
let pending = false;
setInterval(async () => {
  try {
    const next = await (await fetch('/version', {cache:'no-store'})).text();
    pending ||= /^\\d+$/.test(next) && next !== baseline;
    if (pending && document.querySelector('#app[data-state=TITLE]') &&
        !document.querySelector('dialog[open]')) location.reload();
  } catch {}
}, 1200);
</script>"""


def stamp():
    return str(max(f.stat().st_mtime_ns for f in GAME.rglob('*') if f.is_file()))


class Live(BaseHTTPRequestHandler):
    def do_GET(self):
        route = urlsplit(self.path).path
        if route in {'/', '/dev/', '/brain-lift', '/dev/brain-lift/'}:
            self.send_response(302)
            self.send_header('Location', '/brain-lift/')
            return self.end_headers()
        if route == '/version':
            data, mime = stamp().encode(), 'text/plain'
        else:
            file = (ROOT / route.lstrip('/')).resolve()
            if file == GAME:
                file = GAME / 'index.html'
            if not file.is_file() or (GAME not in file.parents and route[1:] not in SHARED):
                return self.send_error(404)
            data = file.read_bytes()
            mime = mimetypes.guess_type(file.name)[0] or 'application/octet-stream'
            if file == GAME / 'index.html':
                data = data.replace(b'</body>', WATCH.replace(b'STAMP', stamp().encode()) + b'</body>')
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Robots-Tag', 'noindex')
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    ThreadingHTTPServer(('0.0.0.0', 3000), Live).serve_forever()
