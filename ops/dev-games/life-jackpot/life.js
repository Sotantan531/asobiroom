import { boostsAt, labelFor } from './boosts.js';
import { sweep } from './sweep.js';
import { careerDrum } from './career.js';
import { invitation } from './invitation.js';
import { forecast, percent } from './prospects.js';
import { companion, portraitFor } from './traveler.js';
import { bookmark, tokenFor, chapterLights } from './bookmark.js';
import { constellation } from './constellation.js';
import { harbor } from './town.js';
import { keepsake } from './foil.js';
import { musicBox } from './musicbox.js';
import { memories } from './replay.js';
import { theatre } from './theatre.js';
import { crossroads } from './crossroads.js';
import { journey, direction } from './compass.js';
import { goalLight } from './goal-light.js';
import { admission } from './admission.js';
import {
  STAGES,
  labels,
  colors,
  letters,
  rankFor,
  RARITIES,
  JOBS,
  EDU,
  ACTIVITIES,
  CONTESTS,
  EXAM_CONFIG,
  EXAM_BOOSTS,
  RC,
} from './catalog.js';
import {
  random1000,
  sampleUnique,
  easeOut,
  easeInOut,
  selectExamBoost,
  examPoints,
  eligibleJobs,
  jobVisualPlan,
  chooseContest,
  eventTier,
  drawJob,
} from './rules.js';
import { examBoostArt, jobCinemaArt } from './cinema.js';
import { contestBeat, notice } from './contest.js';
import { stadium } from './stadium.js';
import { markingDial, markFrame, standing, verdict, examFrameGrade } from './marking.js';
import { roll } from './spins.js';
import { educationFork, applicationAt, growthTable, contestBase, targetAt, scoreBonus } from './routes.js';
import { capture, canCompare } from './alternate.js';
import { playRoll } from './perform.js';
import { frostClock } from './winter.js';
import { spotlight, lightRail } from './encore.js';
import { skyline } from './harbor.js';
import { attract } from './marquee.js';
import { createReels } from './reels.js';
import { score } from './music.js';
import { effects } from './effects.js';
import { journal as createJournal } from './store.js';
import { stagePrompt, story, studying, ageOf, number, total, forkIcon, maxIndex } from './story.js';
import { iconElement, symbols } from './paint.js';
import { collection, make, statsList, paintEnd } from './collection.js';

const $ = (id) => document.getElementById(id);
const room = window.AsobiRoom,
  clock = room?.clock ?? window;
const DEV_HOST =
  location.hostname === 'asobiroom-life-jackpot-dev.aza106302.workers.dev' ||
  (room?.experimental && location.pathname.startsWith('/dev/refresh/labs/life-jackpot/'));
const VIEWER = DEV_HOST && new URLSearchParams(location.search).get('effects') === '1';
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const journal = createJournal(VIEWER);
const audio = score(room, clock),
  soundUnlock = audio.unlock,
  tone = audio.tone,
  silence = audio.silence;
const fx = effects($('sparks'), clock, reduced);
const beacon = goalLight(clock, audio);
const frost = frostClock(audio);
const trail = constellation({ canvas: $('reels'), fx, audio, clock, reduced });
const actor = companion($('traveler'), clock, reduced);
const city = skyline($('sky'), clock);
const marquee = attract(clock, reduced, chapterLights);
let lastBookmark;
const six = (value) => Array(6).fill(value);
const routes = crossroads(clock, reduced);
const court = stadium($('contestCanvas'), $('battleReel'));
const jobReel = careerDrum($('jobCanvas'));
const mail = invitation({
  button: $('envelope'),
  clock,
  reduced,
  unlock: soundUnlock,
  commit: spin,
  allowed: () => phase === 'jobReady' && !menu && !$('dialog').open,
  cue: audio.paper,
});
const phases = ['ready', 'spin', 'result'];
const midRoll = () => ['spin', 'examSpin', 'battleSpin', 'jobSpin'].includes(phase);
let demoCase = null,
  demoSpeed = 1,
  quickPace = journal.pace === 1;
let phase = 'intro',
  index = 0,
  stats = six(0),
  log = [],
  routeName = '',
  routeLog = [],
  runForks = {},
  runChallenges = {},
  battleCompleted = new Set(),
  chosen = new Set(),
  life = {},
  skipRequested = false,
  boosts = six(false),
  battleBonus = [],
  examState = null,
  battleState = null,
  jobState = null;
let feverMode = false,
  feverChain = 0,
  feverActive = false,
  positions = six(0),
  locked = six(false),
  pending = null,
  spot = -1,
  rankUps = six(false),
  round = null,
  projection = null,
  frame = 0;
let hit = [],
  updating = false,
  runId = '',
  reserved = null,
  savedView = false,
  savingError = false;
const paceNames = ['標準', '高速', 'じっくり'];
const reelInstructions = $('reels').getAttribute('aria-label');
let lanes = boostsAt(index, boosts, battleBonus, log),
  lamps = six(false),
  sources = null;
