/* One clock for the glass marimba, cascade harmonies and short impacts.
   A round owns its mix bus, so even a scheduled fanfare can be muted instantly. */
const crystalAudio = (() => {
const musicClock = globalThis.AsobiRoom?.clock ?? globalThis;
  let ctx, bus, melody, enabled = true, music = false, beat = 0, next = 0, timer;
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const pitch = n => 261.626 * 2 ** (n / 12);
  function connect() {
    if (!enabled || document.hidden) return false;
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!bus) {
        bus = ctx.createGain();
        bus.gain.value = .82;
        bus.connect(globalThis.AsobiRoom?.output(ctx, 'effects') ?? ctx.destination);
        melody = ctx.createGain();
        melody.gain.value = .82;
        melody.connect(globalThis.AsobiRoom?.output(ctx, 'music') ?? ctx.destination);
      }
      return true;
    } catch { return false; }
  }
  function play(hz, duration, volume, delay = 0, shape = 'sine', glide = 1, destination = bus) {
    if (!bus) return;
    const t = ctx.currentTime + delay;
    const node = ctx.createOscillator(), env = ctx.createGain();
    node.type = shape;
    node.frequency.setValueAtTime(hz, t);
    if (glide !== 1) node.frequency.exponentialRampToValueAtTime(hz * glide, t + duration);
    env.gain.setValueAtTime(.0001, t);
    env.gain.linearRampToValueAtTime(volume, t + .006);
    env.gain.exponentialRampToValueAtTime(.0001, t + duration);
    node.connect(env).connect(destination);
    node.start(t);
    node.stop(t + duration + .01);
  }
  function schedule() {
    if (!bus || !music) return;
    const now = ctx.currentTime;
    next = Math.max(now, next);
    while (next < now + .14) {
      const root = [0, -3, -7, -5][Math.floor(beat / 8) % 4];
      if (beat % 4 === 0) play(pitch(root - 12), .9, .041, next - now, 'sine', 1, melody);
      const note = [7, null, 14, 12, null, 19, null, 14][beat % 8];
      if (note !== null) play(pitch(root + note), .46, .014, next - now, 'sine', 1, melody);
      next += .3;
      beat++;
    }
  }
  function stop() {
    musicClock.clearInterval(timer);
    music = false;
    if (!bus) return;
    const previous = bus, phrase = melody;
    melody = null;
    phrase.gain.setTargetAtTime(0, ctx.currentTime, .009);
    bus = null;
    previous.gain.setTargetAtTime(0, ctx.currentTime, .009);
    setTimeout(() => { previous.disconnect(); phrase.disconnect(); }, 85);
  }
  function start() {
    stop();
    if (!connect()) return;
    beat = 0;
    music = true;
    next = ctx.currentTime + .08;
    schedule();
    timer = musicClock.setInterval(schedule, 90);
  }
  function chime(combo, power, kind) {
    if (!bus) return;
    const i = Math.min(7, combo - 1);
    const note = pitch(scale[i] + 12);
    play(note, .38, .103);
    play(note * 2.008, .18, .027);
    if (combo > 1 || power) {
      play(pitch(scale[i + 2] + 12), .46, .057, .047);
      play(pitch(scale[i + 3] + 12), .54, .046, .094);
    }
    if (power) {
      play(165, .29, .19, 0, 'sine', .22);
      play(720, .14, .025, .02, 'triangle', 2.8);
    }
    if (kind === 'ice' || kind === 'chain') {
      play(1830, .14, .032);
      play(2420, .13, .028, .024);
    }
  }
  function fanfare(win) {
    stop();
    if (!connect()) return;
    (win ? [12, 16, 19, 24, 28] : [7, 4, 0]).forEach((n, i) => {
      play(pitch(n), .52, .089, i * .11, 'triangle');
      play(pitch(n - 12), .57, .042, i * .11);
    });
  }
  function toggle(active) {
    enabled = !enabled;
    if (!enabled) stop();
    else if (active) start();
    else if (connect()) play(660, .15, .064);
    return enabled;
  }
  return { start, stop, toggle, chime, fanfare,
    swap: () => play(420, .096, .056, 0, 'sine', 1.6),
    reject: () => play(208, .145, .062, 0, 'triangle', .56),
    select: () => play(620, .084, .042),
    treasure: () => [12, 19, 28].forEach((n, i) => play(pitch(n), .32, .073, i * .057)) };
})();
