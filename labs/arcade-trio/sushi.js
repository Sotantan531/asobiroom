// すし屋の名人 • six plates, twelve orders
function createGame({ctx:c, finish, sfx}) {
  const names=['まぐろ','サーモン','たまご','えび','いくら','かっぱ'];
  const ink='#422820',cream='#fff7dc',red='#c42f27',jade='#075953';
  let score=0, pending=0, lives=3, round=0, combo=0, clock=0, phase, time, duration, order, pos, last=-1, bounce=0;
  function serve(){
    const count=2+Math.floor(round/3)+(round===11?1:0);
    order=[];
    for(let i=0;i<count;i++){
      let pick=Math.floor(Math.random()*6);
      if(i && order[i-1]===pick)pick=(pick+1+Math.floor(Math.random()*5))%6;
      order.push(pick);
    }
    pos=0; phase='look'; time=duration=2.1+count*.55-round*.09;
  }
  serve();
  function choose(i){
    if(phase!=='play')return;
    last=i; bounce=.28;
    if(order[pos]!==i){
      pending=0; combo=0; lives--; phase='miss'; time=1.75; sfx('miss');return;
    }
    pos++; pending+=100+10*Math.min(combo++,10);
    if(pos===order.length){
      score+=pending+200;pending=0;phase='yes';time=1.2;sfx('bonus');
    }else sfx('hit');
  }
  function step(dt){
    clock+=dt; bounce=Math.max(0,bounce-dt);
    if(phase==='play'||phase==='done')return;
    time-=dt;if(time>0)return;
    if(phase==='look'){phase='play';return}
    if(phase==='yes')round++;
    if(!lives||round===12){
      phase='done';finish(score,lives?'全12組にご提供！ 残りのハート '+lives:round+'組にご提供！ 注文を声に出して覚えてみよう');
    }else serve();
  }
  function tap(x,y){
    const col=Math.floor(x/120),row=Math.floor((y-226)/121);
    if(col>=0&&col<3&&row>=0&&row<2)choose(row*3+col);
  }
  const key=k=>{if(/^[1-6]$/.test(k))choose(+k-1)};
  const hud=()=>[score,Math.min(12,round+1)+'/12組  '+ '♥'.repeat(lives)+'♡'.repeat(3-lives)];
  function grad(a,b,...colors){
    const g=c.createLinearGradient(0,a,0,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function paint(color,line,width){
    c.fillStyle=color;c.fill();
    if(line){c.lineWidth=width||1.5;c.strokeStyle=line;c.stroke()}
  }
  function oval(x,y,w,h,...style){
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);paint(...style);
  }
  function box(x,y,w,h,r,...style){
    c.beginPath();c.roundRect(x,y,w,h,r);paint(...style);
  }
  function path(d,...style){
    c.beginPath();const p=new Path2D(d);c.fillStyle=style[0];c.fill(p);
    if(style[1]){c.lineWidth=style[2]||1.5;c.strokeStyle=style[1];c.stroke(p)}
  }
  function text(s,x,y,size,color=ink){
    c.fillStyle=color;c.font='900 '+size+'px "Hiragino Sans","Noto Sans CJK JP",sans-serif';
    c.fillText(s,x,y);
  }
  function sushi(i,x,y,scale){
    c.save(); c.translate(x,y);c.scale(scale,scale);c.rotate(-.135);
    oval(0,15,32,8,'#522c1f30');
    if(i<4){
      box(-30,-7,60,25,11,grad(-6,18,'#cab8a4','#fffefa','#f6dfb3'),'#ae7f54');
      for(let n=0;n<11;n++)oval(-24+n*4.8,8+4*Math.sin(n*4),2.5,1.7,'#fffdf0');
      if(i===2){
        box(-35,-20,70,24,5,grad(-20,4,'#fff397','#ffd02e','#f49c11'),'#af6516');
        box(-33,-18,66,10,4,'#ffdf54');
        box(-7,-21,14,40,3,grad(-20,18,'#546450','#172720','#354232'));
        box(-5,-20,2,36,1,'#fff3');
      }else{
        if(i===3)path('M18 -6 Q34 -26 43 -22 L39 -13 L45 -10 Q38 -4 20 -3Z','#fa633b','#aa361f');
        const shade=[['#ff8180','#f43c4c','#b80d31'],['#ffbe72','#fc763b','#db391c'],null,['#ff9b68','#fff1cb','#f78c58']][i];
        path('M-36 4 Q-34 -18 -19 -20 Q9 -24 26 -15 Q34 -11 35 5 Q6 -2 -17 3 Q-32 9 -36 4Z',grad(-20,5,...shade),i===0?'#b81e36':'#bd4a20');
        for(let j=-2;j<=2;j++){
          c.save();c.translate(j*11,-Math.max(0,4-j*j));
          path('M-5 -15 Q-5 -8 5 3 Q1 -6 -1 -15Z',['#ffc1af90','#ffe5bd','#fff','#ed4929'][i]);c.restore();
        }
        oval(-12,-16,10,2,'#fff6');
      }
    }else{
      for(const dx of (i===4?[0]:[-16,16])){
        c.save();c.translate(dx,0);
        const w=i===4?31:16;
        box(-w,-9,2*w,29,10,grad(-10,20,'#17251d','#485440','#142620'),'#1d2418');
        for(let j=4;j<2*w-2;j+=6)box(j-w,-5,2,21,1,'#ffffff19');
        oval(0,-8,w,14,cream,'#1b3026',3);
        if(i===4){
          const roe=grad(-6,5,'#ffcd55','#ff6814','#c72203');
          for(let n=-1;n<=1;n++)for(let j=-2;j<=2;j++){
            c.save();c.translate(j*(n?9:11)+n*2,-11+n*8);
            oval(0,0,5.8,5.8,roe,'#cb360a',.9);oval(-1,-2,2,1.4,'#fff9');c.restore();
          }
        }else{
          oval(0,-8,9,8,'#31702c');box(-5,-13,9,10,2,'#a7dc46');box(-2,-11,5,6,2,'#eaff96');
        }
        c.restore();
      }
    }
    c.restore();
  }
  function shop(){
    box(0,0,360,480,0,'#133e40');
    for(let y=0;y<120;y+=12)for(let x=(y%24)-12;x<380;x+=24){
      for(let r=4;r<=12;r+=4)oval(x,y,r,r,'#133e40','#285756',1);
    }
    for(let x=0;x<=360;x+=90){
      box(x+1,-12,88,67,7,grad(0,56,'#175958','#082e36'));
      box(x+3,46,84,2,1,'#ccae70');
    }
    for(const x of [37,323]){
      box(x-12,4,24,82,3,'#241e20');
      box(x-24,10,48,69,17,grad(10,80,'#a11918','#ff7649','#ad1618'),'#321921',2);
      for(let j=0;j<8;j++)box(x-22,20+j*7,44,1,0,'#79181e63');
      text('鮨',x,43,29,cream);
    }
    c.save();c.translate(180,66+Math.sin(clock*3)*2);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      path('M26 -24 Q53 -60 55 -43 L53 0 L23 2Z',cream,ink,3);
      path('M35 -23 L49 -39 L49 -12Z','#ff9f82');c.restore();
    }
    oval(0,0,57,43,cream,ink,3);
    path('M-52 -16 Q-48 -47 0 -43 Q48 -47 52 -16Z','#e79949');
    box(-53,-30,106,15,6,'#fffaf2',ink,2);oval(0,-22,6,6,red);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);oval(34,9,9,5,'#ffb59c');
      if(phase==='yes')path('M14 2 Q21 -14 28 2 Q21 -4 14 2Z',ink);
      else oval(21,0,4,6,ink);
      for(let j=0;j<2;j++)box(43,4+j*7,19,2,1,ink);c.restore();
    }
    oval(0,5,4,3,ink);
    path(phase==='miss'?'M-10 15 Q0 6 10 15':'M-12 10 Q-5 18 0 9 Q6 18 12 10','transparent',ink,2);
    c.restore();
  }
  function draw(){
    c.save();c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineCap='round';
    shop();
    box(0,189,360,291,0,grad(189,480,'#b66b32','#f1c483','#dda05d'));
    for(let j=0;j<62;j++){
      const y=190+j*5;
      c.beginPath();c.moveTo(0,y);c.bezierCurveTo(120,y+6*Math.cos(j),240,y-5*Math.sin(j),360,y);
      c.lineWidth=j%12?1:2;c.strokeStyle=j%12?'#99411021':'#90461950';c.stroke();
    }
    box(12,98,336,122,12,'#56240855');
    box(12,92,336,122,12,cream,ink,3);
    box(19,99,322,106,7,'transparent','#dfb982');
    for(const x of [122,238])oval(x,94,16,9,cream,ink,2);
    const msg={look:'左から覚えよう！',play:pending?'あと'+(order.length-pos)+'皿で ＋'+(pending+200)+'点以上':'順番にお皿をタップ',yes:'お見事！  ＋200',miss:'正解は '+names[order[pos]]+' ・ 今回は0点',done:'お疲れさま！'};
    text(msg[phase],180,120,18,phase==='miss'?red:jade);
    const gap=Math.min(74,306/order.length);
    for(let j=0;j<order.length;j++){
      const x=180+gap*(j-(order.length-1)/2),active=j===pos;
      const hidden=phase==='play'&&j>=pos;
      box(x-gap*.46,138,gap*.92,54,7,hidden?active?red:jade:'#f3dfb9',phase==='miss'&&active?red:'transparent',3);
      if(hidden)text(active?'？':j+1,x,165,active?23:16,cream);
      else sushi(order[j],x,165,gap/93);
      if(j<pos){oval(x+gap*.29,184,9,9,jade);text('✓',x+gap*.29,184,12,cream)}
    }
    if(phase==='look')box(24,199,312*time/duration,5,2,red);
    for(let i=0;i<6;i++){
      const x=60+i%3*120,y=278+Math.floor(i/3)*121,pressed=i===last?Math.sin(bounce/.28*Math.PI):0;
      oval(x,y+12,53,31,'#69381750');
      oval(x,y+5,54,34,'#8d7453',ink);
      oval(x,y,54,34,grad(y-32,y+30,'#fffdf2','#ede8d7'),'#fff',2);
      oval(x,y,49,29,'#fffdf2',pressed?phase==='miss'?red:'#16984b':'#245d80',pressed?4:2);
      oval(x,y,43,24,'#ebe7d6','#4982a0',1);
      sushi(i,x,y-4-pressed*10,1.05);
      box(x-43,y+31,86,25,6,jade);
      oval(x-30,y+43,9,9,cream);text(i+1,x-30,y+43,12,jade);
      text(names[i],x+10,y+43,13,cream);
    }
    c.restore();
  }
  return {draw,step,tap,key,hud};
}