const reels = createReels({
  canvas: $('reels'),
  rail: $('feverstrip'),
  hints: matchMedia('(hover:hover) and (pointer:fine)').matches,
  clock,
  reduced,
  state: () => ({
    stats,
    positions,
    locked,
    pending,
    spot,
    rankUps,
    phase,
    boosted: lamps,
  }),
});
const souvenir = keepsake($('ticket'), clock, reduced);
const melody = musicBox(clock, audio, reduced, souvenir);
function restoreSong() {
  melody.setup(log);
  souvenir.reveal();
  audio.scene('ending', 12, false, log, (i) => souvenir.light(i, log));
}
const replay = memories({ clock, city, marquee, fx, audio, reduced, closeDialog, phase: () => phase, restoreSong });
const other = theatre({ clock, city, marquee, fx, audio, reduced, closeDialog, phase: () => phase, restoreSong });
const atlas = harbor({
  journal,
  clock,
  fx,
  phase: () => phase,
  audio,
  reduced,
  marquee,
  closeDialog,
  restore() {
    if (phase === 'intro') marquee(true);
    if (phase === 'ending') restoreSong();
    else audio.scene(phase, index, feverActive && phases.includes(phase));
    if (phases.includes(phase)) clock.requestAnimationFrame(reels.resize);
  },
  entry: (job, back) => shelf.entry(job, back, 'town'),
  fromBook: () => {
    shelf.book();
    $('visit')?.focus({ preventScroll: true });
  },
});
function currentJourney() {
  return phase === 'intro' ? journey(journal.save || {}) : journey({ index, phase, life, routeLog, log });
}
const shelf = collection({
  journey: currentJourney,
  town: () => atlas.open(phase === 'ending' ? cardData() : null, true),
  other,
  journal,
  dialog,
  watch: replay.open,
  pool: () => eligibleJobs(life.edu, stats, log),
  viewer: VIEWER,
  clock,
  stats: () => stats,
  phase: () => phase,
  onChange: refreshBook,
  table: currentTable,
  power() {
    if (VIEWER) return null;
    const at = currentAge() + '歳';
    if (phases.includes(phase)) return { at, lanes, routeName };
    if (phase !== 'fork') return null;
    const fork = currentFork(STAGES[index][0]);
    // Only the already displayed choices. Never deal a second hand here.
    const shown = fork.fixed ? fork.options : fork.dealt;
    return {
      at,
      choices: shown.map(([name, ids]) => ({
        at,
        routeName: name,
        lanes: boostsAt(
          index,
          labels.map((_, i) => ids.includes(i)),
          battleBonus,
          log,
        ),
      })),
    };
  },
  event: () => {
    if (phase.startsWith('battle')) {
      const { base, target, config } = battleState;
      return { kind: 'contest', config, base, target, bonus: phase === 'battleResult' ? battleState.bonus : null };
    }
    if (phase.startsWith('exam')) {
      const choosing = phase === 'examSelect';
      return {
        kind: 'exam',
        config: choosing ? EXAM_CONFIG[life.application] : examState.cfg,
        level: choosing ? null : examState.level,
        rounds: index + 1,
      };
    }
    return null;
  },
});
const tempo = (n) => Math.max(0, n) * (VIEWER ? demoSpeed : journal.pace === 0 && !reduced ? 1.53 : 1);
const rate = () => (VIEWER ? demoSpeed : journal.pace === 0 && !reduced ? 1.82 : 1);
function transition(next) {
  beacon.stop();
  if (next !== 'spin') releaseSweep();
  if (next !== 'result') trail.clear();
  if (
    next === 'ready' ||
    next === 'intro' ||
    next === 'battleReady' ||
    next === 'examSelect' ||
    next === 'jobReady'
  )
    fx.stop();
  if (midRoll() && next !== phase) reserved = null;
  phase = next;
  if (updating) return;
  updating = true;
  queueMicrotask(() => {
    updating = false;
    present();
  });
}
function currentAge() {
  return ageOf(STAGES[index][0], life.edu);
}
function setReach(value) {
  $('feverstrip').dataset.reach = String(value);
}
function setSkip(on) {
  $('spin').dataset.skip = String(on);
  $('spin').disabled = false;
}
function updateEdu() {
  $('education').textContent =
    studying(currentAge(), life.edu) +
    (life.application
      ? ' → ' + { h: '高校', u: '大学', v: '専門学校', l: '資格課程' }[life.application] + '志望'
      : '');
  const list = labels.filter((n, i) => (phase === 'fork' ? hasBattleBoost(i) : effectiveBoost(i)));
  $('pathbar').hidden = !list.length;
  $('pathbar').textContent = list.length ? '↑ ' + list.join('・') : '';
  $('pathbar').dataset.short = '↑ ' + list.length + '能力';
  $('pathbar').classList.toggle('multiple', list.length > 3);
}
function present() {
  const selected = sources;
  sources = null;
  const playing = !['intro', 'ending'].includes(phase);
  const growing = phases.includes(phase),
    choosing = phase === 'fork' || phase === 'examSelect';
  const job = phase.startsWith('job'),
    exam = phase.startsWith('exam'),
    battle = phase.startsWith('battle');
  const spinning = midRoll();
  document.body.dataset.phase = phase;
  $('intro').hidden = phase !== 'intro';
  $('game').hidden = !playing;
  $('ending').hidden = phase !== 'ending';
  if (!choosing) routes.stop();
  if (!battle) court.close();
  if (!exam && $('examSlots').childElementCount) {
    $('examSlots').replaceChildren();
    if (examState) examState.slots = [];
  }
  if (!playing) replay.stamp(null);
  $('game').dataset.view = growing ? 'normal' : job ? 'job' : exam ? 'exam' : battle ? 'battle' : 'fork';
  $('game').dataset.choice = String(choosing);
  $('game').dataset.playing = String(spinning);
  $('game').dataset.last = String(phase === 'result');
  city(playing ? index : phase === 'intro' ? -1 : 12);
  marquee(phase === 'intro');
  if (phase === 'ending') {
    restoreSong();
    if (!VIEWER) atlas.indicate(cardData());
  } else {
    if (phase === 'intro' || phase === 'ready') {
      melody.close();
      souvenir.reset();
    }
    audio.scene(phase, index, feverActive && growing && !spinning);
  }
  if (playing) {
    $('machine').hidden = !growing;
    $('result').hidden = !growing;
    replay.stamp(phase === 'result' && !VIEWER ? log : null);
    $('battle').hidden = !battle;
    $('examPanel').hidden = !exam;
    $('jobPanel').hidden = !job;
    $('fork').hidden = phase !== 'fork';
    $('console').hidden = choosing;
    $('spin').hidden = choosing;
    const canSpin = phase === 'ready' || phase.endsWith('Ready');
    $('lever').hidden = !canSpin;
    $('instant').hidden = phase !== 'spin';
    $('spin').disabled = false;
    $('spin').dataset.skip = String(spinning);
    $('spin').dataset.action = canSpin ? 'spin' : spinning ? 'stop' : 'next';
    const names = {
      ready: '回す',
      spin: '止める',
      jobReady: '運命を決める',
      examReady: '試験に挑む',
      battleReady: '勝負する',
      jobResult: '人生カードを見る',
      battleResult: '次の運命へ',
      examResult: '次の運命へ',
    };
    if (phase !== 'result') $('spin').textContent = names[phase] ?? '一括停止';
    if (phase === 'ready' && !VIEWER) {
      const arrow = make('span', 'launchArrow');
      arrow.setAttribute('aria-hidden', 'true');
      $('spin').append(arrow);
    }
    if (VIEWER && phase.endsWith('Result')) $('spin').textContent = 'もう一度再生';
    $('chapter').textContent =
      VIEWER && demoCase
        ? demoCase.name
        : job
          ? '最終就職スロット'
          : battle
            ? '特別イベント'
            : exam
              ? EXAM_CONFIG[life.application || examState?.edu]?.name || '入学試験'
              : STAGES[index][1];
    const headline = $('chapter');
    headline.dataset.length = String([...headline.textContent].length);
    headline.classList.toggle('long', headline.textContent.length > 7);
    $('age').textContent = currentAge() + '歳';
    $('step').textContent = String(index + 1).padStart(2, '0') + ' / 12';
    if (!VIEWER)
      $('demoLabel').textContent = job
        ? 'FINAL SPIN'
        : exam
          ? 'EXAM'
          : battle
            ? 'CONTEST'
            : choosing
              ? 'CHOOSE'
              : 'LIFE JACKPOT';
    $('timeline').replaceChildren(
      ...STAGES.map((s, j) => {
        const i = make('i', j < log.length ? 'done' : j === index ? 'now' : '');
        i.title = s[1];
        if (log[j]?.v) {
          const first = maxIndex(log[j].v);
          i.style.setProperty('--note', colors[first]);
          i.title += ' · ' + labels[first];
          if (j === log.length - 1) i.classList.add('leading');
        }
        return i;
      }),
    );
    $('pace').disabled = spinning && !VIEWER;
    $('odds').disabled = false;
    $('odds').lastChild.textContent = job
      ? '就職確率'
      : !VIEWER && battle
        ? '突破率'
        : !VIEWER && exam
          ? '合格率'
          : !VIEWER && phase === 'fork'
            ? '比べる'
            : '確率';
    updateEdu();
    showStats();
    if (choosing) {
      routes.offer($(exam ? 'examPanel' : 'fork'), $(exam ? 'examChoices' : 'forkoptions'), index, exam);
    }
    $('earned')?.remove();
    if (phase === 'jobResult') {
      const mark = make('canvas');
      mark.id = 'earned';
      mark.setAttribute('aria-hidden', 'true');
      $('jobName').before(mark);
      jobTicket(life.job);
      replay.career(mark, life.job, quickPace || skipRequested);
    }
    if (growing) clock.requestAnimationFrame(reels.resize);
  }
  if (!job) jobReel.rest();
  if (phase === 'jobReady' && !VIEWER) mail.show(maxIndex(stats));
  else if (phase !== 'jobSpin') mail.hide();
  actor.show(playing && !VIEWER ? index : null, phase, routeName, log[index], life?.job, trail.count === 6);
  const badge = $('pinned');
  const previous = badge.dataset.path;
  refreshBook();
  if (!VIEWER && playing && !spinning && !savedView && !checkpoint()) return handOver();
  if (!VIEWER && !badge.hidden && !savedView && !quickPace && !reduced && !skipRequested) {
    const status = badge.dataset.path;
    const win = status === 'won' && phase === 'jobResult';
    const unlocked =
      status === 'earned' &&
      previous !== 'earned' &&
      ['ready', 'examResult', 'result'].includes(phase) &&
      index > 0;
    if (win || unlocked) beacon.start(badge, win);
  }
  if (phase === 'ready' && !VIEWER && !savedView && !quickPace && !reduced) {
    const entered = lanes.filter((lane) => lane.fresh || selected?.[lane.id]);
    if (entered.length) trail.charge(index, entered, selected, $('pathbar'));
  }
  savedView = false;
  if (!VIEWER && phase === 'ending' && journal.save?.key === runId) journal.checkpoint(null);
  if (journal.problem && !savingError) {
    savingError = true;
    fx.notify('端末に保存できません。ページを閉じると記録が失われる場合があります。', 4800);
  }
}
function showStats() {
  statsList(
    $('stats'),
    stats,
    labels.map((l, i) => effectiveBoost(i)),
    rankUps,
  );
}
// The crosshair means a compatible educational path. Skill matches
// get their own underline, even on an incompatible course.
function markChoices(pin, d) {
  const fixed = !!educationFork(STAGES[index][0], life.edu);
  const hint = [];
  for (const b of $('forkoptions').children) {
    const name = b.querySelector('b').textContent;
    const goal = !!d?.target.includes(name);
    const matches = [];
    for (const tag of b.querySelectorAll('.traits span')) {
      const i = Number(tag.dataset.skill);
      const match = !!pin?.ids.includes(i);
      tag.classList.toggle('useful', match);
      if (match) matches.push(labels[i]);
    }
    const state = goal ? 'target' : matches.length && !fixed ? 'boost' : '';
    if (state !== b.dataset.road) {
      b.dataset.road = state;
      b.lastElementChild.replaceWith(iconElement(goal ? 'target' : 'next'));
    }
    const skills = Array.from(
      b.querySelectorAll('.traits span'),
      (el) => labels[el.dataset.skill] + (el.classList.contains('stackable') ? ' 2段階アップ' : ' アップ'),
    ).join('・');
    b.setAttribute(
      'aria-label',
      [name, goal ? '目標に合う進路' : '', skills, matches.length ? '得意な能力　' + matches.join('・') : '']
        .filter(Boolean)
        .join('。'),
    );
    hint.push(goal);
  }
  routes.mark(hint);
}
function refreshBook() {
  const count = journal.count;
  $('bookStart').replaceChildren(iconElement('book'), '職業図鑑', make('small', '', count + ' / 100'));
  for (const id of ['bookGame', 'bookEnd']) $(id).replaceChildren(iconElement('book'), '図鑑 ' + count + '/100');
  const pin = journal.pin,
    save = journal.save;
  const goal = pin ? 'No.' + number(pin.id) + ' ' + (journal.book[pin.id] ? pin.name : pin.rarity) : '';
  $('targetIntro').hidden = !pin;
  $('targetIntro').textContent = '目標　' + goal;
  $('pinned').hidden = !pin;
  const ctx = pin ? currentJourney() : null;
  const d = pin ? direction(pin, ctx) : null;
  if (pin) {
    const b = $('pinned');
    const title = '目標 ' + number(pin.id);
    const chosen = phase === 'jobResult' && life.job?.id === pin.id;
    const summary = chosen ? '目標の職業に就いた！' : d.hint;
    const key = chosen ? 'won' : d.limit || d.status === 'out' ? 'out' : d.eligible ? 'earned' : d.status;
    b.replaceChildren(
      iconElement(chosen ? 'star' : d.eligible ? 'check' : 'target'),
      make('span', '', title + '　' + summary),
    );
    b.dataset.label = title;
    b.dataset.path = key;
    b.style.setProperty(
      '--achieved',
      d.g.threshold ? Math.min(100, (100 * d.g.current) / d.g.threshold) + '%' : '0%',
    );
    const full = goal + '　' + d.title + '　' + summary;
    b.title = full;
    b.setAttribute('aria-label', full + '。条件を見る');
  }
  if (phase === 'fork') markChoices(pin, d);
  if (phase === 'intro') {
    $('continueGame').hidden = !save;
    if (save !== lastBookmark) {
      const info = save ? bookmark(save) : null;
      lastBookmark = save;
      const lead = $('lobby').querySelector('.lead');
      lead.replaceChildren(
        info ? info.heading + '　' : '12回のスピンで、',
        make('strong', '', info ? info.label : '何者になる？'),
      );
      if (info) {
        const progress = info.age + '歳　' + info.step + '/12';
        $('continueGame').replaceChildren('つづきから', make('small', '', progress));
        $('continueGame').setAttribute(
          'aria-label',
          'つづきから　' + progress + '　' + info.heading + '　' + info.label,
        );
      } else $('continueGame').removeAttribute('aria-label');
      marquee.resume(info ? tokenFor(info) : null);
    }
    $('lobby').classList.toggle('hasContinue', !!save);
    $('start').className = save ? 'quiet' : 'primary';
    $('start').replaceChildren(save ? '新しい人生を始める' : '人生を始める', iconElement('arrow'));
    $('showcase').setAttribute('aria-label', save ? 'つづきから' : '人生を始める');
  }
}
function skillTags(element, title, ids) {
  element.replaceChildren(make('small', '', title));
  for (const i of ids) {
    const b = make('b', '', labels[i] + ' ' + stats[i]);
    b.style.color = colors[i];
    b.prepend(iconElement(symbols[i]));
    element.append(b);
  }
}
function showOffers() {
  const { items, unseen, slots, wins, strengths } = forecast(life.edu, stats, log, journal.book);
  $('jobHeadline').textContent = VIEWER ? '最終就職スロット' : '未来からの手紙';
  $('jobEdu').textContent = eduText() + '　大会 ' + wins + '勝';
  $('offers').hidden = false;
  $('offers').replaceChildren(
    make('span', '', '候補 ' + items.length + ' 職'),
    make('span', '', '未発見 ' + unseen + ' 職'),
    iconElement('next'),
  );
  $('jobRarity').textContent = VIEWER
    ? '演出プレビュー'
    : unseen
      ? '未発見を引く確率　' + percent(slots)
      : '今回の候補はすべて発見済み';
  $('jobName').textContent = VIEWER ? 'あなたの未来は？' : '横になぞって開封';
  skillTags($('jobMessage'), '強み', strengths);
  $('jobCanvas').setAttribute('aria-label', '最終職業リール');
}
function jobTicket(job) {
  const { items } = forecast(life.edu, stats, log, journal.book);
  const won = items.find((x) => x.job.id === job.id);
  $('jobHeadline').textContent = VIEWER
    ? life.fresh
      ? '初回演出プレビュー'
      : '再会演出プレビュー'
    : journal.pin?.id === job.id
      ? '目標の職業に就いた！'
      : life.fresh
        ? '職業図鑑に新しく登録！'
        : 'この職業に再び出会った！';
  $('jobRarity').textContent =
    job.rarity + (life.fresh ? ' · NEW' : '') + (!VIEWER && won ? '　抽選確率 ' + percent(won.count) : '');
  $('jobCanvas').setAttribute('aria-label', '就職先　' + job.name);
  skillTags($('jobName'), '適性', job.ids);
  $('jobName').setAttribute(
    'aria-label',
    job.name + '。適性　' + job.ids.map((i) => labels[i] + ' ' + stats[i]).join('、'),
  );
  // Adding the new career mascot changes the drum's size after the hit frame.
  if (jobState)
    clock.requestAnimationFrame(() => {
      if (phase === 'jobResult' && life.job === job && jobState)
        jobReel.draw(jobState.plan.strip, 23, jobState.plan.tier);
    });
}
function examHint(cfg) {
  $('examHint')?.remove();
  const approx = cfg.subjects.reduce((s, title) => s + examPoints(title, stats, index + 1, 500), 0);
  const p = make(
    'p',
    'examHint',
    VIEWER ? '試験の演出を体験できます。' : '今の実力は約' + approx + '点。合格率は当日の運とブースト込み。',
  );
  p.id = 'examHint';
  $('examTitle').after(p);
}
function paintScore(total) {
  const maximum = examState.cfg.subjects.length * 100;
  $('scorePath').style.setProperty('--pass', (examState.line * 100) / maximum + '%');
  $('scorePath').firstElementChild.style.width = (total * 100) / maximum + '%';
  $('scorePath').dataset.pass = String(total >= examState.line);
  $('scorePath').dataset.fill = String(total > 0);
}
function begin() {
  abortSpin();
  index = 0;
  stats = six(0);
  log = [];
  positions = six(0);
  runId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  boosts = six(false);
  chosen = new Set();
  routeName = '';
  routeLog = [];
  feverActive = false;
  feverMode = false;
  feverChain = 0;
  battleBonus = [];
  battleState = null;
  reserved = null;
  $('sharestatus').textContent = '';
  $('examBoostLayer').hidden = true;
  $('jobCinema').hidden = true;
  setupLife();
  stageView();
}
function abortSpin() {
  clock.cancelAnimationFrame(frame);
  projection?.reset();
  projection = null;
  round = null;
  reels.reset();
  skipRequested = false;
  spot = -1;
  silence();
  fx.stop();
}
function stageView(tags = null) {
  sources = tags;
  // Frozen at the time of this spin. A later prize belongs to the next one.
  lanes = boostsAt(index, boosts, battleBonus, log);
  lamps = lanes.map((l) => (l.level ? l : false));
  const notes = lanes.filter((l) => l.level).map(labelFor);
  $('reels').setAttribute('aria-label', [reelInstructions, ...notes].join('。'));

  clock.cancelAnimationFrame(frame);
  skipRequested = false;
  rankUps = six(false);
  locked = six(false);
  pending = null;
  spot = -1;
  round = null;
  projection = null;
  reels.reset();
  setReach(false);
  setSkip(false);
  $('machine').dataset.state = 'ready';
  $('machine').dataset.globalfreeze = 'false';
  delete $('machine').dataset.icePrize;
  feverActive = feverMode;
  letters.forEach((l, i) => reels.setFeverSlot(i, feverMode ? l : ''));
  setFeverStatus(feverMode ? 'FEVER 継続中 · ' + feverChain + '連' : '上段に FEVER がそろうと高確率！');
  updateEdu();
  setResult(
    'SPIN ' + String(index + 1).padStart(2, '0'),
    stagePrompt[index],
    index === 0
      ? '「回す」からリールへ指を滑らせよう'
      : routeName
        ? '選んだ道　' + routeName
        : '6つの能力が +1〜+20 成長',
  );
  transition('ready');
  const s = STAGES[index][0];
  if (currentFork(s) && !chosen.has(s)) forkView(currentFork(s));
}
function forkView(s) {
  transition('fork');
  $('forktitle').textContent = s.title;
  $('forkoptions').replaceChildren();
  if (!s.fixed && !s.dealt) s.dealt = sampleUnique(s.options, 3);
  for (const [name, ids, edu] of s.fixed ? s.options : s.dealt) {
    const b = make('button', 'forkchoice');
    const title = make('b', '', name),
      detail = make('span', 'traits');
    for (const i of ids) {
      const n = make('span', '', labels[i] + ' ↑');
      if (lanes[i].left) {
        n.classList.add('stackable');
        n.replaceChildren(labels[i], make('i'));
      }
      n.style.color = colors[i];
      n.dataset.skill = String(i);
      n.prepend(iconElement(symbols[i]));
      detail.append(n);
    }
    b.dataset.icon = forkIcon(name);
    b.append(iconElement(b.dataset.icon), title, detail, iconElement('next'));
    b.onclick = () => {
      if (phase !== 'fork') return;
      const age = STAGES[index][0];
      chosen.add(age);
      boosts = labels.map((l, i) => ids.includes(i));
      routeName = name;
      if (edu) {
        if (applicationAt(age, edu)) life.application = edu;
        else {
          life.edu = edu;
          life.application = null;
        }
      }
      routeLog.push({ age, name, ids });
      const tags = {};
      if (!VIEWER && !reduced && !quickPace)
        for (const tag of detail.children) {
          const r = tag.getBoundingClientRect();
          if (r.width && r.height) tags[tag.dataset.skill] = [r.x + r.width / 2, r.y + r.height / 2];
        }
      stageView(tags);
      audio.chord('fork');
    };
    $('forkoptions').append(b);
  }
}

