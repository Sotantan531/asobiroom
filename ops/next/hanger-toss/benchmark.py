"""Same local level-1 cast. Bytes are decoded resources, not CDN transfers."""
import json
import statistics
from check import GAME,engine,client,candidate,package

INIT="""(()=>{
  const log=globalThis.paintLog=[];
  const raw=CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect=function(...args){
    const result=raw.apply(this,args);
    if(this.canvas.id==='surface'&&globalThis.sampling)log.push(performance.now());
    return result;
  };
  addEventListener('DOMContentLoaded',()=>{
    const app=document.getElementById('app');
    if(!app)return;
    const record=()=>{
      if(app.dataset.page==='detail'&&!window.firstReady)window.firstReady=performance.now();
    };
    new MutationObserver(record).observe(app,{attributes:true,attributeFilter:['data-page']});
    record();
  });
})();"""

def one(browser,pack,flat):
    with client(browser,GAME,pack,(390,844),flat=flat,query='?level=1',init=INIT) as p:
        p.wait_for_selector('#start')
        p.wait_for_timeout(180)
        stats=p.evaluate("""()=>({
          ready:window.firstReady,dom:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
          usedJS:performance.memory?.usedJSHeapSize||0,
          decoded:performance.getEntriesByType('resource').reduce((s,x)=>s+x.decodedBodySize,0)
        })""")
        p.tap('#start')
        p.tap('#fineMode')
        p.fill('#force','134.4')
        p.locator('#force').blur()
        p.evaluate("()=>{window.sampling=true;document.getElementById('cast').click()}")
        p.wait_for_selector('#end')
        nums=p.evaluate('window.paintLog')
        dt=[b-a for a,b in zip(nums,nums[1:]) if b-a>1]
        assert dt,(stats,nums)
        stats.update(fps=1000/statistics.mean(dt),interval=statistics.median(dt),frames=len(dt)+1)
        print(json.dumps({k:round(v,2) for k,v in stats.items()}),flush=True)

if __name__=='__main__':
    sets=[package(GAME,True),candidate()]
    with engine() as browser:
        for flat in [True,False]:
            for i in (0,1,1,0):
                print('CPU' if flat else 'WebGL','new' if i else 'old',end=' ',flush=True)
                one(browser,sets[i],flat)
