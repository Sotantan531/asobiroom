import { make, btn, fmt, counter, explanation } from './station.js'
import { chart, face } from './emblems.js'
import { travelers, byId, readRun, genres, issued } from './itinerary.mjs'
import { decodeOrdinary, honors } from './journal.mjs'
import { dateKey } from './seeds.mjs'
import { zones } from './ride.mjs'

export const trip=run=>({...readRun(run),run,at:run.at})
const signed=n=>(n>0?'+':'')+fmt(n)
const when=ms=>dateKey(ms).replaceAll('-','/')
const shortTime=ms=>(ms/1000).toFixed(2)+' 秒'
const title=r=>r.run?genres[r.run.kind]+' ・ '+r.run.seats+'人':'天空の秘宝'
const cleared=r=>r.perfect?'五つ星の旅':r.won?(r.rescued?'救助成功、終点へ！':'秘宝ゲット！'):'今回の冒険'
export function tickets({station,actions,api}){
  const {diary,next}=api, e=diary.data
  const help=s=>s.due===2?'あと２回':s.due===1?'あと１回':'正解済み'
  function notes(only=true,subject=''){
    const rows=diary.notes()
    const waiting=rows.filter(([,r])=>r.due)
    const list=(only?waiting:rows).filter(([id])=>!subject||byId.get(id).q.category===subject)
    const home=()=>notes(only,subject)
    const body=station.page('library','QUIZ JOURNAL','復習切符')
    const sums=make(body,'div','','stCounters')
    counter(sums,'解いた問題',rows.length+' / 150')
    counter(sums,'復習待ち',waiting.length+' 問')
    counter(sums,'復習達成',rows.filter(([,r])=>r.mastered&&!r.due).length+' 問')
    make(body,'p','まちがえた問題に２回連続で正解すると卒業。復習は１問15秒、点数や通常の履歴は変わりません。','stNote')
    if(rows.length){
      const topics=new Map()
      for(const [id,s] of rows){
        const {category}=byId.get(id).q
        const stats=topics.get(category)||{questions:0,asked:0,hit:0,due:0}
        stats.questions++;stats.asked+=s.asked;stats.hit+=s.hit;stats.due+=Number(s.due!==0)
        topics.set(category,stats)
      }
      const line=make(body,'div','','stChooser')
      const label=make(line,'label','分野別')
      const field=make(line,'select')
      label.htmlFor=field.id='skyTopic'
      make(field,'option','すべての分野').value=''
      for(const [name,v] of [...topics].sort(([,a],[,b])=>b.due-a.due||a.hit/a.asked-b.hit/b.asked))
        make(field,'option',name+' ・ 正解 '+v.hit+' / '+v.asked).value=name
      field.value=subject
      field.onchange=()=>notes(only,field.value)
      const v=topics.get(subject)
      make(body,'small',v?subject+'の '+v.questions+' 問を記録。復習待ち '+v.due+' 問。':
        '正解数は復習を含みます。復習待ちの多い分野から表示しています。','stQuiet')
    }
    const filters=make(body,'div','','stYardTools')
    const a=btn(filters,'skyWeak','復習待ち',()=>notes(true,subject))
    const b=btn(filters,'skyKnown','すべて',()=>notes(false,subject))
    a.setAttribute('aria-pressed',String(only));b.setAttribute('aria-pressed',String(!only))
    if(!list.length)make(body,'p',rows.length?(subject?subject+'に':'')+'復習待ちの問題はありません。':'冒険を終えると、ここに解いた問題が並びます。','stEmpty')
    let pos=0, more=null
    function append(){
      more?.remove()
      const end=Math.min(pos+12,list.length)
      for(;pos<end;pos++){
        const [id,result]=list[pos], {q,index}=byId.get(id)
        const section=make(body,'div','','stLine')
        make(section,'small',zones[index]+'　／　'+q.category+'　／　'+help(result))
        make(section,'h3',q.q)
        const tryIt=btn(section,'skyQuestion'+pos,'この１問を走る',()=>actions.review(id,home),'stTeal','train')
        make(tryIt,'small','正解 '+result.hit+' / '+result.asked)
      }
      if(pos<list.length)more=btn(body,'skyMore','続きを見る　残り '+(list.length-pos)+' 問',append)
    }
    append()
  }
  function correction(row,back){
    const h=station.page('review','復習　／　記録対象外',row.ok?'正解！':'もう一度確かめよう',back,false)
    explanation(h,row)
    const s=e.study[row.q.id]
    if(s)make(h,'p',s.due?'連続正解まで'+help(s)+'です。':s.mastered?'連続正解を達成。この問題は卒業です。':'復習待ちのない問題です。','stNote')
    btn(h,'skyPracticeAgain','同じ問題に挑戦',()=>actions.review(row.q.id,back),'stBright','train')
    const candidate=diary.notes().find(([id,v])=>id!==row.q.id&&v.due)
    if(candidate)btn(h,'skyPracticeNext','別の復習問題へ',()=>actions.review(candidate[0],back),'stTeal')
    btn(h,'skyPracticeReturn','記録に戻る',back)
  }
  function collection(){
    const h=station.page('friends','STAR PASSPORT','星の仲間',undefined,false)
    make(h,'p','星図の特急の各駅で正解すると出会えます。次の旅では、選んだ１匹がトロッコに並んで走ります。','stNote')
    const modes=make(h,'div','','stYardTools')
    for(const [k,v] of [[-1,'新しい仲間を交代で'],[-2,'連れていかない']]){
      const button=btn(modes,k===-1?'skyAuto':'skyAlone',v,()=>{diary.escort(k);collection()})
      button.setAttribute('aria-pressed',String(e.escort===k))
    }
    const grid=make(h,'div','','stCompanions')
    travelers.forEach((name,i)=>{
      const open=!!e.friends[i]
      const box=make(grid,'div','','stCreature')
      const art=make(box,'div')
      art.innerHTML=face(i)
      const text=make(box,'div')
      make(text,'b',name)
      make(text,'small',open?when(e.friends[i])+' に出会った':zones[i]+'で正解')
      btn(box,'skyCompanion'+i,e.escort===i?'同行中':'会いに行く',()=>inspect(i))
    })
    const found=Object.keys(e.badges).length
    make(h,'h3','乗車記章　'+found+' / '+honors.length,'stHeading')
    const group=make(h,'div','','stStamps')
    for(const [id,title,rule] of honors){
      const stamp=make(group,'div','',e.badges[id]?'stStamp owned':'stStamp')
      make(stamp,'b',title);make(stamp,'small',rule)
      make(stamp,'small',e.badges[id]?when(e.badges[id]):'未獲得')
    }
  }
  function inspect(i){
    const body=station.page('preview','星の仲間　'+(i+1)+' / 5',travelers[i],collection,false)
    const text=[
      '羽先の光で、滝のかかる峡谷を照らす小鳥。',
      '耳の先で風を読み、夕日に染まった石段を軽々と跳ぶ。',
      '足音に反応して、耳の水晶がきらきらと輝く。',
      '翼の下に集めた火の粉を、くしゃみで飛ばしてしまう。',
      '星から星へ、雲の上をゆったりと泳ぐ。',
    ][i]
    make(body,'p',text,'stNote')
    const tools=make(body,'div','','stSwitcher')
    btn(tools,'skyPrevBuddy','‹ 前',()=>inspect((i+4)%5))
    if(e.friends[i]){
      const b=btn(tools,'skyEquip',e.escort===i?'同行中':'連れていく',()=>{
        diary.escort(i);api.audio.play('stamp');inspect(i)
      },'stBright')
      b.disabled=e.escort===i
    }else make(tools,'b',zones[i]+'で正解')
    btn(tools,'skyNextBuddy','次 ›',()=>inspect((i+1)%5))
    actions.preview(i)
  }
  function records(){
    const h=station.page('records','TRAVEL LOG','映像と記録')
    const sums=make(h,'div','','stCounters')
    counter(sums,'星図の挑戦',e.count.reduce((a,b)=>a+b,0)+' 回')
    counter(sums,'終点に到着',e.wins.reduce((a,b)=>a+b,0)+' 回')
    counter(sums,'星図の自己最高',fmt(Math.max(...e.high))+' pt')
    make(h,'p','この端末に残した星図の特急12件と、通常の冒険６件。映像は記録した選択と時刻から再現します。','stNote')
    const all=[...e.normal.map(decodeOrdinary),...e.runs.map(trip)].sort((a,b)=>b.at-a.at)
    if(!all.length)make(h,'p','まだ記録はありません。','stEmpty')
    all.forEach((event,index)=>{
      const b=btn(h,'skyRecord'+index,title(event),()=>result(event,records),'stRecord','film')
      make(b,'small',when(event.at)+'　'+(event.won?'到着':'第'+event.rows.length+'駅'))
      make(b,'b',fmt(event.score)+' pt')
    })
    if(e.days.length){
      make(h,'h3','本日の星図　直近31日分','stHeading')
      for(const [date,score,times] of e.days){
        const li=make(h,'div','','stDaily')
        make(li,'small',date);make(li,'b',fmt(score)+' pt');make(li,'small',times+' 回')
      }
    }
  }
  function result(event,back=station.home,fresh=null){
    const {run,rows}=event
    const status=rows.filter(row=>row.ok).length
    const h=station.page('result',title(event),cleared(event),back,false)
    const again=()=>result(event,back)
    const hero=make(h,'div','','stScore')
    const score=make(hero,'strong',fmt(event.score)+' pt')
    score.id='skyScore'
    make(hero,'small',status+' / 5 問正解　'+when(event.at))
    const art=make(hero,'div');art.innerHTML=chart(rows)
    if(fresh&&!api.reduced)art.className='stArrival'
    if(run){
      const high=e.high[run.kind]
      const previous=e.runs.find(r=>r.at<event.at&&r.kind===run.kind)
      const freshBest=fresh&&fresh.high<event.score
      make(hero,'p',(freshBest?'自己ベスト更新！':'最高 '+fmt(high)+' pt')+
        (previous?'　前回比 '+signed(event.score-readRun(previous).score)+' pt':''))
      if(run.invite)make(hero,'p','挑戦状との差 '+signed(event.score-run.invite.points)+' pt')
      if(fresh){
        const medals=honors.filter(([id])=>e.badges[id]&&!fresh.badges[id])
        if(medals.length)make(h,'p','乗車記章を獲得　'+medals.map(([,v])=>v).join('、'),'stWon')
      }
    }
    if(run?.seats>1){
      const group=make(h,'details','','stTeam')
      make(group,'summary','交代リレー　みんなの成績')
      for(let i=0;i<run.seats;i++){
        const list=rows.filter(row=>row.seat===i)
        const fixed=rows.some(row=>row.fixed&&(row.seat+1)%run.seats===i)
        const box=make(group,'div')
        make(box,'b',(i+1)+'P')
        make(box,'span',(list.length?list.filter(r=>r.ok).length+' / '+list.length+' 問正解':'出番前')+
          (fixed?' ・ 橋を修理':''))
        make(box,'strong',list.length?fmt(list.reduce((sum,r)=>sum+r.points,0))+' pt':'—')
      }
    }
    const tools=make(h,'div','','stYardTools')
    btn(tools,'skyWatch','映像・画像',()=>actions.film(event,rows.length-1,again),'stTeal','film')
    if(run&&next)btn(tools,'skyShare','挑戦状',()=>next.share(issued(run)),'stIndigo','star')
    if(run)btn(h,'skyRetry','同じ便でもう一度',()=>actions.retry(run,again),'stBright','train')
    btn(h,'skyStationHome','駅に戻る',station.home)
    const recap=make(h,'div','','stRecap')
    rows.forEach((row,i)=>{
      const panel=make(recap,'div','','stLine')
      make(panel,'h3',(i+1)+'. '+zones[i]+(run?'　'+(row.seat+1)+'P':''))
      const label=(run?row.title+(row.sand?' ＋３秒':'')+'　':'')+shortTime(row.take.at)+
        '　'+(row.take.side?'決定':'未選択')+(row.fixed?' ・ 修理成功':'')
      make(panel,'small',label)
      explanation(panel,row)
      const pair=make(panel,'div','','stYardTools')
      btn(pair,'skyReel'+i,'この映像',()=>actions.film(event,i,again),'','film')
      btn(pair,'skyStudy'+i,'１問復習',()=>actions.review(row.q.id,again),'','book')
      if(run&&run.legs[i].repair)btn(panel,'skyRepair'+i,'この橋の修理を練習',()=>actions.practice(run,i,again),'','repair')
    })
  }
  return {records,result,collection,notes,correction}
}
