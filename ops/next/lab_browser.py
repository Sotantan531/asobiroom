"""Loopback-only QA for WebKitGTK WebDriver and Firefox WebDriver BiDi.

Serve only selected DEV game files. This harness has no real accounts,
authentication, public endpoints, network game state or profile storage.
Inputs are explicit paths to the local QA bundles and browser executables.
"""
import base64
import gzip
import json
import mimetypes
import os
import signal
import socket
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


@contextmanager
def fixture(candidate, component_file, custom=None, *, post=None):
    files=json.loads(Path(candidate).read_text())
    features=json.loads(Path(component_file).read_text().splitlines()[1][13:-1])
    custom=custom or {}
    visits=[]
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):
            pass
        def do_POST(self):
            # Explicit opt-in per fixture. Only local test data from this
            # context reaches a handler. No cookies or ambient credentials.
            if post is None or self.headers.get('Host')!=authority or self.headers.get('Origin')!='http://'+authority:
                return self.send_error(403)
            if self.headers.get('Content-Type')!='application/json' or self.headers.get('Transfer-Encoding'):
                return self.send_error(415)
            length=self.headers.get('Content-Length','')
            if not length.isdigit() or not 0<int(length)<=131072:
                return self.send_error(413)
            status,content=post(self.path,self.rfile.read(int(length)))
            visits.append((self.path,status<400))
            self.send_response(status)
            self.send_header('Content-Type','application/json')
            self.send_header('Content-Length',str(len(content)))
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            self.wfile.write(content)
        def do_GET(self):
            path=unquote(urlsplit(self.path).path)
            if '..' in path or self.headers.get('Host')!=authority:
                return self.send_error(400)
            if path=='/favicon.ico':
                self.send_response(204)
                return self.end_headers()
            if path.endswith('/'):path+='index.html'
            mime=mimetypes.guess_type(path)[0] or 'application/octet-stream'
            content=None
            if path in custom:
                content,mime=custom[path]
            elif path.startswith('/dev/refresh/'):
                key=path.removeprefix('/dev/refresh/')
                if key in files:
                    item=files[key]
                    if isinstance(item,dict) and item.get('type')=='Buffer':content=bytes(item['data'])
                    elif key.endswith(('.png','.webp','.mp3','.woff2','.jpg','.ogg','.glb','.webm')):
                        content=base64.b64decode(item)
                    else:content=item.encode()
                elif key in ('icon-192.png','favicon.svg') and Path(key).is_file():
                    content=Path(key).read_bytes()
            elif path.startswith('/dev/platform/features/'):
                key=path.removeprefix('/dev/platform/features')
                if key in features:
                    mime,raw=features[key]
                    content=gzip.decompress(base64.b64decode(raw))
            visits.append((path,content is not None))
            if content is None:return self.send_error(404)
            if mime.startswith(('text/','application/javascript')) and 'charset' not in mime:mime+=';charset=utf-8'
            self.send_response(200)
            self.send_header('Content-Type',mime)
            self.send_header('Content-Length',str(len(content)))
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Security-Policy',
                "default-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: data:; connect-src 'self' blob: data:; form-action 'self'; base-uri 'self'")
            self.end_headers()
            self.wfile.write(content)

    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as http:
        authority='127.0.0.1:'+str(http.server_port)
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:yield 'http://'+authority,visits
        finally:http.shutdown()


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        return s.getsockname()[1]


