// Low-power drawing path. Each lamp, lane, limb and spark follows its own
// transform. No image frames, remote assets or placeholder canvas.
const inks=['#23aef5','#ff4961','#ff9e42','#9473ff','#15d9a0','#fa62a1','#517eff','#cee643'];
export function illustrate(canvas,s,time,t){
  const c=canvas.getContext('2d'),{width:w,height:h}=canvas;
  const v=Math.min(h/350,w/520);
  c.save();
  const bg=c.createLinearGradient(0,0,0,h);
  bg.addColorStop(0,s.rush?'#100f4f':'#070927');bg.addColorStop(.72,s.rush?'#77268e':'#333b81');bg.addColorStop(1,'#0c0d2f');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  c.translate(w/2,h*(s.mode==='lobby'?.605:.55));c.scale(v,v);
  function box(x,y,w,h,r,col){
    c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function ellipse(x,y,rx,ry,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
  }
  function stroke(pts,width,color){
    c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  const hit=s.signal,win=hit?.ok,arc=hit?Math.sin(Math.PI*t):0;
  const dx=s.mode==='lobby'?0:((hit?hit.before*(1-t)+hit.side*t:s.side)-.5)*165;
  const fall=!win&&hit?Math.min(1,t*t*1.85):0;
  if(s.rush){
    for(let i=-24;i<=24;i++){
      const x=i*40;
      const top=-70+(i*79%83);
      box(x,top,39,200,0,i%2?'#0d1441':'#252056');
      for(let n=0;n<5;n++)box(x+3,top+n*14+3,20,4,0,i*x>0?'#d56aa3':'#58bbde');
    }
    for(let i=0;i<11;i++){
      const f=((i+time*(s.fever?2:1))%11)/11;
      const y=-3+f*f*173;
      stroke([[-w,y],[w,y]],.6+f,'#9964eb');
    }
    for(const j of [-1,1]){
      const col=j<0?'#37e2ff':'#ff5286';
      for(let i=0;i<6;i++){
        const z=1/((i+1)-time%1+.1),x=j*340*z;
        stroke([[x,160*z],[x*.78,-151*z],[0,-151*z]],4.5*z,col);
      }
      for(let k=1;k<5;k++)stroke([[0,0],[k*176*j,166]],k===1?3:.8,col);
    }
  }else{
    for(let y=0;y<6;y++)for(let x=-43;x<=43;x++){
      const py=-126+y*16+(x*x%61)*.05;
      box(x*16-6,py,12,13,4,'#152455');
      ellipse(x*16,py-1,4.9,5,inks[(x+49+y)%8]);
      box(x*16-3,py-2,6,2,1,'#092146');
    }
    for(const x of [-320,-160,0,160,320]){
      c.fillStyle='#c5dbff29';c.beginPath();c.moveTo(x,-240);
      c.lineTo(x*.7+55+Math.sin(time+x)*60,102);
      c.lineTo(x*.7-55+Math.sin(time+x)*60,102);c.fill();
    }
    ellipse(0,58,353,91,'#35dbe4');ellipse(0,50,351,89,'#0f164a');
    for(let i=0;i<11;i++){
      const a=i*Math.PI*2/11,x=Math.sin(a)*260,y=50-62*Math.cos(a);
      ellipse(x,y+8,40,19,'#15133b');
      ellipse(x,y,40,18,s.filled.includes(i)?'#40efb4':i%2?'#3b8ad7':'#8e63ca');
      ellipse(x,y-6,33,12,'#d5e6ff');
    }
    ellipse(0,57,120,43,'#090921');
    ellipse(0,43+fall*182,113,38,'#3367b5');
    ellipse(0,39+fall*182,105,36,'#73d8ea');
    ellipse(0,37+fall*182,100,34,'#1c427f');
  }
  c.save();
  const y=22+Math.sin(time*4)*4+(s.rush?-12:0)-arc*33+fall*212;
  c.translate(s.rush?dx:0,y);
  c.rotate(arc*(win?.18:-.15)+(s.rush?dx*.001:0));
  if(s.rush){
    ellipse(0,61,100,16,'#42ecff');
    ellipse(0,56,98,15,'#26376a');
    box(-42,53,84,4,2,'#fda3db');
  }
  const shell=c.createLinearGradient(-52,-94,48,44);
  shell.addColorStop(0,'white');shell.addColorStop(.23,inks[s.seat%8]);shell.addColorStop(1,'#244797');
  for(let j of [-1,1]){
    c.save();c.translate(j*40,-16);c.rotate(-j*(.32+arc*2.53));
    box(-8,1,16,34,7,'#0e1a49');box(-13,22,26,29,9,'#ffbb48');c.restore();
    box(j*18-8,16,16,28,7,'#0c1338');box(j*18-15,33,30,21,7,'#f7fafc');
  }
  box(-34,-30,68,61,17,shell);box(-14,-12,28,24,6,'white');
  stroke([[-6,3],[5,-5]],4,'#111441');
  box(-2,-130,4,35,2,'white');ellipse(0,-130,8,8,'#ffcf53');
  box(-58,-111,116,85,28,shell);box(-54,-97,108,60,23,'#d6edff');box(-50,-93,100,56,20,'#091238');
  for(const j of [-1,1]){
    const blink=(!win&&hit)||Math.sin(time*2)>.984;
    ellipse(j*21,-67,6,blink?2:12,hit?'#fff292':'#35f4ff');
    box(j*59-5,-84,10,33,5,'#e6ebff');
  }
  box(-8,-52,16,3,2,'#61fbf8');c.restore();
  if(win){
    for(let i=0;i<40;i++){
      const a=i*2.4;
      c.fillStyle=inks[i%8];
      c.fillRect(Math.sin(a)*t*242,-55-Math.cos(a)*t*185+126*t*t,7,5);
    }
  }
  c.restore();
}
