"""Reproducible local cold-start plus the same no-swing normal at-bat.

Use a pinned local Three revision on both sides and no remote origin. Record
actual Canvas redraws or WebGL frame clears while the plate is live. The
content sizes here are decoded resources, not compressed transfers.
"""
import json
import statistics
import subprocess
import sys
from pathlib import Path
from check import GAME,ROOT,engine,client,candidate,package

def previous():
    _,features=package(GAME,True)
    prepare="""import {localModules,offlineFirst} from './ops/next/dependencies.mjs';
    import {readFileSync} from 'node:fs';
    const files=JSON.parse(readFileSync(process.argv[1]));
    offlineFirst(files,['homerun-impact']);
    Object.assign(files,localModules(process.env.NEXT_VENDOR));
    process.stdout.write(JSON.stringify(files));"""
    raw=subprocess.check_output(['node','--input-type=module','-e',prepare,Path(sys.argv[1]).resolve()],cwd=ROOT)
    return json.loads(raw),features

INIT="""(()=>{
  const frames=globalThis.paintLog=[];
  function spy(proto,method,canvas){
    const raw=proto[method];
    proto[method]=function(...args){
      const result=raw.apply(this,args);
      if(this.canvas.id===canvas&&document.getElementById('stage')?.dataset.phase.match(/^(waiting|windup|pitch)$/))
        frames.push([performance.now(),canvas]);
      return result;
    };
  }
  spy(CanvasRenderingContext2D.prototype,'putImageData','projection');
  spy(WebGL2RenderingContext.prototype,'clear','field');
  let r=13575;
  Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
  addEventListener('DOMContentLoaded',()=>{
    const go=document.getElementById('start');
    const check=()=>{
      if(go&&!go.disabled&&!globalThis.startedAt)globalThis.startedAt=performance.now();
    };
    new MutationObserver(check).observe(go,{attributes:true});
    check();
  });
})();"""

def one(browser,pack,flat):
    with client(browser,pack,(390,844),flat=flat,init=INIT) as p:
        p.set_default_timeout(95000)
        p.wait_for_function('!!window.startedAt')
        p.wait_for_timeout(300)
        stats=p.evaluate("""()=>({
          ready:startedAt,dom:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
          usedJS:performance.memory?.usedJSHeapSize||0,
          decoded:performance.getEntriesByType('resource').reduce((s,x)=>s+x.decodedBodySize,0)
        })""")
        p.tap('#start')
        p.wait_for_function("document.getElementById('stage').dataset.phase==='returning'")
        nums=p.evaluate('window.paintLog')
        dt=[b[0]-a[0] for a,b in zip(nums,nums[1:]) if b[0]-a[0]>1]
        assert dt,(stats,nums)
        stats.update(fps=1000/statistics.mean(dt),interval=statistics.median(dt),
                     frames=len(dt)+1,software=sum(x[1]=='projection' for x in nums))
        print(json.dumps({k:round(v,2) for k,v in stats.items()}),flush=True)

if __name__=='__main__':
    sets=[previous(),candidate()]
    with engine() as browser:
        for flat in [True,False]:
            for i in (0,1,1,0):
                print('CPU' if flat else 'WebGL','new' if i else 'old',end=' ',flush=True)
                one(browser,sets[i],flat)
