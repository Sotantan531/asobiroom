import { readRun, travelers, byId, validTake, question } from './itinerary.mjs'
import { integer } from './seeds.mjs'
import { slot } from './persistence.mjs'
export const expressKey='asobiroom.dev.treasure-rail.express.v1'
export const honors=[
  ['first','始発のベル','星図の特急で終点に到着',s=>s.won],
  ['relay','ふたりの車掌','2人以上のリレーで終点に到着',(s,run)=>run.seats>1&&s.won],
  ['work','橋の守り手','線路をつないで橋の修理に成功',s=>s.rescued],
  ['clear','五つ星','5駅すべてのクイズに正解',s=>s.perfect],
  ['fast','夜空の流星','特急を5回選んで全問正解',s=>s.mask===31&&s.perfect],
  ['steady','時のしずく','砂時計を一度も使わず全問正解',s=>s.perfect&&!s.rows.some(r=>r.sand)],
  ['daily','日付の切符','本日の星図で3日分の乗車記録を残す',(s,r,e)=>e.days.length>=3],
  ['family','星の仲間','5匹の仲間を集める',(s,r,e)=>e.friends.every(Boolean)],
  ['return','おさらい名人','まちがえた3問を2回ずつ連続正解',(s,r,e)=>Object.values(e.study).filter(o=>o.mastered).length>=3],
]
const clean=()=>({
  v:1,active:null,runs:[],normal:[],days:[],study:{},badges:{},escort:-1,friends:travelers.map(()=>0),
  high:[0,0,0],count:[0,0,0],wins:[0,0,0]
})
const stamp=v=>integer(v,8500000000000000,1)
const bag=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
function goodNotes(n){
  return bag(n)&&integer(n.asked,Number.MAX_SAFE_INTEGER,1)&&integer(n.hit,n.asked)&&integer(n.due,2)&&
    stamp(n.at)&&typeof n.mastered==='boolean' && (n.mastered||n.hit===n.asked||n.due>0)
}
function validOrdinary(c) {
  return bag(c)&&stamp(c.at)&&Array.isArray(c.rows)&&integer(c.rows.length,5,1)&&
    c.rows.every(({id,right,take},i)=>byId.get(id)?.index===i&&[1,-1].includes(right)&&
      validTake(take,10000)&&(i===c.rows.length-1||right===take.side)) &&
    (c.rows.length===5||c.rows.at(-1).right!==c.rows.at(-1).take.side)
}
const calendar=([day,best,tries])=>typeof day==='string'&&/^\d\d\d\d-\d\d-\d\d$/.test(day)&&
  integer(best,14000)&&integer(tries,Number.MAX_SAFE_INTEGER,1)
export function validBook(e) {
  return e?.v===1 && !('version' in e) &&
    (e.active===null || !readRun(e.active).done) &&
    Array.isArray(e.runs)&&e.runs.length<=12&&e.runs.every(run=>readRun(run).done)&&
    Array.isArray(e.normal)&&e.normal.length<=6&&e.normal.every(validOrdinary)&&
    Array.isArray(e.days)&&e.days.length<=31&&e.days.every(calendar)&&
    bag(e.study)&&Object.entries(e.study).every(([k,v])=>byId.has(k)&&goodNotes(v))&&
    bag(e.badges)&&Object.entries(e.badges).every(([k,v])=>honors.some(h=>h[0]===k)&&stamp(v))&&
    Array.isArray(e.friends)&&e.friends.length===travelers.length&&e.friends.every(t=>t===0||stamp(t))&&
    integer(e.escort,travelers.length-1,-2)&&(e.escort<0||!!e.friends[e.escort])&&
    [e.high,e.count,e.wins].every(a=>Array.isArray(a)&&a.length===3&&a.every(n=>integer(n,Number.MAX_SAFE_INTEGER)))&&
    e.high.every(n=>n<=14000)&&e.wins.every((n,i)=>n<=e.count[i])
}
export function decodeOrdinary(item) {
  const rows=item.rows.map(({id,right,take},index)=>{
    const q=question(byId.get(id).q,right)
    const ok=take.side===right
    const points=ok?1000+Math.floor((10000-take.at)/10):0
    return {q,take,index,ok,duration:10000,points,seat:0}
  })
  return {rows,score:rows.reduce((a,r)=>a+r.points,0),won:rows.length===5&&rows[4].ok,at:item.at}
}
export function journal(storage){
  const sink=slot(expressKey,clean,validBook,storage)
  const e=sink.value
  const write=()=>sink.save(e)
  const badge=(name,at)=>{if(!e.badges[name])e.badges[name]=at}
  function learn(id,hit,at=Date.now()){
    if(!byId.has(id))return
    const row=e.study[id]??={asked:0,hit:0,due:0,at,mastered:false}
    row.asked++;row.at=at
    if(hit){
      row.hit++
      if(row.due>0 && --row.due===0){
        row.mastered=true
        if(honors.at(-1)[3](null,null,e))badge('return',at)
      }
    }else row.due=2
  }
  return {
    data:e,
    get issue(){return sink.issue},
    practice(id,hit){
      if(!Object.hasOwn(e.study,id))return
      learn(id,hit);write()
    },
    notes(){
      return Object.entries(e.study).sort((a,b)=>b[1].due-a[1].due||b[1].at-a[1].at)
    },
    classic(item){
      if(!validOrdinary(item)||e.normal.some(x=>x.at===item.at))return
      for(const {q,ok} of decodeOrdinary(item).rows)learn(q.id,ok,item.at)
      e.normal=[item,...e.normal].slice(0,6)
      write()
    },
    escort(id){
      if(integer(id,4,-2)&&(id<0||!!e.friends[id])){e.escort=id;write()}
    },
    seen(){
      return new Set(Object.entries(e.study).sort((a,b)=>b[1].at-a[1].at).slice(0,25).map(row=>row[0]))
    },
    save(run,before,now=Date.now()){
      const s=readRun(run)
      if(e.runs.some(r=>r.at===run.at))return false
      if(before && e.active!==before)return false
      if(before&&readRun(before).mode==='go'&&s.row?.take){
        learn(s.row.q.id,s.row.ok,now)
        if(s.row.ok&&!e.friends[s.row.index])e.friends[s.row.index]=now
      }
      if(!s.done)e.active=run
      else{
        e.active=null
        e.runs=[run,...e.runs].slice(0,12)
        const k=run.kind
        e.count[k]++
        if(s.won)e.wins[k]++
        e.high[k]=Math.max(e.high[k],s.score)
        if(k===1){
          const old=e.days.find(([d])=>d===s.date)
          if(old){old[1]=Math.max(old[1],s.score);old[2]++}
          else e.days=[[s.date,s.score,1],...e.days].slice(0,31)
        }
        for(const [id,,,test] of honors)if(test(s,run,e))badge(id,now)
      }
      write()
      return true
    }
  }
}
