import { mascot, chapterClothes } from './stars.js';
import { bloom, gemStar, glint, path, vertical } from './paint.js';
import { colors } from './catalog.js';
import { forkIcon, stageIcons } from './story.js';
import { picture } from './picture.js';

const unit = (v) => Math.min(1, Math.max(0, v));
const { sin, cos, PI } = Math;
// The same child, student and adult that appear in the player's pictures.
// Use the object from the last decision, but never reveal the pending draw.
const costume = {
  '勉強・資格': 'specs',
  スポーツ: 'band',
  '友達・交流': 'cap',
  ものづくり: 'goggle',
  '創作・発信': 'beret',
  新しいことに挑む: 'hood',
};
export function portraitFor(index, phase, choice, entry, job) {
  if (phase === 'jobResult' && job) return picture(index, entry, job);
  if (entry && ['result', 'examResult', 'battleResult'].includes(phase)) return picture(index, entry);
  let hat = chapterClothes[index],
    prop = stageIcons[index];
  if (choice && index > 0) {
    const activity = costume[choice];
    if (activity && [1, 2, 3, 5, 7, 9].includes(index)) hat = activity;
    prop = forkIcon(choice);
  }
  if (phase.startsWith('exam')) {
    hat = 'grad';
    prop = 'book';
  }
  if (phase.startsWith('battle')) {
    hat = 'band';
    prop = 'cup';
  }
  if (phase === 'jobReady' || phase === 'jobSpin') {
    hat = 'suite';
    prop = 'bag';
  }
  return { step: index, hat, prop, id: 102 + index * 6 + 2 };
}

function figure(c, role, birthday, act) {
  const { step, prop, id, hat } = role;
  const { leap, turn, wave, look, cheer, pensive, blink, stepAngle, gait } = act;
  c.save();
  c.translate(120, 122);
  c.rotate(turn);
  if (step === 0) {
    c.translate(0, 18);
    c.rotate(0.082 * sin(stepAngle));
    path(c, 'M-98 1Q-3 47 98 2Q76 79 0 79Q-78 79 -98 1Z', '#eeb054', '#3d2142', 6);
    mascot(c, 0, -17, 171, 'sleep', prop, id, stepAngle, { look, blink, cheer, wave });
    path(
      c,
      'M-101 8Q-26 56 102 6Q82 82 0 82Q-83 82 -101 8Z',
      vertical(c, 20, 55, '#fff5b3', '#fcb440', '#bf6021'),
      '#331e44',
      6,
    );
    path(c, 'M-90 23Q-28 68 86 23', null, '#fff7c4', 4);
    gemStar(c, 0, 58, 19, '#fff', '#ffbe24', '#bb5814', turn);
  } else {
    const size = 183 + Math.min(step, 10) * 1.9;
    mascot(c, 0, 5 + (10 - Math.min(step, 10)) * 0.81, size, hat, prop, id, stepAngle, {
      wave,
      look,
      gait,
      blink,
      cheer,
      pensive,
      hop: leap,
    });
  }
  c.restore();
  if (birthday > 0) {
    for (let j = 0; j < 5; j++) {
      const s = j * 0.75 - 3.08;
      const r = 88 + 22 * unit(1 - birthday);
      glint(c, 120 + cos(s) * r, 120 + sin(s) * r, 13 * birthday, '#fff5be');
    }
  }
}

