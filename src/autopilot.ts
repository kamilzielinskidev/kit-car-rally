import type { Car } from './car'
import type { Input } from './input'
import type { Track } from './track'
import { STEP } from './stage/road'
import type { Score } from './score'

// Drift autopilot (D97, D157): drives a road with the real car physics, for the field's reference
// score (npm run roads), balance runs (npm run autopilot) and browser checks (?autopilot=good).
// Steering: pure pursuit on the direction of travel, so it holds a line in a drift too. Pedals: a
// speed plan from the road's curvature and grip, lower than a grip driver's because a drift corners
// less hard (corner limit, then braking distance). Into a corner it flicks the steering and taps the
// handbrake (D152). Skill: margin = share of the grip limit it dares to use, brake = share of full
// braking it plans with, noise = steering wobble.

export type Skill = { margin: number; brake: number; noise: number }
export const SKILLS: Record<string, Skill> = {
  ace: { margin: 0.95, brake: 0.85, noise: 0 },
  good: { margin: 0.85, brake: 0.75, noise: 0.04 },
  casual: { margin: 0.75, brake: 0.65, noise: 0.08 },
}

const G = 9.81
const DRIFTING = 0.75 // a drift corners at this share of the grip limit
const TAP = 0.15, COOL = 1.2 // s of handbrake per entry, s before the next one
const CORNER = 1 / 150 // curvature ahead (1/m) worth a drift entry

export class Autopilot {
  private plan: Float32Array
  private k: Float32Array // curvature per sample, smoothed
  private stuck = 0
  private reverse = 0
  private back = 0 // steering while backing out: opposite of the way the nose must swing
  private wobble = 0
  private seed = 1
  private tap = 0
  private cool = 0

  constructor(
    private track: Track,
    private car: Car,
    private skill: Skill,
    grip: number, // car grip factor × weather, the surface's own mu is added per sample
  ) {
    const n = track.pts.length, f = track.fwd
    const k = new Float32Array(n)
    for (let i = 1; i < n - 1; i++) {
      const a = Math.atan2(f[i - 1].x, f[i - 1].z), b = Math.atan2(f[i + 1].x, f[i + 1].z)
      let d = b - a
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI
      k[i] = Math.abs(d) / (2 * STEP)
    }
    this.k = k.map((_, i) => Math.max(...Array.from({ length: 7 }, (_, j) => k[Math.min(n - 1, Math.max(0, i + j - 3))])))
    this.plan = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const mu = track.surface(i, 0).mu * grip * skill.margin * DRIFTING
      this.plan[i] = Math.min(32, Math.sqrt((mu * G) / Math.max(this.k[i], 1e-4)))
    }
    // Crests (D140): over one that leads into a corner within 60 m, stay near the take-off speed so
    // the car does not fly past the turn-in.
    for (let i = 1; i < n - 1; i++) {
      const b = -track.bend(i)
      if (b > 0.01 && this.k.slice(i, i + 30).some((v) => v > CORNER)) this.plan[i] = Math.min(this.plan[i], Math.sqrt(G / b) * 1.15)
    }
    for (let i = n - 2; i >= 0; i--) {
      const mu = track.surface(i, 0).mu * grip * skill.brake
      this.plan[i] = Math.min(this.plan[i], Math.sqrt(this.plan[i + 1] ** 2 + 2 * mu * G * STEP))
    }
  }

  private rand() {
    this.seed = (this.seed * 16807) % 2147483647
    return this.seed / 2147483647 - 0.5
  }

  input(dt: number): Input {
    const car = this.car, t = this.track, n = t.pts.length
    const v = car.speed
    if (this.reverse > 0) {
      this.reverse -= dt
      return { steer: this.back, throttle: 0, brake: 1, handbrake: false }
    }
    const p = t.pts[Math.min(n - 1, car.idx + 7)]
    let err = Math.atan2(p.x - car.pos.x, p.z - car.pos.z) - Math.atan2(car.vel.x, car.vel.y)
    err -= Math.round(err / (2 * Math.PI)) * 2 * Math.PI
    this.wobble += (this.rand() * this.skill.noise * 2 - this.wobble) * Math.min(1, dt * 3)
    let steer = Math.max(-1, Math.min(1, -err * 4 + this.wobble))
    const want = this.plan[Math.min(n - 1, car.idx + 2)]
    const throttle = v < want ? 1 : 0
    const brake = v > want + 3 ? 1 : 0
    // Drift entry: a corner coming up and no drift yet.
    this.tap -= dt
    this.cool -= dt
    const ahead = Math.max(...Array.from({ length: 15 }, (_, j) => this.k[Math.min(n - 1, car.idx + 5 + j)]))
    if (this.tap <= 0 && this.cool <= 0 && !car.drifting && ahead > CORNER && Math.abs(steer) > 0.15 && v > 12) {
      this.tap = TAP
      this.cool = COOL
    }
    if (this.tap > 0) steer = Math.sign(steer) * Math.max(0.6, Math.abs(steer)) // flick into the corner
    // Stuck against something: back off for a moment.
    this.stuck = v < 1 && throttle ? this.stuck + dt : 0
    if (this.stuck > 1.5) {
      this.stuck = 0
      this.reverse = 1.8
      this.back = -Math.sign(steer || 1)
    }
    return { steer, throttle, brake, handbrake: this.tap > 0 }
  }
}

// One headless race for the toolbox (reference scores, balance runs): the pilot drives, the score
// counts as in a race (a hit costs the drift in progress and a step of the multiplier, a trip back
// onto the road the chain, D185; splits and the finish bank it), and `split(k)` runs at each split
// (card picks). Gives the banked score per sector.
export function race(track: Track, car: Car, pilot: Autopilot, score: Score, splits: number[], split?: (k: number) => void, limit = 1500) {
  const DT = 1 / 240, end = track.finishIdx * STEP, sectors: number[] = []
  let t = 0, last = 0, resets = 0
  const bank = () => {
    score.bank()
    sectors.push(score.banked - last)
    last = score.banked
  }
  car.onDamage = (add, _x, _z, speed) => (add.body > 0.6 || (add.body > 0 && speed > 4)) && score.hit(speed)
  car.onReset = () => {
    resets++
    score.off()
  }
  while (t < limit && !car.wrecked && car.s < end) {
    car.step(DT, pilot.input(DT))
    score.step(car, DT)
    t += DT
    if (sectors.length < splits.length && car.s >= splits[sectors.length]) {
      bank()
      split?.(sectors.length - 1)
    }
  }
  const done = car.s >= end
  if (done) bank()
  else score.drop()
  return { sectors, score: score.banked, time: done ? t : Infinity, wrecked: car.wrecked, resets }
}
