"""Alternating cold Chromium trials, exact legacy sources and matching locally
cached Three.js. Compare identical endless gameplay separately from the port.
Uses SwiftShader; not a mobile GPU or a network speed test.
"""
import base64,gzip,hashlib,json,statistics,sys,tarfile
from collections import Counter
from pathlib import Path
from qa import run

page='/dev/refresh/next/gymkhana/index.html'
root=Path(sys.argv[4])
before=(root/'gymkhana.html').read_bytes()
vendor=(root/'vendor/three-0.186.1.tgz')
assert hashlib.sha256(before).hexdigest()=='7dc0244835c668e9888db385b8a236e02043ef9e99d3203afe46c5962257a05e'
assert hashlib.sha256(vendor.read_bytes()).hexdigest()=='8cd068708ea44f2c73c944b1cead2ba2f0d5c15c8fc194e5700f4e4f4a033fe7'
original={'next/gymkhana/index.html':before.decode().replace(
  'https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js','./three.module.js')}
with tarfile.open(vendor) as archive:
    for file in ['three.module.js','three.core.js']:
        raw=archive.extractfile('package/build/'+file).read().decode()
        original['next/gymkhana/'+file]=raw
def bytes_for(t,u):
    name=u.removeprefix('/dev/refresh/')
    if name in t.files:
        data=t.files[name]
        if name.endswith(('.mp3','.woff2','.webp','.png')):data=base64.b64decode(data)
        else:data=data.encode()
        return len(gzip.compress(data,compresslevel=9))
    shared=t.features.get(u.removeprefix('/dev/platform/features'))
    if shared:return len(base64.b64decode(shared[1]))
    if name=='icon-192.png':return Path(name).stat().st_size
    raise AssertionError(u)

instrument="""(()=>{
  const stats=window.__renderMeasures={draws:0,frames:0,first:0};
  const proto=WebGL2RenderingContext.prototype;
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const before=proto[name];
    proto[name]=function(...args){
      if(!stats.first)stats.first=performance.now();
      stats.draws++;
      return before.apply(this,args);
    };
  }
  const observer=new MutationObserver(()=>{
    if(!document.querySelector('%s'))return;
    performance.mark('qa-ready');observer.disconnect();
  });
  observer.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
})()"""
measure="""()=>new Promise(resolve=>{
  const stats=window.__renderMeasures;
  let frames=[],draw=[],last,start,old=stats.draws;
  function capture(t){
    const calls=stats.draws-old;old=stats.draws;
    if(calls){
      if(last){frames.push(t-last);draw.push(calls);}
      last=t;start??=t;
    }
    if(!start||t-start<3700||frames.length<5){requestAnimationFrame(capture);return;}
    frames.sort((a,b)=>a-b);draw.sort((a,b)=>a-b);
    const avg=frames.reduce((a,b)=>a+b,0)/frames.length;
    const nav=performance.getEntriesByType('navigation')[0];
    resolve({dcl:nav.domContentLoadedEventEnd,first:stats.first,ready:performance.getEntriesByName('qa-ready')[0].startTime,
      heapMB:performance.memory.usedJSHeapSize/1e6,fps:1000/avg,slowest:1000/frames.at(-1),avgMs:avg,
      p95Ms:frames[Math.floor(.95*frames.length)],calls:draw[Math.floor(.5*draw.length)]});
  }
  requestAnimationFrame(capture);
})"""
def evaluate(t,updated,label,w,h,round_):
    t.files=original if label=='old' else updated
    t.visits.clear()
    selector='#startBtn:enabled' if label=='old' else '#portStart'
    p=t.launch(page,w=w,h=h,reduce=False,init=instrument%selector)
    p.set_default_timeout(55000)
    p.locator(selector).wait_for()
    p.wait_for_timeout(360)
    counts=Counter(t.visits)
    if label=='old':p.click('#startBtn')
    elif label=='endless':p.click('#portEndless')
    else:
        p.click('#portStart');p.click('#portDrive')
        p.wait_for_function('Number(document.querySelector("#elapsed").textContent)>.15',timeout=60000)
    p.wait_for_timeout(270)
    perf=p.evaluate(measure)
    perf['requests']=sum(counts.values())
    perf['gzip']=sum(bytes_for(t,u)*n for u,n in counts.items())
    perf['canvasPixels']=p.evaluate('[...document.querySelectorAll("#stage canvas")].find(n=>!n.hidden).width*[...document.querySelectorAll("#stage canvas")].find(n=>!n.hidden).height')
    print(round_,label,w,json.dumps({k:round(v,2) for k,v in perf.items()}),flush=True)
    p.context.close()
    return perf

out={}
with run(webgl=True) as t:
    updated=t.files
    repeat=int(sys.argv[5]) if len(sys.argv)>5 else 3
    for w,h in [(390,844),(1366,768)]:
        for n in range(repeat):
            for label in (['old','endless','tour'] if n%2==0 else ['tour','endless','old']):
                perf=evaluate(t,updated,label,w,h,n)
                out.setdefault(str(w)+'-'+label,[]).append(perf)
        for key,values in out.items():
            if key.startswith(str(w)+'-'):
                print('median',key,json.dumps({k:round(statistics.median(v[k] for v in values),2) for k in values[0]}),flush=True)
    (t.output/'times.json').write_text(json.dumps(out))
