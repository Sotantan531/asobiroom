"""Local comparison. This is a software/browser timing sample, not a device claim.
The harness counts presented active-lane render callbacks (not just RAF ticks).
"""
from offline import client, engine, package
from check import GAME, launch, roll, advance
from statistics import median, quantiles
import gzip

def size(files):
    payload=[v.encode() for k,v in files.items() if k.startswith(('bowling/','next/bowling/'))]
    return sum(map(len,payload)), sum(len(gzip.compress(v,compresslevel=9,mtime=0)) for v in payload)

with engine() as browser:
    for original in (True,False):
        files,assets=package(GAME,original)
        label='baseline' if original else 'club'
        print(label, 'source bytes / gzip bytes', *size(files),flush=True)
        marker='    return neighborWait;'
        assert files['bowling/view.js'].count(marker)==1
        files['bowling/view.js']=files['bowling/view.js'].replace(marker,"""
    if(data.state==='rolling' && window.__renders) window.__renders.push(performance.now());
    return neighborWait;""")
        with client(browser,GAME,(files,assets),(390,844)) as p:
            launch(p,'solo')
            p.wait_for_function("!document.querySelector('#scene').hidden || !document.querySelector('#surface').hidden")
            available=p.evaluate("performance.now()")
            inspector=p.context.new_cdp_session(p)
            inspector.send('Performance.enable')
            def heap():
                return next(m['value'] for m in inspector.send('Performance.getMetrics')['metrics'] if m['name']=='JSHeapUsedSize')
            p.click('#newGame')
            roll(p)
            advance(p)
            p.wait_for_selector('main[data-screen=ready]')
            heap0=heap()
            p.evaluate('window.__renders=[]')
            roll(p,10,-.25)
            advance(p)
            frames=p.evaluate('window.__renders')
            heap1=heap()
            intervals=[b-a for a,b in zip(frames,frames[1:])]
            assert len(intervals)>3
            print(label,'boot+test setup ms / active fps / median ms / p95 ms / heap MiB before and after throw',
                  *(round(n,2) for n in (available,1000*len(intervals)/sum(intervals),median(intervals),
                                         quantiles(intervals,n=20,method='inclusive')[-1],heap0/2**20,heap1/2**20)),
                  'surface',p.evaluate("document.querySelector('#surface').hidden?'WebGL':'MeshRaster'"),flush=True)
