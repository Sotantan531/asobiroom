"""Measure the same standard practice shot in both builds in local Chromium."""
from browser import *
import statistics
def run(p,size,gl):
    stage(p);traces(p)
    start=p.evaluate("""()=>{
      const entries=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')];
      return {ms:performance.now(),count:entries.length,body:entries.reduce((v,e)=>v+e.encodedBodySize,0),
        transfer:entries.reduce((v,e)=>v+e.transferSize,0),heap:performance.memory?.usedJSHeapSize};
    }""")
    p.locator('#levelCards button').first.click();click(p,'trial');stage(p,'play')
    tune(p,0,134.4)
    p.evaluate("""()=>{
      window.__qaTimes=[];
      document.querySelector('#cast').addEventListener('click',()=>{
        const tick=t=>{
          window.__qaTimes.push(t);
          if(document.querySelector('#app').dataset.page==='play')requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },{once:true});
    }""")
    click(p,'cast');stage(p,'study')
    p.wait_for_timeout(180)
    times=p.evaluate('window.__qaTimes')
    end=p.evaluate('performance.memory?.usedJSHeapSize')
    dt=[b-a for a,b in zip(times,times[1:]) if b>a]
    print(json.dumps({'edition':'base' if base else 'next','gl':gl,'width':size[0],'start':start,'heapEnd':end,
        'frames':len(dt),'fps':round(1000/statistics.mean(dt),2),'frame':round(statistics.mean(dt),2),
        'p95':round(sorted(dt)[int(len(dt)*.95)],2),'worst':round(max(dt),2)}),flush=True)
if __name__=='__main__':
    gl='gl' in sys.argv
    with suite.browser(gl=gl) as b:
        for size in [SIZES[0],SIZES[1]]:
            for i in range(3 if 'triple' in sys.argv else 1):
                with suite.tab(b,path,size) as p:run(p,size,gl)
