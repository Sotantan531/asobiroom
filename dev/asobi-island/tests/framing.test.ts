import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { composeCrew } from '../src/view/compose';
import { placeTiles } from '../src/world/terrain';
import { islandView } from '../src/world/camera';
import { createMatch } from '../src/game/engine';

const spots = placeTiles();
const scenes = [
  [7, 8, 5, 3],
  [44, 46, 43, 42],
  [61, 60, 59, 63],
];
for (const seats of scenes) {
  test('Keep the four explorers inside the frame at tile ' + seats[0], () => {
    const s = createMatch({ humans: 4, game: 9, mode: 'adventure', level: 1, heroes: [0, 1, 2, 3] }, 199);
    s.active = 0;
    s.players.forEach((p, i) => {
      p.pos = seats[i];
    });
    const aspect = 16 / 9;
    const v = islandView(spots, seats[0], 'turn', aspect, 1);
    const peers: number[] = [];
    const lens = composeCrew(v, s, spots, aspect, peers);
    assert.deepEqual(peers, seats.slice(1));
    assert.ok(lens >= 1 && lens <= 1.235);
    const cam = new PerspectiveCamera(v.fov, aspect, 0.1, 600);
    cam.position.copy(v.eye);
    cam.lookAt(v.target);
    cam.updateMatrixWorld();
    for (const n of seats) {
      const pos = spots[n].clone();
      pos.y += 2.2;
      const screen = pos.project(cam);
      assert.ok(
        Math.abs(screen.x) < 0.9 && Math.abs(screen.y) < 0.85 && Math.abs(screen.z) < 1,
        JSON.stringify({ n, screen }),
      );
    }
  });
}
test('Keep the original portrait camera and the selected tile when alone', () => {
  const s = createMatch({ humans: 4, game: 9, mode: 'adventure', level: 1, heroes: [0, 1, 2, 3] }, 199);
  s.active = 0;
  for (const aspect of [0.56, 16 / 9])
    for (let n = 0; n <= 80; n++) {
      s.players.forEach((p, i) => {
        p.pos = aspect > 1 || !i ? n : Math.max(0, n - 1);
      });
      const v = islandView(spots, n, 'turn', aspect, 1);
      const peers = [23, 49, 51];
      assert.equal(composeCrew(v, s, spots, aspect, peers), 1);
      assert.deepEqual(peers, []);
      assert.deepEqual(v, islandView(spots, n, 'turn', aspect, 1));
    }
});
