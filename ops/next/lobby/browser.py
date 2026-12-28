"""Transient, authenticated DEV-shaped files on loopback, no external HTTP.
Run from repository root with NODE_PATH pointing at local Miniflare modules.
"""
import base64
import contextlib
import gzip
import json
import mimetypes
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[3]
SITE=Path(__file__).resolve().parent
GP='/dev/platform/grand-prix/'
PREFIX='/dev/refresh/'
CHILDREN={PREFIX+row for row in ['reversi/index.html','shogi/index.html','dobon-quiz/index.html','choice-ten/play.html',
    'next/five-bomber/index.html',*['labs/'+g+'/index.html' for g in ('trick-shot-room','chess','go','gomoku','connect-four',
    'cube-four','backgammon','checkers','diamond-game','marble-push','labyrinth-duel','kingdom-wars','gravity-balance','balance-tower')]]}
assert len(CHILDREN)==19
PIN='7054'
KEY='asobiroom.gp.lobby.history.v1'
SIZES=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768),(320,568),
       (375,667),(390,844),(393,852),(430,932),(568,320),(667,375),(844,390),(852,393),(932,430)]
# Observe the real public protocol and events, never read the private
# resume token, alter the initial seed or inject a score.
OBSERVER=r"""
(()=>{
  const Native=window.WebSocket;
  const state=window.probe={members:[],results:[],gp:[],sockets:0,commands:[]};
  if(window===top){
    document.addEventListener('asobi-lobby-members',e=>state.members.push(e.detail));
    document.addEventListener('asobi-lobby-result',e=>state.results.push(e.detail));
    document.addEventListener('asobi-grand-prix',e=>state.gp.push(e.detail));
  }
  window.WebSocket=class Local extends Native{
    constructor(url,...args){
      if(window!==top||!String(url).startsWith('ws://127.0.0.1:'))throw Error('Forbidden socket');
      super(url,...args);
      state.sockets++;
      this.addEventListener('message',e=>{
        const m=JSON.parse(e.data);
        if(m.type==='state'){
          const {table,arena,recent,selection}=m.hall||{};
          state.table=table?.state.match;
          state.mode=selection?.key;
          state.arena=arena;
          state.current=recent?.[0]?.id;
          state.round=m.game?.round;
          state.host=m.host===m.you;
        }
        if(m.type==='error'||m.type==='declined')state.error=m.message||m.text;
      });
      state.disconnect=()=>this.close();
    }
    send(v){
      const command=JSON.parse(v);
      state.commands.push(command.op||command.type);
      if(state.cut===command.op&&state.cut){
        state.cut=null;
        this.close();
        return;
      }
      super.send(v);
    }
  }
})();
"""

def archive(preview,patch,features):
    table=json.loads(Path(preview).read_text().splitlines()[1][12:-1])
    files={'/dev/platform'+k:(gzip.decompress(base64.b64decode(v[1])),v[0]) for k,v in table.items() if not k.startswith('/assets/')}
    data=json.JSONDecoder().raw_decode(Path(features).read_text().split('const assets=',1)[1])[0]
    for key,(mime,raw) in data.items():
        files['/dev/platform/features/'+key.lstrip('/')]=(gzip.decompress(base64.b64decode(raw)),mime)
    files[PREFIX+'icon-192.png']=((ROOT/'icon-192.png').read_bytes(),'image/png')
    source=json.loads(Path(patch).read_text())
    for k,v in source.items():
        mime=mimetypes.guess_type(k)[0] or 'application/octet-stream'
        if k.endswith(('.js','.mjs')):mime='text/javascript'
        if isinstance(v,dict):body=bytes(v['data'])
        elif k.endswith(('.png','.mp3','.webp')):body=base64.b64decode(v)
        else:body=v.encode()
        key='/dev/platform/'+k.removeprefix('next/grand-prix/') if k.startswith('next/grand-prix/') else PREFIX+k
        if k in ['next/awards/dev-player.js','next/awards/room-link.js']:files['/dev/platform/features/'+k.split('/')[-1]]=(body,mime)
        files[key]=(body,mime)
    return files

