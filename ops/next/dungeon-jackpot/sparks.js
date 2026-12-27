import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {disposeGroup} from './ruins.js';
const pi=Math.PI,tau=2*pi,crop=t=>Math.min(1,Math.max(0,t));
function glow(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [stop,color] of [[0,'#fff'],[.123,'#ffffffc7'],[.29,'#ffffff67'],[.66,'#ffffff26'],[1,'#ffffff00']])
    grad.addColorStop(stop,color);
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
  return new T.CanvasTexture(canvas);
}
export function lanterns(m,scene){
  const group=new T.Group();scene.add(group);
  const {batch,stone,box,disc,cone}=m;
  const map=glow(),aura=[];
  // Sprite normally uses one shared geometry for the entire Three module.
  // Own our renderer's quad and release it with the rest of the stage.
  let quad;
  function light(){
    const mat=new T.SpriteMaterial({map,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false});
    const node=new T.Sprite(mat);
    quad??=node.geometry.clone();node.geometry=quad;
    group.add(node);aura.push(node);
    return (x,y,z,size,color,intensity=1)=>{
      node.visible=size>.004;
      if(!node.visible)return;
      node.position.set(x,y,z);node.scale.setScalar(size);node.material.color.set(color);
      node.material.opacity=intensity;
    };
  }
  const gateLight=[light(),light(),light()],weapon=light(),halo=light(),shot=light(),flare=light();
  const lamp=[light(),light(),light()];
  const torches=Array.from({length:7},()=>light());
  const moon=light();
  const sky=batch(group,0,0,0,()=>{
    for(let i=0;i<185;i++){
      const x=(i*13.831)%36-18,y=i*5.002%17-4,z=-16-(i%3)*.432;
      const f=i%19?.035:.081;
      box(i%9?'!#eaecff':'!#ffe596',x,y,z,f,f,.017,0,i);
    }
  });
  const sparks=batch(group,0,0,0,()=>{
    for(let i=0;i<92;i++){
      const x=(i*5.679)%12-6,y=i*3.782%6-.252,z=(i*1.673)%9-6;
      const a=i%13?.011:.022;
      box(i%5?'!#ffc76d':'!#9cffff',x,y,z,a,a*1.74,a,i,i*.741);
    }
  });
  const wisps=['#fcce64','#78ffdc','#eeb2ff'].map(color=>batch(group,0,0,0,()=>{
    stone('!'+color,0,.09,0,.295,.329,.312);
    cone('!'+color,0,.282,0,.004,.117,.232,6,0,.285);
    for(const side of [-1,1]){
      stone('!#fff9cb',side*.164,.101,.002,.227,.086,.113,0,.521*side);
      box('#231235',side*.052,.115,.129,.029,.047,.041);
    }
  }));
  const magic=batch(group,0,0,0,()=>{
    for(let i=0;i<5;i++)box('!#dffffc',0,0,0,.083,.541,.088,.79*i,.688*i,i*.321);
  });
  const explosion=batch(group,0,0,0,()=>{
    for(let i=0;i<22;i++){
      const a=tau*i/22,r=.676+(i*1.611)%1;
      box(i%3?'!#ffe595':'!#ff7958',Math.sin(a)*r,Math.cos(a)*r,.218*Math.sin(a*4),
        .041,.166*(i%3+1),.043,0,-a);
    }
  });
  const slash=batch(group,0,0,0,()=>{
    for(let j=0;j<18;j++){
      const a=j*.127-.951;
      box(j%3?'!#fff1ac':'!#fff7e6',Math.cos(a),Math.sin(a),0,.063*Math.sin(j*pi/18),.151,.046,0,a);
    }
  });
  const glyph=batch(group,0,0,0,()=>{
    for(let i=0;i<48;i++){
      const a=i*tau/48;
      box(i%3?'!#afefff':'!#ffe781',Math.sin(a),.022,Math.cos(a),.122,.031,i%3?.041:.177,a);
      if(i%8===0)box('!#a4e5ff',.419*Math.sin(a),.041,.419*Math.cos(a),1.323,.027,.036,a);
    }
  });
  function step(data,time,c,hero,foe,doors,hit,retaliate){
    const {kind,p=0,move,spirits=[],area}=data;
    const gates=kind==='gates',rescue=kind==='wisps',win=kind==='victory',treasure=kind==='loot';
    sparks.rotation.y=time*.052;sparks.position.y=.281*Math.sin(time*.864);
    sky.rotation.z=time*.011;
    for(let i=0;i<torches.length;i++){
      const a=(i+6)*tau/18;
      const k=.83+Math.sin(time*5.83+i*2.96)*.16;
      torches[i](5.59*Math.sin(a),1.555,5.59*Math.cos(a),1.883*k,'#ff9748',.792);
    }
    moon(-2.4,4.57,-13.41,9.18,area===0?'#e6d4f8':'#a593ff',area===0?.79:.23);
    for(let i=0;i<3;i++){
      const door=gates&&doors[i];
      if(door&&door.open)gateLight[i](door.figure.position.x,1.21,-1.536,2.71,door.hue,.57);
      else gateLight[i](0,0,0,0);
      const v=wisps[i];
      v.visible=spirits.includes(i)||rescue&&area===i;
      if(!v.visible){lamp[i](0,0,0,0);continue;}
      const a=i*tau/3+time*1.137;
      const r=rescue&&i===area;
      const spread=win?1.231:1.016;
      const x=[-1,1,.422][i]*spread+.084*Math.sin(a);
      const y=win?[1.415,1.126,2.192][i]:[1.637,1.742,2.098][i];
      v.position.set(r?.848:hero.x+x,r?1.184:y+.125*Math.sin(a),r?.2:hero.z-.329);
      v.scale.setScalar(r?2.327:win?1.112:.815);
      lamp[i](v.position.x,v.position.y+.084,v.position.z+.169,r?2.662:.812,'#ffd789',.7);
    }
    weapon(hero.x,hero.y+1.711,hero.z-.183,.742,c.shine,.52);
    if(foe)halo(foe.x,foe.y+1.101,foe.z-.392,data.rage?5.317:2.812,data.rage?'#fa4040':c.shine,.47);
    else if(treasure)halo(1.03,1.211,.274,3.085,'#ffbc5d',.81);
    else halo(0,1.5,-2.08,win||data.burst?6.834:2.122,data.freeze?'#a4ffff':c.shine,.372);
    magic.visible=!!(move&&[1,4].includes(move.a)&&p>.096&&p<.48&&foe);
    if(magic.visible){
      const u=crop((p-.138)/.279);
      magic.position.set(hero.x+(foe.x-hero.x)*u,1.284+Math.sin(u*pi)*.655,.389);
      magic.rotation.z=p*12;
      shot(magic.position.x,magic.position.y,.586,move.a===4?2.314:1.317,'#62deff');
    }else shot(0,0,0,0);
    slash.visible=!!(move&&[0,4].includes(move.a)&&p>.237&&p<.521);
    if(slash.visible){
      slash.position.set(hero.x+.724,1.041,.581);
      slash.rotation.z=1.219-p*3.975;
      slash.scale.setScalar(move.a===4?1.654:1.061);
    }
    const flash=hit||retaliate,origin=hit?foe:hero;
    explosion.visible=!!(flash&&origin);
    if(explosion.visible){
      const scale=move?.crit||move?.broke?1.476:.91;
      explosion.position.set(origin.x,1.121,.531);
      explosion.scale.setScalar(flash*scale);
      explosion.rotation.z=p*.471;
      flare(origin.x,1.111,.69,flash*scale*2.7,hit?'#ffe789':'#fb7164');
    }else flare(0,0,0,0);
    glyph.visible=!!(data.freeze||data.burst||win||rescue||move&&[1,2,3,4].includes(move.a));
    if(glyph.visible){
      glyph.position.set(hero.x,.052,hero.z);
      glyph.rotation.y=time*.629+p;
      glyph.scale.setScalar(win?1.576:1.108);
    }
  }
  function dispose(){
    for(const sprite of aura){sprite.removeFromParent();sprite.material.dispose();}
    quad?.dispose();map.dispose();disposeGroup(group);
  }
  return {step,dispose};
}
