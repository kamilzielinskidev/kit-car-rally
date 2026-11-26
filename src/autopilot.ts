import type { Car } from './car'
import type { Input } from './input'
import type { Track } from './track'
import { STEP } from './stage/road'

// Autopilot (D97): drives a stage with the real car physics, for balance measurements (step 9) and
// for checking that every stage can be driven. Pure pursuit on the centre line for steering; a speed
// plan from the road's curvature and grip (corner limit, then braking distance) for the pedals.
// Skill: margin = share of the grip limit it dares to use, noise = steering wobble, brake = share of
// full braking it plans with.

export type Skill = { margin: number; brake: number; noise: number }
export const SKILLS: Record<string, Skill> = {
  ace: { margin: 0.97, brake: 0.85, noise: 0 },
  good: { margin: 0.9, brake: 0.75, noise: 0.04 },
  casual: { margin: 0.8, brake: 0.65, noise: 0.08 },
}

const G = 9.81

export class Autopilot {
  private plan: Float32Array
  private stuck = 0
  private reverse = 0
  private back = 0 // steering while backing out: opposite of the way the nose must swing
  private wobble = 0
  private seed = 1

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
    const ks = k.map((_, i) => Math.max(...Array.from({ length: 7 }, (_, j) => k[Math.min(n - 1, Math.max(0, i + j - 3))])))
    this.plan = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const mu = track.surface(i, 0).mu * grip * skill.margin
      this.plan[i] = Math.min(60, Math.sqrt((mu * G) / Math.max(ks[i], 1e-4)))
    }
    // Crests (D140): over one that leads into a corner within 60 m, stay near the take-off speed so
    // the car does not fly past the turn-in.
    for (let i = 1; i < n - 1; i++) {
      const b = -track.bend(i)
      if (b > 0.01 && ks.slice(i, i + 30).some((v) => v > 1 / 150)) this.plan[i] = Math.min(this.plan[i], Math.sqrt(G / b) * 1.15)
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
    const look = Math.min(22, Math.max(6, 4 + 0.5 * v))
    const ti = Math.min(n - 1, car.idx + Math.round(look / STEP))
    const p = t.pts[ti]
    const dx = p.x - car.pos.x, dz = p.z - car.pos.z
    const s = Math.sin(car.heading), c = Math.cos(car.heading)
    const fwd = dx * s + dz * c, right = -dx * c + dz * s
    const alpha = Math.atan2(right, Math.max(fwd, 0.1))
    const delta = Math.atan((2.45 * 2 * Math.sin(alpha)) / look)
    this.wobble += (this.rand() * this.skill.noise * 2 - this.wobble) * Math.min(1, dt * 3)
    const steer = Math.max(-1, Math.min(1, (delta * (1 + Math.abs(v) / 18)) / 0.6 + this.wobble))
    const want = this.plan[Math.min(n - 1, car.idx + 2)]
    let throttle = v < want - 0.5 ? 1 : v < want ? 0.4 : 0
    const brake = v > want + 1.5 ? Math.min(1, (v - want) / 4) : 0
    if (brake) throttle = 0
    if (Math.abs(car.slip) > 0.1) throttle = Math.min(throttle, 0.3) // ease off in a slide, as a driver would
    // Stuck against something: back off for a moment.
    this.stuck = v < 1 && throttle ? this.stuck + dt : 0
    if (this.stuck > 1.5) {
      this.stuck = 0
      this.reverse = 1.8
      this.back = -Math.sign(steer || 1)
    }
    return { steer, throttle, brake, handbrake: false }
  }
}
