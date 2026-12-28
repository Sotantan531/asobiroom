"""Real WebKitGTK or Firefox. Forward only the local daily JSON request
to the ephemeral loopback workerd. No proxying of cookies or identities.
"""
import http.client,runpy,sys,json,threading
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
from lab_browser import check

suite=runpy.run_path(str(Path(__file__).with_name('test-daily-browser.py')))
prefix=suite['PREFIX']
preview,quiz,output,kind,*pair=sys.argv[1:]
files=suite['source'](Path(preview),Path(quiz),*[Path(p) for p in pair])
day='2026-12-30'
files['/clock.js']=(("""(()=>{
  const original=Date.now.bind(Date);
  const offset=Date.parse('"""+day+"""T12:00:00+09:00')-original();
  Date.now=()=>original()+offset;
})();""").encode(),'text/javascript')
for path in ['/dev/quiz-test',prefix+'index.html']:
    data,mime=files[path]
    files[path]=(data.replace(b'<head>',b'<head><script src="/clock.js"></script>'),mime)
errors=[];requests=[]

class Site(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def reject(self,code):
        errors.append((self.path,code))
        self.send_error(code)
    def send(self,status,mime,body):
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','private, no-store')
        self.end_headers()
        try:self.wfile.write(body)
        except (BrokenPipeError,ConnectionResetError):pass
    def do_GET(self):
        route=urlsplit(self.path).path
        if self.headers.get('Host')!=host:return self.reject(403)
        if route=='/favicon.ico':return self.send(204,'image/png',b'')
        if route.endswith('/'):route+='index.html'
        if route not in files:return self.reject(404)
        data,mime=files[route]
        if mime.startswith(('text/','application/javascript')) and 'charset' not in mime:
            mime+=';charset=utf-8'
        self.send(200,mime,data)
    def do_POST(self):
        size=int(self.headers.get('Content-Length','0'))
        if self.headers.get('Host')!=host or self.headers.get('Origin')!=origin or self.path!=prefix+'daily' or not 0<size<=1024:
            return self.reject(403)
        if self.headers.get('Content-Type')!='application/json':return self.reject(403)
        raw=self.rfile.read(size)
        kind=json.loads(raw)['action'];requests.append(kind)
        conn=http.client.HTTPConnection('127.0.0.1',urlsplit(worker).port,timeout=8)
        try:
            conn.request('POST',self.path,body=raw,headers={'Content-Type':'application/json','Origin':worker})
            answer=conn.getresponse()
            body=answer.read()
            if answer.status!=200:return self.reject(answer.status)
        finally:conn.close()
        if kind=='stroke' and requests.count('stroke')==1:body=b'{'
        self.send(200,'application/json',body)

with suite['local_day'](day) as worker:
    server=ThreadingHTTPServer(('127.0.0.1',0),Site)
    host='127.0.0.1:'+str(server.server_port)
    origin='http://'+host
    thread=threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        with check(kind,Path(output)) as b:
            def q(s):
                return 'document.querySelector('+json.dumps(s)+')'
            def inside(s):
                return q('#track iframe')+'?.contentDocument?.querySelector('+json.dumps(s)+')'
            def enabled(s):
                b.wait('!!'+q(s)+'&&!'+q(s)+'.disabled',80)
            def aim():
                b.wait(inside('body')+'?.dataset.phase==="aim"',80)
            def release(i):
                side=1 if '10' in b.js(inside('#pinCall')+'.textContent') else -1
                b.js('(()=>{const f='+inside('#position')+';f.value='+str(side*(35-i*10))+';f.dispatchEvent(new Event("input"));return true;})()')
                b.js('('+inside('#rollButton')+'.click(),true)')
            b.size(390,844)
            b.visit(origin+'/dev/quiz-test')
            b.click('#question')
            b.click('#gpQuizToggle')
            b.click('.gp-options button:last-child')
            b.wait('!!'+q('.gp-practice'))
            b.snap('daily-question')
            b.click('.gp-practice')
            b.wait('!!'+q('#practice')+'?.checked',60)
            enabled('#startDaily')
            b.snap('daily-practice')
            assert requests==[]
            b.click('#practice')
            b.click('#dailyEnter')
            b.wait(q('#startDaily')+'.textContent.includes("公開")',60)
            b.click('#startDaily')
            aim();release(0)
            enabled('#dailyRecovery button[value=again]')
            b.snap('daily-retry')
            b.click('#dailyRecovery button[value=again]')
            b.wait(inside('body')+'?.dataset.phase==="result"',80)
            b.click('#interrupt')
            enabled('#dailyResume')
            b.click('#dailyResume')
            b.wait(q('#startDaily')+'.textContent.includes("再開")',65)
            b.click('#startDaily')
            for i in [1,2]:
                aim()
                assert str(i+1)+' /' in b.js(inside('#sportCounter')+'.textContent')
                release(i)
                b.wait(inside('body')+'?.dataset.phase==="result"',80)
                if i==2:b.snap('daily-roll')
                b.js('('+inside('#proceed')+'.click(),true)')
            b.wait(q('#dailyNotice')+'?.textContent.includes("記録を確認しました")',90)
            assert b.js(q('#dailyResults')+'.textContent.includes("あなた")')
            assert b.js(q('#dailyContent')+'.textContent.includes("3,600")')
            enabled('#startDaily')
            b.snap('daily-results')
            b.js('('+q('#dailyResults')+'.scrollIntoView({block:"center"}),true)')
            b.snap('daily-ranking')
            assert requests==['begin','stroke','stroke','resume','stroke','stroke','submit'],requests
            assert not errors,errors
            print('PASS',kind,'8-event daily, quiz, loss, resume and 3600-point verified result')
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)
