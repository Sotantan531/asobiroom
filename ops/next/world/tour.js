import {season,today} from './atlas.js';

// A separate outing has no game score, result event or league entry.
export function flight(day,state={}){
  const route=today(day),key=season(day).jst;
  const valid=state?.date===key&&Number.isInteger(state.count)&&state.count>=0&&state.count<=route.length;
  let count=valid?state.count:0;
  return {
    get count(){return count;}, get complete(){return count===route.length;},
    get next(){return route[count];}, route,
    arrive(i,at){
      if(key!==season(at).jst||this.complete||i!==this.next.i)return false;
      count++;
      return true;
    },
    save(){return {date:key,count};}
  };
}
export function pattern(s) {
  const c=s.palette;
  return [['#fff7cf','#71b5eb','#335bad'],['#fff4fa','#e884a7','#a43969'],
    ['#fff7b9','#1bdcaa','#068778'],['#fff0ac','#ff8a44','#b53525']][c];
}
