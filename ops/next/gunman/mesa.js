import {sequence} from '../core/vault.js';

// Sky, striated sandstone and moonlight are drawn at scene creation, not
// uploaded every frame. The near cliffs, track, train and targets move in 3D.
export const light=[
  ['#405778','#e7a27b','#ffdc99','#b85f45','#7f413d','#aa633f','#fff0b4'],
  ['#236a85','#90c9c8','#f7e3b7','#bc7952','#804532','#cf8e52','#fffbd0'],
  ['#303144','#7078a1','#f6b597','#8e5a60','#573b4e','#985552','#ffe6c6'],
  ['#913f42','#ff8c4a','#ffc869','#9c4031','#723235','#ae5030','#fff6be'],
  ['#154769','#53999f','#f6ada3','#665477','#413756','#794959','#ffeecc'],
  ['#121427','#36294c','#986084','#543551','#291f3d','#493353','#ffe2ac']
];
export function sky(station,ratio,menu){
  const paper=document.createElement('canvas');
  const w=paper.width=ratio<1?768:1440,h=paper.height=Math.min(1600,Math.ceil(w/ratio));
  const c=paper.getContext('2d'),rnd=sequence(station+900);
  const [top,mid,horizon,cliff,front,sand,sun]=light[station];
  const stripe=c.createLinearGradient(0,0,0,h*.55);
  stripe.addColorStop(0,top);stripe.addColorStop(.66,mid);stripe.addColorStop(1,horizon);
  c.fillStyle=stripe;c.fillRect(0,0,w,h);
  if(station>3){
    c.fillStyle='#fffaee';
    for(let i=0;i<100;i++){
      c.globalAlpha=.2+rnd()*.75;
      c.beginPath();c.arc(w*rnd(),h*rnd()*.39,.6+rnd()*1.55,0,Math.PI*2);c.fill();
    }
    c.globalAlpha=1;
  }
  const vertical=menu&&ratio<1.2?.136:.228;
  const x=w*(menu?.295:.713),y=h*vertical,r=Math.min(w,h)*(menu?.12:.105);
  const halo=c.createRadialGradient(x,y,r,x,y,r*3.5);
  halo.addColorStop(0,sun+'79');halo.addColorStop(1,sun+'00');
  c.fillStyle=halo;c.fillRect(0,0,w,h);
  c.fillStyle=sun;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  if(station===5){
    c.fillStyle='#eba77c80';
    for(let i=0;i<8;i++){
      const a=6.28*rnd();
      c.beginPath();c.arc(x+r*.63*Math.cos(a),y+r*.63*Math.sin(a),r*(.02+.11*rnd()),0,Math.PI*2);c.fill();
    }
  }
  for(let i=0;i<20;i++){
    c.fillStyle=i%2?horizon+'4d':mid+'81';
    c.beginPath();
    const xx=rnd()*w,yy=h*(.05+rnd()*.265);
    c.ellipse(xx,yy,w*(.03+rnd()*.15),h*(.001+rnd()*.008),0,0,Math.PI*2);c.fill();
  }
  for(let layer=0;layer<3;layer++){
    const scale=menu&&ratio<1.2?.64:1;
    const seam=h*scale*(.34+layer*.068);
    c.fillStyle=[cliff+'81',cliff,front][layer];
    c.beginPath();c.moveTo(0,h);
    for(let xx=-.13*w;xx<w;){
      const width=(.045+rnd()*.23)*w,height=h*(.02+rnd()*.14)*scale;
      const base=seam+(rnd()-.5)*h*.066;
      const l=xx+width*.24,k=l+width*.16;
      c.lineTo(xx,base);c.lineTo(l,base-height*.35);
      c.lineTo(k,base-height*.46);c.lineTo(k+width*.04,base-height*.92);
      c.lineTo(k+width*.07,base-height);c.lineTo(k+width*.20,base-height*1.04);
      c.lineTo(k+width*.21,base-height*.72);c.lineTo(k+width*.26,base-height*.68);
      c.lineTo(k+width*.30,base-height*.3);c.lineTo(xx+width,base);
      xx+=width;
    }
    c.lineTo(w,h);c.closePath();c.fill();
  }
  c.fillStyle=sand;c.fillRect(0,.52*h,w,.5*h);
  return paper;
}
export function fit(w,h,hero,focus=-1){
  const ratio=w/Math.max(1,h);
  const small=ratio<1.15;
  const zoom=focus===-1?1:1.38;
  const span=Math.max(8.15,7.75*ratio)/zoom;
  const view=hero?Math.max(small?12.1:16.4,(small?8.7:10.8)*ratio):span;
  const center=hero?(small?.275:.52):.495;
  const pos=hero?.32:focus===-1?.5:.5-2.24*(focus-1)/span;
  return {span:view,center,pos,unit:w/view,shift:2.24/view,small,ratio};
}
