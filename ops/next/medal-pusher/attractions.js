import {casting,canopy,pony,ivory,brass,ruby,coral,ocean,teal,blue,navy,plum} from './casting.js';

const tau=Math.PI*2,xWheel=-1.61,yWheel=4.533,zWheel=-4.31;
const xHorse=1.6,yHorse=3.735,zHorse=-4.25;
const spinX=[Math.PI/2,0,0],spinZ=[0,0,Math.PI/2];
export const train=t=>Math.sin(t*.56)*1.72;
export const wave=t=>Math.sin(t*2.47)*.61;
export const wheel=t=>t*.36;
export const carousel=t=>t*1.24;
const tint=[0xffd678,0xfcc782,0xc6faff,0xfefae2];
export function attractions(T,scene){
  const body=new T.Object3D();
  let enamel,lights;
  const builds=[],lanterns=[];
  function part(geo,x=0,y=0,z=0,n=0,mat=enamel){
    const m=n?new T.InstancedMesh(geo,mat,n):new T.Mesh(geo,mat);
    if(n){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)}
    m.position.set(x,y,z);scene.add(m);return m;
  }
  function mount(m,i,x,y,z,a=0,b=0,c=0){
    body.position.set(x,y,z);body.rotation.set(a,b,c);body.updateMatrix();m.setMatrixAt(i,body.matrix);
    if(i===m.count-1)m.instanceMatrix.needsUpdate=true;
  }
  function build(start){
    const from=scene.children.length,animate=start();
    builds.push({animate,parts:scene.children.slice(from)});
  }
  function bulbs(){
    lanterns.length=0;
    for(const s of [-1,1])for(let i=0;i<22;i++)lanterns.push([s*3.275,1.43,3.215-i*.326]);
    const m=part(new T.SphereGeometry(.052,8,5),0,0,0,lanterns.length,lights);
    lanterns.forEach((p,j)=>mount(m,j,...p));
    const c=new T.Color();let step=-1;
    return (t,level)=>{
      const n=Math.floor(4*t)+level*1e5;
      if(step===n)return;
      step=n;
      for(let i=0;i<lanterns.length;i++){
        const k=(i+n)%4;
        c.setHex(level===7?0xffd54d:level>=6?[blue,coral,0xe38dff,ivory][k]:tint[k]);
        if(k===2)c.multiplyScalar(.42);
        m.setColorAt(i,c);
      }
      m.instanceColor.needsUpdate=true;
    };
  }
  function railway(){
    const y=-.565,z=3.814;
    part(casting(T,({block,round,bulb})=>{
      block(navy,0,-.094,0,5.14,.049,.224);
      for(let i=-20;i<=20;i++)block(plum,i*.12,-.059,0,.045,.029,.23);
      for(const side of [-1,1]){
        block(brass,0,-.038,side*.081,5.11,.024,.024);
        round(brass,side*2.48,.008,0,.032,.12,10);
        bulb(ruby,side*2.48,.072,0,.052);
      }
    }),0,y,z);
    const unit=part(casting(T,({block,round,bulb})=>{
      for(let i=0;i<=2;i++){
        const x=(i-1)*.39,col=[teal,ruby,ocean][i];
        block(navy,x,.057,0,.376,.034,.191);
        if(i!==2){
          block(col,x,.104,0,.348,.079,.158);
          block(blue,x,.172,0,.339,.08,.134);
          for(let k=-2;k<=2;k++)block(brass,x+k*.082,.171,0,.013,.088,.161);
          block(col,x,.221,0,.355,.024,.183);
          block(brass,x,.236,0,.315,.009,.142);
        }else{
          block(col,x-.095,.144,0,.132,.135,.164);
          block(blue,x-.094,.165,0,.094,.058,.169);
          block(brass,x-.095,.228,0,.162,.028,.191);
          round(col,x+.063,.127,0,.067,.193,16,spinZ);
          round(brass,x+.141,.127,0,.072,.027,16,spinZ);
          round(navy,x+.098,.207,0,.024,.08,12,null,.041);
          bulb(ivory,x+.164,.132,0,.039);
        }
        if(i<2)block(brass,x+.195,.057,0,.049,.02,.041);
      }
    }),0,y,z);
    const wheels=part(casting(T,({round,block})=>{
      round(navy,0,0,0,.046,.029,14,spinX);
      round(brass,0,0,0,.036,.034,14,spinX);
      for(const s of [-1,1])block(ruby,0,0,s*.019,.047,.014,.01);
    }),0,y,z,12);
    return t=>{
      const d=train(t);unit.position.x=d;
      let n=0;
      for(let i=-1;i<=1;i++)for(const s of [-1,1])for(const a of [-1,1])
        mount(wheels,n++,d+i*.39+s*.105,.02,a*.081,0,0,-d/.046);
    };
  }
  function ferris(){
    const x=xWheel,y=yWheel,z=zWheel,r=.521;
    part(casting(T,({round,block,tube,bulb})=>{
      block(navy,0,-.894,0,1.29,.26,.6);
      block(ruby,0,-.808,0,1.33,.12,.625);
      block(brass,0,-.744,0,1.34,.035,.636);
      for(const side of [-1,1]){
        for(const b of [-1,1])tube(teal,[side*.334,-.722,b*.206],[0,0,b*.164],.042);
        round(brass,0,0,side*.182,.076,.086,14,spinX);
        bulb(ivory,0,0,side*.226,.049);
      }
    }),x,y,z);
    const turn=part(casting(T,({ring,round,bulb,tube})=>{
      for(const s of [-1,1]){
        ring(ruby,0,0,.095*s,r,.023,48);
        ring(brass,0,0,.095*s,r-.079,.013);
        round(brass,0,0,s*.092,.122,.046,16,spinX);
      }
      for(let i=0;i<8;i++){
        const a=i*tau/8,dx=r*Math.sin(a),dy=r*Math.cos(a);
        round(brass,dx,dy,0,.022,.261,8,spinX);
        for(const s of [-1,1]){
          tube(blue,[0,0,s*.093],[dx,dy,s*.093],.015);
          bulb(ivory,dx,dy,s*.13,.026);
        }
      }
    }),x,y,z);
    const gondola=part(casting(T,({round,block,tube})=>{
      round(0xf3f3f3,0,-.142,0,.068,.073,8,null,.093);
      round(ivory,0,-.114,0,.096,.016,8);
      round(0xfff7fe,0,-.046,0,.103,.033,8,null,.047);
      block(brass,0,-.021,0,.024,.031,.028);
      for(const s of [-1,1])for(const a of [-1,1])
        tube(ivory,[s*.066,-.114,a*.04],[s*.065,-.057,a*.04],.007,5);
    }),x,y,z,8);
    const c=new T.Color();
    for(let i=0;i<8;i++)gondola.setColorAt(i,c.setHex([coral,blue,0xffc53c,0xe67fde][i%4]));
    return t=>{
      const az=turn.rotation.z=wheel(t);
      for(let i=0;i<8;i++){
        const a=i*tau/8-az;
        mount(gondola,i,r*Math.sin(a),r*Math.cos(a),0,0,0,.042*Math.sin(t*3.2+i*4));
      }
    };
  }
  function merry(){
    const x=xHorse,y=yHorse,z=zHorse;
    part(casting(T,({block,round,ring})=>{
      block(navy,0,-.139,0,1.211,.29,.694);
      round(brass,0,-.072,0,.573,.06,32);
      round(teal,0,-.026,0,.567,.056,32);
      ring(brass,0,.01,0,.529,.019,32,true);
    }),x,y,z);
    const crown=part(canopy(T),x,y,z);
    const floor=part(casting(T,({strap,round,ring})=>{
      round(ruby,0,.067,0,.512,.089,40);
      strap(ivory,.065,.506,24,.048,.043);
      ring(brass,0,.111,0,.508,.016,40,true);
      round(teal,0,.396,0,.148,.58,20);
      strap(brass,.383,.137,10,.03,.512);
      for(const h of [.125,.211,.574,.666])round(brass,0,h,0,.169,.035);
      for(let i=0;i<4;i++)round(brass,.361*Math.sin(tau*i/4),.386,.361*Math.cos(tau*i/4),.014,.574,10);
    }),x,y,z);
    const steeds=part(pony(T),x,y,z,4);
    return t=>{
      const theta=crown.rotation.y=floor.rotation.y=carousel(t);
      for(let i=0;i<4;i++){
        const a=theta+tau*i/4;
        mount(steeds,i,.361*Math.sin(a),.355+.077*Math.sin(t*3.42+i*Math.PI),
          .361*Math.cos(a),0,a,-.052*Math.cos(t*3.42+i*Math.PI));
      }
    };
  }
  function moon(){
    const x=0,y=5.039,z=-4.236;
    part(casting(T,({round,bulb,tube})=>{
      for(const s of [-1,1]){
        tube(ocean,[s*.661,-1.41,-.182],[0,0,-.111],.043);
        tube(brass,[s*.704,-1.413,-.181],[0,0,-.16],.015);
        bulb(teal,s*.451,-.956,-.185,.062);
      }
      round(brass,0,0,0,.092,.343,16,spinX);
      bulb(ivory,0,0,.166,.075);
    }),x,y,z);
    const crescent=part(casting(T,({cut,frieze,tube,bulb,round})=>{
      const arc=new T.Shape();
      arc.moveTo(-.394,-.219);
      arc.bezierCurveTo(-.337,-.698,.337,-.698,.394,-.219);
      arc.bezierCurveTo(.173,-.484,-.173,-.484,-.394,-.219);
      frieze(brass,arc,0,.155,.018);
      cut(ruby,[[-.281,-.363],[0,-.458],[.281,-.363],[.193,-.466],[0,-.516],[-.193,-.466]],.09,.016,.005);
      for(const s of [-1,1]){
        tube(ivory,[0,0,0],[s*.315,-.342,0],.015);
        bulb(ivory,s*.39,-.218,0,.039);
      }
      const path=[];
      for(let j=0;j<10;j++){
        const a=j*tau/10,r=j%2?.05:.119;
        path.push([Math.sin(a)*r,Math.cos(a)*r-.224]);
      }
      cut(coral,path,0,.071);
      tube(brass,[0,0,0],[0,-.224,0],.009);
      round(teal,0,-.222,.043,.027,.021,12,spinX);
    }),x,y,z);
    return t=>crescent.rotation.z=wave(t);
  }
  function festival(){
    const marks=[];
    part(casting(T,({tube,bulb,block})=>{
      for(const s of [-1,1]){
        const x=s*2.61;
        tube(brass,[x,3.53,-4.49],[x,4.71,-4.49],.026);
        bulb(brass,x,4.71,-4.49,.061);
        let prev;
        for(let i=0;i<=25;i++){
          const u=i/25;
          const point=[x*(1-u),4.71+.33*u-.47*Math.sin(u*Math.PI),-4.56];
          marks.push(point);
          if(prev)tube(plum,prev,point,.012,5);
          prev=point;
        }
        block(teal,s*1.6,3.548,-3.922,1.311,.052,.056);
      }
    }));
    const lamps=part(new T.SphereGeometry(.046,7,5),0,0,0,marks.length,lights);
    marks.forEach((p,i)=>mount(lamps,i,...p));
    const c=new T.Color();let step=-1;
    return (t,level)=>{
      const j=Math.floor(t*7)+level*1e5;if(step===j)return;
      for(let i=0;i<marks.length;i++){
        const tone=(i+j)%4;
        lamps.setColorAt(i,c.setHex(level===7?[brass,ivory,brass,0xfff299][tone]:[blue,coral,ivory,0xffad5b][tone]));
      }
      lamps.instanceColor.needsUpdate=true;
      step=j;
    };
  }
  function gold(){
    part(casting(T,({ring,cut,bulb})=>{
      for(const s of [-1,1]){
        ring(brass,s*2.603,4.732,-4.41,.225,.019,24);
        const path=[];
        for(let j=0;j<10;j++){
          const a=j*tau/10,r=j%2?.072:.182;
          path.push([s*2.603+Math.sin(a)*r,Math.cos(a)*r+4.73]);
        }
        cut(brass,path,-4.416,.081);
        bulb(ivory,s*2.603,4.73,-4.331,.048);
      }
    }));
  }
  const levels=[bulbs,railway,ferris,merry,moon,festival,gold];
  return (time,level)=>{
    if(level&&!enamel){
      enamel=new T.MeshStandardMaterial({vertexColors:true,metalness:.4,roughness:.29});
      lights=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
    }
    while(builds.length<level)build(levels[builds.length]);
    for(let j=0;j<builds.length;j++){
      const {parts,animate}=builds[j];
      for(const p of parts)p.visible=j<level;
      if(j<level)animate?.(time,level);
    }
  };
}
