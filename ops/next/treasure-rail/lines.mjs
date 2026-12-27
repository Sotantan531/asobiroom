// Time, selections and the original centre line are sufficient for replay.
// No screenshots or encoded video are kept in the local journal.
import { clamp, fork, smooth, Round } from './ride.mjs'

export function trace(round) {
  const turns=[]
  let partial=false
  return {
    turn(time){
      const when=Math.min(round.duration,Math.max(turns.at(-1)?.[0]||0,Math.round(time-round.start)))
      if(turns.length>=96){turns.splice(1,1);partial=true}
      turns.push([when,round.side])
    },
    take(){
      return {at:Math.min(round.duration,round.duration-Math.floor(round.end-round.at)),side:round.side,turns,partial}
    }
  }
}
export function geometry(row){
  const {take,index,duration,q,ok}=row
  const round=new Round(q,index,0)
  round.duration=duration
  round.end=duration
  const d=round.distance(take.at)
  const rush=(fork-d)*1000/36
  const branch=take.at+rush
  const impact=branch+(take.side?1300:145)
  const end=impact+(ok?index===4?2300+3150:2570:1720)
  return {d,round,rush,branch,impact,end}
}
function selected(t,take) {
  if(t>=take.at)return take.side
  let side=0
  for(const [time,next] of take.turns){
    if(t<time)break
    side=next
  }
  return side
}
// The centreline and speed curve match the ridden route. The rig is
// animated from those events rather than from an accumulated physics state.
export function pose(row,g,time,reduced=false){
  const {take,index,ok}=row
  const ms=clamp(time,g.end)
  const side=selected(ms,take)
  const frame={d:0,t:ms/1000,side,turn:0,mood:'ride',speed:0,boost:0,reduced,replay:true}
  if(ms<take.at){
    frame.d=g.round.distance(ms)
    frame.speed=48000/g.round.duration*(.78+.44*ms/g.round.duration)
  }else if(ms<g.branch){
    const x=(ms-take.at)/g.rush
    frame.d=g.d+(fork-g.d)*(.22*x+.78*smooth(x))
    frame.boost=.5+Math.sin(Math.PI*x)*.5
    frame.speed=8+42*Math.sin(Math.PI*x)
  }else{
    const age=(ms-g.impact)*.001
    frame.turn=side
    if(age<0){
      frame.d=fork+.012*(ms-g.branch);frame.boost=.52;frame.speed=12
    }else if(!ok){
      const fall=Math.max(0,age-(side?.27:0))
      Object.assign(frame,{d:(side?69.6:55.74)+12*Math.min(age,.95),crack:age,fall,mood:'fall',
        speed:fall?0:12,boost:clamp(1-age*2)})
    }else if(index===4&&age>=2.3){
      Object.assign(frame,{d:88.8,success:true,celebrate:age-2.3,finish:age-2.3,mood:'cheer'})
    }else{
      const party=Math.max(0,age-1),slowing=clamp(party/1.2)
      Object.assign(frame,{d:69.6+12*Math.min(1,age)+7.2*slowing*(2-slowing),
        success:true,celebrate:party,mood:party?'cheer':'ride',speed:12*(1-slowing)})
      if(index!==4&&age>2.12){
        frame.boost=clamp((age-2.12)*2)
        frame.d+=10*frame.boost*frame.boost
        frame.speed+=40*frame.boost
      }
    }
  }
  return frame
}
