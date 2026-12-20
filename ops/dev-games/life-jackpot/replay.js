import { span, stepSeconds } from './song.js';
// Read-only playback. Every screen derives from the recorded values, never a new roll.
import { JOBS, EDU, labels, colors, rankFor } from './catalog.js';
import { total, maxIndex, number, stageIcons } from './story.js';
import { tagline } from './card.js';
import { vignette, profession } from './stars.js';
import { iconElement, symbols, glint, bloom } from './paint.js';

const $ = (id) => document.getElementById(id);
const show = (el, text) => {
  el.textContent = text;
  el.hidden = !text;
};
function chapters(row) {
  const s = [0, 0, 0, 0, 0, 0];
  const best = maxIndex(row.log.map((v) => total(v.v)));
  const scenes = row.log.map((e, i) => {
    const gained = total(e.v),
      who = maxIndex(e.v),
      key = labels[who];
    const ranks = [];
    e.v.forEach((v, j) => {
      const before = rankFor(s[j]);
      s[j] += v;
      if (before !== rankFor(s[j])) ranks.push(labels[j] + ' ' + rankFor(s[j]));
    });
    let award = '',
      result = '',
      triumph = false;
    if (e.exam) {
      const { pass, line, total } = e.exam;
      triumph = pass;
      award = e.exam.title;
      result = (pass ? '合格' : '不合格') + '　' + total + '点　／　合格ライン ' + line + '点';
    } else if (e.battle) {
      const { win, base, bonus, target } = e.battle;
      triumph = win;
      award = e.battle.title;
      result = (win ? '勝利' : '惜敗') + '　' + (base + bonus) + '点　／　突破ライン ' + target + '点';
    } else if (i === best) {
      award = 'いちばん成長した日';
      result = key + 'が一気に +' + e.v[who];
      triumph = true;
    } else if (ranks.length) {
      award = 'ランクアップ';
      result = ranks.length > 3 ? ranks.length + ' つの能力が昇格' : ranks.join('　');
    }
    if (!award) {
      award = key + 'が伸びた日';
      result = key + ' +' + e.v[who] + '　・　ランク ' + rankFor(s[who]);
    }
    return {
      step: i,
      stamp: e.age + '歳',
      title: e.stage,
      value: e.value,
      story: e.story,
      at: e.route || '累計 ' + total(s),
      award,
      result,
      triumph,
      stat: s.slice(),
      gains: e.v,
      score: gained,
      who,
      tag: e.freeze ? '全能力フリーズ' : e.fever ? 'FEVER' : i === best ? 'BEST SPIN' : null,
      type: e.freeze ? 'freeze' : e.fever ? 'hot' : triumph ? 'win' : 'day',
      exam: !!e.exam,
      duration: 1000 * span(e) * stepSeconds,
    };
  });
  const job = JOBS[row.jobId - 1];
  scenes.push({
    step: 12,
    stamp: row.log.at(-1).age + '歳',
    title: '就職',
    job,
    value: job.name,
    story: job.comment,
    at: row.school || EDU[row.edu],
    award: tagline(row),
    result:
      '大会 ' +
      row.log.filter((e) => e.battle?.win).length +
      '勝　・　FEVER ' +
      row.log.filter((e) => e.fever).length +
      '回',
    type: 'job',
    tag: 'No.' + number(job.id) + '  ' + job.rarity,
    triumph: true,
    who: maxIndex(s),
    stat: s,
    score: total(s),
    duration: 0,
  });
  return scenes;
}
function paint(canvas, scene) {
  canvas.width = 780;
  canvas.height = 452;
  const c = canvas.getContext('2d');
  if (!scene.job)
    return vignette(canvas, scene.step, scene.triumph && !scene.exam ? 'cup' : stageIcons[scene.step], scene.exam);
  bloom(c, 390, 228, 278, '#ffdfa2', 0.9);
  for (let i = 1; i < 14; i++) {
    const t = (i * Math.PI) / 7;
    glint(c, 390 + Math.sin(t) * 274, 226 + Math.cos(t) * 169, i % 2 ? 18 : 9, i % 2 ? '#fff6c8' : '#ffde57');
  }
  profession(c, scene.job, 390, 227, 452);
}
export function memories({ clock, city, marquee, fx, audio, reduced, closeDialog, phase, restoreSong }) {
  const panel = $('memories'),
    range = $('memoryAge'),
    toggle = $('memoryPlay'),
    back = $('memoryBack');
  let steps = [],
    cursor = 0,
    due = 0,
    remaining = 0,
    alarm = 0,
    playing = false,
    returnTo = null,
    focus = null;
  const bars = labels.map((name, i) => {
    const row = document.createElement('div');
    row.style.setProperty('--trait', colors[i]);
    const text = document.createElement('span'),
      sum = document.createElement('b'),
      add = document.createElement('em'),
      meter = document.createElement('i');
    text.append(iconElement(symbols[i]), name);
    row.append(text, sum, add, meter);
    $('memoryStats').append(row);
    return { row, sum, add, meter };
  });
  function playUI() {
    const end = cursor === 12;
    panel.dataset.autoplay = String(playing);
    toggle.textContent = end ? '最初から' : playing ? '一時停止' : '再生';
    toggle.prepend(iconElement(end ? 'replay' : playing ? 'hold' : 'watch'));
    $('earlier').disabled = cursor === 0;
    $('later').disabled = end;
  }
  function cancel() {
    clock.clearTimeout(alarm);
    alarm = 0;
  }
  function schedule() {
    cancel();
    if (!playing || cursor === 12) return;
    remaining = audio.untilScene(cursor + 1, remaining);
    due = clock.performance.now() + remaining;
    alarm = clock.setTimeout(() => render(cursor + 1, true), remaining);
  }
  function render(i, auto = false) {
    if (panel.hidden || !steps[i]) return;
    cursor = i;
    const scene = steps[i];
    playing = auto && i < 12;
    remaining = scene.duration;
    audio.seek(i, 0, !auto, i !== 0 && auto);
    range.value = String(i);
    range.setAttribute('aria-valuetext', scene.stamp + ' ' + scene.title);
    range.style.setProperty('--pct', (i * 100) / 12 + '%');
    $('memoryCount').textContent = i === 12 ? 'FINALE' : String(i + 1).padStart(2, '0') + ' / 12';
    $('memoryStage').textContent = scene.stamp + '　' + scene.title;
    $('memoryTitle').textContent = scene.value;
    $('memoryLine').textContent = scene.story || scene.title;
    $('memoryScore').textContent = (scene.job ? '総合 ' : '合計 +') + scene.score;
    show($('memoryChoice'), scene.at);
    show($('memoryPrize'), scene.award);
    show($('memoryNote'), scene.result);
    show($('memoryFlash'), scene.tag);
    panel.dataset.kind = scene.type;
    panel.dataset.won = String(scene.triumph);
    bars.forEach(({ row, sum, meter, add }, j) => {
      sum.textContent = scene.stat[j];
      add.textContent = scene.gains ? '+' + scene.gains[j] : rankFor(scene.stat[j]);
      row.dataset.best = String(scene.who === j);
      meter.style.setProperty('--growth', Math.min(1, scene.stat[j] / Math.max(120, ...scene.stat)));
    });
    city(scene.step);
    const canvas = $('memoryStar');
    paint(canvas, scene);
    canvas.getAnimations?.().forEach((a) => a.cancel());
    if (!reduced && auto) {
      canvas.animate?.(
        [
          { opacity: 0.2, transform: 'translateY(7%) scale(.8) rotate(-7deg)' },
          { opacity: 1, transform: 'translateY(-2%) scale(1.04) rotate(2deg)', offset: 0.7 },
          { transform: 'none' },
        ],
        { duration: 480, easing: 'ease-out' },
      );
    }
    cancel();
    fx.stop();
    if (auto) {
      if (scene.job) {
        audio.chord('final', 0.085);
        fx.burst(canvas, { all: true, level: 3 });
      } else if (scene.type === 'freeze' || scene.type === 'hot') {
        audio.chord('prism');
        fx.burst(canvas, { level: 3 });
      } else if (scene.triumph) {
        audio.chord('success');
        fx.burst(canvas, { level: 2 });
      } else audio.tone([262, 330, 392, 440, 523, 659][scene.who], 0.27, 0.035, 0, 'triangle');
    }
    playUI();
    schedule();
  }
  function move(delta) {
    if (panel.hidden || clock.paused) return;
    const to = cursor + delta;
    if (!steps[to]) return;
    render(to);
    audio.tone(delta > 0 ? 530 : 390, 0.1, 0.044);
  }
  function resume() {
    if (clock.paused || panel.hidden) return;
    if (cursor === 12) {
      render(0, true);
      return;
    }
    playing = !playing;
    if (!playing) remaining = Math.max(90, due - clock.performance.now());
    audio.seek(cursor, steps[cursor].duration - remaining, !playing);
    playUI();
    schedule();
  }
  function open(row, callback = null) {
    if (!panel.hidden || row.log.length !== 12) return;
    focus = document.activeElement;
    const list = chapters(row);
    closeDialog();
    steps = list;
    returnTo = callback;
    for (const id of ['ending', 'intro']) $(id).hidden = true;
    panel.hidden = false;
    marquee(false);
    audio.unlock();
    audio.scene('ending', 12, false, row.log);
    render(0, !reduced);
    toggle.focus({ preventScroll: true });
  }
  function close() {
    if (panel.hidden || clock.paused) return;
    cancel();
    playing = false;
    panel.hidden = true;
    steps = [];
    fx.stop();
    const intro = phase() === 'intro';
    $(intro ? 'intro' : 'ending').hidden = false;
    city(intro ? -1 : 12);
    marquee(intro);
    if (intro) audio.scene('intro', -1);
    else restoreSong();
    const action = returnTo;
    returnTo = null;
    if (action) action();
    else if (focus?.isConnected) focus.focus({ preventScroll: true });
    focus = null;
  }
  range.oninput = () => {
    if (!clock.paused && cursor !== Number(range.value)) render(Number(range.value));
  };
  toggle.onclick = resume;
  back.onclick = close;
  $('earlier').onclick = () => move(-1);
  $('later').onclick = () => move(1);
  document.addEventListener('keydown', (e) => {
    if (panel.hidden || clock.paused || e.defaultPrevented || e.metaKey || e.shiftKey || e.altKey || e.ctrlKey)
      return;
    if (e.code === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.target === range) return;
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault();
      move(e.code === 'ArrowRight' ? 1 : -1);
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) resume();
    }
  });
  return {
    open,
    get active() {
      return !panel.hidden;
    },
  };
}
