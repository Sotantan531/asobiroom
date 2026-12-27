// Presentation-only hooks. Neither the base Physics class nor the internet
// match protocol is patched. The new discipline supplies its own angular
// velocities and heights; original games continue to use their motion model.
export function optics(edit){
  const cue=(a,b)=>edit('club.js',a,b);
  const ink=(a,b)=>edit('ink.js',a,b);
  const equipment=(a,b)=>edit('equipment.js',a,b);
  const eye=(a,b)=>edit('lens.js',a,b);
  // Some software implementations expose WebGL2 but take hundreds of
  // milliseconds per frame. In auto mode ONLY, sustained stalls while
  // looking straight down can use the game's cached CPU raster of the
  // same meshes. Keep high-resolution GPU aiming, replay and manual
  // quality presets. Never adjust dt or skip a physics update.
  edit('view.js','    if (club.renderer && !this.lost) {',
    '    if (club.renderer && !this.lost && !this.cachedShot) {');
  edit('view.js','    const changing = lens.look(data, dt, snap);',`    const changing = lens.look(data, dt, snap);
    const overhead=data.physics.inShot && !data.replay && lens.pose.pitch>1.35 &&
      this.club.renderer && !this.lost && !this.restricted && !window.AsobiDisplay?.custom;
    if(this.club.renderer&&!this.lost&&!this.restricted&&!window.AsobiDisplay?.custom){
      if(dt>.12)this.stalls=Math.min(8,(this.stalls||0)+1);
      else if(dt>0&&dt<.044&&!this.cachedShot)this.stalls=Math.max(0,(this.stalls||0)-1);
    }
    if(this.captureTop&&data.replay&&!this.restricted){
      this.cachedShot=true;
    }else if(!overhead){
      this.stalled=0;
      this.cachedShot=false;
    }else if(!this.cachedShot){
      this.stalled=dt>.12 ? (this.stalled||0)+1 : 0;
      if(this.stalled>=3)this.cachedShot=true;
    }`);
  eye("  return fromEye(close ? 'close' : 'player',",`  if(data.studio){
    // Side-step a raised butt so it cannot obscure the intended shot.
    const lift=Math.max(0,data.studio.lift-5);
    const pose=fromEye(close?'close':'player',cue.x,cue.z,R,data.aim,range+.44,
      eye+.15,1.08,small?62:51);
    pose.azimuth+=Math.min(.55,lift*.014);
    return pose;
  }
  return fromEye(close ? 'close' : 'player',`);
  edit('motion.js','        if (item.fall) {',`        if (b.y!==undefined && !item.fall) {
          item.y=b.y;
          if(b.pocketed){item.visible=false;continue;}
        }
        if (item.fall) {`);
  edit('motion.js','        if (travel > 1e-8 || Math.abs(b.spinX) > 0.01) {',`        if(b.wx!==undefined && !item.fall) {
          spinAxis.set(b.wx,b.wy,b.wz);
          const speed=spinAxis.length();
          if(speed>1e-8)item.rotation.premultiply(
            increment.setFromAxisAngle(spinAxis.multiplyScalar(1/speed),speed*STEP)).normalize();
        } else if (travel > 1e-8 || Math.abs(b.spinX) > 0.01) {`);
  cue('  const side = R * data.spin.x * 0.81,\n    vertical = R * data.spin.y * 0.81;',`  const front=data.studio ? .53 : .81;
  const side=R*data.spin.x*front,
    vertical=R*data.spin.y*front;`);
  cue('  const x = b.x + foot * s + side * c,',`  if(data.studio) {
    // Transform the offsets perpendicular to the same elevated cue axis
    // used in the impulse. Keep the butt above a nearby wooden rail.
    const elev=Math.max(tilt,data.studio.lift*Math.PI/180);
    const down=Math.sin(elev),length=Math.cos(elev);
    dir.set(s*length,down,c*length);
    return {direction:dir,
      x:b.x+side*c-vertical*down*s+gap*dir.x,
      y:b.y+vertical*length+gap*dir.y,
      z:b.z-side*s-vertical*down*c+gap*dir.z};
  }
  const x = b.x + foot * s + side * c,`);
  ink('const tau = Math.PI * 2,',"import {chalk} from '/dev/refresh/next/billiards/theater.js';\nconst tau = Math.PI * 2,");
  ink("  if (!data.replay) {\n    if (!data.moving && data.phase === 'game' && !data.waiting) drawAim(ctx, lens, data);",
    `  chalk(ctx,lens,data);
  if (!data.replay) {
    if(data.studio)data.studio.paint(ctx,lens,data);
    else if (!data.moving && data.phase === 'game' && !data.waiting) drawAim(ctx, lens, data);`);
  eye('      -0.48,\n      range,\n      ((wide ? 0.356 : 0.38) * range) / 0.93,',`      -0.48 - data.opening*.55,
      range*(1+.50*data.opening),
      ((wide ? 0.356 : 0.38) * range) / 0.93 +data.opening*.115,`);
  eye('      (wide ? 0.19 : 0.22) * range,',`      (height < 330 ? .135 : height < 530 ? .134 : wide ? .19 : .206) * range,`);
  eye('    const { hit } = data.replay;',`    const {hit,angle,time}=data.replay;
    if(angle===1)return overhead(aspect,Math.min(.25,49/height));
    if(angle===0){
      const cue=data.pose[0],other=data.pose[hit.id];
      const b=other?.visible?other:cue;
      const weight=cue.visible?Math.max(0,Math.min(1,
        (time-(data.studio?data.physics.log.firstAt??hit.time:hit.time)+.09)*3)):1;
      const x=cue.x*(1-weight)+b.x*weight,z=cue.z*(1-weight)+b.z*weight;
      const height=Math.max(.05,cue.y*(1-weight)+b.y*weight);
      const dist=Math.max(1,.88/aspect);
      return fromEye('replay',x,z,height, data.aim+.84,
        .87*dist,.80*dist+height,0,47);
    }`);
  // Near-field reflection of neighbouring balls using analytic ray/sphere
  // tests and simple ambient occlusion. No extra draw or environment pass.
  equipment('    uniform sampler2D sheet;',`    uniform sampler2D sheet;
    uniform vec3 centres[16];
    uniform vec3 enamel[16];`);
  equipment('      gl_FragColor=vec4(c,1.);',`      #ifndef FAR_SET
      vec3 reflected=vec3(0.);
      float opacity=0.;
      float closest=.45;
      float ambient=1.;
      if(distance(world,cameraPosition)<2.2) {
        for(int i=0;i<16;i++) {
          vec3 off=centres[i]-world;
          float d2=dot(off,off);
          float h=dot(off,N);
          if(h<=0. || d2>.24)continue;
          ambient-=.157*h*.003266/max(.00019,d2*sqrt(d2));
          float t=dot(ray,off);
          float shift=d2-t*t;
          if(t>0. && t<closest && shift<.00356){
            closest=t;
            vec3 q=normalize(ray*(t-sqrt(max(0.,.003266-shift)))-off);
            reflected=enamel[i]*(.31+.49*max(0.,q.y));
            opacity=(.11+.31*fres)*(1.-smoothstep(.00246,.00356,shift));
          }
        }
      }
      vec3 room=vec3(.046,.079,.081);
      float horizon=smoothstep(-.085,-.04,ray.y)*(1.-smoothstep(.032,.082,ray.y));
      room+=vec3(.54,.32,.14)*horizon;
      room+=vec3(.33,.49,.75)*smoothstep(.7,.95,-ray.x)*smoothstep(.07,.21,ray.y);
      c*=clamp(ambient,.73,1.);
      c=mix(c,room,.034+.19*fres);
      c=mix(c,reflected,opacity);
      #endif
      gl_FragColor=vec4(c,1.);`);
  equipment('  const sheet = paintSet();',`  const sheet = paintSet();
  const centres=COLORS.map(()=>new T.Vector3());
  const enamel=COLORS.map(s=>new T.Color(s));`);
  equipment('uniforms: { sheet: { value: sheet } }',
    'uniforms: { sheet:{value:sheet}, centres:{value:centres}, enamel:{value:enamel} }');
  equipment('    for (const b of pose) {',`    for (const b of pose) {
      centres[b.id].set(b.x,b.visible?b.y:-7,b.z);`);
  equipment('      shadow.setMatrixAt(b.id, b.y < R * 0.85 ? off : model.makeTranslation(b.x + 0.001, 0.0008, b.z + 0.002));',
    `      const rise=Math.max(0,b.y-R),blur=1+rise*1.55;
      shadow.setMatrixAt(b.id, b.y<R*.85 ? off :
        model.makeScale(blur,1,blur).setPosition(b.x+.001+rise*.19,.0008,b.z+.002));`);
  // The player and opening views retain the full 36×24 sphere. Choose
  // the overhead mesh by projected radius; even the small sphere's
  // largest silhouette error stays below 0.25 physical pixels.
  cue('    this.set.update(data.pose);',
    '    this.set.update(data.pose,camera,this.renderer?.domElement.height);');
  equipment('  const gradient = map(96, 96, (a) => {',`  const low=new T.SphereGeometry(R,16,12);
  low.setAttribute('number',g.getAttribute('number'));
  const regular=balls.material;
  const far=new T.ShaderMaterial({...veneer,defines:{FAR_SET:1},uniforms:{sheet:{value:sheet}}});
  const gradient = map(96, 96, (a) => {`);
  equipment('  function update(pose) {',`  function update(pose,camera,height) {
    const distance=camera.position.y-.4;
    const top=distance>3;
    const radius=top?(R*(height||2000)*camera.projectionMatrix.elements[5])/(2*distance):Infinity;
    balls.material=top?far:regular;
    balls.geometry=radius<6?low:g;
    let count=0;`);
  equipment('      model.makeRotationFromQuaternion(b.rotation).setPosition(b.x, b.y, b.z);',`      count=Math.max(count,b.id+1);
      model.makeRotationFromQuaternion(b.rotation).setPosition(b.x, b.y, b.z);`);
  equipment('    balls.instanceMatrix.needsUpdate = true;',
    '    balls.count=shadow.count=count;\n    balls.instanceMatrix.needsUpdate = true;');
  edit('table.js','    a.putImageData(pixels, 0, 0);',`    a.putImageData(pixels, 0, 0);
    // Independent lengths of cloth fibre, faded cue scuffs and blue
    // chalk fragments are baked once rather than composited per frame.
    for(let i=0;i<13000;i++){
      const x=rnd()*w,y=rnd()*h;
      a.fillStyle=i%3?'#d1e7b00d':'#1a2f4317';
      a.fillRect(x,y,.45+rnd(),1+rnd()*4);
    }
    for(let i=0;i<180;i++) {
      const x=w*(.06+.88*rnd()),y=h*(.03+.94*rnd());
      a.fillStyle=i%3?'#a3cdf438':'#32a6e04d';
      for(let k=0;k<5;k++)a.fillRect(x+4*rnd(),y+2*rnd(),.3+rnd(),.5+rnd());
    }`);
}