@contextlib.contextmanager
def host(refresh,candidate):
    process=subprocess.Popen(['node',str(SITE/'local.mjs'),str(refresh),str(candidate)],stdout=subprocess.PIPE,text=True)
    try:
        while True:
            url=process.stdout.readline().strip()
            if not url and process.poll() is not None:raise RuntimeError('workerd startup failed')
            if re.fullmatch(r'http://127\.0\.0\.1:[0-9]+',url):break
        yield url
    finally:
        process.terminate()
        try:process.wait(timeout=10)
        except subprocess.TimeoutExpired:process.kill();process.wait()

def guards(path,embedded):
    origin="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';"
    csp=origin+" img-src 'self' data: blob:; media-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' ws://127.0.0.1:*; object-src 'none'; base-uri 'self'; frame-ancestors "
    gp=path.startswith('/dev/platform/') and not path.startswith('/dev/platform/features/')
    game=embedded and path in CHILDREN or gp
    return {'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow',
            'X-Frame-Options':'SAMEORIGIN' if game else 'DENY',
            'Content-Security-Policy':csp+("'self'" if game else "'none'")}

def errors(page):
    return page.evaluate("""()=>{
      const bad=[];
      if(document.documentElement.scrollWidth>innerWidth+1)bad.push('width');
      for(const n of document.querySelectorAll('button, summary, .gp-air>header, .gs-card, .gs-intro, .gs-history, .gs-rail')){
        if(n.closest('[inert]'))continue;
        const {x,width}=n.getBoundingClientRect();
        if(!width)continue;
        if(x<-.6||x+width>innerWidth+.6||n.scrollWidth>n.clientWidth+2)
          bad.push([n.id||n.textContent.slice(0,25),x,width,n.scrollWidth,n.clientWidth]);
      }
      return bad;
    }""")

def snap(p,title,full=False):
    p.wait_for_timeout(125)
    issues=errors(p)
    name=title+'-'+str(p.viewport_size['width'])
    if p.qaOut:p.screenshot(path=p.qaOut/(name+'.png'),full_page=full)
    assert not issues,(title,issues)

def matrix(p,label):
    prior=p.viewport_size
    for w,h in SIZES:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(85)
        issues=errors(p)
        if issues or w in [320,390,1366,768,568]:snap(p,label)
        assert not issues,(w,h,issues)
    p.set_viewport_size(prior)
    print('PASS layout',label,len(SIZES))

def tap(p,q):
    node=p.locator(q) if isinstance(q,str) else q
    (node.tap if p.qaTouch else node.click)()

def by(p,name):
    dlg=p.locator('dialog.gp-switch[open]').last
    return (dlg if dlg.count() else p).get_by_role('button',name=name,exact=True).first

