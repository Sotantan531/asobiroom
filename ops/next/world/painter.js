// A handful of shared low-poly meshes for the whole park. A pen stores
// transformations, not individual draw objects. Dynamic groups are separate.
import * as T from '../vendor/three-0.170.0.js';

export function studio(scene){
  const geo=new Map(),shapes=new Set(),textures=new Set(),materials=new Map();
  const paint=(key,settings,plain=false)=>{
    if(!materials.has(key)){
      const material=plain?new T.MeshBasicMaterial(settings):new T.MeshLambertMaterial(settings);
      materials.set(key,material);
    }
    return materials.get(key);
  };
  const solid=paint('solid',{color:0xffffff});
  const bright=paint('bright',{color:0xffffff},true);
  function shape(key,fn){
    if(!geo.has(key))geo.set(key,fn());
    return geo.get(key);
  }
  const temp=new T.Object3D(),up=new T.Vector3(0,1,0);
  const shadowTex=()=>{
    const data=new Uint8Array(64*64*4);
    for(let k=0;k<4096;k++){
      const r=Math.hypot(k%64-31.5,Math.floor(k/64)-31.5)/32;
      data.set([255,255,255,Math.round(255*Math.max(0,1-r*r)**2)],k*4);
    }
    const tex=new T.DataTexture(data,64,64);
    tex.minFilter=tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;
    textures.add(tex);
    return tex;
  };
  const shade=paint('shade',{map:shadowTex(),transparent:true,depthWrite:false,opacity:.37},true);
  const lens=paint('halo',{map:shade.map,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.5},true);

  function pen(parent=scene,origin=[0,0,0],angle=0){
    const brush=new T.Object3D();
    brush.position.fromArray(origin);brush.rotation.y=angle;brush.updateMatrix();
    const queue=new Map();
    function item(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,quat=null,mat=solid){
      const key=g.id+'-'+mat.id;
      if(!queue.has(key))queue.set(key,{g,mat,parts:[]});
      temp.position.set(x,y,z);
      temp.scale.set(w,h,d);
      if(quat)temp.quaternion.copy(quat);
      else temp.rotation.set(rx,ry,rz,'YXZ');
      temp.updateMatrix();
      queue.get(key).parts.push({matrix:temp.matrix.clone().premultiply(brush.matrix),color:new T.Color(c)});
    }
    function finish(){
      for(const {g,mat,parts} of queue.values()){
        const batch=new T.InstancedMesh(g,mat,parts.length);
        parts.forEach(({matrix,color},i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color);});
        batch.computeBoundingSphere();
        if(mat===solid){
          batch.castShadow=parent===scene;
          batch.receiveShadow=true;
        }
        shapes.add(batch);
        parent.add(batch);
      }
      queue.clear();
    }
    const brick=shape('cube',()=>new T.BoxGeometry(1,1,1));
    const fruit=shape('sphere',()=>new T.SphereGeometry(1,10,7));
    const tube=shape('pipe',()=>new T.CylinderGeometry(1,1,1,10));
    const sheet=shape('plane',()=>new T.PlaneGeometry(1,1));
    return {
      set(x,y,z,turn=0){brush.position.set(x,y,z);brush.rotation.y=turn;brush.updateMatrix();},
      box(x,y,z,w,h,d,c,ry=0,rz=0,rx=0,lit=false){item(brick,c,x,y,z,w,h,d,rx,ry,rz,null,lit?bright:solid);},
      ball(x,y,z,w,h,d,c,lit=false){item(fruit,c,x,y,z,w,h,d,0,0,0,null,lit?bright:solid);},
      stone(x,y,z,w,h,d,c){item(shape('rock',()=>new T.DodecahedronGeometry(1)),c,x,y,z,w,h,d,.1,x+z,y*.4);},
      drum(x,y,z,r,h,c,top=1,sides=20,rx=0,rz=0,lit=false){
        const g=shape('cup-'+top+'-'+sides,()=>new T.CylinderGeometry(top,1,1,sides));
        item(g,c,x,y,z,r,h,r,rx,0,rz,null,lit?bright:solid);
      },
      awning(x,y,z,r,h,sides,angle,c){
        const span=2*Math.PI/sides;
        const g=shape('awning'+sides,()=>new T.CylinderGeometry(.095,1,1,2,1,true,-span/2,span+.0001));
        item(g,c,x,y,z,r,h,r,0,angle,0);
      },
      ring(x,y,z,r,c,flat=false,ratio=.04,lit=false,tilt=0){
        const g=shape('rim-'+ratio,()=>new T.TorusGeometry(1,ratio,6,36));
        item(g,c,x,y,z,r,r,r,flat?Math.PI/2:0,tilt,0,null,lit?bright:solid);
      },
      beam(x,y,z,a,b,d,r,c,lit=false){
        const dir=new T.Vector3(a-x,b-y,d-z);
        const span=dir.length();
        if(span<.001)return;
        const rot=new T.Quaternion().setFromUnitVectors(up,dir.normalize());
        item(tube,c,(x+a)/2,(y+b)/2,(z+d)/2,r,span,r,0,0,0,rot,lit?bright:solid);
      },
      shadow(x,z,w,d,h=.035){
        item(sheet,'#1e4058',x,h,z,w,d,1,-Math.PI/2,0,0,null,shade);
      },
      glow(x,y,z,w,h,c){
        item(sheet,c,x,y,z,w,h,1,-.6,0,0,null,lens);
      },
      finish
    };
  }
  const asset=(g,m,parent=scene)=>{
    const obj=new T.Mesh(g,m);
    parent.add(obj);
    geo.set(g.id,g);
    materials.set(m.id,m);
    return obj;
  };
  return {pen,asset,release(){
    for(const mesh of shapes)mesh.dispose();
    for(const t of textures)t.dispose();
    for(const g of geo.values())g.dispose();
    for(const m of materials.values())m.dispose();
    scene.clear();
  }};
}
