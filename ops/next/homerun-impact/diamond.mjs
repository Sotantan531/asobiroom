// Adapt the DEV game at verified anchors without modifying the public game.
import {presentation} from './presentation.mjs';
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
  club('const clamp =',`import {train} from '../next/homerun-impact/motion.js';
import {moveFielders} from '../next/homerun-impact/diamond-field.js';
const clamp =`);
  span('homerun/club.js','  function worldAt','  // Contact patches',
    `  const {updatePitcher,updateBatter}=train({V,bat,ball,pitcher,pitcherRig,pitcherGlove,batter,
    hitterRig,poseArm,poseLeg,axisY,fx,trailGrip,trailHead,SWEET_OFFSET});
`);
  span('homerun/game.js','    const load = menu','  }\n  club.update(showHitter, menu);',
    `    const until=pitch&&['windup','pitch','flight','returning'].includes(state)?pitch.start+pitch.duration-clock:null;
    const idle=until==null&&!options.gentle&&!menu?Math.sin(3.8*clock):0;
    club.updateBatter(spot,elapsed,spot.hand??hand(),menu,until,idle);
`);
  club('defense(scene, POSITIONS);','defense(scene, POSITIONS.concat([[0,-18.2],[0,1.35]]));');
  club('      g.position.set(POSITIONS[i][0], 0, POSITIONS[i][1]);',`      g.userData.wind=g.userData.follow=g.userData.extension=g.userData.scoop=0;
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
  game('      if (crossing.fair) {','      if (crossing.fair&&!f.foul) {');
  game('      f.foul = !crossing.fair;', '      f.foul ||= !crossing.fair;');
  game('  f.age += dt;\n  if (f.out)',`  f.age += dt;
  if(f.livePlay){
    const play=f.livePlay,contest=!league.active,end=contest?play.t:play.finish;
    const t=contest?Math.min(f.age,end):f.age;
    if(league.diamond)league.match.track(play,t);
    f.pos.copy(ballAt(play,t));ball.position.copy(f.pos);
    if(league.diamond&&!play.automatic){
      // Once caught, the ball is inside a glove until the next release.
      ball.visible=t<play.t||play.throws.some(s=>!s.carry&&t>=s.release&&t<s.at);
    }
    if(!league.diamond&&t-f.replayPath.at(-1).t>=1/30&&f.replayPath.length<650)
      f.replayPath.push(snapshot(t,f.pos,fielders[f.defense.index]));
    if(play.wall&&t>=play.wall&&!f.wall){f.wall=true;sound('wall')}
    if(play.dome&&t>=play.dome&&!f.domeHit){
      f.domeHit=t;sound('wall');announce('天井に直撃！','落下地点に注目',f.rating,false,1.2);
    }
    if(!f.landed&&t>=play.t&&!f.collected){
      league.match.hide();f.collected=true;sound('mitt',.8);
      if(!contest&&!play.automatic)write('hint',names[play.index]+(play.dive?' 飛び込み！':' 捕球')+
        (play.throws.length?' → '+play.throws.map(s=>['中継','一塁','二塁','三塁','本塁'][s.bag]).join(' → '):''));
    }
    if(t>=end&&!f.landed){
      f.landed=true;f.landAge=t;f.distance=play.distance??Math.hypot(f.pos.x,f.pos.z);
      f.verdict=play.verdict;f.out=f.verdict.out;
      if(!f.out)total+=f.distance;
      settleShot(f,f.rating);hud();
      const race=play.throws.at(-1);
      if(!contest&&play.split){
        const moves=play.runs.filter(r=>r.n&&r.end-r.n>=2).map(r=>
          ['','一','二','三'][r.n]+'走 → '+(r.out?'本塁アウト':r.end===4?'生還':'三塁'));
        if(moves.length)write('hint',moves.join('　'));
        else write('hint',league.match.splitText(play));
      }else if(play.split)write('hint',league.match.splitText(play));
      else if(!contest&&Number.isFinite(race?.deadline)){
        write('hint',names[play.index]+(play.dive?' 飛び込み':'')+'　送球 '+(race.at+(race.tag||0)).toFixed(2)+'秒 / 走者 '+race.deadline.toFixed(2)+'秒');
      }
    }
    if(f.age>(contest?end+.44:play.showUntil??end+.99))returnToBox();
    return;
  }
  if (f.out)`);
  game('      const p = track ? screen(ball.position.x, ball.position.y, ball.position.z) : null;',
    '      const p = track && ball.visible ? screen(ball.position.x, ball.position.y, ball.position.z) : null;');
  game("      const active = Boolean(flight && !flight.landed)", "      const active = Boolean(flight && !flight.landed && ball.visible)");
  game('    lens.chase(flight, dt, shake);',`    if(flight.livePlay)club.liveDefense(flight.livePlay,league.active?flight.age:Math.min(flight.age,flight.livePlay.t));
    lens.chase(flight, dt, shake);
    // Pick up wide drives before they leave the narrower portrait frustum.
    if(flight.age<=.18||!flight.livePlay){
      const p=flight.pos,u=clamp(flight.age/.18,0,1),k=u*u*(3-2*u);
      camera.lookAt(k*p.x,1+(p.y-1)*k,-13+(p.z+13)*k);
    }
    if(flight.livePlay&&flight.age>.18){
      const p=flight.pos,q=clamp((flight.age-.18)/.48,0,1),high=Math.max(0,p.y-2);
      const inside=clamp(p.x/18,-1,1),focus=flight.age>=flight.livePlay.t?.5:.27;
      camera.position.x+=q*(p.x-inside*8.4-camera.position.x);
      camera.position.y+=q*(7.8+high-camera.position.y);
      camera.position.z+=q*(p.z+12-5.5*Math.abs(inside)-camera.position.z);
      camera.lookAt(p.x,p.y+focus,p.z);camera.fov+=q*((camera.aspect<1?55:43)-camera.fov);
      camera.updateProjectionMatrix();
      if(league.diamond)league.match.firstBase(camera,flight);
    }`);
  game('    const distance = flight.distance ?? Math.hypot(flight.pos.x, flight.pos.z);',`    const distance = flight.distance ?? (flight.livePlay&&flight.age>=(flight.livePlay.ground?.t??flight.livePlay.t)?flight.livePlay.distance:null) ?? Math.hypot(flight.pos.x, flight.pos.z);`);
  game('    league.runners.update(clip.mask!=null,clip.mask,{age:stamp,...clip.run},true);',`    if(clip.field&&stamp>=0)league.runners.field(clip.field,stamp);
    else league.runners.update(clip.mask!=null,clip.mask,{age:stamp,...clip.run},true);`);
  game('function drawIndicators() {',`function drawIndicators() {
  if(league.diamond)return;`);
  game('  const index = shots % 10;', '  const index = league.diamond?shots:shots % 10;');
  // Every contact gets a tracking shot, including fouls. The field
  // simulation still decides the race even if we cut away at the catch.
  game("  phase('flight');",`  phase('flight');
  league.match.field(flight);`);
  game("    clean,\n    0.95,", "    clean,\n    .42,");
  game('      waitTime = 2.2;', '      waitTime = !league.active&&!lastShot?.hr?1.12:2.2;');
  game("  write('hint', lastShot ? advice(lastShot) : '照準を調整できます');",
    "  if(!keepRace)write('hint', lastShot ? advice(lastShot) : '照準を調整できます');");
  game('function returnToBox() {',`function returnToBox() {
  const keepRace=!!flight?.livePlay?.split;
  league.match.hide();`);
  game('if(league.battle&&league.echoAt','if(league.echoAt&&league.watch');
  game('if (!league.battle && flight?.hr', 'if (!league.diamond && !league.battle && flight?.hr');
  game('if (league.active ? league.finished : runMode !== \'practice\' && shots === 10)', 'if (league.active ? league.finished&&!league.battle : runMode !== \'practice\' && shots === 10)');
  game('league.desk.ready();','league.match.ready();');
  club('    16,\n  );','    22,\n  );');
  game('league.runners.update(league.session?.inning,league.session?.inning?.runners,flight);',`if(league.active&&flight?.livePlay)league.runners.field(flight.livePlay,flight.age);
  else league.runners.update(league.session?.inning,league.session?.inning?.runners,flight);`);
  edit('homerun-impact.html','<h2>狙って、離して、飛ばす。</h2>',`<h2>野球の試合</h2>
      <p>CPU戦は1・3・9回から選びます。先攻は打撃から、後攻は投球から。3アウトで攻守交代、最終回で同点なら引き分けです。走塁と捕球は自動です。</p>
      <p>守備は球種、球速と打者から見たコースを選択。外枠はボール球です。4ボールで四球、3ストライクで三振。2ストライク後のファウルでは三振になりません。</p>
      <p>打者は水色、塁上の走者は黄色の点です。外野の捕球位置や中継の時間に応じて、単打でも一塁から三塁、二塁から本塁を狙います。2アウトでは打った瞬間にスタートします。</p>
      <p>一塁に走者がいたら二塁送球で併殺を狙えます。満塁なら本塁送球で失点を防ぐ選択も。前進守備は送球が近くなる分、強い打球が抜けやすくなります。CPU戦では捕球前にボタンまたは数字キーで送球先を変更できます。指定した塁に走者が向かわない場合、送球先は自動で決まります。</p>
      <p class="dmNetworkHelp">オンラインは2人で1回勝負。投手が配球と送球先を決めてから、打者がバットを振るか見送ります。両画面で結果が確定すると次の投球に進みます。</p>
      <h2>狙って、離して、飛ばす。</h2>`);
  edit('homerun-impact.html','<div id="nightPanel" hidden>',`<div id="dmLocation" hidden aria-hidden="true">
        <svg>
          <line stroke="#fff" stroke-dasharray="3 3" stroke-width="2"/>
          <circle r="12" stroke="#fff" stroke-width="2" fill="#0b294355"/>
          <circle r="5" fill="#ffce49" stroke="#39230a" stroke-width="1.5"/>
        </svg>
      </div>
      <div id="dmBases" hidden aria-hidden="true">
        <svg viewBox="0 0 100 100">
          <path d="M50 13L87 50L50 87L13 50Z" fill="#205048" stroke="#e1e9ef" stroke-width="2"/>
          <path fill="#fff" d="M44 13l6 -6 6 6-6 6zM81 50l6 -6 6 6-6 6zM7 50l6 -6 6 6-6 6zM44 82h12v6l-6 5-6-5z"/>
          <g stroke="#071e3a" stroke-width="2" fill="#ffcf48">
            <circle r="7" fill="#62e4ff"/><circle r="7"/><circle r="7"/><circle r="7"/>
          </g>
        </svg>
      </div>
      <div id="dmThrowTo" hidden role="group" aria-label="送球先"></div>
      <div id="nightPanel" hidden>`);
  span('homerun-impact.html','            <button id="nightOpen" disabled>','<div class="bar"><strong>打席を選ぶ',`
            <div class="diamondTabs">
              <div class="dmContest"><b>ホームランコンテスト</b><span>10球・練習</span></div>
              <button id="diamondOpen" disabled><b>野球の試合　›</b><span>CPU・オンライン</span></button>
            </div>`);
  edit('homerun-impact.html','<div class="bar"><strong>打席を選ぶ','<div class="bar"><strong>打席の設定');
  edit('homerun-impact.html','<button id="train" hidden>',`<button id="dmStyle" hidden type="button" aria-keyshortcuts="KeyX"></button>
        <button id="train" hidden>`);
  edit('homerun-impact.html','守備は球種、球速と打者から見たコースを選択。外枠はボール球です。','球種と球速を選び、投手側からドラッグで狙います。指を離すと水色の輪が縮みます。白い輪に重なった瞬間にもう一度タップかクリック。押さずにいると遅れて自動で投げます。早いと高め、遅いと低めに外れ、差が大きいほど横にもそれて球速が落ちます。投球時は白い輪が狙い、黄色の点が実際のコースです。キーボードは1〜7で球種、矢印でコース、スペースで開始とリリース。');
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
  // Keep a single measured footprint for side seating, foul ground,
  // collision and the team boxes. Do not render the old intersecting banks.
  const park='homerun/park.js',gallery='homerun/gallery.js';
  edit(park,"import {backstop,seesBack} from '../next/homerun-impact/grandstand.js';",
    "import {along,infieldBowl} from '../next/homerun-impact/stadium.js';");
  span(park,'  // Short-cut grass','  strip(\n    turf,',
    `  for(const side of [-1,1]){
    const pole=side<0?dim.left:dim.right;
    polygon([[0,0],along(side,0,18.3),along(side,40,18.3),along(side,pole,0)],turf,-.009);
  }
  const apron=add(new T.CircleGeometry(18.3,48,Math.PI*1.25,Math.PI*.5),turf,0,-.012,0);
  apron.rotation.x=-Math.PI/2;
  const plateDirt=add(new T.CircleGeometry(3.96,64),soil,0,.031,0);
  plateDirt.rotation.x=-Math.PI/2;
`);
  span(park,'  const infield = [[0, 3]];', '  polygon(infield, soil, 0.018);',
    `  const infield=[[0,0]],radius=28.96;
  const arc=A+Math.asin(18.44*Math.sin(A)/radius);
  for(let i=0;i<=64;i++){
    const a=arc*(2*i/64-1);
    infield.push([Math.sin(a)*radius,-18.44-Math.cos(a)*radius]);
  }
`);
  edit(park,'      [0, -2],','      [0, -3.94],');
  edit(park,'    0.023,','    0.028,');
  edit(park,'    const cut = add(new T.CircleGeometry(2, 28), soil, x, 0.028, z);',
    '    const cut = add(new T.CircleGeometry(2, 28), soil, x, .031, z);');
  span(park,'  for (const side of [-1, 1]) {\n    const frame = new T.Group();','  function sign(text,','');
  edit(park,'  let behind;',`  const showInfield=infieldBowl(T,Batch,G,v,dim,stadiumCollision,sign,paint);`);
  span(park,'      if(!behind&&seesBack(camera))','      decor.update(camera, age);',`      const near=Math.min(2,Math.max(.16,camera.position.y*.074));
      if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
      showInfield(camera);\n`);
  span(gallery,'  // Side stands sit on the original','  metal.space();','');
  span(gallery,'      // The side grandstands sit','    },\n  };','');
  edit('homerun-impact.html','            <option value="upper">俯瞰</option>',
    '            <option value="upper">俯瞰</option>\n            <option value="infield">内野全景</option>\n            <option value="bench">ベンチ</option>');
  playerDetail(edit,span);
  presentation(edit);
  game("  if (menu) { lens.closeup();", "  if (menu) { league.match.wasPitching=false;lens.closeup();");
}
