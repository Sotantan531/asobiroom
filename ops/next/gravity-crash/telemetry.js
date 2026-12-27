// On-device instrument display only. None of the samples leave the page.
import {TOP,PITCH} from '../../gravity-crash/assembly.js?v=20261220';
import {random,clamp,direction,label} from './catalog.js';
import {cm} from './statics.js';
import {$} from './workshop.js';
const tau=Math.PI*2;
export class Chips{
  constructor(T,stage){
    this.count=56;this.geom=new T.IcosahedronGeometry(1,0);
    this.mesh=new T.InstancedMesh(this.geom,new T.MeshStandardMaterial({roughness:.53,metalness:.42}),this.count);
    this.mesh.count=0;
    this.mesh.frustumCulled=false;
    stage.scene.add(this.mesh);
    this.obj=new T.Object3D();
    this.bits=[];
    this.color=new T.Color();
    this.stage=stage;
  }
  launch(key,origin,seconds,gravity){
    const r=random(Math.floor(origin.y*10+81),key==='blast'?12:21);
    const n=key==='blast'?32:23;
    const shade=key==='blast'?[0xff7c45,0xffc251,0x4c3951,0x9d5e52]:[0x197cbe,0xffb233,0xffecba,0x4a6281];
    for(let i=0;i<n;i++){
      const angle=tau*(i+r()*.67)/n;
      const speed=1.08+3.86*r();
      let x=origin.x,y=origin.y+.096,z=origin.z;
      let u=Math.cos(angle)*speed,v=1.28+3.89*r(),w=Math.sin(angle)*speed;
      const scale=.035+.078*r();
      const path=[];
      // Integrate once. A chip can strike a raised support, bounce onto the
      // moving bed, then fall from its edge onto the lower workshop floor.
      for(let j=0;j<100;j++){
        path.push(x,y,z);
        const h=1/40;
        x+=h*u;z+=h*w;
        const old=y;
        y+=h*(v-.5*gravity*h);v-=gravity*h;
        const col=Math.floor(x/PITCH+4),row=Math.floor(z/PITCH+4);
        let ground=Math.max(Math.abs(x),Math.abs(z))<3.12?.53:-.185;
        if(old>=TOP&&col>=0&&col<8&&row>=0&&row<8&&!this.stage.posts[row*8+col].gone)ground=TOP;
        if(v<0&&y<ground+.027){
          v=-v*.32;u*=.75;w*=.75;
          y=ground+.027;
        }
      }
      this.bits.push({path,seconds,angle,spin:5+11*r(),scale,shade:shade[i%4],rate:.46+.5*r()});
    }
  }
  flush(){this.bits.length=0;this.mesh.count=0}
  draw(seconds,low){
    const m=this.mesh,o=this.obj;
    let n=0;
    if(!low)for(const bit of this.bits){
      const t=seconds-bit.seconds;
      if(t<0||t>2.44||n>=this.count)continue;
      const frame=t*40,i=Math.floor(frame)*3,s=frame%1;
      const p=bit.path;
      const f=k=>(1-s)*p[i+k]+s*p[i+k+3];
      o.position.set(f(0),f(1),f(2));
      o.rotation.set(bit.angle+t*bit.spin,t*bit.spin*bit.rate,bit.angle+t*6);
      const r=bit.scale*Math.min(1,(2.44-t)*2.5);
      o.scale.set(r,Math.max(.005,r*.46),r*bit.rate);
      o.updateMatrix();
      m.setMatrixAt(n,o.matrix);m.setColorAt(n++,this.color.setHex(bit.shade));
    }
    m.count=n;
    if(n){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
  }
}
const ns='http://www.w3.org/2000/svg';
function mark(parent,tag,values){
  const el=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(values))el.setAttribute(k,v);
  parent.append(el);
}
const mapPoint=v=>4+v/PITCH;
function poly(parent,points,attributes){
  if(!points.length)return;
  const d=points.map(p=>[mapPoint(p.x).toFixed(3),mapPoint(p.z).toFixed(3)].join(',')).join(' ');
  mark(parent,'polygon',{points:d,'stroke-width':'.052','stroke-linejoin':'round',...attributes});
}
export function footprint(rig,p,analysis){
  const svg=$('footprints');
  svg.classList.remove('rods');svg.replaceChildren();
  const view=p?rig.preview(p):rig.survey();
  for(const face of view.faces)poly(svg,face,{fill:'none',stroke:'#fff5e6'});
  if(analysis){
    poly(svg,view.support,{fill:'#03263730',stroke:view.margin<0?'#ff9a7f':'#86ffe7','stroke-dasharray':'.11 .07'});
    const cx=mapPoint(view.center.x),cy=mapPoint(view.center.z);
    mark(svg,'circle',{cx,cy,r:.187,fill:'#fcffab',stroke:'#15223a','stroke-width':'.08'});
    mark(svg,'circle',{cx,cy,r:.074,fill:'#182441'});
  }
  return view;
}
export function reading(rig,post,analysis,view){
  const margin=view.support.length<3?'支持なし':
    view.margin<0?'外側 '+cm(-view.margin):'内側 '+cm(view.margin);
  if(!post)return analysis?'重心は'+margin:'色・番号を選択';
  const value=label(post)+'　'+post.price+'点';
  const force=Math.round(rig.loads[post.i]);
  return value+(analysis?'　'+force+' N':'');
}
export class Scan{
  constructor(T,canvas){
    this.e=canvas;
    this.c=canvas.getContext('2d');
    this.point=new T.Vector3();
    const r=random(175,31);
    this.streaks=Array.from({length:42},()=>[r(),r(),r(),r()]);
    this.active=false;
  }
  resize(w,h,dpr){
    this.w=w;this.h=h;
    const k=Math.min(dpr,1.55,1440/w,1440/h);
    this.e.width=Math.ceil(w*k);
    this.e.height=Math.ceil(h*k);
    this.c.setTransform(k,0,0,k,0,0);
  }
  project(x,y,z){
    const v=this.point.set(x,y,z).project(this.camera);
    if(v.z>=1||v.z<=-1)return null;
    return [(1+v.x)*this.w*.5,(1-v.y)*this.h*.5];
  }
  clear(){
    if(this.active)this.c.clearRect(0,0,this.w,this.h);
    this.active=false;
  }
  draw(camera,rig,angle,view,time,analysis,low){
    this.camera=camera;
    this.clear();
    if(!rig&&!view.review)return;
    this.active=true;
    const ctx=this.c,s=rig?.spec;
    const wind=direction(s?.dir||0);
    ctx.save();
    if(!low&&s&&(s.wind||s.ice||s.moon)&&time>0){
      ctx.lineCap='round';
      for(const [u,v,w,a] of this.streaks){
        const side=(u-.5)*10;
        const drift=((s.wind?(v+time*Math.max(5,s.wind*.68)/14)%1:v)-.5)*14;
        const y=(s.ice?(a-time*.21+20)%1:a)*8.47;
        const x=drift*wind.x-wind.z*side,z=drift*wind.z+wind.x*side;
        const p=this.project(x,y,z);
        if(!p)continue;
        if(s.wind&&view.speed>.2){
          const scale=view.speed*(w+.27)*.099;
          const q=this.project(x+wind.x*scale,y,z+wind.z*scale);
          if(!q)continue;
          ctx.globalAlpha=clamp(view.speed/20,0,1)*(.16+a*.46);
          ctx.lineWidth=.85+w*1.13;ctx.strokeStyle='#c3fcff';
          ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();
        }
        if(s.ice||s.moon){
          ctx.globalAlpha=.23+.4*w;
          ctx.fillStyle=s.ice?'#dcf6ff':'#e4dffc';
          ctx.beginPath();ctx.arc(...p,.89+w*1.54,0,tau);ctx.fill();
        }
      }
    }
    if(analysis&&view.com){
      const c=view.com;
      const top=this.project(c.x,c.y,c.z),base=this.project(c.x,TOP+.032,c.z);
      if(top&&base){
        ctx.globalAlpha=.91;
        const tint=angle>.21?'#ff9863':'#fff99d';
        ctx.beginPath();ctx.moveTo(...top);ctx.lineTo(...base);
        ctx.setLineDash([4,4]);ctx.strokeStyle='#071938';ctx.lineWidth=3.4;ctx.stroke();
        ctx.strokeStyle=tint;ctx.lineWidth=1.64;ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();ctx.ellipse(...base,10,5,0,0,tau);
        ctx.strokeStyle='#0c1a39';ctx.lineWidth=4;ctx.stroke();
        ctx.strokeStyle=tint;ctx.lineWidth=2;ctx.stroke();
        ctx.translate(...top);
        ctx.fillStyle='#0d1936';ctx.beginPath();ctx.arc(0,0,8,0,tau);ctx.fill();
        ctx.strokeStyle=tint;ctx.lineWidth=1.6;ctx.stroke();
        ctx.fillStyle=tint;
        for(const start of [0,Math.PI]){
          ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,6.47,start,start+Math.PI/2);ctx.closePath();ctx.fill();
        }
      }
    }
    ctx.restore();
  }
}
