import { compass } from './compass.js?v=20261223garden';
import { duration, debugRadar, best } from './settings.js?v=20261223garden';
import { levels, dashDuration, dashCooldown } from './layout.js?v=20261223garden';
import { HZ } from './simulation.js?v=20261223garden';
const $ = (s) => document.querySelector(s);
const text = (el, next) => {
  if (el.textContent !== next) el.textContent = next;
};

export function interfaceForGarden() {
  const chart = compass($('#mapview'));
  const slots = $('#seals'),
    message = $('#message'),
    hint = $('#hint'),
    timer = $('#timer'),
    objective = $('#objective');
  const run = $('#run'),
    runText = $('#run span'),
    detect = $('#detect'),
    detectText = $('#detect span'),
    door = $('#use');
  let noticeUntil = 0,
    sealTimes = [],
    fill = -1;
  function say(g, words, sec = 2.55) {
    text(message, words);
    noticeUntil = g.clock + sec;
  }
  function begin(g) {
    slots.replaceChildren(...g.switches.map(() => document.createElement('i')));
    sealTimes = [];
    fill = -1;
    say(g, '水色の◆で探知器を入手', 3);
    update(g);
  }
  function event(kind, game) {
    switch (kind) {
      case 'seal':
        sealTimes.push(game.clock + 0.41);
        say(
          game,
          game.unlocked
            ? '封印が解けた。水色の弧を頼りに北の鉄門へ'
            : '欠片を回収　残り ' + (game.switches.length - game.found) + ' 個',
        );
        return slots.children[game.found - 1];
      case 'picked':
        say(game, '探知器入手　30秒×1回');
        break;
      case 'scan':
        say(game, '赤い点はコンパス内の石像');
        break;
      case 'spent':
        say(game, '探知終了', 1.6);
        break;
      case 'locked':
        say(game, '欠片をすべて集めて封印を解こう');
        break;
      case 'warning':
        text(message, '');
        break;
    }
  }
  function update(g) {
    chart(g, debugRadar());
    const { clock, tick, fast, near, warned, detector, unlocked } = g;
    text(timer, duration(clock));
    text(objective, unlocked ? '北の鉄門へ' : '封印の欠片　' + g.found + ' / ' + g.switches.length);
    for (let j = 0; j < sealTimes.length; j++)
      if (clock >= sealTimes[j] && !slots.children[j].classList.contains('got'))
        slots.children[j].classList.add('got');
    document.body.classList.toggle('opened', unlocked);
    document.body.classList.toggle('warning-on', warned);
    document.body.classList.toggle('sprinting', fast);
    if (clock >= noticeUntil) text(message, '');
    text(
      hint,
      warned
        ? '針が出る！　赤い床から離れて'
        : near
          ? '鉄門の封印　残り ' + (g.switches.length - g.found) + ' 個'
          : '',
    );
    const active = detector.status === 'active',
      ready = detector.status === 'ready';
    if (detect.hidden === (active || ready)) detect.hidden = !(active || ready);
    if (detect.disabled !== active) detect.disabled = active;
    text(detectText, active ? Math.ceil((detector.expires - tick) / HZ) + '秒' : '探知');
    if (door.hidden === near) door.hidden = !near;
    const charging = tick < g.dashReady;
    if (run.disabled !== charging) run.disabled = charging;
    const secs = Math.ceil(((fast ? g.dashEnds : g.dashReady) - tick) / HZ);
    text(runText, fast ? '加速 ' + secs + '秒' : charging ? 'あと' + secs + '秒' : 'ダッシュ');
    const angle = fast
      ? (g.dashEnds - tick) / (HZ * dashDuration)
      : charging
        ? 1 - (g.dashReady - tick) / (HZ * dashCooldown)
        : 1;
    const degrees = Math.round(angle * 360);
    if (degrees !== fill) {
      run.style.setProperty('--fill', degrees + 'deg');
      fill = degrees;
    }
  }
  return {
    begin,
    event,
    update,
    clear() {
      document.body.classList.remove('opened', 'sprinting', 'warning-on');
      slots.replaceChildren();
    },
  };
}

export function panels({ start, home, resume, options }) {
  const panel = $('#panel'),
    copy = $('#copy'),
    confirm = $('#confirm'),
    back = $('#back'),
    adjust = $('#adjust');
  function close() {
    window.asobiShare?.remove(copy);
    if (panel.open) panel.close();
  }
  function show(mode, game, pb = false) {
    close();
    const guide = mode === 'guide',
      paused = mode === 'paused',
      win = mode === 'escape',
      spikes = mode === 'spikes';
    const title = guide
      ? '操作ガイド'
      : paused
        ? '一時停止'
        : win
          ? '脱出成功'
          : spikes
            ? '床の針に倒れた'
            : '石像に捕まった';
    text($('#panelTitle'), title);
    text($('#panel .kicker'), guide ? 'FIELD GUIDE' : paused ? 'PAUSE' : win ? 'ESCAPED' : 'EXPLORATION ENDED');
    $('#panel .insignia use').setAttribute(
      'href',
      guide ? '#i-guide' : paused ? '#i-pause' : win ? '#i-gate' : spikes ? '#i-warn' : '#i-eye',
    );
    $('.guide-content').hidden = !guide;
    $('.report').hidden = guide;
    $('#record').hidden = true;
    if (!guide) {
      const pieces = game.found + ' / ' + game.switches.length;
      text($('#levelLabel'), levels[game.level].name);
      text($('#totalLabel'), pieces);
      text($('#timeLabel'), duration(game.clock));
      if (win && best(game.level) !== null) {
        $('#record').hidden = false;
        text($('#record'), (pb ? 'この端末の最速を更新　' : 'この端末の最速　') + duration(best(game.level)));
      }
      if (!paused)
        window.asobiShare?.mount(copy, 'sector-01', [
          win ? '脱出成功' : '探索終了',
          levels[game.level].name,
          '回収 ' + pieces,
          '探索時間 ' + Math.floor(game.clock) + ' 秒',
        ]);
    }
    const hint = guide
      ? ''
      : paused
        ? game.unlocked
          ? '水色の弧に沿って北の鉄門へ。'
          : '黄色の弧は一番近い欠片の方向を示します。'
        : win
          ? '封印の欠片をすべて集め、庭園の鉄門を抜けた。'
          : spikes
            ? '赤く光る床は針が出る合図。いったん離れ、針が沈んでから渡ろう。'
            : '石を擦る足音が近づいたら振り返ろう。石像は視界の中では動けない。';
    text(copy, hint);
    text(confirm, guide ? '閉じる' : paused ? '探索を再開' : 'もう一度挑戦');
    back.hidden = guide;
    adjust.hidden = !paused;
    confirm.onclick = () => {
      close();
      if (!guide) (paused ? resume : start)();
    };
    adjust.onclick = () => options(true);
    back.onclick = () => {
      close();
      home();
    };
    panel.oncancel = (e) => {
      e.preventDefault();
      if (guide || paused) confirm.click();
      else back.click();
    };
    panel.showModal();
    panel.scrollTop = 0;
    confirm.focus({ preventScroll: true });
  }
  $('#settings').onclick = () => options(false);
  $('#guide').onclick = () => show('guide');
  return { show, close };
}
