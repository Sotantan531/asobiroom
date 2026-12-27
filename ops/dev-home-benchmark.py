"""Offline DEV home regression test. Never download, print or save the private inputs."""
import argparse
import base64
import gzip
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import secrets
from statistics import median
import threading
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

HOME = '/dev/home-library/'
ICON = '/dev/platform/icon-192.png'
PACK = '/dev/platform/features/'
INITIAL = {'/journey-launch.js', '/entry.css'}
EMPTY = json.dumps({'periods': {k: {'games': {}} for k in
                                ['hours', 'today', 'week', 'month', 'all', 'previous']}},
                   separators=(',', ':')).encode()

# Collect the first second on a 60 Hz display without moving the mouse, playing
# video, opening a dialog or initiating sign-in. Times use real Chromium clocks.
METRICS = """async () => {
    await document.fonts.ready;
    const next = () => new Promise(r => requestAnimationFrame(r));
    let t = await next();
    const frames = [];
    for (let i = 0; i < 60; ++i) {
        const end = await next();
        frames.push(end - t);
        t = end;
    }
    const [nav] = performance.getEntriesByType('navigation');
    const requests = [nav, ...performance.getEntriesByType('resource')].filter(x =>
        /^http:/.test(x.name) && !x.name.endsWith('/favicon.ico'));
    const total = key => requests.reduce((s, r) => s+r[key], 0);
    const mean = frames.reduce((a,b) => a+b,0)/frames.length;
    frames.sort((a,b) => a-b);
    return {
        dom_ms: nav.domContentLoadedEventEnd, load_ms: nav.loadEventEnd,
        fcp_ms: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0,
        requests: requests.length, transfer_B: total('transferSize'),
        encoded_B: total('encodedBodySize'), decoded_B: total('decodedBodySize'),
        frame_ms: mean, p95_ms: frames[56], fps: 1000/mean,
        previews: document.querySelectorAll('.ap-preview').length,
        overflow: Math.max(0, document.documentElement.scrollWidth-innerWidth)
    };
}"""


def fixtures(root):
    # Parse only the data table. Do not import the Worker, call its services
    # or extract the archive to disk.
    line = next(line for line in (root/'features5.mjs').read_text().splitlines()
                if line.startswith('const assets='))
    pack = json.loads(line.removeprefix('const assets=').rstrip(';'))

    def asset(key):
        mime, payload = pack[key]
        return mime, gzip.decompress(base64.b64decode(payload, validate=True))

    def wire(mime, body):
        if mime.startswith('image/'):
            return mime, body, None
        return mime, gzip.compress(body, compresslevel=6, mtime=0), 'gzip'

    common = {ICON: wire(*asset('/icon-192.png')), HOME+'popularity': wire('application/json', EMPTY)}
    featured = {PACK+k[1:]: wire(*asset(k)) for k in INITIAL}
    if os.environ.get('DEV_HOME'):featured={}
    return {
        'before': {**common, HOME: wire('text/html; charset=utf-8', (root/'dev.html').read_bytes())},
        'after': {**common, **featured, HOME: wire('text/html; charset=utf-8', (root/os.getenv('DEV_HOME','home4.html')).read_bytes())}
    }


class Local(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        # Chromium's unsolicited browser UI icon fetch falls outside page routing.
        if path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        if self.headers.get('X-Local-Run') != self.server.token or path not in self.server.files:
            self.send_error(404)
            return
        mime, body, encoding = self.server.files[path]
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Cache-Control', 'private, no-store')
        self.send_header('Content-Length', str(len(body)))
        if encoding:
            self.send_header('Content-Encoding', encoding)
        self.end_headers()
        self.wfile.write(body)


def measure(browser, server, files, width, height):
    server.files = files
    origin = 'http://127.0.0.1:'+str(server.server_port)
    context = browser.new_context(viewport={'width':width, 'height':height},
                                  is_mobile=width<600, has_touch=width<600,
                                  device_scale_factor=2 if width<600 else 1,
                                  service_workers='block', locale='ja-JP')
    blocked = []
    errors = []
    served = []

    def local(route):
        request = route.request
        path = urlsplit(request.url).path
        if not (request.url.startswith(origin+'/') and request.method=='GET' and path in files):
            blocked.append(True)
            return route.abort()
        served.append(path)
        return route.continue_(headers={**request.headers, 'x-local-run':server.token})

    try:
        context.route('**/*', local)
        context.route_web_socket('**/*', lambda sock: sock.close())
        page = context.new_page()
        page.on('pageerror', lambda _:errors.append(True))
        cdp = context.new_cdp_session(page)
        page.goto(origin+HOME)
        result = page.evaluate(METRICS)
        result['heap_MiB'] = cdp.send('Runtime.getHeapUsage')['usedSize']/1048576
        assert not blocked and not errors, (len(blocked), len(errors))
        # Some builds request popularity only on the ranking tab.
        assert set(files)-{HOME+'popularity'} <= set(served), (len(files),len(served))
        assert result['requests']==len(served)
        assert result['encoded_B']==sum(len(files[path][1]) for path in served)
        assert result['load_ms']>0 and result['fcp_ms']>0 and result['previews'] and result['overflow']<=1
        return result
    finally:
        context.close()


def aggregate(samples):
    result = {}
    for key in samples[0]:
        values = [s[key] for s in samples]
        result[key] = [round(op(values), 3) for op in (median,min,max)]
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fixtures', type=Path, help='Directory with local DEV snapshots')
    parser.add_argument('--pairs', type=int, default=6, help='Even number of alternating pairs per viewport')
    args = parser.parse_args()
    if args.pairs < 2 or args.pairs % 2:
        parser.error('--pairs must be positive and even')
    variants = fixtures(args.fixtures)
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        server.token = secrets.token_urlsafe(24)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),
                                     args=['--disable-background-networking','--no-proxy-server',
                                           '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        print('Chromium',browser.version,'pairs',args.pairs,'[median,min,max]')
        try:
            for width,height in [(1440,900),(390,844)]:
                runs = {name:[] for name in variants}
                for i in range(args.pairs):
                    for key in (list(variants) if i%2==0 else list(reversed(variants))):
                        runs[key].append(measure(browser,server,variants[key],width,height))
                for key, samples in runs.items():
                    print(width,height,key,json.dumps(aggregate(samples)))
        finally:
            browser.close()
            server.shutdown()


if __name__=='__main__':
    main()
