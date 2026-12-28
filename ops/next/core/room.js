import {el,button,invite,panel} from './sheet.js';
import {paintQR} from './qr.js';

const words=['よろしく！','もう一回！','ナイス！','ありがとう！','おつかれ！','ちょっと待って！'];
const pinOK=s=>/^(\d{4,8})?$/.test(s);
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
const indexName=(mine,index)=>index+1+'P'+(mine===index?'・あなた':'');
function field(container,label,limit,secret=false){
  const node=el('label',label,container);
  const input=el('input',null,node);
  Object.assign(input,{inputMode:'numeric',type:secret?'password':'text',maxLength:limit,autocomplete:'off'});
  return input;
}
function beacon(open,top,mount,title) {
  const host=el('div',null,document.body);
  host.setAttribute('data-next-room','');
  const root=host.attachShadow({mode:'open'});
  const b=button(root,title,open);
  b.style.cssText='position:fixed;z-index:16000;top:'+top+';left:50%;transform:translateX(-50%);display:block;max-width:80vw;white-space:nowrap;font:600 12px/1.3 system-ui;border:1px solid #fff8;padding:6px 12px;border-radius:20px;background:#103544ed;color:white;cursor:pointer;touch-action:manipulation';
  const base=b.style.cssText;
  // An open game dialog makes the body inert. Mount in the native top layer
  // so the room remains reachable on a scorecard or during a rematch.
  const place=()=>{
    const topLayer=[...document.querySelectorAll('dialog[open]')].at(-1);
    const target=typeof mount==='function'?mount():mount;
    const parent=topLayer?.querySelector('#recordActions')||topLayer||(target?.isConnected?target:null)||document.fullscreenElement||document.body;
    if(host.parentNode===parent) return;
    b.style.cssText=base;
    if(topLayer||parent===target) {
      b.style.position='static';
      b.style.transform='none';
      b.style.minHeight='38px';
      b.style.margin='4px auto';
    }
    parent.append(host);
  };
  const observer=new MutationObserver(place);
  place();
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  document.addEventListener('fullscreenchange',place);
  return {b,host,dispose(){
    document.removeEventListener('fullscreenchange',place);
    observer.disconnect();host.remove();
  }};
}

