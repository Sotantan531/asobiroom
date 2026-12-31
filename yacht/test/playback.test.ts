import test from 'node:test'
import assert from 'node:assert/strict'
import { throwTime } from '../src/playback.ts'

test('fall slows gently without freezing, replay stays in sync across refresh rates', () => {
  assert.equal(throwTime(0.4), 0.4)
  // Descent, final turns and the prompt return to normal speed at rest.
  for (const [t, speed] of [
    [0.74, 0.4],
    [1.32, 0.3],
    [2.25, 1],
  ]) {
    assert.ok(Math.abs((throwTime(t + 0.2) - throwTime(t)) / 0.2 - speed) < 1e-8)
  }
  for (const hz of [24, 30, 60, 90, 120]) {
    for (let frame = 1; frame <= 3 * hz; frame++) {
      const delta = hz * (throwTime(frame / hz) - throwTime((frame - 1) / hz))
      assert.ok(delta >= 0.299 && delta <= 1.001)
    }
    assert.equal(throwTime((3 * hz) / hz), throwTime(3))
  }
})

import { presentationTime, effectTime, frameStep, revealTime } from '../src/playback.ts'
import { contacts } from '../src/contacts.ts'
test('same clock for audio and motion, substeps merge and no false cup strikes', () => {
  for (let frame = 0; frame < 1200; frame++) {
    const time = frame / 120
    assert.ok(Math.abs(throwTime(presentationTime(time)) - time) < 0.0001)
  }
  const impacts = [0.02, 0.7, 0.701, 0.73].map((time, i) => ({
    time,
    speed: i + 1,
    kind: 'felt' as const,
    x: 0,
  }))
  const merged = contacts(impacts, false)
  assert.equal(merged.length, 2)
  assert.equal(merged[0].speed, 2)
  assert.equal(impacts[1].speed, 2)
  assert.ok(Math.abs(throwTime(merged[0].time) - 0.7) < 0.0001)
  assert.equal(contacts(impacts, true)[0].time, 0.7)
  assert.ok(effectTime(11, 50, false, false, false) < effectTime(11, 50, false, true, false))
  assert.ok(effectTime(11, 0, false, false, false) < 200)
})

test('visual time never jumps over an entire landing and retains late contact cues', () => {
  assert.equal(frameStep(0.016), 0.016)
  assert.equal(frameStep(0.8), 0.12)
  assert.equal(frameStep(-0.1), 0)
  assert.equal(revealTime(1.3, 1.1), 1.235)
  assert.equal(revealTime(1.3, 1.29), 1.3)
  assert.ok(effectTime(6, 24, false, false, false) < 300)
  assert.ok(effectTime(10, 30, false, false, false) > effectTime(9, 15, false, false, false))
  assert.ok(effectTime(11, 50, false, true, true) < 200)
})
