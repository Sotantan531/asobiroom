// Reuse the original rig, hinge points, materials and deformation. At a
// projected scale below 41 px/m, a second index grid preserves the exact
// sampled surface (including the irregular mask) without processing every
// subpixel segment of the tubes. Near bodies and all close-ups use the
// unmodified source detail. A hidden mesh keeps both levels disposable.
export function distanceDetail(T,Base,scene) {
  const depot=new T.Group();
  depot.visible=false;scene.add(depot);
  const variants=new Map();
  const cache=new WeakMap();
  function grid(geometry) {
    if(cache.has(geometry))return cache.get(geometry);
    const p=geometry.parameters||{};
    const tube=geometry.type==='TubeGeometry';
    const sphere=geometry.type==='SphereGeometry';
    const width=tube?p.radialSegments:p.widthSegments;
    const height=tube?p.tubularSegments:p.heightSegments;
    if((!tube&&!sphere)||!width||!height)return geometry;
    const a=geometry.attributes;
    if((width+1)*(height+1)!==a.position.count)return geometry;
    const cols=sphere?10:Math.max(5,Math.ceil(width*.68));
    const rows=sphere?8:Math.max(4,Math.ceil(height*.49));
    if(cols>=width&&rows>=height)return geometry;
    const map=[],index=[],g=new T.BufferGeometry();
    for(let j=0;j<=rows;j++){
      const offset=Math.round(j*height/rows)*(width+1);
      for(let i=0;i<=cols;i++){
        const slot=map.push(offset+Math.round(i*width/cols))-1;
        if(i===cols||j===rows)continue;
        const b=slot+cols+1;
        // Both Three.js builders wind each strip in the same direction.
        index.push(slot+1,slot,b+1,slot,b,b+1);
      }
    }
    for(const name of ['position','uv','normal']){
      const src=a[name],n=src.itemSize;
      const array=new Float32Array(n*map.length);
      for(let j=0;j<map.length;j++)
        for(let i=0;i<n;i++)array[j*n+i]=src.array[n*map[j]+i];
      g.setAttribute(name,new T.BufferAttribute(array,n));
    }
    g.setIndex(index);
    cache.set(geometry,g);
    return g;
  }
  class Batch extends Base {
    constructor() {super();this.far=new Base();}
    add(shape,...args){
      this.far.add(grid(shape),...args);
      return super.add(shape,...args);
    }
    mesh(parent,material) {
      const part=super.mesh(parent,material);
      if(material.isMeshBasicMaterial)return part;
      const far=this.far.mesh(depot,material);
      depot.add(part.clone());
      variants.set(part.geometry,far.geometry);
      return part;
    }
  }
  function actor(root){
    const parts=[];
    root.traverse(piece=>{
      const coarse=variants.get(piece.geometry);
      if(coarse)parts.push([piece,piece.geometry,coarse]);
    });
    let far=false;
    return pixels=>{
      const next=pixels<(far?49:41);
      if(far===next)return;
      far=next;
      for(const [piece,whole,reduced] of parts)piece.geometry=far?reduced:whole;
    };
  }
  return {Batch,actor};
}
