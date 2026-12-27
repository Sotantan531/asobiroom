"""Compare like-for-like first question in Chromium. Local files, no remote traffic.
PYTHONPATH=ops/next python -B ops/next/zero-dive/performance.py candidate.json features.mjs dir before.json
"""
from qa import run
from pathlib import Path
import json,gzip,sys,statistics,base64

def measure(t,files):
    t.files=files
    t.visits.clear()
    # Count a real draw once per frame, inside the reduced-to-30-Hz game loop.
    src=files['zero-dive/sea.js']
    assert src.count('    submarine(speed,scan);')==1
    files['zero-dive/sea.js']=src.replace('    submarine(speed,scan);','    submarine(speed,scan); if(globalThis.steady)steady.push(performance.now());')
    p=t.launch('/dev/refresh/zero-dive/',w=390,h=844,reduce=False)
    p.locator('#startBtn').wait_for()
    timing=p.evaluate("""()=>{const n=performance.getEntriesByType('navigation')[0];return [n.domContentLoadedEventEnd,n.loadEventEnd,n.responseEnd,devicePixelRatio]}""")
    sizes=[]
    for path in set(t.visits):
        pth=path.removeprefix('/dev/refresh/')
        if pth.endswith('/'):pth+='index.html'
        if pth not in files:continue
        body=src if pth=='zero-dive/sea.js' else files[pth]
        sizes.append(len(base64.b64decode(body)) if pth.endswith(('.png','.webp','.mp3')) else len(gzip.compress(body.encode(),mtime=0)))
    p.locator('#startBtn').click()
    p.locator('#skipLaunch').click()
    p.wait_for_function("()=>document.querySelector('.frame').inert===false")
    p.wait_for_timeout(450)
    p.evaluate('()=>{window.steady=[]}')
    p.wait_for_timeout(2700)
    stack=p.evaluate('()=>steady')
    client=p.context.new_cdp_session(p)
    heap=client.send('Runtime.getHeapUsage')
    delta=[b-a for a,b in zip(stack,stack[1:])]
    assert len(delta)>1
    row={'fps':round(1000/statistics.mean(delta),1),'median_ms':round(statistics.median(delta),1),
        'p95_ms':round(sorted(delta)[int(.95*len(delta))],1),'heap_MB':round(heap['usedSize']/1e6,2),
        'gzip_game_B':sum(sizes),'DCL_ms':round(timing[0],1),'DPR':timing[3],'frames':len(stack)}
    p.context.close()
    files['zero-dive/sea.js']=src
    return row
with run() as t:
    after=t.files;before=json.loads(Path(sys.argv[4]).read_text())
    data={'before':[],'after':[]}
    for order in [('before','after'),('after','before'),('before','after')]:
        for label in order:
            row=measure(t,before if label=='before' else after)
            print(label,row,flush=True)
            data[label].append(row)
    for label,samples in data.items():
        print('median',label,{key:statistics.median(row[key] for row in samples) for key in samples[0]})
