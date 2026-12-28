// One cue or decision from today's real opening state. This module is
// loaded only after a user asks for the tournament-specific question.
import {challenge,practicePouch} from './daily.mjs';
import {events} from './rules.mjs';
import {seedAt} from './sport-shared.mjs';
import {randomSequence} from './room-protocol.mjs';

let engine;
async function crystals(){
  // The public engine is a UMD script. Use a module URL distinct from the
  // spectator's import, and leave any existing game constructor intact.
  const old=Object.getOwnPropertyDescriptor(globalThis,'CrystalGame');
  try{
    const mod=await import('../crystal-pop/engine.js');
    return mod.default||globalThis.CrystalGame;
  }finally{
    if(old)Object.defineProperty(globalThis,'CrystalGame',old);
    else delete globalThis.CrystalGame;
  }
}
const coord=n=>'ABCDEFG'[n%7]+(1+Math.floor(n/7));
const names=['ピンク','水色','黄緑','黄色','紫'];
async function openingBoard(seed,r){
  const Game=await (engine??=crystals());
  const puzzle=new Game('easy',randomSequence(seed));
  const legal=[],other=[];
  for(let i=0;i<49;i++)for(const j of puzzle.near(i)){
    if(j<=i)continue;
    (puzzle.legal(i,j)?legal:other).push([i,j]);
  }
  const good=legal.filter(pair=>pair.every(i=>!puzzle.board[i].treasure));
  const winner=good.length?good[r%good.length]:legal[0];
  const decoys=other.filter(pair=>pair.every(i=>!winner.includes(i)&&!puzzle.board[i].treasure));
  const wrong=decoys[(r>>>8)%decoys.length];
  const board=puzzle.board.map(p=>p.c);
  puzzle.swapRaw(...winner);
  const run=puzzle.matches().find(row=>row.ids.some(i=>winner.includes(i)));
  const colour=names[puzzle.board[run.ids[0]].c];
  const pairs=[winner,wrong];
  const correct=r>>>31;
  if(correct)pairs.reverse();
  return {
    prompt:'今日の最初の盤面です。1手目で同じ色の宝石が消える交換はどちら？',
    options:pairs.map(pair=>pair.map(coord).join(' と ')),correct,
    why:winner.map(coord).join(' と ')+'を交換すると、'+colour+'の宝石が'+
      (run.axis?'縦':'横')+'に'+run.ids.length+'個並びます。続く4手も連鎖を狙いましょう。',
    art:{board,pairs}
  };
}

