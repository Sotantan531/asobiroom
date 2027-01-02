"""Chromium DOM checks for the HUD, with WebGL and gameplay intentionally isolated.
Serve the checkout at 127.0.0.1:3022. Use test-treasure-rail.py to test the full game.
"""
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:3022/treasure-rail/'
SIZES = [(1920,1080), (1366,768), (1280,800), (844,390), (390,844), (667,375), (375,667),
         (768,1024), (1024,768), (820,820), (480,270), (320,568), (480,360), (420,315), (914,640)]

# The real DOM, stylesheet, HUD, bank and image paths. Avoid GPU load
# so that every possible prompt can be checked in every viewport.
HARNESS = """
import {createHud} from './hud.js'
import {bank,tripleBank,choose} from './quiz.mjs'
import {comparisons} from './comparisons.mjs'
import {zones} from './ride.mjs'
window.comparisons = comparisons
window.zoneNames = zones
window.hud = createHud(zones)
window.all = bank.flat().map(q => choose([q]))
window.third = tripleBank.flat().map((q,i) => choose([q], [], () => (i%3+.5)/3))
window.s = {phase:'HOME', best:8531, q:all[0], stage:0, age:0, remain:7.5, side:0}
window.display = input => { Object.assign(s,input); hud.draw(s) }
display({})
"""

