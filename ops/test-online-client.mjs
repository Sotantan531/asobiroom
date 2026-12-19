// Reproduce response races without a Worker, account, DOM renderer or network.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const src = await readFile(new URL('../online.js', import.meta.url), 'utf8');
const window = { addEventListener() {} };
runInNewContext(src, { window, crypto, clearTimeout, setTimeout });
const log = [];
class FakeSurface extends window.AsobiOnline {
  build() {
    const fields = new Map();
    this.find = (name) => {
      if (!fields.has(name)) fields.set(name, { textContent: '', value: '', focus() {} });
      return fields.get(name);
    };
    this.bar = { hidden: true, querySelector: this.find };
    this.panel = {
      open: false,
      close() {
        this.open = false;
      },
      showModal() {
        this.open = true;
      },
      querySelectorAll() {
        return [];
      },
    };
  }
}
const match = new FakeSurface('darts', {
  start: (s) => log.push('start ' + s.code),
  state: (s) => log.push('seq ' + s.seq),
  leave: () => log.push('leave'),
});
const state = { game: 'darts', code: 'AA112233', seat: 0, turn: 0, seq: 1, phase: 'playing' };
match.code = state.code;
match.active = true;
match.receive(state);
let answer, reject;
match.request = (url, payload) =>
  payload.type === 'leave'
    ? Promise.resolve()
    : new Promise((y, n) => {
        answer = y;
        reject = n;
      });
const shot = match.move({ x: 0, y: 0 });
assert.equal(match.canPlay(), false);
assert.equal(await match.move({ x: 9, y: 0 }), false);
match.receive({ ...state, seq: 3 });
match.receive({ ...state, seq: 2 });
match.receive({ ...state, code: 'BB223344', seq: 8 });
assert.equal(match.state.seq, 3);
await match.leave();
answer({ ...state, seq: 4 });
assert.equal(await shot, false);
assert(!match.active && !match.started && match.bar.hidden);
assert.deepEqual(log, ['start AA112233', 'seq 1', 'seq 3', 'leave']);

// A cancelled request must release its own token, not a new user's seat.
const logStart = log.length;
const released = [];
match.releaseSeat = async (code, token) => released.push([code, token]);
match.open();
const first = match.action('private'),
  firstToken = match.token,
  oldResponse = answer;
await match.action('cancel');
match.open();
const second = match.action('random'),
  newResponse = answer;
assert.notEqual(firstToken, match.token);
oldResponse({ code: 'ABCD1111', token: firstToken, seat: 0 });
await first;
assert.deepEqual(released, [['ABCD1111', firstToken]]);
assert(!match.active && match.busy);
newResponse({ code: state.code, token: match.token, seat: 0 });
await second;
answer(state);
await new Promise(setImmediate);
assert(match.canPlay());
match.open();
assert(!match.canPlay());
await match.action('resume');
assert(match.canPlay());
const gen = match.generation;
const poll = match.poll(gen),
  timeout = reject;
await match.leave();
match.lastOK = 0;
timeout(Error('offline'));
await poll;
assert(!match.panel.open && !match.started && match.bar.hidden);
assert.deepEqual(log.slice(logStart), ['start AA112233', 'seq 1', 'leave']);
console.log(
  'Multiplayer client: stale poll, duplicate move, leave in flight, rematch and cancelled allocation OK',
);