function setFeverStatus(s) {
  $('feverstatus').textContent = s;
  const on = feverMode || feverActive;
  $('machine').dataset.fever = String(on);
  $('machine').querySelector('.marquee b').textContent =
    $('machine').dataset.icePrize === 'true' ? 'TIME FREEZE' : on ? '★ FEVER ★' : 'LIFE JACKPOT';
}
function setResult(r, title, copy, tier = 0) {
  $('rarity').textContent = r;
  $('outcome').textContent = title;
  $('detail').textContent = copy;
  $('detail').removeAttribute('aria-label');
  $('detail').removeAttribute('title');
  $('result').dataset.tier = String(tier);
}
function spin() {
  if ($('dialog').open || clock.paused) return;
  if (VIEWER && demoCase && ['result', 'examResult', 'battleResult', 'jobResult'].includes(phase)) {
    playDemo(demoCase);
    return;
  }
  soundUnlock();
  if (phase === 'spin') return projection?.brake();
  if (midRoll()) {
    skipRequested = true;
    return;
  }
  if (phase === 'examReady') return examSpin();
  if (phase === 'battleReady') return battleSpin();
  if (phase === 'jobReady') return jobSpin();
  if (phase === 'jobResult') return finish();
  if (phase === 'examResult' || phase === 'battleResult') return nextStage();
  if (phase === 'result') {
    if (needsExam()) return openExam();
    if (needsBattle()) return openBattle();
    return nextStage();
  }
  if (phase !== 'ready') return;
  round = reserved?.round ?? roll(currentTable, feverMode, VIEWER && demoCase?.type === 'normal' ? demoCase : null);
  if (!reserve({ round })) return handOver();
  hit = round.feverHits;
  transition('spin');
  skipRequested = false;
  setSkip(true);
  const cabinet = $('machine');
  cabinet.dataset.state = 'spin';
  pending = round.pending.slice();
  locked = six(false);
  feverActive = round.feverActive;
  feverChain = feverActive ? feverChain + 1 : 0;
  setResult('SPINNING', 'なぞった順にストップ', '6つのリールをつなごう。待つと自動停止');
  let sum = 0,
    num = 0;
  projection = playRoll({
    clock,
    reels,
    draw: round,
    wheels: audio.wheels,
    frost,
    rate: rate(),
    fast: quickPace || reduced,
    reduced,
    positions,
    locked,
    audio,
    fx,
    focus: (i) => {
      spot = i;
    },
    onLand(i, v, skip, keyed) {
      const before = rankFor(stats[i]);
      stats[i] += v;
      rankUps[i] = before !== rankFor(stats[i]);
      sum += v;
      num++;
      if (skip) return;
      trail.landed(i);
      actor.land(i, v, rankUps[i]);
      showStats();
      if (rankUps[i] && !keyed) audio.chord('rank');
      const color = v >= 15 ? '#ffd5ff' : v >= 10 ? '#ffe688' : colors[i];
      const tier = v >= 15 ? 3 : v >= 10 ? 2 : 1;
      fx.burst($('reels'), {
        i,
        level: tier,
        color,
      });
      let cue = num === 6 ? '6つの能力が成長！' : 'なぞって次のリールをストップ';
      if (v >= 10) cue = v >= 15 ? '虹の大当たり！' : '金のリールが止まった！';
      if (rankUps[i]) cue = 'ランク ' + before + ' → ' + rankFor(stats[i]);
      if (trail.count === 6) cue = num === 6 ? '6つの星がつながった！' : '最後の星まで、あと少し！';
      setResult(num + ' / 6　＋' + sum, labels[i] + ' ＋' + v, cue, tier);
    },
    onFever(on, carried) {
      if (round.globalFreeze) cabinet.dataset.icePrize = 'true';
      setFeverStatus(
        round.globalFreeze
          ? on
            ? 'FEVER × フリーズ　全能力＋10以上'
            : 'フリーズ！　全能力 ＋10 以上'
          : on
            ? carried
              ? 'FEVER 継続・' + feverChain + '連'
              : 'FEVER 突入！　高い数字の確率アップ'
            : '通常モード',
      );
      setResult(
        on ? 'FEVER' : 'SPINNING',
        on ? '高い数字のチャンス！' : trail.count ? '能力リールが回転中' : '好きな順でストップ',
        trail.count === 6
          ? '6つの星がつながった！'
          : trail.count
            ? '好きな順で星をつなごう'
            : 'なぞっても、自動停止でも出目は同じ',
        on ? 2 : 0,
      );
      audio.scene(phase, index, on);
    },
    onCue: cueAudio,
    report() {
      $('spin').textContent = '氷を割る';
      setResult('TIME FREEZE', '時が止まった！', 'なぞって氷を割ろう。待つと自動で再開', 3);
    },
    onThaw() {
      $('spin').textContent = '止める';
      setResult('GOLD RUSH', '6つすべて、金か虹！', '好きな順でリールを止めよう', 3);
    },
    onEncore: lightRail,
    festival:
      feverActive && !round.carried && !quickPace && !reduced
        ? spotlight(portraitFor(index, phase, routeName), index === STAGES.length - 1, audio)
        : null,
    onFinish(skipped) {
      projection = null;
      reveal(skipped);
    },
  });
}
function reveal(skipped = false) {
  if (phase !== 'spin') return;
  skipRequested = skipped;
  const s = STAGES[index],
    v = pending.slice(),
    t = eventTier(s, stats, index);
  const outcome = s[3][t];
  log.push({
    age: currentAge(),
    stage: s[1],
    value: outcome,
    story: story(index, t),
    v,
    fever: feverActive,
    freeze: round.globalFreeze,
    digits: round.digits,
    route: routeLog.find((e) => e.age === s[0])?.name ?? null,
  });
  feverMode = round.feverNext;
  showGrowthResult();
  const max = Math.max(...v),
    sum = total(v);
  const special = round.globalFreeze || sum >= 75;
  if (skipped) fx.burst($('reels'), { level: max >= 15 ? 3 : max >= 10 ? 2 : 1, all: special });
  else if (special) fx.burst($('reels'), { level: 3, all: true });
  if (!skipped && trail.count === 6) $('rarity').textContent = '6つの星 · 合計 ＋' + sum;
  if (!trail.finish(v, index, skipped, quickPace))
    audio.chord(max >= 15 ? 'prism' : max >= 10 ? 'gold' : 'ready', 0.074);
  if (!VIEWER && !skipped && !quickPace) audio.memory(index, t);
}
function showGrowthResult() {
  transition('result');
  const e = log.at(-1),
    v = e.v,
    max = Math.max(...v);
  feverActive = e.fever;
  if (e.freeze) $('machine').dataset.icePrize = 'true';
  setFeverStatus(
    e.fever
      ? (e.freeze ? 'フリーズ × ' : '') +
          (index === STAGES.length - 1
            ? 'FEVER ' + feverChain + '連で完走！'
            : feverMode
              ? 'FEVER 継続・' + feverChain + '連！'
              : 'FEVER 終了・' + feverChain + '連')
      : e.freeze
        ? 'フリーズ！　全能力 +10 以上'
        : '通常モード',
  );
  $('machine').dataset.state = max >= 15 ? 'legend' : max >= 10 ? 'rare' : 'ready';
  pending = v.slice();
  locked = six(true);
  positions = v.map((x) => x - 1);
  const promoted = labels.filter((_, i) => rankUps[i]);
  const detail =
    promoted.length > 2
      ? promoted.length + ' つの能力がランクアップ！'
      : promoted.length
        ? promoted.map((l) => l + ' ' + rankFor(stats[labels.indexOf(l)])).join('・') + ' に昇格'
        : e.story;
  setResult('合計 ＋' + total(v), e.value, e.story || detail, max >= 15 ? 3 : max >= 10 ? 2 : 1);
  if (promoted.length && e.story) {
    $('detail').setAttribute('aria-label', e.story + '。' + detail);
    $('detail').title = detail;
  }
  $('spin').textContent =
    index === STAGES.length - 1
      ? '最終就職スロットへ'
      : needsExam()
        ? '入学試験へ'
        : needsBattle()
          ? '特別イベントへ'
          : '次の運命へ';
  $('spin').disabled = false;
}
function cardData() {
  return {
    key: runId,
    jobId: life.job.id,
    stats: stats.slice(),
    edu: life.edu,
    school: life.school,
    log: log.slice(),
    fresh: life.fresh,
    parallel: life.parallel,
  };
}
function finish() {
  if (phase !== 'jobResult') return;
  transition('ending');
  fx.stop();
  $('ending').hidden = false;
  paintEnd(cardData(), journal);
  $('otherLife').hidden = VIEWER || !canCompare(cardData());
  audio.chord('final', 0.086);
  if (life.fresh) clock.requestAnimationFrame(() => fx.burst($('ticket'), { level: 3, all: true }));
}

