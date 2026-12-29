// A survey on the abbot's wall and a smaller draft under his key.
// Both impressions come from a horizontal cut of the actual stonework.
// Nothing in the drawing depends on the active seed, occupants or gates.
import {PI,TAU,sin,cos,circle} from '../engine/mason.js';
import {foil} from './tracery.js';

export const drawing={width:1152,height:896};
const {width,height}=drawing;

export function impress(c,map,top){
  const line=(...pts)=>{
    c.beginPath();
    c.moveTo(...pts[0]);
    for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
    c.stroke();
  };
  const loop=(x,y,r)=>{
    c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
  };
  c.save();
  c.translate(0,top);
  c.strokeStyle=c.fillStyle='white';
  c.textBaseline='middle';
  c.textAlign='center';
  c.lineJoin='round';
  c.lineWidth=3;
  c.strokeRect(21,21,width-42,height-42);
  c.lineWidth=1;
  c.strokeRect(27,27,width-54,height-54);
  for(const x of [21,width-21])for(const y of [21,height-21]){
    loop(x,y,12);loop(x,y,6);
  }
  c.globalAlpha=.195;
  c.lineWidth=1;
  for(let i=64;i<width-44;i+=24)line([i,50],[i,height-50]);
  for(let i=64;i<height-43;i+=24)line([50,i],[width-50,i]);
  c.globalAlpha=1;
  c.save();
  c.translate(526,431);
  c.scale(11.84,11.84);
  c.lineWidth=.105;
  for(const w of map.walls){
    for(const a of w.pieces){
      if(a.y>1.2||a.y+a.h<1.2)continue;
      c.save();
      c.translate(a.x,a.z);
      c.rotate(-a.rot);
      c.fillRect(-a.w*.5,-a.d*.5,a.w,a.d);
      c.strokeRect(-a.w*.5-.12,-a.d*.5-.12,a.w+.24,a.d+.24);
      c.restore();
    }
    for(const q of w.cuts){
      if(q.y>1.2||q.y+q.h<1.2)continue;
      c.save();
      c.translate(q.x,q.z);c.rotate(-q.rot);
      if(q.type==='door'){
        line([-q.w*.5,0],[-q.w*.5,q.w]);
        c.beginPath();c.arc(-q.w*.5,0,q.w,0,PI/2);c.stroke();
      }else if(q.type==='glass'||q.type==='window')for(const a of [-.085,.085])line([-q.w/2,a],[q.w/2,a]);
      c.restore();
    }
  }
  c.globalAlpha=.539;
  for(let j=-24;j<24;j+=6){
    line([-6.9,j],[6.9,j+6]);line([6.9,j],[-6.9,j+6]);
    line([-6.9,j],[6.9,j]);
  }
  c.globalAlpha=1;
  for(const p of map.piers){
    if(p.y>1||p.y+p.h<1)continue;
    loop(p.x,p.z,p.r+.18);loop(p.x,p.z,p.r);
    c.fillRect(p.x-.248,p.z-.248,.496,.496);
  }
  for(const p of map.benches){
    if(p.y!==0)continue;
    c.strokeRect(p.x-1.65,p.z-.26,3.3,.52);
    line([p.x-1.65,p.z],[p.x+1.65,p.z]);
  }
  const well=map.props.find(p=>p.id==='fountain');
  if(well)for(const r of [.53,1.18,1.83])loop(well.x,well.z,r);
  for(const [x,z,w,d] of [[-3.2,-17,6.4,1.6],[20.4,11.42,1.2,7.36]])c.strokeRect(x,z,w,d);
  for(let i=-5;i<6;i++)line([i,-30.4],[i,-29.86]);
  line([-5,-30.13],[5,-30.13]);
  c.restore();
  c.save();
  c.translate(1023,143);
  for(const r of [62,53,21,12,6])loop(0,0,r);
  for(let j=0;j<8;j++){
    c.rotate(PI/4);
    line([-5,-11],[0,-(j%2?72:46)],[5,-11]);
  }
  c.restore();
  line([974,255],[1073,255]);line([974,456],[1073,456]);
  c.font='41px Liturgy, serif';c.fillText('XI',1023,289);
  c.font='18px Liturgy, serif';c.fillText('ECCLESIA',1023,329);
  c.font='13px Liturgy, serif';c.fillText('MCCLXXXI',1023,436);
  for(let j=0;j<6;j++)line([981,355+9*j],[1066-17*(j%3),355+9*j]);
  for(let i=0;i<11;i++){
    c.globalAlpha=.827;
    for(let j=0;j<2;j++){
      const y=526+i*22+j*6;
      line([980,y],[1047+13*sin(j+i*3.52),y-.43]);
    }
    loop(965,529+i*22,4);
  }
  c.restore();
}

