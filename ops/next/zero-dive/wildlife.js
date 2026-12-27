import {group,TAU} from './mesh.js';

const white=0xfff7df,ink=0x072037,silver=0xd6e9f1;
function eyes(g,k,x,y,z,r=.066,light=white){
  for(const sign of [-1,1]){
    k.ball(g,light,x,y,sign*z,r*1.03,r,r*.7);
    k.ball(g,ink,x+.15*r,y,sign*(z+r*.51),r*.71,r*.71,r*.38);
    k.ball(g,0xffffff,x+.31*r,y+.33*r,sign*(z+r*.82),r*.22,r*.22,r*.11,'glow');
  }
}
function flipper(k,root,color,side,x,y,z,w,h){
  const pivot=group(root,x,y,z*side),flap=group(pivot);
  flap.rotation.x=side*1.32;
  const target=k.fin(flap,color,[[w*.23,0],[-w*.33,h*.64],[-w*.79,h],[-w,h*.89],[-w*.76,h*.66],[-w*.45,0]],.047);
  target.rotation.z=-.07;
  k.freeze(flap);
  return pivot;
}
function swimmer(root,body,k,s,moves){
  const {kind,color,accent}=s;
  const {hull,ball,wire,fin,spike,freeze}=k;
  const long=['cetacean','whale','shark','chimera'].includes(kind);
  const tall=['tang','banner','sunfish'].includes(kind);
  const mammal=['cetacean','whale'].includes(kind);
  const h=long?.36:tall?.72:kind==='flying'?.23:kind==='angler'?.69:kind==='barrel'?.48:.51;
  const w=long?.35:tall?.24:kind==='angler'?.61:.29;
  const forward=kind==='whale'?1.22:long?.91:1.01;
  const solid=kind==='whale'||kind==='angler';
  hull(body,color,[[-.92,0,h*.17,w*.19],[-.72,0,h*.41,w*.4],[-.46,h*.04,h*.73,w*.71],
    [-.06,h*.07,h*.98,w],[.27,h*.08,h,w],[.61,.05*h,h*(long?.76:.82),w*.84],
    [forward-.12,h*(long?.07:0),h*(solid?.78:.46),w*(solid?.81:.52)],
    [forward,h*(kind==='cetacean'?-.05:-.096),h*(solid?.68:.09),w*(solid?.6:.1)]]);
  const belly=kind==='clown'?0xff9b3a:kind==='tang'?0x78bbfd:kind==='angler'?0x966088:kind==='banner'?white:accent;
  if(kind!=='whale')ball(body,belly,.22,-.35*h,0,.656,.56*h,.797*w,'skin');
  if(kind==='cetacean'){
    ball(body,color,1,-.066,0,.33,.097,.131);
    ball(body,accent,1,-.13,0,.3,.074,.127);
    ball(body,color,.557,.125,0,.333,.212,.279);
  }
  if(kind==='whale'){
    ball(body,color,1,.055,0,.32,.342,.29);
    ball(body,accent,.73,-.274,0,.554,.081,.149);
  }
  if(kind==='barrel'){
    ball(body,0x95fff9,.59,.249,0,.55,.416,.36,'glass');
    for(const sign of [-1,1]){
      k.cyl(body,0x396146,.53,.251,.2*sign,.1,.43,.1).rotation.z=-.5;
      ball(body,accent,.655,.48,.2*sign,.109,.08,.086,'glow');
    }
  }else eyes(body,k,kind==='whale'?.28:.62,(mammal?0:.22)*h,.817*w,
    kind==='angler'?.159:kind==='chimera'?.11:long?.045:.086,kind==='chimera'?0xacfff6:white);
  if(kind==='angler'){
    ball(body,0x27133f,.916,-.16,.05,.13,.355,.478);
    const lip=k.ring(body,0xc37ab4,1.002,-.147,0,.364,.054);
    lip.rotation.y=Math.PI/2;lip.scale.x=1.29;
    for(const sign of [-1,1])for(let i=-3;i<=3;i++){
      const y=Math.sqrt(1-i*i/12)*.24;
      spike(body,white,1.038,-.14+sign*y,i*.12,.035,.19,.03).rotation.z=sign===1?Math.PI-.12:.13;
    }
    wire(body,color,[[.28,.6,0],[.27,1.23,0],[.78,1.49,0],[1.24,1.23,0],[1.28,.96,0]],.038);
    ball(body,accent,1.28,.87,0,.164,.205,.169,'glow');
    ball(body,accent,1.28,.87,0,.27,.304,.271,'glass');
  }else if(!mammal&&kind!=='barrel'){
    for(const side of [-1,1])wire(body,ink,[[forward-.2,-.072*h,w*.56*side],[forward-.1,-.115*h,.398*w*side],[forward,-.112*h,.08*w*side]],.012);
  }
  if(kind==='banner'){
    wire(body,white,[[.19,.68,0],[-.04,1.16,0],[-.63,1.39,0],[-1.2,1.1,0]],.042);
    ball(body,white,1.024,-.084,0,.205,.074,.105);
  }
  const striped=kind==='clown'||kind==='banner';
  if(striped){
    for(const [x,r,z] of [[-.592,.327,.17],[-.049,.56,.285],[.49,.48,.279]]){
      const pane=group(body,x,0,0);
      pane.rotation.z=kind==='banner'?-.22:-.09;
      ball(pane,ink,0,.05*h,0,kind==='banner'?.165:.144,2.01*h*r,z*.97);
      if(kind==='clown')ball(pane,white,.004,.05*h,0,.103,1.96*h*r,z*1.043);
    }
  }else if(kind==='tang'){
    for(const side of [-1,1]){
      const line=[[-.717,.07,.107],[-.29,.39,.184],[.21,.445,.214],[.53,.36,.202],[.74,.116,.164]];
      wire(body,ink,line.map(([x,y,z])=>[x,y,z*side]),.084);
      wire(body,ink,[[-.6,.05,.137*side],[.03,-.061,.23*side],[.24,.24,.218*side],[.17,.392,.225*side]],.102);
    }
  }else if(kind==='shark'){
    for(const side of [-1,1])for(let i=0;i<18;i++){
      const x=-.47+.189*(i%6),y=-.14+Math.floor(i/6)*.154;
      ball(body,0x4d4742,x,y,side*w*Math.sqrt(Math.max(.04,.94-(x-.1)**2-y*y/(h*h))),.039,.034,.047);
    }
  }
  if(!['barrel','sunfish','flying','angler','whale'].includes(kind)){
    fin(body,color,[[-.65,.49*h],[-.26,h*.94],[-.02,h],[-.52,h+.295],[-.48,h*.8]],.066);
  }
  if(kind==='sunfish'){
    for(const side of [-1,1]){
      const wing=group(root,-.3,side*h*.65,0);
      fin(wing,color,[[.24,0],[.025,.58*side],[-.34,1.017*side],[-.48,.91*side],[-.36,.155*side],[-.44,-.1*side]],.072);
      moves.push((t,f)=>{wing.rotation.x=side*.34*f;});
    }
  }
  for(const side of [-1,1]){
    const wing=flipper(k,root,kind==='clown'?color:accent,side,.281,-.088,w*.8,
      long?.72:kind==='flying'?1.43:.44,kind==='flying'?.96:long?.64:.35);
    moves.push((t,f)=>{wing.rotation.x=side*(.095+f*.203);});
  }
  const tail=group(root,-.793,0,0),a=long?-.68:-.225;
  hull(tail,color,[[a-.06,.025,.062,.045],[a*.6,0,.097,.069],[0,0,h*.34,w*.34]]);
  const fork=group(tail,a,0,0);
  fork.rotation.x=mammal?Math.PI/2:0;
  const fincol=kind==='clown'||kind==='whale'?color:accent;
  if(kind==='sunfish'){
    ball(fork,fincol,.012,0,0,.126,.487,.13);
  }else if(kind==='chimera'){
    wire(fork,color,[[0,0,0],[-.488,-.06,0],[-.81,.02,0]],.029);
  }else if(kind==='shark'){
    fin(fork,color,[[.1,0],[-1.03,.439],[-.956,.16],[-.389,.014],[-.55,-.179],[-.15,-.131]],.048);
  }else{
    const height=long?.49:.338;
    fin(fork,fincol,[[.075,0],[-.109,height*.51],[-.448,height],[-.332,.014],[-.448,-height],[-.109,-height*.479]],.062);
  }
  freeze(tail);
  moves.push((t,f)=>{if(mammal)tail.rotation.z=f*.38;else tail.rotation.y=f*.62;});
}
function reefLife(root,body,k,s,moves){
  const {kind,color,accent}=s;
  if(kind==='manta'){
    k.ball(body,color,0,0,0,1.16,.22,.57);
    k.ball(body,accent,.13,-.095,0,1,.151,.465);
    eyes(body,k,.813,.027,.4,.055);
    k.wire(body,color,[[-.74,0,0],[-1.44,.02,0],[-2.32,.11,.26]],.024);
    for(const sign of [-1,1]){
      const wing=group(root,0,0,sign*.32);
      const foil=k.fin(wing,color,[[1,0],[.52,1.04],[.117,2.14],[-.39,1.19],[-.93,.11],[-.98,-.13]],.12);
      foil.rotation.x=sign*Math.PI/2;
      k.wire(body,color,[[.78,0,.29*sign],[1.135,0,.31*sign],[1.32,.089,.434*sign]],.083);
      moves.push(t=>{wing.rotation.x=sign*Math.sin(t*2.62)*.549;});
    }
    return;
  }
  if(kind==='turtle'){
    k.ball(body,0x2c5c3a,-.146,.02,0,.946,.455,.68);
    k.ball(body,accent,-.146,-.18,0,.948,.246,.675);
    for(let j=-2;j<=2;j++)for(let i=-1;i<=1;i++){
      const y=Math.sqrt(Math.max(0,1-(j*.365)**2-(i*.544)**2));
      k.ball(body,(i+j)%2===0?0x558c50:0x3a744d,j*.338-.146,.445*y,i*.371,.184,.064,.209);
    }
    k.ball(body,color,.719,-.064,0,.441,.168,.165);
    k.ball(body,color,1.047,.027,0,.318,.243,.289);
    k.ball(body,accent,1.121,-.085,0,.265,.129,.233);
    eyes(body,k,1.134,.121,.231,.054);
    for(const sign of [-1,1])for(const dir of [-1,1]){
      const wing=flipper(k,root,color,sign,dir===1?.412:-.754,-.082,.408,.61,dir===1?1.075:.491);
      moves.push((t)=>{wing.rotation.x=sign*Math.sin(t*2.2+dir)*.559;wing.rotation.y=sign*Math.cos(t*2.2+dir)*.32;});
    }
    return;
  }
  if(kind==='puffer'){
    k.ball(body,color,0,.03,0,.927,.77,.72);
    k.ball(body,accent,.189,-.149,0,.821,.637,.642);
    for(let n=0;n<76;n++){
      const a=n*2.39996,h=n/38-1,r=Math.sqrt(1-h*h),x=r*Math.cos(a),z=r*Math.sin(a);
      if(x>.539)continue;
      const sp=k.spike(body,0xffe5a5,x*.927,h*.77,z*.72,.052,.261,.055);
      sp.rotation.z=-Math.atan2(x,h);sp.rotation.x=Math.asin(z);
    }
    eyes(body,k,.59,.19,.481,.154);
    k.ball(body,0xc06733,.989,0,0,.092,.047,.106);
    const fin=group(root,-.83,0,0);
    k.fin(fin,accent,[[.01,.04],[-.45,.276],[-.535,-.276],[.012,-.024]]);
    for(const i of [-1,1])k.ball(body,0xaa572b,-.163,.31,.664*i,.098,.102,.038);
    moves.push((t,f)=>{fin.rotation.y=f*.57;});
  }
}
function drifting(root,body,k,s,moves){
  const {kind,color,accent}=s,{ball,wire,fin,freeze}=k;
  const jelly=kind==='jelly',squid=kind==='squid',flap=kind==='flap';
  if(jelly){
    ball(body,color,0,.446,0,.873,.623,.875,'glass');
    ball(body,accent,0,.5,0,.557,.335,.548,'glass');
    k.ring(body,0x79fff7,0,.166,0,.742,.016,'glow').rotation.x=Math.PI/2;
    for(let i=0;i<4;i++){
      const a=i*TAU/4;
      const halo=k.ring(body,accent,.213*Math.sin(a),.674,.213*Math.cos(a),.151,.03,'glow');
      halo.rotation.x=1.37;
    }
    for(let i=0;i<15;i++){
      const a=i*TAU/15;
      wire(body,0xbdfbff,[[.026,.922,0],[.396,.879,0],[.799,.596,0],[.746,.166,0]],.009,'glow').rotation.y=a;
    }
  }else if(squid){
    ball(body,color,0,.447,0,.356,.811,.392,'frost');
    ball(body,0x4588a1,0,.414,0,.265,.618,.277);
    ball(body,color,0,-.181,0,.362,.244,.348);
    eyes(body,k,.203,-.177,.237,.129);
    for(const side of [-1,1]){
      const wing=fin(body,color,[[.017,.297],[side*.623,.717],[side*.587,.91],[0,1.27]],.046,'frost');
      wing.rotation.y=-.13;
      for(let j=0;j<7;j++)ball(body,accent,.13*Math.sin(j+.64),j*.126-.073,side*(.365-.007*j),.021,.026,.022,'glow');
    }
  }else{
    ball(body,color,-.103,.384,0,.645,flap?.587:.72,.614);
    ball(body,color,.32,.038,0,.476,.282,.521);
    eyes(body,k,.436,.112,.455,flap?.096:.139);
    for(const sign of [-1,1]){
      if(flap){
        const ear=group(root,-.131,.698,sign*.383);
        ball(ear,accent,0,.13,sign*.155,.216,.316,.133).rotation.x=sign*.824;
        moves.push((t,f)=>{ear.rotation.x=sign*f*.44;});
        ball(body,color,0,-.237,0,.938,.253,.87,'frost');
      }else{
        k.ring(body,0x8b4236,.763,-.053,0,.087,.038).rotation.y=Math.PI/2;
        for(let i=0;i<7;i++)ball(body,accent,-.566+i*.094,.412+Math.sin(i)*.122,sign*.572,.044,.045,.019);
      }
    }
  }
  // Articulated arms with a propagating phase down the proximal segments.
  for(let i=0;i<(squid?10:jelly?12:8);i++){
    const theta=i*TAU/(jelly?12:squid?10:8);
    const ray=group(root);ray.rotation.y=theta;
    const reach=flap?.5:squid?.23:jelly?.65:.395;
    const base=group(ray,reach,jelly?.205:flap?-.1:-.22,0);
    const length=(jelly?1.31-i%3*.163:flap?.68:squid?i<2?1.47:1:1.24)/3;
    let p=base;
    const segments=[];
    for(let j=0;j<3;j++){
      const w=(3.89-j)*(jelly?.0048:squid?.013:flap?.028:.038);
      const a=group(p,0,j===0?0:-length,0);
      const surface=group(a);
      ball(surface,color,0,-length*.5,0,w,.64*length,w,jelly?'glow':'skin');
      if(squid&&j===2)ball(surface,accent,0,-length,0,.045,.079,.053,'glow');
      if(!squid&&!jelly&&!flap)for(let r=1;r<=3;r++)ball(surface,accent,-w*.78,-length*r/4,0,w*.29,w*.27,w*.27);
      segments.push(a);p=a;
    }
    moves.push(t=>{
      segments.forEach((obj,j)=>{
        obj.rotation.z=(jelly?.018:squid?.096:flap?.46:j===0?.78:.375)+Math.sin(t*2.57+theta-j*.65)*(jelly?.159:squid?.171:.328);
        obj.rotation.x=Math.cos(t*1.91+theta-j*.55)*.145;
      });
    });
  }
  moves.push((t,f)=>{
    body.scale.y=1+f*.065;
    if(jelly){body.scale.x=body.scale.z=1-f*.067;}
    if(squid)root.rotation.z=-.67;
  });
}
function serpent(root,body,k,s,moves){
  const {color,accent,kind}=s;
  const dragon=kind==='dragon',horse=kind==='horse';
  const {ball,wire,fin,spike,freeze}=k;
  if(horse){
    ball(body,color,0,-.044,0,.341,.617,.241).rotation.z=-.348;
    wire(body,color,[[0,-.46,0],[-.299,0,0],[-.335,.574,0],[-.172,.854,0],[.155,.83,0]],.162);
    ball(body,color,.149,.79,0,.325,.258,.198);
    wire(body,accent,[[.34,.752,0],[.588,.704,0],[.819,.613,0]],.082);
    for(let i=0;i<4;i++){
      spike(body,color,-.41+i*.097,.833+i*.036,0,.068,.26,.062).rotation.z=.47;
      wire(body,accent,[[-.188,.303-i*.195,.188],[.012,.263-i*.193,.246],[.21,.305-i*.195,.14]],.023);
    }
    eyes(body,k,.245,.865,.161,.068);
    wire(body,color,[[-.057,-.449,0],[-.344,-.858,0],[-.116,-1.249,0],[.416,-1.236,0],[.577,-.924,0],[.296,-.838,0],[.215,-1.002,0],[.324,-1.07,0]],.093);
    const dorsal=group(root,-.298,.156,0);
    fin(dorsal,accent,[[.03,.34],[-.309,.369],[-.364,-.181],[0,-.273]]);
    moves.push(t=>{dorsal.rotation.y=Math.sin(t*17)*.5;});
    return;
  }
  body.position.x=1.24;
  ball(body,color,0,0,0,.383,.242,.219);
  ball(body,dragon?accent:silver,.27,-.076,0,.256,.128,.142);
  eyes(body,k,.135,.062,.182,.073,dragon?0xffe461:white);
  for(let i=0;i<4;i++){
    const x=-.065*i;
    wire(body,accent,[[x,.15,0],[x-.29,.555-i*.046,0],[x-.59,.457-i*.068,.083]],.022);
  }
  if(dragon){
    for(const sign of [-1,1]){
      wire(body,accent,[[.406,-.062,sign*.08],[.486,-.251,sign*.247],[.26,-.471,sign*.38],[-.21,-.429,sign*.56]],.017,'glow');
      spike(body,accent,-.25,.294,sign*.139,.047,.49,.048).rotation.z=.72;
    }
  }
  let prev=root;
  for(let i=0;i<12;i++){
    const segment=group(prev,i===0?1.122:-.244,0,0);
    const scale=.95-i*.055;
    const pivot=group(segment);
    ball(pivot,color,-.15,0,0,.237,.216*scale,.157*scale);
    if(dragon){
      k.ring(pivot,accent,-.183,0,0,.193*scale,.013).rotation.y=Math.PI/2;
      spike(pivot,accent,-.192,.197*scale,0,.058,.225*scale,.047).rotation.z=.53;
    }else{
      fin(pivot,accent,[[-.33,.127*scale],[-.382,.318*scale],[.006,.272*scale],[0,.099*scale]]);
      ball(pivot,0x4a7897,-.164,.018,scale*.145,.03,.021,.017);
    }
    if(i===11)fin(pivot,accent,[[-.15,0],[-.56,.17],[-.49,0],[-.56,-.17]],.044);
    moves.push(t=>{
      segment.rotation.z=Math.sin(t*2.88-i*.68)*.143;
      segment.rotation.y=Math.sin(t*2.51-i*.64)*.139;
    });
    prev=segment;
  }
}
function jewel(root,body,k,s,moves){
  const {color,accent}=s;
  k.stone(body,0x40dced,0,0,0,.44,.44,.42,'glow');
  k.ball(body,0xf9c1ff,0,0,0,.497,.487,.477,'glass');
  for(let i=0;i<5;i++){
    const arm=group(root);arm.rotation.z=TAU*i/5;
    const pivot=group(arm,0,.37,0);
    k.spike(pivot,color,0,.332,0,.278,.871,.189,'metal');
    k.spike(pivot,accent,0,.736,0,.086,.28,.062,'glow');
    for(let j=0;j<4;j++)k.ball(pivot,accent,0,.06+j*.134,.148-.021*j,.061-j*.009,undefined,undefined,'glow');
    k.freeze(pivot);
    moves.push(t=>{pivot.rotation.x=Math.sin(t*3+i*1.25)*.4;});
  }
  moves.push(t=>{root.rotation.z=t*.194;});
}

export function life(parent,k,s){
  const root=group(parent),body=group(root),moves=[];
  const build=['jelly','octo','squid','flap'].includes(s.kind)?drifting:
    ['puffer','manta','turtle'].includes(s.kind)?reefLife:
    ['ribbon','dragon','horse'].includes(s.kind)?serpent:s.kind==='star'?jewel:swimmer;
  build(root,body,k,s,moves);
  k.freeze(body);
  if(build===drifting||build===serpent)moves.push(k.rig(root));
  return {root,swim(t){const f=Math.sin(3.31*t);for(const move of moves)move(t,f);}};
}
