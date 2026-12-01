import type { Car } from './car'
import type { Fx } from './data'
import type { Track } from './track'
import { STEP } from './stage/road'

// Drift score (D146, D149, D157, D159): points per second = slip angle in degrees × speed in m/s ×
// `rate` while the car drifts; a drift of `min` s or more adds 1 to the multiplier, up to `max`; the
// chain bar runs `time` s after a drift and waits on straights (road bending less than `straight`
// rad/m); when it empties, or at a split or the finish, points × multiplier are banked. Off the road
// nothing scores; a hit voids the drift in progress and drops the multiplier a step, a trip back onto
// the road loses the chain (D185; the game decides which hits count). No DOM, so the autopilot can
// score whole races headless. All *tune*.
const CHAIN = { rate: 0.1, min: 1, max: 5, time: 3, straight: 1 / 250 }
const QUIET = 10 // points: a chain under this banks or goes without a word (D185)
// Where the scoring traits and cards (D158) pay more: a big angle, speed, a long drift, a fast drift
// for VTEC kick, a flick straight into the other side; walls, hairpins and crowds nearby.
const BIG_ANGLE = 35, FAST = 70 / 3.6, VTEC = 110 / 3.6, LONG = 3, FLICK = 0.5, CROWD = 20 // degrees, m/s, s, s, m
// A knock closing slower than this (km/h) keeps the chain; the Wolf GTi's trait raises it (D159).
const KNOCK = 20

// What a drift qualified for, shown as tags on its word (D170); the fx key that pays for each.
export type Tag = 'angle' | 'fast' | 'long' | 'hairpin' | 'crowd' | 'wall' | 'flick'
export const PAYS: Record<Tag, string> = { angle: 'anglePoints', fast: 'fastPoints', long: 'longPoints', hairpin: 'hairpinPoints', crowd: 'crowdPoints', wall: 'wallPoints', flick: 'flickMult' }
// A drift's word by its raw points: the drift autopilot's p50, p75, p90 and p98 (D170). *tune*
export const WORDS: [number, string][] = [[175, 'insane'], [130, 'awesome'], [95, 'great'], [60, 'nice']]
export type BankCause = 'fuse' | 'split' | 'finish'
export type ScoreEvents = {
  drift?(points: number, tags: Tag[], n: number): void // a drift of `min` s or more ended; n: its number in the chain
  mult?(m: number): void
  bank?(total: number, points: number, mult: number, cause: BankCause): void
  hit?(points: number, from: number, to: number): void // a hit voided `points` of the drift in progress, the multiplier dropped from → to
  lost?(points: number, mult: number): void // a trip back onto the road lost the chain
}

export class Score {
  points = 0 // the chain, not yet banked
  mult = 1
  bar = 0 // s left on the chain bar
  banked = 0 // the race's score
  on: ScoreEvents = {} // for the HUD and sound; the toolbox leaves it empty
  stats = { best: 0, top: 1, longest: 0, insane: 0, lost: 0 } // for the results tally (D170)
  private time = 0 // s into the current drift
  private drift = 0 // raw points of the current drift
  private n = 0 // drifts in this chain
  private tags = new Set<Tag>() // of the current drift
  private since = Infinity // s since the last drift ended
  private side = 0 // which way the last drift went
  private flick = false // this drift flicked out of one the other way
  private void = false // this drift was hit: it scores nothing more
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

  private get min() {
    return Math.max(0.3, CHAIN.min + (this.fx.chainMin ?? 0))
  }

  // The highest multiplier, Showman included.
  get cap() {
    return CHAIN.max + Math.round(this.fx.multCap ?? 0)
  }

  // Share of the chain bar left, for the HUD.
  get share() {
    return this.bar / this.barTime
  }

  // What the chain would bank now.
  get chain() {
    return this.points * this.mult * (1 + (this.fx.bankPoints ?? 0))
  }

  // The car is drifting past spectators (the crowd cheers, D170).
  get inCrowd() {
    return this.time > 0 && this.tags.has('crowd')
  }

  // The drift in progress, while it scores: its raw points and its tags (the HUD lights them, D185).
  get current() {
    return this.time > 0 && !this.void ? this.drift : 0
  }

