export function patchRender(edit){
  const view=(n,v)=>edit('view.js',n,v)
  view('export function createView(canvas, manual) {',`export function createView(canvas, manual, soft=false) {`)
  view('    antialias: true,','    antialias: !soft,')
  view('    lean = 0',`    lean = 0
  let stars,extension=null
  // Software rasterizers spend most of their time on multi-sample shading.
  // Preserve native detail on capable hardware and in explicit presets.
  function budget(){
    if(!soft||quality)return Infinity
    return Math.max(.32,Math.min(.85,Math.sqrt(230000/Math.max(1,W*H))))
  }`)
  view('    const ratio = quality || min(devicePixelRatio, cap)',`    const asked=quality || min(devicePixelRatio, cap, budget())
    const ratio=Math.max(.1,Math.min(asked,Math.sqrt(7000000/(W*H))))`)
  view('    cam.aspect = W / H',`    // Size and viewport round fractional DPR differently in Three.
    // Keep the viewport inside the actual drawing buffer on every resize.
    renderer.setViewport(0,0,canvas.width/ratio,canvas.height/ratio)
    cam.aspect = W / H`)
  view("    world = createWorld(scene, index)","    world = createWorld(scene, index, soft&&!quality)")
  view("    track = createTrack(scene, index)","    track = createTrack(scene, index, soft&&!quality)")
  view('    boost = 0,\n  }) {',`    boost = 0,
    night = null,
    replay = false,
    lens = 0,
  }) {`)
  view('    const dt = prev ? clamp(t - prev) : 0',`    const dt = !replay&&prev ? clamp(t - prev) : 0`)
  view('    if (!manual && !quality && dt > 0 && home === 0) {',`    if (!manual && !quality && dt > 0 && (home === 0||soft)) {`)
  view('        const next = fps < 34 ? max(1, cap - 0.24) : fps > 56 ? min(1.9, cap + 0.12) : cap',`        const minimum=soft ? budget()*.8 : .86
        const next = fps < 30 ? max(minimum,min(cap,budget()) - 0.22) : fps > 56 ? min(1.9, cap + 0.12) : cap`)
  view('    lean += (side - lean) * (1 - Math.exp(-dt * 12))',`    lean = replay ? side : lean+(side-lean)*(1-Math.exp(-dt*12))`)
  view('    cart.update(t, speed, side, mood)',`    cart.update(t, speed, side, mood, replay?d:null)`)
  view('    world.update(t, d, x)',`    world.update(t, d, x, !!night,renderer.getPixelRatio())
    cart.root.visible=!night?.show
    if(night?.show)shadow.visible=false
    if(night&&extension&&!stars)stars=extension(T,scene)
    stars?.move(night,t,d,x,y,turn,mood,fall,finish,reduced)`)
  view('    cam.position.copy(camera)',`    if(night?.show){
      const display=4*Math.max(1,.72/aspect)
      camera.set(x,y+2.22,-d+display)
      aim.set(x,y+2.14,-d)
      fov=53
    }else if(replay && lens && !home) {
      // Keep the chosen rail-side camera engaged through the final chest
      // and the collapse. The normal chase camera remains untouched.
      const dive=smooth(fall*2),prize=smooth(finish*1.23)
      if(lens===1){
        // The rider turns to celebrate or to call for help. Cut on that
        // exact pose to keep the face in the shot when pausing or seeking.
        const riding=mood==='ride'
        const lateral=riding?2.01:.86
        camera.set(x+lateral,2.12+y+.41*dive,-d+(riding?-4.46-1.54*zoom:3.62+2.06*zoom))
        aim.set(x,1.28+y-drop,-d)
        fov=wide?50:58
      }else if(lens===2){
        camera.set(x+1.1,9.4+y,-d+6.8)
        aim.set(x,.56+y-drop,-d-4.2+4.2*dive)
        fov=wide?55:63
      }else{
        camera.set(x+sin(yaw)*1.3+dive*4,y+3.02,-d+cos(yaw)*1.3-1.48*prize+dive*2)
        aim.set(x-sin(yaw)*7,y+1.19-drop+.35*prize,-d-cos(yaw)*7+7*dive+1.65*prize)
        fov=wide?62:68
      }
    }
    cam.position.copy(camera)`)
  view('    else cam.clearViewOffset()',`    else if(night?.show){
      const aside=W>H||W>900
      cam.setViewOffset(W,H,aside?W*.23:0,aside?0:min(H*.216,125),W,H)
    }else cam.clearViewOffset()`)
  view('    draw,\n    load,',`    draw,
    load,
    extend(fn) { extension=fn },`)
  view('    quality(n) {\n      quality = n\n      resize()',`    quality(n) {
      const rebuild=soft && (Boolean(quality)!==Boolean(n)) && zone>=0
      quality = n
      if(rebuild){const current=zone;zone=-1;load(current)}
      resize()`)
  view('      watcher.disconnect()',`      watcher.disconnect()
      stars?.dispose()
      extension=null`)
  view('      renderer.dispose()',`      const resources=new Set()
      scene.traverse(o=>{
        if(o.isInstancedMesh)o.dispose()
        if(o.geometry)resources.add(o.geometry)
        if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}
      })
      for(const item of resources)item.dispose()
      scene.clear()
      renderer.dispose()`)
  edit('cart.js',"  function update(t, speed = 0, lean = 0, mood = 'ride') {",`  function update(t, speed = 0, lean = 0, mood = 'ride', distance=null) {`)
  edit('cart.js','    for (const wheel of shafts) wheel.rotation.x = (wheel.rotation.x - (speed * dt) / 0.234) % (2 * PI)',`    if(distance!==null) {
      leaning=lean
      turn=mood==='ride'?1:0
      lift=raise?1:0
    }
    for (const wheel of shafts)
      wheel.rotation.x = (distance===null ? wheel.rotation.x-speed*dt/.234 : -distance/.234) % (2*PI)`)
  edit('world.js','function terrain(root, sky)', 'function terrain(root, sky, soft)')
  edit('world.js','const bin = kind + floor((12 - z) / 42)','const bin = kind + floor((12 - z) / (soft ? 19 : 42))')
  edit('world.js',"mesh.userData.horizon = b.kind === 'LEAVES' ? 82 : 135",
    "mesh.userData.horizon = b.kind === 'LEAVES' ? (soft ? 41 : 82) : (soft ? 87 : 135)")
  edit('world.js','export function createWorld(scene, zone)', 'export function createWorld(scene, zone, soft=false)')
  edit('world.js','atmosphere(scene, group, zone, random)', 'atmosphere(scene, group, zone, random, soft)')
  edit('world.js','terrain(group, sky)', 'terrain(group, sky, soft)')
  edit('world.js','uniforms: { clock: { value: 0 }, density: { value: scene.fog.density } },',
    'uniforms: { clock: { value: 0 }, density: { value: scene.fog.density }, resolution:{value:1} },')
  edit('world.js','uniform float clock, density;', 'uniform float clock, density, resolution;')
  edit('world.js','gl_PointSize=clamp(params.x*','gl_PointSize=clamp(resolution*params.x*')
  edit('world.js','    update(t, distance = 0) {','    update(t, distance = 0, x=0, night=false, ratio=1) {')
  edit('world.js','      sky.update(t)','      sky.update(t,night)\n      motes.material.uniforms.resolution.value=Math.min(1,ratio)')
  edit('track.js','export function createTrack(scene, zone)', 'export function createTrack(scene, zone, soft=false)')
  edit('track.js','  for (const [group, batch] of batches) {',`  const fade=[]
  for (const [group, batch] of batches) {`)
  edit('track.js','      items.forEach(([m, c], i) => {',`      if(soft && items.length>24) {
        items.sort((a,b)=>b[0].elements[14]-a[0].elements[14])
        const limit=id===11?24:69
        fade.push([inst,items.map(([m])=>-m.elements[14]),limit])
      }
      items.forEach(([m, c], i) => {`)
  edit('track.js','      gates.position.y = 4 * smooth((d - 63) / 6)',`      for(const [mesh,depth,limit] of fade){
        let i=mesh.count
        while(i>0&&depth[i-1]>d+limit)i--
        while(i<depth.length&&depth[i]<=d+limit)i++
        mesh.count=i
      }
      gates.position.y = 4 * smooth((d - 63) / 6)`)
  edit('track.js','      group.add(inst)','      if(soft)inst.computeBoundingSphere()\n      group.add(inst)')
  const sky=(n,v)=>edit('atmosphere.js',n,v)
  sky('export function atmosphere(scene, root, zone, random)', 'export function atmosphere(scene, root, zone, random, soft=false)')
  sky('uniform float clock, density;', 'uniform float clock, density, night;')
  sky('  return .5*noiseAt(p)+.26*noiseAt(p*2.11)+.15*noiseAt(p*4.25)+.09*noiseAt(p*8.57);',`  #ifdef SOFT
    return .67*noiseAt(p)+.33*noiseAt(p*2.32);
  #else
    return .5*noiseAt(p)+.26*noiseAt(p*2.11)+.15*noiseAt(p*4.25)+.09*noiseAt(p*8.57);
  #endif`)
  sky('  const clock = { value: 0 },\n    uniforms = { clock, grains: { value: tex } }',`  const clock = { value: 0 },
    night = {value:0},
    uniforms = { clock, night, grains: { value: tex } }
  const defines = soft ? {ZONE:zone,SOFT:1} : {ZONE:zone}`)
  sky('      fragmentShader: skyFragment,\n      uniforms,\n      defines: { ZONE: zone },','      fragmentShader: skyFragment,\n      uniforms,\n      defines,')
  sky('      defines: { ZONE: zone },\n      vertexShader:', '      defines,\n      vertexShader:')
  sky('        defines: { ZONE: zone, [type]: 1 },','        defines: {...defines,[type]:1},')
  sky(' c=mix(haze,c,smoothstep(-.035,.094,d.y));',` if(night>.5){
   float halo=exp(-r*7.);
   float ring=1.-smoothstep(.029,.031,r);
   vec2 starCoord=uv*78.;
   float point=texture2D(grains,(floor(starCoord)+.5)/128.).r;
   float star=step(.946,point)*(1.-smoothstep(.016,.132,length(fract(starCoord)-.5)));
   vec3 aurora=vec3(.21,.85,.86)*exp(-abs(.24-d.y+.092*sin(4.*d.x+clock*.17))*21.)*.46*billow;
   vec3 galaxy=mix(vec3(.038,.173,.32),vec3(.011,.012,.108),smoothstep(.06,.56,d.y));
   c=galaxy+aurora+.15*c*billow+vec3(.61,.96,1.)*(halo*.57+ring*.74+star*(.69+.26*sin(clock*2.+point*92.)));
 }
 c=mix(haze,c,smoothstep(-.035,.094,d.y));`)
  sky("  const fog = scene.fog",`  const fog = scene.fog
  const sunlight=haze.clone(),moonlight=new T.Color(0x4d78b7)`)
  sky('    update(t) {\n      clock.value = t',`    update(t,afterDark=false) {
      if(Boolean(night.value)!==afterDark){
        night.value=Number(afterDark)
        haze.copy(afterDark?moonlight:sunlight)
        fog.color.copy(haze)
      }
      clock.value = t`)
  sky(' c+=bounce*max(0.,1.-(p.y+11.)*.061)*.4;\n #endif\n gl_FragColor',` c+=bounce*max(0.,1.-(p.y+11.)*.061)*.4;
 #endif
 if(night>.5) c=c*vec3(.56,.65,.83)+vec3(.036,.052,.097)*(rim+lambert*.19);
 gl_FragColor`)
}
