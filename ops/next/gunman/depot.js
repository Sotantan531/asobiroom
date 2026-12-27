import * as T from '../vendor/three-0.160.1.js';
import {kit,group,TAU} from '../core/mesh.js';
import {sequence} from '../core/vault.js';
import {fit,sky,light} from './mesa.js';
import {locomotive,star} from './steam.js';

const brass=0xf9b64c,ink=0x1c1620;
const disk=c=>{c.rotation.x=Math.PI/2;return c;};
function sheriff(k,train,i,level){
  const x=(i-1)*2.24;
  const base=group(train,x,1.86,1.22);
  const chest=group(base),head=group(base,0,.837);
  const gold=[0xf7ad4b,0xea8f45,0xf1c684][i];
  const band=[0xd33524,0x088f8a,0xa74559][(i+level)%3];
  k.cyl(chest,0x282838,0,.11,0,.48,.61,.303);
  k.box(chest,0xe2c397,0,.26,.31,.36,.42,.09);
  for(const s of [-1,1]){
    k.box(chest,band,s*.318,.211,.249,.14,.41,.1).rotation.z=-s*.33;
    k.ball(chest,0x593332,s*.51,.218,0,.218,.190,.19);
    k.cyl(chest,gold,s*.577,.05,.155,.12,.301,.121).rotation.z=s*.27;
  }
  k.cyl(chest,band,0,.487,.021,.412,.142,.33);
  k.ball(chest,band,.309,.469,.266,.15,.086,.072);
  k.cyl(head,gold,0,0,0,.369,.485,.27);
  k.ball(head,ink,0,.043,.184,.359,.19,.166);
  for(const s of [-1,1]){
    k.ball(head,0xfff4b4,.148*s,.061,.344,.048,.088,.035,'glow');
    k.box(head,brass,.158*s,.181,.345,.182,.038,.036).rotation.z=s*.16;
    k.ball(head,0x724332,.345*s,.043,0,.086,.112,.116);
  }
  if(i!==1){
    for(const s of [-1,1])k.ball(head,0x3f2419,.089*s,-.132,.333,.142,.054,.063).rotation.z=-s*.24;
  }else{
    k.fin(head,band,[[-.31,-.113],[.31,-.113],[0,-.346]],.088).position.z=.30;
  }
  k.cyl(head,0x3c2326,0,.256,0,.608,.087,.411);
  k.cyl(head,0x5d372c,0,.373,0,.357,.245,.303);
  k.cyl(head,band,0,.349,0,.365,.077,.31);
  const hat=k.fin(head,brass,star(5,.116),.034);
  hat.position.set(0,.374,.315);
  k.freeze(chest);k.freeze(head);
  const dial=group(base,0,.135,.48);
  disk(k.cyl(dial,ink,0,0,0,.504,.163,.504));
  disk(k.cyl(dial,0xffcd78,0,0,.093,.47,.101,.47,'glow'));
  disk(k.cyl(dial,0x211626,0,0,.16,.401,.049,.401,'glow'));
  k.freeze(dial);
  const signs=[k.fin(dial,0xffda51,star(5,.355),.015,'glow'),
    k.fin(dial,0x6feee8,[[0,.347],[.285,0],[0,-.347],[-.285,0]],.015,'glow'),
    disk(k.cyl(dial,0xff8577,0,0,0,.262,.036,.262,'glow'))];
  signs.forEach(s=>s.position.z=.206);
  const shutters=[-1,1].map(s=>{
    const root=group(train,x+s*.986,1.769,1.635);
    const plank=group(root,-s*.488,.734);
    k.box(plank,0x622b22,0,0,0,.97,1.431,.099);
    for(let j=-2;j<=2;j++)k.box(plank,j%2?0x98442c:0x84422b,.189*j,0,.061,.177,1.288,.081);
    k.box(plank,0xc67733,0,0,.134,1.455,.125,.039).rotation.z=s*.95;
    for(const y of [-.549,.549]){
      k.box(plank,0x302531,s*.105,y,.157,.759,.117,.087);
      for(const dx of [-.166,.372])disk(k.cyl(plank,brass,s*dx,y,.224,.038,.036,.038));
    }
    disk(k.cyl(plank,brass,-s*.327,0,.237,.083,.138,.083));
    k.freeze(root);return root;
  });
  const impact=group(train,x,2,1.955);
  for(let j=0;j<11;j++){
    const a=TAU*j/11;
    k.box(impact,j%2?0xffef9b:0xffac44,.68*Math.cos(a),.68*Math.sin(a),0,.25,.054,.035,'glow').rotation.z=a;
  }
  k.freeze(impact);
  return ({phase,marks,selected,hit,after,clock,reduced,menu})=>{
    const active=phase==='go'||phase==='shot'||phase==='wait'||menu;
    const open=active||phase==='fake';
    for(const [n,door] of shutters.entries()){
      door.visible=!open||phase==='fake';
      door.rotation.y=(n?1:-1)*(active?1.55:phase==='fake'?.62:0);
    }
    base.visible=open;
    if(!open){impact.visible=false;return;}
    const me=selected===i&&after>=0;
    const fall=me&&hit?Math.max(0,Math.min(1,after/310)):0;
    const tick=reduced?0:Math.sin(clock*4+i*1.34);
    base.position.y=1.86+tick*.023;
    base.rotation.x=reduced?0:-Math.sin(fall*Math.PI)*1.03;
    head.rotation.z=tick*.082;
    head.rotation.y=(menu?.09:.032)*tick;
    const mark=marks?.[i]??i;
    signs.forEach((s,j)=>{s.visible=mark===j;});
    dial.visible=(phase==='go'||phase==='shot'||menu)&&mark>=0;
    dial.scale.setScalar(1+.058*tick);
    dial.rotation.z=me&&!reduced?Math.PI*2*fall:0;
    impact.visible=me&&hit&&!reduced&&after<330;
    const a=1+fall*.86;
    impact.scale.setScalar(a);impact.rotation.z=.34*fall;
  };
}
function bird(k,scene){
  const crow=group(scene);
  k.ball(crow,ink,0,0,0,.246,.13,.112);
  k.ball(crow,ink,.192,.077,0,.111,.126,.112);
  k.spike(crow,brass,.32,.06,0,.046,.126,.056).rotation.z=-Math.PI/2;
  k.ball(crow,0xffffe4,.227,.111,.105,.023,.023,.023,'glow');
  const wings=[-1,1].map(s=>{
    const g=group(crow,0,0,.05*s);
    k.fin(g,0x1e1726,[[.08,0],[.056,.345],[-.281,.602],[-.20,.372],[-.32,.392],[-.211,.16],[-.144,.022]],.055);
    return g;
  });
  return ({bird,reduced})=>{
    crow.visible=bird>=0;
    if(!crow.visible)return;
    crow.position.set(reduced?0:bird*5.8-2.9,3.7+Math.sin(bird*Math.PI)*.42,2.566);
    wings.forEach((w,i)=>w.rotation.x=(i?1:-1)*(reduced?.52:.30+Math.sin(bird*12)*1.06));
  };
}
function hills(k,scene,index){
  const rnd=sequence(index+120);
  const [,,,rock,,sand]=light[index].map(c=>parseInt(c.slice(1),16));
  const field=group(scene);
  k.box(field,sand,0,-.37,-3,120,.31,52,'stone');
  k.box(field,0x683d32,0,-.197,0,60,.146,3.42);
  for(const z of [1.066,-1.066])k.box(field,0x6d5351,0,-.026,z,60,.154,.135);
  // Narrow contact shadows below the moving trucks and front pilot.
  for(const [x,w] of [[-7.3,8.44],[3.65,14.66]]){
    k.box(field,0x482b2a,x,-.129,1.66,w,.032,.385);
    k.box(field,0x58302a,x,-.169,1.98,w*.957,.056,.39);
  }
  k.freeze(field);
  const ties=group(scene);
  for(let n=-48;n<=48;n++)k.box(ties,0x392331,n*.61,-.094,0,.241,.10,3.283);
  k.freeze(ties);
  const near=group(scene);
  const stones=[];
  for(let n=0;n<230;n++){
    const size=.061+rnd()*.21;
    const z=rnd()>.6?-2.6-rnd()*12:2.42+rnd()*6;
    stones.push([rnd()>.36?rock:sand,rnd()*49-24,-.17,z,size*2,size,size,rnd(),rnd(),0]);
  }
  k.crowd(near,k.rock,stones);
  const terrain=group(scene);
  for(let n=-5;n<6;n++){
    const x=n*8+rnd()*2,z=-5.7-rnd()*3.63;
    const h=.85+rnd()*2.95;
    k.cyl(terrain,0x285149,x,h*.44,z,.176,h,.174);
    for(const s of [-1,1]){
      const y=h*(s<0?.269:.41);
      k.box(terrain,0x285149,x+s*.279,y,z,.593,.211,.196);
      k.cyl(terrain,0x285149,x+s*.525,y+h*.14,z,.122,h*.33,.135);
    }
  }
  k.freeze(terrain);
  return t=>{
    ties.position.x=(t*3.05)%.61;
    near.position.x=(t*3.05)%8-4;
    terrain.position.x=(t*3.05)%16-8;
  };
}

