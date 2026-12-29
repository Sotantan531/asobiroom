// Only the authenticated game page installs devArcade. Offline builds
// never send a play or load the public site's account/ranking scripts.
const GAME='sector-11';
const marks=new Set(['shard','key','gear','lever','altar','dial']);
const privacy='asobiroom.sector11.includeDevName';
const byId=id=>document.getElementById(id);
const tracker=()=>globalThis.devArcade;

function localRecord(action){
  try{tracker()?.record(GAME,action);}catch{/* Storage may be disabled. */}
}
function nameForBoard(){
  if(!byId('includeDevName').checked)return '';
  try{
    const name=tracker().summary().profile?.name;
    if(typeof name==='string'&&name!=='ゲスト'&&!/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(name)){
      return [...name.trim()].slice(0,32).join('');
    }
  }catch{/* A missing device profile always stays anonymous. */}
  return '';
}
async function request(path,data){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try{
    const r=await fetch('./api/'+path,{
      method:data?'POST':'GET',credentials:'same-origin',redirect:'error',
      headers:data?{'Content-Type':'application/json'}:{},
      body:data?JSON.stringify(data):undefined,keepalive:!!data,
      signal:controller.signal,cache:'no-store',
    });
    if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))throw Error('DEV unavailable');
    return await r.json();
  }finally{clearTimeout(timer);}
}
export function portal(signal){
  const dev=location.pathname.startsWith('/dev/sector-11/');
  const leave=()=>location.assign(dev?'/dev/#builds':'../');
  if(!dev||!tracker())return {leave};

  const check=byId('includeDevName'),notice=byId('devPrivacy');
  byId('devSettings').hidden=false;
  byId('periodChoice').hidden=false;
  try{check.checked=localStorage.getItem(privacy)==='yes';}catch{check.checked=false;}
  let current=null,write=Promise.resolve(),failed=false;
  let gained=0;
  window.addEventListener('asobi:cathedral-xp',e=>{
    const {key,xp}=e.detail||{};
    if(typeof key!=='string'||!key.startsWith(GAME+':')||
        !Number.isSafeInteger(xp)||xp<=0||xp>10000)return;
    e.preventDefault();
    gained+=xp;
  },{signal});
  function rewards(){
    try{
      const list=tracker()?.list?.(GAME)??[];
      return list.filter(a=>a.available&&a.key.startsWith(GAME+':'));
    }catch{return [];}
  }
  check.addEventListener('change',async()=>{
    try{localStorage.setItem(privacy,check.checked?'yes':'no');}catch{/* This visit only. */}
    if(check.checked){
      notice.textContent='次に脱出した難易度から反映されます。';
      return;
    }
    check.disabled=true;
    notice.textContent='登録済みの名前を非表示にしています。';
    try{
      await write;
      await request('hide',{action:'hide'});
      notice.textContent='すべての難易度で匿名にしました。';
      byId('boardLevel').dispatchEvent(new Event('change'));
    }catch{
      notice.textContent='送信できません。接続を確認し、オンにしてから再度オフにしてください。';
    }finally{check.disabled=false;}
  },{signal});

  function begin(s){
    if(current?.s===s)return;
    gained=0;
    localRecord('start');
    const run=crypto.randomUUID(),level=s.level;
    const started=request('run',{action:'start',run,level,seed:s.seed}).then(r=>r.ok,()=>false);
    current={run,started,s,marks:[]};
  }
  function event(kind,data,s){
    if(current?.s===s&&marks.has(kind))current.marks.push([s.tick,data.id]);
  }
  function finish(s,outcome=s?.outcome){
    if(!current||current.s!==s)return;
    const play=current;
    current=null;
    if(outcome==='escape')localRecord('clear');
    const packet={
      action:'finish',run:play.run,level:s.level,outcome,ticks:s.tick,pieces:s.found,
      records:s.records.size,rooms:s.visited.size,
    };
    if(outcome==='escape'){packet.name=nameForBoard();packet.marks=play.marks;}
    write=play.started.then(ok=>ok&&request('run',packet))
      .then(r=>{if(outcome==='escape')failed=!r?.ok;},()=>{if(outcome==='escape')failed=true;});
  }
  function cancel(){
    if(current)finish(current.s,'abandon');
  }
  async function ranks(level,period){
    await write;
    const board=await request('rank?'+new URLSearchParams({level,period}));
    return {...board,failed};
  }
  return {begin,event,finish,cancel,ranks,leave,achievements:{list:rewards,gained:()=>gained}};
}
