"""Exercise the real HTTP loader under Chromium's strict script CSP. No WebGL."""
import argparse
import gzip
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[3]
ART = ROOT / 'sector-11/art'
MODULES = [
    'sector-11/scene/workshop.js', 'sector-11/world/anchors.js',
    'sector-11/art/load.js', 'sector-11/art/meshopt.js',
    'sector-11/engine/yard.js', 'sector-11/engine/mason.js', 'sector-11/engine/surface.js',
    'sector-11/engine/three.js', 'billiards/vendor/three.core.min.js', 'billiards/vendor/three.module.min.js',
]
PROBE = b"""
import {workshop} from '/sector-11/scene/workshop.js';
import {Yard} from '/sector-11/engine/yard.js';

const yard = new Yard();
let inspect;
window.measure = async () => {
  const t = performance.now();
  let loaded = 0;
  inspect = await workshop(yard, () => ++loaded);
  const elapsed = performance.now() - t;
  const files = performance.getEntriesByType('resource').filter(e => e.name.endsWith('.glb'));
  const sum = key => files.reduce((n, e) => n + e[key], 0);
  return {elapsed, loaded, files:files.length, templates:yard.templates.size,
    encoded:sum('encodedBodySize'), decoded:sum('decodedBodySize')};
};

// Hash after measurement. Hold both sight data and geometry until then.
window.fingerprint = async () => {
  const digest = async a => new Uint8Array(await crypto.subtle.digest('SHA-256', a));
  const all = [];
  for (const id of [...yard.templates.keys()].sort()) {
    const {g, wicks} = yard.templates.get(id);
    all.push(new TextEncoder().encode(JSON.stringify([id, wicks])));
    all.push(g.index.array);
    for (const k of Object.keys(g.attributes).sort()) all.push(g.attributes[k].array);
    const model = inspect(id);
    if (model) all.push(model.vertices, model.index);
  }
  const hashes = await Promise.all(all.map(digest));
  const joined = new Uint8Array(hashes.length * 32);
  hashes.forEach((h, i) => joined.set(h, i * 32));
  return [...await digest(joined)].map(n => n.toString(16).padStart(2, '0')).join('');
};
"""


class Local(BaseHTTPRequestHandler):
    """Serve only named fixture files on a private loopback port."""
    def do_GET(self):
        path = urlsplit(self.path).path
        if path not in self.server.files:
            return self.send_error(404)
        mime, data = self.server.files[path]
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Security-Policy',
                         "default-src 'none'; script-src 'self'; connect-src 'self'")
        if path.endswith('.glb'):
            self.send_header('Content-Encoding', 'gzip')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


def run(browser, server, size, encoded):
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    cdp = page.context.new_cdp_session(page)
    cdp.send('Performance.enable', {'timeDomain': 'threadTicks'})
    page.goto('http://127.0.0.1:%s/' % server.server_port)
    assert not errors, errors

    def heap():
        usage = cdp.send('Runtime.getHeapUsage')
        return [usage['usedSize'], usage['backingStorageSize']]

    def cpu():
        values = cdp.send('Performance.getMetrics')['metrics']
        return next(m['value'] for m in values if m['name'] == 'TaskDuration')

    cdp.send('HeapProfiler.collectGarbage')
    baseline = heap()
    t = cpu()
    result = page.evaluate('window.measure()')
    result['taskCpuMs'] = round((cpu() - t) * 1000, 3)
    result['heapAndBackingBefore'] = baseline
    result['heapAndBackingAtReturn'] = heap()
    cdp.send('HeapProfiler.collectGarbage')
    result['heapAndBackingRetained'] = heap()
    result['sha256'] = page.evaluate('window.fingerprint()')
    page.close()
    assert not errors, errors
    assert result['loaded'] == result['files'] == 17
    assert (result['decoded'], result['encoded']) == (size, encoded)
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('packed', type=Path, nargs='+')
    parser.add_argument('--runs', type=int, default=1)
    parser.add_argument('--browser', default='/usr/bin/chromium')
    args = parser.parse_args()
    reference = None
    samples = []
    for directory in [ART, *args.packed]:
        files = {}
        size = encoded = 0
        for path in sorted(ART.glob('*.glb')):
            raw = (directory / path.name).read_bytes()
            zipped = gzip.compress(raw, compresslevel=6, mtime=0)
            size += len(raw)
            encoded += len(zipped)
            files['/sector-11/art/' + path.name] = ('model/gltf-binary', zipped)
        samples.append((directory, files, size, encoded))
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        server.files = {'/' + name: ('text/javascript', (ROOT / name).read_bytes()) for name in MODULES}
        server.files['/'] = ('text/html', b'<!doctype html><script type="module" src="/probe.js"></script>')
        server.files['/probe.js'] = ('text/javascript', PROBE)
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=args.browser, headless=True,
                                     args=['--disable-gpu', '--disable-webgl', '--disable-3d-apis'])
        try:
            for i in range(args.runs):
                for directory, files, size, encoded in samples:
                    server.files.update(files)
                    row = run(browser, server, size, encoded)
                    reference = reference or row['sha256']
                    assert row['sha256'] == reference, row
                    print(json.dumps(dict(path=str(directory), run=i + 1, chromium=browser.version, **row)),
                          flush=True)
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