async function scenario({id,seed}){
  const r=seedAt(seed,194);
  if(id==='crystal-pop')return openingBoard(seed,r);
  if(id==='bowling'){
    const [{layout},{pinSpots}]=await Promise.all([
      import('./bowling-round.mjs'),import('../bowling/physics.js?v=20261220')
    ]);
    const {right,pins}=layout(seed,0);
    return {
      prompt:'今日の1投目に残ったのは'+pins[0]+'番だけ。直球を平行に転がすなら、立ち位置は中央からどちらへ？',
      options:['左へ','右へ'],correct:+right,
      why:pins[0]+'番は奥の'+(right?'右':'左')+'端です。立ち位置を寄せ、角度と回転を抑えて正面を通すと、1本とスペアで1,100点です。',
      art:{pins,spots:pinSpots()}
    };
  }
  if(id==='kyudo'){
    const {layout}=await import('./kyudo-round.mjs');
    const {wind}=layout(seed,0);
    const speed=Math.abs(wind).toFixed(1)+' m/s';
    return {
      prompt:'近的四射の1射目。'+(wind>0?'右':'左')+'向きに '+speed+' の風です。風の分だけ補正するならどこを狙う？',
      options:['中心より少し左','中心より少し右'],correct:+(wind<0),
      why:'矢は風下に流れます。会で揺れが収まったら、中心から風上の'+(wind>0?'左':'右')+'へ少し寄せて離しましょう。',
      art:{wind,speed}
    };
  }
  if(id==='billiards'){
    const [{layout},{POCKETS}]=await Promise.all([
      import('./billiards-round.mjs'),import('../billiards/physics.js?v=20261220')
    ]);
    const {positions,pocket}=layout(seed,0);
    return {
      prompt:'1球目の配置です。1番はどちらの中央ポケットに落とせば300点？',
      options:['左中央','右中央'],correct:+(pocket.x>0),
      why:'指定は'+pocket.name+'です。手球から1番へ当てるとき、金色の穴と1番を結ぶ線の延長を狙いましょう。手球が落ちると0点です。',
      art:{positions,pocket,pockets:POCKETS}
    };
  }
  if(id==='new-year-jump'){
    const {STAGES,AIR_MS,APEX_MS}=await import('../new-year-jump/rules.js?v=bell1');
    const stage=STAGES[seed%STAGES.length];
    const correct=r>>>31;
    const actual=(APEX_MS/1000).toFixed(2)+'秒前';
    const falseStart=([.16,.24,.42,.6][r%4]).toFixed(2)+'秒前';
    return {
      prompt:'今日の舞台は「'+stage+'」。滞空時間は'+(AIR_MS/1000)+'秒。頂点を午前0時に合わせる踏み切りは？',
      options:correct?[falseStart,actual]:[actual,falseStart],correct,
      why:'上昇は滞空時間の半分です。午前0時の'+actual+'を狙って、消える直前の時計からリズムを刻みましょう。',
      art:{stage,air:AIR_MS/1000}
    };
  }
  if(id==='darts'){
    const {wheel}=await import('./dart-round.mjs');
    const value=[13,15,16,17,18,19,20][r%7];
    const correct=+(3*value>50);
    return {
      prompt:'20 gのダーツで3投勝負。1本の得点が大きいのはどちら？',
      options:['ブル','トリプル'+value],correct,
      why:'今回はブルの内側も外側も50点。トリプル'+value+'は'+value+'×3で'+(value*3)+'点です。',
      art:{wheel,value}
    };
  }
  if(id==='gunman'){
    const correct=r>>>31;
    const accepted=125+(r%83)+' ms',early=78+((r>>>4)%22)+' ms';
    return {
      prompt:'「FIRE!」の合図からの反応時間です。一発勝負で記録として認められるのはどちら？',
      options:correct?[early,accepted]:[accepted,early],correct,
      why:'100 ms未満は予測撃ちで失格です。画面が切り替わるところまで見届けてタップしましょう。',art:{}
    };
  }
  if(id==='otoshidama-gacha'){
    const envelope=practicePouch(seed),name=['梅','竹','松'][envelope];
    return {
      prompt:'練習で「'+name+'」のポチ袋を開けました。同じ日に別の端末で「'+name+'」を選ぶと？',
      options:['同じ品が出る','別の抽選をする'],correct:0,
      why:'今日の3つの袋は、練習と記録の挑戦でも全員同じ中身です。通常の図鑑には登録されません。',
      art:{envelope}
    };
  }
  throw Error('大会が見つかりません。');
}

export async function question(event=challenge()){
  const item=await scenario(event);
  return {...event,...item,title:events[event.id].title};
}

const node=(tag,text='',name='')=>{
  const item=document.createElement(tag);
  if(tag==='button')item.type='button';
  if(name)item.className=name;
  item.textContent=text;
  return item;
};
function loadStyle(){
  if(document.getElementById('dailyPuzzleSheet'))return;
  const link=document.createElement('link');
  link.id='dailyPuzzleSheet';link.rel='stylesheet';
  link.href=new URL('./daily-puzzle.css?v=gp3',import.meta.url).href;
  link.onerror=()=>link.remove();
  document.head.append(link);
}
export async function render(host,{onPractice}={}){
  loadStyle();
  const [q,{picture}]=await Promise.all([question(),import('./daily-diagram.mjs')]);
  const root=node('section','','gp-puzzle');
  const left=node('div','','gp-prompt');
  root.setAttribute('aria-label','大会の一問');
  left.append(node('small',q.day+' ・ '+q.title),node('h3',q.prompt));
  const choices=node('div','','gp-options'),response=node('div','','gp-reason');
  response.setAttribute('role','status');
  function pick(index){
    const correct=index===q.correct;
    for(const [i,b] of [...choices.children].entries()){
      b.setAttribute('aria-pressed',String(i===index));
      b.dataset.outcome=i===q.correct?'good':'miss';
    }
    const why=node('p');
    why.append(node('strong',correct?'正解！　':'正解は「'+q.options[q.correct]+'」。'),q.why);
    const go=node(onPractice?'button':'a','同じ条件で練習する','gp-practice');
    if(onPractice)go.onclick=()=>onPractice(q.day);
    else go.href='/dev/platform/grand-prix/#daily-practice='+q.day;
    response.replaceChildren(why,go);
    if(response.getBoundingClientRect().bottom>innerHeight-20)response.scrollIntoView({block:'nearest'});
  }
  for(const [i,label] of q.options.entries()){
    const b=node('button');
    b.append(node('span',i?'B':'A'),label);
    b.onclick=()=>pick(i);
    choices.append(b);
  }
  left.append(choices,response);
  root.append(picture(q),left);
  host.replaceChildren(root);
}
