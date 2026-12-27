// Printed matter and props for Ginrei's employee-only mezzanine.
// The headshot is an original ink vignette on a paper pass.
import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {pi,paper,sign,mount} from './cassette.js';
const tau=2*pi;

function portrait(c) {
  c.save();c.translate(134,157);
  c.beginPath();c.rect(0,0,226,275);c.clip();
  c.fillStyle='#b9ac91';c.fillRect(0,0,226,275);
  c.fillStyle='#b2a081';c.beginPath();c.ellipse(123,155,107,138,.03,0,tau);c.fill();
  const shape=(color,path)=>{
    c.fillStyle=color;c.fill(new Path2D(path));
  };
  shape('#322a26','M55 175 Q17 161 40 100 Q41 13 110 17 Q183 12 189 96 Q217 161 178 174 Z');
  shape('#d6ba90','M86 165 L86 199 L62 209 L114 268 L157 204 L138 198 L138 163 Z');
  shape('#9d805f','M86 156 L135 166 L129 188 L91 198 Z');
  shape('#ead1ac','M55 82 C55 200 151 236 173 92 Q145 51 127 46 Q102 78 55 82');
  shape('#382f2d','M0 229 L79 192 L112 241 L144 193 L227 229 L228 280 L0 280 Z');
  shape('#f0e4c8','M82 187 L113 223 L142 186 L159 208 L148 249 L115 231 L84 251 L65 208 Z');
  shape('#937055','M114 101 L104 136 L116 141 L117 136 L111 134 Z');
  shape('#5c3530','M96 154 Q111 158 130 153 Q110 167 96 154');
  for(const x of [84,143]){
    c.fillStyle='#281d18';c.beginPath();c.ellipse(x,105,12,3.6,.01,0,tau);c.fill();
    c.fillStyle='#261c18';c.beginPath();c.ellipse(x,105,5.2,5.7,0,0,tau);c.fill();
    c.fillStyle='#fbf0df';c.beginPath();c.ellipse(x+2,103,1.8,1.8,0,0,tau);c.fill();
    c.strokeStyle='#4f392f';c.lineWidth=4;
    c.beginPath();c.moveTo(x-14,91);c.quadraticCurveTo(x,82,x+14,91);c.stroke();
  }
  c.restore();
}
export function employeePass() {
  const map=paper(896,536,(c,w,h,r)=>{
    c.fillStyle='#d3be95';c.fillRect(0,0,w,h);
    c.strokeStyle='#595037';c.lineWidth=4;
    c.strokeRect(15,15,w-30,h-30);
    c.strokeStyle='#756747';c.lineWidth=1;c.strokeRect(22,22,w-44,h-44);
    c.fillStyle='#783c2b';c.fillRect(44,42,809,82);
    c.fillStyle='#ffe9bc';c.font='bold 42px serif';c.fillText('銀嶺百貨店　　従業員証',78,98);
    c.fillStyle='#312a26';
    c.font='bold 28px system-ui';c.fillText('放送係　　夜間担当',395,194);
    c.font='bold 56px serif';c.fillText('高坂　玲',393,284);
    c.fillRect(390,298,400,3);
    c.font='bold 22px system-ui';
    c.fillText('昭和五十二年 十一月三日 発行',393,355);
    c.fillText('GINREI　／　No. 009',393,415);
    c.strokeStyle='#654e30';c.lineWidth=3;c.strokeRect(132,155,230,279);
    portrait(c);
    c.save();c.translate(722,412);c.rotate(-.27);c.globalAlpha=.67;
    c.strokeStyle=c.fillStyle='#992416';c.lineWidth=7;c.beginPath();c.arc(0,0,59,0,tau);c.stroke();
    c.font='bold 31px serif';c.textAlign='center';c.fillText('鷺沢',0,-3);c.fillText('保管',0,30);c.restore();
    for(let i=0;i<240;i++) {
      c.fillStyle='#75614817';c.fillRect(r()*w,r()*h,r()*15,1+r()*3);
    }
    c.fillStyle='#6c513820';c.beginPath();c.arc(840,20,96,0,tau);c.fill();
  });
  return new T.MeshBasicMaterial({map});
}
function ledger() {
  const map=paper(448,580,(c,w,h,r)=>{
    c.fillStyle='#cfbe9c';c.fillRect(0,0,w,h);c.fillStyle='#362822';
    c.font='700 29px serif';c.fillText('第一放送室　夜勤表',45,57);
    c.font='15px sans-serif';c.fillText('昭和六十二年　十一月　　　銀嶺百貨店',48,86);
    c.fillStyle='#765f44';
    for(const x of [37,139,216,327,407])c.fillRect(x,115,2,387);
    for(let i=0;i<=12;i++)c.fillRect(37,115+i*32,372,1.6);
    c.fillStyle='#564d3e';c.font='17px serif';
    for(let i=0;i<8;i++) {
      const y=144+i*32;
      c.fillText('0'+(i+1)+' 号',52,y);c.fillText('消灯',156,y);
      for(let j=0;j<6;j++) {
        c.strokeStyle='#282f42aa';c.lineWidth=1.7;
        c.beginPath();c.moveTo(230+j*11,y-4);c.lineTo(237+j*11,y-21);c.lineTo(245+j*11,y-2);c.stroke();
      }
    }
    c.save();c.rotate(-.056);c.fillStyle='#8a2715';c.font='bold 34px serif';c.fillText('九体目　未登録',98,452);c.restore();
    for(let i=0;i<130;i++){c.fillStyle='#542b1724';c.fillRect(r()*w,r()*h,r()*16,1);}
  });
  return new T.MeshPhongMaterial({map,side:T.DoubleSide});
}
function clockFace(){
  return new T.MeshBasicMaterial({map:paper(384,384,(c,w,h)=>{
    c.fillStyle='#cbba8e';c.fillRect(0,0,w,h);
    c.translate(192,192);c.textAlign='center';c.textBaseline='middle';c.font='bold 32px Georgia,serif';
    for(let j=1;j<=60;j++){
      const a=tau*j/60;
      c.save();c.rotate(a);c.fillStyle='#2d231c';
      c.fillRect(-2,-174,4,j%5===0?22:11);c.restore();
      if(j%5===0){c.fillStyle='#25211a';c.fillText(String(j/5),127*Math.sin(a),-127*Math.cos(a));}
    }
    c.font='bold 19px Georgia,serif';c.fillText('GINREI',0,58);
  })});
}
export function hardware(scene,b,dyn,m,r) {
  const memo=ledger();
  const east=mount(6.481,0,1.51,-pi/2);
  b.box(m.brown,[0,2.336,0],[1.609,1.191,.058],undefined,east);
  b.box(m.paper,[0,2.336,.033],[1.542,1.143,.027],undefined,east);
  for(const side of [-1,1]) {
    const x=.369*side;
    b.flat(memo,[x,2.359,.055],[.664,.873,1],[0,0,.051*side],east);
    b.ball(m.bronze,[x,2.767,.062],[.041,.043,.03],undefined,east);
  }
  for(let i=0;i<3;i++) {
    const x=5.714+i*.099;
    b.tube(m.body,[x,1.568,2.253],[.019,.382,.019],[.026,i*.3,.23-i*.13]);
  }
  b.tube(m.metal,[5.79,1.403,2.249],[.174,.238,.174]);
  b.tube(m.ink,[5.79,1.528,2.249],[.145,.018,.145]);
  b.flat(memo,[5.705,1.544,.82],[.421,.579,1],[-pi*.5,0,.265]);
  for(let i=0;i<7;i++){
    const x=r()*11.2-5.6,z=r()*11.86-6;
    b.flat(memo,[x,.005+.001*i,z],[.409,.521,1],[-pi*.5,0,r()*pi]);
  }
  const clock=mount(0,2.766,-7.348);
  b.tube(m.bronze,[0,0,.034],[.781,.102,.781],[pi/2,0,0],clock);
  const dial=new T.CircleGeometry(.356,56);
  b.add(dial,clockFace(),[0,0,.097],[1,1,1],undefined,clock);
  const hands=[0,1,2].map(i=>{
    const pointer=new T.Object3D();clock.add(pointer);
    const size=[.155,.238,.296][i];
    dyn.box(i===2?m.red:m.ink,[0,size*.41,.112+i*.018],[i===2?.008:.025,size,.012],undefined,pointer);
    return pointer;
  });
  b.tube(m.bronze,[0,0,.151],[.055,.031,.055],[pi/2,0,0],clock);
  // Carbon microphone call box, wire basket, numbered patch sockets.
  const box=mount(-4.18,0,-7.139);
  b.box(m.body,[0,1.241,0],[1.729,2.441,.438],undefined,box);
  b.flat(sign('非常放送','局 線 を 切 ら な い こ と','#61291d'),[0,2.045,.226],[1.138,.348,1],undefined,box);
  for(let i=0;i<10;i++) {
    for(let j=0;j<5;j++) {
      const x=(i-4.5)*.139,y=1.623-.119*j;
      b.tube(m.bronze,[x,y,.219],[.073,.044,.073],[pi/2,0,0],box);
      b.tube(m.ink,[x,y,.244],[.048,.016,.048],[pi/2,0,0],box);
    }
    b.box(m.ink,[0,.213+.058*i,.222],[1.286,.037,.021],undefined,box);
  }
  for(let i=0;i<4;i++) {
    const x=(i-4.5)*.139,u=(i+.5)*.139;
    b.wire(i%2?m.brown:m.rubber,[[x,1.623,.25],[x,1.613,.413],[x+.09,.586-.106*i,.421],[u,.592-.094*i,.471],[u,1.353,.394],[u,1.386,.25]],.018,box);
  }
  const fan=mount(3.47,2.8,-7.223);
  b.box(m.body,[0,0,0],[1.154,.816,.217],undefined,fan);
  b.tube(m.ink,[0,0,.116],[.695,.064,.695],[pi/2,0,0],fan);
  const spindle=new T.Object3D();fan.add(spindle);
  for(let i=0;i<5;i++){
    const a=tau*i/5;
    dyn.ball(m.metal,[.152*Math.sin(a),.152*Math.cos(a),.168],[.172,.346,.039],[0,.38,-a-.29],spindle);
  }
  b.tube(m.bronze,[0,0,.219],[.159,.072,.159],[pi/2,0,0],fan);
  for(let i=-4;i<=4;i++)b.box(m.body,[0,i*.079,.241],[.832,.012,.021],undefined,fan);
  const particles=new Float32Array(938*3);
  for(let i=0;i<particles.length;i+=3) {
    particles[i]=12*r()-6;particles[i+1]=3.3*r();particles[i+2]=14*r()-7;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(particles,3));
  const dust=new T.Points(geo,new T.PointsMaterial({color:0xffdfa8,size:.015,opacity:.26,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(dust);
  return (s,t,prefs)=>{
    const q=s.shift,minute=q.queue.length?q.badges[q.queue.at(-1)].minute:0;
    hands[0].rotation.z=-tau*(9+minute/60)/12;
    hands[1].rotation.z=-tau*minute/60;
    hands[2].rotation.z=-tau*(Math.floor(s.time)%60)/60;
    clock.updateMatrixWorld(true);
    spindle.rotation.z=prefs.reduce?0:t*1.63;
    fan.updateMatrixWorld(true);
    if(!prefs.reduce)dust.position.set(.14*Math.sin(t*.22),.11*Math.cos(t*.163),0);
  };
}
