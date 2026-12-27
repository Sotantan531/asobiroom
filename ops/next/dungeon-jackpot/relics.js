import {maxHP,healing,avoidance,labels} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {stream,region} from './labyrinth.js';
export const orders=[
  ['灯衛士','防御時に大技の構えを崩しやすい。','黎明斬',[4,4,4,0,0,0],[0,6,-1],'#f98c68'],
  ['星詠み','魔法で弱点を突くと気力がもう1増える。','星の雨',[1,0,1,7,1,2],[1,7,-1],'#9e9aff'],
  ['風渡り','戦利金が8G増加。戦闘開始時に気力が1増える。','双閃',[1,2,0,1,4,4],[2,-1,12],'#68e5d3']
];
export const slots=['武器','防具','装飾'];
export const sets=[
  ['日輪','#ffb36a','防御時にHPを6回復'],
  ['天球','#a59dff','魔法と奥義の威力＋15%'],
  ['風見','#58ead0','回避率＋7%'],
  ['流星','#fd89b4','会心率＋12%'],
  ['白銀','#bed9ff','受ける反撃を15%軽減'],
  ['黒曜','#cca1ff','全攻撃の威力＋20%']
];
// i and v feed the original stat()/maxHP() model. Ranks multiply only
// the base bonus, never the trigger. These numeric indexes are save IDs.
export const items=[
  ['灯衛の剣',1,5,'防御後の攻撃＋15%'],
  ['星詠みの杖',3,6,'魔法で構えをさらに1削る'],
  ['風渡りの双剣',1,4,'剣撃にもSPDの15%を加算'],
  ['流星の斧',1,9,'会心ダメージが1.9倍'],
  ['白銀の剣',1,8,'敵のHPが半分以下なら攻撃＋25%'],
  ['黒曜の魔槍',3,11,'奥義で最大HPの12%を回復'],
  ['灯衛の大盾',2,6,'防御時の反撃をさらに半減'],
  ['天球の外套',0,14,'気力1で開戦'],
  ['風見の軽鎧',4,9,'回避時に気力＋1'],
  ['流星の胸当て',2,9,'会心でHPを8回復'],
  ['白銀の胸甲',0,24,'炎上を防ぐ'],
  ['黒曜の甲冑',2,11,'HP半分以下で反撃を25%軽減'],
  ['日輪の護符',0,12,'回復薬の効果＋最大HPの20%'],
  ['天球の耳飾り',3,7,'最初の攻撃＋40%'],
  ['風見の靴',4,7,'罠を必ず回避'],
  ['流星の指輪',5,12,'宝物庫・戦闘で＋12G'],
  ['白銀の鈴',5,9,'戦闘勝利でHPを12回復'],
  ['黒曜の瞳',5,14,'奥義で構えをさらに2削る']
];
export const setOf=id=>id%6;
export const slotOf=id=>Math.floor(id/6);
export const wearing=(s,id)=>s.loadout[slotOf(id)]===id;
export const pair=(s,i)=>s.loadout.filter(id=>setOf(id)===i).length>=2;
export const nextRank=(s,id)=>Math.min(3,(s.bag[id]||0)+1);
export const value=(id,level)=>Math.round(items[id][2]*(1+(level-1)*.6));
export const bonus=(id,r)=>labels[items[id][1]]+' ＋'+value(id,r);
export const rankText=r=>'ⅠⅡⅢ'[r-1]||'';
export const itemName=(s,id)=>items[id][0]+' '+rankText(s.bag[id]);
export const brew=s=>Math.min(maxHP(s)-s.hp,healing(s)+(wearing(s,12)?Math.ceil(maxHP(s)*.2):0));
export const escapeRate=s=>wearing(s,14)?1000:avoidance(s);
export const validKit=(s,kit)=>Array.isArray(kit)&&kit.length===3&&
  kit.every((id,i)=>Number.isInteger(id)&&(id===-1||slotOf(id)===i&&s.bag[id]>0));
