"""Local route of the existing DEV rail bundle plus the overlay. All other IO blocked."""
import sys,mimetypes,subprocess,json
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
folder=Path(__file__).resolve().parent
out=Path(sys.argv[2]).resolve()
out.mkdir(exist_ok=True,parents=True)
src=Path(sys.argv[1]).resolve()
base='base' in sys.argv[3:]
bundle=next((arg.removeprefix('bundle=') for arg in sys.argv[3:] if arg.startswith('bundle=')),None)
assert not bundle or not base
origin='http://localhost'
path='/dev/treasure-rail/'
old='asobiroom.dev.treasure-rail.v1'
diary='asobiroom:next:v1:treasure-rail'
sizes=[(1366,768),(390,844),(320,568),(568,320),(1440,900),(1920,1080),
       (375,667),(393,852),(430,932),(667,375),(844,390),(852,393),
       (932,430),(768,1024),(1024,768)]
def assets():
    def entry(p,v):
        return (v,mimetypes.guess_type(str(p))[0] or 'application/octet-stream')
    text=json.loads(subprocess.check_output(['node',str(folder/'asset-test.mjs'),str(src),'base' if base or bundle else 'next']))
    if bundle:
        candidate=json.loads(Path(bundle).read_text())
        delta={k[5:]:v for k,v in candidate.items() if k.startswith('next/treasure-rail/')}
        assert len(delta)==30 and len(set(delta)&set(text))==8
        text.update(delta)
        for k,v in candidate.items():
            if k.startswith('next/core/'):text['refresh/'+k]=v
        print('Integrated candidate',Path(bundle).parent.name,len(delta),'deltas on DEV 5e6b91e')
    files={'/dev/'+p:entry(p,v.encode()) for p,v in text.items()}
    for name in ('ride.mp3','win.mp3','logo.svg','tile.webp','OFL.txt'):
        files[path+name]=entry(name,(src/'treasure-rail'/name).read_bytes())
    for f in (src/'billiards/vendor').glob('three.*.min.js'):
        files[path+'vendor/'+f.name]=entry(f,f.read_bytes())
    files[path+'asobi-runtime.js']=entry('asobi-runtime.js',(src/'asobi-runtime.js').read_bytes())
    return files
files=assets()
def inject(name,needle,add):
    key=path+name
    source,kind=files[key]
    assert source.count(needle.encode())==1
    files[key]=(source.replace(needle.encode(),add.encode()),kind)
@contextmanager
def browser(gl=True):
    with sync_playwright() as playwright:
        expect.set_options(timeout=25000)
        b=playwright.chromium.launch(executable_path='/usr/bin/chromium',
            args=['--no-sandbox','--disable-dev-shm-usage','--enable-precise-memory-info',
                  '--enable-unsafe-swiftshader' if gl else '--disable-webgl'])
        try:yield b
        finally:b.close()
@contextmanager
def tab(b,size,go=True,real=False,motion=False,scale=1):
    w,h=size;mobile=min(w,h)<600
    ctx=b.new_context(viewport={'width':w,'height':h},locale='ja-JP',device_scale_factor=scale,
        reduced_motion='no-preference' if motion else 'reduce',has_touch=mobile,is_mobile=mobile,service_workers='block')
    errors=[];visits=[]
    def route(route):
        req=route.request
        u=urlsplit(req.url)
        if not req.url.startswith(origin+'/') or req.method!='GET':
            errors.append((req.method,u.hostname,u.path))
            return route.abort()
        key=u.path
        if key.endswith('/'):key+='index.html'
        if key not in files:
            errors.append(('missing',key))
            return route.abort()
        body,mime=files[key]
        visits.append((key,len(body)))
        return route.fulfill(body=body,content_type=mime,
            headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'})
    ctx.route('**/*',route)
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    p=ctx.new_page();p.rail_visits=visits;p.rail_errors=errors
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    p.set_default_timeout(30000)
    try:
        if go:visit(p,real)
        yield p
        assert not errors,errors
    except:
        print('FAILED',size,errors,flush=True)
        try:p.screenshot(path=out/('error-'+str(w)+'.png'),timeout=9500)
        except:pass
        raise
    finally:ctx.close()
def visit(p,real=False,fragment=''):
    p.goto(origin+path+('' if real else '?test=1')+fragment)
    p.wait_for_function("document.getElementById('loading').hidden",timeout=60000)
    p.evaluate('document.fonts.ready')
    if not real:p.wait_for_function('!!window.rail')
def step(p,ms=0,phase=None):
    state=p.evaluate('t=>rail.step(t)',ms)
    if phase:assert state['phase']==phase,state
    return state
def snap(p,key):
    p.evaluate('document.fonts.ready')
    p.wait_for_timeout(180)
    p.screenshot(path=out/(key+'.png'))
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
def click(p,sel):
    if p.evaluate('navigator.maxTouchPoints>0'):p.tap(sel)
    else:p.click(sel)
def put(p,key,data):
    p.evaluate('([k,v])=>localStorage.setItem(k,v)',[key,data])
def get(p,key):return p.evaluate('k=>localStorage.getItem(k)',key)
