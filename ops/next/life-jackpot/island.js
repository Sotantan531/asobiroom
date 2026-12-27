import {workshop} from './model-kit.js';
import {buildings} from './buildings.js';
import {has} from './chronicle.js';
import {nightLights} from './night.js';

const tau=Math.PI*2;
const chalk='#f9e9cc',terra='#c64933',navy='#244355',gold='#fcbe63',nut='#733f32';
const placeOf=[[-1.83,1.45,1.66],[1.07,1.23,-.35],[-2.20,2.48,-.54]];

export function island(T,scene,c,sky,ceremony=false,settings={}){
  const night=sky==='night';
  const daylight=sky==='sun';
  const root=new T.Group();
  scene.add(root);
  const lit=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,flatShading:true});
  const lamp=new T.MeshBasicMaterial({vertexColors:true});
  const k=workshop(T,root,lit,lamp);
  const {batch,place,box,disc,stone,cone}=k;
  const {home,tower,pine,blossom,person,cat,tram,ferry}=buildings(k,night);
  const [bond,craft,publicWorks]=c.light;
  const surface=night?'#116488':daylight?'#1facc0':'#378db0';
  const beacon=publicWorks>=4||ceremony;
  const welcome=!!c.preview;
  const trees=sky==='sunset'?2:0;
  const glow=night?'!#ffe396':'#ffedb7';
  const changes=[];
  function ground(){
    disc(navy,0,-.512,0,4.37,.205,72);
    disc('#c28242',0,-.392,0,4.393,.077,72);
    disc('#235670',0,-.234,0,4.322,.26,72);
    disc('#8ee5de',0,-.101,0,4.392,.041,72);
    disc(surface,0,-.049,0,4.36,.091,72);
    disc('#86debe',0,.007,-.21,3.669,.019,42);
    cone('#f4cb86',0,.13,-.21,3.262,3.534,.258,42);
    disc('#8cb75b',0,.284,-.21,3.227,.087,42);
    // The bluff sits behind the rail line. Houses are placed on its lower side.
    cone('#b78c65',-2.16,.68,-.553,1.12,1.296,.826,20);
    disc('#b2cd67',-2.16,1.115,-.553,1.125,.085,20);
    for(let i=0;i<14;i++){
      const a=.16+i*.245;
      const x=-2.16+1.11*Math.sin(a),z=-.553+.989*Math.cos(a);
      stone(i%2?'#bd885d':'#ba997c',x,.66,z,.48,.8+(i%3)*.094,.44,a);
    }
    for(let i=0;i<8;i++){
      box(i%2?'#eee1c4':'#e2caad',-2.18,.462+i*.088,.851-i*.127,.46,.198,.167);
    }
    for(let i=0;i<22;i++){
      const a=.71+i*.19;
      if(a>4.1&&a<4.44)continue;
      stone(['#746655','#93968b','#bd9c78'][i%3],
        Math.sin(a)*3.48,.061,-.21+Math.cos(a)*3.46,.28+.072*(i%3),.19+.063*(i%3),.34,a);
    }
    for(let i=0;i<23;i++){
      const a=i*2.39996;
      const x=3.98*Math.sin(a),z=3.98*Math.cos(a);
      box(i%3?'#a2ecea':'#64cbd2',x,.018,z,.115+(i%4)*.056,.011,.029,a);
    }
  }
  function track(){
    box('#947965',0,.345,.91,5.82,.047,.52);
    for(let i=-15;i<=15;i++)box('#76563d',i*.187,.379,.91,.067,.03,.383);
    box('#d1bd9a',0,.406,.91,5.83,.045,.04);
    for(const z of [.77,1.05])box(navy,0,.408,z,5.86,.034,.046);
    box('#dbc197',.212,.335,-.896,.549,.035,2.86);
    box('#dec598',.848,.36,.311,3.943,.033,.527);
    for(let i=-5;i<=5;i++)box('#fff2db',.184,.426,.91+i*.087,.477,.015,.04);
    // Two docks with brass-topped mooring posts.
    for(const [x,n] of [[-.65,10],[.46,8]]){
      for(let j=0;j<n;j++)box(j%2?'#c38558':'#d29662',x,.34,1.953+j*.184,.626,.085,.178);
      for(const dx of [-.288,.288]){
        for(const j of [4,n-1]){
          disc('#614738',x+dx,.215,1.953+j*.184,.055,.626,8);
          disc(chalk,x+dx,.523,1.953+j*.184,.061,.099,8);
        }
      }
    }
    for(const x of [-2.5,-1.55,-.58,.52,1.53,2.53]){
      disc('#5e5240',x,.686,.497,.017,.72,8);
      disc(navy,x,1.037,.497,.069,.049,8);
      disc(glow,x,1.103,.497,.06,.12,8);
      cone('#35455a',x,1.195,.497,.009,.109,.076,8);
    }
  }
  function architecture(){
    place(-2.16,1.15,-.553,.25,1,()=>tower(beacon?6:publicWorks));
    const parts=c.estate==='house'?2:1;
    if(c.estate!=='sold'){
      place(-1.61,.334,1.694,.48,.84,()=>home(chalk,'#cf443d',parts,c.estate==='shop'));
      if(c.estate==='house'||welcome)place(-2.14,.34,1.353,.48,.54,()=>home('#f7c676','#874d48',1));
    }else place(-1.69,.33,1.742,0,.84,()=>blossom(1));
    const tall=craft>=7?2:1;
    place(1.083,.352,-.415,0,1.09,()=>home('#f2be70','#257578',tall,!!c.studio||welcome));
    place(2.133,.34,-.331,-.168,.78,()=>home(chalk,terra,craft>=12?2:1));
    if(c.studio==='文庫'||craft>=4||welcome)
      place(-.573,.335,-.29,0,.88,()=>home('#f8eacc','#42557a',2,true));
    if(bond>=4||welcome)place(1.35,.327,1.692,-.77,.813,()=>home('#efbd8d','#993c40',1,true));
    if(publicWorks>=6||welcome)place(.80,.355,-1.672,.11,.844,()=>home('#e6dbc2','#34435f',2));
    for(const [i,[x,z]] of [[-2.65,1.11],[-2.4,1.6],[-1.25,-2.322],[-.74,-1.663],[2.65,-.378],[2.473,-1.226],[1.54,2.01],[2.08,1.54]].entries())
      place(x,.335,z,i*.58,.7+(i%3)*.15,()=>pine(1,trees));
    for(const [i,[x,z]] of [[-.85,1.644],[-.218,-1.62],[.17,-2.54],[2.794,.35],[-.19,2.18]].entries())
      place(x,.332,z,i*.89,.79+(i%3)*.08,()=>blossom(i%2||trees));
    if(bond>=6||welcome){
      for(let i=0;i<17;i++)stone(i%2?'#e96470':gold,-1.633+Math.sin(i*.35)*.607,.396,1.818+Math.cos(i*.35)*.571,.151,.192,.135);
    }
    const n=Math.min(5,1+Math.floor(bond/4)+Number(has(c,'child')));
    for(let i=0;i<n;i++)place(-.642+i*.181,.377,2.076+i*.037,-.342+i*.31,i===n-1&&has(c,'child')?.65:.95,
      ()=>person([terra,'#246c9c',gold,'#388b6a','#ed92a7'][i],nut,i===0));
    if(c.cat)place(-.84,.414,2.274,.17,1.2,cat);
    if(c.capsule===0||welcome){
      disc('#ab3926',-.36,.61,1.667,.102,.5,12);
      disc('#de4933',-.36,.86,1.667,.124,.06);
      box(chalk,-.36,.742,1.769,.121,.054,.012);
    }else if(c.capsule===1){
      place(-1.34,1.13,-.76,.66,1,()=>{
        for(const d of [-1,1])box(nut,.08*d,.183,0,.033,.412,.047,0,.444*d);
        disc(navy,0,.426,0,.062,.464,9,0,-1.117);
        disc(gold,.204,.529,0,.09,.094,9,0,-1.117);
      });
    }else if(c.capsule===2){
      place(-.98,.344,.09,.174,.71,()=>{
        box('#925830',0,.182,0,.54,.366,.31);
        for(let i=-1;i<=1;i++)stone('#fdf8d4',i*.159,.403,0,.162,.114,.131);
        disc(nut,0,.528,-.11,.025,1,8);
        cone('#ea6443',0,.91,-.11,.021,.46,.217,10);
      });
    }
    place(1.109,.373,.303,-.7,.82,()=>person('#6f4365','#352e34'));
    if(publicWorks>=5||welcome){
      for(let i=0;i<15;i++){
        const x=-2.45+i*.35,y=1.04+Math.abs(i%7-3)*.034;
        disc(i%2?glow:'!#e45c3d',x,y,.536,.052,.133,8);
      }
    }
    if(publicWorks>=8||welcome)clock();
  }
  function clock(){
    place(-.677,.346,-2.372,0,.88,()=>{
      box('#f1cf8f',0,.862,0,.536,1.742,.53);
      box('#9b4e39',0,1.637,0,.636,.434,.625);
      cone('#13546b',0,2.111,0,0,.58,.669,4,Math.PI/4);
      disc(chalk,0,1.653,.333,.188,.063,20,0,0,Math.PI/2);
      box(navy,0,1.685,.375,.02,.124,.018);
      box(navy,.041,1.656,.378,.106,.019,.012);
      for(let i=0;i<3;i++)box('#34526c',0,.449+i*.335,.271,.129,.199,.022);
    });
  }
  batch(null,0,0,0,()=>{ground();track();architecture();});
  const boat=batch(null,1.376,.096,3.062,ferry);
  const engine=batch(null,0,.479,.91,tram);
  let sail=null;
  if(c.rotor||welcome){
    batch(null,-1.391,1.034,-1.483,()=>{
      cone(chalk,0,.68,0,.128,.251,1.55,16);
      cone(terra,0,1.546,0,0,.216,.286,10);
    });
    sail=batch(null,-1.391,2.407,-1.192,()=>{
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2;
        box(chalk,-Math.sin(a)*.346,Math.cos(a)*.346,0,.132,.589,.034,0,a);
        box('#bd743a',-Math.sin(a)*.296,Math.cos(a)*.296,.024,.032,.62,.025,0,a);
      }
      stone(terra,0,0,.049,.193,.187,.186);
    });
  }
  let wheel=null;
  if(publicWorks>=9||has(c,'festival')||welcome){
    batch(null,1.82,.324,-1.681,()=>{
      for(const d of [-1,1])box('#53607a',d*.242,.586,0,.105,1.359,.138,0,d*.431);
    });
    wheel=batch(null,1.82,1.586,-1.587,()=>{
      const n=12;
      for(let i=0;i<n;i++){
        const a=i*tau/n,x=-Math.sin(a),y=Math.cos(a);
        box(chalk,x*.486,y*.486,0,.034,.967,.046,0,a);
        box('#ae4135',x*.879,y*.879,.02,.506,.058,.076,0,a);
        stone([terra,gold,'#2e9474','#6d77b0'][i%4],x*.914,y*.914,.117,.232,.27,.246);
        stone(glow,x*.914,y*.914,.216,.111,.14,.115);
      }
      stone(gold,0,0,.1,.346,.336,.283);
    });
  }
  let rays;
  if(beacon){
    const beam=new T.Mesh(new T.ConeGeometry(.398,3.64,18,1,true),new T.MeshBasicMaterial({
      color:0xffdc8a,transparent:true,opacity:night?.21:.089,depthWrite:false,blending:T.AdditiveBlending}));
    beam.rotation.x=-Math.PI/2;
    beam.position.z=1.82;
    rays=new T.Group();
    rays.position.set(-2.16,3.628,-.553);
    rays.add(beam);
    root.add(rays);
  }
  if(ceremony||c.sky){
    const lights=new T.BufferGeometry(),pos=new Float32Array(120*3);
    const cloud=new T.Points(lights,new T.PointsMaterial({color:0xffdd83,size:1.37,transparent:true,
      opacity:.92,depthWrite:false,blending:T.AdditiveBlending}));
    lights.setAttribute('position',new T.BufferAttribute(pos,3));
    cloud.frustumCulled=false;
    root.add(cloud);
    changes.push(t=>{
      for(let i=0;i<120;i++){
        const a=i*2.399963,r=1.05+2.43*((i*433)%101)/101;
        const u=(t*.121+i*.195)%1;
        pos[3*i]=Math.cos(a+u*.21)*r;
        pos[3*i+1]=.76+2.872*u;
        pos[3*i+2]=Math.sin(a+u*.21)*r;
      }
      lights.attributes.position.needsUpdate=true;
    });
  }
  if(night&&(has(c,'festival')||has(c,'beacon'))){
    changes.push(nightLights(T,root,settings.quality!==1,settings.calm||settings.still||settings.dim));
  }
  k.clear();
  function move(t){
    boat.rotation.y=-.26;
    boat.rotation.x=.037*Math.sin(t*2);
    boat.position.y=.067+.031*Math.cos(t*2);
    boat.position.x=1.594+.138*Math.sin(t*.37);
    engine.position.x=2.109*Math.sin(t*.437+.62);
    if(sail)sail.rotation.z=t*.712+.426;
    if(wheel)wheel.rotation.z=-t*.149+.15;
    if(rays)rays.rotation.y=1.91-t*.467;
    for(const animate of changes)animate(t);
  }
  move(0);
  return {
    root,move,
    anchors:placeOf.map(row=>new T.Vector3(...row)),
    dispose(){
      root.removeFromParent();
      const styles=new Set([lit,lamp]);
      root.traverse(obj=>{
        obj.geometry?.dispose();
        if(obj.material)styles.add(obj.material);
      });
      for(const style of styles)style.dispose();
    }
  };
}
