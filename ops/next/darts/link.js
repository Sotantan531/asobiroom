// One checkpoint, private to this tab, for the current room only. The
// server receives a single score. Keep neither throws nor replay frames
// on the server and never open or join a room without a user gesture.
const visitKey='asobiroom.dev.darts.visit.v1';
let seat=null,rebuilding=false;
const linked=()=>!!seat;
const openSeat=()=>seat&&shared.room(seat.options);

function syncSeatButton() {
  document.body.classList.toggle('dart-linked',linked());
  $('clubButton').textContent=seat?'対戦室へ':active()?'競技変更':'3Dクラブ';
}
function getVisit(tag,max) {
  const empty={v:1,tag,shots:[],finished:false};
  try {
    const raw=sessionStorage.getItem(visitKey);
    if(!raw) return empty;
    const state=JSON.parse(raw);
    if(state?.v!==1 || !Array.isArray(state.shots) || state.shots.some(row=>
      !Array.isArray(row)||![2,6].includes(row.length)||
      !row.every(v=>Number.isFinite(v)&&Math.abs(v)<10000)||
      row.length===6 && (row[4]<.2 || Math.abs(Math.hypot(...row.slice(2,5))-1)>.001))) throw Error();
    if(state.tag===tag && Date.now()-state.at<1800000 && state.shots.length<=max) return state;
    return empty;
  } catch { return {...empty,temporary:true}; }
}
function storeVisit(sample) {
  if(!seat || rebuilding)return;
  const data=seat.data;
  if(sample) {
    const {x,y}=sample,p=stuck.at(-1);
    const row=p && x===p.x && y===p.y ? [x,y,...p.dir,p.roll]:[x,y];
    data.shots.push(row);
  } else data.finished=true;
  data.at=Date.now();
  if(!data.temporary) {
    try {sessionStorage.setItem(visitKey,JSON.stringify(data));}
    catch {data.temporary=true;}
  }
}
function restoreVisit() {
  const {shots}=seat.data;
  if(!shots.length)return;
  const clock=rules.club==='club-clock';
  rebuilding=true;
  let done=false;
  try {
    for(const row of shots) {
      const [x,y]=row;
      const h=hit(x,y);
      const same=clock && clockTarget()===h.n;
      const gain=clock?Number(same):pointsOf(h);
      darts.push(h);
      scores[0]+=gain;
      remember(x,y,h,h.label+(clock?(same?' · 通過':''):' +'+gain));
      if(row.length===6&&Math.hypot(x,y)<204)
        stuck.push({x,y,dir:row.slice(2,5),roll:row[5],mesh:arcadeMesh,moving:false});
      done=(clock&&scores[0]===21)||impacts.length===cap()*3;
      if(done)break;
      if(darts.length===3){
        round++;startScore=scores[0];darts=[];resetPins();
      }
    }
  } finally { rebuilding=false; }
  countedDartsMatch=true;
  $('flash').textContent=impacts.length+'投を復元';
  render();requestDraw();
  if(done) end(0);
}
function linkRoom(setup) {
  const mode=setup.id,e=entries[mode];
  if(!e?.room)return;
  const options={mode,label:e.name,maxPlayers:4,unit:e.unit,teams:!!e.teams,
    onStart(meta) {
      const tag=[mode,meta.seed,meta.turn,meta.index].join('/');
      const data=getVisit(tag,mode==='club-clock'?36:24);
      seat={...meta,options,data};
      start(setup,true);
      restoreVisit();
      if(meta.resumed && !over) {
        busy=true;
        $('turn').textContent='記録を送信済み';
        $('swipeHint').textContent='対戦室で結果を確認してください';
        openSeat();
      }
    },
    onLeave() {
      if(seat?.options!==options) return;
      seat=null;
      syncSeatButton();
      if(over) {
        const next=$('nextGame');
        if(next) next.textContent=mode==='club-team'?'クラブ競技へ':'もう一度遊ぶ';
        return;
      }
      if(mode==='club-team')rules.club='club-count';
      busy=!!(flight||waiting);
      $('flash').textContent='退出 · 個人練習に移行';
      render();
    },
  };
  shared.room(options);
}
