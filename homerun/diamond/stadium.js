// Metres from the game's home-plate origin, with centre field along -Z.
// u runs down the foul line, v out into foul ground. The backstop is
// tangent to both baselines' 60-foot offsets. Each side closes at its pole.
import {randomFor} from './mound.js?v=stadium1228a';
const depth=60*.3048,diag=Math.SQRT1_2;
const slate=0x172d40,shadow=0x101f29,rail=0x95abaf,cap=0x21384a;
const colors=[0x286393,0xe57751,0x386761,0xf6eee0,0xc9994f,0x456381,0xafc6dc];
export const along=(side,u,v)=>[side*(u+v)*diag,(v-u)*diag];
function section(a,b,kind,side,spread=0){
  const [x,z]=a,[X,Z]=b;
  return {x:(x+X)*.5,z:(z+Z)*.5,yaw:Math.atan2(z-Z,X-x),length:Math.hypot(x-X,z-Z),kind,side,spread};
}
export function seatingPlan(dim){
  const plan=[],n=9,arc=i=>[(depth*Math.sin(i*Math.PI/(2*n))),(depth*Math.cos(i*Math.PI/(2*n)))];
  for(let k=0;k<n;k++){
    plan.push(section(arc(k-n/2),arc(k+1-n/2),'home',0,Math.tan(Math.PI/(4*n))));
  }
  for(const s of [-1,1]){
    const pole=s<0?dim.left:dim.right;
    const points=[[0,depth],[12,depth],[36,depth],[40,depth],[pole,0]];
    for(let j=0;j<4;j++){
      const [a,b]=points.slice(j,j+2).map(([u,v])=>along(s,u,v));
      plan.push(section(s>0?a:b,s>0?b:a,['circle','bench','link','line'][j],s));
    }
  }
  return plan;
}

