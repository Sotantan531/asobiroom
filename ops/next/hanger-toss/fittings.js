import {disposeModel} from '../../asobi-mesh.js?v=20261220';
import {venues} from './catalog.js';

function picture(T,w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}
function panorama(T,v){
  const space=v===8,storm=v===4;
  const colors=space?['#05041c','#1e2754','#ec9cc1']:storm?['#101326','#5e7499','#222941']:v===6?['#5d5382','#ffa36c','#e6b286']:['#31a9db','#f3f4c7','#58a6b5'];
  return picture(T,1024,512,(c,w,h)=>{
    let seed=321;
    const noise=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296;
    const gradient=c.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,colors[0]);gradient.addColorStop(.53,colors[1]);gradient.addColorStop(1,colors[2]);
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    if(space){
      for(let i=0;i<1300;i++){
        c.fillStyle='rgba(255,247,224,'+(.25+noise()*.72)+')';
        const r=noise()**3*2+.4;
        c.fillRect(noise()*w,noise()*h,r,r);
      }
      for(let i=0;i<2;i++){
        const x=i?746:240,y=i?228:275,r=i?30:61;
        c.save();
        const halo=c.createRadialGradient(x,y,0,x,y,r*1.38);
        halo.addColorStop(.72,'#85e4fc');halo.addColorStop(1,'#015eff00');
        c.fillStyle=halo;c.fillRect(x-r*1.5,y-r*1.5,3*r,3*r);
        c.beginPath();c.arc(x,y,r,0,6.284);c.clip();
        c.fillStyle=i?'#ffb489':'#3888cd';c.fillRect(x-r,y-r,2*r,2*r);
        for(let j=0;j<77;j++){
          c.fillStyle=i?'#bd6e5a77':'#ecfeff66';
          c.beginPath();c.ellipse(x-r+noise()*2*r,y-r+noise()*2*r,noise()*21,noise()*4,-.3,0,6.284);c.fill();
        }
        const shade=c.createLinearGradient(x-r,y-r,x+r,y+r);
        shade.addColorStop(0,'#fff6c7');shade.addColorStop(.42,'#12356300');shade.addColorStop(.76,'#09143aee');
        c.fillStyle=shade;c.fillRect(x-r,y-r,2*r,2*r);
        c.restore();
      }
    }else{
      for(let i=0;i<41;i++){
        const x=noise()*w,y=101+noise()*148,length=25+noise()*100;
        c.fillStyle=storm?'#16122836':'#ffffef40';
        for(let k=0;k<6;k++){
          c.beginPath();c.ellipse(x+noise()*length,y+noise()*6,length*(.08+noise()*.27),3+noise()*10,0,0,6.284);c.fill();
        }
      }
      if(!storm){
        c.fillStyle='#fffddf';c.beginPath();c.arc(339,210,21,0,6.284);c.fill();
      }
    }
  });
}
function signage(T,v){
  return picture(T,768,160,(c,w,h)=>{
    const [,name,ink,accent]=venues[v];
    c.fillStyle=ink;c.fillRect(0,0,w,h);
    c.lineWidth=4;c.strokeStyle=accent;c.strokeRect(6,6,w-12,h-12);
    c.fillStyle=accent;c.beginPath();c.arc(83,80,49,0,6.284);c.fill();
    c.textBaseline='middle';c.textAlign='center';
    c.fillStyle=ink;c.font='900 60px system-ui';c.fillText(String(v+1).padStart(2,'0'),83,80);
    c.fillStyle='#fffde9';c.font='900 60px system-ui';c.fillText(name,440,69,531);
    c.fillStyle=accent;c.font='700 21px system-ui';c.fillText('A S O B I   /   L A U N D R Y   T O U R',440,120);
  });
}
// A sculpted knitted shell attached at both shoulders. Vertex colours keep
// sleeves, collar and hems legible in the CPU renderer as well as WebGL.
function knit(T,Batch,shirt,style,texture){
  if(!style)return;
  const seam=new Batch(),knit=new Batch();
  const light=style===1?'#ffebac':'#a3e6dc',dark=style===1?'#dc6036':'#24677c';
  const rows=[
    [.054,.01,.012],[.094,-.009,.026],[.206,-.065,.04],[.228,-.116,.041],
    [.217,-.16,.039],[.173,-.162,.04],[.169,-.21,.036],[.167,-.272,.043],
    [.172,-.327,.042],[.176,-.391,.046],[.176,-.445,.048],[.175,-.459,.046],
  ];
  function fold(i,s,q){
    const [w,y,z]=rows[i];
    const crease=(.002+.005*i/11)*Math.sin(10*s+i*.22);
    return [s*w,y+Math.cos(s*7.8+.02*i)*.003*i/11,q*(z+.006*Math.cos(s*3.14)+crease)];
  }
  for(const q of [-1,1]){
    const points=[],uv=[],idx=[],rgb=[];
    for(let i=0;i<rows.length;i++){
      const color=new T.Color([3,6,8,10,11].includes(i)?light:dark);
      for(let j=0;j<=16;j++){
        const k=points.length/3;
        points.push(...fold(i,j/8-1,q));
        uv.push(j/16,i/11);
        rgb.push(color.r,color.g,color.b);
        if(i&&j)idx.push(...(q===1?[k-18,k-1,k,k-18,k,k-17]:[k-18,k,k-1,k-18,k-17,k]));
      }
    }
    const g=new T.BufferGeometry();
    for(const [k,a,n] of [['position',points,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    g.setIndex(idx);g.computeVertexNormals();
    knit.add(g);g.dispose();
    const collar=[[-.065,.021,q*.022],[0,-.018,q*.032],[.065,.021,q*.022]];
    seam.tube(light,collar,.008,7,12);
    for(let i=0;i<3;i++){
      seam.box(light,[.031,-.051-i*.032,q*.047],[.009,.009,.004]);
    }
    const side=rows.map((r,i)=>fold(i,q,1));
    seam.tube(dark,side,.006,6,22);
  }
  for(let q of [-1,1])for(let i=1;i<rows.length;i++){
    const [x,y,d]=rows[i],prev=rows[i-1];
    const dx=x-prev[0],dy=prev[1]-y;
    knit.box(i===11?light:dark,[q*(x+prev[0])*.5,(y+prev[1])*.5,0],
      [.009,Math.hypot(dx,dy)+.009,2*d+.006],[0,0,Math.atan2(q*dx,dy)]);
  }
  for(const [b,options] of [[knit,{map:texture,side:T.DoubleSide}],[seam,{}]]){
    const m=b.mesh(shirt,new T.MeshStandardMaterial({roughness:.89,...options}));
    m.receiveShadow=m.castShadow=true;
  }
}
export function dressStage(T,Batch,stage,scene,sim,data,tex,sun,fill,holders,keep){
  for(const o of holders)disposeModel(o,keep);
  const v=data.tour?.venue;
  scene.background.set(v===8?'#14223d':v===4?'#4d5f7c':'#f1dfc6');
  sun.color.set(v===8?'#b4f1ff':v===2?'#ffd8ff':v===4?'#b7caff':v===6?'#ffca95':'#fff0d4');
  sun.intensity=v===4?1.12:v===8?1.75:2.23;
  fill.color.set(v===2?'#e59aff':v===8?'#58d5ff':'#c5eaff');
  if(v===undefined)return;
  flooring(T,Batch,stage,data.tour);
  if([1,4,6,8].includes(v)){
    const sphere=new Batch();
    sphere.add(new T.SphereGeometry(15.8,32,18),0xffffff,[0,1,1],[0,.13,0],[-1,1,1]);
    sphere.mesh(stage,new T.MeshBasicMaterial({map:panorama(T,v),side:T.BackSide,depthWrite:false})).renderOrder=-2;
  }
  if(![1,4,6].includes(v)){
    const sign=new Batch();
    const X=v===0?-1.42:v===3||v===5?1.29:0;
    sign.add(new T.PlaneGeometry(),0xffffff,[X,v===0?2.2:v===3?1.94:2.54,data.end-.25],[0,Math.PI,0],[2.21,.46,1]);
    sign.mesh(stage,new T.MeshBasicMaterial({map:signage(T,v)}));
  }
  sim.clothes.forEach(({style},i)=>knit(T,Batch,holders[i],style,tex.cloth));
}

// A different floor at every stop. On narrow screens most of the back wall
// is out of shot, so the flooring also carries the venue's identity.
function flooring(T,Batch,stage,r){
  const v=r.venue,high=v===6,wash=v===0,club=v===2,hotel=v===3;
  const width=high?2.16:wash?2.52:club?1.34:hotel?2.66:3.25;
  const depth=high?1.63:Math.min(3.75,r.distance*.0086);
  const baseline=high?2.744:.009;
  const center=high?-2.05:-1.43+.5*depth;
  const painted=picture(T,640,768,(g,w,h)=>{
    let seed=128;
    const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
    const paper=['#60a99b','#c4865d','#493465','#994132','#3b536a','#458474','#5f6973','#505963','#35506e'][v];
    const pigment=['#afe5c3','#f3c487','#f0b0bd','#ffa25b','#79a4bc','#ffc959','#ffdf9b','#ffc453','#75e7fe'][v];
    g.fillStyle=paper;g.fillRect(0,0,w,h);
    function line(points,width,color,close=false){
      g.beginPath();g.lineJoin='round';g.lineCap='round';
      for(const [x,y] of points)g.lineTo(x,y);
      if(close)g.closePath();
      g.lineWidth=width;g.strokeStyle=color;g.stroke();
    }
    function ring(x,y,r,l,c){
      g.strokeStyle=c;g.lineWidth=l;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.stroke();
    }
    function diamond(x,y,d,h,clr){
      line([[x-d,y],[x,y-h],[x+d,y],[x,y+h]],3,clr,true);
    }
    if(wash||hotel||v===1){
      for(let i=0;i<8;i++){
        for(let j=0;j<9;j++){
          const y=66+j*82,x=40+i*80;
          if(wash){
            if((i+j)%4===1){
              ring(x,y,24,5,'#aeedc5aa');
              ring(x+25,y-18,7,3,'#f1e4beee');
              line([[x-11,y-4],[x-8,y-10],[x-1,y-13]],4,'#e8f3c6cf');
            }
          }else if(hotel){
            diamond(x,y,39,40,'#d28257');
            diamond(x,y,23,21,'#6f382a');
            diamond(x,y,8,7,'#e8a467');
          }else{
            line([[x-40,y],[x,y-32],[x+40,y]],11,i%2?'#ffeab296':'#80482666');
          }
        }
      }
      if(wash){
        for(let y of [80,h-135]){
          g.fillStyle='#fce7ab';g.fillRect(0,y,w,14);
          g.fillStyle='#1258578c';g.fillRect(0,y+24,w,25);
        }
        for(let y=1;y<h;y+=4){g.fillStyle='rgba(255,252,199,.11)';g.fillRect(0,y,w,2)}
      }
    }else if(high){
      ring(w/2,h/2,231,18,pigment);
      ring(w/2,h/2,252,4,pigment);
      g.font='900 284px Arial';g.textAlign='center';g.fillStyle=pigment;g.fillText('H',w/2,h/2+98);
      for(let i=0;i<19;i++)line([[i*38,h-22],[i*38-19,h+2]],14,'#ffb53d');
    }else if(v===4){
      for(let i=0;i<94;i++)ring(rand()*w,rand()*h,rand()*28,1.5,'#97bddb42');
      for(let i=0;i<36;i++){
        const x=rand()*w;
        line([[x,0],[x+24,320],[x-12,520],[x+24,768]],5+rand()*9,'#91b7df20');
      }
    }else if(club){
      for(let i=0;i<6;i++)ring(w/2,h/2,169+i*18,4,pigment+'8f');
      g.textAlign='center';g.fillStyle=pigment;g.font='900 89px Arial';
      g.fillText('SPIN',w*.5,h*.5+24);
    }else{
      for(let i=0;i<4;i++){
        const x=i*160;
        for(let j=0;j<4;j++){
          const y=j*192;
          line([[x+10,y+7],[x+131,y+7],[x+151,y+25],[x+151,y+169],[x+130,y+185],[x+10,y+185]],2,'#182f45',true);
          for(let q of [17,169])ring(x+25,y+q,4,2,'#d6e0e488');
        }
      }
      for(let x of [23,588]){
        for(let i=0;i<=17;i++){
          const y=44*i,level=v===7?12:0;
          line([[x,y+level],[x+16,y],[x+32,y+level]],v===7?11:4,pigment+'bf');
        }
      }
      if(v===8){
        ring(320,384,182,4,pigment);ring(320,384,159,1,pigment);
        g.textAlign='center';g.font='bold 44px Arial';g.fillStyle=pigment;g.fillText('ORBITAL',320,392);
      }
    }
    const count=wash||hotel?18000:4000;
    for(let i=0;i<count;i++){
      g.fillStyle=i%2?'#faf5e11c':'#0d363214';
      g.fillRect(rand()*w,rand()*h,3,2);
    }
    g.strokeStyle=pigment;g.lineWidth=8;g.strokeRect(5,5,w-10,h-10);
  });
  const batch=new Batch();
  batch.add(new T.PlaneGeometry(),0xffffff,[0,baseline,center],[-Math.PI*.5,0,Math.PI],[width,depth,1]);
  const rug=batch.mesh(stage,new T.MeshStandardMaterial({map:painted,roughness:v===4?.26:.91,metalness:v===4?.32:.01}));
  rug.receiveShadow=true;
}

// Bounded fabric motion around the physical shirt shell. Derive the ripple
// from the recorded weather clock and orientation so scrubbing is reversible.
export function drape(root,t,wind,tilt){
  for(const mesh of root.children){
    const pos=mesh.geometry.attributes.position;
    const reference=mesh.userData.original??=pos.array.slice();
    const response=Math.max(-1,Math.min(1,wind*.07+.75*tilt));
    if(mesh.userData.moment===t&&mesh.userData.pressure===response)continue;
    mesh.userData.moment=t;mesh.userData.pressure=response;
    if(!response&&!mesh.userData.deformed)continue;
    mesh.userData.deformed=!!response;
    for(let i=0;i<pos.count;i++){
      const x=reference[i*3],y=reference[i*3+1],z=reference[i*3+2];
      const f=Math.max(0,-y*.01-y*2.08);
      const dz=response*f*f*(.012+.004*Math.sin(7*t+18*x+8*y));
      pos.setXYZ(i,x,y+Math.abs(dz)*.25,z+dz);
    }
    pos.needsUpdate=true;
  }
}
