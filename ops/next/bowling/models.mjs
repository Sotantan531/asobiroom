export function models(replace) {
  const view = (a,b)=>replace('view.js',a,b);
  const c = (a,b)=>replace('camera.js',a,b);
  const f = (a,b)=>replace('fallback.js',a,b);
  const mirror = (a,b)=>replace('reflections.js',a,b);
  const audio = (a,b)=>replace('audio.js',a,b);
  view('export class LaneView', "import {DeliveryBudget} from '/dev/refresh/next/bowling/equipment.js';\nimport {installCourse} from '/dev/refresh/next/bowling/overlay.js';\nexport class LaneView");
  view('    this.scene.add(this.venue);',`    this.scene.add(this.venue);
    this.course=new T.Group();
    this.scene.add(this.course);`);
  view('  resize(w, h, dpr) {',`  resize(w, h, dpr) {
    this.budget ??= new DeliveryBudget();
    this.budget.reset();
    this.baseDpr=dpr;
    this.renderScale=1;`);
  view('    this.configure(data.ids);' ,`    this.configure(data.ids);
    const scale=this.budget.update(data.state==='rolling' && !data.replay && !window.AsobiDisplay?.custom,
      dt,rig.w*this.baseDpr);
    if (scale!==this.renderScale) {
      this.renderScale=scale;
      if (this.flat) this.flat.resize(rig.w,rig.h,this.baseDpr*scale);
      else this.renderer.setDrawingBufferSize(rig.w,rig.h,this.baseDpr*scale);
    }
    // At deck scale each miniature pin covers far fewer pixels. One shared
    // 16-segment rack keeps the original 28-segment regulation mesh intact.
    if (data.mini && !this.miniPins) {
      this.normalPins=this.pins;
      this.miniPins=new T.InstancedMesh(pinGeometry(16),this.pins.material,100);
      this.miniPins.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.miniPins.frustumCulled=false;
      this.scene.add(this.miniPins);
    }
    if(this.miniPins) {
      this.miniPins.visible=!!data.mini;
      this.normalPins.visible=!data.mini;
      this.pins=data.mini?this.miniPins:this.normalPins;
    }`);
  view('    camera.updateProjectionMatrix();',`    // Overhead replay uses the scorer's cutaway, under the suspended marquee.
    camera.near = data.replay?.camera==='top' ? 1.46 : .015;
    camera.updateProjectionMatrix();`);
  view('    this.resin.change(data.weight);',`    this.resin.change(data.weight,data.skin);
    if (data.posts?.length) this.updateCourse ??= installCourse(T,this.course);
    this.updateCourse?.(data.posts,offset);`);
  view('menu ? -0.3 : 0', 'menu ? -0.3-data.intro*data.intro*.79 : 0');
  view('reflections.mirrorBall(ball, BALLS[data.weight])', 'reflections.mirrorBall(ball, data.skin?.color ? data.skin : BALLS[data.weight])');
  view('    machine.raised.position.x = offset;',`    machine.table.visible = machine.sweep.visible = data.replay?.camera!=='top';
    machine.raised.position.x = offset;`);
  view('    pins.count = 0;', `    pins.count = 0;
    temp.scale.setScalar(data.mini && !menu ? .56 : 1);`);
  view('let i = 1; i <= 10; i++', 'let i = 1; i < pose.length; i++');
  view('!menu && opts.bumpers', "!menu && opts.bumpers && !['tour','hundred','split','trick'].includes(opts.mode)");
  replace('software.js','    this.object(ambient.balls);',`    view.course.traverseVisible(this.drawable);
    this.object(ambient.balls);`);
  mirror('pinGeometry(12), 10, false','pinGeometry(12), 100, false');
  mirror('      22,','      202,');
  mirror('    const m = matrix.elements;',`    const m = matrix.elements;
    const size = Math.hypot(m[4],m[5],m[6]);`);
  mirror('0.185, 0.19);','0.185*size, 0.19*size);');
  mirror('if (m[5] < 0.97)', 'if (m[5] < 0.97*size)');
  mirror('0.184, 0.185);','0.184*size, 0.185*size);');
  replace('resin.js',`  function change(weight) {
    if (weight === last) return;
    const style = BALLS[weight] || BALLS[13];`,`  function change(weight,skin) {
    const style = skin?.color ? skin : BALLS[weight] || BALLS[13];
    if (style === last) return;`);
  replace('resin.js','    last = weight;','    last = style;');
  c('  if (replay) {',`  if (replay?.camera==='top') {
    const middle=data.mini?-18.25:-18.67;
    const fov=Math.max(data.mini?68:48,Math.min(110, 2*Math.atan(.41/aspect)*180/Math.PI));
    return shot('top',at(0,2.1,middle+.015),at(0,0,middle),fov);
  }
  if (replay && data.mini) {
    return shot('rush',at(-.34,.60,-18.3+2.56*Math.max(1,.94/aspect)),at(0,.10,-18.14),43);
  }
  if (replay) {`);
  c("    return shot('deck',",`    if (data.mini) return shot('deck100',at(.05,.69,-18.34+2.61*Math.max(1,.9/aspect)),at(0,.08,-18.12),42);
    return shot('deck',`);
  c('const easeStop = -18.655 + 1.96 * d;', 'const easeStop = data.mini ? -18.34 + 2.64*d : -18.655 + 1.96 * d;');
  c('0.16 * lead, 0.352, focus','0.16 * lead, data.mini ? .68 : .352, focus');
  c('0.09, 0.15, focus), mix(z - 4.31, -18.65, focus)', '0.09, data.mini ? .08 : .15, focus), mix(z - 4.31, data.mini ? -18.12 : -18.65, focus)');
  f('const s = p.scale;','const s = p.scale*(q && d.mini ? .56 : 1);');
  f('const ball = (x, y, z, weight, q = {})', 'const ball = (x, y, z, weight, q = {}, active = false)');
  f('b.y, b.z, d.weight, b);','b.y, b.z, d.weight, b, true);');
  f('m = BALLS[weight];','m = d.skin?.color && active ? d.skin : BALLS[weight];');
  replace('ink.js','export class Ink', "import {oilTraces,courseDiagram} from '/dev/refresh/next/bowling/overlay.js';\nexport class Ink");
  replace('ink.js','    if (software) software.draw(data, rig, c);',`    if (software) {
      software.draw(data, rig, c);
      courseDiagram(c,data,rig,offset);
    }
    oilTraces(c,data,rig,offset);`);
  // Preserve the mixer's existing limiter, routing, mute and pending-cluster budget.
  audio("offset = 0, rate = 1, role = 'effects'", "offset = 0, rate = 1, role = 'effects', pan = 0");
  audio('    f.connect(g);\n    g.connect(this.channel(role));',`    f.connect(g);
    const stereo=pan && c.createStereoPanner ? c.createStereoPanner() : null;
    if (stereo) {
      stereo.pan.value=Math.max(-.87,Math.min(.87,pan));
      g.connect(stereo);
    }
    (stereo||g).connect(this.channel(role));`);
  audio('      f.disconnect();\n      g.disconnect();','      f.disconnect();\n      stereo?.disconnect();\n      g.disconnect();');
  audio('    this.pending.count++;',`    this.pending.count++;
    this.pending.pan=(this.pending.pan||0)+(info.x||0);
    this.pending.post ||= info.kind==='post';`);
  audio('          pitch,\n        );',`          pitch,
          'effects',
          p.pan*1.35/p.count,
        );
        if (p.post) this.noiseBurst(330, .18, .33, .018, .8, 'effects',p.pan/p.count);`);
}
