// Keep Round, journey, the crew rules, every showcase URL and the 16 second
// answer clock in one place. The controller below adds no second game loop.
export function wireGame(change) {
  const edit = (a, b) => change('game.js', a, b)
  const after = (a, b) => edit(a, a + b)
  const before = (a, b) => edit(a, b + a)
  before(
    'const $ = (s)',
    `import { validLegacy, voyages } from './voyages.js'
const protectedKeys = new Set()
let mission=null
`,
  )
  edit(
    '    return JSON.parse(localStorage.getItem(key)) ?? fallback\n  } catch {\n    return fallback',
    `    const raw=localStorage.getItem(key)
    if(raw==null) return fallback
    const value=JSON.parse(raw)
    if(!validLegacy(key,value)) throw Error('Saved data requires a compatible reader')
    return value??fallback
  } catch {
    if(key==='kt.records'||key==='kt.history')protectedKeys.add(key)
    return fallback`,
  )
  edit(
    '  if (!testing)\n    try {\n      localStorage.setItem(key, JSON.stringify(data))\n    } catch {}',
    `  if (!testing && !protectedKeys.has(key))
    try {
      localStorage.setItem(key, JSON.stringify(data))
    } catch {
      if(key==='kt.records'||key==='kt.history')protectedKeys.add(key)
    }`,
  )
  before(
    'function menu() {',
    `let requestView
async function getView(){
  if(scene)return scene
  const canvas=$('#stage canvas')
  requestView??=import('./render.js').then(module=>module.view(canvas,testing))
  try {scene=await requestView; return scene}
  catch(error){requestView=null;throw error}
}
const voyage=voyages({bank,records,history,getView,players,menu,show,start,testing,
  blocked:()=>protectedKeys.size>0, calm:()=>gentle.checked})
`,
  )
  after(
    'function menu() {',
    `
  voyage.close()
  mission=null`,
  )
  after("  show('menu')", '\n  voyage.home()')
  after('  showRecords(records, names, bank)', '\n  voyage.book()')
  edit(
    'async function start(c, people, ref = false) {',
    `async function start(c, people, ref = false, plan=null) {
  voyage.close()
  mission=ref?null:plan
  voyage.depart(mission,ref)`,
  )
  edit(
    "    scene ??= await (await import('./render.js')).view($('canvas'), testing)",
    '    await getView()\n    if(request!==version)return',
  )
  edit(
    '    await scene.load(c, ref ? [1, 1, 3, 4][c] : 1)',
    `    const lesson=mission?.kind==='study'
    const first=lesson?mission.queue[mission.cursor]:null
    await scene.load(c,ref?[1,1,3,4][c]:(first?.level??1),
      voyage.options(false,()=>request===version))`,
  )
  edit(
    '    lives = crew.length === 1 ? 5 : crew.length\n    questions = deck(history)\n    index = 0',
    `    lives = lesson ? 1 : crew.length === 1 ? 5 : crew.length
    questions = first ? [] : mission?.questions??deck(history)
    index = first ? 3*(first.level-1) : 0
    if(first) questions[index]=first`,
  )
  edit('    await begin(false, ref)', '    await begin(false, ref || lesson)')
  edit(
    '  } catch (e) {\n    console.error(e)',
    `  } catch (e) {
    if(request!==version)return
    console.warn('Unable to prepare the selected area',e)`,
  )
  before(
    "    button('#load', '再読み込み'",
    `    button('#load', 'もう一度読み込む', () => start(c, people, ref, plan))
    button('#load', 'コース選択へ', menu)
`,
  )
  edit(
    '  if (!scene.ready(level)) {',
    `  const dest=mission?.path?.[level-1]??course
  if (dest!==course || !scene.ready(level)) {`,
  )
  edit(
    '      await scene.preload(level)',
    `      if(dest!==course) {
        await scene.load(dest,level,voyage.options(true,()=>version===current))
        if(current!==version)return
        course=dest
      }else await scene.preload(level)`,
  )
  edit('  if (!retry && !demo) {', '  if (!retry && !demo && !mission) {')
  edit(
    "  $('#number').textContent = index + 1 + ' / 10'",
    `  $('#number').textContent = mission?.kind==='study'?'練習':index+1+' / 10'`,
  )
  after(
    "  $('#arrival b').textContent = levelName(index)",
    `
  if(mission?.path) $('#arrival b').textContent = index===9?'星読みの大鯨':levelName(index)`,
  )
  after("  $('#pilot').textContent = crew.length > 1 ? crew[teamIndex] : ''", '\n  voyage.question(index)')
  // A paused or filled Web Animation can keep the detached glyph alive
  // through DocumentTimeline after impact or an interrupted volley.
  edit(
    '  for (const s of shots) s.node.remove()',
    '  for (const s of shots) { s.anim?.cancel(); s.node.remove() }',
  )
  before('      s.node.remove()', '      s.anim?.cancel()\n')
  edit(
    "  audio.music(boss ? null : lives === 1 ? 'danger' : course)",
    "  audio.music(boss ? null : lives===1 && mission?.kind!=='study' ? 'danger' : course)",
  )
  before(
    "    if (phase === 'pause') resume()",
    `    if(voyage.escape()) {e.preventDefault(); return}
`,
  )
  after("  $('#resume').hidden = false", "\n  voyage.hint(prior==='play'&&!round?.shot)")
  edit(
    "$('#retry').onclick = () => start(course, crew)",
    "$('#retry').onclick = () => voyage.retry(course,crew)",
  )
  after(
    '  journeyLog.log(index, teamIndex, e, round.start)',
    `
  if(!demo&&(e.type==='right'||(e.type==='hit'&&lives===1)))
    voyage.record(questions[index],course,index,journeyLog.logEntries)`,
  )
  edit(
    '    if (!boss) {\n      const i = index',
    "    if (!boss && mission?.kind!=='study') {\n      const current=version, i = index",
  )
  edit(
    "if (index === i && phase === 'play') scene.prepare",
    "if (current===version && index === i && phase === 'play' && questions[i+1]) scene.prepare",
  )
  edit('    if (boss) return result(true)', "    if (boss || mission?.kind==='study') return result(true)")
  edit('    records,\n    demo,\n    names,', '    records,\n    demo: demo||!!mission,\n    names,')
  edit(
    "  if (!demo) save('kt.records', finished)",
    `  if (!demo && !mission) save('kt.records', finished)
  if(!demo)voyage.result({win,course,questions,index,lives,crew,journeyLog,scoreTime,scene})
  else voyage.preview()`,
  )
  after(
    '        stats: scene?.stats(),',
    `
        course,
        mission:mission?.kind,
        day:mission?.day,`,
  )
}
