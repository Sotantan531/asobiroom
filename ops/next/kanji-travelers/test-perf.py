"""Controlled local cold launches of the same original 桜 reference stage."""
import sys
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

from portal_fixture import launch, page, portal, mount

# Expose the existing counters to this browser only. Regular game clock.
probe = """()=>new Promise(resolve=>{
  const d=viewStats().draws, times=[];
  let t0=performance.now(), last=t0;
  function frame(){
    const now=performance.now();
    times.push(now-last);last=now;
    if(now-t0<5000)return requestAnimationFrame(frame);
    times.sort((a,b)=>a-b);
    const value=p=>times[Math.min(times.length-1,Math.floor(times.length*p))],
      stats=viewStats();
    resolve({
      phase:document.querySelector('#stage').dataset.phase,
      samplingMs:now-t0, frames:times.length,
      avgRaf:times.length*1000/(now-t0), drawRate:(stats.draws-d)*1000/(now-t0),
      minRaf:1000/value(1), avgMs:(now-t0)/times.length,p95Ms:value(.95),
      heap:performance.memory.usedJSHeapSize,stats
    })
  }
  requestAnimationFrame(frame)
})"""
traffic = """()=>{
  const entries=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')];
  const sum=key=>entries.reduce((n,e)=>n+e[key],0);
  return {
    firstMs:performance.now(), loadMs:entries[0].loadEventEnd,
    requests:entries.length, raw:sum('decodedBodySize'), transport:sum('transferSize'),
    paths:entries.map(e=>new URL(e.name).pathname.replace('/dev/kanji-travelers/',''))
  }
}"""


def measure(browser, root, bundle, dest, label, w, h):
    source = json.loads(Path(bundle).read_text())['kanji-travelers/game.js']
    before = 'scene.quality(+'
    assert source.count(before)==1
    source = source.replace(before, 'window.viewStats=scene.stats;scene.quality(+')
    with page(browser, root, w=w,h=h,touch=w<540,ready=False) as (p, _):
        p.route(root+mount+'game.js',lambda r:r.fulfill(body=source,content_type='text/javascript'))
        page_url=root+mount
        p.goto(page_url)
        p.locator('#courses button').first.wait_for()
        p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))")
        menu=p.evaluate(traffic)
        p.goto(page_url+'?scene=kana')
        p.wait_for_function("""!!window.viewStats&&document.querySelector('#stage').dataset.phase==='play'
            && parseFloat(document.querySelector('#clock strong').textContent)<15.9""")
        stage=p.evaluate(traffic)
        p.wait_for_timeout(650)
        play=p.evaluate(probe)
        assert play['phase']=='play',play
        cdp=p.context.new_cdp_session(p)
        cdp.send('HeapProfiler.collectGarbage')
        play['gcHeap']=cdp.send('Runtime.getHeapUsage')['usedSize']
        record=dict(label=label,width=w,height=h,menu=menu,stage=stage,play=play)
        dest.joinpath(label+'-'+str(w)+'.json').write_text(json.dumps(record,ensure_ascii=False,indent=2))
        for row in [menu,stage]: del row['paths']
        print('PASS',json.dumps(record),flush=True)


source,directory,output=sys.argv[1:4]
assert sys.argv[4:] in ([],['--reverse'],['--candidate-first'])
reverse = '--reverse' in sys.argv[4:]
extra = '--candidate-first' in sys.argv[4:]
out=Path(output)
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=launch(pw)
    try:
        print('Chromium',browser.version)
        series=[(390,844,['original','candidate']),(1440,900,['candidate','original'])]
        for w,h,pair in reversed(series) if reverse else series:
            for name in reversed(pair) if reverse or extra else pair:
                bundle=Path(directory)/(name+'.json')
                with portal(source,bundle) as (root,hits,broken):
                    measure(browser,root,bundle,out,name,w,h)
                    assert not broken,broken
    finally:
        browser.close()
