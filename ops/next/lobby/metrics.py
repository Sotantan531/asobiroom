"""Alternating cold contexts. No production calls. Encoded body without headers.
The frame probe measures rAF intervals, not the device display or GPU clock.
"""
from browser import ROOT,GP,archive
import hashlib
import json
from pathlib import Path
import runpy
import statistics
import sys
from playwright.sync_api import sync_playwright,expect

tools=runpy.run_path(str(ROOT/'grand-prix/test-metrics.py'))
P30='0a44ee777784224f5220d8ebf23e17c701eadb382c0c8828594ceffa3fb91aac'

def collect(old,preview,features):
    files=archive(preview,old,features)
    return {k:v for k,v in files.items() if k.startswith('/dev/platform/') or
            k.startswith('/dev/refresh/next/awards/') or k.endswith('/icon-192.png')}

def trial(browser,origin,events,w,h,version):
    errors=[]
    ctx=browser.new_context(viewport={'width':w,'height':h},locale='ja-JP',has_touch=w<600,
        is_mobile=w<600,service_workers='block')
    def allow(r):
        if r.request.url.startswith(origin+'/') and r.request.method=='GET':return r.continue_()
        errors.append('unexpected request');r.abort()
    ctx.route('**/*',allow)
    def deny(ws):
        errors.append('automatic socket')
        ws.close()
    ctx.route_web_socket('**/*',deny)
    p=ctx.new_page()
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    cdp=ctx.new_cdp_session(p)
    cdp.send('Performance.enable')
    p.add_init_script("""if(window===top){
      const mark=window.marks={};
      const monitor=new MutationObserver(()=>{
        const button=document.querySelector('#room-entry');
        if(!mark.home&&button)mark.home=performance.now();
        if(!mark.entry&&document.querySelector('#pin')){
          mark.entry=performance.now()-mark.start;
          monitor.disconnect();
        }
      });
      monitor.observe(document,{childList:true,subtree:true});
    }""")
    events.clear()
    p.goto(origin+GP)
    p.wait_for_function("!!marks.home&&performance.getEntriesByName('first-contentful-paint').length>0")
    p.wait_for_timeout(180)
    launch=list(events)
    row=p.evaluate("""()=>({
      readyMS:marks.home,loadMS:performance.getEntriesByType('navigation')[0].loadEventEnd,
      fcpMS:performance.getEntriesByName('first-contentful-paint')[0].startTime
    })""")
    def values(label,records):
        measured=tools['read'](cdp,True)
        row.update({label+'Req':len(records),label+'Raw':sum(r[2] for r in records),
                    label+'Gzip':sum(r[1] for r in records),label+'Heap':measured['JSHeapUsedSize'],
                    label+'Nodes':measured['Nodes']})
        assert measured['Frames']==1
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not any(x[0].endswith('pictures.json') or '/covers/' in x[0] for x in records)
    values('home',launch)
    assert not any(x[0].endswith('lobby.css') for x in launch)
    events.clear()
    p.evaluate('()=>{marks.start=performance.now();document.querySelector("#room-entry").click()}')
    expect(p.locator('#pin')).to_be_visible(timeout=18000)
    p.wait_for_timeout(230)
    row['entryMS']=p.evaluate('marks.entry')
    values('entry',list(events))
    if version=='new':
        assert p.locator('#opening option').count()==31
        assert any(x[0].endswith('lobby.css') for x in events)
    dts=p.evaluate("""()=>new Promise(resolve=>{
      const sample=[];
      function draw(now){
        sample.push(now);
        if(now-sample[0]<1100)requestAnimationFrame(draw);
        else resolve(sample.slice(1).map((n,i)=>n-sample[i]));
      }
      requestAnimationFrame(draw);
    })""")
    row.update(raf=1000*len(dts)/sum(dts),p50=statistics.median(dts),p95=sorted(dts)[int(.95*(len(dts)-1))],
        maxMS=max(dts))
    assert not errors,errors
    ctx.close()
    return row

if __name__=='__main__':
    before,after,preview,features,log,*options=sys.argv[1:]
    assert hashlib.sha256(Path(before).read_bytes()).hexdigest()==P30
    old=collect(before,preview,features)
    new=collect(after,preview,features)
    out={'samples':{},'median':{},'baseline':P30,'candidate':hashlib.sha256(Path(after).read_bytes()).hexdigest()}
    count=1 if 'smoke' in options else 5
    with tools['serve'](old) as a,tools['serve'](new) as b,sync_playwright() as play:
        browser=play.chromium.launch(executable_path='/usr/bin/chromium',args=tools['flags'])
        out.update(browser=browser.version)
        for w,h in [(390,844),(1366,768)]:
            for k in range(count):
                for version in (['old','new'] if k%2==0 else ['new','old']):
                    key=version+str(w)
                    row=trial(browser,*(a if version=='old' else b),w,h,version)
                    out['samples'].setdefault(key,[]).append(row)
                    print('sample',k+1,key,'startup',round(row['readyMS']),'menu',round(row['entryMS']))
            for version in ['old','new']:
                key=version+str(w)
                group=out['samples'][key]
                out['median'][key]={k:round(statistics.median(row[k] for row in group),2) for k in group[0]}
        browser.close()
    Path(log).write_text(json.dumps(out,indent=2))
    print(json.dumps(out['median']))
