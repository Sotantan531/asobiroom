"""Measure the same quick-draw race inside the old and updated GP.
The fixture is a read-only map on an ephemeral loopback port. No WebSocket,
external HTTP, credentials or telemetry. Encoded bytes exclude headers and
are not a model of Cloudflare cache hits. Frame pacing is for rAF callbacks
inside the running game, not the user's display or physical GPU.
"""
import argparse,gzip,json,runpy,statistics,threading
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

bundle=runpy.run_path(str(Path(__file__).with_name('test-bundle.py')))
base=bundle['MOUNT']+'/grand-prix/'
flags=['--disable-dev-shm-usage','--disable-webgl']

@contextmanager
def serve(entries):
    data={key:(gzip.compress(raw,compresslevel=9,mtime=0),len(raw),mime)
          for key,(raw,mime) in entries.items()}
    log=[]
    class Local(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            path=urlsplit(self.path).path
            if path.endswith('/'):path+='index.html'
            if path not in data or self.headers.get('Host')!=authority:
                return self.send_error(404)
            compressed,size,mime=data[path]
            if mime.startswith('text/') and 'charset' not in mime:mime+='; charset=utf-8'
            log.append((path,len(compressed),size))
            self.send_response(200)
            self.send_header('Content-Type',mime)
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Encoding','gzip')
            self.send_header('Content-Length',str(len(compressed)))
            self.end_headers()
            try:self.wfile.write(compressed)
            except (BrokenPipeError,ConnectionResetError):pass
    with ThreadingHTTPServer(('127.0.0.1',0),Local) as http:
        authority='127.0.0.1:'+str(http.server_port)
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:yield 'http://'+authority,log
        finally:http.shutdown()

def read(session,gc=False):
    if gc:session.send('HeapProfiler.collectGarbage')
    values={v['name']:v['value'] for v in session.send('Performance.getMetrics')['metrics']}
    return {k:values[k] for k in ('JSHeapUsedSize','Documents','Nodes','Frames','JSEventListeners')}

def session(browser,origin,log,w,h,old,cycles=1,game='gunman'):
    errors=[]
    ctx=browser.new_context(viewport={'width':w,'height':h},locale='ja-JP',has_touch=w<600,
                            is_mobile=w<600,service_workers='block')
    def block(route):
        req=route.request
        if req.url.startswith(origin+'/') and req.method=='GET':return route.continue_()
        errors.append(req.url)
        route.abort()
    ctx.route('**/*',block)
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    p=ctx.new_page()
    p.set_default_timeout(35000)
    p.on('dialog',lambda d:d.accept())
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    cdp=ctx.new_cdp_session(p)
    cdp.send('Performance.enable')
    p.add_init_script("""if(window===top){
      const ready=new MutationObserver(()=>{
        if(document.querySelector('#room-entry')){
          window.setupMS=performance.now();
          ready.disconnect();
        }
      });
      ready.observe(document,{childList:true,subtree:true});
    }""")
    log.clear()
    p.goto(origin+base)
    p.wait_for_function("window.setupMS && performance.getEntriesByName('first-contentful-paint').length")
    p.wait_for_load_state('load')
    p.wait_for_timeout(145)
    setup=list(log)
    if not old:
        forbidden={'room.mjs','room-channel.mjs','telecast.css','grandstand.mjs',
                   'bowling-round.mjs','sport-stage.mjs','three.module.min.js','qr.mjs'}
        assert not any(Path(x[0]).name in forbidden for x in setup),setup
    row=p.evaluate("""()=>({
      readyMS:window.setupMS,
      fcpMS:performance.getEntriesByName('first-contentful-paint')[0].startTime,
      loadMS:performance.getEntriesByType('navigation')[0].loadEventEnd
    })""")
    row.update(requests=len(setup),gzip=sum(x[1] for x in setup),raw=sum(x[2] for x in setup))
    row['initial']=read(cdp,True)
    row['turns']=[]
    p.select_option('#length','2')
    p.select_option('#selection','manual')
    p.locator('#picks select').first.select_option(game)
    for i in range(cycles):
        r={}
        log.clear()
        p.evaluate("""()=>{window.startedAt=performance.now();document.querySelector('#create').click()}""")
        # Wait on a boolean. A remote element handle kept in the DevTools
        # console would itself retain the old game and falsify the heap.
        p.wait_for_function("!!document.querySelector('#start:enabled')")
        r['handoffMS']=p.evaluate('performance.now()-window.startedAt')
        p.click('#start')
        frame=p.frames[-1]
        if game=='gunman':frame.locator('#arena').wait_for()
        else:frame.wait_for_function('document.body.dataset.phase==="aim"')
        r['during']=read(cdp)
        r['requests']=len(log)
        r['gzip']=sum(x[1] for x in log)
        marks=frame.evaluate("""id=>new Promise(resolve=>{
          const marks=[];
          const tick=now=>{
            marks.push(now);
            if(marks.length<2 || now-marks[0]<1350)requestAnimationFrame(tick);
            else resolve(marks);
          };
          const action={kyudo:'#drawGuide',bowling:'#rollButton',billiards:'#stroke'}[id];
          if(action)document.querySelector(action).click();
          requestAnimationFrame(tick);
        })""",game)
        # A 1.35 s sample in the gunman's 2.2–5 s waiting period or
        # a visible bowling / billiards release / archery draw.
        dt=[a-b for a,b in zip(marks[1:],marks)]
        r.update(rafFPS=1000*len(dt)/sum(dt),p50MS=statistics.median(dt),
                 p95MS=sorted(dt)[int((len(dt)-1)*.95)],maxMS=max(dt))
        p.click('#interrupt')
        # Test both cases. A return after the new handoff has loaded and
        # a fast return that may interrupt the next asset fetch.
        if i%2==0:p.wait_for_function("!!document.querySelector('#start:enabled')")
        p.click('#back')
        p.wait_for_timeout(240)
        assert not p.locator('iframe').count()
        r['released']=read(cdp,True)
        if not old and r['released']['Frames']>1:
            p.wait_for_timeout(450)
            r['released']=read(cdp,True)
            assert r['released']['Frames']==1,r['released']
        row['turns'].append(r)
    assert not errors,errors
    ctx.close()
    return row

def stats(rows):
    def med(values):return round(statistics.median(values),2)
    result={k:med(r[k] for r in rows) for k in ('readyMS','fcpMS','loadMS','requests','gzip','raw')}
    for key in ('handoffMS','rafFPS','p50MS','p95MS','maxMS'):
        result[key]=med(r['turns'][0][key] for r in rows)
    result['initialHeap']=med(r['initial']['JSHeapUsedSize'] for r in rows)
    for state in ('during','released'):
        result[state+'Heap']=med(r['turns'][0][state]['JSHeapUsedSize'] for r in rows)
    return result

def run():
    parser=argparse.ArgumentParser()
    parser.add_argument('preview')
    parser.add_argument('--browser',default='/usr/bin/chromium')
    parser.add_argument('--output',type=Path)
    parser.add_argument('--count',type=int,default=3)
    parser.add_argument('--cycles',type=int,default=6)
    parser.add_argument('--sports',action='store_true')
    args=parser.parse_args()
    previous,current=bundle['assets'](args.preview)
    report={'flags':flags,'runs':{},'summary':{},'cycles':{}}
    with serve(previous) as old,serve(current) as new,sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.browser,args=flags)
        report['version']=browser.version
        print('Chromium',browser.version,flush=True)
        for w,h in ((1366,768),(390,844)):
            for i in range(args.count):
                for is_old in ((True,False) if i%2==0 else (False,True)):
                    heading=str(w)+('-old' if is_old else '-new')
                    row=session(browser,*(old if is_old else new),w,h,is_old)
                    report['runs'].setdefault(heading,[]).append(row)
                    summary=stats(report['runs'][heading])
                    report['summary'][heading]=summary
                    print(heading,i,summary,flush=True)
        if args.cycles:
            report['cycles']['gunman-before']=session(browser,*old,390,844,True,args.cycles)
            for game in ['gunman']+(['bowling','kyudo','billiards'] if args.sports else []):
                game_rows=session(browser,*new,390,844,False,args.cycles if game=='gunman' else 2,game)
                report['cycles'][game]=game_rows
                print(game,'released',[(r['released']['Documents'],r['released']['JSHeapUsedSize'],
                  r['released']['JSEventListeners'],round(r['rafFPS'],1)) for r in game_rows['turns']],flush=True)
        browser.close()
    if args.output:args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print('PASS isolated pacing, teardown and network checks')

if __name__=='__main__':run()
