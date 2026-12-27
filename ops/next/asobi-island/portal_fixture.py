"""Only load the locally built island. No real login cookies or external I/O."""
from pathlib import Path
from contextlib import contextmanager
import os,re,subprocess,sys,time

out=Path(sys.argv[1]).resolve()
out.mkdir(parents=True,exist_ok=True)
steps=set(sys.argv[2:])
key='asobiroom.island.dev.v1.'
mount='/dev/asobi-island/'
assert Path('ops/local-preview.mjs').is_file()
assert Path('dist-dev/index.html').is_file()
@contextmanager
def portal():
    port=subprocess.Popen(['node','ops/local-preview.mjs'],env={**os.environ,'PORT':'0'},
                          stdout=subprocess.PIPE,text=True)
    try:
        message=port.stdout.readline().strip()
        match=re.fullmatch(r'Local workerd test server ([0-9]+) /dev/asobi-island/',message)
        assert match,message
        yield 'http://127.0.0.1:'+match.group(1)
    finally:
        port.terminate()
        port.wait(timeout=30)

def wait(p,predicate,limit=140):
    # Respect the preview worker's script-src CSP. Playwright's own
    # wait_for_function evaluates its string in the page.
    end=time.monotonic()+limit
    while time.monotonic()<end:
        if p.evaluate(predicate):return
        p.wait_for_timeout(80)
    if p.evaluate("window.island?.page==='room'"):
        raise AssertionError((predicate,'Waiting for a local room'))
    raise AssertionError((predicate,p.locator('body').inner_text()[:330]))
def begin(browser,root,w=1366,h=768,phone=False,quality=1,query='?lab&still',gate=False):
    errors=[]
    context=browser.new_context(viewport={'width':w,'height':h},locale='ja-JP',has_touch=phone,
                                is_mobile=phone,service_workers='block',device_scale_factor=1)
    def hold(route):
        if not route.request.url.startswith((root+'/', 'blob:', 'data:')):
            errors.append(('external',route.request.url[:160]))
            return route.abort()
        return route.continue_()
    context.route('**/*',hold)
    ws='ws'+root[4:]+mount+'online/'
    context.route_web_socket(re.compile('^(?!'+re.escape(ws)+')'),lambda socket:socket.close())
    page=context.new_page()
    page.on('pageerror',lambda e:(errors.append(str(e)),print(e.stack,flush=True)))
    page.on('console',lambda m:errors.append(m.text[:310]) if m.type=='error' else None)
    page.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    page.set_default_timeout(140_000)
    page.add_init_script("""{
      const key='asobiroom.island.dev.v1.settings';
      if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify({quality:%d,environment:0}));
    }"""%quality)
    if gate:
        page.goto(root+mount)
        assert not page.locator('canvas').count() and '開発者専用ログイン' in page.locator('body').inner_text()
    assert context.request.post(root+'/fixture-login').status==204
    start=time.monotonic()
    response=page.goto(root+mount+query,wait_until='domcontentloaded')
    assert response.headers['x-asobiroom-preview']=='b1'*20
    assert 'noindex' in response.headers['x-robots-tag']
    assert 'no-store' in response.headers['cache-control']
    if 'lab' in query:
        wait(page,"window.island?.ready&&island.boot.hidden")
    else:
        wait(page,"document.getElementById('boot')?.hidden&&!!document.querySelector('[data-cmd=menu]')")
    elapsed=time.monotonic()-start
    if errors:raise AssertionError(errors)
    return page,errors,elapsed

def press(p,cmd):
    b=p.locator('[data-cmd="'+cmd+'"]:visible').first
    if p.evaluate('navigator.maxTouchPoints>0'):b.tap()
    else:b.click()
def shot(p,name):
    p.screenshot(path=out/(name+'.png'),timeout=180000,animations='disabled')
def draw(p,delta=0):
    p.evaluate("""d=>{if(d){island.time+=d;island.advance(d);}island.render(d);}""",delta)
def storage(p,item):
    return p.evaluate('k=>localStorage.getItem(k)',key+item)
def check(p,err):
    assert not err,err
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')

def measure(p,n=12):
    # Force a single-pixel readback so this is a synchronous frame cost, not
    # the OS scheduler's delay between JavaScript animation callbacks.
    return p.evaluate("""n=>{
      const gl=island.host.renderer.getContext(),pixel=new Uint8Array(4),times=[];
      for(let i=0;i<n+2;i++){
        const t0=performance.now();
        island.time+=1/60;
        island.render(1/60);
        gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        if(i>1)times.push(+(performance.now()-t0).toFixed(2));
      }
      times.sort((a,b)=>a-b);
      const s=island.host.stats();
      return {median:times[Math.floor(n/2)],max:times[n-1],times,calls:s.calls,triangles:s.triangles,
        memory:s.memory,quality:s.quality,size:s.size,programs:s.programs,
        heap:performance.memory?.usedJSHeapSize||null};
    }""",n)
def initial(p):
    return p.evaluate("""()=>{
      const resources=[...performance.getEntriesByType('resource'),...performance.getEntriesByType('navigation')];
      const sum=key=>resources.reduce((n,v)=>n+v[key],0);
      return {requests:resources.length,decoded:sum('decodedBodySize'),transfer:sum('transferSize'),
        post:resources.filter(e=>/\\/assets\\/(?:office|camps|island-post)[-.]/.test(e.name)).length};
    }""")

def delivery(p,cmd):
    press(p,'delivery:'+cmd)
def enter(p):
    press(p,'menu')
    press(p,'postal')
    wait(p,"island.page==='postal'&&island.postal?.page==='desk'")
def observe(p,name):
    draw(p,.013)
    shot(p,name)
    report=p.evaluate("""()=>{
      const stats=island.host.stats();
      const q=document.querySelector('.post-page');
      return {calls:stats.calls,tris:stats.triangles,geometry:stats.memory.geometries,
        scroll:q?[q.clientWidth-q.scrollWidth,q.clientHeight-q.scrollHeight]:null};
    }""")
    print(name,report,flush=True)

def jump(p,cmd):
    p.evaluate("cmd=>island.command(cmd.startsWith('!')?cmd.slice(1):'delivery:'+cmd)",cmd)

def advance(p,n=10):
    p.evaluate("""n=>{for(let i=0;i<n;i++){island.time+=1/60;island.advance(1/60)}}""",n)


def run_cases(cases):
    from playwright.sync_api import sync_playwright
    selected=steps or set(cases)
    assert selected<=set(cases),selected-set(cases)
    with portal() as root,sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=[
          '--disable-background-networking','--disable-dev-shm-usage','--enable-unsafe-swiftshader',
          '--use-gl=angle','--use-angle=swiftshader'])
        try:
            for name,case in cases.items():
                if name not in selected:continue
                print('START',name,flush=True)
                case(browser,root)
                print('PASS',name,flush=True)
        finally:browser.close()
