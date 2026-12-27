import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {foundry} from '../sector-01/foundry.js';
import {shelves,sites,width,height} from './studio-floor.js';
import {pi,paper,materials,sign,mount,reelDeck,tint,disposeTree} from './cassette.js';
import {employeePass,hardware} from './service.js';
import {elevator} from './arrival.js';

const H=3.45,west=-5.929;
const clamp=x=>Math.max(0,Math.min(1,x));
const norm=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};

function linoleum(){
  const tile=paper(512,512,(c,w,h,rand)=>{
    c.fillStyle='#261e1a';c.fillRect(0,0,w,h);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=i*128,y=j*128;
      c.fillStyle=(i+j)%2?'#5a4c3d':'#877563';c.fillRect(x+1,y+1,126,126);
      for(let u=0;u<120;u++){
        c.fillStyle=rand()<.5?'#13070219':'#fee5b61e';
        c.fillRect(x+rand()*102,y+rand()*126,1+25*rand(),.5+rand()*1.9);
      }
      c.fillStyle='#f4dca90e';c.fillRect(x+1,y+2,126,1.5);
    }
    for(let u=0;u<85;u++){
      const x=rand()*w,y=rand()*h;
      c.strokeStyle='#24110228';c.lineWidth=rand()*1.7;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*86-25,y+rand()*16-18);c.stroke();
    }
  });
  tile.repeat.set(6,7);
  return new T.MeshPhongMaterial({map:tile,bumpMap:tile,bumpScale:.021,shininess:22,specular:0x625748});
}
function wainscot() {
  const map=paper(448,512,(c,w,h,r)=>{
    c.fillStyle='#a78f71';c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=4) {
      c.fillStyle=i%28?'#10110e16':'#29171139';
      c.fillRect(i,0,1,h);
    }
    for(let j=0;j<270;j++) {
      const x=r()*w,y=r()*h;
      c.fillStyle='#221d1324';c.fillRect(x,y,1+r()*4,r()*36);
      if(j%5)continue;
      const cloud=c.createRadialGradient(x,y,0,x,y,r()*100+1);
      cloud.addColorStop(0,'#23161225');cloud.addColorStop(1,'#4f453d00');
      c.fillStyle=cloud;c.fillRect(0,0,w,h);
    }
    c.fillStyle='#472921';c.fillRect(0,h*.667,w,h);
    for(let j=0;j<16;j++) {
      c.fillStyle='#1b100f';c.fillRect(j*28,h*.667,2,h);
      c.fillStyle='#ae826840';c.fillRect(j*28+2,h*.667,2,h);
    }
    c.fillStyle='#be9260';c.fillRect(0,h*.667,w,4);
    c.fillStyle='#291b19';c.fillRect(0,h*.677,w,10);c.fillRect(0,h-24,w,24);
  });
  map.repeat.set(5,1);
  return new T.MeshPhongMaterial({map,bumpMap:map,bumpScale:.021,shininess:8,specular:0x383131});
}
function library(b,m,o,r) {
  const north=o.w>o.d,span=north?o.w:o.d,depth=north?o.d:o.w;
  const pose=mount(o.x,0,o.z,north?0:pi/2);
  const box=(mat,p,size,t)=>b.box(mat,p,size,undefined,pose,t);
  box(m.ink,[0,1.235,0],[span,2.46,.05]);
  for(const side of [-1,1]){
    box(m.body,[(span/2-.027)*side,1.232,0],[.053,2.46,depth]);
    box(m.bronze,[0,2.412,side*.402],[span,.034,.024]);
  }
  for(let row=0;row<=6;row++){
    box(m.metal,[0,.136+row*.37,0],[span,.048,depth]);
    for(const side of [-1,1])box(m.ink,[0,.127+row*.37,.398*side],[span,.019,.029]);
    if(row===6)break;
    for(const side of [-1,1]){
      const palette=[0xded3bb,0xc9b697,0xd3c4a6,0x8b593e,0x998878,0x655548,0xa58c65,0x667373];
      let x=-span/2+.062;
      while(x<span/2-.21) {
        const w=.068+.099*r(),h=.246+.065*r();
        const col=tint(palette[Math.floor(r()*palette.length)]);
        const y=.16+row*.37,z=(.193-.024*r())*side;
        const u=x+w*.5;
        if(r()>.075) {
          box(m.reel,[u,y+h*.5,z],[w-.009,h,.297],col);
          box(m.paper,[u,y+h*.67,z+.153*side],[w*.69,.096,.012]);
          box(m.ink,[u,y+h*.712,z+.161*side],[w*.42,.012,.006]);
          if(r()<.34)box(m.bronze,[u,y+.044,z+.156*side],[w*.73,.021,.009]);
        }
        x+=w;
      }
    }
  }
}
function mixer(b,dyn,m,o,r) {
  const pose=mount(o.x,0,o.z,pi),record=o.x>0;
  const box=(key,x,y,z,w,h,d,rot)=>b.box(m[key],[x,y,z],[w,h,d],rot,pose);
  box('brown',0,.471,0,1.816,.89,.78);
  box('ink',0,.951,0,1.873,.1,.863);
  for(const side of [-1,1])box('bronze',side*.875,.5,0,.027,.93,.82);
  // Auxiliary on-air fascia and a bevelled bakelite panel.
  box('body',0,1.282,-.259,1.778,.64,.228);
  box('ink',0,1.318,-.126,1.323,.433,.051);
  const placard=record?sign('館 内 放 送','ON AIR   /   LINE  3','#71352b'):sign('磁 気 消 去','ERASE   /   LINE  3','#1d5054');
  b.flat(placard,[0,1.318,-.091],[1.26,.387,1],undefined,pose);
  b.flat(placard,[0,1.318,-.378],[1.26,.387,1],[0,pi,0],pose);
  for(let i=-5;i<=5;i++) {
    const x=i*.099;
    box('metal',x,1.012,.139,.083,.03,.462);
    box('ink',x,1.038,.121,.015,.041,.283);
    box('reel',x,1.084,.014+r()*.222,.068,.057,.055);
    for(let j=0;j<6;j++)box('ink',x+.021,1.032,.05*j,.013,.005,.007);
    box(i%4?'ivory':'red',x,1.052,.329,.043,.042,.037);
  }
  const base=record?'red':'green';
  b.tube(m.rubber,[.727,1.053,.164],[.226,.082,.226],undefined,pose);
  b.tube(m[base],[.727,1.147,.164],[.177,.119,.177],undefined,pose);
  b.tube(m.ink,[-.723,1.054,.148],[.244,.075,.244],undefined,pose);
  if(record) {
    // A ribbon microphone, its articulated stem and a coiled cable.
    b.tube(m.metal,[-.723,1.29,.148],[.034,.403,.034],undefined,pose);
    b.ball(m.bronze,[-.723,1.664,.148],[.212,.39,.179],undefined,pose);
    for(let i=-4;i<=4;i++){
      const edge=.97-.21*(i/4)**2;
      b.tube(m.rubber,[-.723,1.664+i*.032,.148],[.219*edge,.017,.185*edge],undefined,pose);
    }
    box('bronze',-.723,1.664,.238,.019,.285,.014);
    b.wire(m.ink,[[-.796,1.664,.108],[-.854,1.31,.143],[-.804,1.043,.26],[-.943,.99,.23],[-.98,.41,.23],[-.87,.13,.056]],.012,pose);
  } else {
    b.tube(m.reel,[-.723,1.162,.148],[.171,.158,.171],undefined,pose);
    box('ink',-.737,1.246,.163,.037,.018,.1,[0,.63,0]);
  }
  const light=new T.Object3D();pose.add(light);light.position.set(.786,1.456,-.129);
  dyn.ball(m.green,[0,0,0],[.101,.101,.056],undefined,light);
  return choice=>{
    light.scale.setScalar(choice===(record?'voice':'erase')?1:.001);
    pose.updateMatrixWorld(true);
  };
}
function room(scene,m) {
  let seed=8892;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
  const b=foundry(T,scene),dyn=foundry(T,scene,true);
  const panels=[],tapes=[];
  const wall=wainscot();
  b.flat(linoleum(),[0,0,0],[width,height,1],[-pi/2,0,0]);
  b.flat(m.body,[0,H,0],[width,height,1],[pi/2,0,0]);
  for(const d of [-1,1]) {
    b.flat(wall,[d*width/2,H*.5,0],[height,H,1],[0,-d*pi/2,0]);
    b.flat(wall,[d*3.766,H*.5,height/2],[5.471,H,1],[0,pi,0]);
  }
  b.flat(wall,[0,H*.5,-height/2],[width,H,1]);
  b.box(m.brown,[0,2.965,7.433],[2.29,.97,.119]);
  for(let i=-5;i<=5;i++)b.box(m.metal,[i*1.175,H-.028,0],[.021,.041,height]);
  for(let i=-6;i<=6;i++)b.box(m.metal,[0,H-.029,i*1.175],[width,.04,.025]);
  for(const x of [-4.33,0,4.33])for(const z of [-4.86,.06,4.56]){
    b.box(m.ink,[x,3.366,z],[1.29,.143,.45]);
    for(const offset of [-.11,.11]){
      const hue=x===0&&z>1?m.green:m.ivory;
      b.tube(hue,[x,3.281,z+offset],[.063,1.14,.063],[0,0,pi/2]);
    }
    for(let i=-3;i<=3;i++)b.box(m.body,[x+i*.184,3.239,z],[.019,.036,.412]);
  }
  for(let i=0;i<3;i++){
    const x=-.67-i*.062;
    b.tube(m.bronze,[x,3.178,0],[.037,height,.037],[pi/2,0,0]);
  }
  for(const o of shelves){
    if(o.kind==='tapes')library(b,m,o,r);
    if(o.kind==='mixer')panels.push(mixer(b,dyn,m,o,r));
    if(o.kind==='pillar'){
      b.box(m.brown,[o.x,H/2,o.z],[o.w,H,o.d]);
      for(const y of [.071,.178,1.21,2.79,2.94,3.34])b.box(m.bronze,[o.x,y,o.z],[o.w+.062,.026,o.d+.052]);
    }
    if(o.kind==='locker'){
      b.box(m.body,[o.x,o.h/2,o.z],[o.w,o.h,o.d]);
      const sign=Math.sign(o.x);
      for(let i=-2;i<=2;i++){
        const x=o.x-sign*.455,z=o.z+i*.516;
        b.box(m.metal,[x,1.096,z],[.021,1.991,.498]);
        b.box(m.ink,[x-.029*sign,1.087,z+.159],[.051,.072,.103]);
        for(const y of [.31,1.91])for(let k=0;k<5;k++)
          b.box(m.ink,[x-.017*sign,y+.023*k,z],[.016,.015,.274]);
      }
    }
    if(o.kind==='booth'){
      b.box(m.brown,[0,.651,o.z],[o.w,1.302,o.d]);
      b.box(m.bronze,[0,1.327,o.z],[o.w+.072,.051,o.d+.066]);
      b.flat(sign('放 送 室','録音は時刻の古い順に'),[0,.846,o.far+.009],[1.16,.36,1]);
      for(let k=0;k<12;k++)b.box(k%4?m.paper:m.ink,[(r()-.5)*.31,1.362+k*.013,o.z],[.606,.014,.483],[0,r()*.192-.096,0]);
      b.flat(sign('Ａ　Ｂ　Ｃ','録音棚　／　館内放送'),[0,2.674,o.z],[1.914,.59,1]);
      for(const x of [-.82,.82])b.tube(m.ink,[x,3.181,o.z],[.014,.438,.014]);
    }
    if(o.kind==='cabinet'){
      b.box(m.brown,[o.x,.62,o.z],[o.w,1.24,o.d]);
      b.box(m.ink,[o.x,1.264,o.z],[o.w+.054,.04,o.d+.033]);
      for(let i=-1;i<=1;i++)for(let j=0;j<4;j++){
        const z=o.z+i*.784,y=.221+j*.281;
        b.box(m.body,[o.left-.018,y,z],[.039,.25,.754]);
        b.box(m.bronze,[o.left-.055,y,z],[.074,.03,.21]);
      }
      for(let i=0;i<11;i++)b.box(m.paper,[o.x+(r()-.5)*.032,1.292+i*.023,o.z-.659],[.643,.023,.48],[0,r()*.16,0]);
    }
  }
  // Photo pass hidden behind a ledger on the east wall.
  const badge=new T.Group();scene.add(badge);
  badge.position.set(5.74,1.457,1.56);
  badge.rotation.y=-pi/2;
  const desk=foundry(T,badge);
  desk.box(m.brown,[0,0,0],[.439,.279,.048]);
  desk.flat(employeePass(),[0,0,.026],[.426,.255,1]);
  desk.tube(m.brown,[0,-.122,0],[.046,.102,.046]);
  desk.fix();
  for(const t of sites.slice(0,3))tapes.push(reelDeck(b,dyn,m,t));
  b.flat(sign('夜 間 勤 務','ARCHIVE   /   GINREI'),[-3.49,2.297,-7.38],[2.311,.722,1]);
  b.flat(sign('順 番 厳 守','時刻の古い録音から再生'),[3.49,2.297,-7.38],[2.311,.722,1]);
  b.flat(sign('昇 降 機','  ▼   ３Ｆ    /    M3','#163f35','#a1ffd3'),[0,2.763,7.317],[1.486,.457,1],[0,pi,0]);
  const doors=[];
  for(const dir of [-1,1]){
    const leaf=mount(dir*.511,1.252,7.209);
    dyn.box(m.metal,[0,0,0],[1.018,2.51,.072],undefined,leaf);
    for(let i=-3;i<=3;i++)dyn.box(m.bronze,[i*.122,0,-.041],[.007,2.411,.012],undefined,leaf);
    dyn.box(m.ink,[-dir*.454,0,-.044],[.018,2.469,.023],undefined,leaf);
    doors.push(leaf);
    b.box(m.bronze,[dir*1.087,1.295,7.176],[.093,2.589,.148]);
    b.box(m.ink,[dir*1.37,1.448,7.239],[.239,.502,.095]);
    for(const y of [1.366,1.536])b.tube(m.ivory,[dir*1.37,y,7.179],[.094,.04,.094],[pi/2,0,0]);
    for(const y of [.46,2.71])b.box(m.bronze,[west-.017,y,.23],[.11,.104,4.761]);
    b.box(m.body,[west-.027,1.611,.23+dir*2.283],[.096,2.335,.11]);
  }
  b.box(m.bronze,[0,2.509,7.196],[2.271,.071,.154]);
  const service=hardware(scene,b,dyn,m,r);
  b.fix();dyn.fix();
  return (s,t,prefs)=>{
    const q=s.shift;
    badge.visible=!q.employee;
    service(s,t,prefs);
    for(let i=0;i<tapes.length;i++)tapes[i](s.time,q.queue.includes(i),prefs.reduce);
    for(let i=0;i<panels.length;i++)panels[i](q.choice);
    for(let i=0;i<doors.length;i++){
      const dir=i?1:-1;
      doors[i].position.x=dir*(.511+(s.phase==='escape'?ease(s.age/1.57)*1.061:0));
      doors[i].updateMatrixWorld(true);
    }
    dyn.update();
  };
}

