"""In-memory renderer comparison, same camera path. Synthetic, not a device FPS score.
python3 -B ops/next/sector-04/performance.py DEV_REFRESH_JSON DEV_FEATURES_MJS
"""
import gzip,json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'sector-common'))
from offline import bundle,launch,context,ORIGIN
from playwright.sync_api import sync_playwright
before=json.loads(Path(sys.argv[1]).read_text())
after,assets=bundle(sys.argv[1],sys.argv[2],'sector-04')
directory='labs/sector-04/'
url=ORIGIN+'/dev/refresh/'+directory

def run(browser,data):
    files=dict(data)
    gzipSize=sum(len(gzip.compress(v.encode(),compresslevel=9))
        for k,v in data.items() if k.startswith((directory,'next/sector-common/','next/sector-04/')))
    files[directory+'index.html']="""<!doctype html><meta charset=utf-8>
      <style>body{width:100vw;height:100vh;margin:0}canvas{position:absolute;width:100%;height:100%;left:0;top:0}</style>
      <canvas id=a></canvas><canvas id=b></canvas>"""
    files[directory+'render.js']=files[directory+'render.js'].replace('    get gl() {',
        '    snapshot:()=>[gpu.info.render,gpu.info.memory], get gl() {')
    ctx,page,errors=context(browser,files,assets,768,432)
    try:
        page.goto(url)
        outcome=page.evaluate("""async()=>{
          const started=performance.now();
          const {renderer}=await import('./render.js');
          const {mission}=await import('./route.js');
          const g=mission('normal',()=>{},()=>.32);
          const canvas=document.querySelector('#a');
          const stage=renderer(canvas,document.querySelector('#b'),()=>{});
          const ctx=canvas.getContext('webgl2'),pixel=new Uint8Array(4);
          const sync=()=>ctx.readPixels(0,0,1,1,ctx.RGBA,ctx.UNSIGNED_BYTE,pixel);
          const motion={t:0,cut:0,echo:0,fov:0,bob:0,step:0,power:.292,reduce:true};
          stage.draw(null,'title',motion);sync();
          const first=performance.now()-started;
          Object.assign(g,{room:null,yaw:Math.PI,pitch:-.115});
          g.enemies=[{x:7.4,z:13.27},{x:8.65,z:17.48},{x:6.3,z:24.7}];
          const results={};
          for(const dark of [false,true]){
            g.power={power:motion.power=dark?0:1,dark};
            for(let batch=0;batch<2;batch++){
              const costs=[];
              for(let i=0;i<12;i++){
                g.time+=1/60;g.player.x=7.39;g.player.z=7.65+.089*i;
                const t=performance.now();
                const drawn=stage.draw(g,'play',motion,1/60);sync();
                if(!drawn)throw Error('stationary frame');
                if(i>1)costs.push(performance.now()-t);
              }
              costs.sort((a,b)=>a-b);
              const [r,m]=stage.snapshot();
              results[(dark?'blackout':'corridor')+batch]={
                medianMs:Math.round((costs[4]+costs[5])*5)/10,
                calls:r.calls,triangles:r.triangles,...m};
            }
          }
          stage.dispose();
          return {startupMs:Math.round(first),...results,afterDispose:stage.snapshot()[1]};
        }""")
        assert not errors,errors
        for k in ['corridor','blackout']:
            for prop in ['calls','triangles','geometries','textures']:
                assert outcome[k+'0'][prop]==outcome[k+'1'][prop],outcome
        assert not sum(outcome['afterDispose'].values()),outcome
        return dict(gzip=gzipSize,**outcome)
    finally:ctx.close()

with sync_playwright() as pw:
    b=launch(pw)
    try:
        for name,data in [('before',before),('after',after),('after',after),('before',before)]:
            print(name,json.dumps(run(b,data)),flush=True)
    finally:b.close()
