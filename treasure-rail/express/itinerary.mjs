import { bank } from './quiz.mjs'
import { roll, integer, validSeed, dateKey, todaySeed, freshSeed } from './seeds.mjs'
import { repair } from './switchyard.mjs'

export const stopCount = bank.length
export const travelers = ['翡翠の小鳥','夕焼けの狐','水晶のうさぎ','火花の子竜','星の子クジラ']
export const tracks = [
  {title:'各駅停車',time:12000,base:1000,bonus:'正解で砂時計を１つ補充'},
  {title:'特急列車',time:8000,base:1600,bonus:'正解で基本点＋600 pt'},
]
export const genres = ['探検便','本日の星図','挑戦状']
export const byId = new Map()
bank.forEach((rows,index)=>rows.forEach(q=>byId.set(q.id,{index,q})))
export function question(source,right) {
  return {...source,right,options:right===1?[source.wrong,source.correct]:[source.correct,source.wrong]}
}
export function choices(seed,index) {
  const rand=roll(seed ^ Math.imul(0x7e080101,index+1))
  const rows=bank[index]
  const easy=rows[rand(rows.length)]
  const rapid=rows.filter(q=>q.category!==easy.category)
  const other=rapid[rand(rapid.length)]
  return [easy,other].map((source,track)=>({
    ...tracks[track], track, q:question(source,rand(2)===0?-1:1)
  }))
}
export function routeSeed(avoid) {
  if(!avoid?.size)return freshSeed()
  let best={miss:Infinity}
  for(let i=0;i<32;i++){
    const seed=freshSeed()
    let miss=0
    for(let k=0;k<stopCount;k++)
      for(const option of choices(seed,k))if(avoid.has(option.q.id))miss++
    if(!miss)return seed
    if(miss<best.miss)best={seed,miss}
  }
  return best.seed
}
export function invitation(seed,mask,count,points) {
  if(!validSeed(seed)||!integer(count,stopCount,1)||!integer(mask,(1<<count)-1)||!integer(points,14000))return null
  return {seed,mask,count,points}
}
export function arrived(hash,item){
  const match=/^#line=([a-z0-9]{1,7})\.([a-z0-9]{1,2})\.([1-5])\.([a-z0-9]{1,3})$/.exec(hash)
  if(match)return invitation(...match.slice(1).map(v=>parseInt(v,36)))
  if(item?.mode==='express'&&item.params?.version===1)
    return invitation(item.seed,item.params.mask,item.params.count,item.score)
  return null
}
export function issued(run) {
  const status=readRun(run)
  if(!status.done)return null
  const {score,mask}=status
  const count=run.legs.length
  return {
    mode:'express',seed:run.seed,score,unit:'pt',label:'星図の特急',
    params:{count,mask,version:1},
    short:'#line='+[run.seed,mask,count,score].map(n=>n.toString(36)).join('.')
  }
}
export function boarding({kind,seats,at=Date.now(),seed,invite=null}) {
  const run={v:1,at,kind,seats,seed:kind===1?todaySeed(at):invite?.seed??seed,invite,legs:[]}
  readRun(run)
  return run
}
const validTime = t=>integer(t,8640000000000000-32400000,1)
function reject(){throw Error('Invalid star express record')}
const sideValue=n=>n===-1||n===1
export function validTake(t,duration) {
  return t && (t.escort===undefined||integer(t.escort,4,-2)) && integer(t.at,duration) && (sideValue(t.side)||t.side===0&&t.at===duration) &&
    Array.isArray(t.turns) && t.turns.length<=96 &&
    t.turns.every((entry,i,a)=>Array.isArray(entry)&&entry.length===2&&integer(entry[0],t.at)&&
      sideValue(entry[1])&&(!i||entry[0]>=a[i-1][0])) &&
    (t.turns.length?t.turns.at(-1)[1]===t.side:t.side===0) && typeof t.partial==='boolean'
}
export function distanceScore(ok,duration,at,track,streak){
  return ok?tracks[track].base+Math.floor((duration-at)*1000/duration)+Math.min(streak,4)*100:0
}
// Rebuild the entire journey in sequence. Stored totals, rescue counts or
// token balances are never authoritative, even for a completed journey.
export function readRun(run) {
  if(!run||run.v!==1||!validTime(run.at)||!integer(run.seats,4,1)||!validSeed(run.seed)||
    !integer(run.kind,2)||run.kind===1&&todaySeed(run.at)!==run.seed||
    !Array.isArray(run.legs)||run.legs.length>stopCount)reject()
  const inv=run.invite
  if(run.kind===2){
    if(!inv||inv.seed!==run.seed||!invitation(inv.seed,inv.mask,inv.count,inv.points))reject()
  }else if(inv!==null)reject()
  let mode='select',score=0,streak=0,stars=0,rescued=false,hours=1,mask=0,board=null
  const rows=[]
  for(const [index,leg] of run.legs.entries()){
    if(mode!=='select'||!leg||!integer(leg.track,1)||typeof leg.sand!=='boolean'||leg.sand&&!hours)reject()
    if(inv&&index<inv.count&&leg.track!==((inv.mask>>index)&1))reject()
    const option=choices(run.seed,index)[leg.track]
    if(leg.sand)hours--
    const duration=option.time+(leg.sand?3000:0)
    const row={...option,duration,index,sand:leg.sand,seat:index%run.seats}
    rows.push(row)
    mask|=row.track<<index
    if(!leg.take){
      if(leg.take!==null||leg.repair!==null)reject()
      mode='go'
      continue
    }
    if(!validTake(leg.take,duration))reject()
    const {side,at}=leg.take
    const ok=side===row.q.right
    const points=distanceScore(ok,duration,at,row.track,streak)
    Object.assign(row,{take:leg.take,ok,points,streak:ok?streak:0})
    score+=points
    if(ok){
      if(leg.repair!==null)reject()
      streak++
      stars++
      if(!row.track)hours=Math.min(3,hours+1)
    }else{
      streak=0
      if(rescued){
        if(leg.repair!==null)reject()
        mode='lost'
        continue
      }
      if(!Array.isArray(leg.repair))reject()
      board=repair(run.seed,index,leg.repair)
      if(!board.linked){
        mode=board.remaining?'repair':'lost'
        continue
      }
      row.fixed=true
      rescued=true
    }
    if(index===stopCount-1)mode='won'
  }
  const done=mode==='lost'||mode==='won'
  const index=mode==='select'?rows.length:rows.length-1
  const seat=(index+Number(mode==='repair'))%run.seats
  const only=inv&&index<inv.count?(inv.mask>>index)&1:null
  return {mode,rows,row:rows.at(-1),index,seat,only,score,streak,stars,rescued,hours,board,mask,done,
    date:dateKey(run.at),won:mode==='won',perfect:stars===stopCount}
}
export function advance(run,event) {
  const s=readRun(run)
  const legs=run.legs.slice()
  const i=legs.length-1, last=legs[i]
  if(event.type==='choose' && s.mode==='select'){
    legs.push({track:event.track,sand:event.sand,take:null,repair:null})
  }else if(event.type==='commit' && s.mode==='go'){
    const correct=event.take.side===s.row.q.right
    legs[i]={...last,take:event.take,repair:correct||s.rescued?null:[]}
  }else if(event.type==='rotate' && s.mode==='repair'){
    legs[i]={...last,repair:[...last.repair,event.at]}
  }else reject()
  const next={...run,legs}
  readRun(next)
  return next
}
