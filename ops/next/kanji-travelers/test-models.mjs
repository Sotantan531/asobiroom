// Use the exact Three revision and model sources from the served snapshot.
// Run after test-apply.mjs, with its output directory as the first argument.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const lib=name=>import(pathToFileURL(resolve(process.argv[2],'modules',name)))
const T=await lib('vendor/three.module.min.js')
const {souvenir}=await lib('souvenirs.js')
const {whale}=await lib('whale.js')
const {sentries,ports}=await lib('voyages.js')
const {enemy}=await lib('encounters.js')
const {landmarks}=await lib('landmarks.js')
const tau=2*Math.PI
const peak={meshes:0,triangles:0,parts:0}
function check(root,id){
  const mats=new Set()
  let n=0,triangles=0
  root.traverse(obj=>{
    if(!obj.isMesh)return
    n++
    const geo=obj.geometry
    const count=geo.attributes.position.count
    assert.ok(count>3,id)
    for(const attribute of Object.values(geo.attributes))
      assert.ok(attribute.array.every(Number.isFinite),id)
    const ix=geo.index
    if(ix) assert.ok(ix.array.every(i=>i>=0&&i<count),id)
    triangles+=(ix?.count??count)/3
    mats.add(obj.material)
  })
  assert.ok(mats.size<=4 && n>0 && n<100 && triangles>30,id)
  peak.meshes=Math.max(peak.meshes,n)
  peak.triangles=Math.max(peak.triangles,triangles)
  peak.parts+=n
  return {n,triangles}
}
function clear(root) {
  root.traverse(o=>{
    o.geometry?.dispose()
    o.material?.dispose()
  })
}
const transform=model=>{
  const data=[]
  model.updateMatrixWorld(true)
  model.traverse(o=>{if(o.isMesh)data.push(...o.matrixWorld.elements)})
  assert.ok(data.every(Number.isFinite))
  return data
}
const clones=new Set()
let count=0,overshoot=0,largest='',envelope=0
function examine(model,title,token,original) {
  const data=check(model,title)
  const animate=(time,rate,still=false)=>token?model.userData.update(time,still):
    model.userData.update(time,.25,'intro',rate,still)
  animate(.48,0)
  const first=transform(model)
  assert.ok(!clones.has(title))
  clones.add(title)
  animate(2.28,0)
  assert.notDeepEqual(transform(model),first,title+' changing pose')
  if(!original){
    animate(.48,0,true)
    const rest=transform(model)
    animate(2.08,0,true)
    assert.deepEqual(transform(model),rest,title+' reduced')
  }
  animate(.48,0)
  const root=new T.Group(), swivel=new T.Group(), mount=new T.Group()
  root.add(swivel);swivel.add(mount);mount.add(model)
  const bounds=new T.Box3().setFromObject(root,true)
  const size=bounds.getSize(new T.Vector3())
  const scale=1.15/Math.max(size.x,size.y,size.z*.98)
  mount.scale.setScalar(scale)
  mount.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-scale)
  const camera=new T.PerspectiveCamera(30,1,.1,20)
  camera.position.z=3.11
  camera.updateMatrixWorld()
  const pv=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const vec=new T.Vector3(), mvp=new T.Matrix4()
  let farthest=0
  for(let i=0;i<16;i++){
    const t=i/16
    animate(i*.43,i%2)
    root.rotation.x=i<8?.08:1.18*Math.sin(t*tau*4.25)
    swivel.rotation.y=t*tau*2-.2
    root.updateMatrixWorld(true)
    root.traverse(o=>{
      if(!o.isMesh)return
      mvp.multiplyMatrices(pv,o.matrixWorld)
      const pos=o.geometry.attributes.position
      for(let j=0;j<pos.count;j++){
        vec.fromBufferAttribute(pos,j).applyMatrix4(mvp)
        assert.ok(Number.isFinite(vec.x+vec.y+vec.z))
        farthest=Math.max(farthest,Math.abs(vec.x),Math.abs(vec.y))
      }
    })
  }
  if(farthest>envelope){envelope=farthest;largest=title}
  if(farthest>=1){console.log('overflow',title,farthest);overshoot++}
  count++
  clear(root)
  return {...data,farthest}
}
for(let i=0;i<16;i++){
  const prop=souvenir(i)
  assert.equal(prop.name,ports[i][1])
  examine(prop,prop.name,true,false)
}
const report=examine(whale(),'星読みの大鯨',false,false)
for(let c=0;c<4;c++)for(let i=0;i<10;i++)examine(enemy(c,i),sentries[c][i],false,true)
assert.equal(count,57)
let placed=0
for(let i=0;i<16;i++){
  const geos={}
  landmarks(i,geos, (id,color,...args)=>{
    assert.ok(Object.hasOwn(geos,id)&&Number.isFinite(color)&&args.every(Number.isFinite))
    placed++
  })
  assert.ok(Object.keys(geos).length>0)
  for(const geo of Object.values(geos)){
    for(const attribute of Object.values(geo.attributes))assert.ok(attribute.array.every(Number.isFinite))
    geo.dispose()
  }
}
console.log({count,peak,whale:report,farthest:envelope,largest,placed})
assert.equal(overshoot,0)
