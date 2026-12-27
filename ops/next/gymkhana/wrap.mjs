// Batch only the stationary scenery in each original section, by its
// existing geometry and paint. The same objects remain collision proxies.
function batchDecor(THREE){
  const batches=new Set(),pool=new Map();
  const stationary=new Set(['barrier','line','light','container','containerTop']);
  return {
    install(section){
      const bins=new Map();
      section.batches=[];
      for(const {key,o} of section.parts){
        if(!stationary.has(key)||!o.isMesh)continue;
        const id=o.geometry.uuid+'/'+o.material.uuid;
        if(!bins.has(id))bins.set(id,[]);
        bins.get(id).push(o);
      }
      for(const [id,items] of bins){
        if(items.length<2)continue;
        const size=2**Math.ceil(Math.log2(items.length));
        const key=id+'-'+size;
        const batch=pool.get(key)?.pop()||
          new THREE.InstancedMesh(items[0].geometry,items[0].material,size);
        batches.add(batch);
        batch.count=items.length;
        items.forEach((o,i)=>{
          o.visible=false;o.updateMatrix();
          batch.setMatrixAt(i,o.matrix);
        });
        batch.instanceMatrix.needsUpdate=true;
        batch.computeBoundingSphere();
        section.group.add(batch);
        section.batches.push({key,batch});
      }
    },
    release(section){
      for(const {key,batch} of section.batches){
        batch.removeFromParent();
        if(!pool.has(key))pool.set(key,[]);
        pool.get(key).push(batch);
      }
      section.batches.length=0;
    },
    dispose(){
      for(const b of batches)b.dispose();
      pool.clear();batches.clear();
    }
  };
}

// Preserve the car, grip physics, engine audio, timing and all five kinds
// of classic section. Anchor each change to the original approved build.
export function endless(script){
  let js=script;
  function edit(a,b){
    if(js.split(a).length!==2)throw Error('Review gymkhana '+a.slice(0,50));
    js=js.replace(a,()=>b);
  }
  edit("from 'https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js';",
    "from './three.js';\n"+
    "const {clock}=window.AsobiRoom;\n"+
    "const {performance,requestAnimationFrame}=clock;\n"+
    "let parked=true,driving=false,normal=true,frame=0;\n");
  edit("const pools=new Map(),active=[];",
    "const decor=("+batchDecor.toString()+")(THREE);\nconst pools=new Map(),active=[];");
  edit("active.push(s);return s}","decor.install(s);active.push(s);return s}");
  edit("function recycle(s){scene.remove(s.group);","function recycle(s){decor.release(s);scene.remove(s.group);");
  edit("new THREE.WebGLRenderer({antialias:",
    "new THREE.WebGLRenderer({canvas:stage.querySelector('canvas[data-yard]'),antialias:");
  edit("master.connect(actx.destination)","master.connect(AsobiRoom.output(actx,'effects'))");
  edit("const activeAudio=mode==='playing';","const activeAudio=driving||!parked&&mode==='playing';");
  edit("activeAudio?.12:.025","activeAudio?.12:0");
  edit("window.addEventListener('keydown',e=>{if(","window.addEventListener('keydown',e=>{if(parked||clock.paused||e.target.closest?.('button,input,select,textarea'))return;if(");
  edit("if(mode!=='playing'||pointer)return","if(parked||clock.paused||mode!=='playing'||pointer)return");
  edit("return {steer,drift:requestDrift}","return {steer:normal?-steer:steer,drift:requestDrift}");
  edit("try{best=Number(localStorage.getItem('asobi-gymkhana-best')||0)||0}catch(e){}",
    "const pb='asobi-gymkhana-best';\n"+
    "function existing(){try{const raw=localStorage.getItem(pb);return raw===null?0:/^(?:0|[1-9]\\d{0,12})$/.test(raw)?Number(raw):null}catch{return null}}\n"+
    "best=existing()||0;");
  edit("if(achieved>best){best=achieved;try{localStorage.setItem('asobi-gymkhana-best',String(best))}catch(e){}}",
    "const save=()=>{const value=existing();if(value!==null&&achieved>value){try{localStorage.setItem(pb,String(achieved))}catch{}}};"+
    "if(navigator.locks?.request)navigator.locks.request(pb,save).catch(()=>{});else save();"+
    "best=Math.max(achieved,best,existing()||0);"+
    "AsobiNext.finish({mode:'endless',label:'エンドレスドリフト',score:achieved,won:maxSec>0,highlight:maxCombo>=4});");
  edit("function reset(){seed=9147;","function reset(){if(parked)return;seed=9147;lastSteer=0;lastTick=performance.now();");
  edit("function resumeGame(){mode='playing';","function resumeGame(){keys.clear();lastTick=performance.now();mode='playing';");
  edit("ui.overlay.classList.add('hidden');ui.pause.textContent='Ⅱ';ensureSections();updateHUD();beginAudio()",
    "ui.overlay.classList.add('hidden');ui.pause.textContent='Ⅱ';ensureSections();updateHUD();beginAudio();document.activeElement?.blur?.()");
  edit("function animate(now){requestAnimationFrame(animate);",
    "function animate(now){if(parked)return;frame=requestAnimationFrame(animate);");
  edit("updateHUD();requestAnimationFrame(animate);","updateHUD();");
  edit("window.addEventListener('resize',()=>{camera.aspect=","window.addEventListener('resize',()=>{if(parked)return;camera.aspect=");
  const marker=js.indexOf('window.__gymTest=');
  if(marker<0||js.slice(marker).trim().split('\n').length!==1)throw Error('Review original preview debugging code');
  js=js.slice(0,marker);
  return js+[
    "export {renderer,carRoot,carBody,M,THREE,stage,ui,beginAudio,beep,updateAudio,existing};",
    "export function trialSound(active){driving=active;if(active)beginAudio();else updateAudio(0,false,0);}",
    "export function classicActive(){return !parked&&mode==='playing';}",
    "export function stopKeys(){clearPointer();keys.clear();}",
    "document.addEventListener('asobi:pause',stopKeys);",
    "export function garage(){",
    "  clock.cancelAnimationFrame(frame);parked=true;stopKeys();mode='menu';",
    "  trialSound(false);ui.guide.classList.remove('show');ui.overlay.classList.remove('hidden');",
    "}",
    "export function launch(flip){",
    "  normal=!flip;parked=false;driving=false;",
    "  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();",
    "  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(innerWidth,innerHeight);",
    "  reset();clock.cancelAnimationFrame(frame);frame=requestAnimationFrame(animate);",
    "}",
    "export function dispose(){",
    "  garage();actx?.close?.().catch(()=>{});",
    "  for(const x of Object.values(M))x.dispose?.();",
    "  scene.traverse(o=>o.geometry?.dispose());",
    "  decor.dispose();renderer.dispose();",
    "}"
  ].join('\n')+'\n';
}
