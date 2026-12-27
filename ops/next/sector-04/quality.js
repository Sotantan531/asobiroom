// Keep fixed-step movement, touch events and clocks independent from
// GPU presentation. Render deadlines stay aligned to the screen timer,
// including 90/120 Hz displays and occasional short stalls.
const presets=[
  {hz:120, phone:830000, pc:1770000, phoneDPR:1.65, pcDPR:1.7, low:.68},
  {hz:30, phone:495000, pc:921600, phoneDPR:1.2, pcDPR:1.2, low:.77},
  {hz:60, phone:830000, pc:1770000, phoneDPR:1.65, pcDPR:1.7, low:.81},
  {hz:60, phone:1340000, pc:2560000, phoneDPR:2.15, pcDPR:2.15, low:.87},
  {hz:120,phone:2280000, pc:3686400, phoneDPR:2.65, pcDPR:2.65, low:.9},
];
export const preset=i=>Number.isInteger(i)&&presets[i]?i:0;
export function cap(i,w,h,dpr,touch) {
  const q=presets[preset(i)];
  return Math.min(dpr||1,touch?q.phoneDPR:q.pcDPR,Math.sqrt((touch?q.phone:q.pc)/w/h));
}
export function limiter(){
  let deadline=0,last=0;
  return {
    set(i){
      this.profile=presets[preset(i)];
      this.interval=1000/this.profile.hz;
      this.reset();
    },
    reset(){last=deadline=0;},
    draw(t){
      if(deadline&&t<deadline-1.25&&t>=last)return false;
      const i=this.interval;
      deadline=!deadline||t<last||t>deadline+i?t+i:deadline+i;
      last=t;
      return true;
    },
  };
}