let current=null;
export function open(options,api) {
  if(current?.game===api.game && current?.mode===options.mode){current.show();return;}
  current?.leave();
  const {game}=api,{mode,label,maxPlayers=2}=options;
  const coop=options.cooperative;
  const title=coop?'協力室':'対戦室';
  const key='asobiroom:next:seat:v1:'+game+':'+mode;
  const saved=()=>{
    try {
      const o=JSON.parse(sessionStorage.getItem(key));
      if(/^\d{6}$/.test(o.code)&&/^[a-f0-9]{32}$/.test(o.token)&&Date.now()-o.at<30*60000)return o;
    }catch{}
  };
  const inviteCode=api.roomInvite(mode);
  const back=saved();
  let sid=back?.token||token(),route='',ws,state,page,buttonBar,retry,timer,toast,attempt=0;
  let done=false,connected=false,pending,seq=0,live=0,finished=0,pendingMoves=[],seen=new Map();
  const lifetime=new AbortController();
  const show=()=>{
    if(!page?.dlg.open){
      page=panel(label||title,'ASOBIROOM　／　非公開ルーム');
      page.dlg.addEventListener('close',()=>{
        if(!state&&!connected)leave();
      },{once:true});
    }
    if(state)draw();
    else intro();
  };
  const send=(type,body={})=>{
    if(!ws||ws.readyState!==1)return false;
    ws.send(JSON.stringify({type,...body}));
    return true;
  };
  function signal(text,time=0){
    if(!buttonBar) return;
    clearTimeout(toast);
    buttonBar.b.textContent=text;
    if(time)toast=setTimeout(badge,time);
  }
  const badge=()=>signal(!connected?'再接続中…':state?.status==='results'?'結果を見る':state?.status==='play'?
    (state.players.find(p=>p.index===state.index)?.score!=null?(coop?'仲間を待っています':'対戦相手を待っています'):title+' '+state.code):title+' '+state?.code);
  function intro(){
    const {body,log}=page;
    body.replaceChildren();
    const purpose=!coop?'同じ種目と条件で対戦します。':mode==='monitor'?'一人は現場、もう一人は監視盤を担当し、力を合わせて脱出を目指します。':'同じチームで協力して目標の達成を目指します。';
    el('p',purpose+'端末ごとに1人、途中で離れても同じタブで復帰できます。',body);
    const code=field(body,'参加する部屋番号',6);
    code.value=inviteCode||back?.code||'';
    const pin=field(body,'暗証番号（任意・数字4〜8桁）',8,true);
    const join=el('div',null,body,'row');
    const access=target=>{
      if(target!=='new'&&!/^\d{6}$/.test(target)){log.textContent='部屋番号は数字6桁です。';return;}
      if(!pinOK(pin.value)){log.textContent='暗証番号は空欄か数字4〜8桁です。';return;}
      if(target!==back?.code)sid=token();
      for(const b of body.querySelectorAll('button'))b.disabled=true;
      dial(target,pin.value);
    };
    button(join,back?.code===code.value?'この部屋に復帰':'番号で参加',()=>access(code.value),'primary');
    el('small','番号と暗証番号を知る人だけが参加できます。暗証番号はリンクには含みません。',body);
    const row=el('div',null,body,'row');
    button(row,'新しい部屋を作る（'+(options.teams?'4人':'最大'+maxPlayers+'人')+'）',()=>access('new'));
    el('small','プロフィールや名前は送信しません。部屋の記録は30分間の操作がないと消えます。',body);
    if(options.random)import('./match.js').then(({queue})=>{
      if(done||!row.isConnected)return;
      queue({api,page,mode,options,join:(target,token)=>{sid=token;dial(target);},abort:leave,cancel:intro});
    }).catch(()=>{if(row.isConnected)log.textContent='ランダム対戦に接続できません。';});
  }
  function confirmExit(){
    const {body}=page;
    body.replaceChildren();
    el('p','この部屋から退出しますか？',body);
    const cmds=el('div',null,body,'row');
    button(cmds,'戻る',draw);
    button(cmds,'退出する',leave);
    if(state?.host===state?.index)button(cmds,'部屋を解散',()=>send('close'));
  }
  function draw(){
    if(!state||!page)return;
    const {status,players,host,index,limit,ranks,code}=state;
    const {body,log}=page;
    const who=players.find(p=>p.index===index);
    if(!who)return;
    const hall=status==='wait',podium=status==='results',mine=host===index;
    body.replaceChildren();
    log.textContent=connected?'':'再接続中…';
    el('small','部屋番号　'+code+'　・　'+players.length+' / '+limit+'人',body);
    el('strong',hall?'準備を確認':podium?(coop?'協力結果':'対戦結果'):(coop?'協力中':'対戦中'),body,'score');
    const list=el('ol',null,body);
    for(const p of players) {
      const rank=ranks?.find(e=>e.index===p.index);
      const li=el('li',null,list,p.index===index?'me':'');
      const info=el('div',null,li);
      el('b',indexName(index,p.index),info);
      const flags=[p.index===host?'ホスト':'',options.teams?(p.index%2?'B組':'A組'):'',!p.online?'切断中':''].filter(Boolean);
      if(flags.length)el('small',flags.join('・'),info);
      el('span',p.out?'退出':hall?(p.ready?'準備完了':'待機中'):p.score==null?'プレイ中':coop&&mode==='monitor'&&p.score===0?'未達':
        (rank&&!options.cooperative&&!options.teams?rank.rank+'位　':'')+(options.format?options.format(p.score):p.score.toLocaleString('ja')+(options.unit||'')),li);
      if(mine&&p!==who&&!podium){
        if(p.online)button(li,'任せる',()=>send('host',{index:p.index})).title='ホストを交代';
        else if(!p.out)button(li,'退室',()=>send('remove',{index:p.index}));
      }
    }
    if(podium&&coop&&mode==='parade-crew'&&ranks?.length){
      const total=ranks.reduce((n,x)=>n+x.score,0);
      el('p','みんなの合計　'+total.toLocaleString('ja')+(options.unit||' pt'),body);
    }
    if(podium&&options.teams) {
      for(const side of [0,1]){
        const v=ranks?.find(x=>x.team===side);
        el('p',(side?'B組':'A組')+'　'+(v?.teamRank?v.teamRank+'位　'+v.teamScore:'人数不足でチーム記録なし'),body);
      }
    }
    const cmds=el('div',null,body,'row');
    if(hall){
      button(cmds,who.ready?'準備を取り消す':'準備完了',()=>send('ready',{ready:!who.ready}),who.ready?'':'primary');
      if(mine){
        const go=button(cmds,'対戦開始',()=>send('start'),'primary');
        go.disabled=!connected||!players.every(p=>p.ready&&p.online)||players.length<(options.teams?4:2);
      }
      const link=location.origin+location.pathname+'#nr='+code+'.'+mode;
      const fold=el('details',null,body);
      el('summary','招待リンクとQRコード',fold);
      invite(fold,log,link,'Asobiroom '+label+'　部屋番号 '+code);
      if(link.length<=134){
        const canvas=el('canvas',null,fold);
        canvas.width=canvas.height=196;
        paintQR(canvas.getContext('2d'),link,0,0,4);
        canvas.setAttribute('aria-label','対戦室への招待QR');
      }
    }else if(podium&&mine){
      button(cmds,coop?'同じメンバーで再挑戦':'同じメンバーで再戦',()=>send('again'),'primary');
    }else if(!podium)button(cmds,'ゲームに戻る',()=>page.dlg.close(),'primary');
    if(!connected)button(cmds,'再接続',()=>dial(route));
    const messages=el('div',null,body,'row');
    words.forEach((w,i)=>button(messages,w,()=>send('stamp',{stamp:i})));
    const actions=el('div',null,body,'row');
    button(actions,'退出・終了',confirmExit);
  }
  // Measure up to three WebSocket round trips only on entry. Keep the
  // shortest trip to reduce bias from queueing. No recurring polling.
  let skew=0,trip=Infinity,probe=0,sent;
  function sync(){
    sent=performance.now();
    if(probe<3)send('sync',{probe:++probe});
  }
  function receive(data){
    const msg=JSON.parse(data);
    if(msg.type==='synced'&&options.concert&&msg.probe===probe){
      const now=performance.now(),delay=now-sent;
      if(delay<trip){
        skew=msg.at-(sent+now)/2;trip=delay;
        options.onSync?.({skew,trip});
      }
      if(probe<3)sync();
      return;
    }
    if(msg.type==='error') {
      if(!page.dlg.open)show();
      page.log.textContent=msg.text;
      return;
    }
    if(msg.type==='stamp') {
      const text=(msg.index+1)+'P　'+words[msg.stamp];
      page.log.textContent=text;
      signal(text,2500);
      return;
    }
    if(msg.type==='retry'&&msg.turn===live&&Number.isSafeInteger(msg.seq)){
      seq=msg.seq;pendingMoves=[];
      if(options.onRetry)options.onRetry();
      else signal('順番を確認してください',2100);
      return;
    }
    if(msg.type==='ack'||msg.type==='move'){
      if(msg.turn!==live)return;
      if(msg.type==='ack'||msg.index===state.index)pendingMoves=pendingMoves.filter(m=>m.seq>msg.seq);
      if(msg.type==='ack')return;
      // Volatile sensors are independent. A full reload starts a new
      // sequence, while an ordinary reconnect can resend the last values.
      const sensor=mode==='monitor'&&Number.isSafeInteger(msg.generation);
      const stream=sensor?msg.index+'-'+msg.move.n:msg.index;
      const previous=seen.get(stream),generation=sensor?msg.generation:0;
      if(previous&&(previous.generation>generation||
         previous.generation===generation&&previous.seq>=msg.seq))return;
      seen.set(stream,{generation,seq:msg.seq});
      options.onMove?.(msg);
      return;
    }
    if(msg.type!=='state'||msg.mode!==mode||msg.game!==game)return;
    const reconnect=!connected;
    if(options.concert&&reconnect){
      trip=Infinity;probe=0;skew=msg.at-performance.now();
      sync();
    }
    state=msg;
    connected=true;attempt=0;
    route=msg.code;
    try{sessionStorage.setItem(key,JSON.stringify({code:route,token:sid,at:Date.now()}));}catch{}
    if(!buttonBar)buttonBar=beacon(show,options.top||'max(4px, env(safe-area-inset-top))',options.mount,title);
    badge();
    const me=state.players.find(p=>p.index===state.index);
    if(me?.score!=null)pending=null;
    if(msg.status==='play'){
      if(live!==msg.turn){
        live=msg.turn;seq=msg.seq;pending=null;seen=new Map();pendingMoves=[];
        page.dlg.close();
        options.onStart?.({...(options.concert?{target:msg.target,skew,trip,score:me?.score}:{}),index:msg.index,count:msg.players.length,seed:msg.seed,turn:live,confirmed:me?.score,backlog:msg.backlog||0,resumed:!!msg.resumed||msg.seq>0||me?.score!=null});
      }else if(reconnect){
        if(pending)send('post',pending);
        for(const move of pendingMoves)if(move.seq>msg.seq)send('move',move);
        options.onReconnect?.(msg);
      }
    }else if(msg.status==='results'&&msg.turn!==finished){
      finished=msg.turn;pending=null;pendingMoves=[];
      show();
      options.onResults?.(msg);
    }else if(msg.status==='wait'&&finished&&!page.dlg.open)show();
    options.onState?.(msg);
    if(page.dlg.open)draw();
  }
  function dial(code,pin=''){
    if(done)return;
    clearTimeout(retry);clearTimeout(timer);
    if(ws){ws.onclose=ws.onmessage=null;ws.close();}
    connected=false;
    page.log.textContent='接続中…';
    const url=new URL('/dev/platform/next/rooms/'+code,location.origin);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    ws=new WebSocket(url);
    timer=setTimeout(()=>{if(!connected)ws.close();},10000);
    ws.onopen=()=>send('enter',{game,mode,token:sid,pin,limit:maxPlayers});
    ws.onmessage=({data})=>receive(data);
    ws.onclose=event=>{
      clearTimeout(timer);
      connected=false;
      if(done)return;
      if(event.code===4001||event.code===4002){
        const text=event.code===4001?'部屋は解散しました。':'別の接続で復帰しました。';
        leave(false);
        panel(label).log.textContent=text;
        return;
      }
      if(!state){
        const text=page.log.textContent;
        intro();page.log.textContent=event.code===4003?text:'接続できません。部屋番号と通信を確認してください。';
        return;
      }
      badge();
      if(page.dlg.open)draw();
      if(event.code!==4003&&attempt<6&&!document.hidden)retry=setTimeout(()=>dial(route),Math.min(15000,650*2**attempt++));
      else signal('再接続する');
    };
  }
  function leave(tell=true){
    if(done)return;
    if(tell!==false&&state)send('leave');
    done=true;
    clearTimeout(retry);clearTimeout(timer);clearTimeout(toast);
    lifetime.abort();
    if(ws){ws.onmessage=ws.onclose=null;ws.close();}
    if(state&&tell!==false){try{sessionStorage.removeItem(key);}catch{}}
    page?.dlg.close();buttonBar?.dispose();
    current=null;
    options.setClient(null);
    options.onLeave?.();
  }
  document.addEventListener('visibilitychange',()=>{
    if(!done&&!document.hidden&&!connected&&route&&ws?.readyState===3)dial(route);
  },{signal:lifetime.signal});
  current={game,mode,show,leave,active:()=>!done&&state?.status==='play',
    post(score,proof){
      if(!this.active()||!Number.isSafeInteger(score)||pending||state.players.find(p=>p.index===state.index)?.score!=null)return false;
      pending={score,turn:live,proof};
      if(connected)send('post',pending);
      return true;
    },
    move(move){
      if(!this.active()||pendingMoves.length>=80||!move||typeof move!=='object')return false;
      const msg={move,seq:++seq,turn:live};
      if(mode!=='monitor')pendingMoves.push(msg);
      return connected&&send('move',msg);
    }};
  options.setClient(current);
  show();
}
