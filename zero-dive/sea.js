// All camera motion is local to the porthole. The same canvas is moved to
// the gallery for a full-screen view, so there is only one running scene.
function createDiveSea(canvas, ship, scenes, motion) {
  'use strict';
  const seaClock = globalThis.AsobiRoom?.clock ?? globalThis;
  const ctx=canvas.getContext('2d',{alpha:false});
  const depthGauge=document.getElementById('depthNow');
  let W=0, H=0, t=0, frame=0, last=0, stage=0, previous=0;
  let active=false, scenic=false, still=false, diveStart=-Infinity, scanStart=-Infinity, wake=0;
  const descentMs=690;
  const bubbles=Array.from({length:68},()=>({
    x:Math.random(), y:Math.random(), r:Math.random()*3+.5,
    speed:Math.random()*.15+.04, ph:Math.random()*Math.PI*2
  }));
  const colors=[
    ['#50ccd7','#15668c'],['#43c6d0','#277e95'],['#48bcb5','#21638a'],
    ['#35958a','#103e50'],['#427fa1','#142e51'],['#196389','#0c2e47'],
    ['#265c99','#161938'],['#264379','#081b37'],['#253953','#161a31'],
    ['#1f3658','#071d2c'],['#244775','#0b1b38']
  ];

  function schedule() {
    if (!frame && active && !document.hidden) frame=seaClock.requestAnimationFrame(draw);
  }
  function resize() {
    W=canvas.clientWidth;
    H=canvas.clientHeight;
    if (!W || !H) return;
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(3500000/(W*H)));
    const width=Math.round(W*scale), height=Math.round(H*scale);
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
    }
    ctx.setTransform(width/W,0,0,height/H,0,0);
    schedule();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange',()=>{ last=0; schedule(); });
  window.addEventListener('pageshow',schedule);
  motion.addEventListener('change',schedule);
  ship.addEventListener('load',schedule);
  function ellipse(x,y,rx,ry,color,a=1){ ctx.globalAlpha = a; ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2); ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1; }
  function line(x1,y1,x2,y2,w,color,a=1){ ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(); ctx.globalAlpha = 1; }
  function poly(points, fill, stroke, lw=1, a=1){ ctx.globalAlpha = a; ctx.beginPath(); points.forEach((p,i)=> i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); if(fill){ ctx.fillStyle = fill; ctx.fill(); } if(stroke){ ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } ctx.globalAlpha = 1; }
  function coral(x,y,s,color){ ctx.save(); ctx.translate(x,y); ctx.strokeStyle=color; ctx.lineCap='round'; function br(x1,y1,len,ang,w,d){ if(d<=0) return; const x2=x1+Math.sin(ang)*len, y2=y1-Math.cos(ang)*len; ctx.lineWidth=w; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); br(x2,y2,len*.72,ang-.48,w*.72,d-1); br(x2,y2,len*.68,ang+.5,w*.72,d-1);} br(0,0,s,0,s*.13,4); ctx.restore(); }
  function fish(x,y,s,dir,color){ ctx.save(); ctx.translate(x,y); ctx.scale(dir,1); ellipse(0,0,s,s*.45,color); poly([[-s*.85,0],[-s*1.6,-s*.55],[-s*1.6,s*.55]], color); ellipse(s*.5,-s*.08,s*.12,s*.12,'#fff'); ellipse(s*.52,-s*.08,s*.05,s*.05,'#123'); ctx.restore(); }
  function jelly(x,y,s,ph){ ctx.save(); ctx.translate(x,y+Math.sin(ph)*8); ctx.shadowBlur=10; ctx.shadowColor='#b7c4ff'; ellipse(0,0,s,s*.58,'#afc4ff88'); ctx.shadowBlur=0; ctx.strokeStyle='#d7e1ff99'; ctx.lineWidth=1.4; for(let i=-3;i<=3;i++){ ctx.beginPath(); ctx.moveTo(i*s*.2,s*.16); ctx.bezierCurveTo(i*s*.35,s*.85,i*s*.12,s*1.2+Math.sin(ph+i)*8,i*s*.28,s*1.8); ctx.stroke(); } ctx.restore(); }
  function turtle(x,y,s){ ellipse(x,y,s*1.1,s*.75,'#3ca69c'); ellipse(x,y,s*.8,s*.55,'#2c7a71'); ellipse(x+s*1.2,y-s*.1,s*.3,s*.26,'#60bea7'); ellipse(x-s*.55,y-s*.65,s*.45,s*.18,'#4bb29d'); ellipse(x+s*.55,y+s*.65,s*.45,s*.18,'#4bb29d'); }
  // Each landmark uses the same flat shapes and palette as the fish and coral.
  function wreck(){
    ctx.save();
    ctx.rotate(-.12);
    poly([[-102,-22],[105,-25],[84,8],[59,17],[-66,17],[-91,4]],'#754e43','#bc8a70',2);
    line(-87,-10,91,-13,3,'#a7755a');
    for(let x=-61;x<72;x+=22)ellipse(x,-17,3,3,'#283d48');
    line(-30,-22,-30,-104,4,'#b69772');
    line(29,-24,43,-77,4,'#b69772');
    line(-62,-82,-8,-88,3,'#c1ad88');
    poly([[-59,-81],[-12,-86],[-17,-52],[-25,-57],[-31,-49],[-41,-54],[-50,-47]],'#afc5ad');
    poly([[42,-73],[74,-37],[34,-40]],'#8eada2');
    line(-30,-100,-87,-23,1.4,'#779997');
    line(40,-74,88,-25,1.4,'#779997');
    ctx.restore();
    for(let i=0;i<7;i++){
      const x=(t*14+i*37)%310-155;
      fish(x,-47+(i%3)*11+Math.sin(t*2+i)*4,4+i%3,1,'#a1ded2');
    }
  }
  function volcanicVent(){
    poly([[-131,16],[-82,-11],[-35,-66],[-15,-79],[11,-75],[29,-82],[67,-30],[124,16]],'#354857','#56717b',2);
    poly([[-15,-77],[-4,-57],[-14,-37],[3,-25],[-2,10],[11,-27],[-6,-39],[4,-58],[9,-76]],'#ec7b50');
    halo(0,-78,58+6*Math.sin(2*t),'#ff662998');
    ellipse(6,-78,22,4,'#ffbd6e');
    for(let i=0;i<10;i++){
      const rise=(t*11+i*9)%76;
      ellipse(5+Math.sin(i+rise*.05)*(4+rise*.10),-80-rise,3+rise*.11,3+rise*.09,'#a7b8bb',.38*(1-rise/76));
    }
  }
  function sanctuary(){
    for(let i=0;i<3;i++)poly([[-93+i*7,14-i*6],[94-i*7,14-i*6],[91-i*7,9-i*6],[-91+i*7,9-i*6]],'#779895');
    for(const x of [-66,-25,18,59]){
      const top=x===18?-34:-70;
      poly([[x-6,0],[x+6,0],[x+5,top],[x-5,top-2]],'#82aaa2');
      line(x-2,-3,x-2,top+5,2,'#acc9b9');
      if(x!==18)poly([[x-10,-69],[x+10,-69],[x+12,-76],[x-12,-76]],'#acc5b6');
    }
    poly([[-83,-76],[-81,-84],[-18,-108],[7,-97],[0,-90],[10,-84],[4,-76]],'#77978f','#adc3ab',2);
    poly([[39,-76],[48,-85],[76,-82],[82,-76]],'#648782');
    coral(73,12,11,'#cd8e93');
  }
  function halo(x,y,r,light) {
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,light);
    gradient.addColorStop(1,light.slice(0,7)+'00');
    ellipse(x,y,r,r,gradient);
  }
  function pavilion(x,y,size){
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    const wall=ctx.createLinearGradient(0,-33,0,0);
    wall.addColorStop(0,'#8e4041');
    wall.addColorStop(.33,'#f6a55b');
    wall.addColorStop(1,'#ffe9a6');
    poly([[-31,0],[31,0],[31,-36],[-31,-36]],wall);
    for (let i=-5;i<=5;i++) line(i*5,-25,i*5,-3,.6,'#a36146');
    for (const row of [-22,-14,-6]) line(-30,row,30,row,.9,'#a36146');
    for(const post of [-28,-11,11,28]) {
      line(post,-32,post,0,4.6,'#902c40');
      line(post-1,-31,post-1,0,1.3,'#f87547');
      for (const cap of [-28,-3]) line(post-2.5,cap,post+2.5,cap,2,'#ffc36b');
    }
    line(-34,0,34,0,3,'#b14444');
    line(-34,1,34,1,1.2,'#ffcb73');
    line(-36,-29,36,-29,5,'#8a3342');
    const roof=ctx.createLinearGradient(0,-59,0,-30);
    roof.addColorStop(0,'#59d5b7');
    roof.addColorStop(.62,'#268a8e');
    roof.addColorStop(1,'#135169');
    ctx.beginPath();
    ctx.moveTo(-49,-44);
    ctx.quadraticCurveTo(-19,-36,0,-58);
    ctx.quadraticCurveTo(19,-36,49,-44);
    ctx.quadraticCurveTo(40,-32,34,-32);
    ctx.lineTo(-34,-32);ctx.closePath();
    ctx.fillStyle=roof;ctx.fill();
    ctx.strokeStyle='#8ae4c6';ctx.lineWidth=1.3;ctx.stroke();
    for (let i=-7;i<=7;i++) {
      const x=i*4.7;
      line(x*.84,-39-16*Math.pow(1-Math.abs(i)/7,3),x,-33,.95,'#60c7af',.66);
      ellipse(x,-32,1.3,.8,'#ffdf93');
    }
    line(-35,-30,35,-30,2,'#f0c177');
    line(0,-62,0,-56,1,'#ffca64');
    ellipse(0,-62,2.2,2.2,'#ffdc86');
    for (const eave of [-48,48]) ellipse(eave,-44,1.4,1.4,'#ffdc86');
    ctx.restore();
  }
  function dragonPalace(){
    halo(0,-58,140,'#54fbea7d');
    for (const x of [-68,68]) {
      pavilion(x,-24,.61);
      pavilion(x,3,.88);
    }
    pavilion(0,-63,.57);pavilion(0,-36,.88);pavilion(0,-4,1.25);
    poly([[-14,-4],[-14,-20],[-8,-29],[8,-29],[14,-20],[14,-4]],'#422744','#f8bc63',1.6);
    poly([[-10,-5],[-10,-21],[-6,-25],[6,-25],[10,-21],[10,-5]],'#af5550');
    halo(0,-7,25,'#ffdd67cc');
    for (const x of [-90,-40,40,90]){
      const y=Math.abs(x)===90?-24:-40;
      line(x,y,x,y+9,1,'#f7da92');
      ellipse(x,y+11,4,6,'#ffd38a');
      halo(x,y+11,19+3*Math.sin(t*2+x),'#ffad48ad');
      line(x-2,y+16,x+2,y+16,1.4,'#da6c43');
      line(x,y+17,x,y+20,1,'#ffbf64');
    }
    poly([[-10,-3],[10,-3],[32,44],[-32,44]],'#4ab6aa',null,0,.3);
    for(let i=-4;i<=4;i++){
      const x=i*11,y=4+i*i*.65;
      line(x,y-3,x,y+8,2,'#d16a64');
      ellipse(x,y-3,1.4,1.4,'#ffd384');
      if(i<4) {
        const next=4+(i+1)*(i+1)*.65;
        line(x,y,x+11,next,1.4,'#ffbb57');
        line(x,y+6,x+11,next+6,3,'#e78356');
      }
    }
  }
  const landmarks={5:wreck,8:volcanicVent,9:sanctuary,10:dragonPalace};
  function drawLandmark(stage){
    const paint=landmarks[stage];
    if(!paint)return;
    const floor=H*.81;
    poly([[0,floor+12],[W*.2,floor-5],[W*.43,floor+7],[W*.64,floor-3],[W,floor+9],[W,H],[0,H]],'#133c49');
    ctx.save();
    ctx.translate(W*.54,floor);
    const scale=Math.min(W/295,H/212);
    ctx.scale(scale,scale);
    paint();
    coral(-118,15,13,'#548f8c');
    coral(111,19,10,'#7a9a98');
    ctx.restore();
  }
  function drawShallows(stage){
    ctx.save();
    const sx=W/500, sy=H/280;
    ctx.scale(sx,sy);
    // Draw the terrain beyond the porthole edges so landscape views stay continuous.
    const ground=['#66b9af','#ddb97f','#77578a','#234f42','#254360'][stage];
    const floor=x=>[246+5*Math.sin(x/45),207+18*Math.sin(x/81),217+20*Math.sin(x/52),226+13*Math.cos(x/56),157+87*Math.exp(-((x-250)**2)/13000)+13*Math.sin(x/40)][stage];
    const ridge=[];
    for(let x=-100;x<=600;x+=10)ridge.push([x,floor(x)]);
    poly([...ridge,[600,400],[-100,400]],ground);
    if(stage===0){
      for(let i=0;i<7;i++)poly([[i*90,0],[i*90+16,0],[i*90-31,164],[i*90-59,185]],'rgba(245,255,212,.14)');
    }else if(stage===1){
      for(let x=0;x<550;x+=25){const y=floor(x)+13+x%17;line(x,y,x+15,y-2,2,'#efdaa7');}
    }else if(stage===2){
      for(let x=5;x<530;x+=32){
        ctx.save();ctx.translate(x,floor(x)+7);ctx.scale(sy/sx,1);coral(0,0,14+x%23,['#ff877c','#ecb566','#ce80bd'][Math.floor(x/32)%3]);ctx.restore();
      }
    }else if(stage===3){
      for(let i=0;i<36;i++){const x=i*15,y=floor(x),h=32+52*(.5+.5*Math.sin(i*7.3));const sway=9*Math.sin(t+i);
        poly([[x-5,y+3],[x-8,y-h*.5],[x+sway,y-h],[x+7,y-h*.52],[x+4,y+3]],i%3?'#307956':'#57955a');}
    }else{
      for(let x=8;x<510;x+=27){const y=floor(x);poly([[x,y],[x+22,floor(x+22)],[x+7,y+25]],'#35536c');}
    }
    for(let i=0;i<[22,6,9,5,3][stage];i++){
      const x=((t*[32,18,21,12,11][stage]+i*71)%580)-40;
      const y=stage===0?50+Math.sin(i*6.6)*18+Math.sin(t+i)*4:stage===1?floor(x)-22-11*Math.sin(t+i):75+(i*33)%95+7*Math.sin(t+i);
      ctx.save();ctx.translate(x,y);
      // Terrain covers the entire width. Animals retain their proportions.
      const scale=Math.min(sx,sy*1.65);
      ctx.scale(scale/sx,scale/sy);
      if(stage===0){fish(0,0,5,1,'#def7ec');}
      if(stage===1){const flap=4*Math.sin(t*3+i);poly([[-12,0],[-4,-12+flap],[10,-1],[-2,12-flap]],'#856f62');line(-8,0,-28,4,1.7,'#6f625a');}
      if(stage===2){fish(0,0,10,1,'#ff9855');ellipse(-2,0,2,4,'#fff0cf');}
      if(stage===3){ctx.rotate(-.35);ellipse(0,0,12,3,'#caaf73');line(-11,0,-19,1,2,'#b8a16c');ellipse(9,-1,1,1,'#223b35');}
      if(stage===4){turtle(0,0,12+i*4);}
      ctx.restore();
    }
    ctx.restore();
  }
  function water(area,offset) {
    ctx.save();
    ctx.translate(0,offset);
    ctx.beginPath();
    ctx.rect(0,-.5,W,H+1);
    ctx.clip();
    const gradient=ctx.createLinearGradient(0,0,0,H);
    gradient.addColorStop(0,colors[area][0]);
    gradient.addColorStop(1,colors[area][1]);
    ctx.fillStyle=gradient;
    ctx.fillRect(0,-1,W,H+2);
    if (area<5) {
      if (!area) {
        ctx.fillStyle='rgba(213,255,248,.57)';
        ctx.beginPath();ctx.moveTo(0,0);
        for(let x=0;x<=W+20;x+=14)ctx.lineTo(x,H*.06+Math.sin(x*.022+t)*3+Math.sin(x*.053-t*2)*1.8);
        ctx.lineTo(W+20,0);ctx.fill();
      }
      const beam=ctx.createLinearGradient(0,0,0,H);
      beam.addColorStop(0,'rgba(225,255,253,.2)');
      beam.addColorStop(1,'rgba(189,255,209,0)');
      for (let i=0;i<9;i++) {
        const x=(i*.149+Math.sin(t*.45+i)*.02)*W;
        poly([[x,0],[x+W*.065,0],[x-H*.35,H],[x-H*.54,H]],beam);
      }
      drawShallows(area);
    } else {
      for (let i=0;i<2;i++) {
        ctx.fillStyle=i?'#0823388f':'#061b355e';
        ctx.beginPath();ctx.moveTo(0,H);
        for(let x=0;x<=W+20;x+=20){
          ctx.lineTo(x,H*(.66+i*.12+Math.sin(x*.018)*.09+Math.sin(x*.041+i)*.043));
        }
        ctx.lineTo(W+20,H);ctx.fill();
      }
      drawLandmark(area);
    }
    if(area===6 || area===7) {
      poly([[0,H*.88],[W*.16,H*.84],[W*.36,H*.89],[W*.58,H*.82],[W*.82,H*.87],[W,H*.83],[W,H],[0,H]],'#071f33');
      const r=Math.min(1,H/280,W/540);
      for(let i=0;i<14;i++)jelly((i+.5)*W/14,H*(.2+(i%5)*.11),(12+(i%4)*3)*r,t*1.5+i);
    }
    if (area===10) {
      for (let i=0;i<24;i++) {
        const u=(t*.28+i*.43)%1;
        ellipse(((i*67)%99)*W/100,H*(1-u),2.3,2.3,'#ffdd88',.76*Math.sin(u*Math.PI));
      }
    }
    ctx.restore();
  }

  function submarine(speed,scan) {
    if (scenic || !ship.naturalWidth) return;
    const w=Math.min(H*1.04,W*.4,290), h=w*324/560;
    const landmark=Boolean(landmarks[stage]);
    const x=W*(landmark ? .21 : .32)+Math.cos(t*.61)*w*.025+speed*w*.27;
    const y=H*(landmark ? .39 : .5)+Math.sin(t*1.42)*h*.05+speed*h*.17;
    ctx.save();
    ctx.translate(x,y);ctx.rotate((landmark ? .18 : 0)+.035*Math.sin(t*1.1)+speed*.56);
    const beam=ctx.createLinearGradient(w*.42,0,W*.58,0);
    beam.addColorStop(0,'#fff8b6');
    beam.addColorStop(1,'#e2fbca00');
    poly([[w*.44,h*.21],[W*.62,-h*.02],[W*.62,h*.82],[w*.44,h*.26]],beam,null,0,.64);
    ctx.globalAlpha=1;
    ctx.drawImage(ship,-w/2,-h/2,w,h);
    for (let i=0;i<14;i++) {
      const u=(t*(.94+speed*.12)+i*.17)%1;
      const px=-w*(.41+u*.47), py=h*(.01-u*u*.25+Math.sin(i*22+u*5)*u*.13);
      const r=1+(1-u)*w*.014;
      ellipse(px,py,r,r,'#d2ffff',.74*(1-u));
    }
    if (scan>=0 && scan<1 && !motion.matches) {
      ctx.lineWidth=2;
      for (const delay of [0,.34,.64]) {
        const u=(scan-delay)/.42;
        if (u<0 || u>=1) continue;
        ctx.strokeStyle='#e2ffcd';ctx.globalAlpha=.8*(1-u);
        ctx.beginPath();ctx.arc(w*.38,0,w*.11+u*W*.6,-1.1,1.1);ctx.stroke();
      }
    }
    ctx.restore();
  }
  function draw(now) {
    frame=0;
    if (!active || document.hidden || !W || !H) return;
    const elapsed=motion.matches?1:Math.min(1,Math.max(0,(now-diveStart)/descentMs));
    const scan=(now-scanStart)/1500;
    const busy=elapsed<1 || scan<1;
    if (!still && !motion.matches && !busy && last && now-last<30) {schedule();return;}
    const dt=motion.matches || !last ? 0 : Math.min((now-last)/1000,.066);
    last=now;t+=dt;
    const p=elapsed*elapsed*(3-2*elapsed);
    const speed=elapsed<1?Math.sin(elapsed*Math.PI):0;
    if (elapsed<1) water(previous,-p*H);
    water(stage,(1-p)*H);
    if (!scenic) {
      const a=scenes[previous].depth, b=scenes[stage].depth;
      const depth=String(Math.round(a+(b-a)*p)).padStart(4,'0')+'m';
      if (depthGauge.textContent!==depth) depthGauge.textContent=depth;
    }
    wake+=dt*(.32+speed*4);
    for(const b of bubbles) {
      b.y-=dt*(b.speed+speed*1.6);
      if(b.y<-.03){b.y=1.04;b.x=Math.random();}
      const x=(b.x+Math.sin(t+b.ph)*.007)*W, y=b.y*H;
      const r=b.r*(stage>=6?1.4:1);
      ellipse(x,y,r,r,'#bcf7ff',.13+b.r*.04);
      if (r>2.7) ellipse(x-r*.25,y-r*.5,r*.29,r*.23,'#f1ffff',.51);
    }
    if (speed) {
      for(let i=0;i<35;i++){
        const x=(i*103.17+Math.sin(i*8)*23+W)%W, y=(i*.73+1-(wake%1))%1*H;
        line(x,y,x,y-H*.18*speed,1.8,'#d3ffef',speed*.48);
      }
    }
    submarine(speed,scan);
    if (!motion.matches && !still) schedule();
  }
  return {
    descentMs,
    show(area,full=false,freeze=false) {
      stage=previous=area;
      active=true;scenic=full;still=freeze;
      diveStart=scanStart=-Infinity;last=0;
      resize();
    },
    hide() {
      active=false;last=0;
      seaClock.cancelAnimationFrame(frame);frame=0;
    },
    dive(area) {
      previous=stage;stage=area;
      diveStart=seaClock.performance.now();schedule();
    },
    ping() {scanStart=seaClock.performance.now();schedule();}
  };
}
