import {el,button} from './sheet.js';

export function queue({api,page,mode,options,join,abort,cancel}){
  const {body,log}=page;
  const group=el('div',null,body,'row');
  const random=button(group,'ランダム対戦',seek);
  let bot;
  if(options.onBot){
    button(group,'CPUと予行演習',()=>{abort();options.onBot();});
    const label=el('label','20秒で見つからなければCPUと練習',body);
    label.style.cssText='display:flex;align-items:center;gap:8px;font-size:13px';
    bot=el('input',null,label);
    bot.type='checkbox';bot.style.cssText='width:20px;height:20px;order:-1;min-width:20px';
  }
  el('small','ランダム対戦では、今探している別のDEV参加者と新しい部屋に入ります。',body);
  function seek(){
    if(!random.isConnected)return;
    const fallback=!!bot?.checked;
    const url=new URL('/dev/platform/next/rooms/pair',location.origin);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    const ws=new WebSocket(url);
    let done=false;
    const deadline=Date.now()+20_000;
    const tick=()=>{
      const left=Math.ceil((deadline-Date.now())/1000);
      if(left>0){log.textContent='対戦相手を探しています…　残り '+left+'秒';return;}
      if(!stop())return;
      if(fallback){abort();options.onBot();}
      else {cancel();log.textContent='今は見つかりませんでした。時間をおいて試してください。';}
    };
    const loop=setInterval(tick,400);
    function stop(){
      if(done)return false;
      done=true;
      ws.onclose=ws.onmessage=ws.onopen=null;
      ws.close();
      page.dlg.removeEventListener('close',stop);
      clearInterval(loop);
      return true;
    }
    page.dlg.addEventListener('close',stop);
    ws.onopen=()=>ws.send(JSON.stringify({game:api.game,mode}));
    ws.onmessage=({data})=>{
      if(!stop())return;
      const {code,seat}=JSON.parse(data);
      if(/^\d{6}$/.test(code)&&/^[a-f0-9]{32}$/.test(seat))join(code,seat);
      else cancel();
    };
    ws.onclose=()=>{
      if(stop()){cancel();log.textContent='接続できません。通信状態を確認してください。';}
    };
    body.replaceChildren();tick();
    button(body,'探すのをやめる',()=>{if(stop())cancel();});
  }
}
