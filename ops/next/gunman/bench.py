"""Compare the actual classic title screen at a cold local start.
Bytes are gzip estimates of files requested by the page, not a WAN trace.
"""
import base64,gzip,json,sys,statistics
from pathlib import Path
from urllib.parse import urlsplit
from qa import run

original=json.loads(Path(sys.argv[4]).read_text())
url='/dev/refresh/gunman.html'
with run() as t:
    updated=t.files
    def size(u):
        p=u.removeprefix('/dev/refresh/')
        f=t.files.get(p)
        if f is not None:
            raw=base64.b64decode(f) if p.endswith(('.png','.webp','.woff2')) else f.encode()
            return len(gzip.compress(raw,compresslevel=9))
        shared=t.features.get(u.removeprefix('/dev/platform/features'))
        if shared:return len(base64.b64decode(shared[1]))
        path=Path(p).resolve()
        if path.is_relative_to(Path.cwd()) and path.is_file() and path.suffix in ('.png','.webp','.woff2','.mp3'):
            return len(gzip.compress(path.read_bytes(),compresslevel=9))
        raise ValueError(u)
    series={'before':[],'after':[]}
    for n in range(3):
        for label,files in ([('before',original),('after',updated)] if n%2==0 else [('after',updated),('before',original)]):
            t.files=files
            t.visits.clear()
            p=t.launch(url,w=390,h=844,reduce=False)
            p.wait_for_function('!document.documentElement.hasAttribute("data-asobi-boot")')
            p.wait_for_timeout(500)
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
            data['bytes']=sum(size(u) for u in t.visits)
            data['requests']=len(t.visits)
            assert not any('/next/gunman/' in u for u in t.visits)
            print(label,data,flush=True)
            series[label].append(data)
            p.context.close()
    for k,v in series.items():
        print('median',k,{x:round(statistics.median(d[x] for d in v),2) for x in v[0]})