CHECK = r"""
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
  display({phase:'HOME',age:0,waiting:true,comfort:false,reduced:false})
  const logo = document.querySelector('h1 img')
  await logo.decode()
  check(getComputedStyle(document.querySelector('h1')).opacity==='0', 'no logo before reveal')
  check(getComputedStyle(document.querySelector('#menu')).visibility==='hidden', 'no early input')
  bounds('#wake')
  display({age:.51,waiting:false})
  const far = bounds('h1').width
  display({age:.90})
  const hit = document.querySelector('h1').getBoundingClientRect().width
  check(hit>far*3, 'title zooms from tunnel')
  display({age:1.76})
  check(bounds('h1').width<hit, 'title settles after the impact')
  check(getComputedStyle(document.querySelector('#menu')).visibility==='visible', 'menu available')
  check(logo.naturalWidth/3===logo.naturalHeight && logo.alt==='2択ラッシュ',
        'wide title and readable alternative text')
  if(innerHeight<=550 && innerWidth>innerHeight)
    check(bounds('header').bottom<=bounds('h1').top, 'title clears the menu buttons')
  if(innerWidth<innerHeight)
    check(bounds('h1').width<=innerWidth*.95, 'margin at each end of the title')
  check([...document.querySelectorAll('#menu button')].map(e=>e.id).join() ===
    'start,help,practice,ranksBtn', 'menu')
  for(const el of document.querySelectorAll('header > *, #menu button, #modes span, h1')) {
    const r = el.getBoundingClientRect()
    check(r.width > 0 && r.left >= -1 && r.top >= -1 &&
          r.bottom <= innerHeight+1 && r.right <= innerWidth+1, el.id || el.tagName)
    check(el.scrollWidth <= el.clientWidth+1, el.id + ' text overflow')
  }
  display({triple:true})
  const thirdLogo = document.querySelector('h1 img:not([hidden])')
  await thirdLogo.decode()
  check(logo.hidden && thirdLogo.alt==='3択ラッシュ' &&
        document.querySelector('input[name=mode]:checked').value==='three','three-way title')
  const modes = bounds('#modes')
  check(modes.top>=bounds('h1').bottom-1 && modes.bottom<=bounds('#start').top,'mode selector spacing')
  display({triple:false})
  const timer = document.querySelector('#timer')
  // The SVG has transparent margins, especially on the narrow 1. Measure
  // the ink of each numeral, not just the bounding box of its CSS layer.
  const sprite = new Image()
  sprite.src = './ui/count.svg'
  await sprite.decode()
  const sheet = document.createElement('canvas')
  sheet.width=200
  sheet.height=1200
  const ctx=sheet.getContext('2d', {willReadFrequently:true})
  ctx.drawImage(sprite,0,0,200,1200)
  const ink = [0,1,2,3,4].map(row=>{
    const pixels=ctx.getImageData(0,row*240,200,240).data
    let first=200, last=0, green=0, yellow=0, white=0, navy=0
    for(let p=0;p<pixels.length;p+=4) if(pixels[p+3]>=128) {
      const x=(p/4)%200
      const y=Math.floor(p/800)
      const r=pixels[p],g=pixels[p+1],b=pixels[p+2]
      if (y<100 && g>150 && g-r>55 && b<130) green++
      if (y>140 && r>210 && g>219 && b<120) yellow++
      if (r>235 && g>235 && b>235) white++
      if (r<60 && g<70 && b>70) navy++
      first=Math.min(x,first)
      last=Math.max(x+1,last)
    }
    check(green>2200 && yellow>2500 && white>800 && navy>3700,'count palette '+(row+1))
    return [first/200,last/200]
  })
  const tally = document.querySelector('#progress')
  const tallyDone = () => [...tally.querySelectorAll('.done')].map(el=>+el.textContent)
  check(!document.querySelector('#intro'), 'unexpected stage banner')
  const locations = [...document.querySelectorAll('#stages button')]
  check(locations.length === 8 && zoneNames.every((name,i)=>locations.some(el=>el.textContent.includes(name) && +el.dataset.stage===i)) &&
        locations.filter(e=>e.hasAttribute('data-ice')).map(e=>e.dataset.stage).join()==='2,3,4',
        'practice locations')
  display({phase:'INTRO',age:.51})
  const start = bounds('#startSign')
  check(document.querySelector('#startSign strong').textContent==='START','departure sign')
  display({age:.91})
  check(document.querySelector('#startSign').getBoundingClientRect().top<start.top, 'sign rises')
  display({age:1.19})
  check(document.querySelector('#startSign').hidden, 'sign is gone before the chain breaks')
  for (const practice of [false,true]) {
    for (const stage of zoneNames.keys()) {
      for (const phase of stage ? ['RUNNING'] : ['INTRO','RUNNING']) {
        display({phase,stage,practice,age:.3})
        const text = document.querySelector('#game').innerText
        check(!/第[0-9０-９]+問|最終問題/.test(text) && !zoneNames.some(name=>text.includes(name)),
              'unexpected stage title '+stage)
        check(document.querySelector('#progress [aria-current]')?.textContent===String(stage+1),
              'progress '+stage)
        check(tallyDone().length===(practice?0:stage), 'only completed questions count '+stage)
        check(document.querySelector('#goal').hidden===practice &&
              document.querySelector('#practiceTag').hidden!==practice, 'goal or practice tag')
        check(tally.children.length===5 && [...tally.children].every((el,i)=>
              el.textContent===String(i+1) && getComputedStyle(el).backgroundImage.includes('gradient')),
              'five numbered lamps')
        check(tally.querySelectorAll('.current').length===1 &&
              getComputedStyle(tally.children[stage],'::after').borderBottomStyle==='solid',
              'marker identifies the current question without relying on color')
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
    const wood = getComputedStyle(card,'::before')
    check(wood.backgroundImage.includes('/timber.webp') && wood.borderImageSource==='none' &&
          wood.borderWidth==='0px', 'plain wood in both orientations')
    display({age:.82})
    check(!question.hidden && question.textContent===s.q.q, 'question text')
    display({age:2.319})
    check(controls.hidden && timer.hidden, 'reading interval')
    display({age:3.12})
    const fixed = ['#left','#right'].map(id=>bounds(id))
    function approach(age) {
      display({age})
      for (const [i,id] of ['#left','#right'].entries()) {
        const r = bounds(id), end = fixed[i]
        const transform = getComputedStyle(document.querySelector(id)).transform
        const m = new DOMMatrix(transform==='none' ? undefined : transform)
        check(m.is2D && !m.b && !m.c && m.a===m.d && m.a>0, 'faces straight ahead '+id)
        check(Math.abs(r.left+r.right-end.left-end.right)<.1 &&
              Math.abs(r.top+r.bottom-end.top-end.bottom)<.1, 'fixed centre '+id)
      }
      return bounds('#left')
    }
    const early = approach(2.42)
    check(!controls.hidden && left.disabled && timer.hidden,'approaching panels')
    const alpha = Number(left.style.opacity)
    const middle = approach(2.72)
    const approaching = approach(2.85)
    check(left.disabled && timer.hidden, 'no input at the former deadline')
    const late = approach(3.12)
    if (!practice) {
      check(early.width<late.width*.12 && alpha>.4,
            'both cards visible at a distance')
      check(middle.width>late.width*.46 && middle.width<late.width*.55 &&
            middle.width<approaching.width && approaching.width<late.width*.8 &&
            early.left>middle.left && middle.left>late.left, 'gradual approach')
    } else {
      check(early.width===late.width && early.left===late.left && alpha<.1, 'fade only')
    }
    check(approach(3.179).left===late.left, 'settled for 60 ms')
    check(left.disabled && left.style.opacity==='1' && timer.hidden, 'settled before countdown')
    for (const ice of [false,true]) {
      display({stage:4,ice,age:4.789})
      check(controls.hidden && timer.hidden, 'parcel opens first')
      for (const age of [4.89,5.165,5.54]) approach(age)
      check(left.disabled && timer.hidden, 'parcel reveal before countdown')
    }
    display({stage:0,ice:false,age:3.179})
    for (let i=0; i<5; i++) {
      for (const fraction of [0,.025,.07,.25,.5,.75,.85,.91,.95,.98,.999]) {
        display({phase:'ANSWERING',age:(i+fraction)*1.5,remain:(5-i-fraction)*1.5})
        check(!timer.hidden && timer.textContent===String(5-i), 'timer '+i)
        check(timer.style.backgroundPositionY===(4-i)*25+'%', 'digit '+i)
        const digit = bounds('#timer')
        const scale = digit.height / timer.offsetHeight
        const opacity = Number(timer.style.opacity)
        if (s.reduced || (fraction>=.07 && fraction<=.85)) {
          const [lo,hi]=ink[4-i]
          const a=bounds('#left'), b=bounds('#right')
          const overlaps=[a.right-(digit.left+lo*digit.width),digit.left+hi*digit.width-b.left]
          check(overlaps.every(v=>v>a.width*.01 && v<a.width*.06) &&
                Math.abs(overlaps[0]-overlaps[1])<1, 'symmetric edge overlap '+(5-i))
          for (const [x,id] of [[a.right-1,'left'],[b.left+1,'right']])
            check(document.elementFromPoint(x,digit.top+digit.height/2)?.closest('button')?.id===id,
                  'digit passes input through to '+id)
          check(Math.abs(scale-1)<.012 && opacity===1,'settled digit')
          check(Math.abs(digit.height/a.height-.5)<.02,'count size follows cards')
        } else if (!fraction) check(scale<.45 && opacity===0, 'enters from the distance')
        else if (fraction===.025) check(scale>.8 && scale<.9 && opacity>.45 && opacity<.55,'soft approach')
        else if (fraction===.91) check(scale>1.12 && opacity>.45 && opacity<.6,'forward drift')
        else if (fraction===.95) check(scale>1.22 && opacity<.15,'expanding fade')
        else if (fraction>=.98) check(scale>1.29 && opacity===0,'clear frame at the boundary')
      }
    }
    const visible = () => [...document.querySelectorAll('#game > :not([hidden])')].map(e=>e.id)
    const withoutDigit = visible().filter(id=>id!=='timer')
    for (const elapsed of [0,.499,.5,.999,1,1.499,1.5,1.999,2,2.499]) {
      display({age:7.5+elapsed,remain:0})
      check(timer.hidden && !controls.hidden && !left.disabled && !document.querySelector('#right').disabled,
            'answering during the buzzer')
      check(visible().join()===withoutDigit.join(), 'audio only, no extra marks')
    }
  }
  display({phase:'ANSWERING', practice:false, reduced:false, age:.4, remain:7.1, side:0})
  const items = ['#prompt','#left','#right','#timer','#pause','#hud']
  const boxes = items.map(bounds)
  const goal = bounds('#goal'), row = bounds('#progress')
  check(goal.bottom<=row.top && row.left<innerWidth*.06 && row.bottom>innerHeight*.92,
        'goal and progress grouped at lower left')
  check([...tally.children].every(el=>el.clientWidth>=19 && el.scrollWidth<=el.clientWidth+1),
        'digits readable at phone widths')
  const [upper,lower] = [...document.querySelectorAll('#chains i')].map(el=>el.getBoundingClientRect())
  const [,panel,,digit,pause] = boxes
  const buttons = [...document.querySelectorAll('#controls button:not([hidden])')]
  check(buttons.length===2 && document.querySelector('#middle').disabled,'no centre in two-way mode')
  check(buttons.every(b=>getComputedStyle(b,'::after').backgroundImage.includes('answer.svg')),
        'studded metal frames on both choices')
  check(Math.abs(panel.width-panel.height)<1 && Math.abs(boxes[2].width-boxes[2].height)<1,
        'square choices')
  for (const pseudo of ['::before','::after']) {
    check(parseFloat(getComputedStyle(document.querySelector('#question'),pseudo).width)>0,
          'board arrows '+pseudo)
  }
  const centerY=(digit.top+digit.bottom)/2
  check(getComputedStyle(timer).backgroundImage.includes('count.svg'), 'countdown loaded')
  check(Math.abs(centerY-(panel.top+panel.bottom)/2)<1, 'digit centered on panels')
  check(upper.top>=0 && lower.bottom<=Math.min(panel.top,digit.top),'chain bounds')
  check((pause.bottom<=upper.top || pause.top>=upper.bottom) && pause.bottom<=lower.top,'pause over chain')
  boxes.forEach((a,i)=>boxes.forEach((b,j)=>{
    if(j===3 && (i===1 || i===2)) return // digit and frame edges checked above
    if(i < j) check(a.right <= b.left || b.right <= a.left || a.bottom <= b.top ||
                    b.bottom <= a.top, [items[i],items[j]])
  }))
  const imgs = buttons.map(el=>el.querySelector('img'))
  const elements = [document.querySelector('#question'), ...buttons.flatMap(el=>[...el.querySelectorAll('.face,b')])]
  display({age:1.13,remain:6.37})
  const settled = bounds('#timer')
  const facts = document.querySelector('#explanation')
  const checkFacts = (q, failed=false) => {
    display({phase:'TRANSITION', age:.16, q})
    const frame = bounds('#explanation')
    const hud = bounds('#hud')
    check(frame.left>=hud.right-1 || frame.bottom<=hud.top+1, q.id+' lamps clear of facts')
    const pair = comparisons[q.id]
    const labels = [...facts.querySelectorAll('b')].map(el=>el.textContent)
    check(labels.join() === (pair ? q.options.join() : q.correct), q.id+' accurate caption order')
    const images = facts.querySelectorAll('img')
    const shown = !failed && q.images && (!pair || q.images[0]!==q.images[1])
    check(images.length===(shown ? labels.length : 0),q.id+' photos on board')
    images.forEach((img,i)=>check(img.getAttribute('src')===q.images[q.options.indexOf(labels[i])],
                                q.id+' picture follows label'))
    if (pair) {
      const values = [...facts.querySelectorAll('strong')].map(el=>el.textContent)
      check(values.length===2 && values[q.right===-1?0:1]===pair[0] &&
            values[q.right===-1?1:0]===pair[1], q.id+' comparison values')
      check(facts.querySelector('em')?.textContent===pair[2], q.id+' footnote')
    } else check(facts.querySelector('p')?.textContent===q.note, q.id+' explanation')
    for(const el of facts.querySelectorAll('b,strong,p,em')) {
      const r=el.getBoundingClientRect(), parent=el.parentElement.getBoundingClientRect()
      check(r.left>=parent.left-1 && r.right<=parent.right+1 && r.top>=parent.top-1 && r.bottom<=parent.bottom+1 &&
            el.scrollWidth<=el.clientWidth+2, [q.id,el.tagName,'fact overflow'])
    }
    display({phase:'ANSWERING',age:1.13})
    check(facts.hidden,q.id+' old facts hidden')
  }
  for (const q of all) {
    display({q})
    if (q.images) await Promise.all(imgs.map(img => img.decode()))
    for (const el of elements) {
      check(el.scrollWidth <= el.clientWidth+1 && el.scrollHeight <= el.clientHeight+1, [q.id,el.className])
    }
    if(innerWidth>=461 && innerWidth/innerHeight>1.1) {
      const lines=elements[0].querySelectorAll('span')
      if (lines.length===2) check(lines[0].offsetTop===lines[1].offsetTop,q.id+' landscape question')
    }
    check(imgs.every(img=>img.hidden===!q.images), q.id + ' images')
    check(buttons.every((el,i)=>el.getAttribute('aria-label')===q.options[i] &&
          el.querySelector('b').textContent===q.options[i]), q.id+' option text')
    check(buttons[0].querySelector('b').getBoundingClientRect().right<=settled.left &&
          buttons[1].querySelector('b').getBoundingClientRect().left>=settled.right,
          q.id+' numeral covers answer text')
    checkFacts(q)
    if (!q.images) continue
    // Lose just one file. Both panels should stay readable, and the next
    // question must be able to show its own photos again.
    imgs[q.right===1?1:0].dispatchEvent(new Event('error'))
    check(imgs.every(img=>img.hidden && !img.hasAttribute('src')), q.id+' both pictures removed')
    check(buttons.every((el,i)=>el.innerText.replace(/[\r\n]/g,'')===q.options[i]),
          q.id+' answer labels intact after error')
    check(elements.every(el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1),
          q.id+' text fits after error')
    if (q.id==='deck' || q.id==='noodles') checkFacts(q, true)
  }
  display({q:third[0],triple:true})
  const three = [...document.querySelectorAll('#controls button:not([hidden])')]
  const frames = three.map(el=>bounds('#'+el.id))
  const pictures = three.map(el=>el.querySelector('img'))
  const text = [...document.querySelectorAll('#question,.face,.face b')]
  const fits = el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1
  check(three.map(el=>el.id).join()==='left,middle,right','three panels visible')
  check(frames[0].right<frames[1].left && frames[1].right<frames[2].left &&
        frames.every(r=>Math.abs(r.top-frames[0].top)<1 && r.top>=bounds('#prompt').bottom-1 &&
        r.bottom<=bounds('#hud').top+1),'three panels do not obstruct each other')
  const lowerRight = id=>{
    const r=bounds(id)
    check(r.left>innerWidth*.7 && r.top>=frames[2].bottom-1 && r.top>innerHeight*.66,id+' lower right')
  }
  for (let i=0;i<5;i++) for (const fraction of [.025,.5,.91,.98]) {
    display({age:(i+fraction)*1.5,remain:(5-i-fraction)*1.5})
    check(timer.textContent===String(5-i),'three-way digit '+i)
    lowerRight('#timer')
  }
  for (const [index,side] of [-1,2,1].entries()) {
    display({phase:'ANSWER_LOCKED',side,age:.15,lockedRemain:5.2})
    lowerRight('#countExit')
    display({age:.4})
    const r=bounds('#'+three[index].id)
    check(Math.abs(r.left+r.width/2-innerWidth/2)<1 && three.every((b,i)=>
      b.disabled && b.style.opacity===String(Number(i===index)) &&
      b.getAttribute('aria-pressed')===String(i===index)),'lock '+side)
    display({phase:'ANSWERING',side:0,age:1.13,remain:6.37})
  }
  for(const q of third) {
    display({q})
    if(q.images) await Promise.all(pictures.map(img=>img.decode()))
    check(text.every(fits), q.id+' labels overflow')
    check(three.every((b,i)=>!b.disabled && b.getAttribute('aria-label')===q.options[i] &&
          b.querySelector('b').textContent===q.options[i] && pictures[i].hidden===!q.images &&
          (!q.images || pictures[i].getAttribute('src')===q.images[i])), q.id+' card order')
    checkFacts(q)
    if(!q.images) continue
    pictures[1].dispatchEvent(new Event('error'))
    check(text.every(fits) && pictures.every(img=>img.hidden && !img.hasAttribute('src')) &&
          three.every((b,i)=>b.querySelector('b').textContent===q.options[i]), q.id+' missing middle photo')
    if(q.id==='tri-pouch') checkFacts(q,true)
  }
  display({q:all.find(q=>q.id==='deck'),triple:false})
  check(three[1].hidden && three[1].disabled && !pictures[1].hasAttribute('src'),'switch back')
  await Promise.all(imgs.map(img=>img.decode()))
  check(imgs.every(img=>!img.hidden && img.naturalWidth>0), 'pictures restored on next question')
  for(const [side,age] of [[-1,0],[1,7.499],[-1,.45]]) {
    display({phase:'ANSWERING', stage:3, age, remain:7.5-age, side:0})
    const chosen = document.querySelector(side===1?'#right':'#left')
    const other = document.querySelector(side===1?'#left':'#right')
    check([chosen,other].every(b=>b.getAttribute('aria-pressed')==='false' && !b.disabled), 'available')
    const initial = chosen.getBoundingClientRect()
    display({phase:'ANSWER_LOCKED', age:0, remain:0, side, lockedRemain:7.5-age})
    check(chosen.getAttribute('aria-pressed')==='true' && other.getAttribute('aria-pressed')==='false',
          'first input')
    check(timer.hidden && chosen.disabled && other.disabled, 'instant lock')
    check(document.querySelector('#reveal').hidden, 'result at lock')
    if (age===.45) {
      const exit = document.querySelector('#countExit')
      check(!exit.hidden && exit.textContent==='5', 'exit keeps the chosen instant')
      display({age:.09})
      check(Number(exit.style.opacity)===.5 && bounds('#countExit').height>exit.offsetHeight*1.13, 'fade on choice')
      display({age:.18})
      check(exit.hidden,'exit removed')
    }
    const controls = document.querySelector('#controls')
    const prompt = document.querySelector('#prompt')
    for (const t of [0,.085,.17,.255,.34,3.8]) {
      display({age:t})
      const card=chosen.getBoundingClientRect()
      check(Math.abs(card.top-initial.top)<1 && Math.abs(card.width-initial.width)<1,'level slide at '+t)
      check(getComputedStyle(chosen,'::after').filter==='none','neutral frame before the verdict')
    }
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
  display({phase:'ANSWERING',age:7.499,remain:.001,side:0})
  display({phase:'ANSWER_LOCKED',age:.52,remain:0,lockedRemain:0})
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
  for(const practice of [false,true]){
    for(const stage of zoneNames.keys()){
      display({phase:'ANSWER_LOCKED',age:.8,side:-1,practice,stage})
      check(!progress.hidden && !tallyDone().includes(stage+1), 'no reveal at lock '+stage)
      display({phase:stage===4?'VAULT':'CORRECT',age:.12,reduced:practice,comfort:false})
      check(banner.hidden===(stage===4) && document.querySelector('#stamp').hidden===(stage===4),
            'only the first four questions have a verdict stamp')
      const filter = () => tally.children[stage].style.filter
      const light = filter()
      check(practice ? !light : light.includes('brightness'), 'new lamp respects reduced motion')
      display({age:.12})
      check(filter()===light,'pause holds the lamp brightness')
      display({age:.45})
      check(!filter(), 'red lamp settles')
      const done = practice ? [stage+1] : Array.from({length:stage+1},(_,i)=>i+1)
      check(!progress.hidden && String(tallyDone())===String(done), 'show completed marks '+stage)
      check(tally.getAttribute('aria-label').includes(done.length+'問正解'), 'correct total '+stage)
      check(getComputedStyle(tally.children[stage]).color==='rgb(209, 9, 37)',
            'correct digit turns red')
    }
  }
  for (const age of [0,.14,1.659,1.66,2.96,4.249]) {
    display({phase:'VAULT',stage:4,practice:false,age})
    check(banner.hidden && facts.hidden && document.querySelector('#goal').hidden,
          'no prompt, stamp or facts over the treasure')
  }
  display({phase:'FINISH',stage:4,practice:false})
  check(!banner.hidden && banner.querySelector('strong').textContent==='CLEARED' &&
        banner.querySelector('#stamp').hidden && facts.hidden, 'only CLEARED at the end')
  check(!progress.hidden && tallyDone().length===5, 'all five visible at the treasure')
  display({phase:'RUNNING',stage:0})
  check(tallyDone().length===0, 'fresh tally on replay')
  for (const phase of ['PLUNGE','RESCUE']) {
    for (const age of (phase==='PLUNGE'?[0,0.8,1.78,2.04,2.86,3.119]:[0,.45,1.46,2.359])) {
      display({phase,stage:3,age,practice:true,side:1})
      check(banner.hidden && progress.hidden && facts.hidden && document.querySelector('#controls').hidden,
            'no early verdict at '+phase+' '+age)
    }
  }
  display({phase:'CORRECT',stage:3,age:.15})
  check(!banner.hidden && !document.querySelector('#stamp').hidden, 'verdict inside the temple')
  bounds('#stamp img')
  for (const [stage,practice,side,reduced,comfort] of [
    [0,true,1,false,false], [1,false,0,false,false], [3,false,0,true,false], [4,true,-1,false,true], [2,false,-1,false,false]
  ]) {
    const delay=[1570,1850,1520,0,0][stage]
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
  display({phase:'CORRECT',age:.025,reduced:false,comfort:false})
  check(banner.querySelector('#stamp').hidden===false && !banner.querySelector('i'), 'no leftover lettering')
  const small = bounds('#stamp img')
  const flash = banner.querySelector('.flash')
  display({age:.14})
  const full = bounds('#stamp img')
  check(full.width>small.width*3 && full.y+full.height/2<small.y+small.height/2,'verdict rushes up')
  check(getComputedStyle(flash).opacity==='0' && facts.hidden, 'hold first frame')
  display({age:.37})
  const reflection=flash.getAttribute('transform')
  check(Number(getComputedStyle(flash).opacity)>.95, 'rotating glint')
  display({age:.37})
  check(flash.getAttribute('transform')===reflection,'pause holds reflection')
  display({age:.47})
  check(flash.getAttribute('transform')!==reflection,'reflection turns')
  display({age:1.5})
  check(getComputedStyle(flash).opacity==='0' && bounds('#stamp img').width===full.width,'hold still')
  display({age:1.65})
  check(bounds('#stamp img').width>full.width*1.2,'enlarge on cut')
  display({age:.37,comfort:true})
  check(getComputedStyle(flash).opacity==='0' && bounds('#stamp img').width===full.width,'comfort still')
  display({phase:'TRANSITION',age:0})
  check(banner.hidden && !facts.hidden,'explanation replaces verdict')
  display({phase:'RUNNING',age:0,comfort:false})
  check(facts.hidden,'explanation ends before next prompt')
  display({phase:'FINISH',stage:4,age:.4})
  check(banner.querySelector('strong').textContent==='CLEARED','clear text after a failure')
  check(banner.querySelectorAll('strong i').length===7, 'one gold letter per die')
  display({age:2.1})
  const clearRow=[...banner.querySelectorAll('strong i')].map(node=>node.getBoundingClientRect())
  check(clearRow.every(r=>Math.abs(clearRow[0].y-r.y)<.1 && r.right<=innerWidth),'all clear letters in one row')
  check(clearRow[0].left>=0,'first clear letter visible')
  check(bounds('#reveal strong').bottom<innerHeight*.35, 'treasure remains visible')
  for (const kind of ['settings','break','training','guide','ranks','result']) {
    if (kind==='result') {
      const history = all.slice(0,5).map(x=>({...x,ok:true,side:1}))
      const summary = document.querySelector('#summary')
      hud.result({practice:true,stage:4,history:[history[0]]})
      check(summary.hidden && !summary.textContent, 'practice result banner')
      check(document.querySelector('#result h2').textContent==='練習結果','no second verdict after practice clear')
      check(document.querySelector('#log small')?.textContent===history[0].note, 'practice explanation')
      hud.close()
      hud.result({name:'探検家',practice:false,stage:4,score:8544,best:8544,clears:1,history})
      check(!summary.hidden && summary.textContent==='5 / 5 問正解　8,544 pt', 'score summary')
      check(document.querySelectorAll('#log small').length===5, 'answer explanations')
      const log = document.querySelector('#log')
      check(log.scrollTop===0, 'all correct starts at the first explanation')
      hud.close()
      history[4] = {...all.find(q=>q.id==='island-count'),ok:false,side:1}
      hud.result({practice:false,stage:4,score:7150,best:8544,clears:1,history})
      check(log.lastElementChild.querySelector('small')?.textContent===history[4].note &&
            log.scrollHeight-log.scrollTop<=log.clientHeight+1, 'show the missed comparison on entry')
    }
    else hud.open(kind)
    bounds('#overlay')
    const dialog = document.querySelector('#overlay')
    check(dialog.scrollWidth <= dialog.clientWidth+1, kind + ' too wide')
    hud.close()
  }
  check(document.documentElement.scrollHeight===innerHeight, 'vertical scroll')
  return {questions: all.length+third.length, bad}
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
