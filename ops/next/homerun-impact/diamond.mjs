// Adapt the DEV game at verified anchors without modifying the public game.
import {playerDetail} from './player-detail.mjs';
export function diamond(edit,changes,files){
  const game=(a,b)=>edit('homerun/game.js',a,b);
  const club=(a,b)=>edit('homerun/club.js',a,b);
  const bat=(a,b)=>edit('homerun/atbat.js',a,b);
  function span(key,begin,end,value){
    const src=changes[key]??files[key],i=src.indexOf(begin),j=src.indexOf(end,i+1);
    if(i<0||j<=i)throw Error('Review '+key+' / '+begin);
    edit(key,src.slice(i,j),value);
  }
  span('homerun-fielding.js','export function contactBall','import {withWind',
    "export {collision as contactBall} from './next/homerun-impact/mechanics.js';\n");
  // Ordinary fair balls now finish exclusively in the live play branch.
  span('homerun-fielding.js','export function groundResult','export const SWEET_OFFSET','');
  game('  groundResult,\n','');
  game('  pitchPosition,\n','');
  span('homerun/game.js','  if (!f.foul && !f.out) {','  $(\'lastDistance\').textContent',`  if(f.hr&&!f.foul){
    f.verdict={label:'ホームラン',out:false,bases:4};
    total+=distance;
  }
`);
  bat('18.44 / (speed / 3.6)','pitchDuration(speed)');
  bat('import {path}', 'import {path,pitchDuration}');
  bat('    ...type,','    ...type,flutter:0,kind:[0,2,3,1][types.indexOf(type)],rpm:[2260,2420,1060,2520][types.indexOf(type)],');
  span('homerun/atbat.js','  if(Number.isInteger(pitch.kind))','export function releaseTime',
    '  return path(pitch,p);\n}\n');
  // Preserve the input delay, but sample the swept contact region at the plate.
  bat('const p = (at - pitch.start) / pitch.duration,','const p = 1 + clamp(timing,-.14,.14)*.16/pitch.duration,');
  bat('const timing = at - (pitch.start + pitch.duration);','const timing = Math.round((at - (pitch.start + pitch.duration))*1e7)/1e7;');
  bat('Math.abs(timing) > 0.16','timing > .07 || Math.abs(timing) > .138 * 140 / Math.max(128,pitch.speed)');
  bat('pitchSpeed: pitch.speed,','pitchSpeed: (b.z-a.z)*3.6/(.002*pitch.duration),\n    pitchVx:(b.x-a.x)/(.002*pitch.duration),');
  club('const clamp =',`import {sampleKeys,barrel} from '../next/homerun-impact/mechanics.js';
import {moveFielders} from '../next/homerun-impact/diamond-field.js';
const clamp =`);
  span('homerun/club.js','  function sampleKeys','  // The batting stance','');
  club('const turn = smooth(0.012, 0.18, t)','const turn = smooth(-.004, .137, t)');
  club('-hand * 0.21 * load + hand * 0.22 * turn','hand * (-.235 * load + .33 * smooth(.033,.19,t) - .12*strike)');
  span('homerun/club.js','    let grip, axis;','    bat.position.copy',
    '    const {grip,axis}=barrel(V,hand,t,load,tilt,grip0,gripHit,end,spot.cfg?.head??32);\n');
  club('    const axisHit = V(hand * Math.cos(tilt), Math.sin(tilt), 0);',`    const face=clamp((spot.delta||0)*3.85,-.34,.34);
    const axisHit=V(hand*Math.cos(tilt)*Math.cos(face),Math.sin(tilt),Math.cos(tilt)*Math.sin(face));`);
  club('end,spot.cfg?.head??32);','end,spot.cfg?.head??32,face);');
  club('    pitcher.position.set(x, 0.25 + drop, -18.44 + z);',`    const drive=.36*smooth(-.4,-.06,t)*(1-smooth(.17,.52,t));
    pitcher.position.set(x,.25+drop,-18.44+z+drive);`);
  club('throwing[2] - 18.44','throwing[2]-18.44+drive+.29*smooth(-.078,0,t)*(1-smooth(.015,.18,t))');
  club('glove[2] - 18.44','glove[2]-18.44+drive');
  club('foot[2] - 18.44','foot[2]-18.44+drive*(i?1:smooth(-.04,.14,t))');
  club('0.344 * smooth(-0.04, 0.126, t)','0.53 * smooth(-0.085, 0.137, t)');
  club('trunk.rotation.set(follow, 0, 0.04)','trunk.rotation.set(follow, .23*smooth(-.38,-.17,t)-.23*smooth(-.17,.012,t), .08*Math.sin(yaw))');
  club('[0.13, -0.15, 0.45, -0.27]', '[0.13, -0.15, 0.72, -0.47]');
  club('[0.3, -0.12, 0.46, 0.19]', '[0.3, -0.12, 0.59, 0.12]');
  club('[-0.43, 0.18, 0.91, -0.26]', '[-0.43, 0.18, 1.05, -0.26]');
  club('[-0.2, 0.17, 0.422, 0.164]', '[-0.2, 0.17, 0.55, 0.164],[-.066,.15,.375,.5]');
  club('[-0.08, -0.31, 2.02, -0.42]', '[-0.08, -0.38, 1.87, -0.6],[-.028,-.25,2.02,-.38]');
  club('[0.13, 0.3, 1.03, 0.45]', '[.034,.16,1.51,.38],[0.13, 0.3, 1.03, 0.45]');
  club('defense(scene, POSITIONS);','defense(scene, POSITIONS.concat([[0,-18.2],[0,1.35]]));');
  club('      g.position.set(POSITIONS[i][0], 0, POSITIONS[i][1]);',`      g.userData.wind=g.userData.extension=g.userData.scoop=0;
      if(i>=7)g.position.set(0,-42,0);
      else g.position.set(POSITIONS[i][0], 0, POSITIONS[i][1]);`);
  club('    stationary=true;','    stationary=true;pitcher.visible=pitcherRig.group.visible=true;');
  club('    updateDefense,',`    updateDefense,
    shiftInfield(shift){
      if(!shift)return;
      stationary=false;
      for(const g of fielders.slice(0,4)){
        g.position.z=POSITIONS[g.userData.index][1]+4;
        animatePlayer(g,0);
      }
    },
    liveDefense(play,t){
      stationary=false;
      pitcher.visible=pitcherRig.group.visible=!!play.automatic||t<.28;
      moveFielders(play,t,fielders,animatePlayer);
    },`);
  club('for (const g of fielders) put','for (const g of fielders) if(g.position.y> -2)put');
  club('put(pitcher.position.x,','if(pitcher.visible)put(pitcher.position.x,');
  edit('homerun/kits.js','temp.rotation.set(catching && i === 1 ? -2.45 : -side * k * 0.85 - 0.24, 0, side * 0.19);',
    `const up=i?(g.userData.extension||0):(g.userData.wind||0);
        const normal=i&&g.userData.scoop?-.75:catching && i === 1 ? -2.45 : -side * k * 0.85 - 0.24;
        temp.rotation.set(normal*(1-up)+(i?-3.09:-2.73)*up,0,side*.19);`);
  span('homerun/game.js','      const pos = pitchPosition(pitch, progress);','      ball.visible = true;',`      const pos=pitchedFrame(pitch,clock-pitch.start,swingAim?.delta);
`);
  game('import {League}',`import {pitchedFrame} from '../next/homerun-impact/mound.js';
import {fieldPlay,ballAt,names} from '../next/homerun-impact/diamond-field.js';
import {League}`);
  game('  fx.swing(swingAim.strong);\n  sound(\'swing\', 1, -swingAim.hand * 0.47);',`  swingAim.delta=swingAt-pitch.start-pitch.duration;
  fx.swing(swingAim.strong);
  sound('swing', 1, -swingAim.hand * 0.47);`);
  game('swingAim=league.echoAt.aim;swingAt=league.echoAt.at;',`swingAim=league.echoAt.aim;swingAt=league.echoAt.at;
      swingAim.delta=swingAt-pitch.start-pitch.duration;`);
  game('  phase(\'windup\');',`  phase('windup');
  if(league.diamond)club.shiftInfield(league.fieldOptions.shift);`);
  game('  flight.defense = planDefense(flight);',`  flight.defense = planDefense(flight);
  flight.livePlay=fieldPlay(flight,league.fieldOptions);
  if(flight.livePlay?.foul){flight.foul=true;flight.livePlay=null}
  if(flight.livePlay&&!flight.livePlay.automatic)flight.defense.index=flight.livePlay.index;`);
  game('      f.foul = !crossing.fair;', '      f.foul ||= !crossing.fair;');
  game('  f.age += dt;\n  if (f.out)',`  f.age += dt;
  if(f.livePlay){
    const play=f.livePlay,t=f.age;
    f.pos.copy(ballAt(play,t));ball.position.copy(f.pos);
    if(!league.diamond&&t-f.replayPath.at(-1).t>=1/30&&f.replayPath.length<650)
      f.replayPath.push(snapshot(t,f.pos,fielders[f.defense.index]));
    if(play.wall&&t>=play.wall&&!f.wall){f.wall=true;sound('wall')}
    if(play.dome&&t>=play.dome&&!f.domeHit){
      f.domeHit=t;sound('wall');announce('天井に直撃！','落下地点に注目',f.rating,false,1.2);
    }
    if(!f.landed&&t>=play.t&&!f.collected){
      league.match.hide();f.collected=true;sound('mitt',.8);
      if(!play.automatic)write('hint',names[play.index]+(play.dive?' 飛び込み！':' 捕球')+
        (play.throws.length?' → '+play.throws.map(s=>['','一塁','二塁','三塁','本塁'][s.bag]).join(' → '):''));
    }
    if(t>=play.finish&&!f.landed){
      f.landed=true;f.landAge=t;f.distance=play.distance??Math.hypot(f.pos.x,f.pos.z);
      f.verdict=play.verdict;f.out=f.verdict.out;
      if(!f.out)total+=f.distance;
      settleShot(f,f.rating);hud();
      const race=play.throws.at(-1);
      if(Number.isFinite(race?.deadline)){
        write('hint',names[play.index]+(play.dive?' 飛び込み':'')+'　送球 '+race.at.toFixed(2)+'秒 / 走者 '+race.deadline.toFixed(2)+'秒');
      }
    }
    if(t>play.finish+.99)returnToBox();
    return;
  }
  if (f.out)`);
  game('    lens.chase(flight, dt, shake);',`    if(flight.livePlay)club.liveDefense(flight.livePlay,flight.age);
    lens.chase(flight, dt, shake);
    if(flight.livePlay&&flight.age>.18){
      const p=flight.pos,q=clamp((flight.age-.18)/.48,0,1),high=Math.max(0,p.y-2);
      const inside=clamp(p.x/18,-1,1),focus=flight.age>=flight.livePlay.t?.5:.27;
      camera.position.x+=q*(p.x-inside*8.4-camera.position.x);
      camera.position.y+=q*(7.8+high-camera.position.y);
      camera.position.z+=q*(p.z+12-5.5*Math.abs(inside)-camera.position.z);
      camera.lookAt(p.x,p.y+focus,p.z);camera.fov+=q*((camera.aspect<1?55:43)-camera.fov);
      camera.updateProjectionMatrix();
    }`);
  game('    const distance = flight.distance ?? Math.hypot(flight.pos.x, flight.pos.z);',`    const distance = flight.distance ?? (flight.livePlay&&flight.age>flight.livePlay.t?flight.livePlay.distance:null) ?? Math.hypot(flight.pos.x, flight.pos.z);`);
  game('    league.runners.update(clip.mask!=null,clip.mask,{age:stamp,...clip.run},true);',`    if(clip.field&&stamp>=0)league.runners.field(clip.field,stamp);
    else league.runners.update(clip.mask!=null,clip.mask,{age:stamp,...clip.run},true);`);
  game('function drawIndicators() {',`function drawIndicators() {
  if(league.diamond)return;`);
  game('  const index = shots % 10;', '  const index = league.diamond?shots:shots % 10;');
  game('  phase(\'flight\');',`  const shortResult=!league.active&&!!(flight.livePlay||flight.foul);
  if(!shortResult)phase('flight');
  league.match.field(flight);`);
  // Contest scores use the same interception and base race as a match.
  // Keep the follow-through on screen and skip all non-HR field playback.
  game("  $('target').hidden = true;\n  hud();",`  $('target').hidden = true;
  if(shortResult){
    const f=flight,play=f.livePlay;
    f.landed=true;
    f.distance=play?.distance??(play?Math.hypot(play.path.at(-1).x,play.path.at(-1).z):0);
    f.verdict=play?.verdict;f.out=!!f.verdict?.out;
    // Retain the existing on-demand review. No camera playback or live
    // defender updates are run in the contest itself.
    if(play){
      for(let tick=4;tick<=Math.ceil(play.finish*120);tick+=4){
        const time=tick/120;
        f.replayPath.push(snapshot(time,ballAt(play,time),fielders[f.defense.index]));
      }
    }
    if(!f.out&&!f.foul)total+=f.distance;
    settleShot(f,f.rating);
    returnToBox();
    if(shots<10||runMode==='practice')write('pitchLabel','次の打席へ');
  }
  hud();`);
  game("    !['replay', 'flight', 'returning'].includes(state) ||",`    !['replay', 'flight', 'returning'].includes(state) ||
    (!league.active&&state==='returning'&&!lastShot?.hr)||`);
  game('      waitTime = 2.2;', '      waitTime = !league.active&&!lastShot?.hr?1.12:2.2;');
  game('function returnToBox() {',`function returnToBox() {
  league.match.hide();`);
  game('if(league.battle&&league.echoAt','if(league.echoAt&&league.watch');
  game('if (!league.battle && flight?.hr', 'if (!league.diamond && !league.battle && flight?.hr');
  game('if (league.active ? league.finished : runMode !== \'practice\' && shots === 10)', 'if (league.active ? league.finished&&!league.battle : runMode !== \'practice\' && shots === 10)');
  game('league.desk.ready();','league.match.ready();');
  club('    16,\n  );','    22,\n  );');
  game('league.runners.update(league.session?.inning,league.session?.inning?.runners,flight);',`if(flight?.livePlay)league.runners.field(flight.livePlay,flight.age);
  else league.runners.update(league.session?.inning,league.session?.inning?.runners,flight);`);
  edit('homerun-impact.html','<h2>狙って、離して、飛ばす。</h2>',`<h2>野球の試合</h2>
      <p>CPU戦は1・3・9回から選びます。先攻は打撃から、後攻は投球から。3アウトで攻守交代、最終回で同点なら引き分けです。走塁と捕球は自動です。</p>
      <p>守備は球種、球速と打者から見たコースを選択。外枠はボール球です。4ボールで四球、3ストライクで三振。2ストライク後のファウルでは三振になりません。</p>
      <p>一塁に走者がいたら二塁送球で併殺を狙えます。満塁なら本塁送球で失点を防ぐ選択も。前進守備は送球が近くなる分、強い打球が抜けやすくなります。CPU戦では捕球前にボタンまたは数字キーで送球先を変更できます。</p>
      <p class="dmNetworkHelp">オンラインは2人で1回勝負。投手が配球と送球先を決めてから、打者がバットを振るか見送ります。両画面で結果が確定すると次の投球に進みます。</p>
      <h2>狙って、離して、飛ばす。</h2>`);
  edit('homerun-impact.html','<div id="nightPanel" hidden>',`<div id="dmThrowTo" hidden role="group" aria-label="送球先"></div>
      <div id="nightPanel" hidden>`);
  span('homerun-impact.html','            <button id="nightOpen" disabled>','<div class="bar"><strong>打席を選ぶ',`
            <div class="diamondTabs">
              <div class="dmContest"><b>ホームランコンテスト</b><span>10球・練習</span></div>
              <button id="diamondOpen" disabled><b>野球の試合　›</b><span>CPU・オンライン</span></button>
            </div>`);
  edit('homerun-impact.html','<div class="bar"><strong>打席を選ぶ','<div class="bar"><strong>打席の設定');
  edit('homerun-impact.html','<button id="train" hidden>',`<button id="dmStyle" hidden type="button" aria-keyshortcuts="KeyX"></button>
        <button id="train" hidden>`);
  edit('homerun-impact.html','守備は球種、球速と打者から見たコースを選択。外枠はボール球です。','守備は投手側から狙います。球種と球速を選び、タッチまたは矢印でコースを決めます。投球開始を長押しし、輪が重なる瞬間に離します。2回タップやスペース2回でも投げられます。早いと高め、遅いと低めに外れ、球速も落ちます。');
  edit('homerun-impact.html','フィールドのどこでもドラッグすると、指の移動量に合わせて紫のバット型カーソルと白い二重丸が動きます。バットの大きさは能力ランクで変わらず、白い円と内側の真芯だけがミートランクで変わります。','スマホでは画面の下側でもドラッグしてミートカーソルを動かせます。PCではゾーンにマウスを合わせてクリック。内側の円がバットの芯です。打席の切替ボタンかXキーでミートと強振を切り替えられます。');
  game('function pause() {',`function pause() {
  league.match.pad?.cancel();`);
  game('function dialog(node) {',`function dialog(node) {
  league.match.pad?.cancel();`);
  game('function styleUI() {',`function styleUI() {
  const strong=style==='strong',mode=$('dmStyle');
  mode.textContent=strong?'強振':'ミート';mode.setAttribute('aria-pressed',strong);
  mode.setAttribute('aria-label',strong?'強振中。ミートに変更':'ミート中。強振に変更');`);
  game('function move(e) {',`function pointBat(e){
  if(e.pointerType!=='mouse'||!ready()||$('zone').hidden)return false;
  const rect=$('zone').getBoundingClientRect();
  if(!rect.width||!rect.height)return false;
  const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
  aim.x=clamp((x-.5)*.9,-.85,.85);aim.y=clamp(1.55-y*1.05,.25,1.95);
  return true;
}
function move(e) {
  if(pointBat(e))return;`);
  game('  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };',`  pointBat(e);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };`);
  game('  if (e.code === \'Space\' && state === \'replay\') {',`  if(e.code==='KeyX'&&!e.repeat&&ready()){
    e.preventDefault();$('dmStyle').click();return;
  }
  if (e.code === 'Space' && state === 'replay') {`);
  game('  const visible = [\'waiting\', \'pitch\', \'windup\'].includes(state);',`  const visible = ['waiting', 'pitch', 'windup'].includes(state);
  $('dmStyle').hidden=!visible||league.watch||league.pending||swingAt!==null;`);
  game('styleUI();\nmode();',`$('dmStyle').onclick=()=>{
    if(!ready())return;
    style=style==='strong'?'contact':'strong';styleUI();sound('tick',.4);
    input.focus({preventScroll:true});
  };
  styleUI();
mode();`);
  game('  const menu = state === \'menu\';',`  const menu = state === 'menu';
  if(league.match.wasPitching&&!['windup','pitch','waiting'].includes(state)){
    lens.batting();league.match.wasPitching=false;
  }`);
  game("  write('hint', 'ドラッグで狙い、輪が重なるときに離そう');", `  write('hint',matchMedia('(pointer:fine)').matches?'マウスで狙ってクリック　Xで強振切替':'ドラッグで狙い、輪が重なるときに離そう');`);
  game("league.watch?'相手の打撃を再生'", "league.watch?'投球モーション'");
  game('  club.update(showHitter, menu);',`  club.update(showHitter, menu);
  if(!menu){
    const fromMound=league.match.viewpoint(camera,width,height,state);
    if(!fromMound&&league.match.wasPitching)lens.batting();
    league.match.wasPitching=fromMound;
  }
  const catchTarget=state==='waiting'?league.match.call:pitch;
  const receive=state==='pitch'?clamp((clock-pitch.start-pitch.duration+.05)/.17,0,1):0;
  club.receiving(league.match.wasPitching,catchTarget,receive);`);
  game("league.watch?'投手視点・打撃を再現中'", "league.watch?league.match.release||'投球を再現中'");
  playerDetail(edit);
  game("  if (menu) { lens.closeup();", "  if (menu) { league.match.wasPitching=false;lens.closeup();");
}