class Group:
    def __init__(self,origin,browser,files,out):
        self.origin,self.browser,self.files,self.out=origin,browser,files,out
        self.pages=[];self.calls=[];self.errors=[];self.streams=[]
        self.count=0
    def serve(self,r):
        req=r.request
        u=urlsplit(req.url)
        path=u.path
        if req.url==self.origin+GP and req.method=='GET':return r.continue_()
        if path.endswith('/'):path+='index.html'
        if req.url.startswith(self.origin+'/') and req.method=='GET' and path in self.files:
            body,mime=self.files[path]
            if (mime.startswith('text/') or mime=='application/javascript') and 'charset' not in mime:
                mime+=';charset=utf-8'
            self.calls.append(path)
            return r.fulfill(body=body,content_type=mime,headers=guards(path,u.query=='gpview=1'))
        self.errors.append(('HTTP',req.method,u.hostname,path))
        r.abort()
    def open(self,w=1366,h=768,code=None,dark=False):
        touch=min(w,h)<600
        context=self.browser.new_context(viewport={'width':w,'height':h},locale='ja-JP',
            reduced_motion='reduce',has_touch=touch,is_mobile=touch,service_workers='block',
            color_scheme='dark' if dark else 'light')
        context.route('**/*',self.serve)
        allowed=self.origin.replace('http:','ws:')+GP+'rooms/'
        def deny(ws):
            self.errors.append(('WS',urlsplit(ws.url).path))
            ws.close()
        context.route_web_socket(re.compile('^(?!'+re.escape(allowed)+'(?:[0-9]{6}|new)$).*'),deny)
        p=context.new_page()
        p.qaTouch=touch;p.qaOut=self.out
        self.pages.append(p)
        index=len(self.pages)
        p.set_default_timeout(26000)
        p.on('pageerror',lambda err:self.errors.append((index,str(err))))
        p.on('websocket',lambda ws:self.streams.append(urlsplit(ws.url).path))
        p.on('console',lambda m:self.errors.append((index,m.text[:260])) if m.type=='error' else None)
        p.on('dialog',lambda dialog:dialog.accept())
        p.add_init_script(OBSERVER)
        p.goto(self.origin+GP+('#'+code if code else ''))
        if not code:
            tap(p,'#room-entry')
            assert p.evaluate('probe.sockets')==0
        expect(p.locator('#pin')).to_be_visible()
        if not code:assert not any('/covers/' in x for x in self.calls)
        return p
    def create(self,key,size=2,w=1366,h=768,layout=False,dark=False):
        a=self.open(w,h,dark=dark)
        if layout:matrix(a,'entry')
        a.select_option('#capacity',str(size))
        a.select_option('#opening',key)
        a.fill('#pin',PIN)
        tap(a,'#openRoom')
        expect(a.locator('#netReady')).to_be_visible()
        a.wait_for_function('key=>probe.mode===key',arg=key)
        self.code=a.url.split('#')[-1]
        assert self.code.isdigit() and len(self.code)==6
        return a
    def join(self,w=390,h=844,watch=False,dark=True):
        b=self.open(w,h,self.code,dark)
        if watch:b.check('#watchRoom')
        b.fill('#pin',PIN)
        tap(b,'#joinRoom')
        expect(b.locator('.member[data-self=true],.gp-air').last).to_be_visible()
        return b
    def start(self,host,crew,flight=True):
        for p in crew:tap(p,'#netReady')
        expect(host.locator('#netOpen')).to_be_enabled()
        tap(host,'#netOpen')
        if flight:
            for p in self.pages:expect(p.locator('.gp-air')).to_be_visible()
    def close(self):
        for p in self.pages:
            if not p.is_closed():p.context.close()
        print('HTTP',len(self.calls),'WS',len(self.streams),'errors',self.errors[:6])
        assert not self.errors,self.errors
    def debug(self):
        for i,p in enumerate(self.pages):
            with contextlib.suppress(Exception):
                text=p.evaluate("""()=>[probe.commands.slice(-6),probe.mode,probe.error,
                  [probe.table?.index,probe.arena?.status,probe.arena?.steps],
                  document.querySelector('.gp-air')?.innerText.slice(0,280)]""")
                print('Page',i,text)
                if self.out:p.screenshot(path=self.out/('stop-'+str(i)+'.png'),timeout=5000)
    def end(self,p):
        if p.locator('.gp-air').count() and not p.locator('.gp-switch[open]').count():tap(p,'#gsMenu')
        tap(p,by(p,'解散'))
        expect(p.locator('#pin')).to_be_visible()

def selected(p,category,key):
    tap(p,'[data-category="'+category+'"]')
    tap(p,'[data-offer="'+key+'"]')
    tap(p,'#gsConfirm')
    p.wait_for_function('k=>probe.mode===k',arg=key)

def game(p):
    node=p.locator('.gs-viewport iframe')
    expect(node).to_be_visible(timeout=30000)
    element=node.element_handle()
    try:frame=element.content_frame()
    finally:element.dispose()
    assert frame
    return frame

