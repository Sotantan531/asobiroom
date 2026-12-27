import { geometry,pose } from './lines.mjs'
import { zones,clamp } from './ride.mjs'
import { $, make, fmt } from './station.js'

const views=['追走','正面','空撮','車上'], speeds=[1,.5,.25,2]
const path=$('skyFilm')
function css(){
  if($('skyMovieStyle'))return Promise.resolve()
  const link=make(document.head,'link')
  link.id='skyMovieStyle';link.href='./film.css';link.rel='stylesheet'
  return new Promise((resolve,reject)=>{
    link.onload=resolve
    link.onerror=()=>{link.remove();reject(Error('Film stylesheet unavailable'))}
  })
}
function controls(){
  path.innerHTML=`
    <div class="railHeading">
      <button id="skyReturn">‹ 戻る</button>
      <div>
        <b id="skyFilmName"></b>
        <small id="skyCaption"></small>
      </div>
      <select id="skyScene" aria-label="駅を選択"></select>
    </div>
    <button id="skyFold" aria-label="操作パネルを隠す" aria-pressed="false" title="操作パネルの表示を切り替え">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16"/>
        <path class="focus" d="M8 12Q12 6 16 12Q12 18 8 12Z"/>
      </svg>
    </button>
    <div id="skyConsole">
      <div class="railControls">
        <button id="skyRoll">再生</button>
        <input id="skyCursor" type="range" min="0" step="1" aria-label="再生位置" />
        <output id="skyTime" for="skyCursor"></output>
      </div>
      <div class="railControls railKeys">
        <button id="skyMinus" aria-label="0.1秒前へ">－</button>
        <button id="skyPlus" aria-label="0.1秒後へ">＋</button>
        <button id="skySpeed">×1</button>
        <select id="skyMarks" aria-label="場面を選択"></select>
        <button id="skyAngle" title="視点の切替">追走</button>
      </div>
      <div class="railControls">
        <button id="skyPhoto">画像にする</button>
        <button id="skyVideo">動画にする</button>
      </div>
      <div id="skyCaution" role="status" hidden></div>
    </div>`
}
export async function cinema(api){
  await css()
  controls()
  const { view,clock,next,set,audio }=api
  const playhead=$('skyCursor')
  let recording=null,busy=false,event=null,back=null,current,g,side,track=0,
    rate=0,camera=0,since=0,cursor=0,playing=false,job=0
  function message(text=''){
    $('skyCaution').hidden=!text
    set('skyCaution',text)
  }
  function fold(folded){
    path.querySelector('.railHeading').hidden=folded
    $('skyConsole').hidden=folded
    $('skyFold').setAttribute('aria-pressed',String(folded))
    $('skyFold').setAttribute('aria-label',folded?'操作パネルを表示':'操作パネルを隠す')
  }
  function stop(){
    if(job)clock.cancelAnimationFrame(job)
    job=0;playing=false
    set('skyRoll','再生')
  }
  function close(){
    stop()
    event=back=recording=current=g=null
    busy=false;path.inert=false
    message()
  }
  function paint(still=false){
    if(!event||document.hidden)return
    const frame=pose(current,g,cursor,api.reduced)
    if(event.run)frame.night={
      zone:track,escort:current.take.escort??-1,
      rapid:current.track===1,star:event.rows.slice(0,track).filter(row=>row.ok).length
    }
    frame.lens=camera
    const before=recording?view.stats().draws:0
    if(still)view.still(frame)
    else view.draw(frame)
    if(recording&&before!==view.stats().draws)recording.copy(view.canvas)
    playhead.value=String(Math.round(cursor))
    const time=(cursor/1000).toFixed(1)+'秒'
    set('skyTime',time)
    playhead.setAttribute('aria-valuetext',time)
    const answer=frame.side===1?'右':frame.side===-1?'左':'未選択'
    const phase=cursor>=g.impact?(current.ok?'正解':current.take.side?'不正解':'時間切れ'):
      cursor>=current.take.at?'決定':'選択中'
    set('skyCaption',answer+' ・ '+phase+' ・ '+fmt(current.points)+' pt')
    side=frame.side
    const mark=Array.from($('skyMarks').options).find(o=>o.value&&Math.abs(+o.value-cursor)<.5)
    $('skyMarks').value=mark?.value||''
  }
  function jump(t){
    stop();cursor=clamp(t,g.end);paint(true)
  }
  function loop(){
    if(!event||!playing||document.hidden)return stop()
    const time=clock.performance.now(),delta=Math.max(0,time-since)
    since=time
    const previous=cursor
    cursor=Math.min(g.end,cursor+delta*(recording?.speed??speeds[rate]))
    if(!recording){
      if(previous<g.impact&&cursor>=g.impact)audio.play(current.ok?'gem':'break')
      else if(previous<current.take.at&&cursor>=current.take.at)audio.play('rush')
      else if(side!==pose(current,g,cursor,true).side)audio.play('switch')
    }
    paint(cursor===g.end)
    if(cursor===g.end)return stop()
    job=clock.requestAnimationFrame(loop)
  }
  function play(restart=false){
    if(playing)return stop()
    if(restart||cursor>=g.end-.25)cursor=0
    playing=true;set('skyRoll','停止');since=clock.performance.now()
    job=clock.requestAnimationFrame(loop)
  }
  function choose(index){
    stop()
    track=index
    current=event.rows[index]
    g=geometry(current)
    view.load(current.index)
    set('skyFilmName',zones[current.index])
    $('skyScene').value=String(index)
    playhead.max=String(Math.ceil(g.end))
    const marks=$('skyMarks')
    marks.replaceChildren()
    make(marks,'option','場面').value=''
    const add=(t,text)=>{make(marks,'option',text).value=String(t)}
    add(0,'出題')
    current.take.turns.slice(0,12).forEach(([t,s],i)=>add(t,(i+1)+'回目・'+(s===-1?'左':'右')))
    add(current.take.at,'決定');add(g.branch,'分岐')
    add(g.impact,'判定')
    const moment=g.impact+(current.ok?1240:635)
    add(moment,current.ok?'宝石':'崩落')
    if(current.index===4&&current.ok)add(g.end-1220,'宝箱')
    message(current.take.partial?'選び直しが多いため途中の一部を省略しています。':'')
    jump(current.index===4&&current.ok?g.end-1220:moment)
  }
  function open(item,index,returnTo){
    back=returnTo;event=item
    fold(false)
    rate=camera=0
    set('skySpeed','×1');set('skyAngle',views[0])
    const stages=$('skyScene')
    stages.replaceChildren()
    event.rows.forEach((r,i)=>{make(stages,'option','第'+(i+1)+'駅').value=String(i)})
    $('skyVideo').hidden=!next||!window.MediaRecorder||!view.canvas.captureStream
    api.scene('film',api.now())
    choose(index)
  }
  function key(e){
    if(!event||busy||recording||document.querySelector('dialog[open]'))return
    if(e.key==='Escape'){
      e.preventDefault()
      if($('skyConsole').hidden)fold(false)
      else back()
      return
    }
    if(e.target.matches('input,button,select'))return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();jump(cursor+(e.shiftKey?1000:100)*(e.key==='ArrowLeft'?-1:1))
    }else if(e.code==='Space'){e.preventDefault();play()}
  }
  async function exportFrame(video){
    if(busy||!event||recording)return
    const item=event,source=current
    stop();busy=true
    try{
      const module=await import('./booth.js')
      if(item!==event||source!==current)return
      if(!video){
        paint(true)
        return module.picture(api,item,current)
      }
      const saved=cursor
      const clip=module.camera(view.canvas,event,current)
      const start=Math.max(0,current.take.at-850)
      const duration=Math.min(9500,g.end-start+330)
      await next.highlight({
        canvas:clip.canvas,label:'トロッコラッシュ！',duration,
        start(){
          if(item!==event||current!==source)return
          path.inert=true
          recording={...clip,speed:(g.end-start)/(duration-360)}
          cursor=start
          paint(true)
          play()
        },
        end(){
          if(item!==event||current!==source)return
          recording=null;path.inert=false
          jump(saved)
        }
      })
    }catch{if(event)message('書き出せません。通信状態と空き容量を確認してください。')}
    finally{busy=false}
  }
  $('skyFold').onclick=()=>fold(!$('skyConsole').hidden)
  $('skyReturn').onclick=()=>back()
  $('skyRoll').onclick=()=>play()
  playhead.oninput=()=>jump(playhead.valueAsNumber)
  $('skyMinus').onclick=()=>jump(cursor-100)
  $('skyPlus').onclick=()=>jump(cursor+100)
  $('skyAngle').onclick=()=>{
    camera=(camera+1)%views.length;set('skyAngle',views[camera]);paint(true)
  }
  $('skySpeed').onclick=()=>{
    rate=(rate+1)%speeds.length;set('skySpeed','×'+speeds[rate])
  }
  $('skyScene').onchange=e=>choose(+e.target.value)
  $('skyMarks').onchange=e=>{if(e.target.value)jump(+e.target.value)}
  $('skyPhoto').onclick=()=>exportFrame(false)
  $('skyVideo').onclick=()=>exportFrame(true)
  return {open,close,key,suspend:stop,resize(){paint(true)},dispose(){close();path.replaceChildren()}}
}
