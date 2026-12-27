const entries={
  'club-count':{name:'カウントアップ',short:'COUNT-UP',entry:'cu',limit:1440,unit:'点',room:true,
    hint:'20 gの統一ダーツで8ラウンド。ブルは内外50点。400点達成に挑戦。通信は2〜4人で得点勝負。'},
  'club-clock':{name:'アラウンド・ザ・クロック',short:'AROUND THE CLOCK',entry:'cu',limit:36,unit:'点',room:true,
    hint:'1から20、最後にブルを順番に。最大36投。通過数と、完走時の残り投数を加算。'},
  'club-out':{name:'チェックアウト道場',short:'CHECK OUT',entry:'301',limit:5,unit:'回',
    hint:'選んだ残り点から3投以内で上がろう。5セット挑戦。バーストでセット終了。白い十字は着弾予測。'},
  'club-double':{name:'ダブルス · 1台で4人',short:'501 DOUBLES',entry:'501',local:true,
    hint:'A1、B1、A2、B2の順に3投ずつ交代。チームの501点をダブルアウトで先に0に。'},
  'club-team':{name:'ダブルス · 通信4人',short:'TEAM COUNT-UP',entry:'cu',limit:1440,unit:'点',room:true,teams:true,
    hint:'4人で2対2。1・3人目がA、2・4人目がB。各自24投の合計点で勝負。個人400点にも挑戦。'},
  'club-301':{name:'301 · CPU',short:'301',entry:'301',cpu:true},
  'club-501':{name:'501 · CPU',short:'501',entry:'501',cpu:true},
  'club-701':{name:'701 · CPU',short:'701',entry:'701',cpu:true},
  'club-cr':{name:'クリケット · CPU',short:'CRICKET',entry:'cr',cpu:true,
    hint:'15〜20とブルを3マーク。開いた陣地で加点してから全て閉じよう。'},
};
const config=()=>entries[rules.club];
const active=()=>!!config();
const fixed=()=>!!config()?.limit;
const weight=()=>fixed()?20:kit.weight;
let clip=null,candidate=null,summary=null,invite=null;
let outs=0,arcadeMesh;
function teamName(p,member=(round-1)%2) { return (p?'B':'A')+(member+1); }
function beginLegData() {
  summary=clip=candidate=null;
  outs=0;
  if(active()) {
    if(rules.club==='club-out') startScore=scores[0]=rules.goal;
    if(fixed()) arcadeMesh=dartMesh({...kit,weight:20,barrel:'ストレート',flight:'スタンダード',
      shaft:'ミディアム',tip:'スタンダード'});
  }
  document.body.classList.toggle('dart-club',active());
  syncSeatButton();
}
function limit() {
  return rules.club==='club-clock'?12:rules.club==='club-out'?5:null;
}
function takeTurn() {
  if(rules.club==='club-out') scores[0]=rules.goal;
}
function clockTarget() { return scores[0]>=20?25:scores[0]+1; }
function clockLabel() { return clockTarget()===25?'BULL':String(clockTarget()); }
function shootClock(h,x,y) {
  const ok=clockTarget()===h.n;
  if(ok) scores[0]++;
  const completed=scores[0]===21;
  const label=h.label+(ok?' · 通過':'');
  presentHit(x,y,h,false,false);
  if(completed)$('burst').textContent='COMPLETE';
  remember(x,y,h,label);
  $('flash').textContent=label;
  render();
  react(0);
  if(completed || darts.length>=3) closeTurn(completed?()=>end(0):advance,completed?1250:640);
}
function refresh() {
  if(!active()) return;
  if(seat) {
    const team=config().teams?(seat.index%2?' · B組':' · A組'):'';
    document.querySelector('.who small').textContent=(seat.index+1)+'P'+team;
  }
  $('mode').textContent=config().short;
  $('mode').classList.toggle('long',config().short.length>11);
  if(rules.club==='club-clock') {
    const goal=clockTarget();
    if(!darts.length && $('flash').textContent===ruleHint()) $('flash').hidden=true;
    $('out').textContent=scores[0]===21?'一周達成！':'次は '+clockLabel()+' · '+scores[0]+' / 21';
    $('out').hidden=false;
    if(!over && scores[0]<21) {
      const list=goal===25?['SB','DB']:['I','T','O','D'].map(prefix=>prefix+goal);
      list.forEach(id=>$('led-'+id)?.classList.add('checkout'));
    }
  }
  if(rules.club==='club-out') {
    $('round').textContent='成功 '+outs+'回 · '+round+'/5';
    if(!over && !darts.length) $('turn').textContent=rules.goal+'点から';
  }
  if(rules.club==='club-double' && !over) {
    $('turn').textContent=teamName(player)+' の番';
    document.querySelectorAll('.who b').forEach((node,p)=>node.textContent='チーム'+(p?'B':'A'));
  }
  if(fixed() && !charging && !gesture) $('speedText').textContent='20 g';
}
function keepFlight(shot,already) {
  if(!active() || shot.cpuDart || !shot.path) return;
  candidate={path:shot.path,pose:shot.pose,mesh:shot.mesh,
    previous:already.map(p=>({x:p.x,y:p.y,roll:p.roll,dir:p.dir,mesh:p.mesh}))};
}
let previousScore=0;
function before() { previousScore=scores[player]; }
function observe(sample) {
  const win=is01() && scores[player]===0;
  const checkout=is01() && previousScore<=60 && route(previousScore,1).length>0;
  const net=is01()?previousScore-scores[player]:pointsOf(sample.h);
  if(online?.active) return;
  sample.won=win;
  sample.checkout=checkout;
  sample.net=net;
  sample.member=(round-1)%2;
  if(!active()||rebuilding) return;
  storeVisit(sample);
  const h=sample.h;
  if(rules.club==='club-out' && win) outs++;
  if(candidate) {
    const {speed,angle,seconds,contacts}=candidate.path;
    sample.shot={speed,angle,seconds,contacts};
    if(contacts.length) {
      locate(sample.x);
      playEffect('hit',.21,1.45,.032);
      locate(0);
    }
    const passed=rules.club==='club-clock' && scores[0]!==previousScore;
    const priority=(win?250:0)+(sample.award?160:0)+(passed?85:0)+
      (h.bust?0:pointsOf(h))+(contacts.length?7:0);
    if(!clip || priority>clip.priority) {
      clip={...candidate,priority,label:win?'CHECK OUT':h.bust?'BUST':sample.award||h.label,
        highlight:win||(!h.bust && (h.n===25 || h.m===3 || !!sample.award))};
    }
    candidate=null;
  }
  if(profile.vibrate && !quiet && motionOK() && !aiTurn() && (h.m===3||h.n===25||win)) navigator.vibrate?.(18);
  announce(sample);
}
function countInfo(winner) {
  const event=config();
  const clock=rules.club==='club-clock', practice=rules.club==='club-out';
  const score=clock?scores[0]+(scores[0]===21?36-impacts.length:0):practice?outs:scores[0];
  const done=clock?scores[0]===21:practice?outs>0:solo()?score>=400:winner===0;
  const personal=percentages(impacts.filter(m=>m.p===0));
  const result=solo()?score+' '+event.unit:
    labelFor(0)+' '+scores[0]+'　対　'+labelFor(1)+' '+scores[1];
  const title=clock?(done?'一周達成！':'36投終了'):practice?(outs===5?'全セット成功！':'成功 '+outs+' / 5'):
    solo()?(done?'400点達成！':'24投の記録'):
    winner<0?'引き分け':labelFor(winner)+'の勝利！';
  const ref=practice?rules.club+'-'+rules.goal+'-'+rules.out:rules.club;
  const prior=profile.best[ref];
  const challenge=!!event.limit && !event.teams;
  if(challenge && (!validCount(prior,event.limit) || prior<score)) {
    profile.best[ref]=score;
    persist();
  }
  const reported=seat && (seat.data.finished||seat.resumed);
  if(!reported) commitProfile(personal,score);
  const summaryScore=solo()?score:is01()?Math.max(0,+mode-scores[0]):scores[0];
  const payload={mode:rules.club,label:event.name,score:summaryScore,unit:event.unit||'点',won:done,
    seed:1,better:'high',highlight:!!clip?.highlight,params:practice?{goal:rules.goal,out:rules.out}:{}};
  if(seat)payload.id='darts-'+seat.seed+'-'+seat.turn+'-'+seat.index;
  if(!event.local && !reported) window.AsobiNext?.finish?.(payload);
  if(seat && window.AsobiNext?.roomActive?.()) {
    storeVisit();
    if(!seat.resumed) window.AsobiNext.post(score);
  }
  const target=invite?.mode===rules.club?invite.score:null;
  const text=event.teams?'自分の24投 · ペアの結果は対戦室で確認できます。月間リーグは個人の得点で参加。':challenge?'ベスト '+profile.best[ref]+event.unit+
    (typeof prior==='number' && score>prior?' · 自己ベスト更新':'')+
    (target!==null?' ／ 挑戦 '+target+event.unit+(score>=target?' 達成':' 未達'):''):'';
  return {title,result,payload,text,challenge};
}
function conclude(winner) {
  summary=countInfo(winner);
  rankMessage=saveOK?'クラブ専用記録 · 通常ランキング対象外':'保存できませんでした。記録はこのページ内のみ有効です。';
}
