"""Private isolated browser harness. Only loopback documents and local test
service endpoints are reachable. No public traffic and no production data.
"""
import base64
import gzip
import json
import mimetypes
import os
import re
import subprocess
import sys
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

phones = [(320,568),(375,667),(390,844),(393,852),(430,932)]
matrix = [(1920,1080),(1440,900),(1366,768)] + phones + [(h,w) for w,h in phones] + [(768,1024),(1024,768)]

class Trial:
    def __init__(self, browser, origin, inputs):
        self.browser = browser
        self.origin = origin
        self.files = json.loads(Path(inputs[0]).read_text())
        self.features = json.loads(Path(inputs[1]).read_text().splitlines()[1][13:-1])
        self.output = Path(inputs[2]).resolve()
        self.output.mkdir(exist_ok=True,parents=True)
        self.errors = []
        self.visits = []
        self.custom = {}

    def route(self, r):
        path = urlsplit(r.request.url).path
        self.visits.append(path)
        if r.request.url.startswith(self.origin+'/'):
            if path in self.custom:
                body, mime = self.custom[path]
                return r.fulfill(body=body,content_type=mime)
            if path=='/dev/platform/next/league':
                return r.continue_()
            if path.startswith('/dev/refresh/'):
                p=path.removeprefix('/dev/refresh/')
                if p.endswith('/'):p+='index.html'
                if p in self.files:
                    if r.request.resource_type=='document' and (path.endswith('/') or path.endswith('.html')) and self.origin.startswith('http://127.0.0.1:') and p in ('bowling/index.html','darts/index.html','crystal-pop/index.html','billiards/index.html','hanger-toss/index.html','homerun-impact.html','gunman.html','gravity-crash/index.html','new-year-jump/index.html','otoshidama-gacha/index.html','labs/sky-stack/index.html','labs/croon/index.html','labs/trick-shot-room/index.html','next/five-bomber/index.html','next/gymkhana/index.html','labs/steel-ball/index.html','labs/medal-pusher/index.html','choice-ten/play.html','dobon-quiz/index.html'):
                        return r.continue_()
                    mime=mimetypes.guess_type(p)[0] or 'text/plain'
                    content=self.files[p]
                    if isinstance(content,dict) and content.get('type')=='Buffer':content=bytes(content['data'])
                    elif p.endswith(('.webp','.png','.mp3','.woff2','.jpg','.ogg','.glb','.webm')):content=base64.b64decode(content)
                    else:mime+='; charset=utf-8'
                    return r.fulfill(body=content,content_type=mime)
                if p.endswith(('.png','.webp','.svg','.jpg','.mp3','.woff2','.glb')):
                    asset=Path(p).resolve()
                    if asset.is_relative_to(Path.cwd()) and asset.is_file():return r.fulfill(path=asset)
            k=path.removeprefix('/dev/platform/features')
            if k in self.features:
                mime,data=self.features[k]
                return r.fulfill(body=gzip.decompress(base64.b64decode(data)),content_type=mime)
        if urlsplit(r.request.url).hostname in ('cdn.jsdelivr.net','fonts.gstatic.com','fonts.googleapis.com'):
            return r.abort()
        print('missing',path)
        self.errors.append(path)
        return r.abort()

    def page(self,w=1366,h=768,reduce=True,init=None,touch=None):
        if touch is None:touch=max(w,h)<=1024
        opts={'viewport':{'width':w,'height':h},'has_touch':touch,
            'locale':'ja-JP','service_workers':'block','reduced_motion':'reduce' if reduce else 'no-preference'}
        if self.browser.browser_type.name!='firefox':opts['is_mobile']=touch
        c=self.browser.new_context(**opts)
        c.route('**/*',self.route)
        c.route_web_socket(re.compile('^(?!'+re.escape(self.origin.replace('http:','ws:')+'/dev/platform/next/rooms/')+')'),lambda ws:ws.close())
        if init:c.add_init_script(init)
        p=c.new_page()
        p.set_default_timeout(13000)
        p.on('pageerror',lambda e:(print('error',str(e),str(e.stack)[:390]),self.errors.append(str(e))))
        p.on('console',lambda msg:print('console',msg.text[:180]) if msg.type=='error' else None)
        p.on('response',lambda res:self.errors.append([res.status,res.url[:125]]) if res.status>=400 else None)
        return p

    def snap(self,p,name,check=True):
        p.screenshot(path=str(self.output/(name+'.png')))
        if check:assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),name

    def launch(self,path,**opts):
        p=self.page(**opts)
        p.goto(self.origin+path,wait_until='domcontentloaded')
        return p

    def shutdown(self):
        for i,c in enumerate(self.browser.contexts):
            for j,p in enumerate(c.pages):
                try:self.snap(p,'failure-'+str(i)+'-'+str(j),False)
                except Exception:pass

@contextmanager
def run(arena=False,webgl=False):
    inputs=sys.argv[1:4]
    server=None
    origin='https://asobiroom-dev.aza106302.workers.dev'
    if arena:
        server=subprocess.Popen(['node','ops/next/arena/local.mjs','0',inputs[0]],stdout=subprocess.PIPE,text=True)
    try:
        if arena:
            origin=server.stdout.readline().strip()
            assert origin.startswith('http://127.0.0.1:')
        with sync_playwright() as pw:
            kind=os.environ.get('NEXT_BROWSER','chromium')
            engine=getattr(pw,kind)
            settings={}
            if kind=='chromium':
                settings['executable_path']='/usr/bin/chromium'
                settings['args']=['--disable-dev-shm-usage','--disable-background-networking']+(
                    ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if webgl else ['--disable-webgl'])
            browser=engine.launch(**settings)
            t=Trial(browser,origin,inputs)
            try:
                yield t
                assert not t.errors,t.errors
            except Exception:
                t.shutdown()
                raise
            finally:browser.close()
    finally:
        if server:
            server.terminate()
            server.wait(timeout=10)
