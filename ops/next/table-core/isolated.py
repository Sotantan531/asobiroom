"""Exercise authorized local DEV fixtures with all remote IO denied."""
from base64 import b64decode
from contextlib import contextmanager
import gzip
import json
import mimetypes
from pathlib import Path
import subprocess
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[3]
ORIGIN = 'http://localhost'
REFRESH = '/dev/refresh/'
FEATURES = '/dev/platform/features/'
NODE = r"""
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
const [folder, labs, ...patches]=process.argv.slice(1)
const files=Object.assign({},...([folder,labs].filter(Boolean).map(p=>JSON.parse(readFileSync(p, 'utf8')))))
for(const patch of patches) (await import('./ops/next/'+patch+'/apply.mjs')).apply(files)
const result=Object.fromEntries(Object.entries(files).filter(([p])=>!p.includes('/') || p.startsWith('billiards/vendor/') || p==='bowling/cannon-es.js' || /^(next|reversi|shogi|labs)\//.test(p)))
for (const [file, source] of Object.entries(result)) {
 if (file.endsWith('.js') && file.startsWith('next/')) new SourceTextModule(source, {identifier:file});
}
process.stdout.write(JSON.stringify(result))
"""


class Suite:
    def __init__(self, refresh, features, patches=(), labs=''):
        raw = subprocess.check_output(['node','--no-warnings','--experimental-vm-modules','--input-type=module','-e',NODE,
                                       str(Path(refresh).resolve()),str(Path(labs).resolve()) if labs else '',*patches], cwd=ROOT)
        self.files = json.loads(raw)
        source = Path(features).read_text()
        table = json.JSONDecoder().raw_decode(source.split('const assets=', 1)[1])[0]
        self.features = {key.lstrip('/'): (mime, gzip.decompress(b64decode(data))) for key,(mime,data) in table.items()}

    @contextmanager
    def browser(self, engine='chromium', gl=True):
        with sync_playwright() as play:
            expect.set_options(timeout=16000)
            opts = {}
            if engine=='chromium':
                opts.update(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage',
                            '--enable-unsafe-swiftshader' if gl else '--disable-webgl'])
            browser = getattr(play, engine).launch(**opts)
            try:
                yield browser
            finally:
                browser.close()

    @contextmanager
    def tab(self, browser, game, size=(1440,900), mobile=None, motion=False, start=True):
        w,h=size
        if mobile is None:
            mobile=min(w,h)<600
        ctx = browser.new_context(viewport={'width': w, 'height': h}, locale='ja-JP',
                                  reduced_motion='no-preference' if motion else 'reduce',has_touch=mobile,
                                  is_mobile=mobile and browser.browser_type.name!='firefox',service_workers='block')
        errors, forbidden, missing = [], [], []
        def route(r):
            req=r.request
            url=urlsplit(req.url)
            if url.hostname=='cdn.jsdelivr.net' and url.path.endswith('/three.module.js'):
                return r.abort()  # use DEV's own offline vendor as in dev-results-test.py
            if not req.url.startswith(ORIGIN + '/') or req.method!='GET':
                forbidden.append((req.method,url.hostname,url.path))
                return r.abort()
            if url.path.startswith(REFRESH):
                file=url.path[len(REFRESH):]
                if file.endswith('/'):
                    file+='index.html'
                if file in self.files:
                    return r.fulfill(body=self.files[file],content_type=(mimetypes.guess_type(file)[0] or 'text/plain')+'; charset=utf-8')
                if Path(file).suffix in ('.html','.js','.mjs','.css'):
                    missing.append(file)
                    return r.abort()
            elif url.path.startswith(FEATURES):
                file=url.path[len(FEATURES):]
                if file in self.features:
                    mime, data=self.features[file]
                    return r.fulfill(body=data,content_type=mime)
                missing.append(file)
                return r.abort()
            else:
                forbidden.append((req.method,url.path))
                return r.abort()
            local=(ROOT/file).resolve()
            if not local.is_relative_to(ROOT) or not local.is_file():
                missing.append(file)
                return r.abort()
            return r.fulfill(path=local)
        ctx.route('**/*', route)
        ctx.route_web_socket('**/*', lambda ws: ws.close())
        page=ctx.new_page()
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.set_default_timeout(16000)
        try:
            if start:
                page.goto(ORIGIN+REFRESH+game+'/')
            yield page
        finally:
            ctx.close()
            if errors or forbidden or missing:
                print('Diagnostics',game,size,dict(errors=errors,forbidden=forbidden,missing=missing),flush=True)
        assert not errors and not forbidden and not missing


def snapshot(page, path):
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(180)
    path=Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(path))
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