def play_reversi(p):
    frame=game(p)
    frame.locator('#scene').wait_for()
    x,y=frame.evaluate("""async()=>{
      const {projection,spot}=await import('/dev/refresh/reversi/motion.js?v=20261220');
      const b=document.querySelector('#scene').getBoundingClientRect();
      const v=projection(b.width,b.height,1.224,0);
      const [x,y]=v.xy(...spot(19));
      return [x+b.x,y+b.y];
    }""")
    box=p.locator('.gs-viewport iframe').bounding_box()
    p.wait_for_timeout(460)
    (p.touchscreen.tap if p.qaTouch else p.mouse.click)(x+box['x'],y+box['y'])
    expect(frame.locator('#capture')).to_contain_text('枚返し')
    assert p.evaluate('probe.table?.index===1')

def draw(a,b):
    tap(a,'#gsMenu')
    tap(a,by(a,'引き分けを提案'))
    expect(b.locator('#gsMenu')).to_have_text('返事')
    tap(b,'#gsMenu')
    tap(b,by(b,'引き分けに同意'))
    expect(a.locator('#gsMenu')).to_have_text('結果')
    expect(b.locator('#gsMenu')).to_have_text('結果')

def validate(p,total):
    original=p.evaluate("""()=>({receipts:probe.results,member:probe.members.at(-1),gp:probe.gp,
      history:JSON.parse(localStorage.getItem('asobiroom.gp.lobby.history.v1'))?.records||[]})""")
    assert len(original['history'])==total,original
    assert len({e['id'] for e in original['receipts']})==len(original['receipts'])
    for item in original['receipts']:
        assert set(item)=={'v','id','party','kind','games','self','players','complete'}
        assert all(set(e)=={'slot','rank','score','team'} for e in item['players'])
    for item in original['history']:assert set(item)=={'games','kind','id','complete','rank','at','team','count','score'}
    assert set(original['member'])=={'party','self','host','code','slots','v'}
    return original

def table(t,full=False):
    a=t.create('reversi',layout=full)
    b=t.join()
    if full:
        matrix(a,'before')
        tap(a,'#gsPick')
        matrix(a,'gallery')
        tap(a,'.gp-switch .gs-head button')
    snap(a,'reversi-entry');snap(b,'reversi-entry',True)
    t.start(a,[a,b])
    for p in [a,b]:game(p)
    snap(a,'reversi');snap(b,'reversi')
    play_reversi(a)
    b.reload()
    game(b)
    b.wait_for_function('probe.table?.index===1')
    snap(b,'rejoin-disc')
    draw(a,b)
    assert len(t.streams)==3
    for p in [a,b]:
        result=validate(p,1)
        assert result['receipts'][0]['complete']
    tap(b,'#gsMenu')
    tap(b,'.gp-switch[open] .gs-totals summary')
    expect(b.locator('.gp-switch[open] .gs-totals li strong')).to_have_text(['88 pt','88 pt'])
    snap(b,'draw')
    tap(b,'.gp-switch .gs-head button')
    tap(a,'#gsNext')
    selected(a,'table','chess')
    expect(a.locator('#netReady')).to_be_visible()
    assert not a.locator('iframe').count()
    t.start(a,[a,b])
    for p in [a,b]:game(p)
    snap(b,'chess')
    t.end(a)
    print('PASS table to table with real Reversi input and resume.')

@contextlib.contextmanager
def run(args,gl=False):
    refresh,patch,preview,features,out=args[:5]
    root=Path(out)
    root.mkdir(parents=True,exist_ok=True)
    files=archive(preview,patch,features)
    expect.set_options(timeout=26000)
    with host(refresh,patch) as server,sync_playwright() as play:
        browser=play.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage',
                '--enable-unsafe-swiftshader' if gl else '--disable-webgl'])
        t=Group(server,browser,files,root)
        try:yield t
        except BaseException:t.debug();raise
        finally:
            try:t.close()
            finally:browser.close()

if __name__=='__main__':
    with run(sys.argv[1:],gl=True) as t:table(t,'matrix' in sys.argv)
