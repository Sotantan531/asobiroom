import {cap} from './clubs.js';
const white='#f0eee6',sole='#162943',purple='#143560',belt='#263049';
const baseInk='#066cbe';
const skin=['#d78151','#e5996d','#a65e42','#d08f60','#ecad77'];
const shoe='#181f35';
const curve=(x,a=0,b=1)=>{const k=cap((x-a)/(b-a),0,1);return k*k*(3-2*k);};

function identity(T,group){
  const match=new T.Color(baseInk),next=new T.Color(),list=[];
  group.traverse(m=>{
    if(!m.isMesh)return;
    const col=m.geometry.attributes.color;
    if(!col)return;
    const index=[];
    for(let j=0;j<col.count;j++)if(Math.abs(col.getX(j)-match.r)+Math.abs(col.getY(j)-match.g)+Math.abs(col.getZ(j)-match.b)<.0001)index.push(j);
    if(index.length)list.push({col,index});
  });
  let current=baseInk;
  return value=>{
    if(current===value)return;
    current=value;next.set(value);
    for(const {col,index} of list){
      for(const i of index)col.setXYZ(i,next.r,next.g,next.b);
      col.needsUpdate=true;
    }
  };
}
export function player(T,kit,root,isPitcher){
  const {batch,disc,box,cone,stone}=kit;
  const rig=new T.Group();root.add(rig);
  const tone=skin[isPitcher?3:1],ink=baseInk;
  const spine=batch(rig,0,1,0,()=>{
    cone(white,0,.292,0,.257,.206,.508,16);
    cone(white,0,.566,0,.225,.257,.047,16);
    cone(white,0,.595,0,.159,.225,.028,16);
    for(const i of [-1,1])stone(ink,i*.244,.48,0,.27,.265,.283);
    cone(ink,0,.605,0,.142,.157,.037,12);
    cone(tone,0,.615,0,.144,.114,.086,12);
    disc(white,0,.018,0,.213,.18,12);
    disc(belt,0,.06,0,.218,.082,12);
    box('#b39367',0,.066,.217,.068,.05,.014);
    box(ink,0,.333,.239,.019,.49,.016,0,0,.104);
    for(let k=-2;k<=2;k++)if(k){
      const t=k*.08,offset=Math.sqrt(.232*.232-t*t);
      box('#a7bfd5',t,.318,-offset,.007,.449,.01,0,0,-.124);
      box('#a7bfd5',t,.32,offset,.007,.448,.008,0,0,.124);
    }
    for(let i=0;i<3;i++)stone('#e9edec',0,.229+i*.123,.239+i*.012,.028,.029,.02);
    stone(ink,.106,.435,.221,.13,.119,.034);
    box('#ffd56d',.112,.43,.238,.073,.018,.013);
    for(const q of [-1,1]){
      const x=isPitcher?.015:q*.073;
      box(ink,x,.36,-.238,.058,.229,.035,0,-.06,.122);
      box(ink,x-.023,.463,-.244,.083,.039,.039);
    }
  });
  const head=batch(spine,0,.814,0,()=>{
    cone(tone,0,-.02,0,.259,.236,.292,20);
    cone(tone,0,-.19,.013,.235,.167,.063,20);
    box('#8b4a39',0,-.144,.232,.079,.018,.029,0,0,.1);
    stone(tone,0,-.103,.226,.075,.071,.076);
    for(const i of [-1,1]){
      stone(tone,i*.239,-.062,-.023,.094,.15,.116);
      box('#382422',.109*i,.033,.222,.156,.034,.026,i*.59,i*.089);
      stone('#fffce7',i*.104,-.037,.221,.115,.119,.033,i*.37);
      stone('#27202c',i*.104,-.033,.231,.058,.091,.029,i*.37);
      stone('#fffce7',i*.097,-.009,.248,.024,.025,.018);
      box('#8b574b',i*.128,-.101,.201,.087,.022,.019,i*.54);
    }
    for(let i=0;i<13;i++){
      const a=i*.259+1.591;
      stone('#332536',Math.sin(a)*.219,.009,Math.cos(a)*.217,.12,.227,.127);
    }
    cone(ink,0,.143,0,.262,.303,.15,18);
    cone(ink,0,.237,0,.182,.265,.087,18);
    cone(ink,0,.287,0,.073,.192,.04,18);
    disc(white,0,.317,0,.041,.02,10);
    box(ink,0,.073,.284,.434,.061,.281,0,0,.086);
    box(white,0,.054,.442,.4,.013,.033,0,0,.08);
    for(const i of [-1,1]){
      box(white,.029*i,.166,.283,.029,.12,.019,0,i*.38,-.202);
      if(!isPitcher&&i===1)stone(ink,.267,-.022,0,.125,.292,.221);
    }
  });
  const limb=(r,c1,c2,split=.65)=>batch(rig,0,0,0,()=>{
    cone(c1,0,split*.5,0,r,r*1.16,split,9);
    cone(c2,0,(1+split)*.5,0,r*.79,r,1-split,9);
  });
  const limbs=[-1,1].map(i=>({
    knee:batch(rig,0,0,0,()=>stone(white,0,0,0,.247,.251,.247)),
    elbow:batch(rig,0,0,0,()=>stone(ink,0,0,0,.229,.221,.235)),
    sign:i,
    upper:limb(.096,ink,ink),
    lower:limb(.086,tone,ink,.697),
    thigh:limb(.112,white,white),
    shin:limb(.097,white,ink,.33),
    foot:batch(rig,0,0,0,()=>{
      box(shoe,0,.068,.049,.157,.111,.252);
      box(sole,0,.023,.089,.178,.033,.344);
      box(ink,0,.081,.196,.181,.083,.146);
      box(white,0,.132,.126,.124,.019,.037);
    }),
    palm:batch(rig,0,0,0,()=>{
      if(isPitcher&&i===1){
        stone('#ad6036',0,0,.051,.318,.332,.274);
        for(let j=0;j<4;j++)box('#63321e',.066*j-.1,.06,.12,.019,.179,.066,0,.176*j-.24);
      }else stone(isPitcher?tone:white,0,0,0,.165,.162,.179);
    })
  }));
  const bat=isPitcher?null:batch(rig,0,0,0,()=>{
    disc('#382b37',0,-.121,0,.038,.027,12);
    disc('#463438',0,.019,0,.018,.267,12);
    cone('#d99853',0,.277,0,.035,.018,.265,12);
    cone('#ffcb77',0,.594,0,.044,.035,.383,14);
    disc('#763e2d',0,.77,0,.046,.04,14);
    disc('#f4d49f',0,.795,0,.043,.012,14);
  });
  const recolor=identity(T,rig);
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const up=v(0,1,0);
  const temp=v(),wrist=v(),target=v(),axis=v(),knee=v(),toe=v(),hip=v(),elbow=v(),shoulder=v();
  const rest=[v(),v()];
  function point(group,start,end){
    group.position.copy(start);temp.subVectors(end,start);
    group.scale.y=temp.length();
    group.quaternion.setFromUnitVectors(up,temp.normalize());
  }
  function pose(phase,contact=true,poster=false){
    const q=cap(phase,0,1);
    // phase .42 is the release and 1 is contact. The follow-through is 1..1.5.
    const lift=curve(q,.02,.223)-curve(q,.223,.408);
    const throwP=curve(q,.226,.58);
    const swing=curve(phase,.83,1.19);
    const shift=curve(phase,.67,1.02);
    const arc=Math.sin(swing*Math.PI);
    const load=curve(q,.21,.71)-shift;
    const pitch=isPitcher;
    const tilt=pitch?.23-.4*lift+.5*throwP:.139+.088*shift;
    const yaw=pitch?.19-lift*.89+.48*throwP:1.56+.76*load-1.1*swing;
    spine.rotation.set(tilt,yaw,pitch?-.076:.085*load,'YXZ');
    spine.position.set(pitch?-.1*lift:.068*arc,pitch?.926+.094*lift-.134*throwP:.868+.047*load-.033*shift,
      pitch?.484*throwP:.146*load-.145*shift);
    head.rotation.set(-.044-tilt,(pitch?0:2.88)-yaw-(pitch?0:curve(phase,.8,1.252)*.4),.042);
    if(poster)head.rotation.y=-.004-yaw+1.21;
    if(!pitch){
      wrist.set(.343+.108*arc,1.453-.383*arc-.071*load,.292-.691*swing);
      axis.set(-.329+1.46*arc,.913-1.104*arc,.371-.87*swing).normalize();
      if(poster){
        wrist.set(.401,1.345,.191);
        axis.set(-.424,.809,.43).normalize();
      }
      if(!contact)wrist.y+=.247*arc;
      bat.position.copy(wrist);bat.quaternion.setFromUnitVectors(up,axis);
      for(let j=0;j<2;j++)rest[j].copy(wrist).addScaledVector(axis,(j-.5)*.089);
    }else{
      const wind=curve(phase,.2,.413),throwEnd=curve(phase,.42,.643);
      rest[0].set(-.173-.427*wind+.57*throwEnd,1.36+.46*wind-.94*throwEnd,.334-.847*lift+.369*wind+.348*throwEnd);
      rest[1].set(.114+.31*lift,1.4+.09*lift-.188*wind,.399+.38*lift-.123*throwEnd);
    }
    for(let j=0;j<2;j++){
      const {sign:i,foot,upper,lower,thigh,shin,palm}=limbs[j];
      const forward=pitch?.83*throwP:0;
      if(pitch)toe.set(i*.204,i>0?.514*lift:0,i>0?forward+.11:-.303);
      else toe.set(.03,i>0?.129*load:0,-i*(.438+.114*shift));
      foot.position.copy(toe);foot.rotation.y=(pitch?0:1.55)-i*.37;
      hip.set(i*.108,-.042,0).applyQuaternion(spine.quaternion).add(spine.position);
      knee.lerpVectors(toe,hip,.52);
      knee.x+=(pitch?i*.096:.168);
      knee.y+=(pitch&&i>0?.23*lift:.013);
      knee.z+=(pitch?.213:-i*.097);
      limbs[j].knee.position.copy(knee);
      point(thigh,hip,knee);point(shin,knee,toe);
      shoulder.set(i*.196,.496,0).applyQuaternion(spine.quaternion).add(spine.position);
      target.copy(rest[j]);palm.position.copy(target);
      elbow.lerpVectors(target,shoulder,.52);
      const bend=Math.sqrt(Math.max(.003,.1275-.25*target.distanceToSquared(shoulder)));
      elbow.y-=bend*(pitch?.66:.88);elbow.z-=(pitch?.143:-i*bend*.64);
      elbow.x+=pitch?i*.137:-bend*.387;
      limbs[j].elbow.position.copy(elbow);
      point(upper,shoulder,elbow);point(lower,elbow,target);
    }
    return rest[0];
  }
  return {rig,pose,recolor};
}
export function outfielder(T,kit,root,i){
  const {batch,stone,disc,box,cone}=kit;
  const ink=baseInk;
  const figure=batch(root,0,0,0,()=>{
    for(const sign of [-1,1]){
      box(sole,.193*sign,.076,.055,.167,.121,.29);
      box(ink,.169*sign,.305,.025,.14,.446,.16,0,.104*sign);
      box(white,.139*sign,.669,.076,.18,.42,.22,0,.119*sign,.29);
      box(ink,.323*sign,1.12,.221,.158,.51,.174,0,.31*sign,-.386);
    }
    cone(white,0,1.13,.113,.264,.23,.58,10,0,0,.164);
    disc(ink,0,.93,.091,.246,.074);
    stone(skin[i%5],0,1.548,.172,.555,.556,.529);
    cone(ink,0,1.746,.185,.138,.29,.257,10);
    box(ink,0,1.655,.36,.49,.046,.326);
    stone('#8e4b25',.462,.906,.356,.397,.39,.327);
    if(i===1)box(purple,0,1.092,.357,.563,.536,.119,0,0,.128);
  });
  return {figure,recolor:identity(T,figure)};
}
