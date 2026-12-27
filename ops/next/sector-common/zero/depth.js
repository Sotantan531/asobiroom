import {pi,sector,sheet} from './art.js';
import {dialY} from './hardware.js';

function windowLight(secret){
  const board=sheet(256,512);
  const c=board.getContext('2d');
  const g=c.createLinearGradient(0,0,0,512);
  g.addColorStop(0,secret?'#497a93':'#7c6768');
  g.addColorStop(.6,secret?'#ceeedc':'#ffd9a0');
  g.addColorStop(.71,secret?'#edffeb':'#fff5d5');
  g.addColorStop(1,secret?'#6a9493':'#654632');
  c.fillStyle=g;c.fillRect(0,0,256,512);
  c.fillStyle='#3e332d94';
  for(let j=0;j<3;j++){
    c.beginPath();c.moveTo(0,500);
    for(let k=0;k<31;k++)c.lineTo(k*10,338+j*26+Math.cos(k*.34+j)*9+Math.sin(k*1.69)*6);
    c.lineTo(258,527);c.fill();
  }
  function branch(x,y,a,r,w,n) {
    c.strokeStyle='#172621';c.lineWidth=w;
    c.beginPath();c.moveTo(x,y);
    const X=x+r*Math.cos(a),Y=y+r*Math.sin(a);
    c.lineTo(X,Y);c.stroke();
    if(n<=0)return;
    branch(X,Y,a-.33,r*.74,w*.71,n-1);
    branch(X,Y,a+.27,r*.87,w*.66,n-1);
  }
  branch(38,374,-1.61,79,7,6);
  branch(200,371,-1.05,124,12,7);
  for(const x of [4,243])c.fillRect(x,0,9,512);
  for(const y of [116,232,346,461])c.fillRect(0,y,256,7);
  return board;
}

// A short, real corridor behind the hinged gauge. Both endings share the
// aperture. The returning child leaves a second smaller row of wet prints.
export function walkout(T,kit){
  const {group,batch,mesh,light,stock,flare,canvas}=kit;
  const tube=group(kit.slots[0].root,0,dialY,-.059);
  tube.visible=false;
  batch(tube,'passage',stock,b=>{
    const f=[pi/2,0,0];
    b.lathe(0x274342,[0,0,0],[[.625,0],[.625,-.28],[.93,-1.42],[.93,-7.01]],26,f);
    for(let i=0;i<9;i++){
      const z=-.29-i*.759;
      const r=i===0?.616:i===1?.798:.901;
      b.lathe(0xc09059,[0,0,z],[[r+.047,.021],[r,.008],[r,-.05],[r+.044,-.063]],24,f);
      for(const s of [-1,1]){
        b.box(0x544034,[s*.51,-.31,z],[.04,.448,.052]);
        b.box(0xba934b,[s*.52,-.101,z],[.068,.042,.07]);
      }
    }
    for(const s of [-1,1]){
      b.box(0xda9d52,[s*.512,-.105,-3.511],[.044,.05,6.433]);
      b.box(0x785638,[s*.513,-.224,-3.511],[.026,.021,6.433]);
      b.box(0x62462e,[s*.38,-.495,-3.414],[.018,.018,6.1]);
      b.box(0xc49050,[s*.42,.08,-6.56],[.049,1.43,.127]);
      for(let j=0;j<6;j++){
        const x=s*.481,z=-.61-j*.98;
        b.box(0x705032,[s*.511,-.164,z],[.029,.099,.044]);
        for(const k of [-1,1]){
          b.lathe(0xc89a5a,[x,-.266+k*.054,z],[[.028,-.014],[.033,-.009],[.03,.012],[0,.015]],14);
          b.lathe(0x493520,[x+s*.003,-.266,z+k*.027],[[.003,-.057],[.003,.057]],6);
        }
        b.lathe(0x64422e,[x,-.266,z],[[.031,-.004],[.032,.004],[.023,.004]],14);
      }
    }
    for(let j=0;j<6;j++){
      const y=j===0?.559:.78,z=-.538-j*.986;
      b.lathe(0x6b513c,[0,y,z],[[.102,-.01],[.128,-.01],[.149,.018],[.115,.067],[.035,.09],[.024,.196]],22);
      b.lathe(0xc9aa71,[0,y,z],[[.134,-.012],[.15,-.009],[.152,.006],[.13,.008]],22);
      for(let k=0;k<6;k++){
        const x=Math.sin(k*pi/3),a=Math.cos(k*pi/3);
        b.tube(0x48351d,[[x*.116,y,z+a*.116],[x*.076,y-.072,z+a*.076],[x*.004,y-.098,z+a*.004]],.004,5,7);
      }
    }
    for(let j=0;j<41;j++){
      const col=j%2?0x43524b:0x434941;
      b.box(col,[0,-.568,-.087-j*.17],[j<4?.77:1.48,.093,.166]);
    }
    b.box(0x1b2826,[0,0,-6.794],[2.6,2.6,.05]);
  });
  const bulbs=batch(tube,'passage bulbs',light.clone(),b=>{
    for(let j=0;j<6;j++){
      b.lathe(0xffe6ac,[0,j===0?.559:.78,-.538-j*.986],[[0,-.088],[.037,-.078],[.081,-.047],[.107,.004]],22);
      for(const s of [-1,1])b.lathe(0xffedb8,[s*.481,-.266,-.61-j*.98],[[.024,-.049],[.026,.049]],13);
    }
  });
  bulbs.material.vertexColors=true;
  for(let j=0;j<6;j++){
    const haze=new T.Sprite(flare);
    haze.scale.set(.65,.5,1);
    haze.position.set(0,j===0?.465:.692,-.458-j*.986);
    tube.add(haze);
  }
  const sun=new T.MeshBasicMaterial({map:canvas(windowLight(false))});
  mesh(tube,new T.PlaneGeometry(.827,1.31),sun,0,.124,-6.574);
  const prints=[];
  const shoe=new T.Shape();
  shoe.moveTo(-.018,-.042);
  shoe.bezierCurveTo(-.036,-.027,-.049,.022,-.034,.058);
  shoe.bezierCurveTo(-.022,.086,.037,.072,.041,.044);
  shoe.lineTo(.023,-.047);shoe.closePath();
  const heel=new T.Shape();
  heel.moveTo(-.016,-.066);heel.lineTo(.02,-.066);
  heel.bezierCurveTo(.033,-.136,-.037,-.14,-.016,-.066);
  const imprint=new T.ShapeGeometry([shoe,heel],5);
  for(let j=0;j<16;j++)for(let who=0;who<=1;who++){
    const step=mesh(tube,imprint,new T.MeshBasicMaterial({color:who?0xa3ebdb:0xd3a674,transparent:true}),
      (who?.165:-.165)+(j%2?.057:-.057),-.515,-.68-j*.301);
    step.rotation.set(-pi/2,0,j%2?-.115:.115);
    step.scale.setScalar(who?.718:1);
    prints.push({step,who,k:j});
  }
  let blue=false;
  return (slot,mode,t)=>{
    tube.visible=mode>2;
    if(!tube.visible)return;
    const parent=kit.slots[slot].root;
    if(tube.parent!==parent)parent.add(tube);
    if(blue!==(mode===4)){
      blue=mode===4;
      sun.map.dispose();sun.map=canvas(windowLight(blue));sun.needsUpdate=true;
    }
    for(const {step,who,k} of prints){
      step.visible=!who||mode===4;
      if(step.visible)step.material.opacity=Math.min(1,Math.max(0,(t-.3-k*.025-who*.12)*11));
    }
  };
}

