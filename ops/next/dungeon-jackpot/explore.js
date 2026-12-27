import {maxHP,enemyRoute,labels} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {el,note,row,button,icon,group,picture,stats,description,percent} from './widgets.js';
import {labelOf,sigil,region,regions,wisps} from './labyrinth.js';
import {routePage,mapPage} from './path.js';
import {orders,slots,sets,items,setOf,slotOf,pair,bonus,itemName,suit,options,affordable,brew,escapeRate} from './relics.js';
import {spiritPrice,spiritHP,canRelease} from './journey.js';
import {critRate,dodgeRate} from './duelist.js';
import {reels} from './ritual.js';

const keyOf=i=>['blade','shield','jewel'][i];
function itemRow(box,s,id){
  const type=setOf(id);
  const top=group(box,'spTitleRow');
  el(top,'b',itemName(s,id));el(top,'em',bonus(id,s.bag[id]));
  el(box,'small',sets[type][0]+'の紋　・　'+items[id][3]);
}
export function kit(ui,s,draft=null,usePotion=false){
  const live=draft!==null;
  const copy={...s};suit(copy,live?draft:s.loadout);
  const box=ui.screen('kit',description(s),live?'装備を選ぶ':'装備と能力',
    live?'選択後、探索を始めると確定します。装備で上限が下がるとHPも下がります。':'能力抽選のあと、探索前に装備の変更ができます。',copy);
  ui.show(picture(copy,'hero'),orders[s.order][0]+'　・　奥義「'+orders[s.order][2]+'」');
  stats(box,copy);
  note(box,'会心 '+percent(critRate(copy))+'　回避 '+percent(dodgeRate(copy))+'　罠の回避 '+percent(escapeRate(copy)));
  for(const [set,[title,color,text]] of sets.entries())if(pair(copy,set)){
    const block=group(box,'spBlock');block.style.setProperty('--sp-color',color);
    el(block,'b',title+'の共鳴');note(block,text);
  }
  for(const [slot,name] of slots.entries()){
    const ids=items.map((_,i)=>i).filter(i=>slotOf(i)===slot&&s.bag[i]>0);
    el(box,'h3',name);
    if(!ids.length)note(box,'まだ入手していません。');
    for(const id of ids){
      const next=copy.loadout.slice();next[slot]=id;
      if(live){
        const btn=button(box,'','spireKit'+id,()=>kit(ui,s,next,usePotion),'spChoice');
        btn.setAttribute('aria-pressed',String(copy.loadout[slot]===id));
        btn.style.setProperty('--sp-color',sets[setOf(id)][1]);
        icon(btn,keyOf(slot));itemRow(group(btn),s,id);
      }else{
        const item=group(box,'spBlock');
        item.style.setProperty('--sp-color',sets[setOf(id)][1]);itemRow(item,s,id);
        if(id===s.loadout[slot])el(item,'span','装備中','spSafe');
      }
    }
  }
  note(box,'同じ紋を2つ揃えると共鳴。紋の種類と効果は図鑑で確認できます。');
  ui.foot(live?'前の装備に戻す':'戻る','spireBack',ui.navigate,!live);
  if(live)ui.foot('この装備で準備','spireApplyKit',()=>supply(ui,s,copy.loadout,usePotion),true);
}
function ready(ui,s){
  const box=ui.screen('ready',(s.index+1)+'階　・　'+regions[region(s.index)][0],
    s.choice.name,labelOf(s.choice)+' が伸びやすい道です。6つの能力を抽選します。');
  ui.show(picture(s,'hero'),s.choice.foe?'この先に '+s.choice.foe.name:sigil[s.choice.kind][2]);
  reels(box,s,null);
  stats(box,s);
  note(box,s.fever?'BURST継続中。全能力の高い出目が増えます。':'BURSTの5文字が揃うと、高い出目が増えます。全リール10以上のフリーズも。');
  ui.foot('地図','spireMap',()=>mapPage(ui,s,region(s.index),ui.navigate));
  ui.foot('回す','spireSpin',()=>ui.put([0]),true);
}
function supply(ui,s,draft=s.loadout,usePotion=false){
  const c=s.choice,draw=s.draw;
  const label=draw.globalFreeze?'フリーズ　全能力10以上':draw.feverActive?'BURST　'+s.chain+'連':'探索の準備';
  const copy={...s};suit(copy,draft);
  const box=ui.screen('supply',(s.index+1)+'階　・　'+c.name,label,'',copy);
  ui.show({...picture(copy,'hero'),burst:draw.feverActive,freeze:draw.globalFreeze},
    c.foe?'次の敵　'+c.foe.name:sigil[c.kind][2]);
  reels(box,s,draw);stats(box,copy);
  const controls=row(box);
  let heal=false;
  button(controls,'装備を変更','spireBag',()=>kit(ui,s,draft,heal));
  if(s.potions&&s.hp<maxHP(s)){
    const usable=Math.min(maxHP(copy),s.hp+brew(s))-copy.hp;
    if(usable>0){
      const b=button(controls,'薬を使う ＋'+usable,'spireHeal',()=>{
        heal=!heal;copy.hp+=heal?usable:-usable;
        copy.potions+=heal?-1:1;
        b.setAttribute('aria-pressed',String(heal));
        b.textContent=heal?'薬を取り消す':'薬を使う ＋'+usable;ui.meters(copy);
      });
      b.setAttribute('aria-pressed','false');
      if(usePotion)b.click();
    }
  }
  note(box,'探索に進むと装備を確定します。薬は着替える前に1個だけ使用でき、戦闘中にも使えます。');
  ui.foot('地図','spireMap',()=>mapPage(ui,s,region(s.index),()=>supply(ui,s,draft,heal)));
  ui.foot(enemyRoute(c.kind)?'戦闘へ':'探索する','spireProceed',()=>ui.put([Number(heal),...draft]),true);
}
function loot(ui,s){
  const c=s.choice,duel=!!s.duel;
  const detail=duel?s.log.at(-1).event:c.kind==='treasure'?'宝箱には装備と金貨。どれを選んでも25Gもらえます。':
    c.kind==='trap'?'罠の回避率 '+percent(escapeRate(s))+'。失敗してHPが0になると旅が終わります。':sigil[c.kind][2]+'。';
  const box=ui.screen('loot',(s.index+1)+'階　・　'+c.name,duel?'戦利品を選ぶ':'探索の選択',detail);
  const treasure=['elite','boss','treasure','trap','merchant'].includes(c.kind);
  ui.show(picture(s,treasure?'loot':c.kind==='shrine'?'wisps':'hero'),c.foe?c.foe.name+'を撃破':c.name);
  for(const [i,opt] of options(s).entries()){
    const btn=button(box,'','spirePick'+i,()=>ui.put([i]),'spChoice');
    btn.disabled=!affordable(s,opt);
    if(opt.gear!=null){
      btn.style.setProperty('--sp-color',sets[setOf(opt.gear)][1]);
      icon(btn,keyOf(slotOf(opt.gear)));
    }else icon(btn,opt.potion?'heart':opt.gold?'wallet':c.kind);
    const info=group(btn),title=group(info,'spTitleRow');
    el(title,'b',opt.name);
    if(opt.cost||opt.curse)el(title,'em',opt.cost?opt.cost+'G':'HP −'+opt.curse);
    if(opt.gear!=null)el(info,'small',slots[slotOf(opt.gear)]+' ・ '+sets[setOf(opt.gear)][0]+'の紋');
    el(info,'small',opt.desc);
  }
  note(box,'選べるのは1つ。入手した武具は自動装備。同じ装備はⅢまで強化できます。');
  ui.foot('装備と能力','spireBag',()=>kit(ui,s));
}
function rescue(ui,s){
  const [name,owner,msg]=wisps[region(s.index)];
  const box=ui.screen('rescue',name,owner+'の願い','「'+msg+'」');
  ui.show(picture(s,'wisps'),s.log.at(-1).event);
  note(box,'灯を救うと、最大HPとHPが8ずつ増え、会心率が1.8ポイント上がります。');
  for(const [i,label] of [spiritPrice(s)+'Gを捧げる','回復薬を1個渡す','HPを'+spiritHP(s)+'分ける','見送る'].entries()){
    const b=button(box,label,'spirePick'+i,()=>ui.put([i]));
    b.disabled=!canRelease(s,i);
  }
  ui.foot('これまでの灯','spireMap',()=>mapPage(ui,s,region(s.index),ui.navigate));
}
function verdict(ui,s){
  const log=s.log.at(-1),next=s.map[s.index+1];
  const box=ui.screen('verdict',(s.index+1)+'階　・　'+s.choice.name,
    s.duel?'戦闘を終えて':'探索を終えて',log.event);
  ui.show(picture(s,s.duel?'victory':'hero'),orders[s.order][0]+'　・　撃破 '+s.defeated+'体');
  stats(box,s);
  const branch=group(box,'spBlock');
  el(branch,'h3','次の階　'+(s.index+2)+'階');
  note(branch,next[0].foe?.boss?next[0].foe.name+'が待っています。':
    s.choice.next.map(j=>next[j].name+(next[j].spirit?'（灯）':'')).join(' ／ '));
  ui.foot('地図','spireMap',()=>mapPage(ui,s,region(s.index+1),ui.navigate));
  ui.foot('次の階へ','spireNext',()=>ui.put([0]),true);
}
export function explore(ui,s){
  ({route:routePage,ready,supply,loot,rescue,verdict})[s.phase](ui,s);
}
