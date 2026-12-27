import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
const source=JSON.parse(readFileSync(process.argv[2]))['next/vendor/three-0.160.1.js'];
if(!source)throw Error('Supply a built DEV map with the pinned Three.js module.');
registerHooks({
  resolve(s,ctx,next){
    return s==='../vendor/three-0.160.1.js'?{shortCircuit:true,url:'dev:three'}:next(s,ctx);
  },
  load(u,ctx,next){
    return u==='dev:three'?{shortCircuit:true,format:'module',source}:next(u,ctx);
  }
});
const {life}=await import('./wildlife.js');
const {submersible}=await import('./sub.js');
const {kit,group}=await import('./mesh.js');
const {catalog,vessels}=await import('./creatures.js');
const {Box3,Vector3}=await import('../vendor/three-0.160.1.js');
for(const low of [false,true]){
  const parent=group(null),k=kit(low);
  const models=[...catalog.map(row=>[row.name,life(parent,k,row)]),...vessels.map((row,i)=>[row.name,submersible(parent,k,i)])];
  let maximum=0,faces=0;
  for(const [name,model] of models){
    const obj=model.root??model.craft;
    let calls=0,tris=0;
    obj.traverse(n=>{
      if(!n.isMesh||!n.visible)return;
      calls++;
      const g=n.geometry,a=g.attributes.position;
      assert(a.array.every(Number.isFinite),name);
      if(g.index)assert(g.index.array.every(i=>i<a.count),name);
      tris+=(g.index?.count??a.count)/3*(n.isInstancedMesh?n.count:1);
    });
    for(let t=0;t<3;t+=.15){
      model.swim(t,.4);
      const {x,y,z}=new Box3().setFromObject(obj).getSize(new Vector3());
      assert([x,y,z].every(v=>v>.25&&v<(model.craft?8:6)),name+' shape '+[x,y,z]);
    }
    maximum=Math.max(calls,maximum);faces=Math.max(faces,tris);
    if(process.argv.includes('--verbose'))console.log(name,calls,tris);
  }
  k.release();
  console.log('PASS',low?'mobile':'full',models.length,'animated models, maximum',maximum,'draws',faces,'triangles');
}
