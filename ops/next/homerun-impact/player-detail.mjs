// Refine the existing kit meshes and the two-link animation rigs in place.
// The bat and ball share their contact frame with the physics integrator.
export function playerDetail(edit){
  const club=(a,b)=>edit('homerun/club.js',a,b);
  const kit=(a,b)=>edit('homerun/kits.js',a,b);
  club('import {sampleKeys,barrel}',`import {receiver} from '../next/homerun-impact/receiver.js';
import {sampleKeys,barrel}`);
  club('  const pitcherGlove = mesh(',`  let catcher;
  function receiving(active,call,reach){
    if(!active){if(catcher)catcher.group.visible=false;return}
    catcher??=receiver(T,scene,Batch,{makePlayer,makeRig,poseLeg,poseArm,gloveGeo,gloveMat});
    catcher.group.visible=true;
    catcher.pose(call?.x??0,call?.y??1.025,reach);
  }
  const pitcherGlove = mesh(`);
  club('    pitcherRig,','    pitcherRig,receiving,');
  // A planted lead leg, trailing heel lift and a delayed shoulder turn.
  club('    r.shoe.rotation.y = yaw;', '    r.shoe.rotation.set(0,yaw,0);');
  club('    const low = clamp(1 - spot.y',`    const plant=smooth(.42,.98,charge)*(1-step)+step;
    const low = clamp(1 - spot.y`);
  club('0.14 + 0.108 * load, -0.301 - 0.162 * step',
    '0.14+.093*Math.sin(Math.PI*plant), -.305-.158*plant');
  club('0.14 + strike * (0.084 * reach','0.14 + turn*.043 + strike * (0.084 * reach');
  club('    const grip0 = V(-hand * (0.84 + 0.023 * load), 1.291 + 0.048 * load, 0.396 + 0.02 * load);',
    `    const grip0=V(-hand*(.84+.046*load),1.261+.087*load,.381+.072*load);`);
  club('    const end = V(-hand * 0.8, 1.344, -0.361);',
    '    const end = V(-hand*(.811+.065*turn),1.422+.061*high-.101*low,-.329);');
  club('      if (hand < 0) arm.hand.rotateY(Math.PI);',
    `      if (hand < 0) arm.hand.rotateY(Math.PI);
      arm.hand.rotateY((i?-.51:.38)*hand);`);
  club('    pitcherGlove.rotation.set(-0.25, yaw, -0.3);',
    `    const tuck=smooth(-.179,.025,t)*(1-smooth(.14,.49,t));
    pitcherGlove.rotation.set(-.26+.42*tuck,yaw-.75*tuck,-.34+.84*tuck);
    pitcherRig.limbs[0].hand.rotateX(.77*smooth(-.045,.049,t)*(1-smooth(.13,.38,t)));`);
  club('      poseLeg(pitcherRig.legs[i], hip, ankle, hip.clone().add(V(0, -0.2, 0.65)), yaw);',
    `      const plant=smooth(-.23,-.048,t);
      const kick=smooth(-.12,.12,t)*(1-smooth(.18,.51,t));
      poseLeg(pitcherRig.legs[i],hip,ankle,hip.clone().add(V(i?.27*(1-plant):-.13,-.2,.65)),
        i?yaw*(1-plant):yaw-.61*kick);
      pitcherRig.legs[i].shoe.rotateX(i?-.32*Math.sin(Math.PI*plant):.95*kick);`);
  club('        [-0.2, -0.04, -0.24, 0.72, 0.02],',
    `        [-.245,-.011,-.29,.89,.002],
        [-.141,-.057,-.211,.47,-.029],
        [-.052,-.09,-.095,.035,-.063],`);
  club('    pitcher.userData.head.rotation.y = -yaw;',
    '    pitcher.userData.head.rotation.set(-.045+.245*follow,-yaw,.046*yaw);');
  // Custom contoured base jersey, folds around the waist and sleeve seams.
  kit('  function shape(rings, segments = 20) {','  function shape(rings, segments = 20, tailored=false) {');
  kit('        p.push(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz);',
    `        const fold=tailored&&y>.06&&y<.48?
          (.0054*Math.sin(7*a+11*y)+.0037*Math.sin(12*a-24*y))*Math.sin((y-.06)*Math.PI/.42):0;
        p.push(cx+Math.cos(a)*(rx+fold),y,cz+Math.sin(a)*(rz+fold));`);
  kit('    b.add(shape(trunk, 24), top);',`    b.add(shape(trunk, 40, true), top);
    for(const s of [-1,1]){
      b.tube(hitter?0x0e3776:0xd7d0be,[[s*.182,.134,.064],[s*.156,.158,.093],[s*.1,.173,.123]],.004,5,7);
      b.tube(mid,[[s*.085,.643,-.087],[s*.149,.601,-.091],[s*.219,.548,-.075]],.005,5,6);
      b.tube(hitter?gold:red,[[s*.087,.633,-.091],[s*.154,.591,-.092],[s*.22,.538,-.076]],.003,5,6);
    }`);
  kit('    digits.width = digits.height = 128;', '    digits.width = digits.height = 256;');
  kit("    c.font = '900 90px sans-serif';",`    c.scale(2,2);
    c.font = '900 18px sans-serif';
    c.textAlign='center';c.fillStyle=hitter?'#fff9e8':'#162b48';
    c.fillText(hitter?'ASOBI':'PARK',64,20);
    c.font = '900 85px sans-serif';`);
  kit("    c.strokeText('18', 64, 106);","    c.strokeText(hitter?'18':'11',64,104);");
  kit("    c.fillText('18', 64, 106);","    c.fillText(hitter?'18':'11',64,104);");
  kit('    const palm = wrist.geometry();',`    // Opposing thumb, glove pads and curved knuckles around the handle.
    wrist.tube(hitter?0xfdf3dc:skin,[[-.047,-.019,.018],[-.05,.012,.034],[-.03,.039,.032],[-.01,.043,.023]],.017,7,9);
    for(let n=0;n<4;n++){
      const y=(n-1.5)*.022;
      wrist.tube(hitter?0xd0dae7:skin,[[.026,y,.028],[.047,y,.009],[.041,y,-.026],[.022,y,-.038]],.011,6,9);
      if(hitter)wrist.tube(0x254476,[[.047,y,.022],[.05,y,.011],[.05,y,.003]],.003,5,4);
    }
    const palm = wrist.geometry();`);
  kit('  const gloveGeo = glove.geometry();',`  for(const s of [-1,1]){
    glove.tube(0xd38948,[[s*.041,-.116,.04],[s*.126,-.041,.036],[s*.128,.061,.026],[s*.093,.128,.038]],.008,6,12);
    for(let k=0;k<4;k++)glove.box(0x41271c,[s*.102,.039*k-.043,.046],[.036,.009,.016],[0,0,-s*.21]);
  }
  const gloveGeo = glove.geometry();`);
  kit('    const crown = hitter ? blue : navy;',`    const crown = hitter ? blue : navy;
    for(const s of [-1,1]){
      shell.tube(hitter?0x2c60a1:0x223863,[[s*.081,.195,-.122],[s*.081,.253,-.113],[s*.042,.303,-.088],[0,.328,-.019]],.0028,5,11);
      for(const a of [.42,1.01]){
        shell.add(round,0x091931,[s*.126*Math.cos(a),.242,-.014-.137*Math.sin(a)],[0,0,0],[.008,.006,.008]);
      }
    }`);
}
