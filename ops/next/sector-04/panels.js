import {channel,connection,names,number,stations,tasks} from './circuits.js';
import {required,solved} from './trial.js';

export function node(parent,tag,content='',style=''){
  const n=document.createElement(tag);
  if(style)n.className=style;
  n.textContent=content;
  parent.append(n);
  return n;
}
export function button(parent,label,fn,cls=''){
  const b=node(parent,'button',label,cls);
  b.type='button';
  b.addEventListener('click',fn);
  return b;
}
export function heading(parent,stamp,title){
  const h=node(parent,'header','','tr-head');
  node(h,'small',stamp);
  const name=node(h,'h2',title);
  name.id='operation-title';
}
function picture(plate,type,attrs) {
  const el=document.createElementNS('http://www.w3.org/2000/svg',type);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  plate.append(el);return el;
}
const compass=['上','右','下','左'];
const line=(svg,d,stroke,width,extra={})=>picture(svg,'path',
  {d,fill:'none',stroke,'stroke-linecap':'round','stroke-width':width,...extra});

function tracks(body,p,touch){
  const tray=node(body,'div','','tr-wire');
  node(tray,'span','入','tr-in');
  const grid=node(tray,'div','','tr-matrix');
  node(tray,'span','出','tr-out');
  const electrodes=['M50 50V0','M50 50H100','M50 50V100','M50 50H0'];
  const plates=p.current.map((_,i)=>{
    const b=button(grid,'',()=>touch(i));
    b.dataset.pin=String(i);
    const svg=picture(b,'svg',{viewBox:'0 0 100 100','aria-hidden':true});
    return {b,svg};
  });
  return ()=>{
    const {powered}=connection(p.current);
    for(const [i,{b,svg}] of plates.entries()){
      const linked=powered.has(i);
      const active=k=>p.current[i]&1<<k;
      const shape=electrodes.filter((_,k)=>active(k)).join('');
      const brass=linked?'#a5ffda':'#dba064';
      b.classList.toggle('live',linked);
      b.setAttribute('aria-label',(i+1)+'番 '+compass.filter((_,k)=>active(k)).join('と')+' '+(linked?'通電中':'停電中')+'。右に回す');
      svg.replaceChildren();
      line(svg,shape,'#040e0e',25);
      line(svg,shape,linked?'#3f997c':'#8e542b',17);
      line(svg,shape,brass,9);
      picture(svg,'circle',{cx:50,cy:50,r:15,fill:'#5a513a',stroke:brass,'stroke-width':4});
      line(svg,'M44 56L56 44','#201f17',4);
      picture(svg,'text',{x:8,y:22,fill:'#bbccc2','font-size':18}).textContent=String(i+1);
    }
    return '通電 '+powered.size+' / 9';
  };
}

function relays(body,p,touch) {
  const tray=node(body,'div','','tr-switches');
  const keys=names.map((name,i)=>{
    const b=button(tray,'',()=>touch(i));b.dataset.pin=String(i);
    node(b,'span',number(i+1));
    node(b,'strong',name);
    node(b,'i');node(b,'div','','tr-handle');
    const lamp=node(b,'small');
    return {b,lamp};
  });
  return ()=>{
    let on=0;
    for(const [i,{b,lamp}] of keys.entries()){
      const lit=!!(p.current&1<<i);on+=Number(lit);
      b.setAttribute('aria-pressed',String(lit));
      lamp.textContent=lit?'点灯':'消灯';
    }
    return '通電 '+on+' / 6';
  };
}

