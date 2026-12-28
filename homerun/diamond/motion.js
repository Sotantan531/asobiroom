// Right handed pitcher faces +Z. A right handed batter faces +X, looking
// towards -Z. Units are metres and seconds relative to release / contact.
import {sampleKeys,barrel} from './mechanics.js?v=stadium1228a';
import {releasePhase,releasePoint} from './mound.js?v=stadium1228a';
const PI=Math.PI;
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const ease=(a,b,t)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k)};
const mix=(a,b,u)=>a+(b-a)*u;
const rubber=-18.44;

// Load over the pivot foot, ride the slope, then brace over the front leg.
// Hip and chest yaw are independent; the shoulders stay closed into foot strike.
const drive=[
  // time, lateral, hips above field, distance forward, hip yaw, chest yaw, flex, side bend
  [-1,    0,1.175,.051,-.36,-.29,.113, .01],
  [-.79,-.027,1.175,.031,-.48,-.39,.108,0],
  [-.615,-.119,1.211,.015,-1.13,-.99,.065,-.02],
  [-.48,-.135,1.194,.049,-1.43,-1.42,.109,-.04],
  [-.37,-.115,1.124,.176,-1.39,-1.49,.135,-.06],
  [-.248,-.081,1.011,.443,-1.184,-1.418,.108,-.077],
  [-.142,-.062,.879,.749,-.791,-1.294,.035,-.04],
  [-.094,-.048,.877,.887,-.347,-1.006,-.033,-.018],
  [-.046,-.04,.919,.969,.14,-.435,.103,-.096],
  [0,-.038,.962,1.052,.53,.213,.475,-.174],
  [.059,-.075,.993,1.242,.86,.841,.873,-.229],
  [.138,-.037,1.035,1.434,1.17,1.386,1.006,-.19],
  [.232,.02,1.056,1.492,1.226,1.361,.82,-.131],
  [.39,.014,.984,1.42,.572,.45,.48,-.073],
  [.55,-.027,.982,1.376,.19,.117,.34,-.038],
  [.81,-.046,1.003,1.317,-.037,0,.28,.002],
];
const front=[
  [-1,.154,.38,.282,.14,0],[-.773,.154,.38,.282,.14,0],
  [-.609,.069,.82,.185,-.55,.55],[-.492,-.077,1.063,.171,-1.01,.68],
  [-.391,-.089,.941,.312,-1.13,.616],[-.273,-.045,.614,.682,-.964,.43],
  [-.173,.03,.408,1.249,-.525,.063],[-.119,.069,.281,1.54,-.211,-.045],
  [-.098,.069,.276,1.54,-.211,0],[.82,.069,.276,1.54,-.211,0],
];
const rear=[
  [-1,-.147,.408,.015,-1.46,0],[-.36,-.147,.408,.015,-1.46,0],
  [-.234,-.135,.427,.03,-1.408,.111],[-.146,-.12,.51,.146,-.951,.77],
  [-.097,-.111,.524,.37,-.636,1.089],[0,-.156,.479,.497,-.422,1.232],
  [.094,-.244,.817,.598,-.351,1.17],[.19,-.377,1.159,.856,-.512,.972],
  [.302,-.538,.808,1.32,-.54,.493],[.433,-.507,.253,1.696,-.18,0],
  [.62,-.507,.253,1.696,-.18,0],
];
const glove=[
  [-1,.027,1.517,.374],[-.704,-.218,1.647,.374],[-.48,-.429,1.615,.258],
  [-.35,-.442,1.495,.452],[-.244,-.365,1.494,.972],[-.155,-.146,1.45,1.425],
  [-.099,-.026,1.465,1.515],[-.048,.178,1.453,1.42],[.04,.31,1.254,1.352],
  [.159,.36,1.106,1.658],[.35,.305,1.205,1.648],[.66,.094,1.169,1.797],
];
const arm=[
  [-1,-.083,1.514,.342],[-.704,-.274,1.646,.291],[-.48,-.377,1.603,.153],
  [-.35,-.471,1.308,-.078],[-.244,-.377,1.195,-.298],
  [-.162,-.403,1.469,.021],[-.113,-.437,1.686,.339],[-.079,-.486,1.774,.556],
  [-.051,-.549,1.828,.938],[-.028,-.583,1.986,1.24],[-.012,-.508,1.96,1.49],
  [0,releasePoint.x,releasePoint.y,releasePoint.z-rubber],
  [.014,-.273,1.773,1.956],[.032,-.051,1.538,2.063],[.084,.239,1.01,2.085],[.173,.318,.823,1.993],
  [.273,.235,.923,1.62],[.42,-.313,1.04,1.658],[.624,-.204,1.129,1.734],
];