export function tank(T,renderer,scene,kit) {
  const surface=.251;
  const pit=kit.group(scene);
  kit.batch(pit,'grate',kit.trim,b=>{
    for(let i=0;i<5;i++){
      b.space([0,0,0],[0,-i*sector,0]);
      b.box(0x302116,[0,surface+.005,-2.814],[3.985,.013,.034]);
      for(let j=-18;j<=18;j++)b.box(0x46453c,[j*.108,surface+.007,-2.907],[.023,.021,.181]);
    }
  });
  const target=new T.WebGLRenderTarget(384,192,{depthBuffer:true});
  const view=new T.PerspectiveCamera();
  const projected=new T.Matrix4(),front=new T.Vector3();
  const material=new T.ShaderMaterial({
    uniforms:{mirrored:{value:target.texture},projected:{value:projected},seconds:{value:0}},
    vertexShader:`
      uniform mat4 projected;
      varying vec3 world;
      varying vec4 samplePos;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        samplePos=projected*p;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:`
      uniform sampler2D mirrored;
      uniform float seconds;
      varying vec3 world;
      varying vec4 samplePos;
      void main(){
        vec2 uv=.5+.5*samplePos.xy/max(.01,samplePos.w);
        float z=sin(dot(world.xz,vec2(23.,49.))+seconds*1.43)
          +.57*sin(dot(world.xz,vec2(54.,12.))+seconds*1.81)
          +.31*cos(dot(world.xz,vec2(158.,73.))-seconds*3.4);
        vec3 col=texture2D(mirrored,clamp(uv+vec2(.004,.014)*z,.001,.999)).rgb;
        float glint=pow(abs(z)*.53,7.)*.21;
        gl_FragColor=vec4(vec3(.007,.025,.028)+vec3(.25,.41,.4)*col+vec3(.35,.53,.49)*glint,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const lake=kit.mesh(pit,new T.CircleGeometry(3.749,5,pi/2-sector*.5),material,0,surface,0);
  lake.rotation.x=-pi/2;
  let previous=-100,angle=0;
  function render(camera,t,yaw,enabled,force=false){
    pit.visible=enabled;
    if(!enabled)return;
    material.uniforms.seconds.value=t;
    if(!force&&t-previous<.34&&Math.abs(yaw-angle)<.055)return;
    previous=t;angle=yaw;
    view.copy(camera);
    view.position.y=surface*2-view.position.y;
    camera.getWorldDirection(front);
    front.y*=-1;
    view.lookAt(front.add(view.position));view.updateMatrixWorld();
    projected.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
    const old=renderer.getRenderTarget();
    pit.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,view);
    renderer.setRenderTarget(old);
    pit.visible=true;
  }
  return {render,dispose:()=>target.dispose()};
}
