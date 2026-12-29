import * as T from './three.js';
import {stonework,onPage,markRange} from './stonework.js';
import {Mason,packModel} from './mason.js';

const identity=new T.Matrix4(), position=new T.Vector3(), scale=new T.Vector3();
const rotation=new T.Euler(0,0,0,'YXZ'), quat=new T.Quaternion();
export function orient(matrix,x,y,z,yaw=0,size=1,tilt=0,roll=0) {
  position.set(x,y,z); scale.setScalar(size);
  quat.setFromEuler(rotation.set(tilt,yaw,roll));
  return matrix.compose(position,quat,scale);
}
function makeMesh(geo,mat,count) {
  const a=count===1 ? new T.Mesh(geo,mat) : new T.InstancedMesh(geo,mat,count);
  if(count>1){
    a.instanceMatrix.setUsage(T.DynamicDrawUsage);
    a.firstChanged=Infinity;
    a.afterChanged=0;
  }
  a.frustumCulled=false;
  a.matrixAutoUpdate=false;
  a.visible=false;
  return a;
}

// Check the actual float32 attributes. A door or a chain link may move
// inside the same slot, and culling may replace a slot without moving it.
function instance(mesh,index,matrix){
  const src=matrix.elements, dst=mesh.instanceMatrix.array, first=index*16;
  for(let i=0;i<16;i++){
    if(dst[first+i]===Math.fround(src[i]))continue;
    mesh.setMatrixAt(index,matrix);
    mesh.firstChanged=Math.min(mesh.firstChanged,first);
    mesh.afterChanged=Math.max(mesh.afterChanged,first+16);
    return;
  }
}

function submitInstances(mesh,n){
  mesh.count=n;
  if(!mesh.afterChanged)return;
  markRange(mesh.instanceMatrix,mesh.firstChanged,mesh.afterChanged);
  mesh.firstChanged=Infinity;
  mesh.afterChanged=0;
}

