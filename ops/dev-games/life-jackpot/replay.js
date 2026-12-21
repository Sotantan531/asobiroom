import { span, stepSeconds } from './song.js';
import { ageKeys } from './agekeys.js';
// Read-only playback. Every screen derives from the recorded values, never a new roll.
import { JOBS, EDU, labels, colors, rankFor } from './catalog.js';
import { total, maxIndex, number } from './story.js';
import { tagline } from './card.js';
import { picture } from './picture.js';
import { projector } from './projector.js';
import { savePrint } from './diary.js';
import { iconElement, symbols } from './paint.js';

const $ = (id) => document.getElementById(id);
const show = (el, text) => {
  el.textContent = text;
  el.hidden = !text;
};
export function chapters(row) {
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
      art: picture(i, e),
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
  if (!row.jobId) return scenes;
  const job = JOBS[row.jobId - 1];
  scenes.push({
    step: 12,
    art: picture(12, null, job),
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
export function memories({ clock, city, marquee, fx, audio, reduced, closeDialog, phase, restoreSong }) {
  const lens = projector(clock, reduced);
  const save = $('saveDiary'),
    launch = $('toMovie');
  let printing = null,
    movie = null,
    source = null;
  launch.onclick = async () => {
    if (clock.paused || panel.hidden || partial || launch.disabled || movie || steps.length !== 13) return;
    keyboard.cancel();
    if (playing) resume();
    audio.unlock();
    audio.seek(cursor, 0, true);
    fx.stop();
    lens.freeze();
    const current = steps;
    launch.disabled = true;
    try {
      const { studio } = await import('./movie.js');
      if (steps !== current || panel.hidden || partial) return;
      movie = studio({
        steps: current,
        log: source,
        clock,
        audio,
        reduced,
        exit() {
          movie = null;
          launch.focus({ preventScroll: true });
        },
      });
    } catch {
      if (current === steps) fx.notify('動画を開けませんでした。通信環境を確認してください。');
    } finally {
      launch.disabled = false;
    }
  };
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
    partial = false,
    finished = false,
    focus = null;
  const keyboard = ageKeys({
    clock,
    audio,
    range,
    reduced,
    render,
    available: () => !clock.paused && !panel.hidden && !movie,
    hold() {
      if (playing) resume();
      else lens.freeze();
      fx.stop();
    },
  });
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
    const end = finished;
    panel.dataset.autoplay = String(playing);
    toggle.textContent = end ? '最初から' : playing ? '一時停止' : '再生';
    const icon = iconElement(end ? 'replay' : playing ? 'hold' : 'watch');
    if (!end) icon.classList.add('area');
    toggle.prepend(icon);
    $('earlier').disabled = cursor === 0;
    $('later').disabled = cursor === steps.length - 1;
  }
  function cancel() {
    clock.clearTimeout(alarm);
    alarm = 0;
  }
  function schedule() {
    cancel();
    if (!playing) return;
    remaining = audio.untilScene(cursor + 1, remaining);
    due = clock.performance.now() + remaining;
    alarm = clock.setTimeout(() => {
      if (cursor + 1 < steps.length) return render(cursor + 1, true);
      // Last chapter of an unfinished life. Do not invent a career or loop the music.
      playing = false;
      finished = true;
      alarm = 0;
      lens.freeze();
      audio.seek(0, 0, true);
      playUI();
    }, remaining);
  }
  function render(i, auto = false) {
    if (panel.hidden || !steps[i]) return;
    cursor = i;
    const scene = steps[i];
    playing = auto && !scene.job;
    finished = !playing && i === steps.length - 1;
    remaining = scene.duration;
    audio.seek(i, 0, !auto, i !== 0 && auto);
    keyboard.locate(i);
    $('memoryCount').textContent =
      i === 12 ? 'FINALE' : String(i + 1).padStart(2, '0') + (partial ? ' / ' + steps.length : ' / 12');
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
    lens.show(scene, auto);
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
    keyboard.jump(to);
  }
  function resume() {
    if (clock.paused || panel.hidden || movie) return;
    keyboard.cancel();
    if (finished) {
      render(0, true);
      return;
    }
    playing = !playing;
    if (!playing) remaining = Math.max(90, due - clock.performance.now());
    if (playing) lens.resume(steps[cursor].duration - remaining, steps[cursor].duration);
    else lens.freeze();
    audio.seek(cursor, steps[cursor].duration - remaining, !playing);
    playUI();
    schedule();
  }
  function open(row, callback = null) {
    if (!panel.hidden || !row.log?.length || row.log.length > 12) return;
    partial = !row.jobId;
    if ((partial && phase() !== 'result') || (!partial && row.log.length !== 12)) return;
    focus = document.activeElement;
    const list = chapters(row);
    closeDialog();
    steps = list;
    source = row.log;
    returnTo = callback;
    for (const id of ['ending', 'intro', 'game']) $(id).hidden = true;
    save.hidden = launch.hidden = partial;
    const head = panel.querySelector('h1');
    head.textContent = partial ? 'ここまでの人生' : '人生リプレイ';
    panel.dataset.partial = String(partial);
    keyboard.load(steps);
    panel.hidden = false;
    marquee(false);
    audio.unlock();
    audio.scene('ending', 12, false, row.log);
    render(partial ? steps.length - 1 : 0, !reduced);
    toggle.focus({ preventScroll: true });
  }
  function close() {
    if (panel.hidden || clock.paused) return;
    if (movie) {
      movie.leave();
      return;
    }
    cancel();
    if (printing) {
      printing.abort();
      printState(null);
    }
    playing = false;
    panel.hidden = true;
    steps = [];
    keyboard.load(steps);
    lens.stop();
    fx.stop();
    const intro = phase() === 'intro';
    if (partial) {
      $('game').hidden = false;
      lens.thumbnail(source.at(-1), source.length - 1, true);
    } else {
      $(intro ? 'intro' : 'ending').hidden = false;
      city(intro ? -1 : 12);
      marquee(intro);
      if (intro) audio.scene('intro', -1);
      else restoreSong();
    }
    source = null;
    const action = returnTo;
    returnTo = null;
    if (action) action();
    else if (focus?.isConnected) focus.focus({ preventScroll: true });
    focus = null;
  }
  function printState(job) {
    printing = job;
    save.disabled = launch.disabled = !!job;
    save.setAttribute('aria-busy', String(!!job));
    save.setAttribute('aria-label', job ? '絵日記を作成中' : '絵日記を保存');
    save.style.removeProperty('--written');
  }
  save.onclick = async () => {
    if (clock.paused || partial || panel.hidden || save.disabled || launch.disabled || movie) return;
    const job = new AbortController();
    keyboard.cancel();
    if (playing) resume();
    printState(job);
    try {
      await savePrint(steps, clock, job.signal, (done) => save.style.setProperty('--written', String(done)));
      if (printing === job) fx.notify('12枚の絵日記のダウンロードを開始しました');
    } catch {
      if (printing === job) fx.notify('絵日記を保存できませんでした。もう一度お試しください。');
    } finally {
      if (printing === job) printState(null);
    }
  };
  toggle.onclick = resume;
  back.onclick = close;
  $('earlier').onclick = () => move(-1);
  $('later').onclick = () => move(1);
  document.addEventListener('keydown', (e) => {
    if (panel.hidden || clock.paused || e.defaultPrevented || e.metaKey || e.shiftKey || e.altKey || e.ctrlKey)
      return;
    if (movie) {
      movie.key(e);
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.target === range) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!e.repeat) resume();
      }
      return;
    }
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault();
      move(e.code === 'ArrowRight' ? 1 : -1);
    } else if (e.code === 'Space' && (e.target === toggle || !e.target.closest('button'))) {
      e.preventDefault();
      if (!e.repeat) resume();
    }
  });
  return {
    open,
    career: lens.career,
    stamp(log) {
      const b = $('peek');
      b.hidden = !log?.length;
      if (b.hidden) lens.stop();
      else lens.thumbnail(log.at(-1), log.length - 1);
    },
    get active() {
      return !panel.hidden;
    },
  };
}
