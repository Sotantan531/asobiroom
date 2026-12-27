import {sky,fit,light} from './mesa.js';
import {marks,stations} from './line.js';

// An independent 2D cut-paper railway for devices without WebGL. Same
// scrubbable simulation and input coordinates, including the carousel.
export function cutout(canvas,level){
  const c=canvas.getContext('2d',{alpha:false});
  const gold='#ffcc72',black='#271d28',red='#a23622',cream='#ffe3ae';
  const col='#'+stations[level][3].toString(16).padStart(6,'0');
  let paper,key;
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const dot=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();};
  function line(coords,width,color){
    c.beginPath();for(const [x,y] of coords)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function wheel(x,y,r,t){
    dot(x,y,r,black);dot(x,y,r*.8,red);dot(x,y,r*.69,black);
    c.save();c.translate(x,y);c.rotate(t);
    for(let j=0;j<5;j++){c.rotate(.2*Math.PI);rect(-r*.7,-.032,1.4*r,.064,red);}
    dot(0,0,.18,gold);c.restore();
  }
  function draw(s,w,h,dpr){
    const {unit,pos,center,ratio,small}=fit(w,h,s.menu,s.focus);
    const id=[w,h,s.menu].join(',');
    if(!paper||id!==key){paper=sky(level,ratio,s.menu);key=id;}
    const W=Math.floor(w*dpr),H=Math.floor(h*dpr);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    c.setTransform(dpr,0,0,dpr,0,0);
    c.drawImage(paper,0,0,w,h);
    const t=s.reduced?0:s.clock;
    c.translate(s.menu?w*(small?.55:.33)+unit*5.6:w*pos,h*center);
    c.scale(unit,unit);
    c.translate(0,.028*Math.sin(t*14));
    rect(-54,2.32,110,22,light[level][5]);
    for(let i=-22;i<8;i++){
      const x=i*2.702+(t*3.05)%5.404;
      rect(x,2.3,.39,.19,'#683826');
      rect(x,2.96+i%2*.45,1.24,.052,'#824333');
      if(i%4===0)line([[x,2.23],[x,1.12],[x-.44,1.12],[x-.44,.71]],.19,'#354843');
    }
    rect(-50,2.226,100,.108,black);
    rect(-10.39,.848,24.65,.52,black);
    rect(-10.39,.81,24.65,.10,gold);
    rect(-10.09,-.97,5.66,1.75,'#164146');
    rect(-9.04,-2.13,.71,1.33,black);
    rect(-9.19,-2.23,1.01,.24,black);
    rect(-9.12,-2.07,.869,.11,gold);
    for(const p of [-9.97,-8.15,-6.44])rect(p,-.94,.156,1.74,gold);
    dot(-9.87,-1.188,.343,black);dot(-9.87,-1.188,.24,cream);
    for(let i=0;i<6;i++){
      const a=(.41*t+i/6)%1;
      dot(-8.68+a*a*5,-2.52-a*3,.54*(1-a**5),'#fff0cecc');
    }
    rect(-5.96,-1.76,2.207,2.56,col);
    rect(-6.2,-2.03,2.64,.29,black);
    rect(-5.68,-1.46,1.66,1.04,gold);rect(-4.94,-1.46,.11,1.04,black);
    for(let j=0;j<9;j++)line([[-10.2+j*.133,1.168],[-11.12+j*.133,2.08]],.116,red);
    rect(-11.24,2.01,1.41,.14,gold);
    for(const x of [-8.38,-6.9,-5.42])wheel(x,1.52,.75,-t*3.91);
    rect(-8.6+Math.cos(t*3.91)*.28,1.47-Math.sin(t*3.91)*.28,3.35,.136,gold);
    for(const x of [-9.73,-4.1,-2.92,-1.78,1.78,2.92,4.62,5.78,8.02,9.18])wheel(x,1.68,.547,-t*5.58);
    rect(3.86,-1.42,8.11,2.21,red);
    rect(3.7,-1.5,8.42,.24,black);
    for(let j=0;j<6;j++)rect(4.135+j*1.33,-.996,.963,.91,cream);
    rect(-3.5,-1.58,7,2.74,col);rect(-3.51,-1.87,7.02,.36,black);
    rect(-3.68,-1.576,7.36,.07,gold);rect(-3.51,1.075,7.02,.062,gold);
    for(const x of [-3.41,-1.12,1.12,3.41]){
      rect(x-.045,-1.22,.09,2.24,gold);dot(x,-1.22,.076,cream);
    }
    for(let i=0;i<3;i++){
      const x=(i-1)*2.24;
      const jacket=['#d33524','#088f8a','#a74559'][(i+level)%3];
      rect(x-1,-1.066,2,1.792,black);
      if(s.phase==='hold'){
        for(let j=-5;j<5;j++)rect(x+.199*j,-1.014,.177,1.69,j%2?'#8f432d':'#a55831');
        for(const j of [-1,1])line([[x+j*.96,.548],[x+j*.04,-.852]],.118,'#cf8246');
        dot(x,.04,.149,gold);
        continue;
      }
      const marked=s.selected===i&&s.hit&&!s.reduced;
      c.save();c.translate(x,marked?.18*Math.sin(Math.min(Math.PI,s.after*.01)):0);
      rect(-.505,-.297,1.01,.948,'#533634');
      dot(0,-.509,.443,gold);dot(0,-.509,.373,black);
      rect(-.409,-.175,.818,.144,jacket);
      rect(-.377,-1.19,.754,.415,'#892f26');rect(-.634,-.86,1.268,.101,gold);
      for(const j of [-1,1])dot(.158*j,-.533,.072,cream);
      const n=s.marks?.[i]??i;
      if(n!==-1&&(s.menu||s.phase==='go'||s.phase==='shot')){
        dot(0,.313,.527,gold);dot(0,.313,.451,black);
        c.fillStyle=['#ffda51','#6feee8','#ff8577'][n];
        c.font='bold .64px sans-serif';c.textAlign='center';c.textBaseline='middle';
        c.save();c.translate(0,.356);c.scale(.01,.01);c.font='bold 70px sans-serif';c.fillText(marks[n],0,0);c.restore();
      }
      if(marked&&s.after<350)for(let j=0;j<10;j++){
        c.save();c.translate(0,.313);c.rotate(.6283*j);rect(.6+s.after*.001,0,.352,.07,cream);c.restore();
      }
      c.restore();
    }
    if(s.bird>=0){
      const x=s.reduced?0:s.bird*5.4-2.7;
      line([[x-.38,-1.95],[x,-1.692],[x+.38,-1.95]],.096,black);
      dot(x,-1.69,.16,black);
    }
  }
  return {draw,dispose(){paper=null;}};
}
