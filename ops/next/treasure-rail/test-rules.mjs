// Only reads an authorized local rail fixture. No browser, worker or network.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { layout, lit, minimum, repair, rotate } from './switchyard.mjs'
import { legacy,slot } from './persistence.mjs'
import { roll,todaySeed,dateKey } from './seeds.mjs'
const root=new URL('.',import.meta.url).href
const fixture=resolve(process.argv[2],'treasure-rail')
const hook=registerHooks({
  resolve(name,ctx,next){
    if(ctx.parentURL?.startsWith(root)&&['./ride.mjs','./quiz.mjs'].includes(name))
      return {shortCircuit:true,url:pathToFileURL(resolve(fixture,name)).href}
    return next(name,ctx)
  }
})
const {readRun,advance,choices,boarding,arrived,issued,validTake,byId}=await import('./itinerary.mjs')
const {validBook,journal,decodeOrdinary}=await import('./journal.mjs')
const {trace,geometry,pose}=await import('./lines.mjs')
const {Round}=await import(pathToFileURL(resolve(fixture,'ride.mjs')))
hook.deregister()
assert.equal(byId.size,150)
const day=Date.parse('2026-12-27T14:59:59.999Z')
assert.notEqual(todaySeed(day),todaySeed(day+1))
assert.equal(todaySeed(day),todaySeed(day-3600000))
assert.equal(dateKey(day+1),'2026-12-28')
const memory=(v=null)=>{let value=v;return {getItem(){return value},setItem(k,next){value=next}}}
for(const raw of ['null','{','[]','{"v":2}','{"recent":[false]}']){
  const storage=memory(raw)
  const entry=slot('old',()=>({}),legacy,()=>storage)
  assert(entry.issue);entry.save({});assert.equal(storage.getItem(),raw)
  const newer=journal(()=>storage)
  assert(newer.issue)
}
const shared=memory()
const left=journal(()=>shared),right=journal(()=>shared)
left.escort(-2);const first=shared.getItem()
right.escort(-1);assert(right.issue);assert.equal(shared.getItem(),first)
assert.equal(journal(()=>shared).data.escort,-2)
const full=journal(()=>({getItem(){return null},setItem(){throw Error()}}))
full.escort(-2);assert(full.issue);assert.equal(full.data.escort,-2)
// The old scorer floors the time remaining, not elapsed centiseconds.
// Real Performance timestamps often contain recurring decimal fractions.
const testTimes=roll(349709)
for(let i=0;i<4000;i++){
  const index=i%5, q=choices(1443,index)[i%2].q, start=(i/7)+testTimes(300000)/10
  const r=new Round(q,index,start)
  const t=trace(r)
  const elapsed=i%5?testTimes(10000):testTimes(10000000)/1000
  const side=q.right
  assert(r.select(side,start+elapsed));t.turn(start+elapsed)
  assert(r.lock(start+elapsed))
  const take=t.take()
  assert(validTake(take,10000))
  assert.equal(decodeOrdinary({at:day,rows:[{id:q.id,right:side,take}]}).score,r.points)
}
{
  const q=choices(4894,0)[0].q
  const r=new Round(q,0,110.3), t=trace(r)
  for(let i=0;i<2048;i++){
    const ms=r.start+i*.4
    assert(r.select(i%2?-1:1,ms));t.turn(ms)
  }
  assert(r.lock(r.end))
  const take=t.take()
  assert.equal(take.turns.length,96)
  assert(take.partial&&validTake(take,10000))
}
const seen=new Set()
for(let seed=1;seed<=1600;seed++)for(let zone=0;zone<5;zone++){
  const board=layout(seed,zone)
  assert(!lit(board).linked)
  const {cost,path}=minimum(board)
  assert(cost>0&&cost<=8);assert.equal(cost+3,board.limit)
  const moves=path.flatMap(({at,turns})=>Array(turns).fill(at))
  const done=repair(seed,zone,moves)
  assert(done.linked&&done.remaining===3)
  assert.throws(()=>repair(seed,zone,[...moves,1]))
  assert.deepEqual(repair(seed,zone,[moves[0],-1]).tiles,board.tiles)
  assert.throws(()=>repair(seed,zone,[-1]))
  const pair=choices(seed,zone)
  assert.notEqual(pair[0].q.category,pair[1].q.category)
  for(const {q} of pair){assert.equal(q.options[(q.right+1)/2],q.correct);seen.add(q.id)}
}
assert.equal(seen.size,150)
const r=roll(704)
let wins=0,lost=0,saved=0
function check(condition,message='invalid'){assert(condition,message)}
for(let runNo=0;runNo<1300;runNo++){
  const storage=memory()
  let book=journal(()=>storage)
  const at=day+runNo,kind=runNo%2
  let run=boarding({kind,seats:runNo%4+1,seed:r(2147483647)+1,at})
  const start=structuredClone(run)
  book.save(run)
  let last=run
  for(let n=0;n<40;n++){
    const s=readRun(run)
    if(s.done)break
    let event
    if(s.mode==='select'){
      event={type:'choose',track:r(2),sand:s.hours>0&&!!r(2)}
    }else if(s.mode==='go'){
      const row=s.row,correct=row.q.right
      const wrong=runNo%5===0||r(4)===0
      const side=wrong?-correct:correct
      const question=new Round(row.q,row.index,r(10000)*.046)
      question.duration=row.duration;question.end=question.start+row.duration
      const t=trace(question)
      const at=r(row.duration)
      if(!wrong||runNo%3){
        question.select(correct,question.start);t.turn(question.start)
        question.select(side,question.start+at);t.turn(question.start+at)
      }
      check(question.lock(question.side?question.start+at:question.end))
      const take=t.take()
      check(validTake(take,row.duration))
      event={type:'commit',take}
    }else if(s.mode==='repair'){
      const node=minimum(s.board).path.find(x=>x.turns)
      event={type:'rotate',at:runNo%3?node.at:((s.board.to+1)%16)}
    }else assert.fail(s.mode)
    last=run
    run=advance(run,event)
    check(book.save(run,last,at+n))
    if(n%3===1){
      check(validBook(JSON.parse(storage.getItem())))
      book=journal(()=>storage)
      assert.equal(book.issue,'')
      if(!readRun(run).done){assert.deepEqual(book.data.active,run);run=book.data.active}
    }
  }
  const s=readRun(run)
  check(s.done)
  if(s.won)wins++;else lost++
  if(s.rescued)saved++
  assert(readRun(start).score===0)
  assert.equal(book.data.runs.length,1)
  assert.equal(book.data.count[kind],1)
  assert.equal(book.save(run,last),false)
  const inv=issued(run)
  assert.deepEqual(arrived(inv.short),arrived('',inv))
  const partner=boarding({at:day,seats:1,kind:2,invite:arrived(inv.short)})
  assert.equal(choices(partner.seed,0)[s.rows[0].track].q.id,s.rows[0].q.id)
  assert.throws(()=>advance(partner,{type:'choose',track:1-s.rows[0].track,sand:false}))
  assert.throws(()=>advance(run,{type:'choose',track:1,sand:false}))
  const clone=structuredClone(run);clone.legs[0].take.at=18000;assert.throws(()=>readRun(clone))
  assert(s.score>=0&&s.score<=14000)
  for(const row of s.rows){
    const g=geometry(row)
    for(const time of [0,row.take.at,g.branch,g.impact,g.end]){
      const f=pose(row,g,time)
      check(Number.isFinite(f.d)&&Number.isFinite(f.speed)&&Number.isFinite(f.boost))
    }
    assert(Math.abs(pose(row,g,g.branch).d-54)<1e-6)
    assert(Math.abs(pose(row,g,g.impact).d-(row.take.side?69.6:55.74))<1e-6)
  }
}
assert(wins&&saved&&lost)
const b=journal(()=>memory())
const classic={at:day,rows:[{id:'compass',right:1,take:{at:900,side:-1,turns:[[230,-1]],partial:false}}]}
b.classic(classic);b.classic(classic)
assert.equal(b.data.study.compass.due,2)
assert.equal(b.data.normal.length,1)
b.practice('compass',true);b.practice('compass',true)
assert.equal(b.data.study.compass.due,0);assert(b.data.study.compass.mastered)
assert.equal(decodeOrdinary(classic).score,0)
assert.equal(arrived('#line=1.2.1.2'),null)
console.log('PASS all 150 originals, 8000 solved repairs, 1300 journeys', {wins,lost,saved},
  '4000 exact classic scores, bounded turn logs, handoffs, bookmarks, invitations, replay poses, JST, study, damage, quota and stale writes')
