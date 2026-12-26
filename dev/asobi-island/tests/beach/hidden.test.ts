import assert from 'node:assert/strict';
import test from 'node:test';
import { idle, pad } from '../../src/mini/beach/rules/base';
import { Chests } from '../../src/mini/beach/rules/chests';
import type { Input } from '../../src/contracts';

for (const stake of [false, true])
  for (const active of [
    [0, 2],
    [0, 1, 3],
    [0, 1, 2, 3],
  ]) {
    test(
      '15 · private bid window survives omission and authoritative replay with ' +
        active.length +
        ' seats, wager ' +
        stake,
      () => {
        const match = () => new Chests(15421, active);
        const host = match();
        let client = match();
        const tape: (Input | null)[][] = [];
        let reveals = 0;
        while (!host.done) {
          const index = host.frame,
            phase = index % host.length,
            start = index - phase;
          const hidden = phase <= host.reveal;
          assert.equal(host.privateFrom, hidden ? start : undefined);
          assert.equal(client.privateFrom, host.privateFrom);
          const move = phase === host.open || (host.duel && phase === host.protect);
          const betting = stake && phase >= host.open && phase <= host.open + host.commit + 2;
          const input = move ? pad(phase === host.open ? -1 : 1, 0, true) : betting ? pad(0, 0, true) : idle;
          const controls = [input, null, null, null];
          tape.push(controls);
          host.tick(controls, 3);
          client.tick([hidden ? idle : input, null, null, null], 3);
          assert.equal(client.frame, host.frame);
          assert.equal(client.privateFrom, host.privateFrom);
          for (const i of active) if (i !== 0) assert.deepEqual(client.pads[i], host.pads[i]);
          if (phase < host.reveal) {
            assert.equal(host.privateFrom, start);
            assert.deepEqual(client.bids, host.bids);
            assert.deepEqual(client.order, host.order);
            assert.deepEqual(client.scores, host.scores);
            assert.deepEqual(client.cash, host.cash);
          }
          if (phase === host.reveal) {
            assert.equal(host.privateFrom, undefined);
            assert.equal(host.crew[0].chipRound, stake ? 0 : -1);
            assert.notDeepEqual(client.bids, host.bids);
            client = match();
            for (const frame of tape) client.tick(frame, 3);
            assert.equal(JSON.stringify(client), JSON.stringify(host));
            reveals++;
          }
        }
        assert.equal(reveals, host.rounds);
        assert.equal(host.privateFrom, undefined);
        assert.deepEqual(client.order, host.order);
        assert.deepEqual(client.scores, host.scores);
      },
    );
  }
