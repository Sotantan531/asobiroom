// Six instanced batches for the whole defence. A single pose supplies the
// WebGL meshes, CPU rasterizer, glove position and base runners.
export function fieldKit(T,scene,positions,runner,{Batch,shape,trunk,round,cloth,gloveGeo,skin,cream,navy,blue,grey,red}){
  const body=new Batch(),leg=new Batch(),shin=new Batch(),arm=new Batch(),fore=new Batch(),mitt=new Batch();
  const shirt=runner?blue:cream,trim=runner?0xf6c057:red;
  const straight=[0,0,0];
  body.add(shape(trunk,12),shirt,[0,.76,0],straight,[.9,1,.9]);
  body.add(new T.CylinderGeometry(.173,.163,.044,10),navy,[0,.787,0],straight,[1,1,.77]);
  body.add(shape([[1.37,.073,.072],[1.457,.06,.073],[1.487,.087,.103],
    [1.54,.099,.109],[1.595,.102,.108],[1.637,.094,.107]],12),skin);
  body.add(round,0x381f18,[0,1.543,-.046],straight,[.092,.088,.077]);
  body.add(round,navy,[0,1.617,-.008],straight,[.108,.088,.113]);
  body.add(round,navy,[0,1.596,.096],straight,[.102,.012,.087]);
  body.box(0x984435,[0,1.497,.105],[.047,.006,.006]);
  for(const side of [-1,1]){
    body.add(round,0x211c22,[side*.039,1.561,.102],straight,[.012,.013,.006]);
    body.add(round,cream,[side*.036,1.566,.109],straight,[.003,.003,.002]);
    body.box(navy,[side*.05,1.538,.096],[.035,.009,.007],[0,.45*side,0]);
    body.box(trim,[side*.089,1.186,-.135],[.017,.206,.008]);
    if(runner)body.add(round,blue,[side*.089,1.535,0],straight,[.029,.061,.055]);
  }
  leg.add(shape([[-.451,.058,.065],[-.38,.078,.074],[-.125,.098,.101],[.046,.091,.098]],10),grey);
  shin.add(shape([[-.333,.046,.052],[-.144,.071,.072],[.04,.066,.069]],9),navy);
  shin.add(round,grey,[0,0,0],straight,[.077,.083,.079]);
  shin.add(new T.CylinderGeometry(.067,.068,.033,9),trim,[0,-.171,0]);
  shin.add(round,runner?red:navy,[0,-.357,.056],straight,[.065,.058,.141]);
  arm.add(shape([[-.35,.058,.053],[-.24,.064,.068],[-.03,.083,.083],[.066,.045,.048]],10),shirt);
  arm.add(new T.CylinderGeometry(.064,.063,.037,9),trim,[0,-.272,0]);
  fore.add(new T.CylinderGeometry(.055,.037,.309,9),skin,[0,-.132,0]);
  fore.add(round,skin,[0,-.314,0],straight,[.053,.063,.048]);
  mitt.add(gloveGeo,0xffffff,[0,-.325,.041],[0,0,-.13]);
  const defenders=[];
  function section(batch,n=2){
    const mesh=new T.InstancedMesh(batch.geometry(),cloth,n*positions.length);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    defenders.push(mesh);scene.add(mesh);
    return mesh;
  }
  const torsos=section(body,1),thighs=section(leg),calves=section(shin),
    upper=section(arm),lower=section(fore),gloves=section(mitt,1);
  gloves.visible=!runner;
  const players=positions.map(([x,z],index)=>{
    const g=new T.Group();
    g.position.set(x,0,z);g.userData={index,mitt:new T.Vector3()};
    return g;
  });
  let dirty=true;
  const part=new T.Object3D(),torso=new T.Matrix4(),joint=new T.Matrix4(),tip=new T.Matrix4();
  function place(to,parent,x,y,z,bend,turn=0,roll=0){
    part.position.set(x,y,z);
    part.rotation.set(bend,turn,roll,'YXZ');
    part.updateMatrix();
    return to.multiplyMatrices(parent,part.matrix);
  }
  function pose(g,phase,strength=0,catching=false){
    const {index,extension=0,scoop=0,wind=0,follow=0}=g.userData;
    const stride=Math.sin(phase)*strength,turn=.184*stride+.43*wind-.34*follow;
    g.updateMatrix();
    place(torso,g.matrix,0,.112-.02*strength,0,0,turn);
    torsos.setMatrixAt(index,torso);
    for(let i=0;i<2;i++){
      const side=i?1:-1,slot=2*index+i;
      // Heel recovers behind the body before the knee comes through.
      const cycle=side*stride,fold=(1-side*Math.cos(phase))*.5*strength;
      const knee=.175+.21*strength+fold*1.116+scoop;
      const swing=.621*cycle-.092-.283*strength-.55*scoop;
      place(joint,g.matrix,side*.1,.859-.021*strength,.047*cycle,swing,-turn,side*(.105+scoop*.4));
      thighs.setMatrixAt(slot,joint);
      place(tip,joint,0,-.435,0,knee);
      calves.setMatrixAt(slot,tip);
      const up=i?extension:wind,grab=i&&catching;
      const push=grab?-2.34:i&&scoop?-.75:-.73*cycle-.179+.694*strength-(i?.2:1.25)*follow;
      place(joint,torso,side*.204,1.289,0,push*(1-up)+(i?-2.976:-2.531)*up,0,side*.154);
      upper.setMatrixAt(slot,joint);
      const curl=grab?.412:.315+strength*1.04;
      place(tip,joint,0,-.315,0,-curl*(1-up)-.163*up);
      lower.setMatrixAt(slot,tip);
      if(i){
        gloves.setMatrixAt(index,tip);
        g.userData.mitt.set(0,-.325,.041).applyMatrix4(tip);
      }
    }
    dirty=true;
  }
  function sync(){
    if(!dirty)return;
    for(const mesh of defenders)mesh.instanceMatrix.needsUpdate=true;
    dirty=false;
  }
  return {players,pose,sync,defenders};
}
