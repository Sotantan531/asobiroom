export function patchGame(edit) {
  const html=(n,v)=>edit('index.html',n,v)
  html('    <link rel="stylesheet" href="./style.css" />',`    <link rel="stylesheet" href="./style.css" />
    <link rel="stylesheet" href="./departure.css" />`)
  html('      <canvas id="world" aria-hidden="true"></canvas>',`      <canvas id="world" aria-hidden="true"></canvas>
      <canvas id="storybook" aria-hidden="true" hidden></canvas>`)
  html('          <button id="mute"',`          <button id="skyOptions" aria-label="画質と音の設定" hidden>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5H10M16 5H20M4 12H6M12 12H20M4 19H12M18 19H20"/>
              <circle cx="13" cy="5" r="2.6"/><circle cx="9" cy="12" r="2.6"/><circle cx="15" cy="19" r="2.6"/></svg>
          </button>
          <button id="mute"`)
  html('          <div class="row">\n            <button id="practice">',`          <button id="skyDoor">
            <svg viewBox="0 0 36 32" aria-hidden="true"><path d="M19 2L23 11L33 12L25 19L28 29L19 23L10 29L12 20L4 12L15 11Z" fill="#fee698" stroke="#f6b456"/>
              <path d="M3 25L20 14M7 8L11 3" stroke="#aefffa"/></svg>
            <strong>星図の特急</strong><span id="skyTag">ひとり・協力</span>
          </button>
          <div class="row">
            <button id="practice">`)
  html('      <div id="wind"></div>', '      <div id="skyGust" aria-hidden="true"><div id="wind"></div></div>')
  html('      <div id="wipe"></div>',`      <div id="wipe"></div>
      <div id="skyAlert" role="status" hidden></div>
      <section id="skyFilm" aria-label="冒険の映像室" hidden></section>`)
  html('    <dialog id="overlay">',`    <dialog id="skyStation" aria-label="星図の特急"></dialog>
    <dialog id="overlay">`)
  html('        <label>BGM',`        <label>全体の音量<input id="master" type="range" min="0" max="100" /></label>
        <label>BGM`)
  html('            <option value="2">高画質</option>\n          </select></label\n        >',`            <option value="2">高画質</option>
            <option value="max">最高画質</option>
            <option value="book">絵本・省電力</option>
          </select></label>
        <label>描画の上限<select id="skyFps">
          <option value="0">自動</option><option value="30">30 FPS</option>
          <option value="60">60 FPS</option><option value="120">120 FPS</option>
        </select></label>
        <p id="skyInfo" role="status"></p>`)
  html('        <button class="gold" data-close>続ける</button>',`        <button class="gold" id="skyClose" data-close>続ける</button>`)
  html('        <div class="row"><button id="review">',`        <button id="skyAgain" hidden>この冒険の映像・復習</button>
        <div class="row"><button id="review">`)
  html('      data-experimental','      data-experimental\n      data-check-entry')
  const main=(n,v)=>edit('game.js',n,v)
  main("import { createView } from './view.js'",`import { openView } from './screen.js'
import { junction } from './junction.js'
import { slot, legacy } from './persistence.mjs'`)
  main(`const saved = read(key)
const data = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}`,
    `const legacySlot = slot(key, () => ({}), legacy)
const data = legacySlot.value`)
  main(`const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {}
}`,`const save = () => {
  if (!legacySlot.save(data)) line?.warn(legacySlot.issue)
}`)
  main("let view,\n  phase", "let view, line,\n  phase")
  main("function updateHud(collected = false) {",`function updateHud(collected = false) {
  if (line?.hud(collected)) return`)
  main("    playing = !home && phase !== 'result'",`    playing = !home && !['result','station','film'].includes(phase)
  show('skyOptions',home)
  show('skyFilm',phase==='film')
  document.querySelector('header').hidden=phase==='film'`)
  main("function home() {",`function home() {
  line.home()`)
  main("function start(i = 0, training = false) {",`function start(i = 0, training = false) {
  line.classic(training)`)
  main("  intro.lastElementChild.textContent = zones[stage]",`  intro.lastElementChild.textContent = zones[stage]
  line.intro(intro)`)
  main(`  const recent = Array.isArray(data.recent) ? data.recent : []
  const q = choose(bank[stage], recent)
  data.recent = [...recent, q.id].slice(-70)
  save()`,`  const recent = Array.isArray(data.recent) ? data.recent : []
  const q = line.current?.q ?? choose(bank[stage], recent)
  if (!line.current) {
    data.recent = [...recent, q.id].slice(-70)
    save()
  }`)
  main("  round = new Round(q, stage, since, practice)",`  round = new Round(q, stage, since, practice)
  line.ask(round)`)
  main("  audio.play('switch')",`  line.turn(time)
  audio.play('switch')`)
  main("  lockedD = round.distance(round.at)",`  line.lock(round)
  lockedD = round.distance(round.at)`)
  main("  const count = history.filter((x) => x.ok).length",`  if (line.result()) return
  const count = history.filter((x) => x.ok).length`)
  main("  show('review', practice)",`  line.saved(score,win,practice)
  show('review', practice)`)
  main(`  if (['home', 'result'].includes(phase) || dialog.open) return
  room.pause()
  for (const k of ['music', 'effects']) $(k).value = room.levels[k]`,`  if (['home', 'result','film','station'].includes(phase) || dialog.open) return
  options()
}
function options() {
  room.pause()
  for (const k of ['master','music', 'effects']) $(k).value = room.levels[k]`)
  main("  $('quality').value = data.quality || 0",`  const home=phase==='home'
  $('skyClose').textContent=home?'決定':'続ける'
  $('break').querySelector('h2').textContent=home?'画質と音の設定':'ひとやすみ'
  $('break').querySelector('[data-home]').hidden=home
  view.options()`)
  main("  for (const k of ['music', 'effects'])\n",`  $('skyOptions').onclick=options
  for (const k of ['master','music', 'effects'])
`)
  main(`  $('quality').onchange = (e) => {
    view.quality((data.quality = +e.target.value))
    save()
  }`,`  view.onQuality(value => {
    data.quality = value
    save()
  })`)
  main("  const dismiss = () => (phase === 'result' ? home() : closePanel())",`  const dismiss = () => (phase === 'result' ? home() : closePanel())`)
  main("    if (dialog.open || e.metaKey || e.ctrlKey || e.altKey) return",`    if (dialog.open || $('skyStation').open || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (phase==='film') return line.key(e)`)
  main("    if (document.hidden) pause()",`    if (document.hidden) { pause(); line.suspend() }`)
  main("  addEventListener('blur', pause)", `  addEventListener('blur', pause)
  document.addEventListener('freeze', () => { pause(); line.suspend() })`)
  main("    view.dispose()",`    line.dispose()
    view.dispose()`)
  main("  $('world').addEventListener('webglcontextlost', pause)",`  view.onLoss(pause)`)
  main("    if (!lastFrame || !(clock.paused || phase === 'result')) return",`    if(phase==='film'||phase==='station')return line.resize()
    if (!lastFrame || !(clock.paused || phase === 'result')) return`)
  main("  if (clock.paused || phase === 'result') return",`  if (clock.paused || phase === 'result' || document.hidden) return
  if (phase==='film' || phase==='station') return line.tick(time)`)
  main("    if (practice) {\n      if (age >= 2.48)",`    if (practice || line.current && stage<4) {
      if (age >= 2.48)`)
  main("        reveal('完全クリア！', '５つの宝石がそろった！')",`        if(line.current)reveal('終点に到着！', '星の宝箱を開こう！')
        else reveal('完全クリア！', '５つの宝石がそろった！')`)
  main("  lastFrame = frame",`  line.frame(frame)
  lastFrame = frame`)
  main(`  view = createView($('world'), manual)
  if (data.quality) view.quality(data.quality)`,`  view = await openView(manual, data.quality)
  line = junction({
    view, room, clock, now, audio, manual, dialog, openPanel, closePanel, home, scene, set, gem,
    get reduced(){return reduced},
    get nickname(){return (!player?.loggedOut&&typeof player?.name==='string'&&player.name.slice(0,16))||''},
    get normalBest(){return data.best},
    get phase(){return phase},
    drive(row,rehearsal,total) {
      closePanel()
      score=total;history=[];practice=rehearsal
      audio.unlock();audio.music('ride');audio.play('start')
      launch(row.index,false)
    },
    stop(){
      scene('station',now())
      round=null
      $('wind').style.opacity='0'
      audio.run(0);audio.music('off')
    }
  })`)
  main("  show('loading', false)",`  show('loading', false)
  if (legacySlot.issue) line.warn(legacySlot.issue)`)
  main("  set('loading', '3D表示を開始できませんでした。WebGL 2 を有効にしてください。')",`  set('loading', 'ゲームを開始できません。通信を確認して再読み込みしてください。')`)
  const sound=(n,v)=>edit('audio.js',n,v)
  sound("      case 'tap':",`      case 'wrench':
        latch(0,-.27)
        voice(.023,.093,2100,1480,.045,.35)
        voice(.017,.077,330,187,.09,.22)
        break
      case 'couple':
        latch(0,.32)
        latch(.063,-.24)
        voice(.102,.44,1923,1865,.067,-.1,.63)
        voice(.101,.37,4050,3990,.032,.23,-.12)
        voice(.102,.46,980,3470,.112,-.65,.7,1.8,.057)
        break
      case 'stamp':
        voice(0,.084,209,86,.26,-.08)
        voice(.004,.112,1563,181,.22,.3,-.16,.65)
        voice(.071,.18,4208,2027,.052,.32,-.7,1.4)
        break
      case 'tap':`)
}
