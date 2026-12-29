import { trace } from './lines.mjs'
import { arrived, travelers, readRun } from './itinerary.mjs'
import { journal } from './journal.mjs'

const $=id=>document.getElementById(id)
let loaded
function sheet(){
  if(!loaded)loaded=new Promise((resolve,reject)=>{
    const link=document.createElement('link')
    link.rel='stylesheet';link.href='./night.css'
    link.onload=resolve
    link.onerror=()=>{loaded=null;link.remove();reject(Error('Station stylesheet unavailable'))}
    document.head.append(link)
  })
  return loaded
}
export function junction(api){
  const {view,clock,dialog,set,gem}=api
  const next=window.AsobiNext
  const readInvite=()=>arrived(location.hash,next?.challenge('express'))
  const diary=journal()
  let expansion,loading=false,disposed=false,warning=0,mode='classic',row=null,active=null,
    currentFilm=null,log=[],at=0,spec=null,classicItem=null
  function warn(value){
    const notice=$('skyAlert')
    notice.textContent=value;notice.hidden=false
    clock.clearTimeout(warning)
    warning=clock.setTimeout(()=>{notice.hidden=true},4500)
  }
  function menu(){
    const resume=diary.data.active
    set('skyTag',readInvite()?'挑戦状が到着':resume?'第'+(readRun(resume).index+1)+'駅から再開':'ひとり・協力')
  }
  function linkChanged(){
    if(api.phase==='home')menu()
    else if(api.phase==='station'&&$('skyStation').dataset.screen==='home')expansion?.open()
  }
  addEventListener('hashchange',linkChanged)
  async function enter(item=null){
    if(loading||disposed)return
    loading=true
    const was=api.phase
    const target=item?$('skyAgain'):$('skyDoor')
    target.setAttribute('aria-busy','true')
    try{
      const [{express}]=await Promise.all([import('./express.js'),sheet()])
      if(disposed||was!==api.phase||item&&(item!==classicItem||!dialog.open)||!item&&dialog.open)return
      expansion??=express(Object.assign(Object.create(api),{diary,next,readInvite,warn,
        launch(selected,state,id){
          active=state
          row=selected
          mode=state?'express':'review'
          spec=state?{zone:row.index,escort:id,rapid:row.track===1,star:state.stars}:null
          api.drive(row,!state,state?.score||0)
        }}))
      if(item)expansion.openClassic(item)
      else expansion.open()
    }catch{
      if(!disposed&&was===api.phase&&(!item||item===classicItem)){
        if(item)$('skyAgain').textContent='準備できません。通信を確認してください。'
        else warn('星図を開けません。通信を確認して再読み込みしてください。通常のクイズはそのまま遊べます。')
      }
    }finally{
      loading=false;target.removeAttribute('aria-busy')
    }
  }
  $('skyDoor').onclick=()=>enter()
  $('skyAgain').onclick=()=>{if(classicItem)enter(classicItem)}
  return {
    warn,
    home(){
      mode='classic';row=active=spec=currentFilm=classicItem=null
      expansion?.close()
      menu()
    },
    classic(training){
      mode=training?'practice':'classic'
      row=active=spec=currentFilm=classicItem=null
      log=[];at=Date.now()
      expansion?.close()
    },
    get current(){return row},
    intro(intro){
      if(!row)return
      intro.querySelector('small').textContent=active?
        (row.seat+1)+'P ・ '+row.title+' '+row.duration/1000+'秒':'復習 ・ 15秒'
    },
    ask(round){
      if(row){
        round.duration=row.duration;round.end=round.start+row.duration
        set('category',active?((row.seat+1)+'P ・ '+row.q.category):'復習 ・ '+row.q.category)
      }
      currentFilm=trace(round)
    },
    turn(time){currentFilm?.turn(time)},
    lock(round){
      const take=currentFilm.take()
      if(mode==='classic'){
        log.push({id:round.question.id,right:round.question.right,take})
      }else if(row){
        if(spec)take.escort=spec.escort
        round.points=expansion.lock(row,take)
      }
    },
    hud(collected){
      if(!row)return false
      if(!active){
        set('zone','復習');set('points','')
        $('progress').replaceChildren(gem(row.index,collected?'on':'next'))
        return true
      }
      const s=collected?expansion.status:active
      set('zone',(row.seat+1)+'P '+(row.index+1)+'/5')
      set('points',s.score.toLocaleString('ja-JP'))
      $('progress').replaceChildren(...travelers.map((_,i)=>{
        const value=s.rows[i]
        const el=gem(i,value?.ok?'on':value?.fixed?'fixed':i===row.index?'next':'')
        return el
      }))
      return true
    },
    result(){
      if(!row)return false
      row=active=spec=currentFilm=null
      mode='classic'
      expansion.arrive()
      return true
    },
    saved(score,won,practice){
      $('skyAgain').hidden=practice
      if(practice)return
      classicItem={at,rows:log.slice()}
      diary.classic(classicItem)
      $('skyAgain').textContent=diary.issue?'この冒険の映像・復習（一時記録）':'この冒険の映像・復習'
      next?.finish({id:'classic-'+at,mode:'classic',label:'天空の秘宝',score,unit:'pt',won,highlight:won})
    },
    frame(frame){
      if(!spec)return
      frame.night=spec
    },
    tick(time){expansion?.tick(time)},
    key(e){expansion?.key(e)},
    resize(){expansion?.resize()},
    suspend(){expansion?.suspend()},
    dispose(){disposed=true;removeEventListener('hashchange',linkChanged);clock.clearTimeout(warning);expansion?.dispose()}
  }
}
