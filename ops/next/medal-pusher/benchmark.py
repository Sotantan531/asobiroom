"""Local decoded size, loading and frame timing. No production events.
The physical equivalence test is separate (physics.mjs)."""
from statistics import median
from collections import Counter
from urllib.parse import urlsplit
import gzip,json
from check import (sys, candidate, engine, GAME, client, wait, ready, press, snap, ROOT)

def baseline(final):
    files,features=final
    files=dict(files)
    original=json.load(open(sys.argv[1]))
    for k,v in original.items():
        if not k.startswith(GAME+'/'):continue
        files[k]=v.replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
                           '/dev/refresh/next/vendor/three-0.170.0.js').replace(
            'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js',
            '/dev/refresh/next/vendor/cannon-es-0.20.0.js')
    return files,features

def footprint(cdp):
    cdp.send('HeapProfiler.collectGarbage')
    data={row['name']:row['value'] for row in cdp.send('Performance.getMetrics')['metrics']}
    return {'heapMiB':round(data['JSHeapUsedSize']/1048576,2),
        'nodes':data['Nodes'],'listeners':data['JSEventListeners']}

class RequestBook(dict):
    """The loader reads one dictionary item per actual route fulfillment.
    Includes ES modules fetched inside the dedicated physics worker."""
    def __init__(self,assets):
        super().__init__(assets)
        self.requests=Counter()

    def __getitem__(self,key):
        value=super().__getitem__(key)
        self.requests[key]+=1
        return value

def resources(p,package):
    data=p.evaluate("""()=>{
      const docs=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]
        .filter(e=>e.name.startsWith(location.origin+'/'));
      return {paths:docs.map(e=>new URL(e.name).pathname),calls:docs.length,
        decoded:docs.reduce((s,e)=>s+e.decodedBodySize,0)};
    }""")
    paths=data.pop('paths')
    files,features=package
    page=Counter()
    for key in paths:
        plain=key.removeprefix('/dev/refresh/')
        if plain.endswith('/'):plain+='index.html'
        page[plain]+=1
    data['pageCalls']=data.pop('calls')
    # Independent Python-side route counts include Worker requests that
    # Resource Timing omits from the outer document. Include static images
    # supplied directly by the offline harness from the source tree.
    payload=[]
    data['omitted']=[]
    for key,n in (files.requests | page).items():
        if key in files:body=files.get(key).encode()
        elif key.startswith('/dev/platform/features/'):body=features.get(key.removeprefix('/dev/platform/features/'))[1]
        else:
            path=(ROOT/key).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file() or path.suffix not in ['.png','.webp','.svg','.jpg']:
                data['omitted'].append(key);continue
            body=path.read_bytes()
        payload.extend([body]*n)
    data['calls']=len(payload)
    data['source']=sum(map(len,payload))
    data['gzipEstimate']=sum(len(gzip.compress(s)) for s in payload)
    return data

def measure(browser,package,flat):
    init="""document.addEventListener('DOMContentLoaded',()=>{
      const b=document.querySelector('#start');
      const watch=()=>{
        if(!b.disabled&&!window.readyAt){
          window.readyAt=performance.now();
          requestAnimationFrame(()=>{window.paintedAt=performance.now()});
        }
      };
      watch();new MutationObserver(watch).observe(b,{attributes:true});
    })"""
    package=(RequestBook(package[0]),package[1])
    with client(browser,GAME,package,(390,844),flat=flat,reduced=False,init=init) as p:
        ready(p)
        cdp=p.context.new_cdp_session(p)
        cdp.send('Performance.enable')
        p.wait_for_function('typeof window.paintedAt==="number"')
        env=p.evaluate("""()=>{
          const c=document.querySelector('#canvas'),gl=c.getContext('webgl2');
          const tag=gl?.getExtension('WEBGL_debug_renderer_info');
          return {ready:Math.round(window.readyAt),paint:Math.round(window.paintedAt),
            renderer:gl?(tag?gl.getParameter(tag.UNMASKED_RENDERER_WEBGL):'WebGL2'):'Canvas2D',
            viewport:[innerWidth,innerHeight,devicePixelRatio],agent:navigator.userAgent};
        }""")
        assert ('Canvas2D'==env['renderer'])==flat
        entry=resources(p,package)
        init=footprint(cdp)
        values=p.evaluate("""async ()=>{
          await new Promise(requestAnimationFrame);
          document.querySelector('#start').click();
          const dt=[],stage=document.querySelector('#canvas');
          const start=performance.now();
          let last=null,thrown=false;
          return new Promise(done=>{
            const loop=t=>{
              if(last!==null&&t>last)dt.push(t-last);
              last=t;
              const elapsed=t-start;
              if(!thrown&&elapsed>100){
                for(const side of ['L','R'])document.querySelector('#drop'+side).click();
                thrown=true;
              }
              if(elapsed>=4050&&dt.length>=6){
                done({dt,width:stage.width,height:stage.height});return;
              }
              requestAnimationFrame(loop);
            };
            requestAnimationFrame(loop);
          });
        }""")
        dt=values.pop('dt')
        values.update(frames=len(dt),fps=round(1000*len(dt)/sum(dt),2),
                      slowest=round(1000/max(dt),2),medianMs=round(median(dt),2),
                      p95ms=round(sorted(dt)[int(len(dt)*.95)],2))
        print(json.dumps({**env,**values,'traffic':entry,'menu':init,'play':footprint(cdp)}),flush=True)

def before(browser,package):
    for w,h in [(390,844),(1366,768)]:
        with client(browser,GAME,package,(w,h),flat=False) as p:
            ready(p);snap(p,'before-'+str(w))
            press(p,'start');wait(p,'#play');snap(p,'before-play-'+str(w))

if __name__=='__main__':
    after=candidate();legacy=baseline(after)
    with engine() as browser:
        if sys.argv[4]=='before':before(browser,legacy)
        else:
            for idx in range(2):
                steps=[('legacy',legacy,False),('candidate',after,False),('canvas',after,True)]
                if idx:steps.reverse()
                for k,package,flat in steps:
                    print(idx,k,flush=True)
                    measure(browser,package,flat)