export function suit(s,kit){
  if(!validKit(s,kit))throw Error('Unknown gear');
  s.loadout=kit.slice();
  s.equipment=kit.filter(id=>id>=0).map(id=>({i:items[id][1],v:value(id,s.bag[id]),name:itemName(s,id)}));
  // Preserve the current total on a swap. HP relics raise the ceiling.
  s.hp=Math.min(s.hp,maxHP(s));
}
const gear=(s,id,cost=0,curse=0)=>({
  gear:id,name:items[id][0],cost,curse,
  desc:s.bag[id]===3?'最高段階のため45Gに換金':bonus(id,nextRank(s,id))+'　'+items[id][3]
});
export function options(s){
  const rng=stream(s.seed,s.index,20+s.choice.lane);
  const pick=(pool)=>pool[Math.floor(rng()*pool.length/1000)];
  const all=items.map((_,i)=>i),high=all.filter(i=>i%6>=3);
  const fresh=pool=>{
    const usable=pool.filter(id=>s.bag[id]!==3);
    return pick(usable.length?usable:pool);
  };
  const rare=s.draw.feverActive||s.draw.globalFreeze||rng()<110+17*region(s.index);
  const a=fresh(rare?high:all),b=fresh(all.filter(i=>slotOf(i)!==slotOf(a)));
  const jewel=fresh(high);
  const heal=n=>Math.min(maxHP(s)-s.hp,Math.ceil(maxHP(s)*n));
  const potion=n=>({name:'回復薬を調合',desc:'回復薬を'+n+'個入手',potion:n});
  const forge=(id,cost)=>({...gear(s,id,cost),name:items[id][0]+'を鍛造'});
  const upgrade=s.loadout.filter(id=>id>=0&&s.bag[id]<3);
  const gold=n=>({name:'金貨を受け取る',desc:'所持金 ＋'+n+'G',gold:n});
  switch(s.choice.kind){
    case 'elite':case 'boss':return [gear(s,jewel),gear(s,b),gold(54)].filter((x,i)=>i!==1||b!==jewel);
    case 'treasure':return [gear(s,a),gear(s,b),gold(49)];
    case 'merchant':return [
      gear(s,a,36),gear(s,b,45),{...potion(2),cost:29},
      {name:'採集を手伝う',desc:'回復薬1個と12G',potion:1,gold:12}
    ];
    case 'rest':return [
      {name:'焚き火を囲む',desc:'HP ＋'+heal(.52)+'、気力＋1',heal:heal(.52),power:1},
      ...upgrade.map(id=>forge(id,20)),potion(1)
    ];
    case 'shrine':return [
      {name:'祭壇に祈る',desc:'MAGとLUK＋4、回復薬1個',stats:[0,0,0,4,0,4],potion:1},
      gear(s,jewel,0,Math.ceil(maxHP(s)*.24)),
      {name:'奉納する',desc:'最大HP＋18、HP＋18',stats:[9,0,0,0,0,0],heal:18,cost:34}
    ];
    case 'trap':return [
      {name:'吊り橋を渡る',desc:'成功で'+items[jewel][0]+'と36G。失敗でHP −'+Math.ceil(maxHP(s)*.23),trap:jewel},
      {name:'安全な道を進む',desc:'SPD＋4、気力＋1',stats:[0,0,0,0,4,0],power:1},
      {name:'罠を解除する',desc:'確実に'+items[a][0]+'を回収',gear:a,cost:31}
    ];
  }
  return [];
}
export const affordable=(s,opt)=>!!opt&&(!opt.cost||opt.cost<=s.gold)&&(!opt.curse||opt.curse<s.hp);
export function collect(s,item){
  const text=[];
  const gain=n=>{s.gold+=n;text.push(n+'G');};
  function take(id){
    if(s.bag[id]===3){gain(45);return;}
    const slot=slotOf(id),previous=maxHP(s);
    s.bag[id]=nextRank(s,id);
    const kit=s.loadout.slice();
    kit[slot]=id;suit(s,kit);
    s.hp+=Math.max(0,maxHP(s)-previous);
    text.push(itemName(s,id)+'を装備');
  }
  if(item.cost){s.gold-=item.cost;text.push('−'+item.cost+'G');}
  if(item.curse){s.hp-=item.curse;text.push('HP −'+item.curse);}
  if(item.gear!=null)take(item.gear);
  if(item.trap!=null){
    if(stream(s.seed,s.index,9)()<escapeRate(s)){
      text.push('罠を回避');take(item.trap);gain(36);
    }else{
      const n=Math.min(s.hp,Math.ceil(maxHP(s)*.23));
      s.hp-=n;text.push('罠でHP −'+n);
    }
  }
  if(item.stats)item.stats.forEach((n,i)=>{
    if(!n)return;
    s.stats[i]+=n;text.push((i?labels[i]:'最大HP')+' ＋'+(i?n:n*2));
  });
  if(item.gold)gain(item.gold);
  if(item.potion){s.potions+=item.potion;text.push('回復薬 ＋'+item.potion);}
  if(item.heal){s.hp+=item.heal;text.push('HP ＋'+item.heal);}
  if(item.power){s.power=Math.min(3,s.power+item.power);text.push('気力 '+s.power+'/3');}
  if(s.choice.kind==='treasure')gain(wearing(s,15)?37:25);
  return text.join(' ・ ');
}
