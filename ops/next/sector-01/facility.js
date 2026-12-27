import {foundry} from './foundry.js';
import {plan,dirs,open,pitch,cell,label,gap} from './corridor.js';
const pi=Math.PI,H=3.32;
const lamps=[
  [6,9],[6,6],[6,3],[3,7],[9,7],[3,5],[9,5],[1,1],[5,1],[7,1],[11,1],[1,9],[11,9],[1,5],[11,5],[3,3],[9,3]
].map(([c,r],i)=>({...cell(c,r),color:i%4===1?0xff7139:0xa3e7ee,id:i}));

// Static geometry. Painted panels face out of the walls; vertical red risers,
// wire troughs and inspection points give each intersection a distinct profile.
export function facility(T,m,scene,g) {
  const root=new T.Group();
  scene.add(root);
  const kit=foundry(T,root);
  const {box,tube,flat,ball,add}=kit;
  const fans=[],panels=[],gates=[],flickers=[];
  const half=pitch/2;
  const region=({x,z})=>Math.round(x/pitch)+Math.round(z/pitch)*16;
  function offset(p,side,x,y,z) {
    const [dx,dz]=dirs[side];
    return [p.x-x*dz-z*dx,y,p.z+x*dx-z*dz];
  }
  const angle=side=>[0,-side*pi/2,0];
  const blue=new T.Color(0x6e9390), rust=new T.Color(0xb77149),green=new T.Color(0x57a79e);
  for(let r=1;r<plan.length;r++) for(let c=1;c<plan[0].length;c++){
    if(!open(c,r)) continue;
    kit.zone(c+r*16);
    const p=cell(c,r),wide=open(c-1,r)&&open(c+1,r);
    const rot=wide?pi/2:0;
    const dist=Math.min(...lamps.map(light=>gap(p,light)));
    const warmth=new T.Color(0xc9e8e8).multiplyScalar(.61+.51*Math.exp(-dist/4.3));
    flat(m.floor,[p.x,0,p.z],[pitch+.001,pitch+.001,1],[-pi/2,0,rot],null,warmth);
    flat(m.roof,[p.x,H,p.z],[pitch+.005,pitch+.005,1],[pi/2,0,rot],null,warmth);
    // Pipe runs, couplings, isolation clamps and hangers, kept above eye level.
    const side=wide?1:0;
    for (const x of [-1.21,-.84,1.2]) {
      const y=x>0?2.91:2.72;
      const d=x===-1.21?.226:x>0?.12:.137;
      const loc=(u,v,t)=>offset(p,side,u,v,t);
      tube(x===-1.21?m.oxideRed:m.iron,loc(x,y,0),[d,pitch+.018,d],[pi/2,0,rot]);
      for(const at of [-1.15,-.99]) tube(m.iron,loc(x,y,at),[d+.092,.062,d+.092],[pi/2,0,rot]);
      box(m.iron,loc(x,(H+y)*.5,-1.07),[.034,H-y,.034]);
      box(m.iron,loc(x,y-d*.56,-1.07),[d+.108,.041,.22],angle(side));
    }
    if ((r+c)%2===0) {
      box(m.iron,offset(p,side,0,3.21,-1.57),[pitch,.22,.17],angle(side));
      for(const x of [-1.4,1.4]) box(m.iron,offset(p,side,x,3.1,-1.57),[.42,.19,.19],angle(side));
    }
    for(let s=0;s<4;s++) {
      const [u,v]=dirs[s];
      if(open(c+u,r+v)) continue;
      const floor=(x,y,z)=>offset(p,s,x,y,z-half);
      flat(m.wall,floor(0,H/2,0),[pitch+.002,H+.015,1],angle(s),null,warmth);
      box(m.black,floor(0,.081,.025),[pitch,.16,.07],angle(s));
      box(m.iron,floor(0,2.482,.043),[pitch,.053,.062],angle(s));
      if((c+r+s)%3===1) {
        box(m.iron,floor(1.451,1.64,.05),[.123,H,.1],angle(s));
        tube(m.iron,floor(1.31,1.618,.108),[.056,H,.056],undefined,null,rust);
        for (const y of [.376,1.57,2.4]) box(m.iron,floor(1.31,y,.093),[.097,.111,.135],angle(s));
      }
      const fixture=g.objects.some(o=>gap(o,p)<1.44 && s===o.side);
      if(fixture) continue;
      const index=(7*c+13*r+s)%13;
      if(index===1 || (r===7&&c===6&&s===1) || (r===8&&c===6&&s===3)) {
        const fan=new T.Group();
        fan.position.set(...floor(0,1.97,.061));fan.rotation.y=angle(s)[1];scene.add(fan);
        const vent=foundry(T,fan),drum=new T.Group();fan.add(drum);
        vent.box(m.iron,[0,0,0],[1.44,1.44,.119]);
        vent.tube(m.black,[0,0,.059],[1.31,.085,1.31],[pi/2,0,0]);
        vent.tube(m.iron,[0,0,.174],[.264,.217,.264],[pi/2,0,0]);
        for(let j=-5;j<=5;j++)vent.box(m.iron,[.12*j,0,.225],[.019,1.38,.029]);
        for(const y of [-.58,.58]) vent.box(m.iron,[0,y,.224],[1.39,.028,.058]);
        vent.fix();
        const blades=foundry(T,drum);
        for(let i=0;i<6;i++) {
          const a=i*pi/3;
          blades.ball(m.iron,[.32*Math.cos(a),.32*Math.sin(a),.14],[.58,.196,.058],[0,.032,a+.37]);
        }
        blades.fix();fans.push(drum);
      } else if(index===0 || index===5) {
        box(m.iron,floor(0,1.37,.09),[.89,1.22,.175],angle(s),null,blue);
        flat(m.stripe,floor(0,1.83,.185),[.89,.085,1],angle(s));
        for(let j=0;j<7;j++) box(m.black,floor(-.124,1.39-j*.055,.178),[.489,.024,.028],angle(s));
        for(const x of [-.32,-.162,.01]){
          tube(m.iron,floor(x,2.21,.101),[.049,.492,.049]);
          box(m.black,floor(x,1.99,.101),[.081,.1,.081],angle(s));
        }
      } else if(index===2 || index===8) {
        tube(m.iron,floor(-.48,1.572,.18),[.23,3.18,.23],undefined,null,rust);
        for(const y of [.309,1.18,1.37,2.62])tube(m.iron,floor(-.48,y,.18),[.341,.08,.341]);
      }
    }
  }
  for (const l of lamps) {
    kit.zone(region(l));
    box(m.black,[l.x,H-.143,l.z],[1.61,.126,.49]);
    box(m.iron,[l.x,H-.218,l.z],[1.55,.041,.451]);
    for(const z of [-.102,.102]){
      const mat=l.color===0xff7139?m.warm:m.tube;
      if(l.id===1 || l.id===7 || l.id===11) {
        const part=new T.Mesh(new T.CylinderGeometry(.035,.035,1.41,10),mat);
        part.position.set(l.x,H-.263,l.z+z);
        part.rotation.z=pi/2;
        scene.add(part);
        flickers.push({part,id:l.id});
      } else tube(mat,[l.x,H-.263,l.z+z],[.074,1.41,.074],[0,0,pi/2]);
    }
    for(const x of [-.69,.69]) box(m.iron,[l.x+x,H-.268,l.z],[.066,.104,.42]);
  }
  // Back-lit enamel wayfinding. Distinct colours and the printed grid ID
  // remain legible with the flashlight off.
  const signboards=[
    [6,9,2,'庭園　連絡口','01 / GARDEN'],
    [5,3,3,'← 制御盤','F3 / CONTROL'],
    [7,3,1,'制御盤 →','F3 / CONTROL'],
    [5,5,0,'← 西口','A5 / EXIT'],
    [7,5,0,'機械室 →','K5 / ENGINE'],
    [6,6,0,'← 西　　 東 →','A  /  FUSES  /  B'],
    [3,9,2,'資料室 →','A9 / ARCHIVE'],
    [9,9,2,'← 元栓','K9 / VALVE'],
  ];
  for(const [x,z,side,title,tag] of signboards) {
    kit.zone(x+z*16);
    flat(m.sign(title,tag,'#b7e1e5'),offset(cell(x,z),side,0,2.085,.043-half),[1.76,.44,1],angle(side));
  }
  for(const d of g.doors) {
    kit.zone(region(d));
    const p=(x,y,z)=>[d.x+x,y,d.z+z];
    for(const x of [-1.49,1.49]) {
      box(m.iron,p(x,1.5,0),[.3,3,.38]);
      box(m.oxideRed,p(x,1.28,0),[.084,2.57,.403]);
    }
    box(m.iron,p(0,2.93,0),[pitch,.79,.48]);
    for(const s of [-1,1]) {
      flat(m.stripe,p(0,2.62,s*.258),[pitch,.093,1],[0,s<0?pi:0,0]);
      const message=d===g.doors[2]?'中央連絡路':d===g.doors[0]?'西揚水路':'東揚水路';
      flat(m.sign(message,'WATERTIGHT  /  01-B'),p(0,2.91,s*.253),[1.43,.358,1],[0,s<0?pi:0,0]);
      const shutter=new T.Group(),shape=foundry(T,shutter);
      scene.add(shutter);
      shape.box(m.iron,[s*.715,1.273,0],[1.43,2.54,.127],undefined,null,green);
      for(const v of [-1,1]) {
        for(const y of [.126,.742,1.776,2.402]) shape.box(m.iron,[s*.716,y,v*.083],[1.31,.087,.048]);
        for(const x of [.13,1.27]) shape.box(m.iron,[x*s,1.271,v*.092],[.112,2.47,.051]);
        shape.box(m.oxideRed,[s*.247,1.13,v*.139],[.051,.329,.067]);
        shape.flat(m.stripe,[s*.73,.594,v*.082],[1.12,.116,1],[0,v<0?pi:0,0]);
        for(const x of [.13,1.27]) for(const y of [.21,1.27,2.31])
          shape.ball(m.iron,[s*x,y,v*.13],[.067,.067,.042]);
      }
      shape.fix();gates.push({d,s,shutter});
    }
  }
  for(const item of g.objects) {
    kit.zone(region(item));
    const {x,z,side,kind}=item;
    const p=(a,y,b)=>offset(item,side,a,y,b);
    const dir=angle(side);
    function block(material,bx,by,bz,w,h,d,tint){box(material,p(bx,by,bz),[w,h,d],dir,null,tint);}
    const locker=kind==='locker',exit=kind==='exit',valve=kind==='valve',panel=kind==='panel',fuse=kind==='fuse';
    const name=({locker:'退避',exit:'西口　出口',valve:'元栓',panel:'制御盤',fuse:'ヒューズ '+item.tag,
      tape:'原音記録',log:'保守日誌'})[kind];
    const tag=label(item)+'  /  '+({locker:'SHELTER',exit:'EXIT',valve:'ISOLATE',panel:'CONTROL',fuse:'FUSE BOX',
      tape:'MAGNETIC',log:'ARCHIVE'})[kind];
    block(m.iron,0,locker||exit?1.096:1.19,-.064,exit?1.96:1.02,locker||exit?2.19:1.21,.425,locker?blue:fuse?rust:green);
    flat(m.sign(name,tag,locker?'#c4d8db':exit?'#a8ffca':'#ffcc6a'),p(0,locker||exit?1.76:1.564,.159),
      [exit?1.61:.96,exit?.402:.24,1],dir);
    for(const t of [-1,1]) block(m.iron,t*(exit?.947:.478),1.18,.16,.056,locker||exit?2.2:1.21,.04);
    if(exit||locker) {
      if(locker)for(let j=0;j<6;j++) block(m.black,0,1.41-.049*j,.155,.61,.025,.038);
      block(m.iron,.311,.974,.192,.064,.261,.09);
      block(m.black,.313,.982,.247,.031,.169,.038);
      if(exit)block(m.green,0,2.318,.045,.714,.109,.16);
    } else if (valve) {
      add(new T.TorusGeometry(.289,.035,10,22),m.oxideRed,p(0,1.034,.236),[1,1,1],dir);
      for(let i=0;i<3;i++) {
        const basis=new T.Quaternion().setFromEuler(new T.Euler(...dir));
        basis.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),i*pi/3));
        const e=new T.Euler().setFromQuaternion(basis);
        box(m.oxideRed,p(0,1.034,.236),[.546,.029,.035],[e.x,e.y,e.z]);
      }
      block(m.iron,0,1.035,.273,.095,.095,.131);
    } else {
      block(m.black,0,1.021,.167,.78,.59,.037);
      if(panel) {
        for(const s of [-1,1]) {
          ball(m.steel,p(s*.194,1.14,.207),[.239,.239,.239]);
          block(m.oxideRed,s*.198,.847,.291,.174,.044,.083);
        }
      } else {
        block(m.iron,0,.809,.225,.66,.041,.117);
        const payload=new T.Group();scene.add(payload);payload.position.set(...p(0,1.046,.218));payload.rotation.y=dir[1];
        const shape=foundry(T,payload);
        if(fuse) {
          shape.tube(m.warm,[0,0,0],[.099,.339,.099]);
          for(const y of [-.159,.159])shape.tube(m.brass,[0,y,0],[.128,.086,.128]);
        } else if(kind==='tape') {
          shape.box(m.iron,[0,0,0],[.509,.37,.041]);
          for(const x of [-.107,.107]) {
            shape.tube(m.black,[x,.021,.026],[.18,.041,.18],[pi/2,0,0]);
            shape.tube(m.warm,[x,.021,.052],[.057,.02,.057],[pi/2,0,0]);
          }
        } else {
          shape.box(m.fabric,[0,0,0],[.429,.399,.051]);
          for(let j=0;j<5;j++)shape.box(m.iron,[0,.099-j*.049,.036],[.319,.01,.015]);
        }
        shape.fix();panels.push({item,payload});
      }
    }
    if(!locker)block(m.warm,.286,locker||exit?2.062:1.747,.172,.123,.035,.03);
  }
  kit.fix();
  const lights=Array.from({length:3},()=>{
    const light=new T.PointLight(0xa3e7ee,8,7.8,1.72);scene.add(light);return light;
  });
  function pulse(id,t) {
    if(id!==1 && id!==7 && id!==11) return 1;
    const phase=(t+id*2.07)%8.6;
    return phase>.31?1:phase<.21?.31:.63;
  }
  let lastFrame=-1;
  // Conservative visibility mask shared by static instances and door rigs.
  // Grow the sampled sightlines by one cell to retain protruding hardware
  // and mirror views. Never cull near a bend just because the player turned.
  let at=null;
  function cull(pos) {
    if(at && gap(pos,at)<.28) return;
    at={x:pos.x,z:pos.z};
    const visible=new Set();
    function sweep(p) {
      for(let i=0;i<132;i++) {
        const x=Math.sin(i*pi/66),z=Math.cos(i*pi/66);
        for(let d=0;d<32;d+=.74) {
          const c=Math.round((p.x+x*d)/pitch),r=Math.round((p.z+z*d)/pitch);
          if(!open(c,r)) break;
          visible.add(c+r*16);
        }
      }
    }
    sweep(pos);
    const mirror=cell(6,8);
    if(gap(mirror,pos)<5.6) sweep(mirror);
    for(const id of [...visible]) for(const n of [-1,1,-16,16]) visible.add(id+n);
    kit.cull(visible);
    for(const fan of fans) fan.parent.visible=visible.has(region(fan.parent.position));
    for(const {d,shutter} of gates) shutter.visible=visible.has(region(d));
  }
  const nearest=[...lamps];
  return function paint(g,reduced) {
    const t=g.time;
    cull(g.player);
    for (const fan of fans) fan.rotation.z=t*(reduced?.24:2.47);
    for (const {d,s,shutter} of gates) shutter.position.set(d.x+s*d.aperture,0,d.z);
    for (const {item,payload} of panels) payload.visible=!item.done;
    for (const {part,id} of flickers) part.visible=reduced||pulse(id,t)>.6;
    if(g.tick-lastFrame>=5 || lastFrame<0) {
      lastFrame=g.tick;
      nearest.sort((a,b)=>gap(g.player,a)-gap(g.player,b));
    }
    for (let i=0;i<lights.length;i++) {
      const l=nearest[i],light=lights[i];
      const a=gap(g.player,l);
      light.position.set(l.x,H-.58,l.z);
      light.color.setHex(l.color);
      light.intensity=(reduced?1:pulse(l.id,t))*9.8*Math.min(1,Math.max(0,(8.12-a)*.54));
    }
  };
}
