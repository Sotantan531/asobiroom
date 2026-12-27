"""Matched local, cold start comparisons in the same browser, without
any actual WAN traffic. Use cached versions for vendor comparisons.
Usage PYTHONPATH=ops/next python -B ops/next/probe.py AFTER FEATURES OUT BEFORE ID
"""
import base64,gzip,json,sys,statistics
from pathlib import Path
from collections import Counter
from qa import run

game=sys.argv[5]
standalone=game=='five-bomber'
original=({'next/'+game+'/index.html':Path(sys.argv[4]).read_text()}
          if standalone else json.loads(Path(sys.argv[4]).read_text()))
url,ready,run_game={
    'five-bomber':('next/five-bomber/index.html','#railStart','#railStart'),
    'new-year-jump':('new-year-jump/','#start:enabled','#start'),
    'otoshidama-gacha':('otoshidama-gacha/','#open:enabled',None),
    'gunman':('gunman.html','#start:enabled',None)
}[game]
def compare(t):
    updated=t.files
    def size(u):
        p=u.removeprefix('/dev/refresh/')
        if p.endswith('/'):p+='index.html'
        f=t.files.get(p)
        if isinstance(f,str):
            raw=base64.b64decode(f) if p.endswith(('.png','.webp','.woff2','.mp3','.ogg','.jpg','.glb','.webm')) else f.encode()
            return len(gzip.compress(raw,compresslevel=9))
        shared=t.features.get(u.removeprefix('/dev/platform/features'))
        if shared:return len(base64.b64decode(shared[1]))
        path=Path(p).resolve()
        if path.is_relative_to(Path.cwd()) and path.is_file() and path.suffix in ('.png','.webp','.woff2','.mp3'):
            return len(gzip.compress(path.read_bytes(),compresslevel=9))
        if u.startswith('/npm/'):return 0
        raise ValueError(u)
    series={'before':[],'after':[]}
    for n in range(int(sys.argv[6]) if len(sys.argv)>6 else 3):
        for label,files in ([('before',original),('after',updated)] if n%2==0 else [('after',updated),('before',original)]):
            t.files=files
            trigger='#start-btn' if standalone and label=='before' else ready
            t.visits.clear()
            # External requests fail immediately. A legacy browser can use
            # the game's local fallback. Do not count a failed CDN body.
            # Measure the enabling mutation in the page. A wall-clock
            # delay after a Playwright command also includes unrelated load.
            hook="""(()=>{
              const observer=new MutationObserver(()=>{
                if(document.querySelector(%s)){
                  performance.mark('qa-first-ready');observer.disconnect()
                }
              });
              observer.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
            })()"""%json.dumps(trigger)
            p=t.launch('/dev/refresh/'+url,w=390,h=844,reduce=False,init=hook)
            p.locator(trigger).wait_for()
            p.wait_for_timeout(420)
            ready_ms=p.evaluate("performance.getEntriesByName('qa-first-ready')[0].startTime")
            base=Counter(t.visits)
            requested_bytes=sum(size(u)*c for u,c in base.items())
            if run_game:p.locator(trigger if standalone else run_game).click()
            data=p.evaluate("""()=>new Promise(resolve=>{
              const frames=[];const nav=performance.getEntriesByType('navigation')[0];
              const start=performance.now();let last;
              const tick=t=>{
                if(last)frames.push(t-last);last=t;
                if(t-start<3000)return requestAnimationFrame(tick);
                const total=frames.reduce((a,b)=>a+b,0);frames.sort((a,b)=>a-b);
                resolve({dcl:nav.domContentLoadedEventEnd,memory:performance.memory.usedJSHeapSize,
                  fps:frames.length*1000/total,ms:total/frames.length,p95:frames[Math.floor(frames.length*.95)]});
              };
              requestAnimationFrame(tick);
            })""")
            data.update({'ready':round(ready_ms,1),'bytes':requested_bytes,'requests':sum(base.values())})
            if standalone:
                assert not any(u.endswith(('postcard.js','league.js','room.js','qr.js')) for u in base)
            else:assert not any(('/next/'+game+'/') in u and u.endswith('.js') for u in base)
            print(label,data,flush=True)
            series[label].append(data)
            p.context.close()
    for k,v in series.items():
        print('median',k,{x:round(statistics.median(d[x] for d in v),2) for x in v[0]})
if __name__=='__main__':
    with run() as trial:compare(trial)
