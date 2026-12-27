"""Isolated Playwright harness. Inputs are authorized DEV client exports outside Git.
Usage from repository root: python ops/next/bowling/check.py refresh.json features.mjs screenshots/
All HTTP and socket routes intercepted, no live site writes, isolated storage.
"""
from base64 import b64decode
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit
import gzip
import json
import mimetypes
import os
import subprocess
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
ORIGIN = 'http://localhost'
PREFIX = '/dev/refresh/'
FEATURES = '/dev/platform/features/'
APPLY = """
import {readFileSync} from 'node:fs';
const files = JSON.parse(readFileSync(process.argv[1], 'utf8'));
const {apply} = await import('./ops/next/'+process.argv[2]+'/apply.mjs');
apply(files);
process.stdout.write(JSON.stringify(files));
"""


def package(game, original):
    path = Path(sys.argv[1]).resolve()
    files = json.loads(path.read_bytes() if original else subprocess.check_output(
        ['node', '--input-type=module', '-e', APPLY, path, game], cwd=ROOT))
    source = Path(sys.argv[2]).read_text()
    table = json.JSONDecoder().raw_decode(source.split('const assets=', 1)[1])[0]
    assets = {key.lstrip('/'): (mime, gzip.decompress(b64decode(data))) for key, (mime, data) in table.items()}
    return files, assets


@contextmanager
def engine():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                     args=['--enable-unsafe-swiftshader'])
        try:
            yield browser
        finally:
            browser.close()


@contextmanager
def client(browser, game, assets, size, mobile=None, flat=False, init=None, query='', *, reduced=True):
    files, features = assets
    w, h = size
    if mobile is None:
        mobile = min(w, h) < 601
    context = browser.new_context(viewport={'width': w, 'height': h}, locale='ja-JP',
                                  reduced_motion='reduce' if reduced else 'no-preference',
                                  has_touch=mobile, is_mobile=mobile, service_workers='block')
    failures = []

    def route(r):
        request = r.request
        url = urlsplit(request.url)
        if url.hostname == 'cdn.jsdelivr.net' and url.path.endswith(('/three.module.js', '/cannon-es.js')):
            return r.abort()  # exercise offline vendor fallback
        if request.method == 'GET' and request.url.startswith(ORIGIN + '/'):
            if url.path.startswith(PREFIX):
                file = url.path[len(PREFIX):]
                if file.endswith('/'):
                    file += 'index.html'
                mime = mimetypes.guess_type(file)[0] or 'text/plain'
                if file in files:
                    return r.fulfill(body=files[file], content_type=mime + '; charset=utf-8')
                path = (ROOT / file).resolve()
                if path.is_relative_to(ROOT) and path.is_file() and path.suffix not in ('.js', '.html', '.css', '.mjs'):
                    return r.fulfill(path=path)
            if url.path.startswith(FEATURES) and url.path[len(FEATURES):] in features:
                mime, data = features[url.path[len(FEATURES):]]
                return r.fulfill(body=data, content_type=mime)
        failures.append((request.method, url.hostname, url.path))
        return r.abort()

    try:
        context.route('**/*', route)
        context.route_web_socket('**/*', lambda ws: (failures.append('unexpected WS'), ws.close()))
        if flat:
            context.add_init_script("""const ctx = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(type,...args) {
              if (type.includes('webgl')) return null;
              return ctx.call(this,type,...args);
            };""")
        if init:
            context.add_init_script(init)
        page = context.new_page()
        page.on('pageerror', lambda error: failures.append(str(error)))
        page.set_default_timeout(30000)
        page.goto(ORIGIN + PREFIX + game + '/' + query, wait_until='domcontentloaded')
        yield page
        assert not failures, failures
    finally:
        if failures:
            print('Errors or unexpected requests', failures)
        context.close()


def capture(page, name):
    folder = Path(sys.argv[3]).resolve()
    if folder.is_relative_to(ROOT):
        raise ValueError('Keep private screenshots outside the repository')
    folder.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=folder / (name + '.png'))
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