function setupLife() {
  runForks = {};
  for (const age of sampleUnique([3, 6, 9, 14, 16, 19], 3))
    runForks[age] = { title: '何に力を入れる？', options: ACTIVITIES };
  battleCompleted = new Set();
  runChallenges = {
    9: chooseContest(9),
    14: chooseContest(14),
    19: chooseContest(19),
    18: chooseContest(18),
  };
  life = { edu: '', job: null, application: null, school: '', exams: [] };
  jobState = null;
  examState = null;
}
function currentFork(age) {
  return educationFork(age, life.edu) || runForks[age];
}
function eduText() {
  return EDU[life.edu] || '進路未定';
}

function cueAudio(level, upgraded) {
  const root = [220, 247, 294, 330, 392, 440][level];
  tone(level >= 3 ? 76 : 130, 0.32 + level * 0.05, 0.022, 0, 'sine', 45);
  tone(root * 0.62, 0.24, 0.017, 0.07, 'triangle', root);
  for (let j = 0; j < 2 + Math.floor(level / 2); j++)
    tone(root * [1, 1.25, 1.5, 2, 2.5][j], 0.34, 0.019, 0.18 + j * 0.095, 'triangle');
  if (level >= 3) {
    tone(49, 0.68, 0.025, 0, 'sine', 35);
    tone(root * 0.5, 0.65, 0.015, 0.12, 'triangle', root * 0.5);
    if (level >= 4) {
      [1, 1.5, 2, 3].forEach((k, i) => tone(root * k, 0.7, 0.012, 0.34 + i * 0.075, 'sine'));
      tone(95, 0.35, 0.018, 0.31, 'triangle', 55);
    }
  }
  if (upgraded) tone(520, 0.38, 0.018, 0, 'sine', 1040);
}

function needsExam() {
  return !!life.application && [15, 18].includes(STAGES[index][0]);
}

function openExam() {
  transition('examSelect');
  $('machine').hidden = true;
  $('result').hidden = true;
  $('battle').hidden = true;
  $('fork').hidden = true;
  $('jobPanel').hidden = true;
  $('examPanel').hidden = false;
  $('examBoard').hidden = true;
  $('examChoices').hidden = false;
  $('spin').hidden = true;
  $('examTag').textContent = 'ENTRANCE EXAM';
  const cfg = EXAM_CONFIG[life.application];
  $('examTitle').textContent = cfg.name + ' · 志望校選択';
  $('examChoices').replaceChildren();
  examHint(cfg);
  const rates = VIEWER ? null : admission(cfg, stats, index + 1);
  cfg.schools.forEach(([name, line], i) => {
    const b = document.createElement('button'),
      title = document.createElement('b'),
      sub = document.createElement('span');
    b.className = 'forkchoice';
    title.textContent = name;
    sub.textContent = line + ' / ' + cfg.subjects.length * 100 + ' 点以上で合格' + (i === 2 ? ' · 高難度' : '');
    b.dataset.icon = ['book', 'school', 'scholar'][i];
    b.append(iconElement(b.dataset.icon), title, sub);
    if (rates) {
      const { label, fraction } = rates[i];
      const chip = make('strong', 'likelihood', label);
      chip.prepend(make('small', '', '合格率'));
      b.style.setProperty('--pass-rate', 100 * fraction + '%');
      b.append(chip);
    }
    b.append(iconElement('next'));
    b.onclick = () => {
      if (phase !== 'examSelect') return;
      audio.chord('exam');
      prepareExam(cfg, name, line, i);
    };
    $('examChoices').append(b);
  });
}
function prepareExam(cfg, name, line, level) {
  transition('examReady');
  examState = {
    cfg,
    name,
    line,
    level,
    edu: life.application,
    scores: null,
    slots: [],
    boost: null,
    positions: [],
  };
  $('examTitle').textContent = cfg.name + ' · ' + name;
  $('examChoices').hidden = true;
  $('examHint')?.remove();
  $('examBoard').hidden = false;
  $('examTarget').textContent = line + '点';
  paintScore(0);
  $('examTotal').textContent = '— / ' + cfg.subjects.length * 100;
  $('examOutcome').textContent = '試験開始';
  $('examOutcome').removeAttribute('data-pass');
  $('examPanel').removeAttribute('data-boost');
  $('examPanel').removeAttribute('data-verdict');
  $('examBoard').removeAttribute('data-final');
  $('examOutcome').removeAttribute('data-exact');
  $('scorePath').removeAttribute('data-live');
  $('examBoostLayer').hidden = true;
  scoreNote('各科目100点満点', '能力と運、当日の出来で得点が決まる');
  $('examSlots').replaceChildren();
  cfg.subjects.forEach((subject) => {
    const box = document.createElement('div'),
      label = document.createElement('label'),
      glass = document.createElement('div'),
      canvas = document.createElement('canvas'),
      small = document.createElement('small');
    box.className = 'examslot';
    box.style.setProperty(
      '--subject',
      {
        国語: '#dd8c91',
        数学: '#8bbdf2',
        英語: '#c4a2e5',
        理科: '#91d5b0',
        社会: '#e7b278',
        面接: '#e6c780',
        実技: '#81cbd1',
        基礎学力: '#a2b9e7',
      }[subject],
    );
    label.textContent = subject;
    glass.className = 'examglass';
    canvas.setAttribute('aria-label', subject + ' 得点リール');
    small.textContent = '未採点';
    glass.append(canvas);
    box.append(label, glass, small);
    $('examSlots').append(box);
    examState.slots.push({ box, canvas, small, dial: markingDial(canvas), settled: false });
    examState.positions.push(null);
  });
  $('spin').hidden = false;
  $('spin').dataset.skip = 'false';
  $('spin').textContent = 'EXAM SPIN';
  $('spin').disabled = false;
  clock.requestAnimationFrame(() => redrawExam());
}

function redrawExam() {
  if (!examState || $('examPanel').hidden || $('examBoard').hidden) return;
  examState.slots.forEach((s) => s.dial.resize());
}
const examObserver = new ResizeObserver(redrawExam);
examObserver.observe($('examSlots'));
window.addEventListener('resize', redrawExam);
function markCell(s, i) {
  const v = s.scores[i],
    { box, small, canvas } = s.slots[i];
  const grade = examFrameGrade(true, v);
  box.dataset.done = 'true';
  box.dataset.grade = String(grade);
  small.replaceChildren(String(v), make('span', 'outOf', ' / 100'), '点');
  canvas.setAttribute('aria-label', s.cfg.subjects[i] + '　' + v + '点');
  return grade;
}
function scoreNote(top, bottom) {
  $('examDetail').replaceChildren(make('span', '', top), make('span', '', bottom));
}
function bonusNote(s) {
  return s.boost?.add ? s.boost.name + ' · 各科目＋' + s.boost.add + '点' : '';
}
function markVerdict(s) {
  $('examBoard').removeAttribute('data-final');
  $('scorePath').removeAttribute('data-live');
  $('examPanel').dataset.verdict = s.pass ? 'pass' : 'fail';
  $('examOutcome').dataset.pass = String(s.pass);
  $('examOutcome').dataset.exact = String(s.line === s.total);
  $('examOutcome').textContent = verdict(s.line, s.total);
  if (s.pass) scoreNote(bonusNote(s) || s.name + 'へ進学決定！', '次の3回は知力と運の抽選を強化');
  else scoreNote(bonusNote(s) || '今回は進学せず、次の一歩へ', eduText() + 'ルートで就職を目指そう');
}