function glass(scene) {
  const target=new T.WebGLRenderTarget(164,132,{depthBuffer:true});
  const uniforms={plate:{value:target.texture},visibleMirror:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec4 clip; varying vec2 frame;
      void main(){frame=uv;clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}`,
    fragmentShader:`uniform sampler2D plate; uniform float visibleMirror;
      varying vec4 clip; varying vec2 frame;
      void main(){
        vec2 v=clip.xy/clip.w*.5+.5;
        vec3 image=texture2D(plate,vec2(1.-v.x,v.y)).rgb;
        float streak=.025*sin(frame.x*97.+.9*sin(frame.x*477.)+.23*frame.y);
        float vignette=smoothstep(.0,.074,min(min(frame.x,1.-frame.x),min(frame.y,1.-frame.y)));
        vec3 tint=vec3(.037,.076,.082)*(1.+streak*3.);
        gl_FragColor=vec4((tint+image*vec3(.56,.78,.85)*visibleMirror)*(.27+.73*vignette)+streak*.5,1.);
        #include <colorspace_fragment>
      }`,
  });
  const surface=new T.Mesh(new T.PlaneGeometry(4.55,2.249),material);
  surface.position.set(west,1.598,.23);surface.rotation.y=pi/2;
  scene.add(surface);
  const mirror=new T.PerspectiveCamera(),forward=new T.Vector3();
  let delay=0;
  function draw(renderer,camera,quality,s,ghost) {
    const p=s.player;
    const d=Math.hypot(p.x-west,p.z-.23);
    camera.getWorldDirection(forward);
    const dot=forward.x*(west-p.x)+forward.z*(.23-p.z);
    const visible=d<10&&dot>.18*d-1.88;
    uniforms.visibleMirror.value=visible?1:0;
    if(!visible){delay=0;return;}
    if(delay>0){delay--;return;}
    delay=quality==='low'?3:quality==='high'?0:1;
    const w=quality==='low'?196:quality==='high'?548:336;
    target.setSize(w,Math.min(692,Math.max(96,Math.round(w/camera.aspect))));
    mirror.copy(camera);
    mirror.position.x=2*west-camera.position.x;
    mirror.rotation.set(camera.rotation.x,-camera.rotation.y,-camera.rotation.z,'YXZ');
    surface.visible=false;
    const root=ghost.root;
    const dormant=!s.shift.echo.wake;
    if(dormant){
      root.visible=true;
      root.position.set(Math.max(-5.44,p.x-1.1),0,Math.max(-1.53,Math.min(1.9,p.z+.046)));
      root.rotation.y=-pi*.5;
      ghost.update(s.time,0,0,0,0,.95);
    }
    renderer.setRenderTarget(target);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    if(dormant)root.visible=false;
    surface.visible=true;
  }
  return {draw,dispose:()=>target.dispose()};
}

export function booth(renderer,createMannequin) {
  const scene=new T.Scene();
  scene.fog=new T.FogExp2(0x131b20,.073);
  scene.background=new T.Color(0x0e1719);
  const m=materials();
  const furniture=room(scene,m);
  const lift=elevator(scene,m,createMannequin);
  const echo=createMannequin(1);
  scene.add(echo.root);
  const windowPane=glass(scene);
  const sky=new T.HemisphereLight(0xc7e2ef,0x8e4927,.717);
  const floorLight=new T.PointLight(0xffd7a1,19,11,1.6);
  const back=new T.PointLight(0x8ad3e6,22,11,1.45);
  const red=new T.PointLight(0xff6044,12,8.7,1.56);
  const lamp=new T.SpotLight(0xfff0cd,0,12,.446,.57,1.21);
  floorLight.position.set(.1,3.17,-3.7);back.position.set(-3.38,2.81,1);
  red.position.set(3.01,2.74,3.17);
  lamp.shadow.mapSize.set(512,512);
  lamp.shadow.bias=-.00063;lamp.shadow.normalBias=.026;
  lamp.shadow.camera.near=.21;lamp.shadow.camera.far=12;
  scene.add(sky,floorLight,back,red,lamp,lamp.target);
  const dir=new T.Vector3(),aim=new T.Vector3();
  const cast=renderer.shadowMap.enabled;
  const attune=renderer.shadowMap.type;
  function draw(camera,s,t,prefs,aspect){
    const q=s.shift,p=s.player,e=q.echo;
    const motion=prefs.reduce?0:prefs.bob;
    const bob=clamp(s.pace/4.9)*motion;
    const shake=s.stagger*motion;
    const scare=s.phase==='scare'&&!prefs.reduce;
    const leave=s.phase==='escape';
    camera.clearViewOffset();camera.aspect=aspect;camera.zoom=1;
    camera.fov=(aspect<.84?81:67)+bob*3.1;
    camera.position.set(p.x,1.562+.026*bob*Math.sin(s.steps*9.16),p.z);
    camera.rotation.set(p.pitch+shake*.18*Math.cos(31*t),-p.yaw,bob*.019*Math.sin(s.steps*4.58),'YXZ');
    if(leave){
      const r=ease(s.age/1.03),approach=ease((s.age-.62)/2.83);
      camera.position.x*=1-r;
      camera.position.y=1.567-.092*r;
      camera.position.z+=(5.985-p.z)*r+(prefs.reduce?1.09:1.676)*approach;
      camera.rotation.set(p.pitch*(1-r)-.082*r,-p.yaw-norm(pi,p.yaw)*r,0,'YXZ');
    }
    let attack=0;
    if(scare){
      attack=ease(s.age/.31);
      camera.position.y=1.57-.196*attack;
      camera.rotation.set(.01*Math.sin(t*41),-Math.atan2(e.x-p.x,p.z-e.z),.014*Math.cos(t*24),'YXZ');
    }
    camera.updateProjectionMatrix();camera.getWorldDirection(dir);
    echo.root.visible=e.wake&&!leave;
    if(e.wake){
      echo.root.position.set(e.x,0,e.z);echo.root.rotation.y=pi-e.yaw;
      if(scare) {
        const reach=1.26-.49*attack;
        echo.root.position.set(p.x+dir.x*reach,0,p.z+dir.z*reach);
        echo.root.rotation.y=camera.rotation.y;
      }
      if(scare||(!e.stun&&!e.lit)||!e.step)
        echo.update(t,e.step,attack,clamp(e.pace/1.48),e.gaze,prefs.reduce?0:.82);
    }
    const f=(q.alarm>0||q.choice==='voice')?(prefs.reduce?1:.79+.19*Math.cos(t*3)):0;
    const b=prefs.brightness;
    sky.intensity=(.66-.24*f)*b;
    floorLight.intensity=(26-19*f)*b;
    back.intensity=(21+4*clamp(q.arrival))*b;
    red.intensity=(15+34*f)*b;
    if(leave){
      red.position.set(.14,2.182,7.723);
      red.intensity=(s.shift.rescued?2.38:4.48)*b;
      red.color.set(q.choice==='erase'?0xacedff:q.rescued?0xffdebb:0xff8857);
    } else {
      red.position.set(3.01,2.74,3.17);
      red.color.set(0xff6044);
    }
    lamp.intensity=(s.light?17:scare?.68:0)*b;
    lamp.position.copy(camera.position).addScaledVector(dir,.045);
    aim.copy(dir).multiplyScalar(4.72);lamp.target.position.copy(camera.position).add(aim);
    lamp.castShadow=prefs.quality!=='low';
    renderer.shadowMap.enabled=lamp.castShadow;
    renderer.shadowMap.type=T.PCFShadowMap;
    lamp.shadow.autoUpdate=s.light||scare;
    furniture(s,t,prefs);
    lift.draw(s,prefs);
    if(!scare&&!leave)windowPane.draw(renderer,camera,prefs.quality,s,echo);
    renderer.render(scene,camera);
    renderer.shadowMap.enabled=cast;
    renderer.shadowMap.type=attune;
  }
  function dispose(){
    scene.remove(echo.root);echo.dispose();
    windowPane.dispose();lift.dispose();disposeTree(scene);
  }
  return {draw,dispose};
}
