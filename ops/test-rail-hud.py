"""Chromium DOM checks for the HUD, with WebGL and gameplay intentionally isolated.
Serve the checkout at 127.0.0.1:3022. Use test-treasure-rail.py to test the full game.
"""
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:3022/treasure-rail/'
SIZES = [(1920,1080), (1366,768), (844,390), (390,844), (667,375), (375,667),
         (768,1024), (1024,768), (320,568)]

# The real DOM, stylesheet, HUD, bank and image paths. Avoid GPU load
# so that every possible prompt can be checked in every viewport.
HARNESS = """
import {createHud} from './hud.js'
import {bank,choose} from './quiz.mjs'
import {zones} from './ride.mjs'
window.zoneNames = zones
window.hud = createHud(zones)
window.all = bank.flat().map(q => choose([q]))
window.s = {phase:'HOME', best:8531, q:all[0], stage:0, age:0, remain:5, side:0}
window.display = input => { Object.assign(s,input); hud.draw(s) }
display({})
"""

CHECK = """
async () => {
  const bad = []
  function check(test, tag) {
    if (!test) bad.push(tag)
  }
  function bounds(selector) {
    const node = document.querySelector(selector)
    const r = node.getBoundingClientRect()
    check(r.width > 0 && r.left >= -1 && r.top >= -1 &&
          r.bottom <= innerHeight+1 && r.right <= innerWidth+1, selector)
    return r
  }
  display({phase:'HOME'})
  check([...document.querySelectorAll('#menu button')].map(e=>e.id).join() ===
    'start,help,practice,ranksBtn', 'menu')
  for(const el of document.querySelectorAll('header > *, #menu button, #menu p, h1')) {
    const r = el.getBoundingClientRect()
    check(r.width > 0 && r.left >= -1 && r.top >= -1 &&
          r.bottom <= innerHeight+1 && r.right <= innerWidth+1, el.id || el.tagName)
    check(el.scrollWidth <= el.clientWidth+1, el.id + ' text overflow')
  }
  const timer = document.querySelector('#timer')
  check(!document.querySelector('#intro'), 'unexpected stage banner')
  const locations = [...document.querySelectorAll('#stages button')]
  check(locations.length === 5 && zoneNames.every((name,i)=>locations[i].textContent.includes(name)),
        'practice locations')
  for (const practice of [false,true]) {
    for (const stage of zoneNames.keys()) {
      for (const phase of stage ? ['RUNNING'] : ['INTRO','RUNNING']) {
        display({phase,stage,practice,age:.3})
        const text = document.querySelector('#game').innerText
        check(!/第[0-9０-９]+問|最終問題/.test(text) && !zoneNames.some(name=>text.includes(name)),
              'unexpected stage title '+stage)
        check(document.querySelector('#progress [aria-current]')?.textContent===String(stage+1),
              'progress '+stage)
      }
    }
    const chains = document.querySelector('#chains')
    const card = document.querySelector('#card')
    const question = document.querySelector('#question')
    const controls = document.querySelector('#controls')
    const left = document.querySelector('#left')
    display({phase:'QUESTION_INTRO',stage:0,age:.21,side:0,practice,reduced:practice})
    const rows = [...chains.querySelectorAll('i')]
    check(rows.length===2 && rows.every(el=>{
      const style = getComputedStyle(el)
      return style.backgroundImage.includes('links.webp') && style.backgroundRepeat==='repeat-x'
    }), 'one continuous texture per chain')
    check(card.hidden && question.hidden && controls.hidden && timer.hidden, 'chains first')
    for (const [age,offset] of [[0,1],[.105,.84375],[.21,.5],[.315,.15625],[.42,0]]) {
      display({age})
      const [top,bottom] = rows.map(el=>el.getBoundingClientRect())
      const inset = practice ? 0 : innerWidth*offset
      check(top.bottom<bottom.top && [top,bottom].every(r=>r.width>=innerWidth-1 && r.height>1),
            'two horizontal chains')
      check(Math.abs(top.left-inset)<1 && Math.abs(bottom.right-(innerWidth-inset))<1,
            'upper feeds from right and lower from left at '+age)
    }
    display({age:.52})
    check(!card.hidden && question.hidden && controls.hidden, 'timber swing')
    if (!practice) check(card.style.transform.includes('rotateX'), 'hinge motion')
    display({age:.64})
    check(!card.hidden && question.hidden && timer.hidden, 'slam first')
    display({age:.82})
    check(!question.hidden && question.textContent===s.q.q, 'question text')
    display({age:2.319})
    check(controls.hidden && timer.hidden, 'reading interval')
    display({age:2.45})
    const early = left.getBoundingClientRect()
    check(!controls.hidden && left.disabled && timer.hidden,'approaching panels')
    display({age:2.849})
    const late = left.getBoundingClientRect()
    if (!practice) check(early.width<late.width*.5 && early.left>late.left, 'perspective expansion')
    check(left.disabled && left.style.opacity==='1' && timer.hidden, 'settled before countdown')
    for (let i=0; i<5; i++) {
      for (const fraction of [0,.135,.999]) {
        display({phase:'ANSWERING',age:i+fraction,remain:5-i-fraction})
        check(!timer.hidden && timer.textContent===String(5-i), 'timer '+i)
        check(timer.style.backgroundPositionY===(4-i)*25+'%', 'digit '+i)
        const digit = bounds('#timer')
        check(bounds('#left').right <= digit.left && digit.right <= bounds('#right').left,
              'countdown clear of both photos')
        const stretch = digit.height / timer.offsetHeight
        if (!fraction) check(s.reduced ? Math.abs(stretch-1)<.02 : stretch>1.1, 'tick pulse')
      }
    }
  }
  display({phase:'ANSWERING', practice:false, reduced:false, age:.4, remain:4.6, side:0})
  const items = ['#prompt','#left','#right','#timer','#pause','#progress']
  const boxes = items.map(bounds)
  const [upper,lower] = [...document.querySelectorAll('#chains i')].map(el=>el.getBoundingClientRect())
  const [,panel,,digit,pause] = boxes
  const centerY=(digit.top+digit.bottom)/2
  check(getComputedStyle(timer).backgroundImage.includes('count.svg'), 'countdown loaded')
  check(Math.abs(centerY-(panel.top+panel.bottom)/2)<1, 'digit centered on panels')
  check(upper.top>=0 && lower.bottom<=Math.min(panel.top,digit.top),'chain bounds')
  check((pause.bottom<=upper.top || pause.top>=upper.bottom) && pause.bottom<=lower.top,'pause over chain')
  boxes.forEach((a,i)=>boxes.forEach((b,j)=>{
    if(i < j) check(a.right <= b.left || b.right <= a.left || a.bottom <= b.top ||
                    b.bottom <= a.top, [items[i],items[j]])
  }))
  const imgs = [...document.querySelectorAll('.face img')]
  const elements = [...document.querySelectorAll('#question,.face,.face b')]
  for (const q of all) {
    display({q})
    if (q.images) await Promise.all(imgs.map(img => img.decode()))
    for (const el of elements) {
      check(el.scrollWidth <= el.clientWidth+1 && el.scrollHeight <= el.clientHeight+1, [q.id,el.className])
    }
    check(imgs.every(img=>img.hidden===!q.images), q.id + ' images')
  }
  for(const [side,age] of [[-1,0],[1,4.999]]) {
    display({phase:'ANSWERING', stage:3, age, remain:5-age, side:0})
    const chosen = document.querySelector(side===1?'#right':'#left')
    const other = document.querySelector(side===1?'#left':'#right')
    check([chosen,other].every(b=>b.getAttribute('aria-pressed')==='false' && !b.disabled), 'available')
    display({phase:'ANSWER_LOCKED', age:0, remain:0, side})
    check(chosen.getAttribute('aria-pressed')==='true' && other.getAttribute('aria-pressed')==='false',
          'first input')
    check(timer.hidden && chosen.disabled && other.disabled, 'instant lock')
    check(document.querySelector('#reveal').hidden, 'result at lock')
    const controls = document.querySelector('#controls')
    const prompt = document.querySelector('#prompt')
    for (const t of [.34, 3.8, 3.83]) {
      display({age:t})
      const selected = bounds(side===1?'#right':'#left')
      check(Math.abs(selected.x+selected.width/2-innerWidth/2) < 1, 'selected centre '+t)
      check(!controls.hidden && !prompt.hidden && getComputedStyle(chosen).opacity==='1' &&
            getComputedStyle(prompt).opacity==='1','hold '+t)
      check(getComputedStyle(other).opacity==='0' && timer.hidden,'other '+t)
    }
    display({age:3.915})
    check(Math.abs(Number(getComputedStyle(chosen).opacity)-.5)<.01,'selected fade')
    display({phase:'SUSPENSE',age:0})
    check(controls.hidden && prompt.hidden, 'controls remain')
    check(document.querySelector('#reveal').hidden,'early reveal')
  }
  display({phase:'ANSWERING',age:4.999,remain:.001,side:0})
  display({phase:'ANSWER_LOCKED',age:.52,remain:0})
  check(timer.hidden && document.querySelector('#reveal').innerText.includes('時間切れ'), 'timeout')
  check(['#left','#right'].every(id=>{
    const button=document.querySelector(id)
    return button.disabled && button.getAttribute('aria-pressed')==='false' && button.style.opacity==='0'
  }), 'no selection on timeout')
  display({age:.965})
  check(Math.abs(Number(getComputedStyle(document.querySelector('#prompt')).opacity)-.5)<.01,'timeout fade')
  display({phase:'SUSPENSE',age:0})
  check(document.querySelector('#controls').hidden && document.querySelector('#reveal').hidden,'timeout end')
  const banner = document.querySelector('#reveal')
  const progress = document.querySelector('#hud')
  for (const phase of ['PLUNGE','RESCUE']) {
    for (const age of (phase==='PLUNGE'?[0,0.8,1.78,2.039]:[0,.45,1.46,2.359])) {
      display({phase,stage:3,age,practice:true,side:1})
      check(banner.hidden && progress.hidden && document.querySelector('#controls').hidden,
            'no early verdict at '+phase+' '+age)
    }
  }
  display({phase:'CORRECT',stage:3,age:.15})
  check(!banner.hidden && !document.querySelector('#stamp').hidden, 'verdict inside the temple')
  bounds('#stamp img')
  for (const [stage,practice,side,reduced,comfort] of [
    [0,true,1,false,false], [1,false,0,false,false], [3,false,0,true,false], [4,true,-1,false,true], [2,false,-1,false,false]
  ]) {
    const delay=[1570,1850,440,0,0][stage]
    const at=ms=>display({age:(ms+delay)/1000})
    display({phase:'WRONG',age:(1949+delay)/1000,stage,practice,side,reduced,comfort})
    check(banner.hidden && progress.hidden, 'before the game over cue')
    at(1950)
    check(!banner.hidden && progress.hidden && !document.querySelector('#pause').hidden,
          'hide only the progress and practice labels')
    const title = banner.querySelector('strong')
    const letters = [...title.querySelectorAll('i')]
    check(title.textContent==='GAME OVER' && letters.length===8, 'accessible two-word heading')
    check(banner.querySelector('span').textContent===(side?'':'時間切れ'), 'timeout label')
    check(letters.every(el => el.querySelector('svg use').getBBox().width>60), 'all seven letter dies available')
    const moving = !reduced && !comfort
    at(2140)
    if (moving) {
      check(letters[0].style.opacity==='1' && letters[1].style.opacity==='1' &&
        Number(letters[2].style.opacity)<1e-6, '95 ms cascade')
      const top = letters[0].getBoundingClientRect().top
      at(2180)
      check(letters[0].getBoundingClientRect().top>top, 'first strike 230 ms after the title starts')
      at(2215)
      check(Number(letters[0].querySelector('g').getAttribute('opacity'))>.75,'first impact sparks')
      at(2880)
      check(Number(letters[7].querySelector('g').getAttribute('opacity'))>.75,'last impact sparks')
      const paused = title.innerHTML
      at(2880)
      check(title.innerHTML===paused,'same clock preserves animation during pause')
    } else {
      check(letters.every(el => el.style.opacity==='1' && !el.style.transform &&
        el.querySelector('g').getAttribute('opacity')==='0'), 'static reduced effect')
      const still = title.innerHTML
      at(3400)
      check(title.innerHTML===still, 'no moving reflection with reduced effects')
    }
    at(4549)
    bounds('#reveal strong')
    if(!side) bounds('#reveal span')
    const boxes = letters.map(el => el.getBoundingClientRect())
    for(const [i,box] of boxes.entries()){
      check(box.width>60 && box.left>=-1 && box.right<=innerWidth+1 &&
        box.top>=0 && box.bottom<=innerHeight, 'game over bounds '+i)
      if(i>=4) check(box.top>boxes[i-4].bottom && Math.abs(box.left-boxes[i-4].left)<1, 'two rows '+i)
    }
    display({phase:'RESULT',age:0})
    display({phase:'RUNNING',age:0})
    check(banner.hidden && !progress.hidden && document.querySelector('#practiceTag').hidden===!practice,
          'restore progress on replay')
  }
  display({phase:'CORRECT',age:.15,reduced:false,comfort:false})
  check(banner.querySelector('#stamp').hidden===false && !banner.querySelector('i'), 'no leftover lettering')
  bounds('#stamp img')
  const burst = banner.querySelector('.burst')
  check(Number(getComputedStyle(burst).opacity)>.7, 'correct impact sparks')
  display({age:.44})
  check(getComputedStyle(burst).opacity==='0', 'sparks end before the highlight')
  check(Number(banner.style.getPropertyValue('--left-glint'))>.8, 'moving reflection')
  display({age:.15,comfort:true})
  check(getComputedStyle(burst).opacity==='0', 'comfort mode hides impact')
  display({age:.44,comfort:true})
  check(banner.style.getPropertyValue('--left-glint')==='0', 'comfort mode hides reflection')
  display({phase:'RUNNING',age:0,comfort:false})
  display({phase:'FINISH',age:.4})
  check(banner.querySelector('strong').textContent==='完全クリア！','clear text after a failure')
  check(bounds('#reveal strong').bottom<innerHeight*.35, 'treasure remains visible')
  for (const kind of ['settings','break','training','guide','ranks','result']) {
    if (kind==='result') {
      const history = all.slice(0,5).map(x=>({...x,ok:true,side:1}))
      const summary = document.querySelector('#summary')
      hud.result({practice:true,stage:4,history:[history[0]]})
      check(summary.hidden && !summary.textContent, 'practice result banner')
      check(document.querySelector('#log small')?.textContent===history[0].note, 'practice explanation')
      hud.close()
      hud.result({name:'探検家',practice:false,stage:4,score:8544,best:8544,clears:1,history})
      check(!summary.hidden && summary.textContent==='5 / 5 問正解　8,544 pt', 'score summary')
      check(document.querySelectorAll('#log small').length===5, 'answer explanations')
    }
    else hud.open(kind)
    bounds('#overlay')
    const dialog = document.querySelector('#overlay')
    check(dialog.scrollWidth <= dialog.clientWidth+1, kind + ' too wide')
    hud.close()
  }
  check(document.documentElement.scrollHeight===innerHeight, 'vertical scroll')
  return {questions: all.length, bad}
}
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium')
    page = browser.new_page(has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.route(URL+'game.js', lambda r: r.fulfill(content_type='text/javascript', body=HARNESS))
    page.goto(URL)
    for w,h in SIZES:
        page.set_viewport_size({'width': w,'height': h})
        result = page.evaluate(CHECK)
        assert not result['bad'], (w,h,result['bad'])
        print(f"{w}x{h} {result['questions']} questions OK",flush=True)
    assert not errors, errors
    browser.close()
