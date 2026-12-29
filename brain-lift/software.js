// Pinhole camera for browsers without a WebGL2 context. Distances are in
// metres, with the same 4.5 m deck spacing and clock as the GL renderer.
const clamp=x=>Math.max(0,Math.min(1,x));
function smooth(x){x=clamp(x);return x*x*(3-2*x);}
function facade(style,night){
  const surface=document.createElement('canvas');
  surface.width=384;surface.height=1536;
  const g=surface.getContext('2d');
  let seed=74628+style;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const cols=[8,10,6,8][style],dx=384/cols;
  g.fillStyle=night?'#101b34':['#797676','#989ca4','#ede6db','#cbc7bf'][style];
  g.fillRect(0,0,384,1536);
  for(let i=0;i<24;i++)for(let j=0;j<cols;j++){
    const x=dx*j+[2,3,9,4][style],y=64*i+[10,4,8,11][style];
    const w=dx-[4,6,18,8][style],h=[44,56,48,42][style];
    g.fillStyle=night?'#28395c':'#deddd9';g.fillRect(x-2,y-2,w+4,h+5);
    g.fillStyle=night?'#020819':'#4f5157';g.fillRect(x-1,y-1,w+2,h+2);
    const glass=g.createLinearGradient(x,y,x+w,y+h);
    const v=style===2?42:134;
    const t=Math.floor(v+rand()*35+24-i*.96);
    glass.addColorStop(0,night?'#1a2c46':'rgb('+t+','+(t+12)+','+(t+21)+')');
    glass.addColorStop(1,night?(rand()<.42?(rand()<.22?'#ffd99a':'#6bd2fc'):'#263957'):'rgb('+(t+35)+','+(t+44)+','+(t+58)+')');
    g.fillStyle=glass;g.fillRect(x+1,y+1,w-2,h-2);
    if(style<2){g.fillStyle=night?'#111934':'#676868';g.fillRect(x,y+h*.48,w,3);}
    if(rand()<.36){g.fillStyle='#ffffff28';g.fillRect(x+1,y+1,w-2,h*.33);}
  }
  return surface;
}
export function software(canvas){
  const g=canvas.getContext('2d',{alpha:false});
  const textures=new Map();
  const towers=[];
  for(let r=3;r>=0;r--)for(let i=-9;i<=9;i++){
    const a=17*i+3*r;
    towers.push([i*22+Math.sin(a)*2,85+r*27,18,18,Math.floor(14+6*Math.sin(a*7)),Math.abs(a)%4]);
  }
  towers.push([-1,53,16,18,13,1],[-26,46,17,15,15,2],[16,36.5,17,15,8,3],
    [35,37,12,15,17,1],[-13,20,16,14,10,0],[13,10,13,18,5,2]);
  let idle='';
  function draw(f){
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1;
    const dpr=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt((f.low?240000:f.motion!=="idle"||f.roofTime>=0?380000:960000)/(w*h)));
    const key=[w,h,dpr,f.day,f.floor,f.state].join('/');
    if(f.motion==='idle'&&f.roofTime<0){
      if(idle===key)return;
      idle=key;
    }else idle='';
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    }
    g.setTransform(dpr,0,0,dpr,0,0);
    const night=!f.day,fall=f.motion==='fall',t=f.elapsed;
    const v=clamp(Math.abs(f.speed)/(fall?29:12)),a=w/h,m=f.reduced?.12:1;
    const zoom=h/(2*Math.tan((56+(fall?16:5)*v*m)*Math.PI/360));
    const landing=Math.max(0,t-(f.stop||0));
    const kick=Math.sin(landing*28)*Math.exp(-14*landing);
    const drive=t-(f.depart||.076);
    const lift=smooth((drive+.051)/.085)*(1-smooth((drive-.084)/.23));
    const rise=smooth((t-.13)/.21)*(1-smooth((t-.48)/.37));
    const y=(f.floor-1)*4.5,exit=smooth((f.roofTime-.62)/1.93);
    const eye=y+1.61+m*(fall?.157*rise-.32*kick:.13*kick-.095*lift)+exit*.91;
    const cx=w*.5+m*v*Math.cos(115*t)*w*(fall?.004:.001),cy=h*(.5+(fall?-.087:.03)*v*m-.135*exit);
    const X=(x,z)=>cx+x*zoom/(z-exit*9);
    const Y=(q,z)=>cy+(eye-q)*zoom/(z-exit*9);
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    function gradient(y,height,...colors){
      const b=g.createLinearGradient(0,y,0,y+height);
      colors.forEach((c,i)=>b.addColorStop(i/(colors.length-1),c));
      return b;
    }
    function poly(c,...p){
      g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);
      for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
      g.closePath();g.fill();
    }
    const line=(x,y,x1,y1,width,color)=>{
      g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.stroke();
    };
    rect(0,0,w,h,night?gradient(0,h,'#020718','#253779','#101428'):gradient(0,h,'#61b8f1','#e7f3fa','#f1ede1'));
    if(eye<70&&exit===0){
      rect(0,Y(-2.9,140),w,h,night?'#101622':'#afa9a0');
      const road=(x1,x2,z1,z2,c)=>poly(c,X(x1,z1),Y(-2.9,z1),X(x2,z1),Y(-2.9,z1),X(x2,z2),Y(-2.9,z2),X(x1,z2),Y(-2.9,z2));
      road(-3.75,3.75,3,90,night?'#040918':'#696564');
      for(let j=0;j<12;j++)road(-.066,.066,5+4*j,7+4*j,'#e7e6e4');
      for(let j=-5;j<=5;j++)road(j*.62-.18,j*.62+.18,25,27,'#ece7da');
      for(const s of [-1,1])road(s*3.26,s*3.39,3,63,'#e0dcca');
    }
    for(const [x,z,b,d,floors,style] of towers){
      const left=x-b/2,right=x+b/2,top=floors*3.6-2.9;
      if(X(left,z+d)>w||X(right,z+d)<0||Y(top+2,z+d)>h)continue;
      const x1=X(left,z),x2=X(right,z),y1=Y(top,z),y2=Y(-2.9,z);
      const edge=x>0?left:right,sx=X(edge,z),ex=X(edge,z+d);
      const back=Y(top,z+d),bottom=Y(-2.9,z+d);
      if(eye>top){
        poly(night?'#40506d':'#e9e4dd',x1,y1,x2,y1,X(right,z+d),back,X(left,z+d),back);
        const z2=z+d*.55;
        rect(X(x-b*.26,z2),Y(top+1.6,z2),b*.52*zoom/(z2-exit*9),1.7*zoom/(z2-exit*9),night?'#161f37':'#b3afac');
      }
      poly(night?'#122042':'#8c8d90',sx,y1,ex,back,ex,bottom,sx,y2);
      if(z<60&&Math.abs(sx-ex)>12){
        for(let j=0;j<floors;j++){
          const yt=top-j*3.6-.54,yb=yt-2.27;
          poly(night?'#385486':style===2?'#535761':'#acb6be',sx,Y(yt,z),ex,Y(yt,z+d),ex,Y(yb,z+d),sx,Y(yb,z));
        }
        for(let j=0;j<9;j++){
          const depth=z+j*d/9;
          line(X(edge,depth),Y(top,depth),X(edge,depth),Y(-2.9,depth),Math.max(1,Math.abs(sx-ex)*.025),night?'#0a1430':'#8a8783');
        }
      }
      const id=style+4*Number(night);
      if(!textures.has(id))textures.set(id,facade(style,night));
      g.drawImage(textures.get(id),0,0,384,64*floors,x1,y1,x2-x1,y2-y1);
      rect(x1-1,y1-2,x2-x1+2,3,night?'#73c7ef':'#d4cec8');
      rect(x1,y1,x2-x1,y2-y1,night?'rgba(12,24,62,'+clamp(z/260)+')':'rgba(247,248,249,'+clamp(z/250)+')');
    }
    // Nearest sidewalks and vehicles are projected separately from the
    // distant masonry, so the street falls away rapidly at the first stop.
    if(eye<25&&exit===0){
      for(const sign of [-1,1]){
        const z=sign===1?19:34,scale=zoom/z;
        const car=X(sign*2.11,z),base=Y(-2.9,z),paint=sign===1?'#b4bec9':'#d7a066';
        rect(car-scale*1.19,base-.07*scale,scale*2.2,scale*.19,'#211c1944');
        rect(car-scale*.85,base-.86*scale,1.7*scale,.69*scale,paint);
        poly('#495769',car-.77*scale,base-.86*scale,car+.77*scale,base-.86*scale,
          car+.62*scale,base-1.46*scale,car-.62*scale,base-1.46*scale);
        rect(car-scale*.66,base-scale*1.48,scale*1.32,.089*scale,paint);
        for(const side of [-1,1]){
          rect(car+side*.69*scale-.137*scale,base-.24*scale,.274*scale,scale*.24,'#22262b');
          rect(car+side*.60*scale-.181*scale,base-.71*scale,.37*scale,.133*scale,sign===1?'#fff7c9':'#f05652');
        }
        rect(car-.26*scale,base-.52*scale,.52*scale,scale*.149,'#eee7c7');
        for(let j=2;j>=0;j--){
          const depth=12+j*15,k=zoom/depth;
          const post=X(sign*4.12,depth),foot=Y(-2.9,depth),top=Y(2.93,depth);
          line(post,foot,post,top,.119*k,night?'#374d6d':'#83868c');
          rect(post,top,-sign*1.33*k,.103*k,night?'#446488':'#83868c');
          rect(post-sign*.85*k,top,-sign*.81*k,.195*k,night?'#f5f1bb':'#c4c8c3');
          const tree=X(sign*4.72,depth+1.5),ground=Y(-2.9,depth+1.5);
          rect(tree-.44*k,ground-.34*k,.88*k,.34*k,night?'#182947':'#939492');
          rect(tree-.058*k,ground-2.51*k,.116*k,2.32*k,night?'#192030':'#594b37');
          for(let n=0;n<3;n++){
            const shift=.24*k*(n-1);
            g.fillStyle=night?'#173840':['#476640','#658e4e','#80a062'][n];
            g.beginPath();g.ellipse(tree+shift,ground-2.8*k-.17*k*n,.54*k,.87*k,shift*.005,0,Math.PI*2);g.fill();
          }
        }
      }
    }
    if(!night&&f.roofTime>0)rect(0,0,w,h,'rgba(8,28,83,'+.63*smooth(f.roofTime/1.2)+')');
    if(f.roofTime>=0){
      // Observation deck, sweeping light cones and successive fireworks.
      const horizon=Y(45,13);
      rect(0,horizon,w,h,gradient(horizon,h*.45,'#677b94','#182337'));
      for(let i=-6;i<=6;i++){
        const post=X(i*1.76,13);
        rect(post,Y(45.92,13),2,horizon-Y(45.92,13),'#f6c569');
      }
      rect(0,Y(45.92,13),w,3,'#ffe8ad');
      for(let j=0;j<4;j++){
        const x=w*(j*.224+.16),target=x+w*.32*Math.sin(f.roofTime*1.59+j*3.72);
        poly(gradient(0,h,'#86baff0e','#addcff44','#ffffffbb'),x,horizon,target-w*.078,0,target+w*.078,0);
        const glow=g.createRadialGradient(x,horizon,0,x,horizon,w*.11);
        glow.addColorStop(0,'#ffffff');glow.addColorStop(.12,'#769ffe80');glow.addColorStop(1,'#87aaf900');
        rect(x-w*.11,horizon-w*.11,w*.22,w*.22,glow);
      }

      for(let j=0;j<6;j++){
        const p=(f.roofTime+j*.43)%2.5;
        const px=w*(.19+.135*j),py=h*(.22+.13*Math.sin(17*j));
        g.globalAlpha=1-smooth(p/1.9);
        for(let i=0;i<55;i++){
          const u=i*2.4,r=h*(1-Math.exp(-2*p))*(.115+.078*Math.sin(i*193));
          const dx=Math.cos(u)*r,dy=Math.sin(u)*r;
          line(px+dx,py+dy+p*p*h*.064,px+dx*.9,py+dy*.9+p*p*h*.064,2,['#ffcf69','#f8fbff','#73e6ff'][j%3]);
        }
      }
      g.globalAlpha=1;
      const gap=smooth((f.roofTime-.1)/1.15);
      const steel=gradient(0,h,'#607291','#b6c9db','#5e6c80','#232e43');
      for(const s of [-1,1]){
        const x=w*.5+s*gap*w*.5;
        rect(x,0,s*w*.5,h,steel);rect(x,0,s*4,h,'#ffe47e');
      }
    }
    if(exit>.16)return;
    const fit=Math.max(.19,Math.min(1.56,a/1.7778));
    for(let j=-1;j<=2;j++){
      const deck=(Math.floor(f.floor)-1+j)*4.5-.5;
      const py=Y(deck,3.33),height=zoom*.25/3.33;
      for(const s of [-1,1]){
        const start=X(s*1.4*fit,3.59),end=X(s*4*fit,3.59);
        const p=Y(deck,3.59),q=Y(deck+3.06,3.59);
        line(start,p,end,q,height*.71,night?'#192540':'#999b9d');
        line(start,p,end,q,height*.42,night?'#6396b8':'#e1e1df');
      }
      rect(0,py-height/2,w,height,night?gradient(py-height/2,height,'#67dafe','#1c385c','#070e1a'):gradient(py-height/2,height,'#ffffff','#ccccca','#777982'));
    }
    rect(0,0,w,h,gradient(0,h,night?'#16264e55':'#ffffff55','#ffffff0b','#8ea7bc19'));
    if(v>.08&&!f.reduced){
      g.globalAlpha=.49*v;
      for(let i=0;i<20;i++){
        const x=(.5+(i%2?.39:-.39)+.13*Math.sin(i*28.45))*w;
        const p=(t*(fall?-1:1)*5+i*.1731)%1;
        const r=((p+1)%1)*h;
        rect(x,r,w*.003,h*(i%4+1)*.092,'#ffffffa2');
      }
      g.globalAlpha=1;
    }
    const cap=Y(y+2.79,2.48);
    if(cap>0){
      rect(0,0,w,cap,night?'#162133':'#929396');
      for(let i=-9;i<=9;i++){
        const l=X((i-.385)*.315*fit,2.48),b=zoom*.241*fit/2.48;
        rect(l,cap-h*.076,b,h*.055,night?'#68dfff':'#fff');
        rect(l,cap-h*.021,b,h*.021,night?'#364f74':'#cacbcd');
      }
    }
    const rail=night?'#18c9ff':'#ffad10',highlight=night?'#b5f5ff':'#ffd360';
    const ry=Y(y+1.61-(a<.9?.19:.32)*2.445-1.32*smooth((f.roofTime-.29)/.79),2.3);
    const width=zoom*3.06*fit/2.3,rx=cx-width/2,bh=zoom*.66*Math.max(.51,Math.min(.98,fit))/2.3;
    for(const s of [-1,1]){
      const xp=X(s*1.72*fit,2.48),b=zoom*.158*fit/2.48;
      const metal=g.createLinearGradient(xp-b/2,0,xp+b/2,0);
      metal.addColorStop(0,night?'#192940':'#86878a');metal.addColorStop(.27,night?'#60bdef':'#fff');metal.addColorStop(1,night?'#081327':'#9f9fa1');
      rect(xp-b/2,0,b,h,metal);
      line(cx+s*width/2,ry,cx+s*width,ry+h*.25,bh*.15,rail);
    }
    const span=width/6;
    for(let j=0;j<=6;j++){
      const x=rx+j*span;
      rect(x-span*.04,ry,span*.08,j%6?bh:h,rail);
      if(j===6)break;
      line(x,ry,x+span,ry+bh,span*.066,rail);
      line(x,ry+bh,x+span,ry,span*.066,rail);
      rect(x+span*.423,ry+bh*.44,span*.154,bh*.12,rail);
    }
    rect(rx,ry+bh,width,bh*.098,rail);
    rect(rx,ry,width,bh*.13,gradient(ry,bh*.13,highlight,rail,rail,night?'#0c7189':'#ba7704'));
    if(fall)rect(0,0,w,h,'rgba(255,26,4,'+.42*(1-smooth((f.progress-.8)/.2))+')');
    if(fall&&f.duration>.5&&!f.reduced&&f.progress>.72){
      for(let i=0;i<48;i++){
        const s=i%2?-1:1,u=(t*2.9+i*.3975)%1;
        const x=cx+s*zoom*fit*(.62+.22*u*Math.sin(i*52));
        const y=h*(.65-u*.39*(1+Math.cos(i*47))+u*u*.34);
        line(x,y,x-s*Math.sin(i*52)*.007*w,y+.016*h,1.8,i%3?'#ffec84':'#fff9e4');
      }
    }
  }
  return {draw,dispose(){textures.clear();}};
}
