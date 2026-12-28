// Refine the existing kit meshes and the two-link animation rigs in place.
// The bat and ball share their contact frame with the physics integrator.
export function playerDetail(edit,span){
  const club=(a,b)=>edit('homerun/club.js',a,b);
  const kit=(a,b)=>edit('homerun/kits.js',a,b);
  club('import {train}',`import {receiver} from '../next/homerun-impact/receiver.js';
import {train}`);
  club('  const pitcherGlove = mesh(',`  let catcher;
  function receiving(active,call,reach){
    if(!active){if(catcher)catcher.group.visible=false;return}
    catcher??=receiver(T,scene,Batch,{makePlayer,makeRig,poseLeg,poseArm,gloveGeo,gloveMat});
    catcher.group.visible=true;
    catcher.pose(call?.x??0,call?.y??1.025,reach);
  }
  const pitcherGlove = mesh(`);
  club('    pitcherRig,','    pitcherRig,receiving,');
  // Allow for the taller pose in the menu close-up only.
  club('      offense.position.y = 0;','      offense.position.y = -.078;');
  club('    r.shoe.rotation.y = yaw;', '    r.shoe.rotation.set(0,yaw,0);');
  club('twoLink(start, end, pole, 0.342, 0.328)','twoLink(start, end, pole, .359, .365)');
  club('twoLink(hip, ankle, pole, 0.41, 0.4)','twoLink(hip, ankle, pole, .459, .447)');
  // Retain the original rounded face, eyes and cheek marks on the new rig.
  kit('import {dressFace}',"import {fieldKit} from '../next/homerun-impact/athlete.js';\nimport {dressFace}");
  kit('          [-0.074, 0.113, 0.106],','          [-.049,.076,.073],');
  span('homerun/kits.js','    const body = new Batch(),','  return { player, rig, gloveGeo',
    `    return fieldKit(T,scene,positions,runner,{Batch,shape,trunk,round,cloth,gloveGeo,skin,cream,navy,blue,grey,red});
  }
`);
  kit('    face(head, helmet);',`    face(head, helmet);
    head.scale.setScalar(.89);
    trunk.scale.set(.895,1,.896);`);
  kit('          [-0.05, 0.083, 0.086],',`          [-.181,.086,.089],
          [-.131,.081,.085],
          [-.084,.085,.087],
          [.036,.088,.091],
          [.132,.099,.097],
          [.188,.097,.096],`);
  kit('[[-.053,.0789,.0789],[.053,.081,.082]]','[[-.053,.079,.079],[.053,.0867,.0888]]');
  kit('          [-0.34, 0.094, 0.088],',`          [-.469,.085,.079],
          [-.408,.091,.085],
          [-.39,.087,.082],
          [-.326,.095,.09],
          [-.222,.099,.093],`);
  kit('    const [upper, lower, quad, calf, cleat] = list;',`    const [upper, lower, quad, calf, cleat] = list;
    upper.scale(.8,1,.82);lower.scale(.82,1,.81);
    quad.scale(.908,1,.936);calf.scale(.883,1,.9);
    cleat.scale(.88,.94,.91);`);
  kit('      palm,','      palm:palm.scale(.849,.85,.849),');
  kit('0.065, 0.064, 0.063','.053,.053,.052');
  kit('0.09, 0.089, 0.089','.079,.076,.079');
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
