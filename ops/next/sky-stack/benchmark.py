"""Collect matched local Chromium probes, no production metrics or network."""
from check import client,engine,candidate,desk,launch,abort,drop,advance
import json

def stats(p,count=92):
    return p.evaluate("""count=>new Promise(resolve=>{
      const gaps=[];
      let last;
      const sample=t=>{
        if(last&&t>last)gaps.push(t-last);
        last=t;
        if(gaps.length<count)return requestAnimationFrame(sample);
        const hz=1000*gaps.length/gaps.reduce((a,b)=>a+b,0);
        gaps.sort((a,b)=>a-b);
        const entries=performance.getEntriesByType('resource');
        resolve({frames:count,fps:+hz.toFixed(1),slowest:+(1000/gaps.at(-1)).toFixed(1),
          median_ms:+gaps[Math.floor(gaps.length*.50)].toFixed(1),
          p95_ms:+gaps[Math.floor(gaps.length*.95)].toFixed(1),
          requests:entries.length,source_bytes:entries.reduce((n,e)=>n+e.decodedBodySize,0),
          heap:performance.memory?.usedJSHeapSize});
      };
      requestAnimationFrame(sample);
    })""",count)

def cycle(p,cdp):
    p.wait_for_selector('#start:enabled')
    init=round(p.evaluate('performance.now()'),1)
    assert p.evaluate("!document.documentElement.hasAttribute('data-asobi-boot')")
    p.click('#start')
    print('ordinary',init,json.dumps(stats(p)))
    p.evaluate("document.querySelector('#quit').click()")
    if not p.is_visible('#skOpen'):return
    before=p.evaluate('performance.now()')
    desk(p)
    elapsed=round(p.evaluate('performance.now()')-before,1)
    launch(p)
    print('crane',elapsed,json.dumps(stats(p)))
    abort(p)
    for i in range(7):
        launch(p)
        drop(p,True)
        advance(p)
        p.click('#skReplay')
        p.click('#skCloseClip')
        p.click('#skExit')
        if i in [0,3,6]:
            cdp.send('HeapProfiler.collectGarbage')
            metrics=cdp.send('Memory.getDOMCounters')
            heap=cdp.send('Runtime.getHeapUsage')
            print('retained cycle',i+1,metrics,heap['usedSize'])

if __name__=='__main__':
    orig,new=candidate(True),candidate()
    with engine() as browser:
        for i in range(2):
            for label,assets in [('classic',orig),('patched',new)]:
                print('pair',i,label)
                with client(browser,assets,(390,844),reduced=False) as p:
                    cycle(p,p.context.new_cdp_session(p))
