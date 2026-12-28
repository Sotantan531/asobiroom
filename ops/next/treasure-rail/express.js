import { boarding, readRun, advance, question, routeSeed, byId, invitation } from './itinerary.mjs'
import { dateKey } from './seeds.mjs'
import { decodeOrdinary } from './journal.mjs'
import { repair } from './switchyard.mjs'
import { openYard } from './workshop.js'
import { tickets, trip } from './tickets.js'
import { station, $, btn, make } from './station.js'
import { companions } from './travelers.js'

export function express(api){
  const {diary,next,view,audio,now}=api, e=diary.data
  view.extend(companions)
  let run=null,state=null,study=null,preview=-1,previewTime=0,film=null,opening=null,fresh=null,disposed=false,serial=0
  function page(){
    serial++
    preview=-1
    if(api.phase!=='station')api.stop()
  }
  function lobby(){
    run=state=study=fresh=null
  }
  function open(){
    api.closePanel()
    page()
    desk.home()
  }
  function close(){
    pageIfMounted()
    lobby()
  }
  function pageIfMounted(){
    serial++;preview=-1
    desk.close()
    film?.close()
  }
  function leave(){api.home()}
  function newly(kind,seats,seed,inv){
    const at=Date.now()
    audio.unlock()
    run=boarding({kind,seats,at,seed,invite:inv})
    next?.activity?.(kind===2?'cancel':'start')
    state=readRun(run)
    fresh={high:e.high[kind],badges:{...e.badges}}
    diary.save(run)
    audio.play('stamp')
    arrive()
  }
  function begin(kind,seats,invite) {
    newly(kind,seats,kind===0?routeSeed(diary.seen()):undefined,kind===2?invite:null)
  }
  function retry(old,back){
    const start=()=>{
      // Re-enter a dated route on another day as a fixed challenge.
      if(old.kind===1 && dateKey(old.at)!==dateKey(Date.now())){
        const s=readRun(old)
        newly(2,old.seats,old.seed,invitation(old.seed,s.mask,s.rows.length,s.score))
      }else newly(old.kind,old.seats,old.seed,old.invite)
    }
    if(!e.active)return start()
    const box=desk.page('replace','再挑戦','今の途中記録を置き換えますか？',back,false)
    make(box,'p','出発すると、前の途中記録を新しい便で置き換えます。完了した記録は残ります。')
    btn(box,'skyReplace','新しく出発する',start,'stBright')
    btn(box,'skyKeep','戻る',back)
  }
  function resume(){
    if(!e.active)return desk.home()
    run=e.active;state=readRun(run)
    next?.activity?.(run.kind===2?'cancel':'start')
    fresh={high:e.high[run.kind],badges:{...e.badges}}
    arrive()
  }
  function update(event){
    const prior=run
    run=advance(prior,event)
    if(!diary.save(run,prior))throw Error('Take already committed')
    state=readRun(run)
    if(state.done){
      next?.finish({
        id:'stars-'+run.at,mode:['express','daily','challenge'][run.kind],
        label:['星図の特急','本日の星図','星図の挑戦状'][run.kind],
        score:state.score,unit:'pt',won:state.won,highlight:state.perfect
      })
    }
  }
  function pick(track,sand){
    if(state.mode!=='select')return
    update({type:'choose',track,sand})
    launch()
  }
  function launch(){
    if(state.mode!=='go')return
    desk.close()
    const last=state.rows.findLast(r=>r.ok)
    const escort=e.escort===-1?(last?.index??e.friends.findLastIndex(Boolean)):e.escort
    api.launch(state.row,state,escort)
  }
  function review(id,back){
    const src=byId.get(id)
    if(!src)return
    const selected={index:src.index,q:question(src.q,Math.random()<.5?1:-1),duration:15000}
    study={row:selected,back}
    desk.close()
    api.launch(selected,null,-2)
  }
  function lock(row,take){
    if(study){
      const ok=row.q.right===take.side
      study.row={...row,take,ok,points:0}
      diary.practice(row.q.id,ok)
      return 0
    }
    update({type:'commit',take})
    return state.row.points
  }
  function arrive(){
    page()
    if(study){
      const {row,back}=study;study=null
      return book.correction(row,back)
    }
    if(state.mode==='repair')return openYard({station:desk,state,run,action:turn})
    if(state.done){
      audio.play(state.won?'couple':'stop')
      return book.result(trip(run),desk.home,fresh)
    }
    desk.stationStop(run,state)
  }
  function turn(at){
    if(state.mode!=='repair')return
    update({type:'rotate',at})
    if(state.mode==='repair'){audio.play('wrench');return state.board}
    audio.play(state.board.linked?'couple':'stop')
    arrive()
  }
  function practice(previous,index,back){
    const moves=[]
    const event=readRun(previous)
    const get=()=>repair(previous.seed,index,moves)
    const retry=()=>practice(previous,index,back)
    openYard({station:desk,state:{index,row:event.rows[index],board:get()},run:{seats:1},practice:true,back,
      action(at){
        moves.push(at)
        const grid=get()
        if(!grid.linked&&grid.remaining){audio.play('wrench');return grid}
        audio.play(grid.linked?'couple':'stop')
        const h=desk.page('repaired','練習　／　記録対象外',grid.linked?'線路がつながりました！':'もう一度挑戦しよう',back,false)
        if(grid.linked)make(h,'p','使った手数　'+(grid.limit-grid.remaining)+' / '+grid.limit)
        btn(h,'skyPracticeRepair','同じ橋を修理',retry,'stBright','repair')
        btn(h,'skyRepairBack','記録に戻る',back)
      }})
  }
  function showPreview(id){
    preview=id
    previewTime=now()
    view.load(id)
    renderPreview(previewTime,true)
  }
  function renderPreview(time,still=false){
    if(preview<0||document.hidden)return
    const t=api.reduced?0:(time-previewTime)/1000
    const frame={d:15,t,mood:'idle',speed:0,turn:0,side:0,reduced:api.reduced,
      night:{zone:preview,escort:preview,show:true},lens:4,replay:true}
    if(still)view.still(frame)
    else if(!api.reduced)view.draw(frame)
  }
  async function movie(event,index,back){
    const take=++serial
    const panel=$('skyStation')
    panel.setAttribute('aria-busy','true')
    try{
      if(!film){
        if(!opening)opening=import('./film.js').then(({cinema})=>cinema(api)).then(item=>{
          if(disposed)item.dispose()
          else film=item
        }).finally(()=>{opening=null})
        await opening
      }
      if(disposed||take!==serial||api.phase!=='station'||!panel.open)return
      preview=-1;desk.close()
      film.open(event,index,()=>{film.close();page();back()})
    }catch{
      if(disposed||take!==serial||api.phase!=='station')return
      const host=desk.page('retry','映像室','映像を開けませんでした',back,false)
      make(host,'p','通信を確認して再読み込みしてください。冒険の結果は残ります。')
      btn(host,'skyFilmBack','記録へ',back)
    }finally{if(take===serial||!opening)panel.removeAttribute('aria-busy')}
  }
  const actions={
    leave,page,lobby,resume,begin,pick,launch,retry,review,practice,preview:showPreview,film:movie,
    records:()=>book.records(),notes:()=>book.notes(),collection:()=>book.collection()
  }
  const desk=station(actions,api)
  const book=tickets({api,station:desk,actions})
  return {
    open,close,lock,arrive,
    get status(){return state},
    openClassic(item){
      api.closePanel();page()
      book.result(decodeOrdinary(item),()=>{
        desk.close();api.scene('result',now());api.openPanel('result')
      })
    },
    tick(time){
      if(api.phase!=='film'&&preview>=0)renderPreview(time)
    },
    key(e){film?.key(e)},
    resize(){
      requestAnimationFrame(()=>{
        if(disposed)return
        if(api.phase==='film')film?.resize()
        else if(api.phase==='station'&&preview>=0)renderPreview(now(),true)
        else if(api.phase==='station')view.still()
      })
    },
    suspend(){film?.suspend()},
    dispose(){
      if(disposed)return
      disposed=true
      pageIfMounted()
      // Firefox can dispatch visibilitychange after non-persisted pagehide.
      // The movie controls are detached at that point.
      film?.dispose()
      film=null
    }
  }
}
