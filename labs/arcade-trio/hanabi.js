// 花火の仕掛け人 — each rocket follows a fixed flight plan across retries.
function createGame({ctx:c,finish,sfx}) {
  const colors=['#ff809e','#ffd66d','#64f2ff'], x=i=>60+i*120;
  const lanes=[null,null,null], echoes=[], marks=[];
  let score=0,t=0,next=0,n=0,combo=0,best=0,perfect=0,done=false;
  let seed=149;
  function random(){ seed=seed*16807%2147483647; return seed/2147483647; }
  const pi=Math.PI, tau=2*pi;
  function dot(g,x,y,r,col) {
    g.fillStyle=col; g.beginPath(); g.arc(x,y,r,0,tau); g.fill();
  }
  function glow(g,x,y,r,col) {
    const fill=g.createRadialGradient(x,y,0,x,y,r);
    fill.addColorStop(0,col); fill.addColorStop(1,col.slice(0,7)+'00');
    g.fillStyle=fill; g.fillRect(x-r,y-r,2*r,2*r);
  }
  function gradient(g,a,b,stops){
    const grad=g.createLinearGradient(0,a,0,b);
    stops.forEach((s,i)=>grad.addColorStop(i/(stops.length-1),s));
    g.fillStyle=grad; g.fillRect(0,a,360,b-a);
  }
  function polygon(g,points,col) {
    g.fillStyle=col; g.beginPath();
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.closePath();g.fill();
  }
  const scene=document.createElement('canvas');
  scene.width=720; scene.height=960;
  function paintTown(){
    const g=scene.getContext('2d');g.scale(2,2);
    gradient(g,0,331,['#070c2b','#141744','#33346e','#a35684']);
    for(let k=0;k<190;k++)dot(g,random()*360,random()*300,.18+random()*.55,'#f4f6ff88');
    glow(g,294,49,66,'#fce4c744');dot(g,294,49,16,'#fff3cd');
    for(let k=0;k<10;k++) {
      const xx=random()*360,yy=42+random()*200;
      g.fillStyle='#e1c1f010';
      for(let j=0;j<4;j++)g.fillRect(xx-50+random()*42,yy+j*3,30+random()*72,2);
    }
    ['#513668','#312854','#1a1c41'].forEach((col,j)=>{
      const pts=[0,330];
      for(let i=0;i<=360;i+=4)pts.push(i,267+16*j+14*Math.sin(i/36+j*1.6)+5*Math.cos(i/10)+random()*5);
      polygon(g,[...pts,360,330],col);
    });
    // Pagoda and windows along the distant shore.
    for(let j=0;j<4;j++){
      const w=10+j*3,y=264+j*11;
      g.fillStyle='#15142f';g.fillRect(29-w*.65,y,w*1.3,13);
      polygon(g,[29-w,y,29-w+2,y+4,29+w-2,y+4,29+w,y,34,y-4,29,y-9,24,y-4],'#100f29');
      for(let a=-1;a<=1;a++) {g.fillStyle='#ffac65';g.fillRect(28+a*4,y+4,2,3);}
    }
    g.fillStyle='#171432';g.fillRect(28.5,242,1,20);
    for(let i=0;i<360;i+=8+random()*7){
      const h=4+random()*15;
      g.fillStyle='#0e112a';g.fillRect(i,328-h,16,h+2);
      polygon(g,[i-2,329-h,i+7,322-h,i+18,329-h],'#10112a');
      for(let a=0;a<3;a++)if(random()>.28){
        g.fillStyle=random()>.45?'#ff9c64':'#fff3a0';
        g.fillRect(i+a*4,330-h,2,2+random()*2);
      }
    }
    gradient(g,330,480,['#38295e','#121c46','#090f2b','#080b1d']);
    for(let i=0;i<600;i++){
      const xx=random()*360, yy=332+random()**2*94;
      g.fillStyle=Math.sin(xx*.12)>.65?'#ffb47270':'#baa0ff39';
      g.fillRect(xx,yy,random()*8+.5,.4+random()*.6);
    }
    polygon(g,[0,415,360,415,360,480,0,480],'#0a0c20');
    for(let i=0;i<360;i+=18){
      g.fillStyle='#0a0b1b';g.fillRect(i,394,5,28);
    }
    g.fillRect(0,398,360,5);
    for(let i=0;i<360;i+=24){
      const y=398+Math.sin(i*pi/120)*6;
      glow(g,i,y,19,'#ff562d77');
      g.fillStyle='#eb4c35';g.beginPath();g.ellipse(i,y,5,7,0,0,tau);g.fill();
      glow(g,i,y,6,'#fff19d');g.fillStyle='#270e20';g.fillRect(i-3,y-8,6,2);g.fillRect(i-3,y+6,6,2);
    }
  }
  paintTown();
  function burst(xx,yy,color,size,age=0){
    const rays=[];
    for(let j=0;j<88;j++){
      const a=tau*j/44+(j>43?.06:0),r=size*(j<44?.96+random()*.08:.35+random()*.29);
      rays.push([Math.cos(a)*r, Math.sin(a)*r,random()]);
    }
    echoes.push({xx,yy,color,age,rays});
  }
  burst(77,103,colors[0],76,.52);burst(242,147,colors[2],94,.65);
  burst(184,49,colors[1],46,.38);
  function launch(){
    const i=[1,0,2,1,2,0,1,0,2,0,1,2][n%12];
    const target=n===0?176:86+(n*67%129);
    const duration=1.78-.72*t/45;
    lanes[i]={target,age:0,duration,start:n===0?303:374,y:n===0?303:374};
    next+=1.36-.65*t/45;
    n++;
  }
  launch();
  function resolve(i,manual) {
    const r=lanes[i]; if(!r||done)return;
    lanes[i]=null;
    const diff=r.y-r.target,d=Math.abs(diff);
    const ok=manual&&d<=28,exact=d<=10;
    let msg;
    if(ok){
      combo++;best=Math.max(combo,best);
      if(exact)perfect++;
      const points=(exact?300:100)+Math.min(10,combo-1)*20;
      score+=points;
      msg=(exact?'極！':'良 ' )+'+'+points;
      sfx(exact?'bonus':'hit');
      burst(x(i),r.y,colors[i],exact?107:69);
      if(exact)burst(x(i),r.y,'#fff2b0',52);
    }else{
      combo=0;msg=diff>0?'早い！':'遅い！';sfx('miss');
    }
    marks.push({i,age:0,msg,ok,combo,y:r.target});
  }
  function step(dt){
    if(done)return;
    t+=dt;
    for(const list of [marks,echoes])for(let j=list.length-1;j>=0;j--){
      if((list[j].age+=dt)>(list===marks ? .83 : 1.4))list.splice(j,1);
    }
    lanes.forEach((r,i)=>{
      if(!r)return;
      r.age+=dt;
      const u=r.age/r.duration;
      r.y=r.start-(r.start-r.target)*u*(1.16-.16*u);
      if(r.y<r.target-28)resolve(i,false);
    });
    if(t>=next && next+1.78-.72*next/45<44.8)launch();
    if(t>=45-1e-8) {
      t=45;done=true;
      finish(score,'極 '+perfect+'回　最大 '+best+' 連続');
    }
  }
  function ring(xx,yy,r,col,width) {
    c.beginPath();c.arc(xx,yy,r,0,tau);c.strokeStyle=col;c.lineWidth=width;c.stroke();
  }
  function label(txt,xx,yy,size,col){
    c.font='900 '+size+'px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.lineWidth=4;c.strokeStyle='#090b27';c.strokeText(txt,xx,yy);c.fillStyle=col;c.fillText(txt,xx,yy);
  }
  function draw(){
    c.save();c.drawImage(scene,0,0,360,480);c.lineCap='round';c.lineJoin='round';
    c.globalCompositeOperation='lighter';
    for(const {xx,yy,color,age:a,rays} of echoes) {
      const r=1-Math.exp(-3.9*a);
      glow(c,xx,yy,84,color+'26');
      glow(c,xx,354,40,color+'26');
      c.globalAlpha=Math.max(0,1-a/1.4);
      for(const [vx,vy,b] of rays){
        const X=xx+vx*r,Y=yy+vy*r+21*a*a;
        const u=Math.max(0,a-.12-b*.11),q=1-Math.exp(-3.9*u);
        c.beginPath();c.moveTo(xx+vx*q,yy+vy*q+21*u*u);c.lineTo(X,Y);
        c.strokeStyle=color;c.lineWidth=.6+b*.7;c.stroke();
        dot(c,X,Y,.5+b,'#ffeabd');
        if(b>.55)dot(c,xx+vx*q*.8,yy+vy*q*.8+16*u*u,.72,color);
      }
      c.globalAlpha=1;
    }
    c.globalCompositeOperation='source-over';
    for(let i=0;i<3;i++){
      const r=lanes[i],xx=x(i),col=colors[i];
      c.fillStyle=r?col+'34':'#242442';c.beginPath();c.roundRect(xx-56,421,112,52,11);c.fill();
      c.strokeStyle=r?col:'#414664';c.lineWidth=r?2:1;c.stroke();
      label(['A','S','D'][i],xx,448,20,r?col:'#9a9dbc');
      if(!r)continue;
      const {target:y,y:py}=r, hit=Math.abs(y-py)<=28;
      for(let j=y+36;j<392;j+=10)dot(c,xx,j,1,col+'94');
      dot(c,xx,y,28,hit?col+'95':'#0e0c2ab0');
      ring(xx,y,28,col,2);ring(xx,y,10,'#ffffff9f',1);
      for(const s of [-1,1]){
        polygon(c,[xx+s*31,y,xx+s*40,y-5,xx+s*40,y+5],col);
      }
      for(let j=1;j<52 && py+j<390;j+=2){
        c.globalAlpha=1-j/52;
        dot(c,xx+Math.sin(j*12+t*37)*j*.11,py+j,2-j*.029,col);
      }
      c.globalAlpha=1;glow(c,xx,py,23,col);
      dot(c,xx,py,7,col);dot(c,xx,py,4.8,'white');
    }
    for(const m of marks) {
      c.globalAlpha=Math.min(1,(.83-m.age)*4);
      const y=m.y-24*m.age;
      label(m.msg,x(m.i),y,19,m.ok?'#fff4bb':'#ffb4be');
      if(m.combo>=2)label(m.combo+' 連続',x(m.i),y+23,13,'white');
    }
    c.restore();
  }
  return {draw,step,tap(xx){resolve(Math.floor(xx/120),true);},
    key(k){const i='asd123'.indexOf(k.toLowerCase());if(i>=0)resolve(i%3,true);},
    hud(){return [score,Math.max(0,Math.ceil(45-t))+'秒'];}};
}