export function make(canvas,level,economy,loss){
  const options={antialias:!economy,alpha:false,powerPreference:economy?'low-power':'high-performance'};
  const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
  if(!context)throw Error('No WebGL');
  const renderer=new T.WebGLRenderer({canvas,context,...options});
  const onLost=e=>{e.preventDefault();loss();};
  canvas.addEventListener('webglcontextlost',onLost,{once:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.15,65);
  const train=group(scene);
  const k=kit(economy);
  const run=locomotive(k,train,level);
  const move=hills(k,scene,level);
  const men=[0,1,2].map(i=>sheriff(k,train,i,level));
  const fly=bird(k,scene);
  const sun=new T.DirectionalLight(0xffe6bb,level===5?1.56:2.04);
  sun.position.set(-6,7,8);
  const rim=new T.DirectionalLight(0xff884b,1.44);
  rim.position.set(2,4,-6);
  scene.add(sun,rim,new T.HemisphereLight(level===5?0xa1beff:0xfff1da,0xd19583,1.65));
  scene.fog=new T.Fog(light[level][2],20,54);
  let w=0,h=0,hero,skyTex;
  function draw(s,width,height,dpr){
    const {menu,focus=-1}=s;
    const C=fit(width,height,menu,focus);
    const {span,small,ratio,center}=C;
    if(w!==width||h!==height||hero!==menu||!skyTex){
      w=width;h=height;hero=menu;
      skyTex?.dispose();
      skyTex=new T.CanvasTexture(sky(level,ratio,menu));skyTex.colorSpace=T.SRGBColorSpace;
      scene.background=skyTex;
    }
    if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr))
      renderer.setSize(Math.round(width*dpr),Math.round(height*dpr),false);
    camera.aspect=ratio;
    const reach=menu?14:11.8;
    const x=menu?(small?-7.68:-4.94):focus===-1?0:(focus-1)*2.24;
    const y=menu?2.35:2.28;
    const pan=menu?(small?-.53:-.65):focus===-1?0:.153*(focus-1||1);
    const elevation=menu?.077:.055;
    camera.position.set(x+reach*Math.sin(pan),y+reach*elevation,(menu?0:1.87)+reach*Math.cos(pan));
    camera.lookAt(x,y,menu?0:1.87);
    camera.fov=360/Math.PI*Math.atan(span/(ratio*2*reach));
    camera.setViewOffset(w,h,0,h*(.5-center),w,h);
    camera.updateProjectionMatrix();
    const t=s.reduced?0:s.clock;
    train.position.y=.018*Math.sin(t*14);
    run(t,menu);move(t);fly(s);
    men.forEach(pose=>pose(s));
    renderer.render(scene,camera);
  }
  return {draw,dispose(){
    canvas.removeEventListener('webglcontextlost',onLost);
    k.release();skyTex?.dispose();renderer.dispose();renderer.forceContextLoss();
  }};
}