// Curled parchment with four dark brass tacks. Use the same packing
// coordinates as the inscription atlas, including the clear bleed margin.
function paper(m,atlas,r){
  const [u,v,dx,dy]=atlas;
  const n=m.far?4:18;
  const point=(s,t)=>{
    const x=(s-.5)*r,y=(.5-t)*r*height/width;
    const curl=.008*(cos(TAU*s)*.5+.5)**6+.0043*sin(11.*s+5.*t);
    const z=r*(.0071+curl+.0021*sin(14.*t-4*s));
    return [x,y,z];
  };
  m.paint('chart');
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const l=i/n,b=(j+1)/n,t=j/n,a=(i+1)/n;
    const uv=(x,y)=>[u+x*dx,v+y*dy];
    m.face(point(l,b),point(a,b),point(a,t),point(l,t),
      [uv(l,b),uv(a,b),uv(a,t),uv(l,t)]);
  }
}

function board(m,atlas){
  const w=2.43,h=w*height/width;
  m.paint('heart').box(0,-h*.5-.107,.012,w+.214,h+.214,.082,.012);
  m.at(0,0,.062,0,()=>paper(m,atlas,w));
  for(const s of [-1,1]){
    for(const [edge,base,d,mat] of [[.056,.061,.073,'oak'],[.014,.071,.033,'wood'],[.087,.078,.019,'brass']]){
      const band=mat==='oak'?.071:mat==='wood'?.026:.012;
      m.paint(mat,.91).box(0,s*(h*.5+edge)-band/2,base,w+edge*2,band,d,.007);
      m.box(s*(w*.5+edge),-h*.5-edge,base,band,h+2*edge,d,.007);
    }
    for(const g of [-1,1]){
      const x=s*(w*.5-.054),y=g*(h*.5-.053);
      m.paint('iron').tube([[x,y,.051],[x,y,.113]],.009,6);
      m.paint('brass').ball(x,y,.112,.018,.018,.013,7,5);
      if(m.far)continue;
      const a=s*(w*.5+.047),b=g*(h*.5+.047);
      m.paint('wood').tube(circle(a,b,.096,.086,24),.019,6);
      m.paint('brass').tube(foil(a,b,.103,.068,5,30,.394),.012,6);
      m.paint('gild',.76).ball(a,b,.11,.022,.022,.012,9,5);
    }
  }
}

export function prints(yard,map,top,fullHeight,fullWidth){
  const atlas=[0,top/fullHeight,width/fullWidth,height/fullHeight];
  yard.put(yard.design('mason charter',m=>board(m,atlas)),
    {room:'abbot',x:30.214,y:8.406,z:-28.785},{near:5.1,limit:25,shadow:false});
  for(const p of map.props)if(p.id==='plan'){
    yard.put(yard.design('abbey drawing',m=>{
      m.paint('paper').box(0,.009,0,.638,.006,.488);
      m.at(0,.017,0,0,()=>paper(m,atlas,.617),-PI*.5);
    },false),p,{limit:15,shadow:false});
  }
}
