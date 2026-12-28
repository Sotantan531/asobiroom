// The simulation is complete when replay starts. Schedule close to the
// frame being drawn so pausing, skipping and frame stalls don't leave a
// long queue of collisions in the audio device.
import type { Impact } from './physics.ts'
import * as sound from './audio.ts'

export class ThrowMixer {
  private hits: Impact[]
  private at = 0
  private cadence = 1 / 60
  private landed = false
  constructor(hits: Impact[]) {
    this.hits = hits
  }
  update(played: number, step: number, speed: number) {
    if (speed > 4 || this.at === this.hits.length) return
    if (step > 0) this.cadence += 0.35 * (Math.min(step, 0.09) - this.cadence)
    // Account for the discrete frame that presents contact and the drawing
    // work still ahead. On slower displays wait for the actual pose.
    const lead = sound.advance()
    const display = Math.min(0.095, this.cadence * 1.35)
    const early = Math.max(0, lead - display)
    const horizon = early + (this.cadence < 0.032 ? 0.021 : 0)
    const until = played + horizon * speed
    while (this.at < this.hits.length && this.hits[this.at].time <= until) {
      const hit = this.hits[this.at++]
      const dt = (hit.time - played) / speed
      const first = hit.kind === 'felt' && !this.landed
      if (first) this.landed = true
      // A very late frame can span the whole first bounce. Retain its
      // arrival, but suppress the backlog of minor taps in that interval.
      if (!first && dt < -0.045 && (hit.speed < 0.65 || dt < -0.085)) continue
      const delay = Math.max(0, Math.max(-this.cadence * 0.27, dt) + display - lead)
      sound.impact(hit, delay)
    }
  }
}