export function companion(canvas, clock, reduced) {
  const panel = canvas.parentElement;
  const get = (id) => document.getElementById(id);
  const headline = get('chapter'),
    speed = get('pace');
  const ctx = canvas.getContext('2d');
  const now = () => clock.performance.now();
  const range = document.createRange();
  let role,
    scene = '',
    hit = null,
    alive = false,
    visible = false;
  let frame = 0,
    since = 0,
    lastFrame = -1000,
    until = 0,
    measureNext = false;
  let won = false,
    spinning = false,
    first = false,
    celebrate = false;
  function layout() {
    measureNext = false;
    if (!alive || !panel.offsetWidth) return false;
    // Only paint in the gap to the right of the *actual* title and
    // counters. A long Japanese school name always takes priority.
    const box = panel.getBoundingClientRect();
    range.selectNodeContents(headline);
    const right = Math.max(
      range.getBoundingClientRect().right,
      get('step').getBoundingClientRect().right,
      get('demoLabel').getBoundingClientRect().right,
    );
    const edge = speed.getBoundingClientRect().left;
    const lane = get('timeline').getBoundingClientRect();
    const pathBar = get('road').getBoundingClientRect();
    const floor = lane.width ? lane.top : pathBar.width ? pathBar.top : box.bottom;
    const available = edge - right - 8;
    const height = floor - box.top - 3;
    const width = Math.floor(Math.min(104, available, height));
    if (width < 32 || height < 31) return false;
    const x = Math.min(edge - width - 4, Math.max(right + 4, edge - width - 14)) - box.left;
    const y = (floor - box.top - width) * 0.5;
    canvas.style.cssText =
      'width:' +
      width +
      'px;height:' +
      width +
      'px;left:' +
      Math.round(x - panel.clientLeft) +
      'px;top:' +
      Math.max(0, Math.round(y - panel.clientTop)) +
      'px';
    const side = Math.ceil(width * Math.min(2.5, devicePixelRatio || 1));
    if (canvas.width !== side) canvas.width = canvas.height = side;
    ctx.setTransform(side / 240, 0, 0, side / 240, 0, 0);
    return true;
  }
  function draw(at) {
    frame = 0;
    if (!alive) return;
    let changed = false;
    if (measureNext) {
      visible = layout();
      canvas.hidden = !visible;
      changed = true;
    }
    if (!visible) return;
    const moving = !reduced && at < until;
    if (moving && at - lastFrame < 29 && !changed) {
      wake();
      return;
    }
    lastFrame = at;
    const t = moving ? Math.max(0, (at - since) * 0.001) : 5;
    const impact = hit && moving ? Math.max(0, (at - hit.at) / 1000) : 5;
    const roll = spinning && t < 1.1 ? Math.sin((PI * t) / 1.1) : 0;
    const hop = (r) => (r >= 0 && r < 1 ? 4 * r * (1 - r) : 0);
    const pop = hop(impact / 0.265);
    const bounce = (hit?.big ? 18 : 8) * pop;
    const entrance = first ? hop(t / 0.32) : 0;
    const triumph = won ? hop(t / 0.34) + 0.46 * hop((t - 0.37) / 0.27) : 0;
    const ring = celebrate ? hop((t - 0.56) / 0.48) : 0;
    const tint = hit ? colors[hit.i] : role.freeze ? '#a4ebff' : role.fever ? '#ff9361' : '#ffd56e';
    const sparkle = Math.max(entrance, ring, hit?.big ? pop : 0, triumph);
    ctx.clearRect(0, 0, 240, 240);
    if (sparkle > 0 || won) bloom(ctx, 122, 114, 118, tint, 0.19 + sparkle * 0.36);
    const isSad = role.challenge && !role.bright;
    // Ease the pose back to neutral, even for a single late, manually stopped reel.
    const settle = moving ? unit((until - at) / 135) : 0;
    const glance = (hit ? ((hit.i % 3) - 1) * 0.94 + 0.63 : 0) * unit((0.38 - impact) / 0.14);
    figure(ctx, role, sparkle, {
      leap: Math.max(entrance * 11, ring * 9, triumph * 17, bounce),
      turn: rollingTilt(roll, t, pop, hit),
      wave: 0.32 + roll * sin(t * 13) * 0.67 + Math.max(triumph, ring, pop) * 0.7,
      look: -0.63 + glance,
      cheer: won || !!(celebrate || (hit?.big && impact < 0.44)),
      pensive: isSad,
      blink: (t > 0.47 && t < 0.56 && !won) || impact < 0.04,
      stepAngle: Math.asin(sin(PI * (t * 2.5 + pop * 0.37)) * settle),
      gait: roll * sin(t * 18) + entrance * 0.53,
    });
    if (moving) wake();
  }
  function rollingTilt(rolling, t, pop, hit) {
    return rolling * 0.048 * sin(t * 17) + pop * 0.067 * ((hit?.i % 3 || 0) - 1);
  }
  function wake() {
    if (!frame && alive) frame = clock.requestAnimationFrame(draw);
  }
  function measure() {
    measureNext = true;
    wake();
  }
  // Relayout also while the game clock is paused for rotation or settings.
  const observer = new ResizeObserver(() => {
    if (!alive) return;
    if (clock.paused) {
      if (frame) clock.cancelAnimationFrame(frame);
      frame = 0;
      measureNext = true;
      draw(now());
    } else measure();
  });
  function show(index, phase, choice, entry, job, full) {
    if (index === null) {
      if (frame) clock.cancelAnimationFrame(frame);
      frame = 0;
      alive = visible = false;
      canvas.hidden = true;
      observer.disconnect();
      role = hit = null;
      scene = '';
      return;
    }
    if (!alive) {
      alive = true;
      observer.observe(panel);
      observer.observe(speed);
      observer.observe(headline);
      observer.observe(get('step'));
      observer.observe(get('demoLabel'));
    }
    first = scene !== phase && phase === 'ready';
    scene = phase;
    role = portraitFor(index, phase, choice, entry, job);
    hit = null;
    spinning = phase.toLowerCase().endsWith('spin');
    celebrate = phase === 'result' && full;
    won = (phase.endsWith('Result') || phase === 'result') && role.bright;
    since = now();
    until = since + (spinning ? 1110 : celebrate ? 1060 : 720);
    measure();
  }
  function land(i, value, up) {
    if (!alive || !spinning || reduced) return;
    hit = { i, at: now(), big: up || value >= 10 };
    until = Math.max(until, hit.at + 461);
    wake();
  }
  return { show, land };
}
