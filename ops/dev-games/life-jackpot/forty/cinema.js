import { pace } from './pace.js';
import { routes, trophies } from './moments.js';
import { shots, freezes, seals, colors, sprite, ageTile, background, grades } from './direction.js';
import { PEOPLE, MODES, RANKS } from './engine/index.js';
import { symbolImage } from './reels/atlas.js';

const $ = (id) => document.getElementById(id);
export const safe = (v) => String(v ?? '').replace(/[<>&"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const money = (k) => (k === '資産' || k === '年収' ? '万円' : '');
export const deltas = (h) =>
  Object.entries(h.changes)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => k + (v > 0 ? ' +' : ' ') + v.toLocaleString() + money(k));
const cancel = Symbol('interrupted');
export function cinema({ audio, clock, settings, speed, setCue, impact }) {
  const panel = $('show'),
    cab = $('machine'),
    canvas = $('fx'),
    ctx = canvas.getContext('2d');
  const pool = Array.from({ length: 94 }, (_, i) => ({
    angle: i * 2.399,
    speed: 0.17 + ((i * 37) % 89) / 100,
    size: 3 + (i % 8),
  }));
  let stop,
    anim,
    token = 0;
  const now = clock.performance.now;
  const scale = () => (settings.fast ? 0.38 : 1) / speed();
  function clear() {
    if (cab.dataset.impact) impact(null);
    panel.hidden = true;
    panel.replaceChildren();
    cab.removeAttribute('data-omen');
    delete cab.dataset.beat;
    cab.removeAttribute('data-seal');
    cab.removeAttribute('data-rank');
    clock.cancelAnimationFrame(anim);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  function abort() {
    token++;
    stop?.();
    stop = null;
    clear();
  }
  function spark(style = 'ring', color = '#ffd883', time = 1130, origin) {
    if (settings.calm) return;
    clock.cancelAnimationFrame(anim);
    const start = now(),
      w = (canvas.width = Math.min(950, canvas.clientWidth * 1.5)),
      h = (canvas.height = Math.round((canvas.clientHeight * w) / canvas.clientWidth) || 1);
    let cx = w * 0.5,
      cy = h * 0.4;
    if (origin) {
      const here = origin.getBoundingClientRect(),
        frame = canvas.getBoundingClientRect();
      cx = (w * (here.left + here.width / 2 - frame.left)) / frame.width;
      cy = (h * (here.top + here.height / 2 - frame.top)) / frame.height;
    }
    function tick() {
      const t = Math.max(0, (now() - start) / (scale() * time));
      ctx.clearRect(0, 0, w, h);
      if (t >= 1) return;
      ctx.globalAlpha = (settings.dim ? 0.3 : 0.9) * (1 - t * t);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      if (style === 'ring') {
        ctx.lineWidth = (1 - t) * w * 0.024;
        ctx.beginPath();
        ctx.arc(cx, cy, w * (0.14 + Math.sqrt(t) * 0.66), 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = settings.quality === 1 ? 29 : pool.length - 1; i >= 0; i--) {
        const p = pool[i],
          d = w * (0.06 + (1 - (1 - t) ** 2) * p.speed * 0.88),
          a = p.angle;
        const foil = style === 'foil',
          x = foil ? ((i * 0.377) % 1) * w : cx + Math.cos(a) * d,
          y = foil ? h * (((i * 0.21) % 1) - 0.7 + t * 1.38 * p.speed) : cy + Math.sin(a) * d + 0.18 * h * t * t;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + t * 5);
        ctx.fillStyle = i % 3 ? color : '#fff';
        ctx.fillRect(0, 0, (foil ? 1 : 2) * p.size, p.size * (foil ? Math.sin(t * 14 + a) : 0.35));
        ctx.restore();
      }
      anim = clock.requestAnimationFrame(tick);
    }
    tick();
    if (!settings.still) {
      cab.classList.remove('shock');
      void cab.offsetHeight;
      cab.classList.add('shock');
    }
  }
  function run(sequence, done) {
    abort();
    const id = token;
    function wait(ms, onframe) {
      if (id !== token) return Promise.reject(cancel);
      return new Promise((res, rej) => {
        let start = now(),
          time = ms * scale(),
          frame;
        function next() {
          const t = Math.min(1, (now() - start) / time);
          onframe?.(t);
          if (t >= 1) {
            stop = null;
            return res();
          }
          frame = clock.requestAnimationFrame(next);
        }
        stop = () => {
          clock.cancelAnimationFrame(frame);
          rej(cancel);
        };
        next();
      });
    }
    function screen(ms, body = '', shade = '#030b1cbd', layer) {
      panel.style.setProperty('--beat', ms * scale() + 'ms');
      panel.hidden = false;
      panel.style.background = shade;
      panel.innerHTML = body;
      layer?.(panel);
      return wait(ms);
    }
    function place(kind, i, cls = 'shot') {
      let div = document.createElement('div');
      div.className = cls;
      panel.append(div);
      sprite(div, kind, i);
      return div;
    }
    async function cut(i, ms = 1300, quote = '') {
      const [name, line, se] = shots[i];
      audio.se(se);
      spark(i % 2 ? 'ring' : 'shard', colors[1 + (i % 4)]);
      await screen(
        ms,
        '<div class="burst"></div><b class="quote">' + safe(quote || line) + '</b><small>' + safe(name) + '</small>',
        '#030719ac',
        () => {
          if (i < 24) place('cut', i, 'shot ' + ['angle', 'wide', 'mono', ''][i % 4]);
          else {
            place('bg', [3, 8, 4, 21, 17, 31, 1, 26, 25][i - 24], 'plate');
            place('people', i - 24, 'actor');
          }
        },
      );
    }
    async function memory(h, ms = 1100, rewind = false) {
      audio.se(rewind ? 'rewind' : 'memory');
      await screen(
        ms,
        '<small>' + h.age + ' 歳　' + safe(h.title) + '</small><b class="quote">' + safe(h.text) + '</b>',
        '#050814ea',
        () => {
          place('bg', background(h), 'plate' + (rewind ? ' rewind' : ''));
          place('hero', ageTile(h.age), 'actor');
        },
      );
    }
    Promise.resolve()
      .then(() => sequence({ screen, wait, place, memory, cut }))
      .then(() => {
        if (token === id) {
          clear();
          done();
        }
      })
      .catch((e) => {
        if (e !== cancel) {
          console.error(e);
          if (token === id) {
            clear();
            done();
          }
        }
      });
  }
  function start(s, p, done, numeric = null) {
    const { h, cue, grade } = p,
      flags = cue.slice(2),
      has = (v) => flags.includes(v);
    run(async ({ screen, wait, place, cut, memory }) => {
      if (h.freeze) {
        const n = h.freeze;
        setCue('演出中　・　スキップできます');
        audio.silence();
        if (n < 4) {
          cab.dataset.omen = ['', 'noise', 'night', 'crack'][n];
          await wait(400);
          audio.se('freeze');
          numeric?.hold(true);
          spark();
          await wait(500);
        } else if (n < 7) {
          cab.dataset.seal = 'off';
          await wait(520);
          audio.se('heart');
          await screen(
            1070,
            '<small>' + ['消えた星は、どこへ。', '未来から、手紙です。', '静寂を破れ。'][n - 4] + '</small>',
            '#030415',
          );
          audio.music('awake');
          delete cab.dataset.seal;
          await cut([20, 21, 23][n - 4]);
        } else {
          cab.dataset.seal = 'off';
          await screen(n === 10 ? 2350 : 2050, '', '#01030b');
          let past = s.history.slice(0, -1);
          audio.music('memory');
          if (n === 10) {
            const back = past.filter((t) => t.choice || !t.success).reverse();
            for (let prev of (back.length ? back : past.reverse()).slice(0, 5)) await memory(prev, 1010, true);
            audio.se('glass');
            spark('shard');
            await screen(900, '<div class="tear"></div><b>もう一度、あの日から。</b>');
            await cut(18);
          } else {
            const list = [
              past[0],
              past.find((t) => t.age === 5),
              past.find((t) => t.age === 13),
              past.find((t) => (n === 8 ? t.person === 'friend' : t.choice)),
              past.at(-1),
            ];
            for (let prev of [...new Set(list.filter(Boolean))].sort((x, y) => x.age - y.age)) await memory(prev, 1160);
          }
          audio.music('freeze');
          await cut(n === 8 ? 21 : 20, 1890);
          delete cab.dataset.seal;
          if (n === 9) cab.dataset.seal = 'gate';
          spark('foil', '#ffce48', 2400);
          await screen(
            1530,
            '<div class="halo"></div><b class="metal">' + (n === 10 ? '運命再編' : '覚醒') + '</b>',
            '#32100366',
          );
        }
        clear();
        audio.se('reverse');
        numeric?.reverse();
        await wait(n >= 7 ? 1860 : 800);
        if (n >= 7) {
          audio.se('premium');
          numeric?.hold(true);
          spark();
          await wait(780);
        }
      } else {
        cab.dataset.omen = flags.join(' ');
        if (has('quiet')) audio.silence();
        else {
          audio.se(cue[1] || 'start');
          if (grade >= 3) audio.music('chance');
          else if (cue.length) audio.music('hint');
        }
        if (has('comet') || has('ring')) spark('ring', p.light);
        if (has('count')) for (let i = 3; i; i--) await screen(330, '<b>' + i + '</b>', '#0211357d');
        panel.hidden = true;
        if (has('delay') || has('night') || has('pulse')) await wait(480);
      }
      if (h.freeze < 7) {
        await wait(cue.length ? 258 : 96);
        if (has('brake')) {
          await wait(360);
          numeric?.hold(true);
          audio.se('metal');
          await wait(290);
          numeric?.hold(false);
        }
        if (!has('quiet')) audio.reels(7);
        await wait(cue.length ? 460 : 150);
      }
    }, done);
  }
  function reveal(s, p, done, force = {}) {
    const { h, cut: i, seal, m, fin } = p;
    run(async ({ wait, screen, place, cut, memory }) => {
      await wait(260);
      if (!h.success || h.revival) {
        audio.silence();
        audio.se('fail');
        cab.dataset.beat = 'lost';
        setCue('判定　・　' + (h.exam ? '不合格' : '失敗'));
        const line = h.exam
          ? h.exam.total + '点 ／ 合格まであと ' + (h.exam.border - h.exam.total) + '点'
          : h.setback || h.text;
        await screen(
          pace.loss,
          '<div class="loss-panel"><small>' +
            h.age +
            '歳　' +
            safe(h.title) +
            '</small><b>' +
            (h.exam ? '不合格' : '失敗') +
            '</b><strong>' +
            safe(line) +
            '</strong></div>',
          '#040817a8',
        );
        if (!h.revival) return;
        // Keep the failed state intact through a silent beat. Nothing from
        // the confirmed reward is exposed until the second heartbeat.
        cab.dataset.beat = 'hush';
        await wait(pace.hush);
        setCue('運命の分かれ道　・　スキップ可');
        cab.dataset.beat = 'pulse';
        audio.se('heart');
        await screen(1100, '<b class="whisper">……</b>', '#02040cf7');
        audio.se('heart');
        await screen(900, '<b class="whisper">まだ、終わってない。</b>', '#02040cfa');
        audio.silence();
        await wait(430);
        const route = routes.find((r) => r[0].test(h.revival));
        setCue('運命を変えろ！');
        cab.style.setProperty('--beam', '#ffe183');
        cab.dataset.beat = 'break';
        cab.dataset.omen = route[4];
        audio.se('glass');
        audio.se('impact');
        spark('shard');
        await screen(390, '<div class="tear"></div>', '#04081791');
        audio.se(route[2]);
        await cut(route[3], 960, route[5]);
        delete cab.dataset.omen;
        audio.se('revive');
        spark('ring', '#ffe78a', 1260);
        await screen(
          1660,
          '<div class="halo"></div><b class="metal">大逆転</b><strong>' + safe(h.revival) + '</strong>',
          '#07052195',
          (el) => {
            const c = symbolImage(route[1]);
            c.style.cssText = 'width:28%;margin-bottom:5%';
            el.prepend(c);
          },
        );
        delete cab.dataset.beat;
      }
      if (!h.revival && !h.exam && h.memory >= 0 && h.quote && i >= 24) {
        const past = s.history.find((v) => v.age === h.memory);
        if (past) await memory(past, 1030);
      }
      if (force.cut != null || (!h.exam && !h.revival && (i >= 24 || (h.level >= 2 && seal < 0))))
        await cut(i, pace.cut, i >= 24 ? h.quote : '');
      if (seal >= 0 && h.success) {
        const [, effect, sound, pose] = fin;
        cab.dataset.seal = effect;
        cab.dataset.omen = effect;

        if ([5, 6].includes(seal)) {
          audio.se('heart');
          impact(() => {
            if (!cab.dataset.impact) return;
            impact(null);
            audio.se('unleash');
            spark();
            panel.innerHTML = '<div class="halo"></div><b class="metal">解放！</b>';
          });
          await screen(pace.impact, '<div class="halo"></div><b class="metal">押せ！</b>', '#0b1433ac');
          impact(null);
        }
        await cut(pose, 1620);
        audio.se(sound);
        spark([0, 8, 11, 14].includes(seal) ? 'foil' : 'ring', p.light, 1600);
        await screen(
          1450,
          '<div class="halo"></div><b class="metal big">確定</b><small>' + seals[seal] + '</small>',
          '#14112fb8',
          (el) => {
            if (seal === 11 || force.symbol || [3, 4].includes(seal)) {
              const c = symbolImage(force.symbol || (seal === 11 ? 'crown' : p.symbol));
              c.style.cssText = 'width:46%;position:absolute;top:8%;z-index:-1';
              el.append(c);
            }
            if (seal === 19) {
              const box = document.createElement('div');
              box.className = 'split';
              for (const h of s.history.slice(-6)) {
                const x = document.createElement('i');
                sprite(x, 'bg', background(h));
                box.append(x);
              }
              el.append(box);
            }
          },
        );
        delete cab.dataset.seal;
      }
      if (h.promotion) {
        audio.se('promote');
        panel.hidden = true;
        cab.dataset.beat = 'promote';
        await wait(605);
        spark();
        await screen(1070, '<b class="metal">昇格</b><strong>' + safe(h.promotion) + '</strong>', '#12061675');
      }
      delete cab.dataset.beat;
      if (m >= 0) {
        audio.music(['限界突破', '上乗せ'].includes(h.phase) ? 'rush' : 'mode' + m);
        audio.se(h.phase === '終了' ? 'end' : h.phase === '突入' ? 'rush' : 'extend');
        const seq = s.history.slice().reverse();
        let cnt = 0;
        for (let row of seq) {
          if (row.mode !== h.mode) break;
          cnt++;
          if (row.phase === '突入') break;
        }
        const phrase = h.phase === '終了' ? cnt + '回の成長 ・ 終了' : h.phase + '　残り ' + s.left + ' 回';
        await screen(
          h.phase === '突入' ? 1330 : 870,
          '<div class="burst"></div><b class="metal ' +
            (h.mode.length > 8 ? 'over' : '') +
            '">' +
            safe(h.mode) +
            '</b><small>' +
            phrase +
            '</small>',
          '#040c28b0',
          (el) => {
            place('bg', p.scene, 'plate');
            const c = symbolImage('mode' + m);
            c.style.cssText = 'width:32%;margin-bottom:4%';
            el.prepend(c);
          },
        );
      }
      if (p.bonus && ((!h.revival && !h.exam) || force.bonus)) {
        const [k, v] = Object.entries(h.changes).sort((a, b) => b[1] - a[1])[0] || ['経験', 0];
        audio.se('bonus');
        spark('ring', p.light);
        await screen(
          80,
          '<small>' +
            k +
            '　上乗せ</small><b class="metal"></b><strong>' +
            safe(deltas(h).slice(1, 3).join('　')) +
            '</strong>',
          '#030a29b0',
        );
        const figure = panel.querySelector('b');
        let second = false,
          last = 0;
        await wait(1420, (t) => {
          if (t > 0.68 && !second) {
            second = true;
            audio.se('metal');
            spark('foil');
            figure.style.animation = 'shock .28s';
          }
          const fraction = t < 0.48 ? t * 1.35 : t < 0.68 ? 0.648 : 0.648 + 1.1 * (t - 0.68);
          if (t - last > 0.085) {
            audio.se('count');
            last = t;
          }
          figure.textContent = '+' + Math.floor(v * (t === 1 ? 1 : fraction)).toLocaleString() + money(k);
        });
        await wait(450);
      }
    }, done);
  }
  function final(s, r, done) {
    run(async ({ memory, cut, screen, place }) => {
      audio.music('memory');
      const list = s.history.filter(
        (h) => [0, 5, 15, 22, 34].includes(h.age) || (h.age >= 26 && (h.revival || h.choice)),
      );
      for (const h of list) await memory(h, pace.memory);
      await cut(20, 1850, 'ここまで歩いてくれて、ありがとう。');
      const n = RANKS.indexOf(r.rank);
      cab.dataset.rank = trophies[n];
      audio.se(
        ['page', 'steps', 'light', 'wings', 'fire', 'aura', 'confirm', 'gate', 'rocket', 'premium', 'rewind'][n],
      );
      audio.music(n >= 8 ? 'top' : 'final');
      audio.se('rank');
      spark(n >= 4 ? 'foil' : 'ring');
      await screen(
        2600,
        '<div class="halo"></div><small>35 歳 ・ 人生ランク</small><b class="metal ' +
          (r.rank.length > 4 ? 'over' : 'big') +
          '">' +
          safe(r.rank) +
          '</b><strong>' +
          safe(r.title) +
          '</strong>',
        '#080e25c9',
        () => place('bg', [3, 14, 18, 20, 24, 22, 32, 35, 25, 26, 34][n], 'plate'),
      );
    }, done);
  }
  return { start, reveal, abort, final, spark };
}
