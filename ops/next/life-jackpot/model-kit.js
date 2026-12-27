// A small town is batched into a handful of vertex-coloured meshes. Each
// moving assembly gets its own local origin. No texture or model downloads.
export function workshop(T,root,lit,unlit){
  const source=new Map(),palette=new Map();
  const temp=new T.Vector3(),normal=new T.Matrix3(),turn=new T.Euler();
  let target,buffer,frame=new T.Matrix4();
  const points=()=>({p:[],n:[],c:[]});
  const tmp=new T.Matrix4();
  function shape(id,create){
    if(!source.has(id)){
      const raw=create();
      if(raw.index){source.set(id,raw.toNonIndexed());raw.dispose();}
      else source.set(id,raw);
    }
    return source.get(id);
  }
  function transform(x,y,z,w,h,d,ry=0,rz=0,rx=0){
    tmp.makeRotationFromEuler(turn.set(rx,ry,rz,'YXZ'));
    tmp.scale(temp.set(w,h,d)).setPosition(x,y,z).premultiply(frame);
    return tmp;
  }
  function part(geo,color,x,y,z,w,h,d,ry,rz,rx){
    const matrix=transform(x,y,z,w,h,d,ry,rz,rx);
    normal.getNormalMatrix(matrix);
    const slot=color[0]==='!'?1:0;
    if(!palette.has(color))palette.set(color,new T.Color(slot?color.slice(1):color));
    const rgb=palette.get(color),{p,n,c}=buffer[slot];
    const attr=geo.getAttribute('position'),ns=geo.getAttribute('normal');
    for(let i=0;i<attr.count;i++){
      temp.fromBufferAttribute(attr,i).applyMatrix4(matrix);
      p.push(temp.x,temp.y,temp.z);
      temp.fromBufferAttribute(ns,i).applyNormalMatrix(normal);
      n.push(temp.x,temp.y,temp.z);
      c.push(rgb.r,rgb.g,rgb.b);
    }
  }
  function batch(parent,x,y,z,fn){
    const stack=[target,buffer,frame];
    target=new T.Group();
    target.position.set(x,y,z);
    (parent||root).add(target);
    frame=new T.Matrix4();
    buffer=[points(),points()];
    fn(target);
    for(const [i,{p,n,c}] of buffer.entries())if(p.length){
      const g=new T.BufferGeometry();
      for(const [name,data] of [['position',p],['normal',n],['color',c]])
        g.setAttribute(name,new T.Float32BufferAttribute(data,3));
      const mesh=new T.Mesh(g,i?unlit:lit);
      mesh.receiveShadow=mesh.castShadow=i===0;
      target.add(mesh);
    }
    const node=target;
    [target,buffer,frame]=stack;
    return node;
  }
  function place(x,y,z,a,scale,fn){
    const old=frame;
    frame=transform(x,y,z,scale,scale,scale,a).clone();
    fn();
    frame=old;
  }
  function roofGeo(){
    const g=new T.BufferGeometry();
    const v=[[-.5,0,-.5],[.5,0,-.5],[-.5,0,.5],[.5,0,.5],[0,1,.5],[0,1,-.5]];
    const faces=[2,3,4,0,5,1,0,2,4,0,4,5,3,1,5,3,5,4,1,3,2,1,2,0];
    g.setAttribute('position',new T.Float32BufferAttribute(faces.flatMap(i=>v[i]),3));
    g.computeVertexNormals();
    return g;
  }
  return {
    batch,place,
    box:(...a)=>part(shape('box',()=>new T.BoxGeometry()),...a),
    prism:(...a)=>part(shape('roof',roofGeo),...a),
    stone:(...a)=>part(shape('stone',()=>new T.DodecahedronGeometry(.5,0)),...a),
    cone(color,x,y,z,r0,r1,h,n=12,...angles){
      const ratio=r0/r1;
      part(shape('c'+ratio+'-'+n,()=>new T.CylinderGeometry(ratio,1,1,n)),color,x,y,z,r1,h,r1,...angles);
    },
    disc(color,x,y,z,r,h,n=16,...angles){
      part(shape('c1-'+n,()=>new T.CylinderGeometry(1,1,1,n)),color,x,y,z,r,h,r,...angles);
    },
    clear(){for(const shape of source.values())shape.dispose();source.clear();palette.clear();}
  };
}
