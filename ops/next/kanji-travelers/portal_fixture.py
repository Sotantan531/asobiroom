"""Read-only local fixture of the gated game and the same-origin DEV core."""
from pathlib import Path
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from threading import Thread
import json, mimetypes, os, re, secrets, time

mount = '/dev/kanji-travelers/'


@contextmanager
def portal(root, bundle, *, csp=False):
    static = Path(root) / 'kanji-travelers'
    vendor = Path(root) / 'kanji-travelers-common/billiards/vendor'
    text = json.loads(Path(bundle).read_text(encoding='utf8'))
    binary = {file.relative_to(static).as_posix(): file for file in static.rglob('*')
              if file.is_file() and file.suffix in {'.mp3', '.webp', '.glb', '.json', '.txt', '.svg'}}
    binary.update({'vendor/' + file.name: file for file in vendor.glob('three.*.min.js')})
    token = 'qa-session=' + secrets.token_urlsafe(18)
    hits = []
    broken = []

    class Fixture(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def reply(self, status, body=b'', mime='text/plain', cookie=False):
            self.send_response(status)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'private, no-store')
            self.send_header('X-Robots-Tag', 'noindex, nofollow')
            self.send_header('X-Content-Type-Options', 'nosniff')
            if csp:
                self.send_header('Content-Security-Policy',
                    "default-src 'self' 'unsafe-inline' blob: data:; "
                    "connect-src 'self' blob: data:; form-action 'self'; base-uri 'self'; object-src 'none'")
            if cookie:
                self.send_header('Set-Cookie', token + '; Path=/; HttpOnly; SameSite=Strict')
            self.end_headers()
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def do_GET(self):
            path = urlsplit(self.path).path
            if path == '/test-login':
                return self.reply(200,b'Local authorization',cookie=True)
            if token not in self.headers.get('Cookie','').split('; '):
                return self.reply(403)
            if path == '/favicon.ico':
                return self.reply(204)
            if path.startswith(mount):
                f = path[len(mount):] or 'index.html'
                k = 'kanji-travelers/' + f
            elif path.startswith('/dev/refresh/next/core/'):
                f = path.rsplit('/',1)[-1]
                k = 'next/core/' + f
            else:
                broken.append(path)
                return self.reply(404)
            hits.append(f)
            if k in text:
                body = text[k].encode('utf8')
            elif f in binary and path.startswith(mount):
                body = binary[f].read_bytes()
            else:
                broken.append(path)
                return self.reply(404)
            mime = mimetypes.guess_type(f)[0] or 'application/octet-stream'
            if f.endswith(('.js','.mjs')):
                mime = 'text/javascript'
            if mime.startswith('text/'):
                mime += '; charset=utf-8'
            self.reply(200,body,mime)

    server = ThreadingHTTPServer(('127.0.0.1',0),Fixture)
    thread = Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        yield 'http://127.0.0.1:' + str(server.server_port), hits, broken
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def launch(pw):
    return pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),
        args=['--disable-background-networking','--disable-dev-shm-usage','--enable-unsafe-swiftshader',
              '--enable-precise-memory-info',
              '--use-gl=angle','--use-angle=swiftshader'])


@contextmanager
def page(browser, root, w=390, h=844, touch=True, calm=False, ready=True):
    ctx = browser.new_context(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch,
        locale='ja-JP',service_workers='block',device_scale_factor=1,
        reduced_motion='reduce' if calm else 'no-preference')
    errors=[]
    def route(req):
        if not req.request.url.startswith((root+'/', 'blob:', 'data:')):
            errors.append(('external',req.request.url[:180]))
            return req.abort()
        return req.continue_()
    ctx.route('**/*',route)
    ctx.route_web_socket(re.compile(r'.*'),lambda ws:ws.close())
    try:
        assert ctx.request.get(root+mount).status==403
        assert ctx.request.get(root+'/test-login').status==200
        p=ctx.new_page()
        p.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack,flush=True)))
        p.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
        p.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
        p.set_default_timeout(90000)
        if ready:
            response=p.goto(root+mount+'?test=1')
            assert 'noindex' in response.headers['x-robots-tag']
            assert 'no-store' in response.headers['cache-control']
            p.wait_for_function('!!window.kt')
        yield p, errors
        assert not errors,errors
    finally:
        ctx.close()


def state(p,phase=None):
    row=p.evaluate('kt.state()')
    if phase: assert row['phase']==phase,row
    return row


def step(p,ms,phase=None):
    p.evaluate('n=>kt.step(n)',ms)
    return state(p,phase)


def wait(p,phase):
    p.wait_for_function('phase=>window.kt?.state().phase===phase',arg=phase)
    return state(p,phase)


def shot(p,out,name):
    p.screenshot(path=Path(out)/(name+'.png'),timeout=120000,animations='disabled')


def click(p,selector):
    button=p.locator(selector).first
    if p.evaluate('navigator.maxTouchPoints'): button.tap()
    else: button.click()


def start(p):
    row=state(p)
    if row['phase']=='travel':
        step(p,1650 if row['index']==0 else 2450,'intro')
    if state(p)['phase']=='intro':
        step(p,4000 if row['index']==9 else 2400,'play')
    row=state(p,'play')
    assert row['left']==16000
    return row


def enter(p,reading):
    p.evaluate(r"""reading=>{
        const keys=Object.fromEntries([...document.querySelectorAll('#keys button')].map(b=>[b.textContent,b]))
        for (const key of reading.normalize('NFD')){
            const b=key==='\u3099'?document.querySelector('#dak'):key==='\u309a'?document.querySelector('#han'):keys[key]
            b.click()
        }
    }""",reading)
    assert state(p)['input']==reading


def fire(p,word=None,win=True):
    row=state(p,'play')
    enter(p,word or row['reading'])
    p.evaluate("document.querySelector('#go').click()")
    step(p,499,'play')
    return step(p,1,'win' if win else 'play')


def pass_question(p):
    row=fire(p)
    return step(p,4500 if row['index']==9 else 1500)


def cases(tests):
    import sys
    from playwright.sync_api import sync_playwright
    source,bundle,directory=sys.argv[1:4]
    out=Path(directory)
    out.mkdir(parents=True,exist_ok=True)
    selected=sys.argv[4:] or list(tests)
    assert all(name in tests for name in selected)
    with portal(source,bundle) as (root,hits,broken),sync_playwright() as pw:
        browser=launch(pw)
        try:
            for name in selected:
                hits.clear()
                print('START',name,flush=True)
                tests[name](browser,root,out)
                assert not broken,broken
                print('PASS',name,'requests',len(hits),flush=True)
        finally:
            browser.close()


@contextmanager
def sample(browser,root,out,**opts):
    with page(browser,root,**opts) as (p,errors):
        try:
            yield p,errors
        except Exception:
            print('Client errors',errors,'Last text',p.locator('body').inner_text()[-900:],flush=True)
            shot(p,out,'failed')
            raise


def activate(p,tab):
    click(p,'#to-'+tab)
    expect={'daily':'#launch-route','study':'.word-form input','gallery':'.turntable canvas','invite':'#launch-route'}
    p.locator(expect[tab]).wait_for()


def quick(p,selector):
    p.locator(selector).first.evaluate('b=>b.click()')
