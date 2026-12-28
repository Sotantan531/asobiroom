"""Test Chromium against Firefox or WebKitGTK on an isolated loopback room."""
from browser import Group,GP,SITE,PIN,KEY,game,tap,by,play_reversi,archive,guards,validate
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
import re
import subprocess
import sys
from threading import Thread
from urllib.parse import urlsplit
from lab_browser import check

@contextmanager
def native(refresh,files):
    missing=[]
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            loc=urlsplit(self.path)
            path=loc.path
            if path=='/favicon.ico':
                self.send_response(204)
                return self.end_headers()
            if path.endswith('/'):path+='index.html'
            if self.headers.get('Host')!=host or path not in files:
                missing.append(path)
                return self.send_error(404)
            data,mime=files[path]
            if mime.startswith(('text/','application/javascript')) and 'charset' not in mime:
                mime+=';charset=utf-8'
            self.send_response(200)
            for key,value in guards(path,loc.query=='gpview=1').items():self.send_header(key,value)
            self.send_header('Content-Type',mime)
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            try:self.wfile.write(data)
            except (ConnectionResetError,BrokenPipeError):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    host='127.0.0.1:'+str(server.server_port)
    worker=subprocess.Popen(['node',str(SITE/'native-local.mjs'),refresh,'http://'+host],
        stdout=subprocess.PIPE,text=True)
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        while True:
            url=worker.stdout.readline().strip()
            if not url and worker.poll() is not None:raise RuntimeError('workerd exited')
            if re.fullmatch(r'http://127\.0\.0\.1:[0-9]+',url):break
        yield url
        assert not missing,missing
    finally:
        if missing:print('missing',missing[:20])
        worker.terminate()
        try:worker.wait(timeout=10)
        except subprocess.TimeoutExpired:worker.kill();worker.wait()
        server.shutdown()
        server.server_close()

def roundtrip(t,b):
    query=lambda q:'document.querySelector('+json.dumps(q)+')'
    inner=query('.gs-viewport iframe')+'?.contentDocument'
    scene=inner+'?.querySelector("#matchText")'
    def ready():
        b.click('#netReady')
        tap(a,'#netReady')
        expect(a.locator('#netOpen')).to_be_enabled(timeout=20000)
        tap(a,'#netOpen')
        game(a)
    def button(name):
        sel='Array.from(document.querySelectorAll(".gp-switch[open] button")).find(a=>a.textContent==='+json.dumps(name)+')'
        b.wait('!!'+sel,40)
        b.js('('+sel+'.click(),true)')
    a=t.create('reversi',w=768,h=1024)
    b.size(390,844)
    url=t.origin+GP+'#'+t.code
    b.visit(url)
    b.wait('!!'+query('#pin'),40)
    b.js('('+query('#pin')+'.value='+json.dumps(PIN)+',true)')
    b.click('#joinRoom')
    b.wait('!!'+query('#netReady'),45)
    b.click('#gsPick')
    b.click('[data-category=table]')
    b.snap('hall-choices')
    b.click('.gs-head button')
    ready()
    b.wait(scene+'?.textContent.includes("対局室")',60)
    b.snap('hall-disc')
    play_reversi(a)
    restored=scene+'?.textContent.includes("対局室")&&'+inner+'?.querySelector("#capture")?.textContent.includes("枚返し")'
    b.wait(restored,45)
    b.visit(t.origin+GP+'?restore=1#'+t.code)
    b.wait(restored,60)
    b.snap('hall-resumed')
    tap(a,'#gsMenu')
    tap(a,by(a,'引き分けを提案'))
    b.wait(query('#gsMenu')+'?.textContent==="返事"',45)
    b.click('#gsMenu')
    button('引き分けに同意')
    b.wait(query('#gsMenu')+'?.textContent==="結果"',45)
    expect(a.locator('#gsMenu')).to_have_text('結果')
    assert validate(a,1)['receipts'][0]['complete']
    tap(a,'#gsNext')
    tap(a,'[data-category=coop]')
    tap(a,'[data-offer="choice-ten/relay"]')
    tap(a,'#gsConfirm')
    expect(a.locator('#netReady')).to_be_visible()
    b.wait('!!'+query('#netReady'),45)
    ready()
    qa='[data-quiz] #answers button:enabled'
    available=inner+'?.querySelector("[data-quiz]")?.shadowRoot?.querySelector("#answers button:enabled")'
    f=game(a)
    tap(a,f.locator(qa).first)
    b.wait('!!'+available,55)
    b.snap('hall-quiz')
    b.js('('+available+'.click(),true)')
    expect(a.locator('.gp-air>header')).to_contain_text('2問')
    assert a.evaluate('probe.arena.steps===2')
    tap(a,'#gsMenu')
    tap(a,by(a,'みんなの試合を中断'))
    expect(a.locator('#gsMenu')).to_have_text('結果')
    assert not validate(a,2)['receipts'][-1]['complete']
    b.wait(query('#gsMenu')+'?.textContent==="結果"',30)
    b.click('#gsMenu')
    b.snap('hall-ended')
    assert b.js('JSON.parse(localStorage.getItem('+json.dumps(KEY)+')).records.length')==2
    t.end(a)
    b.wait('!!'+query('#pin'))

if __name__=='__main__':
    refresh,candidate,preview,features,out,kind=sys.argv[1:]
    docs=archive(preview,candidate,features)
    with native(refresh,docs) as origin,sync_playwright() as playwright:
        head=playwright.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-webgl'])
        t=Group(origin,head,docs,None)
        try:
            with check(kind,Path(out)) as lab:roundtrip(t,lab)
        except Exception:
            t.debug()
            raise
        finally:
            try:t.close()
            finally:head.close()
    print('PASS',kind,'real board, rejoin, draw, cooperative answer and early end')
