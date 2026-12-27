import {labels} from './match.js';

export function add(host,tag,text,style=''){
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  if(style)e.className=style;
  host.appendChild(e);
  return e;
}
export function btn(host,text,fn,style=''){
  const b=add(host,'button',text,style);b.type='button';b.onclick=fn;return b;
}
export function pick(host,title,subtitle,fn,priority=false){
  const b=btn(host,'',fn,priority?'pick primary':'pick');
  add(b,'strong',title);add(b,'small',subtitle);
  return b;
}
export const format=n=>n.toLocaleString('ja-JP');
export function menu({$,api,rush,start,party,book,questions}){
  const themes=new Set(questions.map(q=>q.theme)),uids=new Map(questions.map((q,i)=>[q.uid,i]));
  let count=2,theme='',difficulty='0',tab='solo';
  const ids=()=>questions.flatMap((q,i)=>(
    (!theme||theme===q.theme)&&
    (difficulty==='0'||difficulty==='1'&&q.difficulty<=3||difficulty==='2'&&q.difficulty>=4&&q.difficulty<=6||difficulty==='3'&&q.difficulty>=7))?[i]:[]);
  const weak=()=>book.read().missed.flatMap(uid=>uids.has(uid)?[uids.get(uid)]:[]);
  const box=$('options'),hint=$('hint');
  function select(name,items,current,fn){
    const label=add(box,'label',name);
    const el=add(label,'select');
    items.forEach(([value,title])=>el.add(new Option(title,value)));
    el.value=String(current);el.onchange=()=>fn(el.value);
    return el;
  }
  const modes=rush?[
    ['survival','3ライフ。10連続正解でミスを1回防ぐ。'],
    ['sprint','1分で何問解ける？ 連続正解で加点。'],
    ['daily','全員共通の10問。毎日0時に更新。'],
    ['monthly','今月の20問。記録は任意で登録。']
  ]:[
    ['studio','11個のうち、正しい10個を3回選び切る。'],
    ['sudden','逆ルール！ 紛れた1つを探す5問勝負。'],
    ['daily','全員共通の1問。毎日0時に更新。'],
    ['monthly','今月の3問。記録は任意で登録。']
  ];
  const invite=()=>['duel','relay'].find(mode=>api.roomInvite(mode));
  const challenge=()=>{
    const c=api.challenge();
    return c&&c.params?.edition===1&&modes.some(([mode])=>c.mode===mode)&&
      c.score>=0&&c.score<=26000?c:null;
  };
  function draw(which=tab){
    tab=which;
    for(const button of box.parentNode.querySelectorAll('[data-tab]')){
      button.setAttribute('aria-pressed',button.dataset.tab===tab);
      button.onclick=()=>draw(button.dataset.tab);
    }
    box.replaceChildren();
    if(tab==='study'){
      let action;
      function update(){
        const n=ids().length;
        action.querySelector('small').textContent=n?format(n)+'問から'+Math.min(n,rush?10:1)+'問を出題。時間制限なし。':'該当なし。テーマか難易度を変更してください。';
        action.disabled=n===0;
      }
      select('テーマ',[['','すべて'],...[...themes].map(t=>[t,t])],theme,v=>{theme=v;update();});
      select('難易度',[['0','すべて'],['1','入門'],['2','標準'],['3','上級']],difficulty,v=>{difficulty=v;update();});
      action=pick(box,'練習を始める','',()=>start('practice',{ids:ids()}),true);
      update();
      const total=weak().length;
      const rec=book.read();
      const replay=pick(box,'復習ノート　'+total+'問',total?
        '間違えた問題をもう一度。正解で卒業。':'ひとりで遊んだときの誤答を80問まで記録。',()=>{
          const ids=weak();if(ids.length)start('again',{ids});else draw();
        });
      replay.disabled=!total;
      hint.textContent=book.problem||'練習・復習の記録はランキング対象外。復習で解き直した問題 '+format(rec.mastered)+'問。';
    }else if(tab==='multi'){
      const local=rush?'versus':'last',inv=invite();
      const open=kind=>party(kind);
      if(inv)pick(box,'招待された部屋に入る',labels[inv]+'　'+api.roomInvite(inv),()=>open(inv),true);
      select('1台で遊ぶ人数',Array.from({length:7},(_,i)=>[i+2,i+2+'人']),count,n=>{count=Number(n);});
      pick(box,'1台で'+labels[local],rush?'ひとり5問ずつ。交代で得点を競う。':'間違えたら脱落。最後の1人を目指す。',()=>start(local,{count}),!inv);
      pick(box,'通信対戦',rush?'同じ20問の合計点を競う。':'同じ3問で獲得した得点を競う。',()=>open('duel'));
      pick(box,'通信協力',rush?'答えをつないで20問連続正解を目指す。':'1つずつ交代で選び、3問の完全制覇を狙う。',()=>open('relay'));
      hint.textContent='通信は2〜8人。部屋番号や招待リンクで集まれます。';
    }else{
      const c=challenge();
      if(c)pick(box,'届いた挑戦状',labels[c.mode]+'　'+format(c.score)+'点に挑戦',()=>start('challenge',{invitation:c}),true);
      modes.forEach(([kind,detail],i)=>pick(box,labels[kind],detail,()=>start(kind),i===0&&!c));
      hint.textContent=rush?'左右のキー、A・B またはタップで回答。5連続でフィーバー！':'基本ルールは正解を選ぶこと。一発逆転だけは、外れを探そう。';
    }
    box.parentNode.parentNode.scrollTop=0;
  }
  return {draw,weak,invite,challenge};
}
