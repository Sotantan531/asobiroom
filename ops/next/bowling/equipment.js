// 39 boards × 72 longitudinal cells (25 cm). Integrate only after a delivery
// is committed. Replay, pause and frame rate cannot change the lane surface.
const boards = 39, rows = 72, width = 1.0541;
const board = x => Math.round((x / width + .5) * boards - .5);
export class OilTrack {
  field = new Float32Array(rows * boards);
  passes = 0;
  grip(z,x,base) {
    const r = Math.floor(-z*4), b = board(x);
    if (r<0 || r>=rows || b<0 || b>=boards) return base;
    // Wear exposes wood, carried oil smooths the backend.
    const value = this.field[r*boards+b];
    return value>=0 ? base + (1-base)*value : base * (1+value);
  }
  pass(trail, length) {
    let previous = -1;
    for (const {x,z} of trail) {
      if (Math.abs(x) > width*.5) break;
      const r = Math.floor(-z*4);
      if (r < 0 || r <= previous || r >= rows) continue;
      previous = r;
      const deposit = -z > length;
      const amount = deposit ? -.026 * Math.max(0,1-(-z-length)/4.7) : .053;
      for (let k=-3;k<=3;k++) {
        const b = board(x)+k;
        if (b<0 || b>=boards) continue;
        const index = r*boards+b;
        this.field[index] = Math.max(-.32,Math.min(.46,
          this.field[index]+amount*(1-Math.abs(k)*.28)));
      }
    }
    this.passes++;
  }
}

// Change only the 3D render target during a slow delivery. HUD, swipe
// sampling, physics, replay, and the user's explicit presets stay unchanged.
export class DeliveryBudget {
  scale=1;
  samples=[];
  reset() { this.scale=1; this.samples.length=0; }
  update(rolling,elapsed,width) {
    if (!rolling) {
      this.reset();
      return this.scale;
    }
    // Do not interpret a restored tab's first frame as a performance sample.
    if (!(elapsed>0 && elapsed<2.5)) return this.scale;
    this.samples.push(elapsed);
    if (this.samples.length < (this.scale===1 ? 8 : 24)) return this.scale;
    const values=this.samples.sort((a,b)=>a-b);
    const typical=values[values.length>>1];
    this.samples=[];
    const floor=Math.min(1,250/Math.max(1,width));
    if (typical>.044) {
      const target=typical>.105 ? .6 : typical>.068 ? .74 : .86;
      this.scale=Math.max(floor,Math.min(this.scale,target));
    } else if(typical<.019) this.scale=Math.min(1,this.scale+.1);
    return this.scale;
  }
}