// Only the structures behind the lines are replaced. The fair fence and
// spectator seats in home-run territory keep their analytic collision model.
export function infieldBowl(T,Batch,G,v,dim,collision,sign,paint){
  const random=randomFor(57,28),finish=new T.MeshLambertMaterial({vertexColors:true});
  // Keep repeated row details as instance matrices instead of expanding
  // several thousand copies into JS vertex arrays at initial load.
  const banks=new Map(),copies=new Map(),item=new T.Object3D();
  function repeat(batch,geometry,tint,x,y,z,lean=0){
    if(!copies.has(batch))copies.set(batch,new Map());
    const meshes=copies.get(batch);
    if(!meshes.has(geometry))meshes.set(geometry,[]);
    item.position.set(x,y,z);item.rotation.x=lean;item.updateMatrix();
    meshes.get(geometry).push([item.matrix.clone().premultiply(batch.base),tint]);
  }
  const bank=name=>{
    if(!banks.has(name))banks.set(name,new Batch());
    return banks.get(name);
  };
  // Sparse black netting, mapped once. The net is behind the batter and
  // never between the batting camera and the pitch.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ink=canvas.getContext('2d');
  ink.strokeStyle='#041921';ink.lineWidth=1.25;
  for(let i=-256;i<=512;i+=32){
    ink.moveTo(i,0);ink.lineTo(i+256,256);
    ink.moveTo(i,0);ink.lineTo(i-256,256);
  }
  ink.stroke();
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  const screen=new T.MeshBasicMaterial({map,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false});
  const net=new T.Group();
  G.add(net);
  const heading=(b,k)=>b.space([k.x,0,k.z],[0,k.yaw,0]);
  const ball=new T.SphereGeometry(1,8,5);
  const head=new T.IcosahedronGeometry(.126,0).scale(.91,1.19,.941);
  const torso=new T.LatheGeometry([[.164,-.231],[.203,.148],[.106,.228]].map(([r,h])=>new T.Vector2(r,h)),6);
  const coat=new T.LatheGeometry([[.173,-.234],[.203,.069],[.216,.152],[.136,.216],[.053,.229]].map(([r,h])=>new T.Vector2(r,h)),10);
  const hat=new T.SphereGeometry(.125,9,5,0,Math.PI*2,0,Math.PI/2);
  const seat=new T.BoxGeometry(.49,.64,.119);
  const sections=seatingPlan(dim);
  const chalk=new Batch();
  for(const side of [-1,1]){
    // On-deck circles, coaches' boxes and first-base running lane.
    const [x,z]=along(side,7.6,11.6);
    chalk.add(new T.CylinderGeometry(1.71,1.71,.014,40),v.soil,[x,.007,z]);
    chalk.add(new T.RingGeometry(1.485,1.55,48),0xfff3d8,[x,.019,z],[-Math.PI/2,0,0]);
    const line=(u,t,U,V)=>paint(...along(side,u,t),...along(side,U,V),.064);
    line(25.4,4.6,31.49,4.6);
    for(const u of [25.4,31.49])line(u,4.6,u,6.1);
    if(side>0){line(13.716,.914,27.432,.914);line(13.716,0,13.716,.914)}
  }
  chalk.mesh(G,finish);

  for(const k of sections){
    const {kind,side,x,z,yaw,length,spread}=k;
    const home=kind==='home',bench=kind==='bench',line=kind==='line';
    const edge=bank(home?'home':(line?'wing':'box')+side);
    heading(edge,k);
    const box=(c,a,h,d,w,H,D)=>edge.box(c,[a,h,d],[w,H,D]);
    const solid=(h,d,width,height,thickness)=>{
      collision.addBox(x+Math.sin(yaw)*d,h,z+Math.cos(yaw)*d,width,height,thickness,yaw);
    };
    const width=d=>length+2*spread*d+.025;
    // A clay warning strip terminates at padded rails, never in fair ground.
    const track=line?1.42:2.26;
    const margin=line?track/(2*Math.tan(Math.asin(depth/length))):0;
    box(v.soil,-side*margin,-.02,-track/2,length-2*margin+.02,.042,track);
    const fence=home?1.18:line?1.74:1.08;
    if(bench){
      teamBox(T,edge,v,side,box,ball);
      solid(.51,.08,length,1.02,.16);
      solid(2.61,2.43,length,.245,5.04);
      solid(1.27,4.76,length,2.5,.2);
      sign(side===1?'HOME   /   ASOBI':'VISITOR   /   PARK',5.6,.47,
        x-.136*Math.sin(yaw),2.52,z-.136*Math.cos(yaw),yaw+Math.PI);
    }else{
      box(shadow,0,fence/2,.168,width(.33),fence,.32);
      const panels=Math.ceil(length/.97),size=length/panels;
      for(let i=0;i<panels;i++){
        const u=(i+.5)*size-length/2;
        box(v.wall,u,fence*.519,.024,size-.016,fence*.946,.115);
        box(0x0e242d,u,.129,-.039,size-.036,.044,.016);
      }
      box(cap,0,fence+.025,.084,width(.209),.116,.275);
      box(v.trim,0,fence+.064,-.06,length,.032,.022);
      solid(fence/2,.122,length,fence,.292);
    }
    if(home||kind==='circle'){
      // A quiet centre bay gives contrast to a moving baseball.
      const post=10.6;
      const panel=new T.PlaneGeometry(length,post-fence);
      const uv=panel.attributes.uv;
      for(let p=0;p<uv.count;p++)uv.setXY(p,uv.getX(p)*length/1.256,uv.getY(p)*(post-fence)/1.256);
      const mesh=new T.Mesh(panel,screen);
      mesh.position.set(x+.24*Math.sin(yaw),(post+fence)*.5,z+.24*Math.cos(yaw));
      mesh.rotation.y=yaw;net.add(mesh);
      for(let u=-length/2;u<length/2-.05;u+=6)if(!home||Math.abs(x+u)>2.4){
        box(slate,u,post/2,.29,.052,post,.052);
      }
      box(rail,0,post,.29,width(.29),.049,.052);
      if(home&&Math.abs(x)>3&&Math.abs(x)<4){
        sign(v.name,length*.92,.64,x-.079*Math.sin(yaw),.685,z-.079*Math.cos(yaw),yaw+Math.PI);
      }
    }
    // Extend the concrete around each corner, without a gap at the foul pole.
    const slope=line?Math.tan(Math.asin(depth/length)):0;
    if(line){
      // Tiered corner concourse between the foul pole and the end of the
      // radial outfield seats. The openings below it serve as entry tunnels.
      const seats=bank('wing'+side);
      const pier=side*length*.5;
      for(let j=0;j<7;j++){
        const r=1.6+j*1.935,w=Math.min(r/slope-1,Math.sqrt(26*26-r*r));
        const h=1.73+j*1.37;
        box(j%2?0x475862:0x40525d,pier+side*(w*.5-.03),h*.5,r,w,h,1.956);
        box(v.wall,pier+side*(w*.5-.03),h+.2,r-.89,w,.52,.154);
        box(rail,pier+side*(w*.5-.03),h+.74,r-.89,w,.058,.084);
        const uMid=pier+side*w*.5;
        collision.addBox(x+Math.sin(yaw)*r+Math.cos(yaw)*uMid,h*.5,
          z+Math.cos(yaw)*r-Math.sin(yaw)*uMid,w,h,1.95,yaw);
        for(let m=0;m<w-.32;m+=.67){
          const u=pier+side*(m+.323);
          repeat(seats,seat,v.seat,u,h+.41,r+.41);
          if(random()>.214){
            repeat(seats,torso,colors[Math.floor(random()*colors.length)],u,h+.708,r+.151);
            repeat(seats,head,0xd19a6a,u,h+1.05,r+.094);
          }
        }
      }
    }
    const steps=line?14:12;
    const d0=bench?4.9:.36,y0=bench?2.79:fence+.095;
    const climb=line?.535:.459;
    for(let j=0;j<steps;j++){
      const d=d0+j*.91,y=y0+j*climb;
      const w=width(d+.91)+(line?(d+.92)*slope:0);
      const mid=line?-side*(d+.91)*slope*.5:0;
      box(j%2?0x45545c:0x404f59,mid,y/2,d+.455,w,y,.923);
      box(0x67777b,mid,y-.024,d+.081,w,.047,.164);
      solid(y/2,d+.455,width(d+.91),y,.91);
      const blocks=Math.max(1,Math.round(w/11.6));
      const bay=w/blocks;
      for(let m=0;m<blocks;m++){
        const left=mid-w*.5+bay*m;
        const aisle=home?Math.abs(x)<1?0:.29:1.16;
        if(aisle>.5){
          box(rail,left+.56,y+.099,d+.749,.98,.2,.346);
          box(v.trim,left+.56,y+.197,d+.594,.96,.024,.042);
        }
        const count=Math.floor((bay-aisle)/.57);
        for(let i=0;i<count;i++){
          const a=left+aisle+(i+.5)*(bay-aisle)/count;
          const front=home&&j<4;
          if(front&&Math.abs(x+a)<1.38){
            if(Math.abs(x)<.1)box(0x293c51,a,y+.101,d+.48,.556,.202,.335);
            continue;
          }
          repeat(edge,seat,v.seat,a,y+.367,d+.748,-.113);
          if(random()<.235)continue;
          const cloth=colors[Math.floor(random()*colors.length)],height=y+.606+random()*.106;
          repeat(edge,front?coat:torso,cloth,a,height,d+.484,-.097);
          const skin=[0xd39369,0xf0bb91,0xaa6950][i%3];
          if(!front){
            repeat(edge,head,skin,a,height+.34,d+.435);
            if(random()<.31)box(slate,a,height+.425,d+.389,.228,.093,.329);
          }else{
            edge.add(ball,skin,[a,height+.338,d+.431],undefined,[.113,.149,.116]);
            edge.add(hat,i%4?cap:0x4c2e28,[a,height+.391,d+.431]);
            if(i%4)box(cap,a,height+.402,d+.309,.18,.019,.136);
            box(0x914c38,a,height+.284,d+.326,.049,.009,.013);
            for(const s of [-1,1]){
              box(0x202336,a+s*.043,height+.333,d+.327,.023,.022,.015);
              edge.add(ball,cloth,[a+s*.185,height,d+.431],[-.3,0,s*.08],[.071,.169,.071]);
              edge.add(ball,skin,[a+s*.16,height-.124,d+.325],[1.26,0,-s*.122],[.064,.172,.058]);
              box(slate,a+s*.093,y+.382,d+.312,.156,.162,.352);
              box(0x243747,a+s*.096,y+.192,d+.155,.131,.327,.162);
              box(0x858892,a+s*.096,y+.076,d+.093,.136,.108,.263);
            }
          }
        }
      }
    }
    const last=d0+steps*.91,top=y0+steps*climb;
    // Strengthen the skyline with upper boxes, cantilever brackets and
    // another bank of seats above the club level behind home.
    if(!line){
      for(let j=0;j<8;j++){
        const y=top+2.6+j*.53,d=last-.44+j*.898,w=width(d+.94);
        box(0x35465b,0,y-.353,d,w,.706,.928);
        const seats=Math.floor(w/.64);
        for(let i=1;i<seats;i++){
          const a=(i-seats*.5)*.64;
          repeat(edge,seat,v.seat,a,y+.41,d+.28);
          if(random()>.24){
            repeat(edge,torso,colors[Math.floor(random()*colors.length)],a,y+.7,d);
            repeat(edge,head,0xd9936e,a,y+1.032,d);
          }
        }
      }
      const roof=top+9.82;
      box(slate,0,top+6.142,last+6.75,width(last+7),7.25,.318);
      box(cap,0,roof,last+1.3,width(last+7.3),.514,12.1);
      box(rail,0,roof-.052,last-4.811,width(last+7.3),.26,.146);
      for(let a=-length/2+1;a<length/2;a+=3.84){
        edge.box(0x4e6672,[a,roof-.823,last+1.37],[.168,.36,11.998],[-.083,0,0]);
        box(0xfde7ad,a,roof-.52,last-4.1,1.91,.159,.308);
      }
    }
    box(slate,0,top+.751,last+.35,width(last+1),2.56,1.1);
    box(0x466677,0,top+.927,last-.222,width(last),1.319,.12);
    const posts=Math.ceil(length/3.2);
    for(let p=0;p<posts;p++)box(cap,width(last)*(p/posts-.5),top+.93,last-.319,.131,1.32,.12);
    box(slate,0,top+2.37,last-1.98,width(last+1),.497,5.76);
    box(v.trim,0,top+2.43,last-4.889,width(last-4.8),.102,.09);
    box(0xfdd9a3,0,top+2.08,last-4.489,width(last-4.47)*.92,.106,.177);
  }
  // Split by camera direction. In particular, avoid rasterizing thousands
  // of off-screen infield seats on the software path at the plate.
  const color=new T.Color(),instanced=new T.MeshLambertMaterial();
  const groups=Array.from(banks,([name,b])=>{
    const group=new T.Group();G.add(group);
    b.mesh(group,finish);
    for(const [geo,list] of copies.get(b)){
      const mesh=new T.InstancedMesh(geo,instanced,list.length);
      list.forEach(([matrix,c],i)=>{
        mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(c));
      });
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    return [name,group];
  });
  return camera=>{
    const e=camera.matrixWorld.elements;
    const half=Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect);
    const wide=half>.94||e[10]<.84||Math.abs(e[8])>.38||camera.position.z>9||camera.position.y>13;
    const sideline=half+Math.asin(Math.min(1,Math.abs(e[8])))>.704;
    const mound=e[10]<-.95&&half<.36&&camera.position.z>-36;
    const sideEye=Math.abs(e[8])>.9&&half<.36;
    net.visible=wide;
    for(const [name,obj] of groups){
      if(mound)obj.visible=name==='home';
      else if(sideEye)obj.visible=name==='home'||name==='box'+(e[8]>0?-1:1);
      else obj.visible=wide||(name.startsWith('wing')&&sideline);
    }
  };
}

