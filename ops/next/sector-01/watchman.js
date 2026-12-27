// The inspector is built as a hierarchy of hinged leather, copper and rubber
// parts. Heel lift, knee flex and the free arm follow distance, never FPS.
import {foundry} from './foundry.js';
import {gap} from './corridor.js';
const pi=Math.PI;
export function watchman(T,m,scene) {
  const root=new T.Group();
  scene.add(root);
  const kit=foundry(T,root,true);
  const {box,tube,ball,wire,add}=kit;
  function joint(parent,x,y,z) {
    const q=new T.Object3D();
    q.position.set(x,y,z);parent?.add(q);
    return q;
  }
  const body=joint(null,0,0,0);
  const hip=joint(body,0,1.03,0),rib=joint(hip,0,.15,0),neck=joint(rib,0,.55,.021);
  const legs=[],arms=[];
  const rust=new T.Color(0x62462e),pale=new T.Color(0x919080),cord=new T.Color(0x616059);
  const soot=new T.Color(0x273035),leather=new T.Color(0x573f2c);
  const darkGlass=new T.MeshStandardMaterial({color:0x070e12,metalness:.36,roughness:.59});
  const cap=new T.TorusGeometry(.211,.023,7,26);
  const cuff=new T.TorusGeometry(.071,.012,6,14);
  // Uneven, flared oilskin hem with radial folds and shoulder darts.
  const coat=new T.LatheGeometry([
    [.358,-.447],[.351,-.411],[.328,-.26],[.305,-.17],[.245,.041],[.24,.093],
    [.257,.25],[.319,.49],[.312,.547],[.286,.604],[.151,.669],[.096,.678]
  ].map(p=>new T.Vector2(...p)),36);
  const pos=coat.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),a=Math.atan2(x,z),y=pos.getY(i);
    const flare=.052*Math.sin(a*9+.64*y)+.023*Math.sin(a*15+y*2);
    pos.setXYZ(i,x*(1+flare),y+Math.max(0,-y)*Math.sin(6*a)*.05,z*(.72+flare));
  }
  coat.computeVertexNormals();
  add(coat,m.fabric,[0,0,.012],[1,1,1],undefined,rib,rust);
  tube(m.black,[0,.06,0],[.54,.081,.382],undefined,rib);
  box(m.brass,[0,.06,.199],[.105,.069,.016],undefined,rib);
  for(let j=0;j<6;j++) ball(m.brass,[-.041,.125+j*.075,.192+j*.009],[.023,.023,.023],undefined,rib);
  for(const s of [-1,1]) {
    wire(m.black,[[s*.179,.06,.147],[s*.193,.48,.159],[s*.194,.6,.14],[s*.19,.666,-.022],[s*.164,.58,-.17]],.028,rib);
    box(m.bronze,[s*.179,.34,.18],[.071,.09,.029],[.09,0,-s*.069],rib);
    tube(m.iron,[s*.116,.345,-.286],[.19,.576,.19],undefined,rib,pale);
    for(const y of [.058,.636]) ball(m.iron,[s*.116,y,-.286],[.188,.144,.188],undefined,rib);
    tube(m.brass,[s*.116,.754,-.286],[.062,.116,.062],undefined,rib);
    for(const y of [.157,.53]) tube(m.black,[s*.116,y,-.286],[.212,.051,.212],undefined,rib);
    const thigh=joint(hip,.128*s,-.028,0),knee=joint(thigh,0,-.459,.005),heel=joint(knee,0,-.451,.005);
    legs.push({thigh,knee,heel,s});
    ball(m.black,[0,-.212,0],[.224,.628,.238],undefined,thigh);
    tube(m.black,[0,-.256,0],[.172,.431,.181],undefined,knee);
    tube(m.iron,[0,-.109,0],[.202,.087,.206],undefined,knee,cord);
    ball(m.black,[0,-.025,.045],[.201,.198,.373],undefined,heel);
    box(m.iron,[0,-.098,.056],[.186,.042,.332],undefined,heel,cord);
    for(let j=0;j<4;j++) tube(m.black,[0,-.235+j*.04,0],[.189,.021,.19],undefined,knee);
    const arm=joint(rib,s*.282,.549,.01),elbow=joint(arm,0,-.375,0),hand=joint(elbow,0,-.374,.01);
    arms.push({arm,elbow,hand,s});
    ball(m.fabric,[0,-.156,0],[.203,.526,.234],undefined,arm,rust);
    tube(m.fabric,[0,-.19,.012],[.156,.38,.15],undefined,elbow,rust);
    tube(m.black,[0,-.316,0],[.184,.117,.174],undefined,elbow);
    add(cuff,m.brass,[0,-.345,0],[1.24,1.29,1],[pi/2,0,0],elbow);
    ball(m.black,[0,-.058,.018],[.107,.219,.142],undefined,hand);
    for (let i=0;i<4;i++) {
      const z=.079-i*.038,y=-.214+Math.abs(i-1.5)*.037;
      wire(m.black,[[.018*s,-.092,z],[.022*s,y,z],[-.023*s,y-.043,z+.028],[-.048*s,y-.059,z+.059]],.019,hand);
    }
    ball(m.black,[-s*.056,-.079,.075],[.049,.132,.058],[-.45,0,-s*.34],hand);
    wire(m.iron,[[s*.116,.735,-.277],[s*.308,.82,-.104],[s*.294,.546,.165],[s*.122,.62,.34]],.039,rib);
  }
  // Looped gauge wires, oil-stiff straps and a tarnished number plate.
  wire(m.black,[[.095,.588,.163],[.112,.051,.242],[.192,-.161,.261],[.297,-.068,.223],[.276,.167,.103]],.019,rib);
  wire(m.bronze,[[.112,.586,.165],[.154,.182,.208],[.209,-.086,.236],[.311,-.068,.173],[.282,.167,.102]],.008,rib);
  for(let i=0;i<5;i++) {
    const x=-.192+.059*i;
    box(m.black,[x,-.12,.24],[.046,.214,.038],[.072,0,x*.39],rib,soot);
    box(m.iron,[x,-.089,.262],[.041,.053,.012],undefined,rib,leather);
  }
  box(m.bronze,[-.123,.366,.231],[.153,.077,.018],[.13,.13,.071],rib);
  for (const x of [-.168,-.154,-.124,-.072]) box(m.black,[x,.366,.243],[.005,.032,.011],undefined,rib);
  for(const s of [-1,1]) {
    ball(m.iron,[s*.271,.557,.013],[.248,.229,.317],[0,0,s*.19],rib,leather);
    for(let i=0;i<3;i++) tube(m.fabric,[s*.007,.048+i*.024,.012],[.171,.014,.147],undefined,arms[s<0?0:1].elbow,soot);
  }
  // A matte hood under an old bronze respirator. Two concentric dark lenses
  // and a narrow filament move independently of the chest.
  ball(m.black,[0,.176,0],[.424,.512,.431],undefined,neck);
  ball(m.bronze,[0,.215,.014],[.449,.463,.46],undefined,neck);
  add(cap,m.brass,[0,.189,.009],[1.025,1.06,1],[pi/2,0,0],neck);
  tube(darkGlass,[0,.226,.182],[.395,.112,.403],[pi/2,0,0],neck);
  add(cap,m.iron,[0,.221,.243],[.88,.9,1],undefined,neck);
  for(let i=0;i<12;i++) {
    const a=pi*i/6;
    ball(m.brass,[.187*Math.cos(a),.221+.19*Math.sin(a),.263],[.031,.031,.024],undefined,neck);
  }
  for(const s of [-1,1]) {
    // Cracked, one-sided gauge under a black wire faceguard.
    ball(darkGlass,[s*.078,.242,.244],[.132,.114,.052],undefined,neck);
    if(s<0) {
      add(cuff,m.bronze,[s*.074,.249,.261],[.91,.89,.86],undefined,neck,leather);
      ball(m.red,[s*.077,.248,.271],[.024,.043,.019],undefined,neck);
    } else {
      for(let i=-1;i<=1;i++)wire(m.iron,[[.031,.332,.265],[.079+i*.016,.268,.281],[.074+i*.041,.228,.292],[.137,.177,.259]],.004,neck);
    }
    tube(m.bronze,[s*.17,.094,.166],[.105,.094,.107],[pi/2,s*.34,0],neck);
    for(let j=0;j<5;j++) box(m.black,[s*.17,.066+j*.014,.216],[.069,.006,.008],undefined,neck);
  }
  for(let j=-2;j<=2;j++) box(m.iron,[j*.023,.135,.266],[.011,.063,.021],undefined,neck,soot);
  for(let j=-3;j<=3;j++) {
    const y=.221+j*.044,extent=Math.sqrt(.18**2-(y-.221)**2);
    wire(m.iron,[[-extent,y,.254],[-.075,y,.284],[0,y,.297],[.075,y,.287],[extent,y,.254]],.005,neck,soot);
  }
  for (const s of [-1,1]) wire(m.bronze,[[s*.111,.417,-.066],[s*.149,.386,.109],[s*.16,.313,.24],[s*.191,.263,.233]],.015,neck);
  ball(m.bronze,[0,.411,.057],[.163,.089,.172],undefined,neck,leather);
  tube(m.black,[0,.467,.067],[.073,.083,.079],[.18,0,0],neck);
  wire(m.black,[[0,.079,.267],[0,-.064,.297],[-.21,-.189,.208],[-.36,.121,-.208]],.034,neck);
  kit.fix();
  return g=>{
    const h=g.enemy,d=gap(g.player,h);
    root.visible=g.mode!=='tour' && d<22;
    if(!root.visible) return;
    const chase=h.mode==='pursue',phase=h.walk*pi/.79,pace=Math.min(1,h.velocity/1.45);
    body.position.set(h.x,.019+Math.abs(Math.cos(phase))*.037*pace,h.z);
    body.rotation.y=pi-h.yaw;
    hip.rotation.z=.046*Math.sin(phase);
    rib.rotation.y=Math.sin(phase)*.092;
    rib.rotation.x=.128+(chase?.19:0)+.035*Math.cos(phase*2);
    neck.rotation.y=h.visible?0:Math.sin(g.time*2.2)*.33;
    neck.rotation.z=-.262+.032*Math.sin(g.time*1.39);
    neck.rotation.x=chase?-.214:.07;
    for(const {s,thigh,knee,heel} of legs) {
      const swing=Math.sin(phase)*s;
      thigh.rotation.x=(-swing*.48-.14)*pace;
      knee.rotation.x=(.21+.57*Math.max(0,Math.cos(phase)*s))*pace;
      heel.rotation.x=-.84*(thigh.rotation.x+knee.rotation.x);
    }
    for(const {s,arm,elbow,hand} of arms) {
      arm.rotation.x=(chase?-.89:.08)+.36*s*Math.sin(phase);
      arm.rotation.z=s*(.14+.039*Math.cos(phase));
      elbow.rotation.x=-.21-.11*s*Math.cos(phase);
      hand.rotation.z=.15*Math.sin(phase*.7);
    }
    body.updateMatrixWorld(true);
    kit.update();
  };
}