// Share the same two-link rig with the catcher. The shirt follows the
// shoulders at the collar but counter-rotates to meet the hips at the belt.
function bindWaist(trunk){
  const mesh=trunk.children[0],g=mesh.geometry;
  const {position,normal}=g.attributes;
  const bind=position.array.slice(),norm=normal.array.slice();
  const below=[];
  for(let j=0;j<position.count;j++){
    const h=bind[j*3+1];
    if(h<.41)below.push([j*3,1-ease(.063,.41,h)]);
  }
  const inverse=trunk.matrix.clone(),q=trunk.quaternion.clone();
  const dynamic=35048; // THREE.DynamicDrawUsage
  position.setUsage(dynamic);normal.setUsage(dynamic);
  return ()=>{
    inverse.makeRotationFromQuaternion(q.copy(trunk.quaternion).invert());
    const m=inverse.elements;
    for(const [k,w] of below){
      for(const a of [0,1]){
        const source=a?norm:bind,out=a?normal.array:position.array;
        const x=source[k],y=source[k+1],z=source[k+2];
        out[k]=mix(x,m[0]*x+m[4]*y+m[8]*z,w);
        out[k+1]=mix(y,m[1]*x+m[5]*y+m[9]*z,w);
        out[k+2]=mix(z,m[2]*x+m[6]*y+m[10]*z,w);
      }
    }
    position.needsUpdate=true;normal.needsUpdate=true;
  };
}
export function train({V,bat,ball,pitcher,pitcherRig,pitcherGlove,batter,hitterRig,
    poseArm,poseLeg,axisY,fx,trailGrip,trailHead,SWEET_OFFSET}){
  const pitchWaist=bindWaist(pitcher.userData.trunk);
  const hitWaist=bindWaist(batter.userData.trunk);
  function body(root,x,y,z,hips,chest,flex,roll,look,eyes,twist){
    const {trunk,head}=root.userData;
    root.position.set(x,y-.762,z);root.rotation.y=hips;
    trunk.rotation.set(flex,chest-hips,roll,'ZYX');
    // Attach the head to the moving collar; keep the gaze on the pitch.
    head.position.set(0,.653,.012).applyQuaternion(trunk.quaternion).add(trunk.position);
    head.rotation.set(eyes,look-hips,roll*.18,'YXZ');
    root.updateMatrix();root.matrixWorld.copy(root.matrix);
    trunk.updateMatrix();twist();
    return trunk.matrixWorld.multiplyMatrices(root.matrix,trunk.matrix);
  }
  function leg(root,limb,sign,ankle,pole,yaw,pitch){
    const hip=V(sign*.103,.762,0).applyMatrix4(root.matrix);
    poseLeg(limb,hip,ankle,pole,yaw);
    limb.shoe.rotateX(pitch);
  }
  function updatePitcher(pitch,clock,state){
    const active=pitch&&['windup','pitch','flight','replay','returning'].includes(state);
    const dt=active?clock-pitch.start-releasePhase*pitch.duration:-1;
    const t=clamp(dt,-1,.81);
    const [x,height,z,yaw,chest,flex,roll]=sampleKeys(drive,t);
    const breath=state==='waiting'?.006*Math.sin(3.2*clock):0;
    const y=height+breath;
    // Forward flex is in the direction of home, not the rotating chest.
    const upper=body(pitcher,x,y,z+rubber,yaw,chest,flex*Math.cos(yaw),
      roll+flex*Math.sin(yaw),.04*Math.sin(yaw),.022+flex*.207,pitchWaist);
    const shoulder=(s)=>V(.224*s,.529,0).applyMatrix4(upper);
    const [gx,gy,gz]=sampleKeys(glove,t);
    const [ax,ay,az]=sampleKeys(arm,t);
    const a=shoulder(-1),b=shoulder(1);
    const cock=ease(-.29,-.124,t)*(1-ease(-.034,.078,t));
    const wrist=V(ax,ay+breath,az+rubber),mitt=V(gx,gy+breath,gz+rubber);
    wrist.sub(a).clampLength(0,.718).add(a);
    mitt.sub(b).clampLength(0,.711).add(b);
    poseArm(pitcherRig.limbs[0],a,wrist,V(x-.79,y+.13+cock*.404,rubber+z-.255+cock*.6+.76*ease(.002,.067,t)));
    poseArm(pitcherRig.limbs[1],b,mitt,V(x+.619,y+.024,rubber+z-.175));
    pitcherGlove.position.copy(mitt);
    const tuck=ease(-.125,.018,t)*(1-ease(.193,.552,t));
    pitcherGlove.rotation.set(-.331+.47*tuck,chest-.904*tuck,-.38+.78*tuck);
    pitcherRig.limbs[0].hand.rotateX(.935*ease(-.045,.047,t)*(1-ease(.119,.313,t)));
    for(let i=0;i<2;i++){
      const [lx,ly,lz,footYaw,ankle]=sampleKeys(i?front:rear,t);
      const lift=ease(-.81,-.55,t)*(1-ease(-.48,-.213,t));
      const pole=i?V(.372-.697*lift,y-.35,rubber+z+.812):V(-.703,y-.344,rubber+z+.321);
      leg(pitcher,pitcherRig.legs[i],i?1:-1,V(lx,ly,rubber+lz),pole,footYaw,ankle);
    }
    ball.scale.setScalar(active?.59+.41*ease(0,.086,dt):1);
    if(active&&dt<=0&&(state==='windup'||state==='pitch')){
      ball.visible=true;ball.position.copy(wrist);
    }
  }
  function updateBatter(spot,elapsed,hand,portrait=false,until=null,idle=0){
    const t=clamp(elapsed,0,.34),through=ease(0,.07,t);
    // Check swings and takes settle over both feet as the camera returns.
    const recover=t>0||until==null?0:ease(-.195,-.625,until);
    const stride=until==null?0:ease(.65,.142,until)*(1-recover);
    const plant=Math.max(stride,through),lift=Math.sin(PI*plant)*(recover>0?.177:1);
    const wind=until==null?.22:(.22+.78*ease(1.09,.45,until))*(1-ease(.34,.028,until))+.22*recover;
    const load=wind*(1-through);
    const open=until==null?0:ease(.215,.069,until)*(1-recover);
    const transfer=plant*(.232+.768*ease(.37,.085,until??1));
    const hit=ease(0,.069,t)*(1-ease(.084,.24,t));
    const finish=ease(.075,.322,t);
    const low=clamp((1.086-spot.y)/.65),high=clamp((spot.y-1.127)/.65);
    const outside=clamp((spot.x*hand-.044)*1.36,-.42,.93);
    const hips=hand*(1.59-.28*load+.496*open+1.02*ease(-.016,.114,t)-.127*finish);
    const torso=hand*(1.57-.525*load+.093*open+1.861*ease(.011,.161,t)+.189*finish);
    const reach=clamp((spot.x*hand-.19)*1.45);
    const chase=clamp((Math.abs(spot.y-1.03)-.42)*3.1);
    const extension=(.144*chase+.059)*clamp(reach+.248*chase)*hit;
    const x=hand*(-.998+.05*transfer+outside*.244*hit+.038*finish+extension);
    const y=.888-.056*lift-.019*load-.054*plant+.036*finish+idle*.007+
      hit*(.087*high-.179*low)-extension*.47;
    const z=.123+.094*load-.105*transfer-.062*through+.021*finish;
    const lean=(portrait?.069:.157)+.067*load+(.19*low+.15*outside)*hit;
    const headYaw=portrait?PI-hand*.16:PI-hand*(.333*(1-plant)+.144*load)+hand*finish*.32;
    const upper=body(batter,x,y,z,hips,torso,lean,hand*((portrait?.048:-.034)-.084*load+(.104+.51*reach)*hit+.07*finish),
      headYaw,portrait?.027:.086+(.108+.147*low)*plant-.288*finish,hitWaist);
    const grip0=V(hand*(-.67-.094*load+.067*plant),1.355+.092*load-.033*plant+.018*idle,.363+.139*load-.075*plant+.015*idle);
    const tilt=clamp((spot.y-1.183)*.813,-.748,.58)+high*reach*.107;
    const face=clamp((spot.delta||0)*3.85,-.34,.34);
    const axisHit=V(hand*Math.cos(tilt)*Math.cos(face),Math.sin(tilt),Math.cos(tilt)*Math.sin(face));
    const gripHit=V(spot.x,spot.y,0).addScaledVector(axisHit,-SWEET_OFFSET);
    const end=V(hand*(-.997-.177*finish),1.57+.069*high-.096*low,-.489);
    const {grip,axis}=barrel(V,hand,t,load,tilt,grip0,gripHit,end,spot.cfg?.head??32,face);
    // Rotate the shoulder girdle around the rib cage on an outside reach.
    // The wrists stay together even on a full-extension chase off the plate.
    const pivot=ease(.005,.14,t),around=ease(.075,.17,t);
    const drag=extension*clamp(high*1.35)*reach;
    const shoulders=[-1,1].map(s=>V(hand*s*.226,.532,0).applyMatrix4(upper));
    for(let pass=0;pass<2;pass++)for(let i=0;i<2;i++){
      const v=grip.clone().addScaledVector(axis,i?-.055:.039).sub(shoulders[i]);
      const d=v.length();
      if(d>.712){
        const shift=pass===0?Math.min(.084,(d-.712)*.9):0;
        shoulders[i].addScaledVector(v,shift/d);
        grip.addScaledVector(v,-Math.max(0,d-shift-.723)/d);
      }
    }
    bat.position.copy(grip);bat.quaternion.setFromUnitVectors(axisY,axis);
    if(!portrait&&t>0&&t<.251)fx.batTrail(trailGrip.copy(grip).addScaledVector(axis,-.065),
      trailHead.copy(grip).addScaledVector(axis,.845),true);
    for(let i=0;i<2;i++){
      const side=(i?1:-1)*hand,arm=hitterRig.limbs[i];
      const shoulder=shoulders[i];
      const wrist=grip.clone().addScaledVector(axis,i?-.055:.039);
      const pole=shoulder.clone().add(i?
        V(hand*(.047-.471*around),-.317-.178*around,-.316-.068*through):
        V(hand*(-.255+.44*around),-.08-.388*through,.439-.593*around));
      poseArm(arm,shoulder,wrist,pole);
      arm.hand.quaternion.copy(bat.quaternion);
      arm.hand.rotateY((hand<0?PI:0)+(i?-.51:.38)*hand);
      const foot=i?V(-hand*(.934-.059*plant),.141+.155*lift,-.194-.254*plant):
        V(-hand*(1.004-.042*pivot-.665*drag),.141+.089*pivot+.232*drag,.456+.06*pivot-.46*drag);
      const poleLeg=V(hand*(-.486-.31*i*lift),y-.354,i?-.408+.28*lift:.229-.278*pivot);
      leg(batter,hitterRig.legs[i],side,foot,poleLeg,hand*(PI/2+(i?.199+.271*plant:1.09*pivot)),i?.27*lift:.459*pivot+1.414*drag);
    }
  }
  return {updatePitcher,updateBatter};
}
