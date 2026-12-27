import {el,group,row,button,note,facts,icon,description,option,picture,stats} from './widgets.js';
import {restore,begin,trials} from './journey.js';
import {orders,items} from './relics.js';
import {collection} from './review.js';

const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]%2147483647+1;
export function welcome(ui){
  const {store,challenge:start}=ui,data=store.data;
  const active=data.active?restore(data.active):null;
  const target=active?null:start;
  const heading=active?'途切れた旅の先へ':target?'同じ塔に挑戦':'三つの灯を救い出せ';
  const msg=active?'最後に記録した行動から再開。旅を終えると新たな塔に挑めます。':
    target?'届いた挑戦状と同じ職業、難易度、道と出目で '+target.score+' pt に挑戦。':
    '天井に海が広がる、逆さの塔。扉を選び、武具を鍛え、12階の魔竜を倒して空を取り戻そう。';
  const box=ui.screen('welcome','特別編　・　全12階',heading,msg,null);
  ui.show({kind:'poster',area:2,order:active?.order??target?.order??0,gear:active?.loadout,spirits:active?.spirits},
    active?description(active):'深淵の魔竜　・　水晶の洞窟');
  if(active){
    facts(box,[['職業',orders[active.order][0]],['現在地',active.index+1+'階'],['救出',active.spirits.length+'/3']]);
    if(start)note(box,'中断中の旅を終えると、届いた挑戦状を選べます。');
  }else if(target)facts(box,[['職業',orders[target.order][0]],['難易度',trials[target.trial]],['目標',target.score]]);
  else facts(box,data.finished?[['旅',data.finished+'回'],['登頂',data.ascended+'回'],['最高',Math.max(...data.best)+' pt']]:
    [['職業','3種'],['装備','18種'],['結末','5通り']]);
  const more=row(box);
  button(more,'旅の記録','spireHistory',()=>collection(ui,'runs'));
  button(more,'図鑑と称号','spireCollection',()=>collection(ui,'relics'));
  note(box,'通常の冒険とは別に、このブラウザへ自動保存。金貨も装備もゲーム内だけで使えます。');
  ui.foot('遊び方','spireGuide',()=>ui.rules(ui.home));
  ui.foot(active?'つづきから':target?'挑戦状を開く':'職業を選ぶ','spireStart',
    active?ui.resume:()=>selection(ui,target),true);
}
function selection(ui,link){
  let order=link?.order??0,trial=link?.trial??0,world=link?.seed??seed();
  const today=Number((window.AsobiNext?.jst(Date.now())||new Date(Date.now()+32400000).toISOString().slice(0,10)).replaceAll('-',''));
  const box=ui.screen('order',link?'同じ条件への挑戦':'旅立ちの支度',link?'挑戦状を確認':'職業を選ぶ',
    link?'送られた条件で始めます。':'職業ごとに初期装備、特性、奥義が変わります。');
  const tabs=row(box);
  const picks=orders.map((info,i)=>{
    const b=button(tabs,info[0],'spireJob'+i,()=>{order=i;draw();});
    b.disabled=!!link&&order!==i;
    return b;
  });
  const summary=group(box,'spBlock');
  function draw(){
    const s=begin(world,order,trial),spec=orders[order];
    ui.show(picture(s,'hero'),spec[0]+'　・　奥義「'+spec[2]+'」');
    picks.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===order)));
    summary.replaceChildren();summary.style.setProperty('--sp-color',spec[5]);
    el(summary,'b',spec[1]);
    note(summary,'初期装備　'+spec[4].filter(id=>id>=0).map(id=>items[id][0]).join('・'));stats(summary,s);
  }
  draw();
  const select=option(box,'spireTrial','難易度',['薄明　標準','奈落　上級'],trial,i=>{trial=i;draw();});
  select.disabled=!!link;
  const code=group(box,'spRow');
  const input=el(code,'input');
  input.type='text';input.inputMode='numeric';input.autocomplete='off';input.maxLength=10;
  input.id='spireSeed';input.setAttribute('aria-label','塔の番号');input.value=world;
  input.disabled=!!link;
  if(!link){
    button(code,'今日の塔','spireToday',()=>{input.value=world=today;});
    button(code,'抽選','spireRollSeed',()=>{input.value=world=seed();});
  }
  note(box,link?'挑戦状では職業・難易度・塔の番号が固定されます。':
    '塔の番号が同じなら、道・敵・出目も同じ。今日の塔は日本時間0時に更新します。');
  ui.foot('戻る','spireBack',ui.home);
  ui.foot('塔に入る','spireEnter',()=>{
    if(!/^\d{1,10}$/.test(input.value)||Number(input.value)<1||Number(input.value)>2147483647){
      ui.alert('塔の番号は1〜2147483647の半角数字で指定してください。');input.focus();return;
    }
    ui.beginRun(link?.seed??Number(input.value),order,trial);
  },true);
}
export function guide(ui,back){
  const box=ui.screen('guide','旅人の手引き','逆さの塔での戦い方','塔の番号と職業、難易度が同じなら、同じ選択をして同じ旅を再現できます。',null);
  ui.show({kind:'poster',area:1,order:1},'守護者は4・8・12階に出現');
  const chapters=[
    ['地図と灯の精','扉に続く橋は毎階違います。地図で3つの灯を探し、2階先までの道を決めてみよう。灯の間で探索を終え、金貨・薬・HPのいずれかを渡すと、最大HPとHPが8ずつ、会心率が1.8ポイント上がります。'],
    ['能力の抽選','道の強化対象は10以上の出目が増えます。BURSTは5つの文字がそれぞれ45%で点灯。全部揃うと高い数値が出やすくなり、75%で継続。別に毎階0.5%の確率で全能力10以上のフリーズが発生します。'],
    ['能力の効果','HPの出目1につき最大HPとHPが2増えます。ATKは剣撃、MAGは魔法、DEFは受けるダメージ、SPDは回避、LUKは会心と回避に影響します。'],
    ['装備を揃える','武器・防具・装飾を1つずつ装備。拾うと自動装備、同じ物ならⅢまで強化。以前の武具は袋に残り、次の抽選後に変更できます。同じ紋を2つ以上揃えると追加効果。着替えだけではHPは増えず、新しい上限で止まります。'],
    ['反撃と防御','行動ごとに1〜20を加え、会心なら通常1.6倍。表示は会心・回避前の範囲です。防御は剣撃の45%で攻撃し、反撃を35%に抑え、次の攻撃が1.18倍。敵を倒せば反撃はありません。'],
    ['構えを崩す','弱点は構えを2つ、大技への防御は2〜3つ削ります。0まで削ると反撃が消え、次の攻撃が1.3倍。剣撃・魔法で気力＋1、防御で＋2。気力3でATKとMAGの高い方を使う奥義が発動できます。'],
    ['状態異常と守護者','炎上は次の2手で最大HPの5.5%ずつ、封印は気力を1奪います。防御で付与を阻止。薬は最大HPの45%を回復し炎上を消しますが、反撃があります。守護者は残りHP半分で行動が変化。20手目の崩落は撃破しない限り回避できません。'],
    ['塔の難易度','奈落では敵のHPが約1.3倍、攻撃力が約1.26倍、構えが1増加。魔竜を倒し、最後の報酬を選ぶと登頂です。'],
    ['旅の点数','到達階×100（奈落は×200）、守護者×360、撃破×76、構え崩し×30、救出×200。登頂で1800と残りHPと金貨を加算します。'],
    ['操作と記録','数字キー1〜5で選択、Spaceで主な操作、Escで中断。選択を確定するたびに保存します。直近8回の終了記録から再生・分岐練習ができます。練習と再生は進行や実績の対象外です。']
  ];
  for(const [title,text] of chapters){
    const block=group(box,'spBlock');el(block,'h3',title);note(block,text);
  }
  ui.foot('戻る','spireBack',back,true);
}
