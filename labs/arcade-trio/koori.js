// 流氷ペンギン便 — rows are numbered from the northern coastline.
function createGame({ctx:c,finish,sfx}){
  // Start, harbour, icebergs, fish, optimal slide count
  const levels=[
    [30,5,[23,32,17,33],[6],2],
    [0,35,[10,15,25,2],[5,31],4],
    [30,5,[29,7,0,32,15],[4,19],5],
    [33,17,[20,11,8,4,24],[1,0,15],6],
    [33,2,[3,19,28,0,25],[21,9,5],7],
    [12,5,[25,8,35,30,0],[6,20,28],8],
    [12,35,[6,32,28,22,1,15],[21,2,20,3],9],
    [2,30,[0,20,11,27,28,3],[7,17,4,24],10],
    [0,35,[14,18,34,22,9,33],[1,16,4,3],11],
    [33,12,[24,19,0,29,14,9],[17,1,21,6],12],
    [33,0,[10,21,11,17,12,2],[6,8,34,5],14],
    [35,12,[13,20,34,11,18,2],[32,3,22,14],16]
  ];
  const dirs=[-6,1,6,-1], X=i=>45+i%6*54, Y=i=>115+Math.floor(i/6)*54;
  let level=0,score=0,hints=0,clock=0,stars=0,face=1,wait=0,notice='',timeout=0;
  let pos,goal,rocks,fish,par,moves,slide,particles,tip;
  function reset(){
    let list;
    [pos,goal,rocks,list,par]=levels[level];
    fish=new Set(list);moves=0;slide=null;particles=[];tip=0;timeout=0;
  }
  reset();
  function ray(p,d){
    const path=[];
    while(p+d>=0 && p+d<36 && !rocks.includes(p+d) &&
      (Math.abs(d)===6 || Math.floor((p+d)/6)===Math.floor(p/6))){
      p+=d;path.push(p);
    }
    return path;
  }
  function say(s,seconds=1.3){notice=s;timeout=seconds}
  // BFS over both position and uncollected fish. A wrong turn can trap
  // the player in a region from which some fish are unreachable.
  function hint(){
    if(tip)return;
    const seen=new Set(),queue=[[pos,[...fish],0]];
    for(const [p,f,first] of queue){
      const id=p+':'+f.join(',');
      if(seen.has(id))continue;
      seen.add(id);
      if(!f.length && p===goal){
        tip=first;hints++;sfx('tap');say('この方向へ  −50点');return;
      }
      for(const d of dirs){
        const path=ray(p,d);
        if(path.length)queue.push([path[path.length-1],f.filter(i=>!path.includes(i)),first||d]);
      }
    }
    say('行き止まり！ 面をやり直そう',2);sfx('miss');
  }
  function command(d){
    if(wait || slide)return;
    if(d==='r'){reset();sfx('tap');return}
    if(d==='h'){hint();return}
    if(!dirs.includes(d))return;
    const path=ray(pos,d);
    if(!path.length){sfx('miss');say('そちらは進めないよ',.75);return}
    if(Math.abs(d)===1)face=d;
    moves++;timeout=0;tip=0;sfx('tap');
    slide={from:pos,path,age:0,time:.1+.067*path.length,progress:0,taken:0};
  }
  function swipe(x,y){
    if(Math.max(Math.abs(x),Math.abs(y))>5)command(Math.abs(x)>Math.abs(y)?Math.sign(x):6*Math.sign(y));
  }
  function tap(x,y){
    if(y>=426)command(x<154?'r':x>206?'h':null);
    else if(y>=80)swipe(x-X(pos),y-Y(pos));
  }
  function key(k){
    command(({ArrowLeft:-1,ArrowRight:1,ArrowDown:6,ArrowUp:-6,w:-6,a:-1,s:6,d:1,r:'r',h:'h'})[k]||k.toLowerCase());
  }
  function burst(i,n){
    for(let j=0;j<n;j++){
      const a=j*2.4,r=46+j%7*12;
      particles.push({x:X(i),y:Y(i),vx:Math.cos(a)*r,vy:Math.sin(a)*r-55,t:.52,col:['#ff934c','#fff','#ffcf41','#36c6c7'][j%4]});
    }
  }
  function step(dt){
    clock+=dt;timeout-=dt;
    for(const a of particles){a.t-=dt;a.vy+=220*dt;a.x+=dt*a.vx;a.y+=dt*a.vy}
    if(particles.length)particles=particles.filter(a=>a.t>0);
    if(wait){
      wait-=dt;
      if(wait<=0){
        if(level===levels.length-1){wait=Infinity;finish(score,'全12便を配達！ 最短クリア '+stars+'面');return}
        wait=0;level++;hints=0;reset();
      }
      return;
    }
    if(!slide)return;
    const m=slide,q=Math.min(1,(m.age+=dt)/m.time);
    m.progress=q*(1.3-.3*q);
    while(m.taken<m.path.length && m.progress*m.path.length>=m.taken+.8){
      const p=m.path[m.taken++];
      if(fish.delete(p)){sfx('hit');burst(p,14)}
    }
    if(q<1)return;
    pos=m.path[m.path.length-1];slide=null;
    if(pos!==goal)return;
    if(fish.size){say('残りの魚は '+fish.size+' 匹！');return}
    const pts=Math.max(100,1000-(moves-par)*40-hints*50);
    score+=pts;if(moves===par)stars++;
    say((moves===par?'最短配達！':'配達完了！')+'  +'+pts,1.25);
    sfx('bonus');burst(pos,40);wait=1.2;
  }
  function gradient(a,b,...colors){
    const g=c.createLinearGradient(0,a,0,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function fill(col){c.fillStyle=col;c.fill()}
  function rect(x,y,w,h,r,col){c.beginPath();c.roundRect(x,y,w,h,r);fill(col)}
  function oval(x,y,w,h,col,rot=0){c.beginPath();c.ellipse(x,y,w,h,rot,0,Math.PI*2);fill(col)}
  function poly(col,...p){
    c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();fill(col)
  }
  function label(s,x,y,n,col='#fff'){
    c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.font='bold '+n+'px system-ui,sans-serif';c.fillText(s,x,y);
  }
  function backdrop(){
    rect(0,0,360,480,0,gradient(0,480,'#274291','#0a97bb','#094073'));
    rect(0,0,360,83,0,gradient(0,83,'#393888','#669ced','#ffceba'));
    oval(271,46,24,24,'#fff2cc');
    for(let i=0;i<55;i++)oval((i*31.7)%360,i*i%67,.85,.85,'#fffd');
    for(let i=-1;i<9;i++){
      const x=i*49,y=35+(i+2)*43%29;
      poly('#5576bb',x-53,84,x,y,x+50,84);
      poly('#a7ceee',x-53,84,x,y,x-10,65,x+4,77);
      poly('#fff8ed',x-20,y+15,x,y,x+17,y+15,x+4,y+10,x-3,y+16,x-6,y+11);
    }
    for(let i=0;i<100;i++){
      let y=84+i*83%396;
      rect((i*133.5)%390-22+Math.sin(clock+i)*5,y,5+i%24,2,1,'#9ffbff55');
    }
    rect(13,89,334,334,16,'#398ac5');rect(13,82,334,334,16,'#fbffff');
    rect(16,86,328,328,13,'#90cfdc');
    for(let i=0;i<36;i++){
      const x=X(i),y=Y(i);
      rect(x-26.5,y-28,53,53,7,gradient(y-28,y+25,'#ecffff',(i+Math.floor(i/6))%2?'#ade4f5':'#beeefa'));
      poly('#ffffff78',x-24,y+1,x+1,y-25,x+12,y-25,x-24,y+12);
      oval(x+18,y+16,2.4,2.4,'#fff9');oval(x+12,y+19,1,1,'#fff');
    }
  }
  function iceberg(x,y){
    c.save();c.translate(x,y);
    oval(0,12,24,10,'#3e92be63');
    poly('#3c619c',-24,10,-19,-13,-3,-24,11,-19,20,-7,24,11,8,19,-13,18);
    poly('#4ea6da',-24,10,-19,-13,-7,-4,-13,18);
    poly('#89d5fa',-13,18,-7,-4,8,-7,4,18);
    poly('#457ec2',8,-7,19,-10,15,15,4,18);
    poly('#ecffff',-21,-9,-17,-17,-3,-25,11,-21,21,-8,13,-10,8,-2,-1,-6,-8,0,-11,-7);
    poly('#b1eaff',-7,-9,-3,-25,11,-21,15,-11,3,-15);c.restore();
  }
  function salmon(x,y){
    oval(x,y+10,16,5,'#21669744');c.save();c.translate(x,y+Math.sin(clock*3+x)*2);c.rotate(-.32);
    poly('#ed5537',-8,0,-19,-10,-17,0,-19,10);
    poly('#ff6342',-7,-6,-3,-13,5,-7);
    oval(2,0,14,9,'#e85135');oval(2,-1,13,8,'#ff9539');oval(4,4,9,2.7,'#ffe9a8');
    oval(8,-2,2.9,2.9,'white');oval(8,-2,1.8,1.8,'#292d4c');
    oval(-3,-1,2,5,'#ffda75',.35);c.restore()
  }
  function flag(){
    const x=X(goal),y=Y(goal);
    oval(x,y+8,24,13,fish.size?'#ffac87':'#2dc39b');oval(x,y+6,20,10,'white');oval(x,y+6,16,7,fish.size?'#ffce99':'#8cffe0');
    rect(x-8,y-24,3,34,1.5,'#263c6b');oval(x-6.5,y-24,3,3,'#ffb82b');
    poly('#f34a53',x-5,y-22,x+20,y-22,x+14,y-15,x+20,y-8,x-5,y-8);
    oval(x+4,y-15,4,4,'white');
  }
  function bird(x,y){
    c.save();c.translate(x,y);
    oval(0,15,21,7,'#246dad66');c.scale(face,1);c.translate(0,Math.sin(clock*4)*.75);
    for(const d of [-1,1]){
      oval(d*9,16,7,4,'#ff942d',.1*d);
      oval(d*16,3,5,11,'#182b52',d*(slide?1.3:-.62));
    }
    oval(0,0,17,20,'#15264b');oval(1,6,12,11,'#ffffff');
    oval(0,-8,18,15,'#172b50');
    for(const d of [-1,1]){
      oval(1+d*6,-6,8,9,'#fff');oval(2+d*6,-7,2.2,(clock+1)%3<.12?.35:3,'#122045');
      oval(1+d*11,-3,3,1.7,'#ffa1a3');
    }
    poly('#ff9926',-3,-4,7,-4,2,.5);
    poly('#bc263f',-11,1,-24,-3,-22,2,-25,6,-10,7);
    rect(-15,1,30,6,3,'#fa3853');rect(-10,1,3,6,1,'#ffce6f');
    c.restore();
  }
  function draw(cover=false){
    c.save();backdrop();flag();
    for(const i of rocks)iceberg(X(i),Y(i));
    for(const i of fish)salmon(X(i),Y(i));
    let x=X(pos),y=Y(pos);
    if(slide){
      const dest=slide.path[slide.path.length-1];
      x+=(X(dest)-x)*slide.progress;y+=(Y(dest)-y)*slide.progress;
      for(let j=1;j<9;j++)oval(x+(X(pos)-x)*j/9,y+(Y(pos)-y)*j/9+8,7-j*.55,7-j*.55,'#fff9');
    }else if(!wait){
      for(const d of tip?[tip]:dirs){
        if(!ray(pos,d).length)continue;
        c.save();c.translate(x,y);c.rotate(dirs.indexOf(d)*Math.PI/2);c.translate(0,-31-Math.sin(clock*5)*2);
        poly(tip?'#f04a44':'#257da4',-7,3,0,-5,7,3,0,0);c.restore();
      }
    }
    bird(x,y);if(cover){c.save();c.translate(175,121);c.scale(3,3);bird(0,0);c.restore()}
    for(const a of particles){c.globalAlpha=Math.min(1,a.t*5);oval(a.x,a.y,3,2,a.col,a.t*12)}
    c.globalAlpha=1;
    rect(18,14,116,38,19,'#102d61db');salmon(46,34);label((levels[level][3].length-fish.size)+' / '+levels[level][3].length,94,33,18);
    rect(165,14,177,38,19,'#102d61db');label(moves+'手   最短 '+par+'手',253,33,16);
    for(const [xx,s] of [[17,'面をやり直す'],[207,'ヒント −50']]){
      rect(xx,434,136,38,18,'#062e58');rect(xx,430,136,38,18,'#d4f5ff');label(s,xx+68,449,15,'#113e69');
    }
    if(timeout>0){
      rect(48,wait?221:54,264,wait?54:29,15,'#0d2759ed');
      label(notice,180,wait?248:68,wait?20:14,'#ffed9e');
    }
    c.restore();
  }
  return {draw,step,key,tap,swipe,hud:()=>[score,'第'+(level+1)+'便 / 12']};
}
