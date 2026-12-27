// Auto quality reacts only to repeated observed stalls. Keep every tick and
// mesh source; the secondary path uses the original software projector.
export function autoscale(edit){
  const patch=(a,b)=>edit('homerun/display.js',a,b);
  const game=(a,b)=>edit('homerun/game.js',a,b);
  const club=(a,b)=>edit('homerun/club.js',a,b);
  const soft=(a,b)=>edit('homerun/software.js',a,b);
  // During set-up the fielders are static, while pitcher, batter, shadows
  // and runners all remain dynamic. The cached backdrop stores z and RGBA.
  // Change its key immediately on a defensive move or recorded pose.
  edit('homerun/kits.js','return { players, pose, sync };',
    'return { players, pose, sync, defenders: [torsos,legs,arms,gloves] };');
  club('pose: animatePlayer, sync }','pose: animatePlayer, sync, defenders }');
  club('  function resetDefense() {',`  let stationary=false;
  function resetDefense() {
    stationary=true;`);
  club('    if (moving > 0) {',`    if (moving > 0) {
      stationary=false;`);
  club('    playDefense(i,f){',`    get resting(){return stationary?defenders:null},
    playDefense(i,f){
      stationary=false;`);
  soft('    if (this.background(scene, key)) {',`    const resting=team.resting;
    if (this.background(scene, resting ? key + '/ready' : key)) {`);
  soft('      this.saveBackground();',`      if(resting){
        this.light = { x: -0.41, y: 0.65, z: 0.64, ambient: 0.68, strength: 0.96 };
        for(const mesh of resting)if(mesh.visible)this.object(mesh);
      }
      this.saveBackground();`);
  soft('if (k !== park.group) k.traverseVisible(draw);','if (k !== park.group && !resting?.includes(k)) k.traverseVisible(draw);');
  patch('  function select() {',`  let slow=0,auto=false,demoteUntil=0,softwareSlow=0,pixelsUntil=0;
  function select() {`);
  patch('    projection.hidden = !!gl && !lost;', '    projection.hidden = !!gl && !lost && !auto;');
  patch('    if (gl && !lost) {\n      if (gl.getPixelRatio()', '    if (gl && !lost && !auto) {\n      if (gl.getPixelRatio()');
  patch('    lost = true;','    lost = true;\n    auto=false; slow=0;');
  patch('    lost = false;\n    select();','    lost = false;\n    auto=false; slow=0;\n    select();');
  patch('      return !gl || lost;', '      return !gl || lost || auto;');
  patch('      if (gl && !lost) {\n        // Loss', '      if (gl && !lost && !auto) {\n        // Loss');
  patch('    get info() {',`    adapt(elapsed,moving,fastCamera){
      const enabled=moving&&!window.AsobiDisplay?.custom&&!lost;
      const at=performance.now();
      if(enabled&&gl&&!auto){
        slow=elapsed>.105&&elapsed<3.6?slow+1:0;
        if(slow>=2)demoteUntil=at+24000;
      }else slow=0;
      const demote=!!gl&&enabled&&at<demoteUntil;
      if(demote!==auto){auto=demote;select()}
      if(software){
        const busy=enabled&&fastCamera;
        softwareSlow=busy&&elapsed>.105&&elapsed<3.6?softwareSlow+1:0;
        if(softwareSlow>=3)pixelsUntil=at+20000;
        const light=busy&&at<pixelsUntil;
        if(!!software.reduced!==light){
          software.reduced=light;
          software.resize(width,height,ratio);
        }
      }
    },
    get info() {`);
  edit('homerun/software.js','Math.sqrt(750000 / (w * h))','Math.sqrt((this.reduced?320000:750000) / (w * h))');
  game('  const dt = advance(real);',`  const dt = advance(real);
  renderer.adapt(elapsed,live(),state==='flight'||state==='replay'||state==='studio'||state==='returning');`);
  game('  const menu = state === \'menu\';',`  const menu = state === 'menu';
  if(!live())renderer.adapt(0,false,false);`);
}