class Lab:
    def __init__(self,kind,output):
        assert kind in ('webkit','firefox')
        self.kind=kind
        self.dest=Path(output)/kind
        self.dest.mkdir(exist_ok=True,parents=True)
        self.port=free_port()
        self.n=0
        self.session=''
        self.bidi=None
        self.process=None
        self.opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def call(self,path,body=None,method=None):
        req=urllib.request.Request('http://127.0.0.1:'+str(self.port)+self.session+path,
            data=json.dumps(body).encode() if body is not None else None,
            headers={'Content-type':'application/json'},method=method)
        try:
            with self.opener.open(req,timeout=35) as f:return json.load(f)['value']
        except urllib.error.HTTPError as e:
            raise RuntimeError(e.read()[:600]) from e

    def execute(self,method,**params):
        self.n+=1
        self.bidi.send(json.dumps({'id':self.n,'method':method,'params':params}))
        while True:
            item=json.loads(self.bidi.recv(timeout=35))
            if item.get('id')==self.n:break
        if item.get('type')!='success':raise RuntimeError(item.get('message'))
        return item['result']

    def open(self,home):
        if self.kind=='webkit':
            cmd=[os.environ.get('WEBKIT_DRIVER','WebKitWebDriver'),'--port='+str(self.port),'--host=local']
        else:
            prefs={'browser.shell.checkDefaultBrowser':False,'browser.startup.homepage':'about:blank',
                'browser.aboutwelcome.enabled':False,'browser.newtabpage.enabled':False,
                'datareporting.healthreport.uploadEnabled':False,'toolkit.telemetry.enabled':False,
                'network.proxy.type':1,'network.proxy.http':'127.0.0.1','network.proxy.http_port':1,
                'network.proxy.ssl':'127.0.0.1','network.proxy.ssl_port':1,
                'network.proxy.no_proxies_on':'localhost,127.0.0.1','network.trr.mode':5}
            Path(home,'user.js').write_text(''.join('user_pref('+json.dumps(k)+','+json.dumps(v)+');\n' for k,v in prefs.items()))
            cmd=[os.environ['FIREFOX_BIN'],'--headless','--no-remote','--profile',home,
                 '--remote-debugging-port',str(self.port),'about:blank']
        env={**os.environ,'HOME':home,'XDG_CACHE_HOME':home+'/cache',
             'XDG_DATA_HOME':home+'/data','XDG_CONFIG_HOME':home+'/config'}
        self.process=subprocess.Popen(cmd,env=env,start_new_session=True)
        for _ in range(240):
            try:
                with socket.create_connection(('127.0.0.1',self.port),timeout=.12):break
            except OSError:
                if self.process.poll()!=None:raise RuntimeError(self.process.returncode)
                time.sleep(.1)
        if self.kind=='webkit':
            caps={'webkitgtk:browserOptions':{'binary':os.environ['WEBKIT_BROWSER'],'args':['--automation']}}
            hello=self.call('/session',{'capabilities':{'alwaysMatch':caps}})
            self.session='/session/'+hello['sessionId']
            self.call('/timeouts',{'pageLoad':30000,'script':20000})
        else:
            from websockets.sync.client import connect
            self.bidi=connect('ws://127.0.0.1:'+str(self.port)+'/session',proxy=None,max_size=16000000)
            hello=self.execute('session.new',capabilities={})
            self.context=self.execute('browsingContext.getTree')['contexts'][0]['context']
        print(self.kind,hello['capabilities']['browserVersion'],flush=True)

    def js(self,expression):
        if self.kind=='webkit':
            return self.call('/execute/sync',{'script':'return ('+expression+')','args':[]})
        result=self.execute('script.evaluate',expression='JSON.stringify(('+expression+'))',
            target={'context':self.context},awaitPromise=True)
        if result['type']=='exception':raise RuntimeError(result['exceptionDetails']['text'])
        value=result['result'].get('value')
        return json.loads(value) if value else None

    def size(self,w,h):
        if self.kind=='webkit':
            self.call('/window/rect',{'width':w,'height':h})
            x,y=self.js('[outerWidth-innerWidth,outerHeight-innerHeight]')
            self.call('/window/rect',{'width':w+max(0,x),'height':h+max(0,y)})
        else:self.execute('browsingContext.setViewport',context=self.context,viewport={'width':w,'height':h},devicePixelRatio=1)

    def visit(self,url):
        assert url.startswith('http://127.0.0.1:')
        if self.kind=='webkit':self.call('/url',{'url':url})
        else:self.execute('browsingContext.navigate',context=self.context,url=url,wait='complete')

    def wait(self,exp,timeout=18):
        limit=time.monotonic()+timeout
        while time.monotonic()<limit:
            if self.js(exp):return
            time.sleep(.1)
        raise AssertionError((exp,self.js('document.body.innerText.slice(0,400)')))

    def click(self,sel):
        q='document.querySelector('+json.dumps(sel)+')'
        self.wait('!!'+q+'&&!'+q+'.disabled')
        self.js('(()=>{const a='+q+';a.scrollIntoView({block:"nearest"});a.click();return true})()')

    def snap(self,key):
        data=self.call('/screenshot') if self.kind=='webkit' else self.execute('browsingContext.captureScreenshot',context=self.context)['data']
        (self.dest/(key+'.png')).write_bytes(base64.b64decode(data))
        size=self.js('[innerWidth,innerHeight,document.documentElement.scrollWidth]')
        print(self.kind,key,size,flush=True)
        assert size[2]<=size[0]+1

    def close(self):
        if self.bidi:self.bidi.close()
        if self.session:
            try:self.call('',method='DELETE')
            except Exception:pass
        if self.process and self.process.poll() is None:
            os.killpg(self.process.pid,signal.SIGTERM)
            self.process.wait(timeout=10)


@contextmanager
def check(kind,out):
    app=Lab(kind,out)
    with tempfile.TemporaryDirectory() as directory:
        try:
            app.open(directory)
            yield app
        except Exception:
            try:app.snap('test-error')
            except Exception:pass
            raise
        finally:app.close()
