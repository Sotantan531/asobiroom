"""Baseline and DEV side by side in local Chromium. No remote measurements."""
from qa import *
from statistics import median

def heap(cdp):
    cdp.send('HeapProfiler.collectGarbage')
    return cdp.send('Runtime.getHeapUsage')['usedSize']

def resource(p):
    return p.evaluate("""()=>({
      ready:Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
      decoded:performance.getEntriesByType("navigation").concat(performance.getEntriesByType("resource")).reduce((sum,row)=>sum+row.decodedBodySize,0),
      resources:performance.getEntriesByType("resource").length
    })""")

def ticks(p):
    return p.evaluate("""()=>new Promise(resolve=>{
      const timing=[];
      let first=0,last;
      function tick(now){
        if(!first)first=now;
        else timing.push(now-last);
        last=now;
        if(now-first<1700)return requestAnimationFrame(tick);
        timing.sort((a,b)=>a-b);
        resolve({fps:+(1000*timing.length/(now-first)).toFixed(1),
        dt50:+timing[Math.floor(.5*timing.length)].toFixed(1),
        dt95:+timing[Math.floor(.95*timing.length)].toFixed(1)});
      }
      requestAnimationFrame(tick);
    })""")

def benchmark(src,features,slug,ready,act):
    suites=[fixture(src,features,slug,True),fixture(src,features,slug)]
    trials=[[],[]]
    with suites[0].browser() as b:
        for i in range(3):
            for idx in [0,1] if i%2==0 else [1,0]:
                with suites[idx].tab(b,'labs/'+slug,SIZES[1],motion=True) as p:
                    cdp=p.context.new_cdp_session(p)
                    ready(p)
                    p.wait_for_timeout(230)
                    metrics=resource(p)
                    metrics['heap']=heap(cdp)
                    act(p)
                    metrics.update(ticks(p))
                    trials[idx].append(metrics)
                    print(['base','DEV'][idx],i+1,metrics,flush=True)
        for label,samples in zip(['base','DEV'],trials):
            print('median',label,{k:median(x[k] for x in samples) for k in samples[0]},flush=True)
    return suites[1]

def renderer(suite,slug):
    key='next/'+slug+'/viewer.js'
    anchor='gl.shadowMap.type=T.PCFShadowMap;'
    assert suite.files[key].count(anchor)==1
    suite.files[key]=suite.files[key].replace(anchor,anchor+'window.gpu=()=> [gl.info.memory.geometries,gl.info.memory.textures,gl.info.render.calls,gl.info.render.triangles];')
    with suite.browser() as b:
        with suite.tab(b,'labs/'+slug,SIZES[1],motion=True) as p:
            cdp=p.context.new_cdp_session(p)
            expect(p.locator('#coastOpen')).to_be_visible()
            counts=[]
            baseline=resource(p)
            for i in range(6):
                p.tap('#coastOpen')
                expect(p.locator('#portWorld')).to_have_attribute('data-ready','1',timeout=32000)
                frame(p)
                live=p.evaluate('gpu()')
                assert live[0]>0
                if not i:
                    print('loaded on demand',resource(p)['decoded']-baseline['decoded'],'bytes',flush=True)
                p.tap('#portClose')
                p.wait_for_timeout(140)
                g,t=p.evaluate('gpu()')[:2]
                assert g==0,g
                counts.append([g,t])
                print('cycle',i+1,'live',live,'hidden',counts[-1],'heap',heap(cdp),flush=True)
            assert counts.count(counts[0])==6
            print('PASS disposal for 6 openings',flush=True)
            p.evaluate("""()=>document.querySelector('#portWorld').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()""")
            expect(p.locator('#portWorld')).to_have_attribute('data-engine','canvas')
            p.tap('#coastOpen')
            expect(p.locator('#portWorld')).to_have_attribute('data-ready','1')
            p.tap('#portNext')
            assert p.evaluate("document.getElementById('machine').dataset.phase==='ready'")
            print('PASS context lost while hidden / re-open in software / play',flush=True)
        suite.files[key]='throw new Error("offline");'
        with suite.tab(b,'labs/'+slug,SIZES[1]) as p:
            p.tap('#coastOpen')
            expect(p.locator('.portFallback')).to_be_visible()
            p.tap('#portNext')
            p.tap('#action')
            print('PASS viewer unavailable / text fallback / first spin',flush=True)

if __name__=='__main__':
    src,features,*_=sys.argv[1:]
    slug='life-jackpot'
    def ready(p):
        p.wait_for_function("!!document.querySelector('#begin').onclick")
    def act(p):
        p.tap('#begin')
        p.tap('#action')
    suite=benchmark(src,features,slug,ready,act)
    renderer(suite,slug)
