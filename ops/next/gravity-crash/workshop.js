import {NORMAL_NAMES} from '../../gravity-crash/assembly.js?v=20261220';
import {zones,levels,trials,labels,month,course,event,invite,league,duel,crew,build,poseChoices,summary} from './catalog.js';
import {stars,trims} from './ledger.js';

export const $=id=>document.getElementById(id);
export function put(parent,tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  parent.append(el);
  return el;
}
export function button(parent,text,fn,id,cls){
  const b=put(parent,'button',text,cls);
  b.type='button';
  if(id)b.id=id;
  b.onclick=fn;
  return b;
}
export function select(parent,name,options,value,fn,id){
  const label=put(parent,'label',name,'gcPick');
  const box=put(label,'select');box.id=id;
  for(const [key,text] of options){
    const el=put(box,'option',text);
    el.value=key;el.selected=key===value;
  }
  box.onchange=()=>fn(box.value);
  return box;
}
const sections=['耐久試験','月例','自由試験','通信','装備'];
const starLabel=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const keys=['wind','dir','quake','slide','moon','tower','ice','blast'];
const inputs={
  wind:['風速',null,20],dir:['風向き',labels],quake:['地震',['なし','弱','中','強']],slide:['往復',['なし','18 cm','29 cm','42 cm']],
  moon:['重力',['地球','火星','月']],tower:['架台',['なし','2層','4層','6層']],ice:['床材',['ゴム','氷']],blast:['爆発',['なし','1本','2本','3本']],
};
const randomSeed=()=>1+crypto.getRandomValues(new Uint32Array(1))[0]%2147483646;
const icons=[
  'M32 8V54M11 23H53M21 23L9 42H29ZM43 23L33 42H55ZM19 54H45',
  'M9 24H37C50 24 49 10 40 10Q35 10 35 15M8 33H49C61 33 59 22 54 21M8 42H31C44 42 42 55 32 55Q26 55 26 51',
  'M7 32H17L21 21L25 41L31 7L36 57L41 21L45 36L48 32H57',
  'M32 8V56M11 20L53 44M11 44L53 20M25 13L32 20L39 13M25 51L32 44L39 51M12 28L21 26L18 17M52 36L43 38L46 47M52 28L43 26L46 17M12 36L21 38L18 47',
  'M50 40A21 21 0 1 1 28 11A18 18 0 0 0 50 40ZM46 7V26M37 16H55M46 52H54M50 48V56',
  'M7 23H57M14 16L7 23L14 30M50 16L57 23L50 30M12 38H52V48H12ZM20 49V54M44 49V54',
  'M13 55H51M19 55L24 10H40L45 55M23 12L42 33L20 54M41 12L22 33L44 54M17 32H47M16 9H48',
  'M35 6L15 36H29L26 58L49 26H35ZM10 14L16 20M8 49L15 44M50 12L45 18M53 49L46 43',
];
export function stamp(parent,i){
  const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg');
  icon.setAttribute('viewBox','0 0 64 64');icon.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');
  path.setAttribute('d',icons[i]);icon.append(path);parent.append(icon);
}
export class Workshop{
  constructor(manager){
    this.host=manager;
    this.card=manager.card;
    this.api=manager.api;
    this.dialog=$('gcShop');this.content=$('gcBody');this.tabs=$('gcTabs');
    this.id=0;this.tab=0;this.match=duel;this.slot=0;
    this.custom=build({pose:0,wind:10,dir:0},randomSeed());
    this.locked=invite(this.api?.challenge?.());
    for(const m of [duel,crew])if(this.api?.roomInvite?.(m)){this.tab=3;this.match=m}
    $('gcOpen').onclick=()=>this.open();
    this.dialog.oncancel=e=>{e.preventDefault();this.close()};
    this.dialog.addEventListener('keydown',e=>e.stopPropagation());
    $('gcClose').onclick=()=>this.close();
    $('gcLaunch').onclick=()=>this.start();
    for(const [i,name] of sections.entries())button(this.tabs,name,()=>{
      this.tab=i;this.locked=null;this.refresh();
    },'gcTab'+i);
    this.status();
  }
  status(){
    $('gcStars').textContent=stars(this.card.v)+' / 72';
  }
  close(){if(this.dialog.open)this.dialog.close();this.status()}
  open(i=this.tab){
    if(this.host.joined){this.host.room(this.host.joined);return}
    this.tab=i;
    this.refresh();if(!this.dialog.open)this.dialog.showModal();
  }
  start(){
    if(this.host.joined){this.host.room(this.host.joined);return}
    if(this.tab===4&&!this.locked){this.close();return}
    if(this.tab===3&&!this.locked){this.host.room(this.match);return}
    if(this.spec.mode===league&&this.spec.seed!==month()&&!this.locked){
      this.refresh();this.note('月が変わりました。内容を確認してください。');return;
    }
    this.host.start(this.spec);
  }
  note(text){$('gcMemo').textContent=text}
  refresh(){
    const b=this.content;
    this.tabs.hidden=!!this.locked||!!this.host.joined;
    [...this.tabs.children].forEach((t,i)=>t.setAttribute('aria-pressed',i===this.tab));
    const header=this.locked?'届いた挑戦状':'耐久ラボ';
    $('gcHeading').textContent=header;
    b.replaceChildren();
    this.note(this.card.locked?'この端末の保存を保護しています。変更は今回だけ有効です。':'');
    this.spec=null;
    let go='試験を始める';
    if(this.host.joined){
      put(b,'h3',this.match===crew?'協力ルームで待機中':'対戦ルームで待機中');
      put(b,'p','別の試験に移るには通信ルームから退出してください。');
      go='ルームに戻る';
    }else if(this.locked){
      this.spec=this.locked;
      this.describe(b,this.spec);
      put(b,'h3','目標　'+this.spec.target+' 点');
      put(b,'p','同じ支柱・条件で目標を超えよう。月間順位や試験の星には反映されません。');
      button(b,'通常の試験を選ぶ',()=>{this.locked=null;this.refresh()},'gcDismiss');
      go='挑戦する';
    }else if(this.tab===0)this.tests(b);
    else if(this.tab===1){
      this.spec=event(league,month());this.describe(b,this.spec);
      const mark=this.card.v;
      put(b,'h3',String(this.spec.seed%100)+'月の自己ベスト　'+(mark.month===month()?mark.record+' 点':'—'));
      put(b,'p','日本時間の月替わり。全員同じ装置と支柱で7手に挑みます。結果画面で月間リーグに参加できます。');
    }else if(this.tab===2)this.free(b);
    else if(this.tab===3){
      this.multiplayer(b);go='通信ルームを開く';
    }else{
      this.equip(b);go='装備を確認して戻る';
    }
    if(this.spec)put(b,'p','支柱を選び DOWN。下線が長いほど高得点。安全なら100〜300点、目標達成でさらに900点。転倒か6秒経っても揺れが収まらないと終了。','gcHelp');
    $('gcLaunch').textContent=go;
    const tip=$('gcBrief');
    tip.textContent=this.spec?this.spec.name+'　'+this.spec.goal+' 手'+(this.spec.target!=null?'　目標 '+this.spec.target+'点':''):'';
    this.content.scrollTop=0;
  }
  describe(b,s){
    const c=put(b,'div',null,'gcIntro');
    c.style.setProperty('--gc-accent',zones[s.zone][3]);
    const e=put(c,'div',null,'gcEmblem');
    stamp(e,s.zone);
    const text=put(c,'div');
    put(text,'small',zones[s.zone][1]+'　/　'+s.count+'本');
    put(text,'h3',s.name+'　'+s.goal+'手');
    put(text,'span',NORMAL_NAMES[s.pose]+' ・ '+summary(s));
    put(b,'p',zones[s.zone][2]);
  }
  tests(b){
    const s=this.spec=course(this.id);
    const v=this.card.v;
    const row=put(b,'div',null,'gcZones');
    for(const [i,z] of zones.entries()){
      const t=button(row,null,()=>{
        if(s.zone===i)return;
        this.id=i*3;this.refresh();
      },'gcZone'+i);
      t.style.setProperty('--gc-accent',z[3]);
      stamp(t,i);
      put(t,'span',['重心','強風','地震','氷上','低重力','往復','タワー','爆発'][i]);
      t.title=z[0];
      t.setAttribute('aria-pressed',i===s.zone);
    }
    const group=put(b,'div',null,'gcGrade');
    for(let j=0;j<3;j++){
      const k=3*s.zone+j,n=v.stars[k];
      const t=button(group,null,()=>{this.id=k;this.refresh()},'gcLevel'+j);
      put(t,'span',levels[j]);put(t,'small',starLabel(n));
      t.setAttribute('aria-pressed',k===this.id);
    }
    this.describe(b,s);
    const line=put(b,'div',null,'gcMark');
    put(line,'b','自己ベスト　'+(v.pb[s.id]?v.pb[s.id]+'点':'—'));
    put(line,'small','★2　'+(900+Math.ceil(s.goal*1.6)*100)+'点　★3　'+(900+s.goal*200)+'点');
    if(v.marks[s.id])put(b,'p','初達成　'+new Date(v.marks[s.id]).toLocaleDateString('ja-JP'));
  }
  free(b){
    const draft=this.spec=this.custom;
    put(b,'h3','自分で組み立てる5手');
    put(b,'p','難しい条件の組み合わせも試せます。達成後に挑戦状を発行できます。練習用のため記録は残りません。');
    const rebuild=()=>{this.spec=this.custom=build(draft,draft.seed)};
    const grid=put(b,'div',null,'gcBuild');
    const options=arr=>arr.map((v,i)=>[i,v]);
    select(grid,'姿勢',poseChoices.map(id=>[id,NORMAL_NAMES[id]]),draft.pose,v=>{draft.pose=+v;rebuild()},'gcPose');
    for(const k of keys){
      const [name,list,max]=inputs[k];
      const values=list||Array.from({length:max+1},(_,i)=>i+' m/s');
      select(grid,name,options(values),draft[k],v=>{draft[k]=+v;rebuild()},'gc'+k);
    }
    button(grid,'配置を変える',()=>{draft.seed=randomSeed();rebuild();seed.textContent='配置 '+draft.seed},'gcRandomize');
    const seed=put(b,'small','配置 '+draft.seed);
    const slot=put(b,'div',null,'gcSlots');
    select(slot,'保存先',options(this.card.v.slots.map((v,i)=>(i+1)+' ・ '+(v?NORMAL_NAMES[v.pose]:'空き'))),this.slot,v=>{
      this.slot=+v;load.disabled=!this.card.v.slots[this.slot];arm=false;save.textContent='保存';
    },'gcSlot');
    let arm=false;
    const save=button(slot,'保存',()=>{
      if(!arm&&this.card.v.slots[this.slot]){arm=true;save.textContent='上書き確認';return}
      const ok=this.card.save(this.slot,this.spec,this.spec.seed);
      this.refresh();
      this.note(ok?'保存しました。':'別のタブの変更か保存エラーのため書き込みを中止しました。');
    },'gcSave');
    save.disabled=!!this.card.locked;
    const load=button(slot,'読込',()=>{
      const data=this.card.v.slots[this.slot];
      if(!data)return;
      this.custom=build(data,data.seed);this.refresh();this.note('読み込みました。');
    },'gcLoad');
    load.disabled=!this.card.v.slots[this.slot];
  }
  multiplayer(b){
    const t=put(b,'div',null,'gcGrade');
    for(const [i,n] of [[duel,'対戦'],[crew,'協力']]){
      const btn=button(t,n,()=>{this.match=i;this.refresh()},'gc'+i);
      btn.setAttribute('aria-pressed',this.match===i);
    }
    const vs=this.match===duel;
    put(b,'h3',(vs?'サバイバル対戦':'みんなで支える')+'　2〜4人');
    put(b,'p','同じステージを全員で操作。1手ずつ交代し、全端末で支柱を抜いた結果を照合してから次の人に移ります。');
    put(b,'p',vs?'各3手。全員の手が終わった周回の合計支柱点に、生き残れば100点。崩した人は0点です。':'全員で7手守れば達成。安全な支柱1本につき100〜300点、達成でさらに900点です。');
    put(b,'p','転倒か6秒続く揺れで終了。途中で退出すると中止になります。同じ端末で再読込した場合は同じルームに復帰できます。');
    put(b,'small','DEV専用の通信ルールです。従来の対戦サーバーには接続しません。');
  }
  equip(b){
    const v=this.card.v;
    put(b,'h3','描画と操作');
    const light=!!v.light,target=light?'自動':'軽量';
    const settings=put(b,'div',null,'gcGrade');
    let ask=false;
    const display=button(settings,target+'描画に変更',()=>{
      if(!ask){
        ask=true;
        display.textContent=target+'で再読込';
        this.note('タイトルが再読み込みされます。未保存の自由試験があるときは変更前に保存してください。');
        return;
      }
      if(this.card.change(m=>{m.light=!light})&&!this.card.locked)location.reload();
      else this.note('設定を保存できませんでした。');
    },'gcRenderer');
    const autoCompat=!light&&!this.host.host.gpu;
    display.disabled=!!this.card.locked||autoCompat;
    if(autoCompat)display.textContent='互換描画を使用中';
    if(navigator.vibrate){
      const tap=button(settings,null,()=>{
        this.card.change(m=>{m.taps=!m.taps});
        $('gcPulse').checked=this.card.v.taps;
        this.host.vibrate(18);this.refresh();
      },'gcVibe');
      tap.textContent=v.taps?'振動 ON':'振動 OFF';
      tap.setAttribute('aria-pressed',String(v.taps));
    }
    const tip=light?'軽量描画を使用中。自動に戻すと対応端末で WebGL を使用します。':autoCompat?'WebGL が使えないため互換描画で実行中です。':'現在は自動（WebGL）。動作が重い場合は軽量をお試しください。';
    put(b,'p',tip+' 軽量・互換描画は影や反射を簡素化し、同じ立体モデルと物理を使います。');
    put(b,'h3','装甲カラー　★ '+stars(v)+' / 72');
    put(b,'p','24の耐久試験で星を集めよう。色は耐久ラボと通常のゲーム画面に反映されます。機体の重さや性能は変わりません。');
    const group=put(b,'div',null,'gcPaint');
    for(const [id,[name,n,a,d]] of trims.entries()){
      const t=button(group,null,()=>{
        this.card.change(m=>{if(stars(m)>=n)m.style=id});
        this.host.redress();
        this.refresh();
      },'gcPaint'+id);
      t.setAttribute('aria-pressed',id===v.style);t.disabled=stars(v)<n;
      const patch=put(t,'i');
      patch.style.background='#'+a.toString(16).padStart(6,'0');
      patch.style.borderColor='#'+d.toString(16).padStart(6,'0');
      put(t,'strong',name);put(t,'small',t.disabled?'★'+n+' で解放':id===v.style?'装備中':'装備');
    }
  }
}
