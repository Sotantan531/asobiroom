"""Identical seeded local break, complete game files and no external reads.
The Playwright route's resource sizes are uncompressed, not CDN billing.
"""
from check import GAME,candidate,client,engine,package,ready
import json
import statistics as st

MEASURE="""async ()=>{
 const {PoolView}=await import('./view.js?v=20261220b');
 const paint=PoolView.prototype.render;
 const moments=window.__paint=[];
 PoolView.prototype.render=function(data,...args){
   const now=performance.now();
   const out=paint.call(this,data,...args);
   if(data.phase==='game'&&data.physics.inShot)moments.push([now,performance.now()-now,Number(!!this.cachedShot)]);
   return out;
 };
 let seed=29;
 Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 return {dom:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
   js:performance.memory?.usedJSHeapSize||0,
   decoded:performance.getEntriesByType('resource').reduce((a,e)=>a+e.decodedBodySize,0)};
}"""

def run(browser,a,mode):
    with client(browser,GAME,a,(390,844),flat=mode=='software') as p:
        ready(p)
        stats=p.evaluate(MEASURE)
        p.tap('[data-player=local]')
        p.tap('#startButton')
        p.tap('#skipCoin')
        p.wait_for_selector('#aimLeft:enabled')
        p.keyboard.press('Space')
        p.wait_for_selector('#replay:not([hidden])',timeout=50000)
        times=p.evaluate('window.__paint')
        stats['jsAfter']=p.evaluate("performance.memory?.usedJSHeapSize||0")
        assert len(times)>3
        stats['frames']=len(times)
        stats['cached']=sum(t[2] for t in times)
        stats['fps']=1000*(len(times)-1)/(times[-1][0]-times[0][0])
        stats['renderMedian']=st.median(t[1] for t in times)
        stats['intervalMedian']=st.median(b[0]-a[0] for a,b in zip(times,times[1:]))
        return {k:round(v,2) for k,v in stats.items()}

if __name__=='__main__':
    data=[package(GAME,True),candidate()]
    with engine() as b:
        for mode in ['webgl','software']:
            for n in [0,1,1,0]:
                print(mode,['baseline','candidate'][n],json.dumps(run(b,data[n],mode)),flush=True)
