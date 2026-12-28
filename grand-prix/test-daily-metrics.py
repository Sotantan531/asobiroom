"""Before/after at the existing authenticated GP mount, served on loopback.
Use the P27 client asset subset as the control and overlay only daily files.
"""
import argparse,hashlib,json,mimetypes,statistics,runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
tools=runpy.run_path(str(ROOT/'grand-prix/test-metrics.py'))
MOUNT='/dev/platform/'
GP=MOUNT+'grand-prix/'
FINGERPRINT='7a44b0879b0ad493bed66d2f7d032f85e91ce1f0c6d070d507591740a48e79e6'
CLIENT=['prix.mjs','daily.mjs','sport-stage.mjs','daily-board.mjs',
        'daily-screen.mjs','daily-sync.mjs','daily.css','daily-puzzle.mjs',
        'daily-diagram.mjs','daily-puzzle.css']

def extract(archive,current=False):
    scope='next/grand-prix/'
    reviewed=json.loads(archive.read_text())
    additions={k[len(scope):]:v for k,v in reviewed.items() if k.startswith(scope)}
    out={}
    for name,item in additions.items():
        raw=bytes(item['data']) if isinstance(item,dict) else item.encode()
        out[MOUNT+name]=(raw,mimetypes.guess_type(name)[0])
    if current:
        out['/dev/refresh/next/awards/listen.js']=(reviewed['next/awards/listen.js'].encode(),'text/javascript')
        out['/dev/platform/features/dev-player.js']=(reviewed['next/awards/dev-player.js'].encode(),'text/javascript')
        out['/dev/refresh/dev-quiz.js']=(reviewed['dev-quiz.js'].encode(),'text/javascript')
    return out

def versions(preview,archive,candidate):
    base=tools['bundle']['assets'](preview)[0]
    assert hashlib.sha256(archive.read_bytes()).hexdigest()==FINGERPRINT
    old=extract(archive)
    assert len(old)==144
    new=extract(candidate,current=True)
    assert GP+'prix.mjs' in new and new[GP+'prix.mjs']!=old[GP+'prix.mjs']
    for name in CLIENT[1:]:
        assert new[GP+name][0]==(ROOT/'grand-prix'/name).read_bytes(),name
    assert b'/dev/refresh/next/awards/listen.js' in new[GP+'index.html'][0]
    return {**base,**old},{**base,**new}

def turn(browser,origin,log,w,h,new,deck,images):
    errors=[]
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=w<600,is_mobile=w<600,
                            service_workers='block',locale='ja-JP')
    def route(item):
        r=item.request
        if r.url.startswith(origin+'/') and r.method=='GET':return item.continue_()
        errors.append(r.url);item.abort()
    ctx.route('**/*',route)
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    p=ctx.new_page()
    p.set_default_timeout(25000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    cdp=ctx.new_cdp_session(p)
    cdp.send('Performance.enable')
    source="""(()=>{
      const raw=Date.now.bind(Date),offset=Date.parse('"""+deck+"""T12:00:00+09:00')-raw();
      Date.now=()=>raw()+offset;
      if(window!==top)return;
      const observer=new MutationObserver(()=>{
        if(!document.querySelector('#startDaily')?.disabled&&document.querySelector('#startDaily')){
          window.dailyReadyMS=performance.now();
          observer.disconnect();
        }
      });
      observer.observe(document,{childList:true,subtree:true,attributes:true});
    })();"""
    p.add_init_script(source)
    log.clear()
    p.goto(origin+GP+'#daily')
    expect(p.locator('#startDaily')).to_be_enabled()
    expect(p.locator('#dailyEnter')).to_be_visible()
    p.wait_for_load_state('load')
    p.wait_for_timeout(150)
    records=list(log)
    assert not any(Path(item[0]).name in {'daily-puzzle.mjs','daily-diagram.mjs','telecast.css','qr.mjs'} for item in records)
    row=p.evaluate("""()=>({
      readyMS:window.dailyReadyMS,
      fcpMS:performance.getEntriesByName('first-contentful-paint')[0].startTime,
      loadMS:performance.getEntriesByType('navigation')[0].loadEventEnd
    })""")
    row.update(requests=len(records),gzip=sum(x[1] for x in records),raw=sum(x[2] for x in records))
    row['heap']=tools['read'](cdp,True)['JSHeapUsedSize']
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    if images:
        p.screenshot(path=images/('rollout-'+deck+'-'+str(w)+('-new' if new else '-old')+'.png'),full_page=True)
    if deck=='2026-12-29':
        p.check('#practice')
        p.click('#startDaily')
        f=p.frames[-1]
        row.update(f.evaluate("""()=>new Promise(done=>{
          const stamps=[];
          function sample(now){
            stamps.push(now);
            if(now-stamps[0]<1175)return requestAnimationFrame(sample);
            const gaps=stamps.slice(1).map((v,i)=>v-stamps[i]).sort((a,b)=>a-b);
            done({raf:gaps.length*1000/(now-stamps[0]),median:gaps[Math.floor(gaps.length/2)],
                  p95:gaps[Math.floor(gaps.length*.95)]});
          }
          requestAnimationFrame(sample);
        })"""))
        p.click('#interrupt')
        p.click('#exitDaily')
        p.wait_for_timeout(260)
        released=tools['read'](cdp,True)
        if released['Frames']>1:
            p.wait_for_timeout(350)
            released=tools['read'](cdp,True)
        row.update(afterHeap=released['JSHeapUsedSize'],documents=released['Documents'],frames=released['Frames'])
        assert not p.locator('iframe').count()
    assert not errors,errors
    ctx.close()
    return row

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('preview',type=Path)
    parser.add_argument('p27',type=Path)
    parser.add_argument('candidate',type=Path)
    parser.add_argument('--images',type=Path)
    parser.add_argument('--report',type=Path)
    parser.add_argument('--count',type=int,default=3)
    parser.add_argument('--smoke',action='store_true')
    args=parser.parse_args()
    old,new=versions(args.preview,args.p27,args.candidate)
    if args.images:args.images.mkdir(exist_ok=True,parents=True)
    report={'samples':{},'summary':{}}
    with tools['serve'](old) as before,tools['serve'](new) as after,sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=tools['flags'])
        report['chromium']=browser.version
        for day in ('2026-12-28','2026-12-29'):
            for w,h in ((390,844),(1366,768)):
                if args.smoke and w>600:continue
                for i in range(1 if args.smoke else args.count):
                    for use_new in ([False,True] if not i%2 else [True,False]):
                        key=day+'-'+str(w)+('-new' if use_new else '-old')
                        rows=report['samples'].setdefault(key,[])
                        rows.append(turn(browser,*(after if use_new else before),w,h,use_new,day,args.images if i==0 else None))
                for suffix in ('-old','-new'):
                    key=day+'-'+str(w)+suffix
                    rows=report['samples'][key]
                    summary={term:round(statistics.median(r[term] for r in rows),2) for term in rows[0]}
                    report['summary'][key]=summary
                    print(key,summary,flush=True)
        browser.close()
    if args.report:args.report.write_text(json.dumps(report,indent=2))
    print('PASS isolated daily read, active frame, disposal')

if __name__=='__main__':main()
