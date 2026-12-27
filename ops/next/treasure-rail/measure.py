"""Compare menus and the first real-time ten-second question using the same route."""
from harness import *
import statistics
inject('game.js','  controls()\n  home()', '  window.diagnostics=()=>view.stats()\n  controls()\n  home()')
def measure(p,w):
    visit(p,True)
    meta=p.evaluate("""()=>{
        const rows=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')];
        return {ms:performance.now(),heap:performance.memory.usedJSHeapSize,count:rows.length,body:rows.reduce((v,e)=>v+e.encodedBodySize,0),stats:diagnostics()}
    }""")
    print('initial',meta,flush=True)
    p.locator('#start').focus()
    p.keyboard.press('Enter')
    sample=p.evaluate("""()=>new Promise(resolve=>{
      function start(){
        const phase=document.getElementById('app').dataset.scene;
        if(phase!=='ask'){
          if(phase==='result')return resolve({expired:true});
          return requestAnimationFrame(start);
        }
      const stats=diagnostics(),begin=performance.now(),dt=[],rafs=[];
      let prev=begin,last=begin,count=stats.draws;
      function frame(){
        const now=performance.now(),latest=diagnostics();
        rafs.push(now-prev);prev=now;
        if(latest.draws>count){
          dt.push(now-last);last=now;count=latest.draws;
        }
        if(now-begin<4600)return requestAnimationFrame(frame)
        resolve({ms:now-begin,heap:performance.memory.usedJSHeapSize,stats:latest,dt,rafs})
      }
      requestAnimationFrame(frame)
      }
      start();
    })""")
    stats=sample['stats']
    dt=sample['dt']
    assert dt
    print(json.dumps({'edition':'base' if base else 'next','width':w,'start':meta,
        'heap':sample['heap'],'ms':round(sample['ms']),'frames':len(dt),'fps':round(1000*len(dt)/sample['ms'],2),
        'raf':round(1000*len(sample['rafs'])/sample['ms'],2),'frame':round(statistics.mean(dt),2),
        'p95':round(sorted(dt)[int(len(dt)*.95)],2),'worst':round(max(dt),2),'stats':stats}),flush=True)
    p.keyboard.press('ArrowRight')
    p.keyboard.press('Enter')
    p.wait_for_function("['got','fail','launch','result'].includes(document.getElementById('app').dataset.scene)",timeout=24000)
    print('PASS real-time',w,flush=True)
if __name__=='__main__':
    with browser(gl='cpu' not in sys.argv) as b:
        for size in (sizes[1],sizes[0]):
            if 'mobile' in sys.argv and size[0]>900 or 'pc' in sys.argv and size[0]<900:continue
            for i in range(3 if 'triple' in sys.argv else 1):
                with tab(b,size,go=False,motion=True) as p:measure(p,size[0])
