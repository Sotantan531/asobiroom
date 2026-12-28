"""Run with Python Playwright, a local game tree and an isolated Miniflare.
The first two arguments are the matching DEV tests directory and output directory.
No production API, score or WebSocket requests are made.
"""
import sys,subprocess,re,os,tarfile
from pathlib import Path
from urllib.parse import urlsplit
from contextlib import contextmanager
root=Path(__file__).resolve().parents[2]
tests,out=map(lambda s:Path(s).resolve(),sys.argv[1:3])
jobs=sys.argv[3:]
sys.path.insert(0,str(tests))
sys.argv=[sys.argv[0],'','',str(out)]
from check import engine,screen,ready,automate
import match_test,preview_test
from room_test import action
out.mkdir(parents=True,exist_ok=True)

class Park:
    def __init__(self,browser,base):
        self.pages=[];self.errors=[];self.browser=browser;self.base=base
        self.home=base+'/homerun-impact.html'
    def route(self,r):
        url=urlsplit(r.request.url)
        if r.request.url.startswith(self.base+'/') and r.request.method=='GET':
            if url.path=='/homerun-impact.html':return r.continue_()
            f=(root/url.path.lstrip('/')).resolve()
            if f.is_file() and f.is_relative_to(root):
                return r.fulfill(path=f)
            self.errors.append(url.path)
            return r.abort()
        if r.request.url=='https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js':
            # Offline fixture, same release as the game. Omit NEXT_VENDOR to test the local fallback.
            if not os.environ.get('NEXT_VENDOR'):return r.abort()
            with tarfile.open(Path(os.environ['NEXT_VENDOR'])/'three-0.170.0.tgz') as archive:
                return r.fulfill(body=archive.extractfile('package/build/three.module.js').read(),
                    content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'})
        return r.fulfill(status=200,json={'ok':True,'rows':[],'rankings':[]},headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'})
    def page(self,size,url=None,flat=True,reduced=False,init='',**kwargs):
        w,h=size
        ctx=self.browser.new_context(locale='ja-JP',viewport={'width':w,'height':h},has_touch=min(w,h)<601,is_mobile=min(w,h)<601,service_workers='block',reduced_motion='reduce' if reduced else 'no-preference')
        ctx.route('**/*',self.route)
        ctx.route_web_socket(re.compile('^(?!'+re.escape(self.base.replace('http:','ws:')+'/rooms/')+')'),lambda w:(self.errors.append('unexpected WS'),w.close()))
        ctx.add_init_script("""window.WebSocket=class extends WebSocket{
          constructor(url,...rest){super(String(url).replace('wss://asobiroom-baseball.aza106302.workers.dev','ws://'+location.host),...rest)}
        };
        window.addEventListener('DOMContentLoaded',async()=>{window.AsobiNext=(await import('/homerun/online/client.js?v=stadium1228a')).duels});""")
        if init:ctx.add_init_script(init)
        if flat:ctx.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:get.call(this,type,...args)};""")
        p=ctx.new_page()
        self.pages.append(p)
        p.on('pageerror',lambda e:(self.errors.append(str(e)),print('pageerror',str(e))))
        p.on('console',lambda m: print(m.type,m.text[:180]) if m.type=='error' and not 'ERR_FAILED' in m.text else None)
        p.set_default_timeout(40000)
        p.goto(url or self.home,wait_until='domcontentloaded')
        return p

@contextmanager
def room(browser,data):
    hub=Park(browser,data)
    try:
        yield hub
        assert not hub.errors,hub.errors
    except BaseException:
        for n,p in enumerate(hub.pages):
            print('failure',n,hub.errors,p.inner_text('#stage')[:300])
            screen(p,'fault'+str(n))
        raise
    finally:
        for p in hub.pages:p.context.close()

@contextmanager
def client(browser,data,size,**kwargs):
    with room(browser,data) as hub:
        yield hub.page(size,**kwargs)

def audio(browser,data):
    init="""window.played=[];window.activeBeds=new Set();
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      let d=this.buffer?.duration;
      if(d)played.push([+d.toFixed(2),this.loop,this.context.currentTime]);
      if(this.loop){activeBeds.add(this);this.addEventListener('ended',()=>activeBeds.delete(this))}
      return start.apply(this,args);
    };
    window.peak=0;
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination){
        let meter=this.context.createAnalyser();connect.call(this,meter);
        let wave=new Float32Array(meter.fftSize);
        setInterval(()=>{meter.getFloatTimeDomainData(wave);peak=Math.max(peak,...wave)},30)
      }return connect.call(this,dest,...args)
    };"""
    with client(browser,data,(390,844),flat=True,init=init) as p:
        ready(p)
        assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('.mp3'))")
        p.tap('#start');automate(p,aim=.32)
        p.wait_for_function("activeBeds.size===2")
        p.wait_for_function("played.some(v=>Math.abs(v[0]-.43)<.03)",timeout=50000)
        p.wait_for_function("played.some(v=>Math.abs(v[0]-4.65)<.04)",timeout=55000)
        screen(p,'contact')
        p.wait_for_function("document.querySelector('#popup').textContent.includes('HOMERUN')",timeout=110000)
        p.wait_for_timeout(370)
        screen(p,'home-run')
        print('playback',p.evaluate('played.slice(-16)'),p.evaluate('peak'))
        assert .002<p.evaluate('peak')<1.01
        p.evaluate("document.querySelector('#sound').click()")
        p.wait_for_function("activeBeds.size===0")
        p.evaluate("document.querySelector('#sound').click()")
        p.wait_for_function("activeBeds.size===2")
        p.evaluate("document.querySelector('#music').click()")
        p.wait_for_function("activeBeds.size===1")
        p.evaluate("document.querySelector('#music').click()")
        p.wait_for_function("activeBeds.size===2")
        p.keyboard.press('p')
        p.wait_for_function("activeBeds.size===2&&[...activeBeds].every(node=>node.context.state==='suspended')")
        p.keyboard.press('p')
        p.wait_for_function("activeBeds.size===2&&[...activeBeds].every(node=>node.context.state==='running')")
        p.evaluate("document.querySelector('#pause').click()")
        p.wait_for_function("activeBeds.size===0")
        p.click('#resume')
        p.wait_for_function("activeBeds.size===2")
        print('Music, effects, pause and mute OK')

def saved(browser,data):
    init="""if(!sessionStorage.seeded){
      localStorage.setItem("asobiroom-impact-best-v2",JSON.stringify({score:8732,hrs:9}));
      localStorage.setItem("asobiroom-impact-settings",JSON.stringify({muted:true,music:false,volume:.35}));
      localStorage.setItem("asobiroom.catalog.favorites.v1",JSON.stringify(['homerun-impact','yacht']));
      sessionStorage.seeded='1';
    }"""
    with client(browser,data,(375,667),flat=True,reduced=True,init=init) as p:
        ready(p)
        def check():
            assert '8,732' in p.inner_text('#best')
            assert p.get_attribute('#favorite','aria-pressed')=='true'
            assert p.evaluate("JSON.parse(localStorage.getItem('asobiroom.catalog.favorites.v1')).includes('yacht')")
            assert not p.is_checked('#music') and p.input_value('#volume')=='35'
            assert p.is_checked('#gentle')
        check()
        p.select_option('#mode','practice')
        p.tap('#start')
        p.wait_for_selector('#stage[data-phase="pitch"]')
        assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('.mp3'))")
        p.reload(wait_until='domcontentloaded')
        ready(p)
        check()
        print('Legacy best, favorites, muted practice, reduce motion and reload OK')

def pair(browser,data):
    with room(browser,data) as hub:
        for i in range(2):
            p=hub.page((390,844))
            match_test.enter(p);p.click('#dmOnline');action(p,'ランダム対戦').click()
        for p in hub.pages:action(p,'準備完了').click()
        a,b=hub.pages
        action(a,'対戦開始').click()
        b.wait_for_selector('#dmThrow')
        print('Random match OK')

if __name__=='__main__':
    match_test.client=preview_test.client=client
    match_test.room=preview_test.room=room
    proc=subprocess.Popen(['node','ops/baseball/local.mjs'],cwd=root,stdout=subprocess.PIPE,text=True)
    try:
        base=proc.stdout.readline().strip()
        assert base.startswith('http://127.0.0.1:'),base
        with engine() as browser:
            for job in jobs:
                print('START',job)
                {'lamps':lambda b,d:match_test.network(b,d,lamps=True),'restore':match_test.network,
                 'pair':pair,'saved':saved,'audio':audio,'contact':match_test.contact_game,'layouts':match_test.layouts,
                 'play':preview_test.contest,'cpu':match_test.cpu,'gpu':preview_test.graphics,
                 'force':match_test.runthrough,'dive':match_test.dive,'aim':preview_test.accuracy}[job](browser,base)
                print('PASS',job)
    finally:
        proc.terminate();proc.wait(timeout=10)
