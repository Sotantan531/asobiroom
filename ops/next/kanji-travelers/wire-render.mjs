// Keep the original vehicle, timer, perspective, gold text and compositor.
// The star keeper is only selected on the final crossing. Optional keepsakes
// leave the centre of the screen and the entire answer window unobstructed.
export function wireRender(change) {
  const edit = (a, b) => change('render.js', a, b)
  // Keep the original five samples on straight and shallow contours. A
  // broad hooked stroke (e.g. 心) needs two exact cubic subcurves to keep
  // its cap, outline, bevel and fracture geometry in agreement.
  edit(
    'export function letter(paths, complex) {',
    `function appendStroke(path, p) {
  if(p.length===2)return path.lineTo(...p)
  const {x,y}=path.currentPath.currentPoint
  const [a,b,c,d,e,f]=p, dx=e-x, dy=f-y
  const deviation=Math.max(Math.abs((a-x)*dy-(b-y)*dx), Math.abs((c-x)*dy-(d-y)*dx))
  if(deviation<=180*Math.hypot(dx,dy))return path.bezierCurveTo(...p)
  const u=(x+2*a+c)/4, v=(y+2*b+d)/4
  const r=(a+2*c+e)/4, s=(b+2*d+f)/4
  path.bezierCurveTo((x+a)/2,(y+b)/2,u,v,(u+r)/2,(v+s)/2)
  path.bezierCurveTo(r,s,(c+e)/2,(d+f)/2,e,f)
}
export function letter(paths, complex) {`,
  )
  edit(
    'for (const p of rest) p.length === 2 ? path.lineTo(...p) : path.bezierCurveTo(...p)',
    'for (const p of rest) appendStroke(path, p)',
  )
  edit('  let tunnel', '  let tunnel, customKeeper, companion, equipped=-1, nextArea, singleStage=false')
  // The old read-ahead always prepared the next district of this world.
  // A crossing changes worlds, and a single-word lesson ends here.
  change(
    'world.js',
    'export function world(scene, course, level) {',
    'export function world(scene, course, level, nextCourse=course) {',
  )
  change(
    'world.js',
    '  preloadWorld(course, level + 1)',
    '  if (nextCourse!=null) preloadWorld(nextCourse, level + 1)',
  )
  edit(
    '    env = world(background, course, stage)',
    '    env = world(background, course, stage, singleStage?null:nextArea?.[stage+1])',
  )
  edit('    if (stage < 3) preload(stage + 2)', '    if (!singleStage && stage < 3) preload(stage + 2)')
  edit(
    '    async load(c, level) {\n      const [model] = await Promise.all([vehicle(c), preload(level)])',
    `    museum() { return { canvas, renderer, resize, remove } },
    async load(c, level, { carry=false, star=false, charm=-1, path, single, current=()=>true }={}){
      const changeCharm=equipped!==charm
      const items=await Promise.allSettled([
        vehicle(c), preload(level),
        star?import('./whale.js'):null,
        changeCharm&&charm!==-1?import('./souvenirs.js'):null
      ])
      const model=items[0].value
      const error=items.find(r=>r.status==='rejected')
      if(error||!current()){
        remove(model)
        if(error) throw error.reason
        return
      }
      customKeeper=items[2].value?.whale
      singleStage=!!single
      nextArea=path
      if(changeCharm){
        remove(companion)
        companion=items[3].value?.souvenir(charm)
        if(companion)scene.add(companion)
        equipped=charm
      }`,
  )
  edit('      course = c\n      area = -1', '      course = c\n      if (!carry) area = -1')
  edit(
    '        foe = enemy(course, i)',
    '        foe = i===9 && customKeeper ? customKeeper() : enemy(course, i)',
  )
  edit(
    '      next = word = foe = ship = null',
    `      next = word = foe = ship = null
      remove(companion)
      customKeeper=companion=null
      nextArea=undefined
      singleStage=false
      equipped=-1`,
  )
  edit(
    '(boss ? (course === 0 || course === 3 ? 9 : 5.8) : 4.8)',
    '(boss ? (customKeeper ? 7.15 / max(fit,1) : course === 0 || course === 3 ? 9 : 5.8) : 4.8)',
  )
  edit('(boss ? 2.06 : 0.68)', '(boss ? customKeeper ? 1.76 : 2.06 : 0.68)')
  edit(
    '      if (foe.visible) foe.userData.update(t, urgency, phase, cast)',
    `      if (foe.visible) foe.userData.update(t, urgency, phase, cast, reduced)
      if (companion) {
        const display=travel ? 1-smooth(.71,1,trip) : win ? smooth(.26,.61,a)*(1-smooth(boss?3.67:1.09,boss?4.3:1.49,a)) : 0
        companion.visible=display>0
        if(companion.visible) {
          const orbit = reduced?0:.058 * sin(t * 2.21)
          companion.position.set(-1.57*fit, -1.12 + orbit, -4.2)
          companion.rotation.set(.081, reduced?0:.44*sin(t*2.37),.05)
          companion.scale.setScalar(.749*fit*display)
          companion.userData.update(t,reduced)
        }
      }`,
  )
  edit(
    '    wordBottom: () => bottom,',
    `    portrait(width,height) {
      if(!word || !env || !ship || !foe) throw Error('Portrait unavailable')
      const previous=quality
      try {
        quality=1
        cam.aspect=width/height
        cam.updateProjectionMatrix()
        renderer.setPixelRatio(1)
        renderer.setSize(width,height,false)
        // The attempt has finished. Recompose its actual final question and
        // area from the same 3D scene, omitting the private DOM overlays.
        previousPhase=undefined
        this.draw(last,'play',8200,7800,Infinity)
        const copy=document.createElement('canvas')
        copy.width=width
        copy.height=height
        copy.getContext('2d').drawImage(canvas,0,0)
        return copy
      } finally {
        quality=previous
        resize()
        previousPhase=undefined
      }
    },
    wordBottom: () => bottom,`,
  )
}
