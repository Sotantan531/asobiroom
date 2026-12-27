// Pure parcel and postcard rules used in a browser and in the DEV room.
// Stable numbers refer to existing collection entries. No currency, original
// ownership or other profile fields are managed by these matches.
export const kinds=['おこづかい','食卓','暮らし','遊び','旅と自然','家族','ふしぎ'];
const categories=[
  [1,2,3,4,5,6,7,8,9,10,19,21,22,23,24,25,26,27,41,42,43,44,45,46,60,61,62,63,64,65,81,82,83,84,85,86,91,96],
  [16,17,29,32,34,37,48,52,59,69,74,93],
  [11,13,15,20,30,35,38,47,56,58,67,73,89],
  [14,33,40,49,50,53,54,66,76,95],
  [12,18,72,79,87,88,90,92,97,99],
  [28,31,36,39,51,55,68,75,77,78],
  [57,70,71,80,94,98,100]
];
export const kind=id=>categories.findIndex(g=>g.includes(id));
export const tiers=['N','R','SR','SSR','UR','SECRET'];
export const tier=id=>[20,40,60,80,95,100].findIndex(max=>id<=max);
const valid=id=>Number.isInteger(id)&&id>=1&&id<=100;
export const target=6;
export const monthSeed=period=>Number(period.replace('-',''))*313+1259;
export const daySeed=day=>Number(day.replaceAll('-',''))*83+5;
export function market(seed,level=0){
  if(!Number.isInteger(seed)||seed<=0||seed>2147483647||!Number.isInteger(level)||level<0||level>11)
    throw Error('Unknown delivery route');
  let x=(seed%2147483646)+1;
  const next=n=>{x=x*48271%2147483647;return x%n;};
  function mix(values){
    const list=values.slice();
    for(let i=list.length-1;i>0;i--){
      const j=next(i+1);
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  // Pick the hidden feasible assignment first. There is always a path
  // to all 1000 points. The two other parcels are left over.
  const groups=mix(categories).slice(0,4+next(3));
  const rack=[];
  for(let i=0;i<8;i++){
    const ids=groups[i%groups.length].filter(id=>!rack.includes(id));
    rack.push(ids[next(ids.length)]);
  }
  const stock=mix(rack);
  const route=mix(stock).slice(0,target);
  const orders=route.map((id,i)=>{
    const alt=stock.filter(n=>kind(n)!==kind(id)),other=alt[next(alt.length)];
    const t=tier(id),k=kind(id);
    const any=level>=3&&next(2)===1;
    const fine=level<=1?0:next(2);
    const side=fine?t:Math.floor(t/2)*2;
    const options=fine?[t]:[side,side+1];
    return {
      kind:any?mix([k,kind(other)]):[k],tier:options,
      relay:i?(level>=6?next(2):0):-1,
      // The two relays ask for a change of category or change of tier.
      same:i?[kind(id)===kind(route[i-1]),tier(id)===tier(route[i-1])]:[]
    };
  });
  return {stock,orders};
}
export function award(order,id,last){
  const tag=order.kind.includes(kind(id)),star=order.tier.includes(tier(id));
  const r=order.relay;
  const link=r<0?false:r===0?(kind(id)===kind(last))===order.same[r]:(tier(id)===tier(last))===order.same[r];
  return {tag,star,link,score:(tag?90:0)+(star?60:0)+(link?20:0)};
}
export function calculate(board,plays){
  if(!Array.isArray(plays)||plays.length>target||new Set(plays).size!==plays.length||
    !plays.every(x=>board.stock.includes(x)))return null;
  return plays.reduce((s,n,i)=>s+award(board.orders[i],n,plays[i-1]).score,0);
}
// Exact remaining optimum. The state also includes the previous parcel,
// because the relay bonus depends on it. No search runs in multiplayer.
export function best(board,plays=[]){
  const root=calculate(board,plays);
  if(root===null)return null;
  const memo=new Map();
  const visit=(mask,last,step)=>{
    if(step===target)return {score:0,sequence:[]};
    const key=mask*128+(last||0);
    if(memo.has(key))return memo.get(key);
    let top={score:-1};
    board.stock.forEach((id,i)=>{
      if(mask&(1<<i))return;
      const gain=award(board.orders[step],id,last).score;
      const rest=visit(mask|(1<<i),id,step+1);
      if(gain+rest.score>top.score)top={score:gain+rest.score,sequence:[id,...rest.sequence]};
    });
    memo.set(key,top);return top;
  };
  const used=plays.reduce((m,id)=>m|(1<<board.stock.indexOf(id)),0);
  const done=visit(used,plays.at(-1),plays.length);
  return {score:root+done.score,sequence:done.sequence};
}
export function checkLedger(period,proof,score){
  if(!proof||proof.month!==period||Object.keys(proof).sort().join()!=='month,plays'||
    !Array.isArray(proof.plays)||proof.plays.length!==target)return false;
  return calculate(market(monthSeed(period),10),proof.plays)===score;
}

export function handshake(events){
  const s={seals:[null,null],ok:[false,false],revision:0,done:false};
  for(const {index,move:m} of events){
    if(s.done||![0,1].includes(index)||!m||m.rev!==s.revision||Object.keys(m).length!==2)return null;
    if(valid(m.offer)){
      s.seals[index]=m.offer;
      s.ok=[false,false];
      s.revision++;
    }else if(typeof m.confirm==='boolean'&&s.seals.every(valid))s.ok[index]=m.confirm;
    else return null;
    s.done=s.ok.every(Boolean);
  }
  return s;
}

export function parcelRoom(next,sender,msg){
  const {log,mode,seed,players}=next;
  if(mode==='postcards'){
    const moves=msg.type==='post'?log:log.concat({index:sender,move:msg.move});
    const s=handshake(moves);
    if(!s||moves.length>56||players.some(p=>p.out))return false;
    return msg.type==='post'?s.done&&msg.score===1:s.done||moves.length<55;
  }
  if(mode!=='delivery')return false;
  const board=market(seed,7);
  const plays=log.map(p=>p.move.id);
  if(msg.type==='post')return plays.length===target&&calculate(board,plays)===msg.score;
  const m=msg.move;
  return plays.length<target&&sender===plays.length%players.length&&Object.keys(m).length===2&&
    m.n===plays.length&&calculate(board,plays.concat(m.id))!==null&&!players.some(p=>p.out);
}
