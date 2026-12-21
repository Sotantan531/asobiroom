import { pinSpots } from './physics.js?v=20261220';
// Local atmosphere uses its own random stream and never touches the
// order of the challenge deck or the player's Cannon world.
export class Ambient {
  constructor(ids) {
    this.ids = ids;
    this.spots = pinSpots();
    this.seed = 571;
    this.random = () => (this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    this.bays = ids.map((id) => ({
      id,
      age: 0,
      moving: false,
      next: 2 + this.random() * 14,
      seeds: this.spots.map(() => this.random()),
    }));
    this.dirty = true;
  }
  update(data, dt) {
    const lane = data.lane;
    const enabled = data.opts.adjacent && !data.reduced && data.state !== 'menu' && !data.replay;
    let dirty = this.dirty || this.lastLane !== lane || this.lastEnabled !== enabled;
    let until = Infinity;
    for (const bay of this.bays) {
      if (!enabled || bay.id === lane) {
        if (bay.moving) {
          bay.moving = false;
          dirty = true;
        }
        bay.next = Math.max(3, bay.next);
        continue;
      }
      if (!bay.moving) {
        bay.next -= dt;
        if (bay.next <= 0) {
          bay.age = 0;
          bay.moving = true;
          bay.x = (this.random() - 0.5) * 0.14;
        }
      }
      if (bay.moving) {
        const prior = bay.age;
        bay.age += Math.min(0.16, dt);
        dirty = true;
        if (prior < 2.55 && bay.age >= 2.55) data.ambient(3 + 3 * this.random());
        if (bay.age >= 5.85) {
          bay.moving = false;
          bay.next = 8 + 18 * this.random();
        }
      }
      until = Math.min(until, bay.moving ? 0 : bay.next);
    }
    this.changed = dirty;
    this.dirty = false;
    this.lastLane = lane;
    this.lastEnabled = enabled;
    return until;
  }
}
