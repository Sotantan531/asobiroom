// The live catcher is only built for the view from the mound. The mobile
// renderer uses the same mesh, joint positions and target as WebGL.
export function receiver(T,scene,Batch,{makePlayer,makeRig,poseLeg,poseArm,gloveGeo,gloveMat}){
  const group=new T.Group(),body=new T.Group(),V=(...v)=>new T.Vector3(...v);
  scene.add(group);group.add(body);makePlayer(body);
  const rig=makeRig(body),mask=new Batch(),chest=new Batch(),shin=new Batch();
  const navy=0x122345,edge=0xc2d2e0,trim=0xd4593a;
  const gear=new T.MeshStandardMaterial({vertexColors:true,roughness:.58});
  const {trunk,head}=body.userData;
  // Welded rails wrap the face, with a level opening at the eyes.
  for(const s of [-1,1]){
    mask.tube(navy,[[0,.233,.152],[s*.113,.225,.12],[s*.135,.154,.067],
      [s*.11,.053,.103],[0,.027,.146]],.015,6,15);
    for(const d of [.036,.085])mask.tube(edge,[[s*d,.217,.199-d*.47],
      [s*d,.137,.205-d*.47],[s*d,.049,.178-d*.47]],.0047,5,8);
    mask.tube(trim,[[0,.033,.143],[s*.066,.045,.149],[s*.115,.095,.101]],.009,5,6);
    chest.tube(navy,[[s*.155,.54,.154],[s*.18,.607,.065],[s*.164,.612,-.066]],.043,7,8);
  }
  for(const y of [.063,.103,.137,.209])mask.tube(navy,[[-.127,y,.084],[-.09,y,.15],
    [0,y,.194],[.09,y,.15],[.127,y,.084]],.0065,5,12);
  mask.mesh(head,gear);
  for(let j=0;j<6;j++){
    const y=.155+j*.072,w=.132+.015*j;
    chest.plate(j===5?0x294669:navy,[0,y,.148],[
      [-w,.027],[0,.002],[w,.027],[w,-.021],[0,-.052],[-w,-.021]],.023,.007);
  }
  chest.tube(trim,[[-.211,.54,.169],[0,.49,.188],[.211,.54,.169]],.007,5,9);
  chest.mesh(trunk,gear);
  shin.plate(navy,[0,0,-.057],[[-.063,.167],[.063,.167],[.046,-.123],[0,-.157],[-.046,-.123]],.024,.008);
  for(const y of [.136,.043,-.05])shin.tube(0x395678,[[-.056,y,-.046],[0,y-.021,-.085],[.056,y,-.046]],.012,6,6);
  const shinGeo=shin.geometry();
  const pads=[0,1].map(()=>new T.Mesh(shinGeo,gear));
  const mitt=new T.Mesh(gloveGeo,gloveMat);
  group.add(mitt,...pads);
  const up=V(0,1,0);
  const shadow=new T.Mesh(new T.CircleGeometry(.45,24),new T.MeshBasicMaterial({color:0x382114,transparent:true,opacity:.35}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.047,1.35);group.add(shadow);
  function pose(x,y,receive){
    // Raise the hips slightly to reach a high pitch. Keep both feet planted.
    const rise=Math.max(0,y-1.06)*.36;
    const shift=x*.36,hipY=.429+rise,z=1.45;
    body.rotation.y=Math.PI;
    body.position.set(shift,hipY-.762,z);
    trunk.rotation.x=.29-rise*.42;
    head.position.z=.18-.15*rise;
    head.rotation.x=.025;
    body.updateMatrixWorld(true);
    for(let i=0;i<2;i++){
      const s=i?1:-1,foot=V(s*.31,.137,1.26);
      poseLeg(rig.legs[i],V(shift+s*.115,hipY,z),foot,V(s*.61,.41,.81),Math.PI-s*.45);
      const knee=rig.legs[i].knee.position;
      pads[i].position.lerpVectors(foot,knee,.54);
      pads[i].quaternion.setFromUnitVectors(up,knee.clone().sub(foot).normalize());
      const shoulder=V(-s*.222,.542,0).applyMatrix4(trunk.matrixWorld);
      const wrist=i?V(x,y,.766+receive*.10):V(shift-.245,.62,1.44);
      wrist.sub(shoulder).clampLength(0,.665).add(shoulder);
      poseArm(rig.limbs[i],shoulder,wrist,V(s*.51,.55,1.17));
      if(i){
        mitt.position.copy(wrist);mitt.position.z-=.064;
        mitt.rotation.set(-.16-.38*receive,Math.PI+.5*x,-.38-.52*x);
      }
    }
  }
  return {group,pose};
}
