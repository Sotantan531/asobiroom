import * as T from '../vendor/three-0.160.1.js';

export const TAU=Math.PI*2;
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();
  g.position.set(x,y,z);parent?.add(g);return g;
}
// A private palette per scene so a chapter switch can free all GPU memory.
// Freeze groups become one coloured geometry per material family.
export function kit(low=false){
  const resources=new Set(),mats=new Map();
  const keep=o=>(resources.add(o),o);
  const oval=keep(new T.SphereGeometry(1,low?12:22,low?8:14)),unit=keep(new T.BoxGeometry());
  const tube=keep(new T.CylinderGeometry(1,1,1,low?12:20,1,false));
  const cone=keep(new T.ConeGeometry(1,1,low?10:16));
  const rock=keep(new T.DodecahedronGeometry(1));
  const material=(c,type='paint')=>{
    const key=type+':'+c;
    if(mats.has(key))return mats.get(key);
    const options={color:c??0xffffff,vertexColors:c===null};
    const obj=type==='glow'?new T.MeshBasicMaterial(options):
      type==='metal'?new T.MeshStandardMaterial({...options,metalness:.38,roughness:.33}):
      type==='glass'?new T.MeshPhongMaterial({...options,transparent:true,opacity:.47,depthWrite:false,shininess:95,specular:0xd4ffff}):
      type==='frost'?new T.MeshPhongMaterial({...options,transparent:true,opacity:.78,depthWrite:false,shininess:44}):
      type==='stone'?new T.MeshLambertMaterial({...options,flatShading:true}):
      new T.MeshPhongMaterial({...options,shininess:type==='skin'?11:39,specular:0x536c84});
    obj.name=type;
    mats.set(key,keep(obj));
    return obj;
  };
  const at=new T.Object3D();
  const mesh=(parent,g,c,x=0,y=0,z=0,rx=1,ry=1,rz=1,type)=>{
    const obj=new T.Mesh(keep(g),material(c,type));parent.add(obj);
    obj.position.set(x,y,z);obj.scale.set(rx,ry,rz);
    return obj;
  };
  const simple=g=>(p,c,x,y,z,sx=1,sy=sx,sz=sx,type)=>mesh(p,g,c,x,y,z,sx,sy,sz,type);
  const ball=simple(oval),box=simple(unit),cyl=simple(tube),spike=simple(cone),stone=simple(rock);
  function ring(p,col,x,y,z,r=.5,thickness=.04,typ){
    const g=new T.TorusGeometry(r,thickness,low?5:8,low?20:34);
    return mesh(p,g,col,x,y,z,1,1,1,typ);
  }
  function wire(p,c,points,r=.03,type,close=false){
    const curve=new T.CatmullRomCurve3(points.map(x=>new T.Vector3(...x)),close);
    return mesh(p,new T.TubeGeometry(curve,Math.max(6,(low?2:4)*points.length),r,low?5:8,close),c,0,0,0,1,1,1,type);
  }
  // Explicit cross sections, each given as [x, y, vertical radius, half width].
  // This gives a continuous dorsal line, belly and a narrow caudal peduncle.
  function hull(p,c,sections,type='skin'){
    const g=new T.BufferGeometry(),vertices=[],triangles=[],n=low?10:18;
    sections.forEach(([x,y,a,b],i)=>{
      for(let j=0;j<n;j++){
        const theta=j*TAU/n;
        vertices.push(x,y+a*Math.cos(theta),b*Math.sin(theta));
        if(!i)continue;
        const prev=(i-1)*n+j,next=(i-1)*n+(j+1)%n;
        triangles.push(prev,next,prev+n,next,next+n,prev+n);
      }
    });
    const last=(sections.length-1)*n;
    for(let j=1;j<n-1;j++)triangles.push(0,j+1,j,last,last+j,last+j+1);
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setIndex(triangles);g.computeVertexNormals();
    return mesh(p,g,c,0,0,0,1,1,1,type);
  }
  function fin(p,c,points,thickness=.024,type='skin'){
    const s=new T.Shape();
    points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:thickness,bevelEnabled:!low,bevelSegments:1,bevelThickness:.008,bevelSize:.01});
    g.translate(0,0,-thickness/2);
    return mesh(p,g,c,0,0,0,1,1,1,type);
  }
  // Gather only solids beneath an explicitly static node. Pivot groups stay
  // separate for tail beats, fin strokes, breathing and propeller rotation.
  function freeze(parent){
    parent.updateWorldMatrix(true,true);
    const inv=parent.matrixWorld.clone().invert();
    const matrix=new T.Matrix4(),nm=new T.Matrix3(),v=new T.Vector3(),bins=new Map();
    const objects=[];
    parent.traverse(obj=>{
      if(!obj.isMesh||obj.material.transparent||obj.isInstancedMesh||!obj.material.name||obj.material.vertexColors)return;
      const {geometry:g,material:m}=obj,kind=m.name;
      if(!bins.has(kind))bins.set(kind,{vs:[],ns:[],cs:[],ids:[]});
      const {vs,ns,cs,ids}=bins.get(kind),offset=vs.length/3;
      matrix.multiplyMatrices(inv,obj.matrixWorld);
      nm.getNormalMatrix(matrix);
      const attr=g.attributes;
      for(let i=0;i<attr.position.count;i++){
        v.fromBufferAttribute(attr.position,i).applyMatrix4(matrix);
        vs.push(v.x,v.y,v.z);
        v.fromBufferAttribute(attr.normal,i).applyMatrix3(nm).normalize();
        ns.push(v.x,v.y,v.z);
        cs.push(m.color.r,m.color.g,m.color.b);
      }
      const indices=g.index?.array;
      const reverse=matrix.determinant()<0;
      for(let i=0;i<(indices?.length||attr.position.count);i+=3){
        const a=indices?.[i]??i,b=indices?.[i+1]??i+1,d=indices?.[i+2]??i+2;
        ids.push(offset+a,offset+(reverse?d:b),offset+(reverse?b:d));
      }
      objects.push(obj);
    });
    objects.forEach(o=>o.removeFromParent());
    for(const [kind,{vs,ns,cs,ids}] of bins){
      const geo=new T.BufferGeometry();
      for(const [key,list] of [['position',vs],['normal',ns],['color',cs]])geo.setAttribute(key,new T.Float32BufferAttribute(list,3));
      geo.setIndex(ids);geo.computeBoundingSphere();
      mesh(parent,geo,null,0,0,0,1,1,1,kind);
    }
  }
  function crowd(p,g,rows,kind='stone'){
    const obj=keep(new T.InstancedMesh(g,material(0xffffff,kind),rows.length));
    p.add(obj);
    rows.forEach(([color,x,y,z,w,h,d,rx=0,ry=0,rz=0],i)=>{
      at.position.set(x,y,z);at.scale.set(w,h,d);at.rotation.set(rx,ry,rz);
      at.updateMatrix();obj.setMatrixAt(i,at.matrix);obj.setColorAt(i,new T.Color(color));
    });
    obj.computeBoundingSphere();
    return obj;
  }
  // Animated limbs keep their individual joints. Solids with a shared
  // primitive use one matrix array updated in local space for the whole rig.
  function rig(parent){
    const batches=new Map();
    parent.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh||o.material.transparent||o.material.vertexColors)return;
      const key=o.geometry.uuid+o.material.name;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(o);
    });
    const sets=[];
    const inv=new T.Matrix4(),local=new T.Matrix4();
    for(const list of batches.values()){
      if(list.length<4)continue;
      const first=list[0];
      const geo=first.geometry===oval?pearl:first.geometry;
      const obj=keep(new T.InstancedMesh(geo,material(0xffffff,first.material.name),list.length));
      obj.frustumCulled=false;
      obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
      list.forEach((old,i)=>{old.visible=false;obj.setColorAt(i,old.material.color);});
      parent.add(obj);
      sets.push({obj,list});
    }
    function sync(){
      parent.updateWorldMatrix(true,true);
      inv.copy(parent.matrixWorld).invert();
      for(const {obj,list} of sets){
        list.forEach((o,i)=>obj.setMatrixAt(i,local.multiplyMatrices(inv,o.matrixWorld)));
        obj.instanceMatrix.needsUpdate=true;
      }
    }
    sync();return sync;
  }
  const pearl=keep(new T.SphereGeometry(1,low?8:12,low?5:7));
  return {ball,box,cyl,spike,stone,ring,wire,fin,mesh,hull,crowd,keep,freeze,rig,oval,unit,rock,tube,cone,
    low,release(){for(const x of resources)x.dispose();resources.clear();mats.clear();}};
}