function examSpin() {
  if (phase !== 'examReady') return;
  soundUnlock();
  audio.pull();
  transition('examSpin');
  skipRequested = false;
  setSkip(true);
  const s = examState;
  const demo = VIEWER && demoCase?.type === 'exam';
  const digits = reserved?.scores
    ? reserved.digits
    : demo
      ? null
      : Array.from({ length: 2 + s.cfg.subjects.length }, () => random1000());
  s.boost =
    reserved?.boost != null
      ? EXAM_BOOSTS[reserved.boost]
      : VIEWER && demoCase?.type === 'exam'
        ? EXAM_BOOSTS[demoCase.boost]
        : selectExamBoost(stats, index + 1, digits[0], digits[1]);
  s.scores = reserved?.scores
    ? reserved.scores
    : VIEWER && demoCase?.type === 'exam'
      ? demoExamScores(s.cfg.subjects.length, s.line, demoCase.verdict)
      : s.cfg.subjects.map((subject, i) => examPoints(subject, stats, index + 1, digits[i + 2], s.boost));
  if (!reserve({ boost: EXAM_BOOSTS.indexOf(s.boost), scores: s.scores, digits })) return handOver();
  const fast = quickPace || reduced,
    start = clock.performance.now(),
    lead = s.boost.duration ? (fast ? 450 : s.boost.duration + 350) : 0,
    times = s.scores.map((_, i) => (fast ? 180 + i * 90 : 1350 + i * 510 + (i === s.scores.length - 1 ? 700 : 0))),
    sum = s.scores.reduce((a, b) => a + b, 0),
    near = Math.abs(sum - s.line) <= 15,
    end = times.at(-1) + (fast ? 80 : near ? 1250 : 800),
    locked = s.scores.map(() => false);
  let rolling = false;
  if (lead) {
    $('examBoostLayer').hidden = false;
    $('examBoostLayer').dataset.kind = s.boost.kind;
    $('examBoostName').textContent = s.boost.name;
    $('examBoostQuote').textContent =
      s.boost.kind === 'blue'
        ? '今日はやれる気がする…！'
        : s.boost.kind === 'gold'
          ? '今までで一番の出来だ！'
          : '本気を超えた集中状態！';
    $('examBoostEffect').textContent = '全科目 +' + s.boost.add + '点 · 得点が安定';
    $('examPanel').dataset.boost = s.boost.kind;
    $('examOutcome').textContent = s.boost.name + ' 発動';
    if (!reduced) cueAudio(s.boost.kind === 'blue' ? 1 : s.boost.kind === 'gold' ? 4 : 5, false);
  }
  function tick(now) {
    if (phase !== 'examSpin' || examState !== s) return;
    const elapsed = skipRequested ? lead + end + 1 : tempo(now - start);
    if (elapsed < lead) {
      examBoostArt(s.boost, Math.min(0.999, elapsed / lead));
      frame = clock.requestAnimationFrame(tick);
      return;
    }
    if (!rolling) {
      rolling = true;
      $('examBoostLayer').hidden = true;
      $('examOutcome').textContent = '採点中…';
      $('scorePath').dataset.live = 'true';
      redrawExam();
      scoreNote(bonusNote(s) || '各科目100点満点', '左の科目から順番に得点が確定');
    }
    const t = elapsed - lead;
    for (let i = 0; i < s.scores.length; i++) {
      const slot = s.slots[i];
      if (slot.settled) continue;
      const mark = markFrame(t, times[i], s.scores[i], i, reduced || skipRequested);
      if (!mark) continue;
      slot.dial.draw(mark);
      s.positions[i] = mark.position;
      if (mark.kind === 'done') {
        slot.settled = !mark.hit;
        if (!locked[i]) {
          locked[i] = true;
          const grade = markCell(s, i);
          if (!skipRequested) {
            audio.detent(i, grade + 1, i);
            if (grade >= 2) fx.burst(s.slots[i].canvas, { level: 1 });
            if (grade >= 2)
              [392, 523, grade >= 3 ? 784 : 659, 1047]
                .slice(0, grade)
                .forEach((f, j) => tone(f, 0.22, 0.023, j * 0.09, 'triangle'));
          }
        }
      }
    }
    const total = s.scores.reduce((sum, v, i) => sum + (locked[i] ? v : 0), 0);
    const count = locked.filter(Boolean).length;
    if (count !== s.shown) {
      s.shown = count;
      $('examTotal').textContent = total + ' / ' + s.scores.length * 100;
      paintScore(total);
      if (count > 0 && !skipRequested) {
        const left = locked.length - count;
        const status = standing(s.line, total, left);
        $('examOutcome').textContent = left || near ? status.text : '結果発表…';
        $('examBoard').dataset.final = String(status.tense);
        if (status.tense && !fast) audio.countdown();
      }
    }
    if (t < end) {
      frame = clock.requestAnimationFrame(tick);
      return;
    }
    if (skipRequested) silence();
    s.total = total;
    s.pass = total >= s.line;
    life.application = null;
    if (s.pass) {
      life.edu = s.edu;
      life.school = s.name;
      battleBonus.push({ ids: [1, 5], until: index + 3 });
    } else {
      life.school = '';
      if (s.edu === 'h') life.edu = 'm';
      else life.edu = 'h';
    }
    const result = {
      title: s.cfg.name + '・' + s.name,
      subjects: s.cfg.subjects.slice(),
      scores: s.scores.slice(),
      total,
      max: s.scores.length * 100,
      line: s.line,
      pass: s.pass,
      boost: s.boost.kind,
      boostAdd: s.boost.add,
      level: s.level,
      digits,
    };
    life.exams.push(result);
    log.at(-1).exam = result;
    updateEdu();
    transition('examResult');
    if (s.pass) {
      fx.burst($('examPanel'), { level: 2, all: true });
      audio.chord('success');
    }
    markVerdict(s);
    if (s.line === s.total && !skipRequested) audio.seal();
    $('spin').dataset.skip = 'false';
    $('spin').textContent = '次の運命へ';
    [s.pass ? 392 : 220, s.pass ? 523 : 196, s.pass ? 784 : 165].forEach((f, i) =>
      tone(f, 0.28, 0.035, i * 0.12, 'triangle'),
    );
  }
  frame = clock.requestAnimationFrame(tick);
}

function challengeAt(age) {
  if (age === 18 && life.application) return null;
  return runChallenges[age] || null;
}
function needsBattle() {
  const age = STAGES[index][0];
  return !battleCompleted.has(age) && !!challengeAt(age);
}

function hasBattleBoost(i) {
  return battleBonus.some((b) => index <= b.until && b.ids.includes(i));
}
function effectiveBoost(i) {
  return !!boosts[i] || hasBattleBoost(i);
}
function currentTable(active, i) {
  return growthTable(active, !!boosts[i], hasBattleBoost(i));
}

function nextStage() {
  if (index === STAGES.length - 1) {
    openJob();
    return;
  }
  index++;
  stageView();
}

function openBattle(existing, staged = null) {
  setReach(false);
  const config = challengeAt(STAGES[index][0]);
  const target = existing ?? targetAt(index, random1000());
  const base = staged ? target + staged.margin - staged.bonus : contestBase(config, stats);
  $('battle').querySelector('.dev').textContent = 'LIFE CONTEST · ' + STAGES[index][0] + '歳';
  const state = (battleState = { config, base, target, bonus: null, win: null });
  transition('battleReady');
  $('machine').hidden = true;
  $('battle').hidden = false;
  $('battle').removeAttribute('data-win');
  delete $('battle').dataset.eventPhase;
  $('battle').dataset.scene = config.scene;
  $('battle').style.setProperty('--event-color', config.color);
  $('battleTitle').textContent = config.title;
  $('contestVenueName').textContent = config.venue;
  $('battleFormula').textContent =
    config.ids.map((i, j) => labels[i] + ' ' + Math.round(config.mix[j] * 100) + '%').join(' ＋ ') + ' ＋ 1〜20点';
  $('battleTarget').textContent = target;
  $('result').hidden = true;
  $('spin').dataset.skip = 'false';
  $('spin').disabled = false;
  court.open(state);
  battleText(state);
  clock.requestAnimationFrame(() => {
    if (phase !== 'battleReady' || state !== battleState) return;
    court.draw({ phase: 'ready', action: 0, lead: 0, count: 0, dial: null });
  });
}
function battleText(state) {
  const { banner, message, reward, need } = notice(state, index);
  const ready = state.win === null;
  $('contestBanner').textContent = ready && VIEWER ? '演出テスト' : banner;
  $('battlePlayer').textContent = state.base + (ready ? 0 : state.bonus);
  $('battleMessage').textContent = message;
  $('battleReward').textContent = reward;
  $('battleReel').setAttribute('aria-label', ready ? '抽選前。1から20点' : '加点 ' + state.bonus + '点');
  $('contestCanvas').setAttribute(
    'aria-label',
    state.config.title +
      '。' +
      (need > 20 ? '突破には21点以上が必要' : need <= 1 ? 'すべての出目で突破' : need + '点以上のランプが金色'),
  );
  if (!ready) {
    $('battle').dataset.eventPhase = 'result';
    $('battle').dataset.win = String(state.win);
  }
}
function battleSpin() {
  if (phase !== 'battleReady') return;
  soundUnlock();
  audio.pull();
  transition('battleSpin');
  skipRequested = false;
  setSkip(true);
  const state = battleState;
  state.bonus =
    reserved?.bonus ?? (VIEWER && demoCase?.type === 'contest' ? demoCase.bonus : scoreBonus(random1000()));
  if (!reserve({ bonus: state.bonus })) return handOver();
  const start = clock.performance.now();
  const fast = reduced || quickPace,
    need = state.target - state.base;
  const margin = state.bonus - need;
  let shown = -1,
    previous = '',
    lastSound = -Infinity,
    lastDraw = -Infinity;
  function tick(now) {
    if (phase !== 'battleSpin' || battleState !== state) return;
    const skip = skipRequested;
    const beat = contestBeat(skip ? Infinity : tempo(now - start), state.bonus, need, fast, reduced);
    if (beat.phase !== 'result') {
      const change = previous !== beat.phase;
      const paint = !reduced && (change || beat.count !== shown || now - lastDraw >= 1000 / 40);
      if (change) {
        $('battle').dataset.eventPhase = beat.phase;
        if (beat.phase === 'spin' && !fast) cueAudio(1, false);
        if (beat.phase === 'count') {
          $('contestBanner').textContent = '集計中';
          $('battleMessage').textContent = state.base + '点 ＋ ' + state.bonus + '点';
          $('battleReel').setAttribute('aria-label', '加点 ' + state.bonus + '点');
          audio.tally(0, false, true);
        }
      }
      if (beat.count !== shown) {
        $('battlePlayer').textContent = state.base + beat.count;
        const crossing = shown < need && beat.count >= need;
        if (beat.count > 0 && (now - lastSound > 52 || crossing)) {
          lastSound = now;
          audio.tally(beat.count, crossing);
        }
        shown = beat.count;
      }
      if (paint) lastDraw = now;
      if (!reduced || change) court.draw(beat, 0, paint);
      previous = beat.phase;
      frame = clock.requestAnimationFrame(tick);
      return;
    }
    if (skip) silence();
    state.win = margin >= 0;
    battleCompleted.add(STAGES[index][0]);
    if (state.win) battleBonus.push({ ids: state.config.reward.slice(), until: index + 3 });
    log.at(-1).battle = {
      title: state.config.title,
      base: state.base,
      bonus: state.bonus,
      target: state.target,
      win: state.win,
    };
    transition('battleResult');
    battleText(state);
    audio.fanfare(margin);
    const celebrate = state.win && !skip && !fast;
    if (state.win)
      fx.burst($('contestCanvas'), { all: true, level: margin === 0 ? 3 : 2, color: state.config.color });
    beat.dial.hit = 0;
    court.draw(beat, celebrate ? 0 : 1);
    if (celebrate) {
      const at = clock.performance.now();
      lastDraw = at;
      function awardFrame(now) {
        if (phase !== 'battleResult' || battleState !== state) return;
        const t = Math.min(1, tempo(now - at) / 1750);
        if (t === 1 || now - lastDraw >= 1000 / 40) {
          court.draw(beat, t);
          lastDraw = now;
        }
        if (t < 1) frame = clock.requestAnimationFrame(awardFrame);
      }
      frame = clock.requestAnimationFrame(awardFrame);
    }
  }
  frame = clock.requestAnimationFrame(tick);
}
function openJob() {
  jobState = null;
  $('jobCinema').hidden = true;
  $('examPanel').hidden = true;
  delete $('jobPanel').dataset.tier;
  transition('jobReady');
  $('machine').hidden = true;
  $('fork').hidden = true;
  $('battle').hidden = true;
  $('result').hidden = true;
  $('jobPanel').hidden = false;
  $('spin').hidden = false;
  $('spin').dataset.skip = 'false';
  $('spin').textContent = 'FINAL SPIN';
  $('spin').disabled = false;
  $('jobPanel').style.setProperty('--job-color', '#d8c8a5');
  $('jobName').removeAttribute('aria-label');
  showOffers();
  $('jobPanel').dataset.state = 'ready';
  $('chapter').textContent = '最終就職スロット';
  $('odds').disabled = false;
  clock.requestAnimationFrame(() => {
    if (phase === 'jobReady') jobReel.draw(['？'], 0);
  });
}