// A placement only has a local transform, a bounding volume and a reference
// to a shared template. Culling works per placement, before instancing. No
// simulation data is stored on scene nodes or mutated by drawing.
export class Yard{
  constructor(scene,material,handheld=false) {
    this.handheld=handheld;
    this.scene=scene;
    this.material=material;
    this.translucent=material;
    this.templates=new Map();
    this.prefabricated=new Map();
    this.pending=new Map();
    this.batches=[];
    this.wicks=[];
    this.visibleWicks=[];
    this.frustum=new T.Frustum();
    this.vp=new T.Matrix4();
    this.roomSet=null;
    this.matrix=new T.Matrix4();
    this.counter=0;
    this.special=[];
    this.pages=[];
  }
  model(id,model,enemy=false){
    const g=packModel(model,enemy);
    g.name=id;
    this.templates.set(id,{g,wicks:model.wicks});
    return g;
  }
  // Build once for all bays of the same design.
  design(id,make,lod=true){
    if(this.templates.has(id))return id;
    // A procedural name becomes available at its original construction
    // step. Furnishing relies on this to distinguish authored GLB props.
    if(this.prefabricated.has(id)){
      this.templates.set(id,this.prefabricated.get(id));
      this.prefabricated.delete(id);
      return id;
    }
    for(const far of lod?[false,true]:[false]){
      const m=new Mason(far);
      make(m,far);
      if(!m.indexCount){m.release();continue;}
      const key=id+(far?'Far':'');
      const g=m.bake();g.name=key;
      this.templates.set(key,{g});
    }
    return id;
  }
  // Frusta and mesh bounds are transformed independently of the actor's
  // sight tests. Dynamic objects always set a fresh matrix before culling.
  put(id,p,settings={}) {
    const matrix=orient(new T.Matrix4(),p.x,p.y,p.z,p.rot,p.scale,p.tilt,p.roll);
    const handle={matrix,room:p.room,active:true,near:settings.near??9,limit:settings.limit??135,
      shadow:settings.shadow!==false,transparent:!!settings.transparent, dynamic:!!settings.dynamic, always:!!settings.always,
      sphere:new T.Sphere(),box:new T.Box3(),obstruction:null,lamps:[],p};
    const list=this.pending.get(id)||[];
    list.push(handle);
    this.pending.set(id,list);
    return handle;
  }
  static(p,make,settings={}) {
    const key=this.design('#'+this.counter++,make,false);
    return this.templates.has(key)?this.put(key,p,settings):null;
  }
  updateBounds(t,g) {
    // The hoist repositions chain links only on a winding stroke. An
    // unchanged camera can no longer reuse their old side of a wall.
    if(!t.dynamic){
      t.volumes=0;
      t.clipEpoch=null;
    }
    t.sphere.copy(g.boundingSphere).applyMatrix4(t.matrix);
    t.box.copy(g.boundingBox).applyMatrix4(t.matrix);
  }
  *commit(){
    Mason.clear();
    let i=0;
    for(const [id,items] of this.pending){
      const template=this.templates.get(id);
      if(!template)throw Error('Missing geometry '+id);
      const close=template.g,distant=this.templates.get(id+'Far')?.g;
      if(distant){
        close.boundingBox.union(distant.boundingBox);
        close.boundingSphere.union(distant.boundingSphere);
      }
      const create=g=>{
        if(!g)return null;
        const mesh=makeMesh(g,items[0].transparent?this.translucent:this.material,items.length);
        mesh.name=g.name;
        this.scene.add(mesh);
        return mesh;
      };
      const merged=this.handheld&&onPage(id,close,distant,items);
      const a=merged?null:create(close),b=create(distant);
      for(const t of items){
        this.updateBounds(t,close);
        for(const p of template.wicks||[]){
          const v=new T.Vector3(...p);
          const wick={local:v,world:v.clone().applyMatrix4(t.matrix),t,enabled:1,kind:id};
          t.lamps.push(wick);
          this.wicks.push(wick);
        }
      }
      this.batches.push({name:id,items,a,b,merged,geo:close});
      if(++i%24===0)yield .94+(this.handheld?.04:.06)*i/this.pending.size;
    }
    this.pending.clear();
    if(this.handheld){
      yield* stonework(this);
      // The page owns transformed vertices and both index streams.
      // Neither rendering nor context restoration needs the source GLB
      // for these static placements. Keep both levels for the actors.
      for(const batch of this.batches)if(batch.merged){
        this.templates.delete(batch.name);
        batch.geo.dispose();
        batch.geo=null;
      }
    }
  }
  select(cam,detail=1,shadow=false,rooms=null,dynamic=null) {
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const f=this.frustum, pos=cam.position;
    this.visibleWicks.length=0;
    const set=(m,n)=>{
      if(!m)return;
      m.visible=n>0;
      if(!n)return;
      if(m.isInstancedMesh)submitInstances(m,n);
      else m.matrixWorldNeedsUpdate=true;
    };
    for(const {items,a,b,geo} of this.batches){
      let ac=0,bc=0;
      for(const t of items){
        if((dynamic!==null&&t.dynamic!==dynamic)||!t.active||(shadow&&!t.shadow)||(shadow&&!t.always&&rooms&&!rooms.has(t.room)))continue;
        if(t.dynamic)this.updateBounds(t,geo);
        if(!f.intersectsSphere(t.sphere)||!f.intersectsBox(t.box))continue;
        if(shadow&&rooms?.misses?.(t.box))continue;
        if(rooms&&!shadow){
          // Actors can straddle any pair of rooms, so never filter them
          // by room ID. Solid occluders enclose their entire bounding box.
          if(!t.always&&(rooms.admits?!rooms.admits(t):!rooms.has(t.room)))continue;
          if(rooms.occluded?.(t))continue;
        }
        const dist=t.box.distanceToPoint(pos);
        if(!shadow&&dist>t.limit)continue;
        if(t.slice)t.slice.show=true;
        else{
          const far=b&&(shadow||!detail||dist>t.near*detail);
          const o=far?b:a;
          const k=far?bc++:ac++;
          if(o.isInstancedMesh)instance(o,k,t.matrix);
          else o.matrix.copy(t.matrix);
        }
        if(!shadow&&dist<64)for(const wick of t.lamps){
          if(t.dynamic)wick.world.copy(wick.local).applyMatrix4(t.matrix);
          if(wick.enabled>0)this.visibleWicks.push(wick);
        }
      }
      set(a,ac);set(b,bc);
    }
    for(const page of this.pages)page.submit(f,rooms,pos);
  }
  dispose(){
    Mason.clear();
    this.pending.clear();
    this.special.length=0;
    for(const page of this.pages)page.dispose();
    this.pages.length=0;
    for(const {a,b} of this.batches)for(const m of [a,b])if(m){
      this.scene.remove(m);m.dispose?.();
    }
    for(const {g} of new Set(this.templates.values()))g.dispose();
    this.batches.length=0;
    for(const {g} of this.prefabricated.values())g.dispose();
    this.prefabricated.clear();
    this.templates.clear();this.wicks.length=0;this.visibleWicks.length=0;
  }
}
export function base(room){return {x:0,y:0,z:0,room};}
