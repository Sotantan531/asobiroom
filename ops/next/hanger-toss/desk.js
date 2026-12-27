import {card,diagram} from './postcards.js';
import {venues,classes,closet,fields,parse,course,rally,month} from './catalog.js';

export const $=id=>document.getElementById(id);
export const sum=a=>a.reduce((n,v)=>n+v,0);
export function put(tag,node,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  node.append(el);return el;
}
export function button(node,text,run,cls){
  const b=put('button',node,text,cls);
  b.onclick=run;
  return b;
}
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
export const nameOf=id=>venues[Math.floor(id/3)][0]+'・'+classes[id%3];
export function windText(w){
  return Math.abs(w)<.05?'無風':(w<0?'← ':'→ ')+Math.abs(w).toFixed(1)+' m/s';
}
export function describe(r){
  return [(r.distance*.01).toFixed(2)+' m',r.spin+' 回転',windText(r.wind/10)+(r.gust?' ±'+(r.gust/10).toFixed(1):''),
    r.span?'左右に移動':'',r.gravity!==100?'重力 '+r.gravity+'%':'',closet[r.clothes]].filter(Boolean).join('  ·  ');
}
export class Desk{
  constructor(trip){
    this.trip=trip;this.book=trip.book;
    this.rank=0;this.slot=0;
    this.dialog=$('washDesk');this.body=$('washBody');
    $('washExit').onclick=()=>this.dialog.close();
    $('washOpen').onclick=()=>this.show('travel');
    this.dialog.addEventListener('keydown',e=>e.stopPropagation());
    this.dialog.addEventListener('close',()=>{
      if(!this.dialog.open)this.trip.resume();
    });
    this.dialog.addEventListener('click',e=>{
      if(e.target===this.dialog)this.dialog.close();
    });
  }
  refresh(){
    const total=sum(this.book.value.marks);
    $('washOpen').title='洗濯ツアー　星 '+total+' / 81';
    $('washMark').textContent=total?'★ '+total+' / 81':'全27面・通信';
  }
  show(tab){
    this.tab=tab;
    const top=$('washTabs'),hero=$('washHead');
    hero.textContent='洗濯ツアー';
    top.replaceChildren();this.body.replaceChildren();
    if(tab==='play'){
      hero.textContent=this.trip.title;
      this.trip.manual(this.body);
    }else{
      const list=[['travel','旅する27面'],['make','作る'],['rally','3面戦・通信']];
      if(this.trip.invite)list.push(['invite','挑戦状']);
      for(const [id,label] of list){
        const b=button(top,label,()=>this.show(id));
        b.setAttribute('aria-pressed',String(tab===id));
        b.id='wash-'+id;
      }
      this[tab]();
    }
    if(this.book.readonly)put('p',this.body,'端末への保存を停止中です。変更はこのページのみ有効です。','washWarn');
    if(!this.dialog.open)this.dialog.showModal();
    this.dialog.scrollTop=0;
    this.body.scrollTop=0;
  }
  travel(){
    const {marks}=this.book.value;
    const row=put('div',this.body,null,'washRow');
    classes.forEach((label,i)=>{
      const b=button(row,label,()=>{this.rank=i;this.show('travel')});
      b.setAttribute('aria-pressed',this.rank===i);
      b.dataset.class=i;
    });
    put('span',row,'★ '+sum(marks)+' / 81','washTotal');
    put('p',this.body,'3投で成功を目指そう。1投目なら星3個。例を見ると星1個まで。');
    if(navigator.vibrate){
      const line=put('label',this.body,null,'washPulse');
      const box=put('input',line);box.type='checkbox';
      box.checked=this.book.value.feedback===true;
      box.onchange=()=>this.book.mutate(d=>d.feedback=box.checked);
      put('span',line,'接触時の振動');
    }
    const grid=put('div',this.body,null,'washGrid');
    venues.forEach(([name],v)=>{
      const id=v*3+this.rank;
      const b=button(grid,null,()=>this.trip.begin({kind:'solo',id}),'washCard');
      b.dataset.venue=v;
      b.title=describe(course(id));
      const picture=put('canvas',b);
      card(picture,v);picture.setAttribute('aria-hidden','true');
      put('b',b,name);
      put('small',b,stars(marks[id])+'  ·  '+(course(id).distance/100).toFixed(2)+'m');
    });
  }
  rally(){
    const now=month(),ids=rally(now);
    put('h3',this.body,Math.floor(now/100)+'年 '+(now%100)+'月のラックラリー');
    put('p',this.body,'3面を続けて遊ぶ個人戦。成功までの投数で 1,000 → 700 → 400 点。3投とも外すと0点です。');
    const grid=put('div',this.body,null,'washGrid short');
    for(const id of ids){
      const v=Math.floor(id/3),div=put('div',grid,null,'washCard');
      card(put('canvas',div),v);
      put('b',div,nameOf(id));
      put('small',div,describe(course(id)));
    }
    const d=this.book.value;
    put('p',this.body,'月替わりは全員同じ3面。記録は日本時間で集計します。'+(d.month===now?'今月の自己ベスト '+d.score+' 点。':''));
    button(this.body,'今月の3面に挑む',()=>this.trip.begin({kind:'rally',seed:month(),monthly:true}),'washGo').id='washMonth';
    if(this.trip.api?.room){
      const pane=put('section',this.body,null,'washRoom');
      put('h3',pane,'通信で対決  /  2〜4人');
      put('p',pane,'仲間と同じ3面で記録を競います。組み合わせは対戦ごとに抽選。全員が終わると順位を表示します。');
      button(pane,'対戦室を開く',()=>this.trip.online()).id='washOnline';
    }
  }
  invite(){
    const d=this.trip.invite;
    put('h3',this.body,'届いた挑戦状');
    if(d.kind==='rally'){
      put('p',this.body,'3面で '+d.goal+' 点に挑戦');
      for(const id of rally(d.seed))put('p',this.body,nameOf(id));
    }else{
      const r=d.map||course(d.id);
      put('p',this.body,(d.map?'オリジナル・'+venues[r.venue][0]:nameOf(d.id))+'　目標 ★'+d.goal);
      put('p',this.body,describe(r));
      diagram(put('canvas',this.body,null,'washDiagram'),r);
    }
    button(this.body,'同じ条件で遊ぶ',()=>this.trip.begin({...d}),'washGo').id='washAccept';
  }
  make(){
    this.plan??=course(0);
    const layout=put('div',this.body,null,'washWork');
    const left=put('div',layout),right=put('div',layout);
    const select=put('select',left);
    select.id='washVenue';select.setAttribute('aria-label','舞台');
    venues.forEach(([name],v)=>select.add(new Option(name,v)));
    select.value=this.plan.venue;
    const canvas=put('canvas',left,null,'washDiagram');
    canvas.setAttribute('aria-label','上面図と側面図。上側でラックの位置をドラッグして設定');
    put('small',left,'上面図をドラッグしてラックを移動');
    const summary=put('p',left),log=put('p',left,null,'washWarn');
    log.setAttribute('role','status');
    const go=button(left,'この配置で遊ぶ',()=>{
      const map=parse(this.plan);
      if(map)this.trip.begin({kind:'design',map});
    },'washGo');
    go.id='washTry';
    put('small',left,'成功すれば挑戦状を発行できます。実際に投げて確認しましょう。');
    const pair=put('div',left,null,'washRow slots');
    const slots=put('select',pair);
    slots.setAttribute('aria-label','保存先');
    const save=button(pair,'保存',()=>{
      if(this.book.value.slots[this.slot]&&!confirm('この枠の配置を入れ替えますか？'))return;
      log.textContent=this.book.save(this.slot,this.plan)?'この端末に保存しました。':'端末に保存できません。';
      options();
    });
    save.id='washSave';
    const read=button(pair,'読込',()=>{
      const r=parse(this.book.value.slots[this.slot]);
      if(!r)return;
      this.plan=r;this.show('make');
    });
    read.id='washRead';
    const inputs=new Map();
    const options=()=>{
      slots.replaceChildren();
      this.book.value.slots.forEach((map,id)=>slots.add(new Option((id+1)+'・'+(map?venues[map.venue][0]:'空き'),id)));
      slots.value=this.slot;read.disabled=!this.book.value.slots[this.slot];
    };
    slots.onchange=()=>{this.slot=Number(slots.value);options()};
    options();
    const paint=()=>{
      diagram(canvas,this.plan);
      summary.textContent=describe(this.plan);
      save.disabled=go.disabled=!parse(this.plan);
      log.textContent=go.disabled?'移動範囲が壁の外です。位置か振れ幅を小さくしてください。':'';
      for(const [key,update] of inputs)update(this.plan[key]);
    };
    select.onchange=()=>{this.plan.venue=Number(select.value);paint()};
    button(right,'この舞台の初期配置に戻す',()=>{
      this.plan=course(3*this.plan.venue);paint();
    }).id='washPreset';
    for(const [key,label,min,max,unit,scale=1] of fields){
      const row=put('label',right,null,'washField');
      put('span',row,label);
      let control;
      if(key==='clothes'){
        control=put('select',row);
        closet.forEach((name,i)=>control.add(new Option(name,i)));
        inputs.set(key,n=>control.value=n);
      }else{
        control=put('input',row);
        const output=put('output',row);
        Object.assign(control,{type:'range',min,max,step:1});
        inputs.set(key,n=>{control.value=n;output.value=(n*scale).toFixed(scale===.1?1:0)+unit});
      }
      control.id='wash-'+key;
      control.oninput=()=>{this.plan[key]=Number(control.value);paint()};
    }
    const drag=e=>{
      const rect=canvas.getBoundingClientRect();
      const y=(e.clientY-rect.top)*250/rect.height;
      if(e.type==='pointerdown'){
        if(y>=190||!e.isPrimary||e.button!==0)return;
        canvas.setPointerCapture(e.pointerId);
      }
      if(!canvas.hasPointerCapture(e.pointerId))return;
      const x=(e.clientX-rect.left)*320/rect.width;
      this.plan.side=Math.round(Math.max(-115,Math.min(115,(x-160)*100/47)));
      this.plan.distance=Math.round(Math.max(170,Math.min(510,(171-y)/.285)));
      paint();
    };
    canvas.onpointerdown=canvas.onpointermove=drag;
    paint();
  }
}
