// Repeated hardware is batched by shape and surface. A rig can also update
// the instance matrices from a small hierarchy of animated joints.
export function foundry(T, root, dynamic=false) {
  const box=new T.BoxGeometry(1,1,1);
  const tube=new T.CylinderGeometry(.5,.5,1,12);
  const ball=new T.SphereGeometry(.5,12,9);
  const flat=new T.PlaneGeometry(1,1);
  const groups=new Map();
  let sector=null;
  const node=new T.Object3D();
  const transform=new T.Matrix4();
  function add(geometry,material,p,s,r=[0,0,0],parent=null,tint) {
    node.position.set(...p);node.rotation.set(...r);node.scale.set(...s);
    node.updateMatrix();
    const key=geometry.id+'-'+material.id;
    if(!groups.has(key))groups.set(key,{geometry,material,items:[]});
    groups.get(key).items.push({matrix:node.matrix.clone(),parent,tint,sector});
  }
  function wire(material,pts,r=.035,parent=null) {
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    add(new T.TubeGeometry(curve,pts.length*4,r,7,false),material,[0,0,0],[1,1,1],undefined,parent);
  }
  function fix() {
    for(const g of groups.values()) {
      const batch=g.mesh=new T.InstancedMesh(g.geometry,g.material,g.items.length);
      if(dynamic) {
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
        // Dynamic rigs have an explicit whole-object visibility test.
        batch.frustumCulled=false;
      }
      batch.receiveShadow=!g.material.isMeshBasicMaterial;
      batch.castShadow=batch.receiveShadow && g.geometry!==flat;
      if(g.items.some(i=>i.tint!==undefined)) {
        const white=new T.Color(0xffffff);
        for(let i=0;i<g.items.length;i++) batch.setColorAt(i,g.items[i].tint||white);
      }
      root.add(batch);
    }
    update();
  }
  function update() {
    for(const {mesh,items} of groups.values()) {
      for(let i=0;i<items.length;i++) {
        const {matrix,parent}=items[i];
        mesh.setMatrixAt(i,parent?transform.multiplyMatrices(parent.matrixWorld,matrix):matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  const white=new T.Color(0xffffff);
  function cull(visible) {
    for(const {mesh,items} of groups.values()) {
      if(mesh.boundingSphere===null) mesh.computeBoundingSphere();
      let count=0;
      for(const {matrix,tint,sector} of items) {
        if(sector!==null && !visible.has(sector)) continue;
        mesh.setMatrixAt(count,matrix);
        if(mesh.instanceColor) mesh.setColorAt(count,tint||white);
        count++;
      }
      mesh.count=count;mesh.visible=count>0;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  }
  return {
    add,wire,fix,update,cull,zone:id=>{sector=id;},
    box:(...a)=>add(box,...a),tube:(...a)=>add(tube,...a),ball:(...a)=>add(ball,...a),flat:(...a)=>add(flat,...a)
  };
}