function jobSpin() {
  if (phase !== 'jobReady') return;
  soundUnlock();
  if (VIEWER) audio.pull();
  else audio.paper();
  mail.open(quickPace || VIEWER);
  transition('jobSpin');
  skipRequested = false;
  setSkip(true);
  const draw = reserved?.job ? reserved.draw : VIEWER ? null : random1000() * 1000 + random1000();
  const job = reserved?.job
      ? JOBS[reserved.job - 1]
      : VIEWER && demoCase?.type === 'job'
        ? JOBS.find((j) => j.id === demoCase.jobId)
        : drawJob(life.edu, stats, draw / 1000000, log),
    visuals = eligibleJobs(life.edu, stats, log)
      .filter((x) => x.job.rarity !== 'SECRET')
      .map((x) => x.job.name),
    visualRoll = reserved?.visualRoll ?? (VIEWER && demoCase?.type === 'job' ? demoCase.roll : random1000()),
    plan = jobVisualPlan(job, visuals, visualRoll),
    state = { job, plan, start: clock.performance.now(), p: 0 };
  jobState = state;
  const parallel = reserved?.job
    ? reserved.parallel
    : VIEWER
      ? null
      : capture(log, draw, runForks, runChallenges, random1000);
  if (!reserve({ job: job.id, visualRoll, draw, parallel })) return handOver();
  const fast = quickPace || reduced,
    lead = plan.tease && !fast ? 1200 : 0,
    duration = fast ? 450 : plan.revival ? 4700 : 3200,
    revealTime = fast ? 0 : plan.tier >= 3 ? 1700 : plan.tier === 2 ? 750 : 250,
    stop = 23;
  let last = -1,
    hit = false,
    suspended = false,
    reignited = false,
    teaseSound = false,
    cinemaSound = false;
  $('jobPanel').dataset.state = 'spin';
  $('jobHeadline').textContent = '最終就職スロット';
  $('jobRarity').textContent = '抽選中';
  $('offers').hidden = true;
  $('jobName').textContent = '';
  $('jobMessage').textContent = 'あなたの未来は…';
  function tick(now) {
    if (phase !== 'jobSpin' || jobState !== state) return;
    // A rare prelude covers the whole glass. Let the wax seal clear it first.
    const t = skipRequested
      ? lead + duration + revealTime + 1
      : tempo(now - state.start - (lead && !VIEWER ? 315 : 0));
    if (!skipRequested && lead && !VIEWER && now - state.start < 315) {
      frame = clock.requestAnimationFrame(tick);
      return;
    }
    if (t < lead) {
      $('jobCinema').hidden = false;
      $('jobCinemaTag').textContent = 'DESTINY CHANCE';
      $('jobCinemaText').textContent = '新たな扉が開く…';
      jobCinemaArt(t / lead, 0, 'tease');
      if (!teaseSound) {
        teaseSound = true;
        cueAudio(1, false);
      }
      frame = clock.requestAnimationFrame(tick);
      return;
    }
    const u = Math.min(1, (t - lead) / duration);
    if (u < 1) {
      $('jobCinema').hidden = true;
      let p = stop * easeOut(u);
      if (plan.revival && !fast) {
        if (u >= 0.57 && u < 0.73 && !suspended) {
          suspended = true;
          $('jobPanel').dataset.state = 'hush';
          $('jobRarity').textContent = '…？';
          audio.suspense(false);
        }
        if (u >= 0.73 && !reignited) {
          reignited = true;
          $('jobPanel').dataset.state = 'second';
          $('jobRarity').textContent = '再始動！';
          audio.suspense(true);
          fx.burst($('jobCanvas'), { level: 2 });
        }
        const pre = stop - plan.revival;
        if (u < 0.57) p = pre * easeOut(u / 0.57);
        else if (u < 0.73) p = pre;
        else {
          const a = ((u - 0.73) / 0.27) * plan.revival,
            j = Math.min(plan.revival - 1, Math.floor(a));
          p = pre + j + easeInOut(Math.min(1, (a - j) / 0.75));
        }
      }
      state.p = p;
      jobReel.draw(plan.strip, p);
      const n = Math.round(p);
      if (n !== last) {
        last = n;
        if (n > 0 && n < stop && (!fast || n % 4 === 0)) audio.travel(n, reignited);
      }
      frame = clock.requestAnimationFrame(tick);
      return;
    }
    if (!hit) {
      hit = true;
      state.p = stop;
      jobReel.draw(plan.strip, stop, plan.tier);
      $('jobPanel').dataset.tier = String(plan.tier);
      $('jobPanel').dataset.state = 'hit';
      $('jobPanel').style.setProperty('--job-color', RC[plan.tier]);
      $('jobRarity').textContent = job.rarity;
      $('jobName').textContent = job.name;
      if (!skipRequested) {
        audio.travel(stop, true);
        cueAudio(Math.min(5, plan.tier + 1), false);
      }
    }
    if (t < lead + duration + revealTime && plan.tier >= 2) {
      $('jobCinema').hidden = false;
      $('jobCinemaTag').textContent = job.rarity + ' · DESTINY';
      $('jobCinemaText').textContent = job.name;
      jobCinemaArt((t - lead - duration) / revealTime, plan.tier, 'reveal');
      if (!cinemaSound) {
        cinemaSound = true;
        tone(392, 0.5, 0.03, 0, 'triangle', 784);
      }
      frame = clock.requestAnimationFrame(tick);
      return;
    }
    $('jobCinema').hidden = true;
    if (skipRequested) silence();
    if (journal.refreshSave()) return handOver();
    life.job = job;
    life.parallel = parallel;
    life.fresh = VIEWER ? demoCase?.fresh !== false : journal.record(cardData());
    refreshBook();
    transition('jobResult');
    $('jobRarity').textContent = job.rarity + (life.fresh ? ' · NEW' : '');
    $('jobMessage').textContent = job.comment;
    $('spin').dataset.skip = 'false';
    $('spin').textContent = '結果を見る';
    audio.chord(life.fresh ? 'new' : 'final');
    fx.burst($('jobPanel'), { level: plan.tier >= 3 ? 3 : 2, all: true, color: RC[plan.tier] });
  }
  frame = clock.requestAnimationFrame(tick);
}
window.addEventListener('resize', () => mail.cancel());

// A stable checkpoint has the pre-roll values plus the complete, immutable draw.
// Resuming an interrupted animation can replay it, but cannot award it twice.
function reserve(data) {
  reserved = data;
  return VIEWER || !journal.save || journal.checkpoint({ ...journal.save, reserved: data });
}
function checkpoint() {
  return journal.checkpoint({
    key: runId,
    hit,
    phase,
    index,
    stats,
    log,
    life,
    routeLog,
    bonuses: battleBonus,
    reserved,
    forks: Object.fromEntries(
      Object.entries(runForks).map(([age, s]) => [
        age,
        s.dealt?.map(([name]) => ACTIVITIES.findIndex(([n]) => n === name)) ?? [],
      ]),
    ),
    contests: Object.fromEntries(Object.entries(runChallenges).map(([age, c]) => [age, CONTESTS.indexOf(c)])),
    exam: examState ? { edu: examState.edu, level: examState.level } : null,
    battle: battleState ? { target: battleState.target } : null,
    feverMode,
    feverChain,
  });
}
function restore() {
  if (VIEWER) return;
  if (journal.refreshSave()) refreshBook();
  const data = journal.save;
  if (!data) return;
  soundUnlock();
  abortSpin();
  try {
    const state = JSON.parse(JSON.stringify(data));
    index = state.index;
    stats = state.stats;
    log = state.log;
    life = state.life;
    runId = state.key;
    routeLog = state.routeLog;
    routeName = routeLog.at(-1)?.name || '';
    battleBonus = state.bonuses;
    chosen = new Set(routeLog.map((x) => x.age));
    boosts = labels.map((l, i) => !!routeLog.at(-1)?.ids.includes(i));
    battleCompleted = new Set(log.filter((x) => x.battle).map((x) => x.age));
    runForks = {};
    runChallenges = {};
    for (const [age, offers] of Object.entries(state.forks)) {
      runForks[age] = { title: '何に力を入れる？', options: ACTIVITIES };
      if (offers.length) runForks[age].dealt = offers.map((i) => ACTIVITIES[i]);
    }
    for (const [age, n] of Object.entries(state.contests)) runChallenges[age] = CONTESTS[n];
    feverMode = state.feverMode;
    feverChain = state.feverChain;
    examState = battleState = jobState = null;
    positions = log.at(-1)?.v.map((n) => n - 1) ?? six(0);
    reserved = state.reserved;
    $('game').hidden = false;
    stageView();
    const key = state.phase;
    if (key === 'result') {
      const last = log.at(-1);
      rankUps = stats.map((n, i) => rankFor(n) !== rankFor(n - last.v[i]));
      const finalRoll = (hit = data.hit ?? []);
      letters.forEach((l, i) => reels.setFeverSlot(i, last.fever || finalRoll[i] ? l : ''));
      showGrowthResult();
    } else if (key === 'examSelect') openExam();
    else if (key === 'examReady' || key === 'examResult') {
      const { edu, level } = state.exam,
        cfg = EXAM_CONFIG[edu];
      life.application = edu;
      openExam();
      prepareExam(cfg, ...cfg.schools[level], level);
      if (key === 'examResult') {
        const e = log.at(-1).exam;
        life.application = null;
        const s = examState;
        s.positions = e.scores.map((n) => 202 + n);
        s.scores = e.scores;
        s.slots.forEach(({ dial }, i) => {
          markCell(s, i);
          dial.draw(markFrame(1, 0, e.scores[i], i, true));
        });
        s.pass = e.pass;
        s.total = e.total;
        s.boost = EXAM_BOOSTS.find((b) => b.kind === e.boost);
        $('examTotal').textContent = e.total + ' / ' + e.max;
        paintScore(e.total);
        markVerdict(s);
        transition('examResult');
      }
    } else if (key === 'battleReady' || key === 'battleResult') {
      openBattle(state.battle.target);
      if (key === 'battleResult') {
        const e = log.at(-1).battle,
          s = battleState;
        s.base = e.base;
        s.bonus = e.bonus;
        s.win = e.win;
        battleText(s);
        transition('battleResult');
        clock.requestAnimationFrame(() => {
          if (phase === 'battleResult' && battleState === s)
            court.draw(contestBeat(Infinity, e.bonus, e.target - e.base, true, true), 1);
        });
      }
    } else if (key.startsWith('job')) {
      openJob();
      if (key === 'jobResult') {
        life.job = JOBS[life.job.id - 1];
        const job = life.job;
        const plan = jobVisualPlan(job, [], 0);
        jobState = { plan, p: 23, job };
        $('offers').hidden = true;
        $('jobPanel').dataset.state = 'hit';
        $('jobPanel').dataset.tier = String(plan.tier);
        $('jobPanel').style.setProperty('--job-color', RC[plan.tier]);
        $('jobRarity').textContent = job.rarity + (life.fresh ? ' · NEW' : '');
        $('jobName').textContent = job.name;
        $('jobMessage').textContent = job.comment;
        transition('jobResult');
      }
    }
    // Reading a run never claims or rewrites it. Either tab can take the
    // next action. The first actual change becomes the new checkpoint.
    savedView = true;
    audio.chord('ready');
    if (reserved) fx.notify('前回と同じ抽選結果を、もう一度再生できます。');
  } catch {
    transition('intro');
    fx.notify('中断したデータを読み込めません。新しい人生を始められます。', 4800);
  }
}

let menu = false,
  hidden = false,
  ownPause = false,
  held = null;
