import {simulate,speedFor} from './solver.js';
import {shotText,diagram,short,on,$} from './diagram.js';
import {family,description} from './adjudicate.js';

const fields=[
  ['aim','狙い °',-180,180,.01],
  ['power','強さ %',9,100,1],
  ['x','左右 %',-92,92,1],
  ['y','上下 %',-92,92,1],
  ['lift','傾き °',0,60,1]
];
const cap=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const id=k=>'dial'+k;
function pair(x,y) {
  if(Math.hypot(x,y)<=92)return [x,y];
  const t=92/Math.hypot(x,y);
  return [Math.trunc(x*t),Math.trunc(y*t)];
}
function normalize(shot) {
  const s={};
  for(const [key,,lo,hi,step] of fields)s[key]=cap(Number((Math.round(shot[key]/step)*step).toFixed(2)),lo,hi);
  [s.x,s.y]=pair(s.x,s.y);
  return s;
}
export function dial(host) {
  const value=normalize(host.port.shot);
  function row([key,name,min,max,step]){
    const suffix=id(key);
    return '<div class="dialRow"><label for="'+suffix+'">'+name+'</label>'+
      '<button data-dec="'+key+'" aria-label="'+name+' を減らす">−</button>'+
      '<input type="number" id="'+suffix+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value[key]+'">'+
      '<button data-inc="'+key+'" aria-label="'+name+' を増やす">＋</button>'+
      (min<0?'<button data-flip="'+key+'" aria-label="'+name+' の符号を変更">±</button>':'')+
      '<input type="range" id="'+suffix+'Range" aria-label="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value[key]+'"></div>';
  }
  host.dialog('精密調整','CUE　/　0.01°',
    '<div class="studioColumns"><div>'+
    '<canvas id="dialBoard" aria-label="手球の予測線"></canvas><p id="dialStatus" role="status"></p>'+
    '<small>狙いは左回りが正。打点は左・下が負、右・上が正。打点の半径は92%まで。</small>'+
    '</div><div>'+fields.map(row).join('')+'</div></div>'+
    '<div class="poolRow"><button id="dialReset">中心の打点</button><button id="dialSet">台に反映</button>'+
    '<button id="dialFire" class="primary">打つ</button></div>',()=>host.resume());
  const read=()=>{
    const result={};
    for(const [key,name,lo,hi] of fields){
      const field=$(id(key)),n=field.valueAsNumber;
      if(!Number.isFinite(n)||n<lo||n>hi){
        $('dialStatus').textContent=name+' の範囲は '+lo+' 〜 '+hi+'。';return null;
      }
      result[key]=n;
    }
    return normalize(result);
  };
  function update() {
    const shot=read();
    if(!shot)return;
    const path=simulate(host.layout,shot,true,!host.assisted);
    const speed=short(1.8*speedFor(shot.power/100));
    $('dialStatus').textContent=shotText(shot)+'　初速 '+speed+' km/h';
    diagram($('dialBoard'),host.layout,{traces:path.traces,ghost:true});
  }
  function set(key,n){
    $(id(key)).value=n;
    $(id(key)+'Range').value=n;
    update();
  }
  for(const [key,,min,max,step] of fields){
    const input=$(id(key)),range=$(id(key)+'Range');
    const safe=()=>Number.isFinite(input.valueAsNumber)?input.valueAsNumber:value[key];
    input.oninput=()=>{range.value=safe();update();};
    range.oninput=()=>set(key,range.valueAsNumber);
    for(const [action,fn] of [['dec',n=>n-step],['inc',n=>n+step],['flip',n=>-n]]){
      const button=$('studioDialog').querySelector('[data-'+action+'="'+key+'"]');
      if(button)button.onclick=()=>set(key,short(cap(fn(safe()),min,max)));
    }
  }
  on('dialReset',()=>{set('x',0);set('y',0);});
  function submit(fire){
    const shot=read();
    if(!shot)return;
    host.apply(shot);
    host.resume();
    if(fire)host.fire();
  }
  on('dialFire',()=>submit(true));
  on('dialSet',()=>submit(false));
  update();
}
export function guide(host) {
  const {layout}=host;
  const details=!!layout.sample;
  const shot=layout.sample||normalize(host.port.shot);
  host.dialog(details?'一打のお手本':'コース予測','GUIDE　/　星は最大1つ',
    '<canvas id="guideTable" class="lessonBoard" aria-label="予測コース"></canvas>'+
    '<p>'+description(layout)+'</p><p>'+family(layout.kind).tip+'</p>'+
    '<p><strong>'+shotText(shot)+'</strong></p>'+
    '<p>この挑戦は星1つまで。台に戻ると、実線で手球と的球のコースを確かめられます。</p>'+
    '<div class="poolRow"><button id="guideBack">自分で調整</button>'+
    (details?'<button class="primary" id="guideApply">お手本の値を使う</button>':'')+'</div>',()=>host.resume());
  diagram($('guideTable'),layout,{traces:simulate(layout,shot,true).traces});
  on('guideBack',()=>host.resume());
  on('guideApply',()=>{host.apply(shot);host.resume();});
}
export function preview(host,ctx,lens,data) {
  const {layout}=host;
  if(layout.zone) {
    const [x,z,r]=layout.zone;
    ctx.save();
    ctx.strokeStyle='#b4f2ff';ctx.lineWidth=1.5;ctx.fillStyle='#6bd0fb4a';
    ctx.beginPath();
    let valid=true;
    for(let i=0;i<=48;i++){
      const t=i*Math.PI/24;
      const p=lens.screen(x+Math.cos(t)*r,.01,z+Math.sin(t)*r);
      if(p.distance<.1){valid=false;break;}
      ctx[i?'lineTo':'moveTo'](p.x,p.y);
    }
    if(valid){ctx.fill();ctx.stroke();}
    ctx.restore();
  }
  if(data.moving||data.replay||data.phase!=='game')return;
  const shot=host.port.shot;
  shot.power=shot.power<9?55:shot.power;
  const key=JSON.stringify(shot)+Number(host.assisted);
  if(host.last?.key!==key) {
    const {traces}=simulate(layout,shot,true,!host.assisted);
    host.last={key,traces};
  }
  ctx.save();
  ctx.lineJoin='round';ctx.lineCap='round';
  for(const {id,points} of host.last.traces){
    if(points.length<2)continue;
    ctx.beginPath();
    let last=null;
    for(const [x,y,z] of points) {
      const p=lens.screen(x,y,z);
      if(p.distance<.1){last=null;continue;}
      ctx[last?'lineTo':'moveTo'](p.x,p.y);last=p;
    }
    ctx.lineWidth=3.4;ctx.strokeStyle='#032b2a94';
    ctx.setLineDash(host.assisted?[]:[2,5]);ctx.stroke();
    ctx.lineWidth=1.8;ctx.strokeStyle=(!id?'#f9ffed':id===1?'#ffdc87':'#87dcff');ctx.stroke();
    if(last&&!id){
      ctx.setLineDash([]);ctx.beginPath();
      ctx.arc(last.x,last.y,Math.max(3,last.radius),0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.restore();
}
