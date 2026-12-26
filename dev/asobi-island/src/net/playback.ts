import { Session } from '../game/session';
import { decode } from '../game/tape';
import type { Frame } from './protocol';

// The server owns the result. Between stage snapshots the browser only runs
// committed ticks. Reconnect and reveal both deliver a complete transcript.
export function receiveFrame(q: Session, msg: Frame) {
  if (!q.online || !q.playback || q.s.seq !== msg.seq || !q.ready) return false;
  const tape = msg.tape;
  if (tape) {
    if (msg.from === 0 && q.recorder.data.frames > 0) q.init();
    const sim = q.sim ?? q.trial;
    if (!sim || q.recorder.data.frames !== msg.from) return false;
    const row = q.recorder.prev.map(decode);
    let edit = 0;
    for (let frame = msg.from; frame < tape.frames; frame++) {
      while (edit < tape.changes.length && tape.changes[edit][0] === frame) {
        const [, seat, code] = tape.changes[edit++];
        row[seat] = decode(code);
      }
      if (sim.done) return false;
      q.recorder.append(row);
      sim.tick(row, q.s.config.level);
    }
    q.endAt = msg.until ?? Infinity;
  }
  if (tape || msg.state || Math.abs(q.ticks - msg.ticks) > 8) q.ticks = msg.ticks;
  return true;
}