let disposeSheet = null;
function clearSheet() {
  disposeSheet?.();
  disposeSheet = null;
  const body = $('dialogbody');
  // All exports use a separate print canvas. Release the visible copy,
  // including any album card, as soon as the view changes.
  for (const canvas of body.querySelectorAll('canvas')) {
    if (canvas.width > 1 || canvas.height > 1) canvas.width = canvas.height = 1;
  }
  body.replaceChildren();
  body.className = '';
  body.style.removeProperty('--rare');
}
function dialog(title, kind = '', dispose = null) {
  const box = $('dialog');
  $('dialogtitle').textContent = title;
  const out = $('dialogbody');
  clearSheet();
  disposeSheet = dispose;
  out.className = kind;
  out.scrollTop = 0;
  if (!box.open) {
    box.showModal();
    ownPause = true;
    room?.pause();
  }
  return out;
}
function tryResume() {
  if (!menu && !ownPause && !hidden && !document.hidden) room?.resume();
}
function closeDialog() {
  if ($('dialog').open) $('dialog').close();
  if (!$('dialog').open) clearSheet();
  ownPause = false;
  tryResume();
}
$('dialog').addEventListener('close', () => {
  // Native Escape can close the dialog directly. A later close event
  // must not dispose a new sheet opened by another action.
  if (!$('dialog').open) {
    clearSheet();
    ownPause = false;
    tryResume();
  }
});
$('dialog').onclick = (e) => {
  if (e.target !== $('dialog')) return;
  const r = e.target.getBoundingClientRect();
  if (e.clientX < r.x || e.clientX > r.right || e.clientY < r.y || e.clientY > r.bottom) closeDialog();
};
$('close').onclick = closeDialog;
// A background tab might still show an earlier turn, including a stopped
// reel. Keep the newer run, relinquish the old controls and explain why.
function handOver() {
  // The shared menu checks a shortcut's visibility before the render
  // microtask. Do not let that click reach controls for the old run.
  $('game').hidden = true;
  closeDialog();
  release();
  abortSpin();
  savedView = false;
  reserved = null;
  $('examBoostLayer').hidden = true;
  $('jobCinema').hidden = true;
  transition('intro');
  fx.notify(
    journal.save
      ? '別のタブで進みました。「つづきから」で最新の場面に戻れます。'
      : '別のタブでこの人生が終わりました。記録はアルバムから確認できます。',
    4300,
  );
}
function refreshRun() {
  if (!journal.refreshSave()) return false;
  if (phase === 'intro' || phase === 'ending') {
    if ($('dialog').open && $('dialogbody').classList.contains('confirm')) {
      closeDialog();
      fx.notify('別のタブで進行が変わりました。最新の記録を表示します。', 3500);
    }
    refreshBook();
  } else handOver();
  return true;
}
function start() {
  if (VIEWER) return openEffects();
  if (refreshRun()) return;
  closeDialog();
  soundUnlock();
  begin();
  audio.chord('start');
}
function askReset() {
  if (refreshRun()) return;
  if (!journal.save && (phase === 'intro' || phase === 'ending')) return start();
  const d = dialog('新しい人生を始める', 'confirm');
  const a = make('button', 'secondary', phase === 'intro' || phase === 'ending' ? 'キャンセル' : '続ける'),
    b = make('button', 'primary', '最初から遊ぶ');
  d.append(make('p', '', '進行中の人生を終了します。集めた職業とアルバムは残ります。'), b, a);
  a.onclick = closeDialog;
  b.onclick = start;
}
function paceLabel() {
  $('pace').textContent = reduced ? '控えめ' : paceNames[journal.pace];
  $('pace').setAttribute('aria-label', '演出の速さ　' + (reduced ? '動き少なめ' : paceNames[journal.pace]));
}
$('pace').onclick = () => {
  if (midRoll()) return;
  if (reduced) {
    fx.notify('端末の「視差効果を減らす」設定に合わせて、短い演出で再生中です。');
    return;
  }
  journal.pace = (journal.pace + 1) % 3;
  quickPace = journal.pace === 1;
  paceLabel();
  audio.tone(600 + journal.pace * 96, 0.12, 0.05);
  fx.notify(
    ['標準のテンポで再生', '抽選を短く、テンポよく再生', 'カットインと逆回転をじっくり楽しむ'][journal.pace],
    1350,
  );
};
function engage() {
  if (VIEWER) return openEffects();
  if (phase === 'intro') return journal.save ? restore() : start();
  if (phase === 'ready' || phase.endsWith('Ready')) spin();
}
const lever = $('lever');
const canPick = () => phase === 'spin' && !clock.paused && !menu && !$('dialog').open;
function selectReel(i) {
  if (canPick() && projection?.brake(i)) trail.press(i);
}
let ratchet = 0;
function loadSpring(pull) {
  const button = $('spin');
  reels.wind(pull);
  if (!pull) {
    button.style.removeProperty('--charge');
    ratchet = 0;
    return;
  }
  button.style.setProperty('--charge', String(pull));
  const tooth = Math.floor(pull * 3);
  if (tooth > ratchet && tooth < 3) {
    soundUnlock();
    audio.tone(148 + 112 * tooth, 0.067, 0.037, 0, 'triangle', 134);
    ratchet = tooth;
  }
}
const releaseSweep = sweep($('reels'), canPick, selectReel, {
  button: $('spin'),
  ready: () => !VIEWER && phase === 'ready' && !held && !menu && !clock.paused && !$('dialog').open,
  wind: loadSpring,
  launch() {
    ratchet = 0;
    $('spin').style.removeProperty('--charge');
    spin();
  },
  ink: trail.ink,
  inspect: (i) => shelf.odds(i),
});
function release(commit = false) {
  mail.cancel();
  releaseSweep();
  trail.rest();
  const old = held;
  held = null;
  if (!old) return;
  if (old.el === lever && commit !== true && phase === 'ready') reels.wind(0);
  if (old.el.hasPointerCapture(old.id)) old.el.releasePointerCapture(old.id);
  old.el.style.removeProperty('--draw');
  old.el.classList.remove('pulling');
}
for (const el of [lever, $('showcase')]) {
  el.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || held || clock.paused) return;
    soundUnlock();
    el.setPointerCapture(e.pointerId);
    held = { el, x: e.clientX, y: e.clientY, id: e.pointerId, last: 0 };
    el.classList.add('pulling');
  };
  el.onpointermove = (e) => {
    if (!held || held.id !== e.pointerId) return;
    const q = Math.min(1, Math.max(0, (e.clientY - held.y) / 48));
    el.style.setProperty('--draw', q);
    if (el === lever && phase === 'ready') reels.wind(q);
    if (Math.floor(q * 4) > held.last) {
      held.last = Math.floor(q * 4);
      audio.tone(165 + q * 150, 0.09, 0.041, 0, 'triangle', 115);
    }
  };
  el.onpointerup = (e) => {
    if (!held || held.id !== e.pointerId) return;
    const y = e.clientY - held.y,
      x = Math.abs(e.clientX - held.x);
    const valid = (y > 14 && x < 69) || (Math.abs(y) < 11 && x < 15);
    release(valid);
    if (valid) engage();
  };
  el.onlostpointercapture = el.onpointercancel = release;
  el.onclick = (e) => {
    if (!e.detail) engage();
  };
}
$('start').onclick = askReset;
$('again').onclick = askReset;
$('harborEnd').hidden = VIEWER;
$('harborEnd').onclick = () => {
  if (phase === 'ending' && !VIEWER) atlas.open(cardData());
};
$('otherLife').onclick = () => {
  if (phase === 'ending') other.open(cardData());
};
$('peek').onclick = () => {
  if (phase !== 'result' || VIEWER || clock.paused) return;
  replay.open({ log }, () => {
    if (refreshRun()) return;
    city(index);
    audio.scene('result', index, feverActive);
    clock.requestAnimationFrame(reels.resize);
    $('peek').focus({ preventScroll: true });
  });
};
$('ticket').onclick = () => {
  if (phase === 'ending') replay.open(cardData());
};
$('continueGame').onclick = restore;
$('toTitle').onclick = () => {
  abortSpin();
  transition('intro');
};
$('reset').onclick = askReset;
$('spin').onclick = spin;
$('instant').onclick = () => projection?.skip();
$('machine').onclick = () => {
  if (phase === 'spin') projection?.brake();
};
$('history').onclick = $('endhistory').onclick = () => shelf.history(log);
$('rules').onclick = shelf.rules;
$('album').onclick = () => shelf.album();
$('endAlbum').onclick = () => shelf.album($('endAlbum').dataset.tab, runId);
$('odds').onclick = () => (phase.startsWith('job') ? shelf.prospects() : shelf.odds());
$('offers').onclick = () => {
  if (phase === 'jobReady') shelf.prospects();
};
$('pinned').onclick = () => {
  if (journal.pin) shelf.entry(journal.pin);
};
for (const id of ['bookStart', 'bookGame', 'bookEnd']) $(id).onclick = () => shelf.book();
$('saveCard').onclick = () => shelf.download(cardData(), $('sharestatus'));
$('share').onclick = () => shelf.share(cardData(), $('sharestatus'));
$('sound').onclick = () => {
  const on = audio.toggle();
  $('sound').textContent = on ? '音 ON' : '音 OFF';
  $('sound').setAttribute('aria-pressed', String(on));
};
for (const b of document.querySelectorAll('[data-icon]')) b.prepend(iconElement(b.dataset.icon));
document.addEventListener('keydown', (e) => {
  if (
    clock.paused ||
    atlas.active ||
    other.active ||
    replay.active ||
    $('dialog').open ||
    menu ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey
  )
    return;
  if (phase === 'spin' && /^(Digit|Numpad)[1-6]$/.test(e.code) && !e.target.closest?.('input,textarea,select')) {
    e.preventDefault();
    if (!e.repeat) selectReel(Number(e.code.at(-1)) - 1);
    return;
  }
  if (e.code === 'KeyS' && phase === 'spin' && !e.target.closest?.('input,textarea,select')) {
    projection?.skip();
    return;
  }
  if (e.target.closest?.('a,button,select,input,textarea') && e.target !== $('spin')) {
    if (e.repeat && ['Space', 'Enter'].includes(e.code)) e.preventDefault();
    return;
  }
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (e.repeat) return;
    if (phase === 'intro') engage();
    else if (phase === 'ending') askReset();
    else spin();
  }
});
document.addEventListener('asobi:menuopen', () => {
  menu = true;
  release();
});
document.addEventListener('asobi:menuclose', () => {
  menu = false;
  tryResume();
});
document.addEventListener('asobi:pause', () => {
  release();
  audio.endStory();
});
document.addEventListener('asobi:resume', () => {
  if (hidden || document.hidden) {
    room.pause();
    return;
  }
  // The room resumes the clock before dispatching menuclose. Reconcile
  // now, before any pending animation can paint an obsolete outcome.
  if (!ownPause && !replay.active && !atlas.active && !other.active && refreshRun()) return;
  if (phases.includes(phase)) clock.requestAnimationFrame(reels.resize);
});
function hide() {
  hidden = true;
  release();
  room?.pause();
}
function show() {
  hidden = false;
  tryResume();
  syncVisibleRun();
}
function syncVisibleRun() {
  if (
    phase === 'intro' ||
    phase === 'ending' ||
    (!hidden && !document.hidden && !clock.paused && !replay.active && !atlas.active && !other.active)
  )
    refreshRun();
}
document.addEventListener('visibilitychange', () => (document.hidden ? hide() : show()));
window.addEventListener('pagehide', hide);
window.addEventListener('pageshow', show);
window.addEventListener('storage', (e) => {
  if (e.key === null || e.key === 'asobiroom.life-jackpot.continue.v1') syncVisibleRun();
  if (e.key?.includes('life-jackpot.jobs')) {
    journal.sync();
    refreshBook();
    atlas.sync();
  }
});
room?.connect({
  active: () => atlas.active || other.active || replay.active || !['intro', 'ending'].includes(phase),
  notice: () =>
    atlas.active
      ? '街の明かりは職業図鑑と一緒に残ります。'
      : other.active
        ? '本編の記録や図鑑は変わりません。'
        : replay.active
          ? '人生の記録を再生しています。'
          : VIEWER
            ? '演出の試遊中です。図鑑やアルバムには記録されません。'
            : journal.problem
              ? 'この端末には記録できません。'
              : phase === 'intro' || phase === 'ending'
                ? ''
                : '途中の人生は、このブラウザで再開できます。',
});
paceLabel();
transition('intro');

