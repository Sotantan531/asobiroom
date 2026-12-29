import { icon, face, chart } from './emblems.js'
import { dateKey } from './seeds.mjs'
import { readRun, travelers, choices, genres } from './itinerary.mjs'
import { zones } from './ride.mjs'

export const $=id=>document.getElementById(id)
export const fmt=v=>v.toLocaleString('ja-JP')
export function make(host,tag,text='',name=''){
  const el=document.createElement(tag)
  if(name)el.className=name
  if(text!=='')el.textContent=text
  host.append(el);return el
}
export function btn(host,id,title,click,name='',mark=''){
  const el=make(host,'button','',name)
  if(id)el.id=id
  if(mark)el.innerHTML=icon(mark)
  make(el,'span',title)
  el.onclick=click
  return el
}
const dayText=d=>d.replaceAll('-','/')
export function counter(h,label,value){
  const box=make(h,'div')
  make(box,'small',label);make(box,'b',value)
  return box
}
export function explanation(host,row){
  const div=make(host,'div','',row.ok?'stReply':'stReply miss')
  make(div,'small',row.q.q)
  make(div,'b',row.ok?'正解　'+row.q.correct+(row.points?'　＋'+fmt(row.points)+' pt':''):
    (row.take.side?'選択　'+row.q.wrong:'時間切れ')+'　正解は「'+row.q.correct+'」')
  make(div,'p',row.q.note)
}
export function station(actions,api){
  const {diary}=api,e=diary.data
  const panel=$('skyStation')
  let next,seats=1
  function back(){
    if(next)return next()
    actions.leave()
  }
  panel.oncancel=event=>{event.preventDefault();back()}
  function page(type,small,title,previous=home,guide=true){
    actions.page(type)
    panel.dataset.screen=type
    panel.classList.toggle('stStill',api.reduced)
    next=previous
    panel.replaceChildren()
    const head=make(panel,'div','','stHead')
    btn(head,'skyBack',previous?'‹ 戻る':'‹ タイトル',back,'stClear')
    make(head,'small',small)
    if(guide)btn(head,'skyGuide','遊び方',()=>guidePage(),'stClear')
    else make(head,'span')
    const body=make(panel,'section','','stBody')
    const heading=make(body,'h2',title)
    heading.tabIndex=-1
    if(diary.issue)make(body,'div',diary.issue,'stWarning')
    if(!panel.open)panel.showModal()
    panel.scrollTop=0
    heading.focus({preventScroll:true})
    return body
  }
  function guidePage(){
    const nodes=Array.from(panel.children), old=next, type=panel.dataset.screen, y=panel.scrollTop
    const restore=()=>{
      next=old
      panel.replaceChildren(...nodes);panel.dataset.screen=type
      panel.scrollTop=y;$('skyGuide').focus({preventScroll:true})
    }
    const body=page('guide','TRAVEL GUIDE','星図の特急の遊び方',restore,false)
    const lines=[
      ['５つの駅をつなごう','駅ごとに、進む路線を選びます。次の問題の分野は２つの路線で違います。各駅停車なら12秒、特急なら８秒で答えてください。'],
      ['解答を決める','左右の答えを１回押すと選択、同じ答えをもう一度押すと決定。← → か A・D を選んで Enter でも決定できます。時間になると選んだ答えで出発。未選択は失敗です。'],
      ['砂時計','出発前に１つ使うと考える時間が３秒延びます。最初は１つ。各駅停車で正解すると１つ戻ります。最大３つです。'],
      ['得点','正解で各駅停車1,000点、特急1,600点。残り時間の割合に応じて最大1,000点、連続正解で前の１問ごとに100点、最大400点加算。修理した駅は０点で連続数は途切れます。'],
      ['橋の救助は１度だけ','最初の失敗は線路の修理で挽回できます。左の入口と右の出口をつなぐようにマスを回してください。手数切れか２回目の失敗で終了。修理が成功した駅を含めて５駅で到着です。'],
      ['交代リレー','１台で最大４人。解答は１駅ずつ、修理は次の人が担当します。５駅分をチームの記録に残します。'],
      ['記録と復習','路線を選んだ時、答えを確定した時、線路を回した時にこの端末へ記録します。未確定の問題は最初から再開。通常モードのベスト、練習、日替わりの記録は別々です。'],
    ]
    for(const [a,b] of lines){
      const block=make(body,'div','','stLine')
      make(block,'h3',a);make(block,'p',b)
    }
    btn(body,'skyGot','わかった',restore,'stBright')
  }
  function home(){
    actions.lobby()
    const h=page('home','STAR EXPRESS','星図の特急',null)
    const art=make(h,'div','','stHero')
    art.innerHTML=chart([],0)
    make(art,'p','答えを選んで、迷子の星を天空に届けよう。')
    if(e.active){
      const s=readRun(e.active)
      const resume=btn(h,'skyResume',s.mode==='repair'?'橋の修理を続ける':'第'+(s.index+1)+'駅から再開',actions.resume,'stBright','train')
      make(resume,'small',e.active.seats+'人 ・ '+fmt(s.score)+' pt')
    }
    const invite=api.readInvite()
    if(invite){
      const share=btn(h,'skyAccept','届いた挑戦状で出発',()=>confirm(2,invite),'stTeal','star')
      make(share,'small',fmt(invite.points)+' pt')
      make(h,'p','第'+invite.count+'駅まで同じ路線と問題が登場します。','stNote')
    }
    const group=make(h,'div','','stChooser')
    const label=make(group,'label','遊ぶ人数')
    const select=make(group,'select')
    select.id=label.htmlFor='skySeats'
    for(let n=1;n<=4;n++){
      const o=make(select,'option',n===1?'ひとり':n+'人 ・ １台で交代')
      o.value=String(n)
    }
    select.value=String(seats)
    select.onchange=()=>{seats=Number(select.value)}
    const rows=make(h,'div','','stModes')
    const daily=e.days.find(d=>d[0]===dateKey(Date.now()))
    const explore=btn(rows,'skyTrip','探検便',()=>confirm(0),'stBright','train')
    make(explore,'small',e.high[0]?'最高 '+fmt(e.high[0])+' pt':'毎回ちがう問題')
    const today=btn(rows,'skyDaily','本日の星図',()=>confirm(1),'stIndigo','day')
    make(today,'small',daily?'本日最高 '+fmt(daily[1])+' pt':dayText(dateKey(Date.now()))+' JST')
    make(h,'p','各駅停車は12秒。特急は８秒で正解すると＋600点。','stNote')
    const commands=make(h,'div','','stLinks')
    btn(commands,'skyJourneys','映像・記録',actions.records,'','film')
    btn(commands,'skyNotes','復習切符',actions.notes,'','book')
    btn(commands,'skySet','星の仲間',actions.collection,'','star')
    const pending=diary.notes().filter(([,x])=>x.due>0).length
    make(h,'small','復習待ち '+pending+'問　／　仲間 '+e.friends.filter(Boolean).length+'匹　／　記章 '+Object.keys(e.badges).length+'枚','stQuiet')
  }
  function confirm(kind,invite=null){
    const depart=()=>actions.begin(kind,seats,invite)
    if(!e.active)return depart()
    const h=page('warn','BOARDING','新しく出発しますか？')
    const active=readRun(e.active)
    make(h,'p','今の途中記録は、'+genres[e.active.kind]+'の第'+(active.index+1)+'駅です。出発するとこの途中記録を置き換えます。完了した記録は残ります。')
    btn(h,'skyReplace','新しく出発',depart,'stBright')
    btn(h,'skyKeep','途中記録を残して戻る',home)
  }
  function stationStop(run,s){
    const index=s.index
    const player=run.seats===1?'ひとり':(s.seat+1)+'P の番'
    const h=page('branch','第'+(index+1)+'駅　／　'+player,zones[index])
    const route=make(h,'div','','stStops');route.innerHTML=chart(s.rows,index)
    const info=make(h,'div','','stCounters')
    counter(info,'合計',fmt(s.score)+' pt')
    counter(info,'連続正解',s.streak+' 問')
    counter(info,'救助',s.rescued?'使用済み':'あと１回')
    if(s.mode==='go'){
      make(h,'p','前回と同じ問題を、持ち時間の最初から再開します。')
      btn(h,'skyRestart',s.row.title+' ・ '+s.row.q.category+' '+s.row.duration/1000+'秒',actions.launch,'stBright','train')
    }else{
      const tools=make(h,'label','','stSand')
      const more=make(tools,'input')
      more.id='skySand';more.type='checkbox';more.disabled=!s.hours
      const title=make(tools,'span','砂時計を使う　＋３秒')
      title.insertAdjacentHTML('afterbegin',icon('clock'))
      make(tools,'small',s.hours+' / 3')
      const options=choices(run.seed,index).filter(o=>s.only===null||s.only===o.track)
      const cards=make(h,'div','','stOptions')
      if(options.length===1)cards.classList.add('single')
      const times=[]
      for(const {title,time,base,q,track,bonus} of options){
        const button=btn(cards,'skyRoute'+track,title,()=>actions.pick(track,more.checked),
          track?'stIndigo':'stTeal','train')
        times.push([make(button,'b'),time])
        make(button,'strong',q.category)
        make(button,'small','基本 '+fmt(base)+' pt')
        make(button,'small',bonus)
      }
      more.onchange=()=>{for(const [label,ms] of times)label.textContent=(ms/1000+Number(more.checked)*3)+'秒'}
      more.onchange()
      if(options.length===1)make(h,'p','挑戦状と同じ路線を走ります。','stNote')
      if(!s.rows.length)make(h,'p','出発する路線を選ぼう。答えを２回押すと決定！','stNote')
    }
    const last=s.rows.filter(r=>!!r.take).at(-1)
    if(last){
      const section=make(h,'div','','stLine')
      const joined=last.ok&&e.friends[last.index]>=run.at
      const heading=make(section,'h3',last.ok?travelers[last.index]+(joined?'が仲間に！':'と出発！'):'連結成功！　旅を続けよう')
      if(last.ok){
        heading.className='stMet'
        heading.insertAdjacentHTML('afterbegin',face(last.index))
      }
      explanation(section,last)
    }
  }
  return {
    page,home,stationStop,
    close(){next=null;if(panel.open)panel.close();panel.replaceChildren()},
  }
}
