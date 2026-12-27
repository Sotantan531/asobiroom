"""Old vs new, same local vendor builds, same camera sweep on the same
title pose and resolution. Measure actual renders rather than counting idle
frame callbacks. Additionally measure a real withdrawal of a trial pillar.
Decoded sizes reflect Playwright routes, not compressed edge traffic.
"""
import sys,json,statistics,subprocess
from pathlib import Path
from check import candidate, package, ROOT, GAME, client, engine, select

def previous():
    _,features=package(GAME,True)
    prepare="""import {localModules,offlineFirst} from './ops/next/dependencies.mjs';
    import {readFileSync} from 'node:fs';
    const files=JSON.parse(readFileSync(process.argv[1]));
    offlineFirst(files,['gravity-crash']);
    Object.assign(files,localModules(process.env.NEXT_VENDOR));
    process.stdout.write(JSON.stringify(files));"""
    raw=subprocess.check_output(['node','--input-type=module','-e',prepare,Path(sys.argv[1]).resolve()],cwd=ROOT)
    return json.loads(raw),features

INIT="""(()=>{
  const frames=globalThis.paintLog=[];
  function spy(proto,method){
    const raw=proto[method];
    proto[method]=function(...args) {
      const result=raw.apply(this,args);
      if(this.canvas.parentElement?.id==='scene'&&
        (method==='putImageData'||!this.getParameter(this.FRAMEBUFFER_BINDING)))frames.push(performance.now());
      return result;
    };
  }
  spy(CanvasRenderingContext2D.prototype,'putImageData');
  spy(WebGL2RenderingContext.prototype,'clear');
  addEventListener('DOMContentLoaded',()=>{
    const go=document.getElementById('start');
    const check=()=>{if(go&&!go.disabled&&!globalThis.startReady)globalThis.startReady=performance.now()};
    new MutationObserver(check).observe(go,{attributes:true});
    check();
  });
})();"""

def stats(frames):
    dt=[b-a for a,b in zip(frames,frames[1:]) if b-a>1]
    assert dt,frames
    return dict(fps=1000/statistics.mean(dt),medianMs=statistics.median(dt),
                maxMs=max(dt),frames=len(dt)+1)

def run(browser,data,flat,lab=False):
    with client(browser,data,(390,844),flat=flat,init=INIT,reduced=False) as p:
        p.set_default_timeout(100000)
        p.wait_for_function('!!window.startReady&&paintLog.length>0')
        p.wait_for_timeout(300)
        res=p.evaluate("""()=>({
          ready:startReady,firstPaint:paintLog[0],
          heap:performance.memory?.usedJSHeapSize||0,
          decoded:performance.getEntriesByType('resource').reduce((s,x)=>s+x.decodedBodySize,0)
        })""")
        if lab:
            p.click('#gcOpen')
            p.click('#gcZone6')
            p.click('#gcLaunch')
            p.wait_for_selector('#blocks button:enabled')
            p.wait_for_timeout(460)
            p.evaluate("paintLog.length=0")
            select(p,33)
            p.wait_for_selector('#blocks button:enabled')
            p.wait_for_timeout(300)
            frames=p.evaluate('paintLog')
        else:
            frames=p.evaluate("""async()=>{
              const c=document.querySelector('#scene canvas');
              const send=(name,x,y)=>c.dispatchEvent(new PointerEvent(name,{pointerId:1,pointerType:'touch',clientX:x,clientY:y}));
              paintLog.length=0;
              send('pointerdown',127,161);
              for(let i=0;i<51;i++){
                const angle=i*Math.PI/25;
                send('pointermove',192+111*Math.sin(angle),234+50*Math.cos(angle));
                await new Promise(requestAnimationFrame);
              }
              send('pointerup',192,234);
              await new Promise(requestAnimationFrame);
              return paintLog;
            }""")
        res.update(**stats(frames))
        print(json.dumps({k:round(v,1) for k,v in res.items()}))

if __name__=='__main__':
    packs=[previous(),candidate()]
    with engine() as browser:
        for backend in sys.argv[4:] or ['CPU','WebGL']:
            for i in (0,1,1,0,2):
                print(backend,['old','new','tower'][i],end=' ',flush=True)
                run(browser,packs[min(i,1)],backend=='CPU',i==2)