const DEMOS = [];
function addDemo(type, name, options) {
  DEMOS.push({ type, name, ...options });
}
if (VIEWER) {
  const normal = (name, opts = {}) => addDemo('normal', name, { values: [3, 4, 5, 6, 7, 8], ...opts });
  const tierNames = ['白', '青', '緑', '赤', '金', '虹'],
    hits = [3, 5, 7, 9, 12, 18];
  tierNames.forEach((n, i) => normal(n + 'カットイン', { cue: i, values: [hits[i], 3, 4, 2, 5, 1] }));
  normal('青 → 赤 昇格', { first: 1, cue: 3, values: [9, 2, 3, 4, 5, 6] });
  normal('赤 → 虹 昇格', { first: 3, cue: 5, values: [18, 2, 3, 4, 5, 6] });
  normal('通常停止');
  normal('金・逆回転', { style: 'reverse', values: [12, 2, 3, 4, 5, 6] });
  normal('虹・逆回転', { style: 'reverse', values: [18, 2, 3, 4, 5, 6] });
  for (let n = 1; n <= 4; n++)
    normal('復活 ' + n + 'コマ', { style: 'revival', steps: n, values: [16, 2, 3, 4, 5, 6] });
  normal('金・特別停止', { style: 'cutin', values: [13, 2, 3, 4, 5, 6] });
  normal('虹・特別停止', { style: 'cutin', values: [20, 2, 3, 4, 5, 6] });
  normal('全リールフリーズ', { freeze: true, values: [10, 12, 14, 16, 18, 20] });
  normal('FEVER 突入', { fever: true });
  normal('FEVER 継続', { fever: true, carried: true });
  normal('FEVER 終了', { fever: true, carried: true, continue: false });
  normal('FEVER リーチ外れ', { reach: true });
  normal('ランクアップ', { rank: true });
  normal('金ヒット', { values: [12, 2, 3, 4, 5, 6] });
  normal('虹ヒット', { values: [18, 2, 3, 4, 5, 6] });
  for (const [edu, cfg] of Object.entries(EXAM_CONFIG))
    for (let boost = 0; boost < 4; boost++)
      for (const [verdict, name] of [
        ['pass', '合格'],
        ['fail', '不合格'],
        ['edgePass', 'ギリギリ合格'],
        ['edgeFail', 'ギリギリ不合格'],
        ['perfect', '全科目満点'],
      ])
        addDemo('exam', cfg.name + ' / ' + EXAM_BOOSTS[boost].name + ' / ' + name, { edu, boost, verdict });
  for (const c of CONTESTS)
    for (const [margin, name, bonus] of [
      [8, '勝利', 15],
      [-9, '敗北', 5],
      [0, '接戦勝利', 12],
      [-1, '惜敗', 12],
      [25, '大勝', 20],
    ])
      addDemo('contest', c.title + ' / ' + name, { config: c, margin, bonus });
  for (const [i, rarity] of RARITIES.entries()) {
    const job = JOBS.find((j) => j.rarity === rarity);
    addDemo('job', rarity + ' / 通常確定・NEW', { jobId: job.id, roll: 900, fresh: true });
    addDemo('job', rarity + ' / 獲得済み', { jobId: job.id, roll: 900, fresh: false });
    if (i >= 2)
      addDemo('job', rarity + ' / 前兆カットイン', {
        jobId: job.id,
        roll: i === 2 ? 100 : 330,
        fresh: true,
      });
    if (i >= 3)
      for (let n = 1; n <= 3; n++)
        addDemo('job', rarity + ' / 復活 ' + n + 'コマ', { jobId: job.id, roll: 90 + n - 1, fresh: true });
  }
}
function demoExamScores(n, line, kind) {
  if (kind === 'perfect') return Array(n).fill(100);
  const total = Math.max(
      0,
      Math.min(n * 100, line + ({ pass: 75, fail: -75, edgePass: 0, edgeFail: -1 }[kind] ?? 0)),
    ),
    out = Array(n).fill(Math.floor(total / n));
  for (let i = 0; i < total % n; i++) out[i]++;
  for (let i = 0; i < n - 1; i++) {
    const move = Math.min(12 + i * 3, 100 - out[i + 1], out[i]);
    out[i] -= move;
    out[i + 1] += move;
  }
  return out;
}
let demoQueue = [],
  demoLoop = false,
  demoTimer = 0,
  demoToken = 0,
  demoSelected = 0;
function stopDemo() {
  demoToken++;
  clock.clearTimeout(demoTimer);
  demoQueue = [];
  demoLoop = false;
  clock.cancelAnimationFrame(frame);
  silence();
  demoCase = null;
}
function playDemo(c) {
  if (!VIEWER || !c) return;
  soundUnlock();
  const token = ++demoToken;
  clock.clearTimeout(demoTimer);
  clock.cancelAnimationFrame(frame);
  silence();
  demoCase = c;
  demoSelected = DEMOS.indexOf(c);
  closeDialog();
  begin();
  quickPace = false;
  $('pace').textContent = demoSpeed + '倍';
  $('demoLabel').textContent = '演出 ' + (demoSelected + 1) + ' / ' + DEMOS.length;
  $('effectsMenu').textContent = '演出一覧';
  $('reset').textContent = '再生し直す';
  $('bookGame').hidden = true;
  if (c.type === 'normal') {
    stats = Array(6).fill(c.rank ? 19 : 0);
    feverMode = !!c.carried;
    feverChain = c.carried ? 2 : 0;
    stageView();
    $('chapter').textContent = c.name;
    spin();
  } else if (c.type === 'exam') {
    index = STAGES.findIndex((s) => s[0] === (c.edu === 'h' ? 15 : 18));
    life.edu = c.edu === 'h' ? 'm' : 'h';
    life.application = c.edu;
    stats = Array(6).fill((index + 1) * 8);
    chosen.add(STAGES[index][0]);
    stageView();
    log = [{ age: STAGES[index][0], v: Array(6).fill(8), stage: '演出テスト', value: 'テスト' }];
    openExam();
    $('examChoices').children[1].click();
    examSpin();
  } else if (c.type === 'contest') {
    index = STAGES.findIndex((s) => s[0] === c.config.age);
    life.application = null;
    runChallenges[c.config.age] = c.config;
    stats = Array(6).fill(30);
    chosen.add(c.config.age);
    stageView();
    log = [{ age: c.config.age, v: Array(6).fill(8), stage: '演出テスト', value: 'テスト' }];
    openBattle(undefined, c);
    battleSpin();
  } else {
    index = STAGES.length - 1;
    const job = JOBS.find((j) => j.id === c.jobId);
    life.edu = job.edu === '*' ? 'u' : job.edu[0];
    stats = Array(6).fill(180);
    stageView();
    openJob();
    jobSpin();
  }
  function watch() {
    if (token !== demoToken || !demoCase) return;
    if (['result', 'examResult', 'battleResult', 'jobResult'].includes(phase)) {
      $('spin').textContent = 'もう一度再生';
      if (demoQueue.length || demoLoop)
        demoTimer = clock.setTimeout(() => {
          if (token !== demoToken) return;
          playDemo(demoQueue.length ? demoQueue.shift() : c);
        }, 900);
      return;
    }
    demoTimer = clock.setTimeout(watch, 80);
  }
  watch();
}
function openEffects() {
  if (!VIEWER) return;
  demoToken++;
  clock.clearTimeout(demoTimer);
  demoQueue = [];
  demoLoop = false;
  const el = dialog('演出ビューア · DEV');
  el.className = 'effects-menu';
  const p = document.createElement('p');
  p.className = 'effectDesc';
  p.textContent =
    '実際のゲーム演出を強制再生。抽選結果・職業図鑑には反映されません。全 ' + DEMOS.length + ' パターン。';
  el.append(p);
  const makeSelect = (label, opts) => {
    const l = document.createElement('label'),
      s = document.createElement('select');
    l.textContent = label;
    opts.forEach(([v, n]) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = n;
      s.append(o);
    });
    l.append(s);
    el.append(l);
    return s;
  };
  const cat = makeSelect('カテゴリ', [
      ['normal', '通常スロット'],
      ['exam', '入学試験'],
      ['contest', 'イベント・コンテスト'],
      ['job', '最終就職'],
    ]),
    choice = makeSelect('演出パターン', []),
    speed = makeSelect('映像の再生速度', [
      ['0.5', '0.5倍 スロー'],
      ['1', '1倍 通常'],
      ['2', '2倍 高速'],
    ]);
  speed.value = String(demoSpeed);
  cat.value = DEMOS[demoSelected]?.type || 'normal';
  function fill() {
    choice.replaceChildren();
    DEMOS.forEach((c, i) => {
      if (c.type !== cat.value) return;
      const o = document.createElement('option');
      o.value = i;
      o.textContent = c.name;
      choice.append(o);
    });
    if (DEMOS[demoSelected]?.type === cat.value) choice.value = String(demoSelected);
  }
  cat.onchange = fill;
  fill();
  const check = document.createElement('label'),
    loop = document.createElement('input');
  loop.type = 'checkbox';
  check.className = 'effectCheck';
  check.append(loop, '選んだ演出をループ再生');
  el.append(check);
  const status = document.createElement('div');
  status.className = 'effectStatus';
  el.append(status);
  function detail() {
    const c = DEMOS[Number(choice.value)];
    if (!c) return;
    status.textContent =
      c.type === 'normal'
        ? '結果：' + c.values.map((v) => '+' + v).join(' / ')
        : c.type === 'exam'
          ? '自信ブースト：' + EXAM_BOOSTS[c.boost].name + ' ／ ' + c.verdict
          : c.type === 'contest'
            ? '勝負加算：+' + c.bonus + ' ／ 合否差：' + c.margin
            : '職業：' + JOBS.find((j) => j.id === c.jobId).name + ' ／ ' + (c.fresh ? 'NEW' : '獲得済み');
  }
  choice.onchange = detail;
  cat.addEventListener('change', detail);
  detail();
  const button = (name, action, cls = 'secondary') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = name;
    b.onclick = action;
    return b;
  };
  el.append(
    button(
      '再生',
      () => {
        demoSpeed = Number(speed.value);
        demoLoop = loop.checked;
        demoQueue = [];
        playDemo(DEMOS[Number(choice.value)]);
      },
      'spin',
    ),
  );
  const row = document.createElement('div');
  row.className = 'effectButtons';
  row.append(
    button('前の演出', () => {
      demoSpeed = Number(speed.value);
      playDemo(DEMOS[(Number(choice.value) + DEMOS.length - 1) % DEMOS.length]);
    }),
    button('次の演出', () => {
      demoSpeed = Number(speed.value);
      playDemo(DEMOS[(Number(choice.value) + 1) % DEMOS.length]);
    }),
    button('カテゴリ連続再生', () => {
      demoSpeed = Number(speed.value);
      demoQueue = DEMOS.filter((c) => c.type === cat.value);
      playDemo(demoQueue.shift());
    }),
    button('全演出連続再生', () => {
      demoSpeed = Number(speed.value);
      demoQueue = DEMOS.slice();
      playDemo(demoQueue.shift());
    }),
  );
  el.append(row);
  el.append(
    button('通常プレイに戻る', () => {
      stopDemo();
      location.href = location.pathname;
    }),
  );
}
if (DEV_HOST) {
  $('effectsStart').hidden = VIEWER;
  $('effectsStart').onclick = () => {
    location.href = location.pathname + '?effects=1';
  };
}
if (VIEWER) {
  document.body.dataset.viewer = 'true';
  $('effectsMenu').hidden = false;
  $('effectsMenu').onclick = openEffects;
  $('reset').onclick = () => (demoCase ? playDemo(demoCase) : openEffects());
  $('start').onclick = $('showcase').onclick = openEffects;
  $('pace').onclick = openEffects;
  openEffects();
}
