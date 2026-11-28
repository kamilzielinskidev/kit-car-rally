import type { Car } from './car'
import type { Fx } from './data'
import type { Track } from './track'
import { STEP } from './stage/road'

// Drift score (D146, D149, D157, D159): points per second = slip angle in degrees × speed in m/s ×
// `rate` while the car drifts; a drift of `min` s or more adds 1 to the multiplier, up to `max`; the
// chain bar runs `time` s after a drift and waits on straights (road bending less than `straight`
// rad/m); when it empties, or at a split or the finish, points × multiplier are banked. A hit or a
// trip back onto the road loses the chain (the game decides which hits count). No DOM, so the
// autopilot can score whole races headless. All *tune*.
const CHAIN = { rate: 0.1, min: 1, max: 5, time: 3, straight: 1 / 250 }
// Scoring fx (traits, cards): anglePoints (share more above `bigAngle`), fastPoints (share more above
// `fast` m/s), bankPoints (share more when banking).
const BIG_ANGLE = 35, FAST = 90 / 3.6

export class Score {
  points = 0 // the chain, not yet banked
  mult = 1
  bar = 0 // s left on the chain bar
  banked = 0 // the race's score
  private time = 0 // s into the current drift
  private straight: Uint8Array // per road sample: 1 where the chain bar waits

  constructor(track: Track, public fx: Fx = {}) {
    // Straight: the road turns less than CHAIN.straight per metre over the 20 m around the sample.
    const f = track.fwd, n = f.length, k = 5
    this.straight = new Uint8Array(n)
    for (let i = 0; i < n; i++) {
      const a = f[Math.max(0, i - k)], b = f[Math.min(n - 1, i + k)]
      this.straight[i] = Math.acos(Math.min(1, a.x * b.x + a.z * b.z)) < CHAIN.straight * 2 * k * STEP ? 1 : 0
    }
  }

  // Share of the chain bar left, for the HUD.
  get share() {
    return this.bar / CHAIN.time
  }

  step(car: Car, dt: number) {
    if (car.drifting) {
      const angle = (Math.abs(car.slip) * 180) / Math.PI, fx = this.fx
      const bonus = (angle > BIG_ANGLE ? 1 + (fx.anglePoints ?? 0) : 1) * (car.speed > FAST ? 1 + (fx.fastPoints ?? 0) : 1)
      this.points += angle * car.speed * CHAIN.rate * bonus * dt
      this.time += dt
      if (this.time >= CHAIN.min && this.time - dt < CHAIN.min) this.mult = Math.min(CHAIN.max, this.mult + 1)
      this.bar = CHAIN.time
      return
    }
    this.time = 0
    if (this.bar <= 0) return
    if (!this.straight[car.idx]) this.bar -= dt
    if (this.bar <= 0) this.bank()
  }

  bank() {
    this.banked += this.points * this.mult * (1 + (this.fx.bankPoints ?? 0))
    this.drop()
  }

  drop() {
    this.points = this.bar = this.time = 0
    this.mult = 1
  }
}
