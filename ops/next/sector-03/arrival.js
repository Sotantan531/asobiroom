import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {foundry} from '../sector-01/foundry.js';
import {pi,sign,paper} from './cassette.js';

// The missing employees travel in the service lift. The roll is visible
// only if it survived. A ninth passenger waits in one of the endings.
function roster() {
  const map=paper(928,552,(c,w,h,r)=>{
    c.fillStyle='#262822';c.fillRect(0,0,w,h);
    c.fillStyle='#f8e3b5';c.font='bold 52px serif';c.textAlign='center';
    c.fillText('銀 嶺 百 貨 店　　夜 勤 者',w/2,72);
    c.font='bold 25px serif';c.fillText('昭和六十二年　十一月三日',w/2,114);
    for(let i=0;i<8;i++){
      const x=i%4*218+40,y=146+Math.floor(i/4)*192;
      c.fillStyle='#040504';c.fillRect(x-6,y,201,180);
      c.save();c.translate(x+91,y+84);c.rotate((r()-.5)*.051);
      c.fillStyle='#ddc9a2';c.fillRect(-89,-79,178,159);
      c.fillStyle='#281e19';c.font='bold 42px Georgia,serif';
      c.fillText('0'+(i+1),0,-25);
      c.fillRect(-80,-9,160,2);
      c.fillStyle='#9a261e';c.font='bold 48px serif';c.fillText('退 勤',0,54);
      c.lineWidth=4;c.strokeStyle=c.fillStyle;c.strokeRect(-72,2,144,66);
      c.restore();
    }
  });
  return new T.MeshPhongMaterial({map});
}
const smooth=x=>{const k=Math.min(1,Math.max(0,x));return k*k*(3-2*k);};

export function elevator(scene,m,createMannequin) {
  const cabin=new T.Group(),list=new T.Group(),empty=new T.Group();
  scene.add(cabin);cabin.add(list,empty);
  cabin.visible=false;
  const b=foundry(T,cabin);
  b.box(m.rubber,[0,-.059,8.69],[2.7,.111,3.092]);
  b.box(m.brown,[0,1.263,10.06],[2.716,2.526,.115]);
  b.box(m.ink,[0,2.57,8.69],[2.71,.117,3.17]);
  for(const d of [-1,1]){
    b.box(m.brown,[d*1.314,1.263,8.68],[.109,2.526,2.84]);
    b.box(m.body,[d*1.178,1.257,7.348],[.35,2.514,.081]);
    b.tube(m.bronze,[d*1.188,.941,8.629],[.055,2.652,.055],[pi/2,0,0]);
    for(let i=0;i<6;i++)b.box(m.bronze,[1.257*d,1.249,7.41+.47*i],[.02,2.49,.029]);
    b.box(m.body,[d*1.28,2.411,8.69],[.128,.156,3.08]);
    for(let n=0;n<3;n++){
      const y=1.367+n*.082;
      b.tube(m.bronze,[d*1.17,y,7.291],[.067,.042,.067],[pi/2,0,0]);
    }
  }
  b.tube(m.bronze,[0,.941,9.919],[.062,2.411,.062],[0,0,pi/2]);
  for(let j=-2;j<=2;j++){
    const x=j*.467;
    b.box(m.metal,[x,2.481,8.723],[.449,.066,2.762]);
    b.box(m.bronze,[x,1.264,9.999],[.031,2.499,.025]);
    b.tube(m.ivory,[x,2.419,8.728],[.08,2.481,.08],[pi/2,0,0]);
  }
  for(let i=0;i<12;i++)b.box(m.body,[0,2.357,7.43+i*.239],[2.6,.036,.043]);
  for(const z of [7.43,9.87]){
    b.box(m.bronze,[0,.006,z],[2.662,.012,.076]);
    b.box(m.metal,[0,.014,z],[2.441,.004,.012]);
  }
  b.box(m.bronze,[0,1.559,9.952],[1.677,1.041,.072]);
  b.box(m.ink,[0,1.559,9.907],[1.631,.986,.045]);
  const active=foundry(T,list),vacant=foundry(T,empty);
  active.flat(roster(),[0,1.559,9.877],[1.553,.924,1],[0,pi,0]);
  vacant.flat(sign('欠 番','移 送 停 止','#142527','#c5d1bc'),[0,1.559,9.877],[1.216,.384,1],[0,pi,0]);
  for(let i=0;i<4;i++) {
    const side=i%2?1:-1;
    vacant.box(m.paper,[side*(.36+i*.12),.012,8.21+i*.456],[.297,.014,.431],[0,-.572+i*.721,0]);
  }
  for(const k of [b,active,vacant])k.fix();

  // Use the shop's existing skeleton. No screen-space warping. The hand
  // extends from the shoulder, then unfolds at the elbow and fingertips.
  let figure=null,arm,elbow,palm,head;
  function showMother(s,prefs){
    if(!figure){
      figure=createMannequin(0);
      cabin.add(figure.root);
      arm=figure.root.getObjectByName('sleeve');
      elbow=arm.getObjectByName('elbow');
      palm=elbow.getObjectByName('palm');
      head=figure.root.getObjectByName('head');
    }
    const armOut=prefs.reduce?1:smooth((s.age-1.22)/1.5);
    figure.root.visible=true;
    figure.root.position.set(-.083,0,9.023-armOut*.18);
    figure.root.rotation.y=pi+.072;
    figure.update(s.age,0,0,0,.039);
    head.rotation.x=.132;
    head.rotation.z=.021+.035*(1-armOut);
    arm.rotation.set(-.162-armOut*.919,.137,-.152+armOut*.236,'XZY');
    elbow.rotation.set(-.143-armOut*.544,-.98*armOut,0);
    palm.rotation.set(-.052,-.334*armOut,.14);
    for(const digit of palm.children)digit.rotation.z*=1-armOut*.67;
  }
  function draw(s,prefs) {
    cabin.visible=s.phase==='escape';
    if(!cabin.visible)return;
    list.visible=s.shift.choice==='voice';empty.visible=!list.visible;
    if(figure)figure.root.visible=false;
    if(s.shift.rescued)showMother(s,prefs);
  }
  function dispose(){
    if(figure){figure.root.removeFromParent();figure.dispose();}
  }
  return {draw,dispose};
}
