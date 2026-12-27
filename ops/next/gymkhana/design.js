import {port,custom,draft,zones,clamp} from './port.js';
import {button,two,add,choose,note} from './ui.js';
import {tally,ready,drive} from './physics.js';
import {coach} from './coach.js';

// No account, address or player-supplied text enters a course invitation.
// Every lateral move has a geometric limit. A test driver checks the line.
const codeFor=(v)=>'1'+v.zone+v.space+v.width+v.x.map(a=>String.fromCharCode(a+105)).join('');
function chooseLine(data,index,value){
  const left=index?data.x[index-1]:0,right=data.x[index+1]??0;
  const lo=Math.max(-8,left-(index?8:4),right-8);
  const hi=Math.min(8,left+(index?8:4),right+8);
  data.x[index]=clamp(Math.round(value),lo,hi);
}

export function editor(app,initial=app.book.plans[0]||'1011iekni'){
  const {api}=app;
  let data,selected;
  const load=code=>{
    const [,values]=draft(code);
    data={zone:+code[1],space:+code[2],width:+code[3],x:values.map(a=>a/2)};
    selected=0;
  };
  load(initial);
  const card=app.page('コース設計');
  note(card,'下の門から順に走ります。門を左右に動かして、オリジナルのコースを作ろう。');
  const tools=add(card,'div','','design-tools');
  const zone=choose(tools,'地区',zones.map(z=>z.name),data.zone,v=>{data.zone=v;draw();});
  const spacing=choose(tools,'間隔',['39 m','42 m','46 m','50 m'],data.space,v=>{data.space=v;draw();});
  const width=choose(tools,'門幅',['10.4 m','12.2 m','14.4 m'],data.width,v=>{data.width=v;draw();});
  const frame=add(card,'div','','design-stage');
  const plot=add(frame,'canvas');
  plot.setAttribute('aria-label','門の位置をドラッグで変更');
  plot.width=750;plot.height=456;plot.id='designCanvas';
  const slides=add(card,'div','','port-pair');
  const gate=choose(slides,'門',[],0,v=>{selected=v;draw();});
  const adjust=add(slides,'label','','option');
  const caption=add(adjust,'span','横位置');
  const position=add(adjust,'input');
  position.type='range';position.min='-8';position.max='8';position.step='1';position.id='portOffset';
  position.setAttribute('aria-label','門の横位置');
  position.oninput=()=>{chooseLine(data,selected,+position.value);draw();};
  const extend=two(card);
  const more=button(extend,'門を追加',()=>{
    if(data.x.length>=12)return;
    const old=data.x.at(-1);data.x.push(old>=0?old-4:old+4);
    selected=data.x.length-1;draw();
  },'subtle','portPlus');
  const less=button(extend,'最後を外す',()=>{
    if(data.x.length<=3)return;
    data.x.pop();selected=Math.min(selected,data.x.length-1);draw();
  },'subtle','portMinus');
  const status=note(card,'');
  const actions=two(card);
  const test=button(actions,'走って確かめる',()=>app.launchCard(port(custom,1,codeFor(data))),'go','portTest');
  const save=button(actions,'端末に残す',async()=>{
    const code=codeFor(data);
    if(await app.change(d=>{
      if(d.plans.includes(code)||d.plans.length>=12)return false;
      d.plans.unshift(code);
    })){
      drawList();draw();app.say('新しいコースを保存しました。');
    }
  },'','portSavePlan');
  const box=add(card,'div','','blueprints');
  function drawList(){
    box.replaceChildren();
    add(box,'h3','設計図　'+app.book.plans.length+' / 12');
    if(!app.book.plans.length)note(box,'完走後の挑戦状で同じ配置を共有できます。');
    app.book.plans.forEach((value,i)=>{
      const spec=port(custom,1,value);
      const row=two(box);
      button(row,(i+1)+'　'+zones[spec.zone].name+'　'+spec.gates.length+'門',()=>{
        load(value);zone.value=String(data.zone);spacing.value=String(data.space);
        width.value=String(data.width);draw();frame.scrollIntoView({block:'center'});
      });
      const del=button(row,'一覧から外す',()=>{
        row.replaceChildren();
        button(row,'キャンセル',drawList);
        button(row,'この設計図を外す',async()=>{
          if(await app.change(d=>{d.plans=d.plans.filter(c=>c!==value);})){
            drawList();draw();
          }
        });
      },'subtle');
      del.title='保存した走行記録は残ります';
    });
  }
  const x=v=>375+v*29;
  const y=i=>412-371*i/(data.x.length-1);
  let active=null;
  const drag=e=>{
    if(active!==e.pointerId)return;
    const r=plot.getBoundingClientRect();
    chooseLine(data,selected,((e.clientX-r.left)*750/r.width-375)/29);
    draw();
  };
  plot.addEventListener('pointerdown',e=>{
    if(active!==null||e.button!==0)return;
    const r=plot.getBoundingClientRect();
    const line=(e.clientY-r.top)*456/r.height;
    selected=clamp(Math.round((412-line)*(data.x.length-1)/371),0,data.x.length-1);
    active=e.pointerId;plot.setPointerCapture(active);drag(e);
  });
  plot.addEventListener('pointermove',drag);
  for(const key of ['pointercancel','pointerup','lostpointercapture'])plot.addEventListener(key,e=>{
    if(active===e.pointerId)active=null;
  });
  function draw(){
    const code=codeFor(data);
    const spec=port(custom,1,code);
    const n=data.x.length;
    if(gate.options.length!==n){
      gate.replaceChildren();
      data.x.forEach((_,i)=>{add(gate,'option',String(i+1)).value=String(i);});
    }
    gate.value=String(selected);position.value=String(data.x[selected]);
    caption.textContent=(data.x[selected]>0?'右':data.x[selected]<0?'左':'')+Math.abs(data.x[selected]*2)+'m';
    more.disabled=n>=12;less.disabled=n<=3;
    save.disabled=app.book.plans.includes(code)||app.book.plans.length>=12;
    save.textContent=app.book.plans.includes(code)?'保存済み':app.book.plans.length>=12?'12件保存済み':'端末に残す';
    const c=plot.getContext('2d');
    c.fillStyle='#132737';c.fillRect(0,0,750,456);
    for(let i=-8;i<=8;i++){
      c.fillStyle=i?'#384e60':'#69839a';c.fillRect(x(i),0,i?1:3,456);
    }
    c.strokeStyle='#74d6cc';c.lineWidth=4;
    c.setLineDash([9,6]);c.beginPath();c.moveTo(375,456);
    data.x.forEach((v,i)=>c.lineTo(x(v),y(i)));
    c.stroke();c.setLineDash([]);
    data.x.forEach((v,i)=>{
      const a=x(v),b=y(i),d=14.5*spec.gates[i].half;
      const color=i===selected?'#ffd77e':'#a0f4e6';
      c.fillStyle=color;
      c.fillRect(a-d,b-2,d*2,4);
      for(const sign of [-1,1])c.fillRect(a+d*sign-6,b-13,12,26);
      c.fillStyle=color;
      c.beginPath();c.roundRect(a-27,b-16,54,32,9);c.fill();
      c.textAlign='center';c.textBaseline='middle';c.font='900 26px system-ui';
      c.fillStyle='#142433';c.fillText(String(i+1),a,b+1);
    });
    // The editor itself stays responsive while dragging. Validate the last
    // design after the pointer or keyboard has stopped moving.
    test.disabled=true;
    const old=data;
    clearTimeout(validation);
    validation=setTimeout(()=>{
      if(!status.isConnected||old!==data||code!==codeFor(data))return;
      const model=ready(spec);
      while(!model.done)drive(model,coach(model));
      const done=tally(model);
      status.textContent=done.clean===n?'お手本で全門の通過を確認。走るとタイムを残せます。':
        'お手本が門に接触しました。コーナーを緩めるか、間隔を広げてください。';
      test.disabled=done.clean!==n;
    },85);
  }
  let validation;
  draw();drawList();
}