function teamBox(T,b,v,side,box,ball){
  const uniform=side===1?0x175699:0xeae6d5,accent=side===1?0xffbe45:0xce543a;
  const wood=0x995f38;
  box(shadow,0,.009,2.44,24,.065,4.91);
  box(slate,0,1.26,4.79,24,2.52,.182);
  for(const s of [-1,1])box(v.wall,11.93*s,1.25,2.396,.124,2.5,4.77);
  box(0x647782,0,2.623,2.421,24,.217,5.036);
  box(v.wall,0,2.497,-.037,24,.438,.139);
  box(accent,0,2.307,-.116,24,.047,.048);
  box(cap,0,.278,.055,20.76,.562,.154);
  box(v.wall,0,1.005,.066,20.85,.129,.176);
  for(let j=-10;j<=10;j+=2)box(rail,j,.72,.05,.058,.517,.059);
  for(let j=-10;j<=10;j+=4)box(slate,j,1.376,.601,.111,2.36,.119);
  for(const d of [1.82,3.67]){
    box(wood,0,.507,d,19.87,.13,.546);
    box(wood,0,.811,d+.268,19.87,.561,.084);
    for(let j=-9;j<=9;j+=3)box(slate,j,.258,d,.108,.513,.46);
  }
  // Helmet cubbies, bats in an end rack, coolers and the dugout phone.
  for(let i=0;i<10;i++){
    const a=-8+i*1.72;
    box(0x506677,a,1.54,4.501,1.618,.591,.421);
    box(shadow,a,1.55,4.268,1.492,.474,.06);
    b.add(ball,cap,[a-.33,1.481,4.171],undefined,[.144,.141,.148]);
    b.add(ball,cap,[a+.327,1.481,4.171],undefined,[.144,.141,.148]);
  }
  const bat=new T.CylinderGeometry(.032,.015,.884,7);
  for(let i=0;i<7;i++)b.add(bat,i%2?wood:0xd7aa69,[9.021+i*.145,.49,.95],[0,0,-.077]);
  for(const x of [-9.2,-8.7]){
    b.add(new T.CylinderGeometry(.217,.215,.537,12),0xc95325,[x,.849,1.78]);
    box(0xfbead7,x,1.14,1.78,.455,.073,.455);
  }
  box(0xd0d6cd,10.69,1.4,4.6,.331,.536,.225);
  for(const x of [-7.2,-5.4,-4.49,-1.29,.79,3.21,4.79,7.1]){
    const standing=Math.abs(x)<2||x===-5.4,z=standing?.441:1.622,h=standing?1.192:.878;
    b.add(new T.CylinderGeometry(.219,.182,.608,8),uniform,[x,h,z],[-.149,0,0]);
    b.add(ball,0xc7865c,[x,h+.438,z-.072],undefined,[.104,.141,.109]);
    b.add(ball,cap,[x,h+.511,z-.071],undefined,[.115,.091,.123]);
    box(cap,x,h+.501,z-.193,.173,.033,.132);
    box(0xa84837,x,h+.391,z-.179,.044,.009,.019);
    for(const s of [-1,1]){
      b.add(ball,0x1c1824,[x+s*.038,h+.446,z-.171],undefined,[.014,.014,.016]);
      b.add(ball,uniform,[x+s*.22,h+.07,z-.101],[-.48,0,s*.12],[.091,.187,.085]);
      b.add(ball,0xc7865c,[x+s*.227,h-.053,z-.264],[1.29,0,0],[.063,.189,.063]);
      box(0xb9c1c8,x+s*.094,h-.352,z-.107,.165,.19,.402);
      box(0x9dadbd,x+s*.094,(h-.358)/2,z-.254,.161,h-.354,.178);
    }
  }
}
