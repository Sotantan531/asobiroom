from playwright.sync_api import sync_playwright
import json,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page()
 p.set_default_timeout(180000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
 p.goto('http://127.0.0.1:'+str(int(os.getenv('PORT','5129')))+'/tools/hud.html?fast=1')
 out=p.evaluate("""async()=>{
 const {loadView,loadSim}=await import('/src/mini/registry.ts');
 const {loadStage}=await import('/src/mini/entries.ts');
 await import('/src/ui/mini.css');
 const {miniScreen}=await import('/src/ui/mini.ts');
 const {createMatch}=await import('/src/game/engine.ts');
 let sims=new Set(), views=new Set();
 document.querySelector('#ui').innerHTML='';
 await document.fonts.ready;
 for(let i=1;i<=70;i++){
   const [a,b]=await Promise.all([loadSim(i),loadView(i)]);
   const obj=a(i,42,[0,1,2,3]);
   if(!obj||typeof b!=='function')throw new Error('no game '+i);
   sims.add(obj.constructor); views.add(await loadStage[i]());
 }
 const ctx=document.createElement("canvas").getContext('webgl2');
 const gpu=!!navigator.gpu;
 let info={};
 try{
 const adapter=await navigator.gpu?.requestAdapter();
 info={available:!!adapter, fallback:adapter?.info.isFallbackAdapter,arch:adapter?.info.architecture};
 }catch(e){info={error:String(e)}}
 const measured={sims:sims.size,views:views.size,WebGL2:!!ctx,WebGPU:gpu,adapter:info};
 window.checkHeadings=async()=>{
 const collisions=[];
 const div=document.querySelector('#ui');
 for(let i=1;i<=70;i++){
  const s=createMatch({humans:1,game:i,mode:'free',level:2,heroes:[0,1,2,3]},4);
  div.innerHTML=miniScreen(s,0,false);
  const bounds=(q)=>div.querySelector(q).getBoundingClientRect();
  const a=bounds('.bandeau'),b=bounds('.liveStats');
  if(a.right>b.left+1&&a.bottom>b.top+1&&b.bottom>a.top+1)
    collisions.push([i,Math.round(a.right-b.left)]);
 }
 return collisions;
 };
 return measured;
 }""")
 out['cast']=p.evaluate("async()=> (await import('/tools/world/crew.ts')).crewProbe()")
 assert out['cast']=={'samples':288,'issues':[]},out['cast']
 out['overlaps']={}
 for w,h in [(1280,720),(844,390),(667,375),(390,844),(768,668)]:
    p.set_viewport_size({'width':w,'height':h})
    out['overlaps'][str(w)+'x'+str(h)]=p.evaluate('checkHeadings()')
 print(json.dumps(out,indent=2))
 assert out['views']==out['sims']==70 and not errors,errors
 assert not any(out['overlaps'].values()),out['overlaps']
 b.close()
