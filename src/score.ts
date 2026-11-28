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
// Where the scoring traits and cards (D158) pay more: a big angle, speed, a long drift, a fast drift
// for VTEC kick, a flick straight into the other side; walls, hairpins and crowds nearby.
const BIG_ANGLE = 35, FAST = 90 / 3.6, VTEC = 110 / 3.6, LONG = 3, FLICK = 0.5, CROWD = 20 // degrees, m/s, s, s, m
// A knock closing slower than this (km/h) keeps the chain; the Wolf GTi's trait raises it (D159).
const KNOCK = 20

export class Score {
  points = 0 // the chain, not yet banked
  mult = 1
  bar = 0 // s left on the chain bar
  banked = 0 // the race's score
  private time = 0 // s into the current drift
  private since = Infinity // s since the last drift ended
  private side = 0 // which way the last drift went
  private flick = false // this drift flicked out of one the other way
  private straight: Uint8Array // per road sample: 1 where the chain bar waits
  private hairpin: Uint8Array // per road sample: 1 in a grade 1–2 corner
  private crowd: Uint8Array // per road sample: 1 near spectators

  constructor(
    private track: Track,
    public fx: Fx = {},
  ) {
    // Straight: the road turns less than CHAIN.straight per metre over the 20 m around the sample.
    const f = track.fwd, n = f.length, k = 5
    this.straight = new Uint8Array(n)
    for (let i = 0; i < n; i++) {
      const a = f[Math.max(0, i - k)], b = f[Math.min(n - 1, i + k)]
      this.straight[i] = Math.acos(Math.min(1, a.x * b.x + a.z * b.z)) < CHAIN.straight * 2 * k * STEP ? 1 : 0
    }
    const mark = (a: number, b: number, into: Uint8Array) => {
      for (let i = Math.max(0, Math.floor(a / STEP)); i <= Math.min(n - 1, b / STEP); i++) into[i] = 1
    }
    this.hairpin = new Uint8Array(n)
    for (const note of track.stage.notes) if (note.grade && note.grade <= 2) mark(note.s, note.to, this.hairpin)
    this.crowd = new Uint8Array(n)
    for (const [s] of track.stage.crowds) mark(s - CROWD, s + CROWD, this.crowd)
    this.drop()
  }

  private get barTime() {
    return Math.max(0.5, CHAIN.time + (this.fx.chainTime ?? 0))
  }

  // Share of the chain bar left, for the HUD.
  get share() {
    return this.bar / this.barTime
  }

  step(car: Car, dt: number) {
    const fx = this.fx, f = (k: string) => fx[k] ?? 0
    if (!car.drifting) {
      if (this.time > 0) this.since = 0
      this.since += dt
      this.time = 0
      if (this.bar <= 0) return
      if (!this.straight[car.idx]) this.bar -= dt
      if (this.bar <= 0) this.bank()
      return
    }
    const side = Math.sign(car.slip)
    if (this.time === 0) {
      this.flick = this.since < FLICK && side === -this.side
      this.side = side
    }
    const angle = (Math.abs(car.slip) * 180) / Math.PI
    let bonus = 1 + f('points')
    if (angle > BIG_ANGLE) bonus *= 1 + f('anglePoints')
    if (car.speed > FAST) bonus *= 1 + f('fastPoints')
    if (this.time > LONG) bonus *= 1 + f('longPoints')
    if (this.hairpin[car.idx]) bonus *= 1 + f('hairpinPoints')
    if (this.crowd[car.idx]) bonus *= 1 + f('crowdPoints')
    if (f('wallPoints') && this.track.nearEdge(car.idx, car.lateral)) bonus *= 1 + f('wallPoints')
    this.points += angle * car.speed * CHAIN.rate * bonus * dt
    const min = Math.max(0.3, CHAIN.min + f('chainMin'))
    if (this.time < min && this.time + dt >= min) {
      const extra = (car.speed > VTEC ? Math.round(f('fastMult')) : 0) + (this.flick ? Math.round(f('flickMult')) : 0)
      this.mult = Math.min(CHAIN.max + Math.round(f('multCap')), this.mult + 1 + extra)
    }
    this.time += dt
    this.bar = this.barTime
  }

  // A hit closing at `speed` m/s (Infinity: a trip back onto the road): the chain goes unless it was
  // a knock. True when there was a chain to lose.
  hit(speed: number) {
    if (speed * 3.6 < Math.max(KNOCK, this.fx.wallTap ?? 0)) return false
    const lost = this.points > 0
    this.drop()
    return lost
  }

  bank() {
    this.banked += this.points * this.mult * (1 + (this.fx.bankPoints ?? 0))
    this.drop()
  }

  // The chain starts again; Chain starter (team perk, D160) starts it higher.
  drop() {
    this.points = this.bar = this.time = 0
    this.mult = 1 + Math.round(this.fx.chainStart ?? 0)
  }
}
