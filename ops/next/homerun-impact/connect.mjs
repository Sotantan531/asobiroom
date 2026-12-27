// Adapt the existing game host. Keep its clock, release delay, contact
// geometry, shot adjudication, defender movement and practice flow intact.
export function connect(game){
  game('const playClock =',`import {League} from '../next/homerun-impact/league.js';
import {snapshot} from '../next/homerun-impact/reel.js';
const playClock =`);
  game("globalThis.AsobiRoom?.connect({ active: live });",`globalThis.AsobiRoom?.connect({
  active:live,online:()=>!!league.battle&&!!league.api?.roomActive(),
});`);
  game('function dialog(node) {\n  pause();',`function dialog(node) {
  if(!league.battle||!league.api?.roomActive())pause();`);
  game('function interrupt() {',`function interrupt() {
  if(league.battle&&league.api?.roomActive()){pause();return}`);
  game('function settings() {',`function settings() {
  if (league.active) return league.session.ability(style==='strong');`);
  game("  $('options').close();\n  title();\n};\nfunction interrupt",`  $('options').close();
  if (league.battle) { league.api.closeRoom(); return; }
  title();
};
function interrupt`);
  game('  const id = $(\'stadiumSelect\').value,\n    practice = $(\'mode\').value === \'practice\';\n  const k = id + \':\' + practice;',`  const id = league.home || $('stadiumSelect').value,
    practice = league.active || $('mode').value === 'practice';
  const k=id+':'+practice+(league.active?':night:'+league.wind.x+':'+league.wind.z:'');`);
  game('  park = openPark(T, scene, renderer, skyLight, sun, id, practice);',
    '  park = openPark(T, scene, renderer, skyLight, sun, id, practice, league.wind);');
  game('  lens.resize(width, height);',`  lens.resize(width, height);
  league.air.resize(width,height);
  if(state==='studio')league.review.wake();`);
  game('function mode() {',`function mode() {
  if(league.active){applyStadium();return}`);
  game("  $('progress').style.width = (runMode === 'practice' ? (shots % 10) * 10 : shots * 10) + '%';",
    `  $('progress').style.width = (runMode === 'practice' ? (shots % 10) * 10 : shots * 10) + '%';
  if(league.active)league.hud();`);
  game('function clearRound() {',`function clearRound() {
  league.review.reset();`);
  game('function title() {\n  clearRound();',`function title() {
  league.reset();
  clearRound();`);
  game("  mode();\n  save();\n  runMode = $('mode').value;\n  deck = createBallDeck();",`  mode();
  if(!league.active)save();
  runMode=league.active?'night':$('mode').value;
  deck=league.active?Array(league.session.limit).fill('normal'):createBallDeck();`);
  game("  if (window.asobiActivity?.play)",`  if(league.active){ resume(); return; }
  if (window.asobiActivity?.play)`);
  game("  if (runMode !== 'practice' && shots >= 10) {",`  if (league.active ? league.finished : runMode !== 'practice' && shots >= 10) {`);
  game('  pitch = drawPitch(clock, index, deck[index]);',`  pitch=league.active?league.throwAt(clock,index):drawPitch(clock,index,deck[index]);`);
  game("  write('pitchLabel', rarity.name + ' ×' + rarity.multiplier + ' · 投球準備');",`  write('pitchLabel', league.active ? (league.watch?'相手の打撃を再生':'投球準備') : rarity.name + ' ×' + rarity.multiplier + ' · 投球準備');`);
  game("  write('hint', '水色の輪が点線に重なったら離す');",`  write('hint',league.watch?'投手視点・打撃を再現中':league.session?.inning?'ゾーンを外れる球は見送ろう':'水色の輪が点線に重なったら離す');`);
  // Communicate the hitter's actual input. Only this isolated mode rounds
  // its input to 0.1 ms and 0.1 mm, identically on each peer.
  game("  if (!['pitch', 'windup'].includes(state) || swingAt !== null || paused) return;",`  if (!['pitch', 'windup'].includes(state) || swingAt !== null || paused || league.watch) return;`);
  game('  swingAt = releaseTime(clock, stamp, last);',`  swingAt = releaseTime(clock, league.scale===1?stamp:last+(stamp-last)*league.scale, last);
  if(league.battle){
    const input=league.swing(pitch,swingAt,swingAim);
    swingAt=input.at;swingAim=input.aim;
  }`);
  game("const ready = () => ['returning'", "const ready = () => !league.pending && !league.watch && ['returning'");
  game("  if (e.code === 'KeyP'",`  if(state==='studio'&&e.code==='Escape'&&!document.querySelector('dialog[open]')){
    e.preventDefault();$('nightEnd').click();return;
  }
  if (e.code === 'KeyP'`);
  game('  const info = contact(pitch, swingAt, swingAim, swingAim.cfg, swingAim.hand);',`  const info = contact(pitch, swingAt, swingAim, swingAim.cfg, swingAim.hand);
  league.track(info);`);
  game('  flight.replayPath = [{ t: 0, x: flight.pos.x, y: flight.pos.y, z: flight.pos.z }];','');
  game('  flight.defense = planDefense(flight);',`  flight.defense = planDefense(flight);
  flight.replayPath=[snapshot(0,flight.pos,fielders[flight.defense.index])];`);
  game('    ball.position.lerp(fielders[f.defense.index].userData.mitt, 0.37);',`    const defender=fielders[f.defense.index];
    ball.position.lerp(defender.userData.mitt,.37);
    if(f.replayPath&&f.age-f.replayPath.at(-1).t>=1/30&&f.replayPath.length<650)
      f.replayPath.push(snapshot(f.age,ball.position,defender));`);
  game('  if (flight?.hr && flight.replayPath.length > 3) {',`  if (!league.battle && flight?.hr && flight.replayPath.length > 3) {`);
  game("  write('pitchLabel', shots >= 10 && runMode !== 'practice' ?",`  write('pitchLabel', (league.active ? league.finished : shots >= 10 && runMode !== 'practice') ?`);
  game('  combo = result.combo;',`  const plate=league.take(f,pitch,swingAim,hand());
  combo = result.combo;`);
  game('  announce(name, shortName, rating, !!f.hr, f.hr ? 2.1 : 1.62);',`  if(league.active){
    const detail=plate.speed?plate.speed+' km/h  ·  '+plate.angle+'°  ·  '+plate.distance+' m':contactFeedback(f);
    announce(plate.label,detail,rating,!!f.hr, f.hr ? 2.1 : 1.23);
    if(f.stadiumHit)sound('stands',.85,clamp(f.pos.x/110,-.7,.7));
  }else announce(name, shortName, rating, !!f.hr, f.hr ? 2.1 : 1.62);`);
  game('  park.board({ hr: !!f.hr, shots, hrs, score });','  if(!league.active)park.board({ hr: !!f.hr, shots, hrs, score });');
  game('  if (!f.landed) integrateBall(f.pos, f.vel, f.spin, false, dt);',`  if(!f.landed){
    if(integrateBall(f.pos,f.vel,f.spin,false,dt)&&!f.domeHit){
      f.domeHit=f.age;
      sound('wall',.78,clamp(f.pos.x/100,-.8,.8));
      announce('天井に直撃！','落下地点に注目',f.rating,false,1.2);
    }
  }`);
  game('  f.landAge = f.age;\n  f.distance = distance;',`  f.landAge = f.age;
  f.landing={x:f.pos.x,z:f.pos.z};
  f.distance = distance;`);
  game('          park.board({ hr: true, shots, hrs, score });',`          if(league.active)park.board({hr:true,headline:'HOME RUN!',stat:Math.round(f.speed)+' KM/H'});
          else park.board({ hr: true, shots, hrs, score });`);
  game('    f.replayPath.push({ t: f.age, x: f.pos.x, y: f.pos.y, z: f.pos.z });',
    '    f.replayPath.push(snapshot(f.age,f.pos,fielders[f.defense.index]));');
  game("  $('result').hidden = false;\n  $('result').scrollTop = 0;",`  if(league.active){
    soundtrack.gate(false);sound('finish',hrs);league.finish();return;
  }
  $('result').hidden = false;
  $('result').scrollTop = 0;`);
  game('  drawShotReview(shotHistory);','  drawShotReview(shotHistory);\n  league.review.buttons();');
  game("  $('target').hidden = state !== 'pitch' || swingAt !== null;",`  $('target').hidden = (state !== 'pitch' && !(state==='windup'&&league.session?.name==='lab')) || swingAt !== null;
  if(league.watch || league.pending){
    $('zone').hidden=$('cursor').hidden=$('target').hidden=true;
    return;
  }`);
  game('function advance(dt) {\n  if (!live()) return 0;',`function advance(dt) {
  if (!live()) return 0;
  if(state==='studio')return dt;
  if((state==='windup'||state==='pitch')&&league.active)dt*=league.scale;`);
  game("      if (runMode !== 'practice' && shots === 10) {",`      if (league.active ? league.finished : runMode !== 'practice' && shots === 10) {`);
  game('      park.board({ shots, score, hrs });',`      if (league.active){
        league.board();
        league.between();
        if(league.finished){finish();return 0}
      }else park.board({ shots, score, hrs });`);
  game("  if (state === 'waiting') {\n    waitTime -= dt;",`  if (state === 'waiting') {
    if(league.finished){finish();return 0}
    if(league.pending)return dt;
    waitTime -= dt;`);
  game("      r.name + ' ×' + r.multiplier + ' · ' + pitch.name + ' ' + Math.round(pitch.speed) + ' km/h',",`      (league.active?'':r.name + ' ×' + r.multiplier + ' · ') + pitch.name + ' ' + Math.round(pitch.speed) + ' km/h',`);
  game("    if (swingAt !== null && clock >= swingAt) {",`    if(league.battle&&league.echoAt&&swingAt===null&&clock>=league.echoAt.at-DELAY){
      swingAim=league.echoAt.aim;swingAt=league.echoAt.at;
      fx.swing(swingAim.strong);sound('swing',1,-swingAim.hand*.47);
    }
    if (swingAt !== null && clock >= swingAt) {`);
  game('      ball.rotation.x -= dt * 29;',`      ball.rotation.x -= dt * (pitch.rpm ? pitch.rpm * Math.PI / 30 : 29);`);
  game("  if (menu) lens.closeup();\n  else if (flight)",`  if(state==='studio'){
    if(!league.review.tick(dt))return;
    const clip=league.review.clip,stamp=league.review.time-clip.contact;
    league.runners.update(clip.mask!=null,clip.mask,{age:stamp,...clip.run},true);
    league.roof(camera,ball);
    park.update(camera,clip.hr?stamp-clip.cross:-1);
    renderer.render(park,club,fx.layers);
    league.air.draw(park,camera,null,options.gentle);
    league.review.copy();return;
  }
  league.runners.update(league.session?.inning,league.session?.inning?.runners,flight);
  if (menu) { lens.closeup();league.pan(camera,options.gentle) }
  else if (flight)`);
  game('  park.update(camera, celebration);','  league.roof(camera,ball);\n  park.update(camera, celebration);');
  game('  if (displayDrawn)\n  renderer.render(park, club, fx.layers);',`  if (displayDrawn){
    renderer.render(park, club, fx.layers);
    league.air.draw(park,camera,flight,options.gentle);
  }`);
  game('  if (live()) schedule();\n}\nstyleUI();',`  if (live()&&!league.pending&&(state!=='studio'||!league.review.hold))schedule();
}
function startReview(c){
  if(!c||state!=='result')return;
  if(league.desk.dialog.open)league.desk.dialog.close();
  $('result').hidden=true;$('play').hidden=true;
  fx.reset();highlightsFX.reset();
  phase('studio');league.review.open(c);resume();
}
function endReview(){
  if(state!=='studio')return;
  phase('result');league.review.close();
  fx.reset();highlightsFX.reset();resetDefense();
  ball.visible=false;lens.batting();
  if(league.battle)league.matchReview();
  else if(league.active)league.desk.end();
  else{
    $('result').hidden=false;
    $('again').focus({preventScroll:true});
  }
  render(0,0);
}
const league=new League({
  scene,camera,T,club,write,resume,schedule,review:startReview,back:endReview,
  title,start:begin,state:()=>state,board:x=>park.board(x),refresh:hud,
  unlock:()=>soundtrack.unlock(),
  readyRoom(){
    globalThis.AsobiRoom?.close?.();
    for(const k of ['options','guide','rankDialog'])if($(k).open)$(k).close();
    if(state==='studio')endReview();
  },
  modal:el=>{if(!el.open)dialog(el)},
  restart:t=>{aim={x:0,y:1};waitTime=t;last=0;resume()},
  restore:(i,row)=>{
    shots=i+1;
    if(row.bases===4)hrs++;
    ballResults[i]={code:['×','H','2B','3B','HR'][row.bases]};
  },
});
styleUI();`);
  game("write('start', '打席に立つ');","write('start', '打席に立つ');\nleague.desk.ready();");
}