  get live(): Tag[] {
    return this.time > 0 && !this.void ? [...this.tags] : []
  }

  private get base() {
    return 1 + Math.round(this.fx.chainStart ?? 0)
  }

  step(car: Car, dt: number) {
    const fx = this.fx, f = (k: string) => fx[k] ?? 0
    if (!car.drifting || Math.abs(car.lateral) > this.track.half[car.idx] + 0.5) {
      if (this.time > 0) {
        this.since = 0
        this.endDrift()
      }
      this.since += dt
      this.time = 0
      if (this.bar <= 0) return
      if (!this.straight[car.idx]) this.bar -= dt
      if (this.bar <= 0) this.bank()
      return
    }
    const side = Math.sign(car.slip), tags = this.tags
    if (this.time === 0) {
      this.flick = this.since < FLICK && side === -this.side
      this.side = side
      if (this.flick) tags.add('flick')
    }
    const angle = (Math.abs(car.slip) * 180) / Math.PI
    const tag = (on: boolean, t: Tag) => {
      if (!on) return 1
      tags.add(t)
      return 1 + f(PAYS[t])
    }
    const bonus =
      (1 + f('points')) *
      tag(angle > BIG_ANGLE, 'angle') *
      tag(car.speed > FAST, 'fast') *
      tag(this.time > LONG, 'long') *
      tag(!!this.hairpin[car.idx], 'hairpin') *
      tag(!!this.crowd[car.idx], 'crowd') *
      tag(this.track.nearEdge(car.idx, car.lateral), 'wall')
    const add = this.void ? 0 : angle * car.speed * CHAIN.rate * bonus * dt
    this.points += add
    this.drift += add
    if (!this.void && this.time < this.min && this.time + dt >= this.min) {
      const extra = (car.speed > VTEC ? Math.round(f('fastMult')) : 0) + (this.flick ? Math.round(f('flickMult')) : 0)
      const m = Math.min(this.cap, this.mult + 1 + extra)
      if (m > this.mult) {
        this.mult = m
        this.stats.top = Math.max(this.stats.top, m)
        this.on.mult?.(m)
      }
    }
    this.time += dt
    this.bar = this.barTime
  }

  // A drift ends: its word, if it lasted long enough to count.
  private endDrift() {
    if (this.time >= this.min && !this.void) {
      this.n++
      this.stats.longest = Math.max(this.stats.longest, this.time)
      if (this.drift >= WORDS[0][0]) this.stats.insane++
      this.on.drift?.(this.drift, [...this.tags], this.n)
    }
    this.void = false
    this.drift = 0
    this.tags.clear()
  }

  // A hit closing at `speed` m/s, unless it was a knock: the drift in progress scores nothing and the
  // multiplier drops a step; the chain's earlier drifts stay (D185).
  hit(speed: number) {
    if (speed * 3.6 < Math.max(KNOCK, this.fx.wallTap ?? 0) || this.points <= 0) return
    const from = this.mult, to = Math.max(this.base, from - 1), lost = this.drift
    this.points -= lost
    this.drift = 0
    if (this.time > 0) this.void = true
    this.mult = to
    if (to < from || lost * from >= QUIET) this.on.hit?.(lost, from, to)
  }

  // Put back on the road: the chain is lost.
  off() {
    if (this.chain >= QUIET) {
      this.stats.lost++
      this.on.lost?.(this.points, this.mult)
    }
    this.drop()
  }

  bank(cause: BankCause = 'fuse') {
    if (this.time > 0) this.endDrift()
    const total = this.chain
    this.banked += total
    if (total >= QUIET) {
      this.stats.best = Math.max(this.stats.best, total)
      this.on.bank?.(total, this.points, this.mult, cause)
    }
    this.drop()
  }

  // The chain starts again; Chain starter (team perk, D160) starts it higher.
  drop() {
    this.points = this.bar = this.time = this.drift = this.n = 0
    this.void = false
    this.tags.clear()
    this.mult = this.base
    this.stats.top = Math.max(this.stats.top, this.mult)
  }
}