function trace(k){
  let points='';
  for(let x=0;x<=192;x+=2){
    const y=36-23*Math.sin((x/160+k/8)*2*Math.PI);
    points+=(x?'L':'M')+x+' '+y.toFixed(2);
  }
  return points;
}
function phase(body,p,touch){
  const tray=node(body,'div','','tr-wave');
  const knobs=p.current.map((_,i)=>{
    const row=node(tray,'div','','tr-line');
    const name=node(row,'strong',channel[i]);
    const value=node(name,'small');
    const svg=picture(row,'svg',{viewBox:'0 0 192 72','aria-hidden':true});
    for(let k=0;k<10;k++)line(svg,'M'+(k*20)+' 0v72','#66bd9842',1);
    for(let j=0;j<6;j++)line(svg,'M0 '+(j*14.4)+'h192','#66bd9842',1);
    line(svg,trace(p.target[i]),'#eef8ec',2.7,{'stroke-dasharray':'5 6'});
    const wave=line(svg,'','#f8bf72',3.3);
    for(const s of [-1,1]){
      const b=button(row,s>0?'＋':'−',()=>touch(i,s));
      b.setAttribute('aria-label',channel[i]+(s>0?'を進める':'を戻す'));
      b.dataset.pin=String(i);b.dataset.jog=String(s);
    }
    return {value,wave,row};
  });
  return ()=>{
    let n=0;
    for(const [i,{value,wave,row}] of knobs.entries()){
      const ok=p.current[i]===p.target[i];
      n+=Number(ok);
      value.textContent=p.current[i]+' / '+p.target[i];
      wave.setAttribute('d',trace(p.current[i]));
      wave.setAttribute('stroke',ok?'#8df7cf':'#ffc481');
      row.classList.toggle('synchronized',ok);
    }
    return '同期 '+n+' / 3';
  };
}

const setup=[
  '入から出まで、9枚すべてに電気を通す。押すと右に90度回る。',
  '六つとも点灯させる。つまみを押すと、その回路と左右の隣が同時に切り替わる。',
  '金の波を白い点線に重ねる。数値は現在値と目標。上のつまみを動かすと、すぐ下も同じだけ動く。',
];
const seals=[
  '電源がつながった。銀嶺百貨店の放送を受信中。次は06室の遮断器へ。',
  '最初に消えていたのは三系統。四番の記録として事件簿に残した。次は09室の位相器へ。',
  '通路の非常口が開いた。10室から信号を送るか、このまま脱出するかを選べる。',
];

export function controlPanel(view,g,done,sound) {
  const op=g.operator,q=g.shift,r=g.room.index;
  const i=stations.indexOf(r);
  const p=op.current();
  function confirmation(){
    view.replaceChildren();
    heading(view,'04 / '+number(r)+'　　導通確認',tasks[i]+'　正常');
    node(view,'p',seals[i],'tr-story');
    node(view,'p','この盤から再開できる。再開するとタイムは参考記録になる。','tr-small');
    button(view,'廊下へ戻る',done,'primary').focus();
  }
  if(solved(q,r)){confirmation();return;}
  heading(view,'04 / '+number(r)+'　　鷺沢研究所',tasks[i]);
  if(!p){
    node(view,'p','前の盤から電気が来ていない。'+number(required(q))+'室を先に復旧しよう。','tr-story');
    button(view,'閉じる',done,'primary');return;
  }
  const area=node(view,'div','','tr-console');
  const tray=node(area,'div','','tr-tank'),side=node(area,'div','','tr-instructions');
  const indicator=node(side,'span','','tr-meter');
  node(side,'p',setup[i]);
  const notice=node(side,'p','','tr-note');
  notice.setAttribute('role','status');
  const edit=(k,sign=1)=>{
    if(op.touch(k,sign)){
      sound('click');
      indicator.textContent=refresh();
      notice.textContent='';
    }
  };
  const refresh=[tracks,relays,phase][i](tray,p,edit);
  indicator.textContent=refresh();
  const bar=node(side,'div','','tr-actions');
  button(bar,'点検する',()=>{
    if(op.verify()){sound('relay');confirmation();}
    else{sound('knock');notice.textContent=['9枚すべてを通して出口までつなぐ。','消灯している回路が残っている。','全ての現在値を目標に合わせる。'][i];}
  },'primary').dataset.check='';
  button(bar,'盤を戻す',()=>{op.restore();indicator.textContent=refresh();notice.textContent='この盤を操作前の状態に戻した。';});
  button(bar,'手掛かり',()=>{
    const next=op.help();
    notice.textContent=next?next.label+'（参考記録）':'点検して先へ進もう。';
  });
  button(side,'閉じて戻る',done,'tr-cancel');
}
