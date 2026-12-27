"""Isolated loopback for local AsobiNext room tests. No persistent bindings."""
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit
import json
import mimetypes
import os
import re
import subprocess
import tempfile

ROOT=Path(__file__).resolve().parents[3]

def action(page,name):
    return page.locator('[data-next-modal]').get_by_role('button',name=name,exact=True)

class LocalRoom:
    def __init__(self,browser,game,origin,assets):
        self.browser=browser
        self.files,self.features=assets
        self.base=origin
        self.game_path='/dev/refresh/'+game+'/'
        self.home=origin+self.game_path
        self.failures=[]
        self.pages=[]

    def serve(self,r):
        req=r.request
        url=urlsplit(req.url)
        if req.url.startswith(self.base+'/'):
            if url.path in (self.game_path,'/dev/platform/next/league'):
                return r.continue_()
            if url.path.startswith('/dev/refresh/'):
                f=url.path.removeprefix('/dev/refresh/')
                if f in self.files:
                    mime=mimetypes.guess_type(f)[0] or 'text/plain'
                    return r.fulfill(body=self.files[f],content_type=mime+';charset=utf-8')
                file=(ROOT/f).resolve()
                if file.is_relative_to(ROOT) and file.is_file() and file.suffix in ('.mp3','.png','.webp','.svg'):
                    return r.fulfill(path=file)
            if url.path.startswith('/dev/platform/features/'):
                f=url.path.removeprefix('/dev/platform/features/')
                if f in self.features:
                    mime,data=self.features[f]
                    return r.fulfill(body=data,content_type=mime)
        self.failures.append((url.hostname,url.path))
        return r.abort()

    def page(self,size=(1366,768),url=None,flat=True):
        width,height=size
        c=self.browser.new_context(viewport={'width':width,'height':height},locale='ja-JP',
            reduced_motion='reduce',is_mobile=width<600,has_touch=width<600,service_workers='block')
        c.route('**/*',self.serve)
        allowed=re.escape(self.base.replace('http:','ws:')+'/dev/platform/next/rooms/')
        c.route_web_socket(re.compile('^(?!'+allowed+')'),lambda w:(self.failures.append('unexpected socket'),w.close()))
        if flat:
            c.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
              HTMLCanvasElement.prototype.getContext=function(type,...rest) {
                return type.includes('webgl')?null:get.call(this,type,...rest);
              }""")
        p=c.new_page()
        self.pages.append(p)
        p.on('pageerror',lambda err:self.failures.append(str(err)))
        p.set_default_timeout(30000)
        p.goto(url or self.home,wait_until='domcontentloaded')
        return p

@contextmanager
def local_room(browser,game,assets,capture):
    key=game+'/index.html'
    with tempfile.TemporaryDirectory() as work:
        fixture=Path(work,'client.json')
        fixture.write_text(json.dumps({key:assets[0][key]}))
        process=subprocess.Popen(['node','ops/next/arena/local.mjs','0',str(fixture)],cwd=ROOT,
            env={**os.environ,'WRANGLER_SEND_METRICS':'false'},stdout=subprocess.PIPE,text=True)
        try:
            origin=process.stdout.readline().strip()
            assert re.fullmatch(r'http://127\.0\.0\.1:\d+',origin)
            hub=LocalRoom(browser,game,origin,assets)
            try:
                yield hub
                assert not hub.failures,hub.failures
            except BaseException:
                print('browser errors',hub.failures)
                for i,p in enumerate(hub.pages):
                    try:capture(p,game+'-room-error-'+str(i))
                    except Exception:pass
                raise
        finally:
            process.terminate()
            process.wait(timeout=12)
