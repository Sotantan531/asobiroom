// Overhead rendering is independent of WebGL. Both views consume the
// very same simulation, split measurements and saved steering sequence.
import {zones,clamp,inset} from './port.js';
import {line} from './coach.js';
const ink=n=>'#'+n.toString(16).padStart(6,'0');

function coupe(c,x,y,scale,a,paint){
  c.save();c.translate(x,y);c.rotate(-a);c.scale(scale,scale);
  function rect(x,y,w,h,r,t){
    c.beginPath();c.fillStyle=t;c.roundRect(x,y,w,h,r);c.fill();
  }
  rect(-1.25,-2,2.65,4.7,.5,'#050e1dbb');
  for(const side of [-1,1]){
    for(const j of [-1.44,1.11])rect(side- .24,j-.5,.48,1.05,.1,'#071122');
    c.fillStyle='#feebb222';
    c.beginPath();c.moveTo(side*.76,-1.9);
    c.lineTo(side*2.7,-8);c.lineTo(-side*1,-8);c.closePath();c.fill();
  }
  rect(-1.12,-2,2.24,4.12,.38,paint);
  rect(-1.07,-1.74,2.14,3.6,.32,'#09182730');
  rect(-.93,-1.12,1.86,2.56,.31,'#11283f');
  rect(-.74,-.51,1.48,1.47,.17,paint);
  for(const side of [-1,1]){
    rect(side*.71-.27,-2.04,.54,.18,.06,'#fff8d7');
    rect(side*.74-.32,1.86,.64,.23,.045,'#ff3f51');
    rect(side*.16-.076,-1.95,.152,.76,0,'#213746');
    rect(side*.16-.076,-.51,.152,1.47,0,'#213746');
    rect(side*1.12-.17,-.73,.34,.24,.09,paint);
  }
  rect(-1.33,1.46,2.66,.28,.045,'#152338');
  rect(-1.22,1.48,2.44,.07,0,'#fef4dc');
  c.restore();
}

export function overhead(stage,spec,finish){
  const canvas=document.createElement('canvas');stage.append(canvas);
  const c=canvas.getContext('2d',{alpha:false});
  const district=zones[spec.zone],tint=ink(district.ink);
  let w=0,h=0,r=0;
  function resize(width,height,dpr){
    if(w===width&&h===height&&r===dpr)return;
    w=width;h=height;r=dpr;
    canvas.width=Math.ceil(w*r);canvas.height=Math.ceil(h*r);
    canvas.style.cssText='width:100%;height:100%';
    c.setTransform(r,0,0,r,0,0);
  }
  function render(s,{mode,angle=0,ghost,hint,show}){
    const title=mode==='garage',window=inset(w,h),print=mode==='print';
    const demo=title||mode==='orbit'||print;
    const zoom=print?Math.min(w*.144,h*.163):demo?
      Math.min(w*window.portion*.184,h*(window.side?.137:h<680?.058:.075)):
      show===1?Math.min(w/42,h/65):show===2?Math.min(w/22,h/37):Math.min(w/34,h/48);
    const centre=w*(title?window.x:.5);
    const here=h*(title?window.y:print?.52:demo?.44:.66);
    const dx=demo?0:clamp(s.x,-30,30)*.76;
    const x=a=>centre-(a-dx)*zoom;
    const y=b=>here+(s.z-b)*zoom;
    c.fillStyle=ink(district.sea);c.fillRect(0,0,w,h);
    const left=x(30);
    const road=c.createLinearGradient(left,0,x(-30),0);
    const hue=spec.zone===1?'#564056':spec.zone===2?'#233345':'#2c3c53';
    road.addColorStop(0,'#101c2d');road.addColorStop(.5,hue);road.addColorStop(1,'#101c2d');
    c.fillStyle=road;c.fillRect(left,0,60*zoom,h);
    const a=s.z-(h-here)/zoom,b=s.z+here/zoom;
    for(let j=Math.floor(a/5);j<=b/5;j++){
      const start=y(j*5);
      c.fillStyle='#e3f6ff11';c.fillRect(left,start,60*zoom,.65);
      for(let i=-28;i<30;i+=7)c.fillRect(x(i),start,.72,zoom*5);
      for(const sign of [-1,1]){
        for(const offset of [7.6,18.1,28.1]){
          c.fillStyle=offset===28.1?'#ffce84':'#bce8ef44';
          c.fillRect(x(sign*offset),start,.17*zoom,2.6*zoom);
        }
        c.fillStyle=tint;c.fillRect(x(sign*30),start,.36*zoom,zoom*5);
        if(j%4===0){
          c.fillStyle=ink(district.lamp);c.fillRect(x(sign*30)-zoom*.5,start,zoom,zoom*.61);
        }
      }
    }
    if(hint&&!demo){
      c.beginPath();c.strokeStyle=tint+'a5';c.lineWidth=Math.max(2,.21*zoom);
      c.setLineDash([.84*zoom,.61*zoom]);
      for(let i=Math.floor(a);i<=b;i++)c.lineTo(x(line(spec,i)),y(i));
      c.stroke();c.setLineDash([]);
    }
    for(const [i,g] of spec.gates.entries()){
      if(g.z<a-3||g.z>b+4)continue;
      const gy=y(g.z),selected=i===s.rows.length;
      const main=i===spec.gates.length-1?'#ffe299':tint;
      c.fillStyle=main+'1a';c.fillRect(x(g.x+g.half),gy-zoom,g.half*zoom*2,zoom);
      c.fillStyle=main;c.fillRect(x(g.x+g.half),gy,g.half*zoom*2,Math.max(1,.19*zoom));
      for(const side of [-1,1]){
        const gx=x(g.x+side*g.half);
        for(const [n,hue] of [[1.73,main+'33'],[.86,'#101b28'],[.64,main],[.35,'#192539'],[.18,'#ffffff']]){
          c.fillStyle=hue;c.beginPath();c.arc(gx,gy,n*zoom,0,Math.PI*2);c.fill();
        }
      }
      if(selected){
        c.textAlign='center';c.font='900 13px system-ui';
        c.fillStyle=main;c.fillText(i===spec.gates.length-1?'FINISH':'GATE  '+String(i+1).padStart(2,'0'),x(g.x),gy-1.4*zoom);
      }
    }
    if(ghost&&!demo&&Math.hypot(ghost.x-s.x,ghost.z-s.z)>1){
      c.globalAlpha=.49;coupe(c,x(ghost.x),y(ghost.z),zoom,ghost.heading,'#59e3ea');c.globalAlpha=1;
    }
    coupe(c,demo?centre:x(s.x),here,zoom,print?angle+.29:demo?angle+.77:s.heading,ink(finish));
  }
  return {resize,render,canvas,reveal(){canvas.hidden=false;},dispose(){canvas.width=canvas.height=1;canvas.remove();}};
}
