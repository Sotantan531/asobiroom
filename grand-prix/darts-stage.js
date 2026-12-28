'use strict';
// The original one-visit controller runs COUNT-UP with a single player,
// never its normal career, ranking or online clients. Keep its release,
// parabola, segment tests, effects and replay of landed darts unchanged.
document.body.dataset.drill = 'checkout';
// Replay is silent and never needs to fetch/decode the effects bank.
if (AsobiGrandPrix.replay) kit.volume = 0;
const guidePractice = (() => {
  const releases = [], clips = [];
  function replay({clip,rate,landed}) {
    // Keep the renderer and the real parabola, but remove all scoring,
    // progression and user input. Slow only the flight clock.
    const step = stepFlight;
    stepFlight = (canvas,now) => step(canvas,flight.began+(now-flight.began)*rate);
    play = (x,y) => {
      const result = hit(x,y);
      presentHit(x,y,result);
      if (motionOK() && stuck.length) reviewAt = arenaClock.performance.now()+350;
      landed(result);
    };
    AsobiGrandPrix.ready(()=>{
      over = true;
      stuck = clip.pins.map(pin=>({...pin,mesh:playerMesh}));
      paintPins();
      launch(clip.start,clip.velocity,clip.seconds,false);
    });
  }
  function configure() {
    rules = {entry:'cu',opponent:'solo',out:'open',bull:'fat',bonus:[0,0]};
    kit.weight = 20;
    if (AsobiGrandPrix.replay) return replay(AsobiGrandPrix.replay);
    const throwDart = swipeFlight;
    swipeFlight = (start,vx,vy) => {
      releases.push([start[0],start[1],vx,vy]);
      throwDart(start,vx,vy);
      AsobiGrandPrix.cast?.('dart',releases.length-1,releases.at(-1));
      const {velocity,seconds,last} = flight;
      const {label,v:score} = hit(last.pos[0],last.pos[1]);
      clips.push({start,velocity,seconds,label,score,index:releases.length,
        pins:stuck.map(({x,y,dir,roll})=>({x,y,dir,roll}))});
    };
    const renderMatch = render;
    render = () => {
      renderMatch();
      $('mode').textContent = 'COUNT-UP';
      $('round').textContent = 'GP · 3投';
      $('scores').querySelector('small').textContent = '合計点';
      $('scores').querySelector('b').textContent = 'あなた';
      if (!darts.length) $('flash').textContent = 'ブル50点 ・ トリプル20で60点';
    };
    $('logOpen').onclick = () => dialog('投球記録',
      log.length ? log.map(logLine).join('') : '<p>最初の1投を投げてみよう。</p>');
    AsobiGrandPrix.ready(() => {
      rig().focus({preventScroll:true});
      unlockSound();
      arcadeCue('start');
    });
  }
  function dialog(title,content) {
    show('<h2>'+title+'</h2>'+content+'<div class="buttons"><button class="primary" id="continueGP">投球に戻る</button></div>');
    $('continueGP').onclick = () => {
      closeModal();
      rig().focus({preventScroll:true});
    };
  }
  function help() {
    dialog('3投で高得点を狙おう',
      '<p>盤の下半分から、狙う方向へ短くスワイプまたはドラッグ。離す位置と直前の速さで着弾点が決まります。遅すぎると投球せず、残り本数は減りません。</p>'+
      '<p>PCは矢印で位置を調整、Shiftと矢印で微調整。Spaceを押し続けて強さを決め、離して投球します。</p>'+
      '<p>中央は内外とも50点。外の細い輪は2倍、内の細い輪は3倍です。20のトリプル3本で最高180点。全員20 gのダーツで競います。</p>');
  }
  function finish() {
    if (over || darts.length!==3 || releases.length!==3) return;
    over = true;
    clearWait();
    stopAudio();
    AsobiGrandPrix.finish(scores[0],releases,clips);
  }
  return {configure,help,finish};
})();
