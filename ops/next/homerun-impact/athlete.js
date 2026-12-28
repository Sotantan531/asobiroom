// One continuous skin surface from the jaw to the forehead. Recessed
// orbits, cheekbones and nasal bridge are modelled in the profile itself.
export function sculpt(head,shape,round,skin,hair,ink){
  const neck=shape([
    [-.047,.077,.074],[-.013,.074,.071],[.046,.071,.072,0,-.014],
    [.099,.084,.089,0,-.018],[.117,.08,.078,0,-.017],
  ],24);
  head.add(neck,0xb77353);
  const face=shape([
    [.036,.003,.006,0,.076],[.041,.039,.044,0,.062],
    [.049,.057,.071,0,.044],[.062,.073,.091,0,.024],
    [.078,.086,.106,0,.005],[.089,.091,.11,0,.003],
    [.098,.093,.112,0,.002],[.109,.095,.113,0,.001],
    [.115,.097,.114],[.123,.10,.116],[.13,.102,.116],
    [.14,.105,.117],[.148,.106,.118],[.155,.106,.118],
    [.163,.106,.118],[.171,.107,.118],[.18,.108,.119],
    [.19,.108,.118],[.207,.109,.12],[.256,.094,.105],
    [.292,.063,.063],[.304,.001,.001],
  ],56);
  const p=face.attributes.position;
  const bell=x=>Math.exp(-x*x);
  const tone=[];
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
    const orbit=bell((x-.044)/.029)*bell((y-.157)/.017);
    const front=Math.max(0,Math.min(1,z/.057));
    const cheek=bell((x-.061)/.038)*bell((y-.128)/.027);
    const ridge=bell((x-.039)/.044)*bell((y-.182)/.012);
    const nose=.018*bell(x/.013)*bell((y-.144)/.035)
      +.024*bell(x/.017)*bell((y-.125)/.012)+.011*bell((x-.018)/.008)*bell((y-.119)/.008);
    const jaw=bell((y-.073)/.026)*bell((x-.064)/.035);
    p.setZ(i,z+front*(nose+.009*cheek+.009*ridge-.008*orbit+.006*jaw));
    const stubble=bell((y-.048)/(.035+.056*x/.106))*(1-.55*bell(x/.035));
    const shade=1-.33*stubble-.27*orbit-.215*bell((y-.203)/.027)-.12*jaw;
    tone.push(shade,shade*(1-.074*cheek),shade*(1-.079*cheek));
  }
  face.computeVertexNormals();
  face.setAttribute('color',new p.constructor(tone,3));
  head.add(face,skin);
  head.add(round,hair,[0,.153,-.054],[0,0,0],[.111,.101,.091]);
  const still=[0,0,0];
  for(const s of [-1,1]){
    const patch=(color,x,y,z,w,h,d,r=0)=>head.add(round,color,[s*x,y,z],[0,s*r,0],[w,h,d]);
    const line=(color,pts,r)=>head.tube(color,pts.map(([x,y,z])=>[s*x,y,z]),r,6,8);
    patch(0xbe7353,.108,.136,.002,.02,.032,.017);
    patch(0x8e4939,.119,.137,.009,.005,.019,.009);
    line(hair,[[.104,.204,.035],[.105,.166,.033],[.102,.135,.029]],.007);
    patch(0xe3d2b1,.043,.157,.102,.018,.0055,.005,.46);
    patch(0x49291f,.041,.157,.108,.0079,.006,.004,.46);
    patch(ink,.041,.157,.111,.0049,.0047,.002,.46);
    patch(0xffedce,.039,.159,.113,.001,.001,.0011);
    line(0x744131,[[.024,.155,.111],[.042,.15,.107],[.061,.156,.097]],.0015);
    line(0x361e1a,[[.024,.157,.111],[.038,.163,.11],[.053,.163,.104],[.063,.158,.095]],.0021);
    line(hair,[[.019,.169,.122],[.038,.175,.119],[.056,.177,.11],[.071,.173,.095]],.0043);
    line(0x35292a,[[.025,.136,.116],[.044,.136,.112],[.064,.135,.101]],.0037);
    line(0x502f26,[[.013,.116,.135],[.017,.117,.131],[.022,.118,.126]],.002);
    line(0x884030,[[0,.093,.115],[.009,.094,.115],[.023,.091,.112],[.03,.09,.109]],.0025);
  }
  head.add(round,0xb36752,[0,.085,.113],still,[.021,.004,.003]);
  head.tube(0x602c23,[[-.027,.09,.11],[0,.089,.117],[.027,.09,.11]],.0018,6,10);
}

// Six instanced batches for the whole defence. A single pose supplies the
// WebGL meshes, CPU rasterizer, glove position and base runners.
export function fieldKit(T,scene,positions,runner,{Batch,shape,trunk,round,cloth,gloveGeo,skin,cream,navy,blue,grey,red}){
  const body=new Batch(),leg=new Batch(),shin=new Batch(),arm=new Batch(),fore=new Batch(),mitt=new Batch();
  const shirt=runner?blue:cream,trim=runner?0xf6c057:red;
  const straight=[0,0,0];
  body.add(shape(trunk,12),shirt,[0,.76,0],straight,[.9,1,.9]);
  body.add(new T.CylinderGeometry(.173,.163,.044,10),navy,[0,.787,0],straight,[1,1,.77]);
  body.add(shape([[1.37,.073,.072],[1.444,.055,.073],[1.501,.084,.101],
    [1.56,.088,.097],[1.614,.085,.096]],12),skin);
  body.add(round,0x381f18,[0,1.543,-.046],straight,[.092,.088,.077]);
  body.add(round,navy,[0,1.617,-.008],straight,[.108,.088,.113]);
  body.add(round,navy,[0,1.596,.096],straight,[.102,.012,.087]);
  for(const side of [-1,1]){
    body.box(navy,[side*.039,1.546,.09],[.024,.008,.009]);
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
    const {index,extension=0,scoop=0,wind=0}=g.userData;
    const stride=Math.sin(phase)*strength,turn=.184*stride;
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
      const push=grab?-2.34:i&&scoop?-.75:-.73*cycle-.179+.694*strength;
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
