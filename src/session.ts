import * as THREE from 'three'
import { rng, shared } from './ps1'
import { FOG, type LookMaps } from './look'
import { Track } from './track'
import { type Country, type Note, STEP, type Stage } from './stage/road'
import { pace } from './stage/generate'
import type { Car } from './car'
import { type Input, readInput } from './input'
import type { Data, Fx, Weather } from './data'
import type { Conditions, Damage, StageResult } from './run'
import type { World } from './world'
import { hazardMesh } from './models'

// One stage being driven (design.md §5, §11): countdown, clock, splits against the field at three
// checkpoints, pace notes, run events and road hazards, damage, finish or failure.

const DT = 1 / 240 // fixed physics step; tyre forces at low speed need small steps
const COUNT = 3 // s of countdown
const HAZARD: Record<string, { model: string; r: number; harm: number; speed: number }> = {
  poland: { model: 'boar', r: 0.6, harm: 0.8, speed: 3 },
  sweden: { model: 'moose', r: 1.1, harm: 1.6, speed: 1.6 },
  mexico: { model: 'goat', r: 0.5, harm: 0.6, speed: 2.4 },
  france: { model: 'cow', r: 1, harm: 1.3, speed: 1.2 },
  italy: { model: 'vespa', r: 0.7, harm: 0.9, speed: 6 },
}

export type SessionOpts = {
  stage: Stage
  country: Country
  maps: LookMaps
  fx: Fx
  damage: Damage
  conditions: Conditions
  field: { name: string; time: number }[] // the field's stage times, s
  rival: number // the rival's index in the field
  weatherGrip: (w: Weather) => { tarmac: number; loose: number }
  useOnce: (key: string) => boolean // consume a once-per-run perk
  seed: number // run seed and stage row: punctures repeat with the run (D16)
}

export const SPLITS = [0.25, 0.5, 0.75] // checkpoints, as shares of the stage
export type Split = { k: number; time: number; field: number[] } // your time and the field's at checkpoint k, s
export type Calls = { notes: Note[]; lost: boolean }

export class Session {
  readonly track: Track
  state: 'count' | 'run' | 'done' = 'count'
  clock = -COUNT
  result?: StageResult
  calls: Calls = { notes: [], lost: false }
  splits: Split[] = []
  onSplit?: (s: Split) => void
  onFinish?: (r: StageResult) => void
  onCount?: (n: number) => void
  onEvent?: (kind: string) => void
  input?: () => Input // the autopilot drives here instead of the player
  throttle = 0 // as last applied, for the engine sound
  brake = 0 // as last applied, for the brake lights
  private acc = 0
  private top = 0
  private drift = 0
  private slide = 0 // current slide, s
  private smoke = 0
  private notes: Note[]
  private checkpoints: number[] // s, m
  private pace: ReturnType<typeof pace>
  private hazard?: { mesh: THREE.Object3D; frames: THREE.Object3D[]; lat: number; dir: number; s: number; on: boolean; done: boolean; kind: (typeof HAZARD)[string] }
  private eventS = Infinity
  private lostUntil = -Infinity
  private showered = false
  private camDir = new THREE.Vector3()
  private camPos = new THREE.Vector3()
  private shake = 0
  readonly vmax: number

  constructor(
    private world: World,
    private car: Car,
    readonly o: SessionOpts,
  ) {
    this.track = new Track(o.stage, o.country, o.maps)
    world.scene.add(this.track.group)
    world.renderer.setClearColor(world.sky.apply(o.country, o.conditions.tod, o.conditions.weather))
    car.track = this.track
    car.idx = this.track.startIdx
    car.damage = { ...o.damage }
    car.weatherGrip = o.weatherGrip(o.conditions.weather)
    car.rand = rng(o.seed)
    car.reset()
    car.punctured = car.wrecked = false // a puncture lasts until the stage ends, even through a reset
    this.pace = pace(o.stage, o.country)
    this.vmax = this.pace.vmax
    const a = this.track.startIdx * STEP, b = this.track.finishIdx * STEP
    this.checkpoints = SPLITS.map((f) => a + f * (b - a))
    this.notes = o.stage.notes.map((n) => ({ ...n, mods: [...n.mods] }))
    const ev = o.conditions.event
    if (ev) {
      this.eventS = a + ev.at * (b - a)
      // Roof light pod levels 2–3 (Golf, design.md §3) spot hazards sooner.
      const warn = 1 + (o.fx.warn ?? 0)
      if (ev.kind === 'hazard' || ev.kind === 'tree') this.notes.push({ s: this.eventS - 30 * warn, to: this.eventS, grade: 0, dir: 0, mods: ['Caution!'] })
      this.notes.sort((x, y) => x.s - y.s)
      if (ev.kind === 'tree') this.fallenTree()
      if (ev.kind === 'hazard') this.placeHazard()
    }
    shared.uHeadRange.value = 55 * (1 + (o.fx.lights ?? 0))
    this.camDir.set(Math.sin(car.heading), 0, Math.cos(car.heading))
    this.camPos.copy(car.pos).addScaledVector(this.camDir, -6.2).add(new THREE.Vector3(0, 2.4, 0))
    this.track.stream(this.camPos.x, this.camPos.z)
  }

  dispose() {
    this.world.scene.remove(this.track.group)
    this.track.dispose()
    if (this.hazard) this.world.scene.remove(this.hazard.mesh)
    this.car.track.obstacles = []
  }

  // A log across one lane, flagged by a Caution! call (design.md §8).
  private fallenTree() {
    const i = Math.round(this.eventS / STEP), p = this.track.pts[i], f = this.track.fwd[i], half = this.track.half[i]
    const side = Math.sin(this.eventS) > 0 ? 1 : -1
    const log = hazardMesh('log')
    // Log along the lane: from the edge to just past the centre line.
    const mid = side * half * 0.45
    log.position.set(p.x - f.z * mid, p.y, p.z + f.x * mid)
    log.rotation.y = Math.atan2(f.x, f.z) + Math.PI / 2
    this.world.scene.add(log)
    this.hazard = { mesh: log, frames: [], lat: mid, dir: 0, s: this.eventS, on: false, done: true, kind: { model: 'log', r: 0.5, harm: 1, speed: 0 } }
    for (let l = -0.1; l <= 1.05; l += 0.27) {
      const lat = side * half * l
      this.track.obstacles.push({ x: p.x - f.z * lat, z: p.z + f.x * lat, y: p.y, r: 0.45, harm: 0.9 })
    }
  }

  private placeHazard() {
    const kind = HAZARD[this.o.country.id] ?? HAZARD.poland
    const model = kind.model === 'goat' && Math.sin(this.eventS) > 0.3 ? 'dog' : kind.model
    const frames = model === 'vespa' ? [hazardMesh('vespa')] : [hazardMesh(`${model}A`), hazardMesh(`${model}B`)]
    const mesh = new THREE.Group()
    frames.forEach((m, k) => {
      m.visible = k === 0
      mesh.add(m)
    })
    mesh.visible = false
    this.world.scene.add(mesh)
    const dir = Math.cos(this.eventS) > 0 ? 1 : -1
    this.hazard = { mesh, frames, lat: 0, dir, s: this.eventS, on: false, done: false, kind }
  }

  private moveHazard(dt: number, now: number) {
    const h = this.hazard
    if (!h || h.done) return
    const i = Math.round(h.s / STEP), p = this.track.pts[i], f = this.track.fwd[i], half = this.track.half[i]
    if (!h.on) {
      if (this.car.s < h.s - 75 * (1 + (this.o.fx.warn ?? 0) * 0.5)) return
      h.on = true
      h.lat = -h.dir * (half + 5)
      h.mesh.visible = true
      this.onEvent?.('hazard')
    }
    h.lat += h.dir * h.kind.speed * dt
    const x = p.x - f.z * h.lat, z = p.z + f.x * h.lat
    h.mesh.position.set(x, p.y, z)
    h.mesh.rotation.y = Math.atan2(-f.z * h.dir, f.x * h.dir)
    h.mesh.position.y += Math.abs(Math.sin(now / 90)) * 0.05
    h.frames.forEach((m, k) => (m.visible = h.frames.length < 2 || (Math.floor(now / 180) % 2 === k)))
    this.track.obstacles = [{ x, z, y: p.y, r: h.kind.r, harm: h.kind.harm }]
    if (Math.abs(h.lat) > half + 8) {
      h.done = true
      h.mesh.visible = false
      this.track.obstacles = []
    }
  }

  // Current and next pace-note calls (D12), called ~3 s ahead; Recce footage shows one more; a sleepy
  // or hungover co-driver is half a corner or a corner late (design.md §6, §9); Lost page hides them.
  private updateCalls() {
    const car = this.car, fx = this.o.fx, late = fx.noteLate ?? 0
    if (this.clock < this.lostUntil) return (this.calls = { notes: [], lost: true })
    const k = this.notes.findIndex((n) => n.s > car.s)
    if (k < 0) return (this.calls = { notes: [], lost: false })
    const from = late >= 1 ? Math.max(0, k - 1) : k
    const reach = Math.max(30, car.speed * 3) * (late >= 0.5 && late < 1 ? 0.5 : 1)
    const near = this.notes[from].s - car.s < reach || late >= 1
    this.calls = { notes: near ? this.notes.slice(from, from + 2 + (fx.notesAhead ?? 0)) : [], lost: false }
  }

  update(dt: number, now: number) {
    const car = this.car
    this.acc += dt
    const inp = this.input?.() ?? readInput()
    // Before the start and after the finish the handbrake holds the car (the brake pedal at a standstill
    // would select reverse).
    const held: Input = { steer: this.state === 'count' ? inp.steer : 0, throttle: 0, brake: 0, handbrake: true }
    this.throttle = this.state === 'done' ? 0 : inp.throttle
    this.brake = this.state === 'run' ? inp.brake : 1
    while (this.acc >= DT) {
      this.acc -= DT
      if (this.state === 'count') {
        const before = Math.ceil(-this.clock)
        this.clock += DT
        if (Math.ceil(-this.clock) !== before) this.onCount?.(Math.max(0, Math.ceil(-this.clock)))
        if (this.clock >= 0) this.state = 'run'
      } else if (this.state === 'run') this.clock += DT
      car.step(DT, this.state === 'run' ? inp : held)
      if (this.state !== 'run') continue
      this.top = Math.max(this.top, car.speed)
      const slipDeg = (Math.abs(car.slip) * 180) / Math.PI
      if (slipDeg > 10 && car.speed > 8 && !car.air) this.drift += slipDeg * DT
      this.slide = slipDeg > 15 && car.speed > 11 ? this.slide + DT : 0
      if (Math.abs(this.slide - 1.5) < DT / 2) this.smoke++
      for (const [k, s] of this.checkpoints.entries()) if (this.splits.length === k && car.s >= s) this.split(k)
      if (car.s >= this.eventS && this.o.conditions.event) this.trigger()
      // Duct tape: once, when the body drops below 20% (design.md §6).
      if (car.damage.body >= 80 && !car.wrecked && this.o.useOnce('ductTape')) car.damage.body -= this.o.fx.ductTape ?? 30
      if (car.wrecked) return this.end(false, true)
      if (car.s >= this.track.finishIdx * STEP) return this.end(false, false)
    }
    this.moveHazard(dt, now)
    this.fogBank()
    this.updateCalls()
    car.sync()
    this.track.animate(now / 1000)
    this.camera(dt)
    this.track.stream(this.camPos.x, this.camPos.z)
  }

  private split(k: number) {
    const frac = this.pace.t[Math.round(this.checkpoints[k] / STEP)] / this.pace.t[this.pace.finish]
    const s: Split = { k, time: this.clock, field: this.o.field.map((d) => frac * d.time) }
    this.splits.push(s)
    // Grudge: extra speed while the rival is ahead on the split.
    this.car.boost = s.time > s.field[this.o.rival] ? this.o.fx.grudge ?? 0 : 0
    this.onSplit?.(s)
  }

  private trigger() {
    const ev = this.o.conditions.event!
    if (this.eventS === Infinity) return
    this.eventS = Infinity
    if (ev.kind === 'lostpage') this.lostUntil = this.clock + 20
    if (ev.kind === 'shower' && !this.showered) {
      this.showered = true
      this.car.weatherGrip = this.o.weatherGrip('rain')
      this.world.renderer.setClearColor(this.world.sky.apply(this.o.country, this.o.conditions.tod, 'rain'))
    }
    if (ev.kind !== 'hazard' && ev.kind !== 'tree') this.onEvent?.(ev.kind)
  }

  // Fog bank (design.md §8): visibility drops for one section around the event point.
  private fogBank() {
    const ev = this.o.conditions.event
    if (ev?.kind !== 'fogbank') return
    const a = this.track.startIdx * STEP, b = this.track.finishIdx * STEP, at = a + ev.at * (b - a)
    const d = this.car.s - at, k = d < -120 || d > 220 ? 0 : Math.min(1, Math.min(d + 120, 220 - d) / 60)
    const base = FOG[this.o.conditions.weather]
    shared.uFog.value.set(base[0] + (8 - base[0]) * k, base[1] + (55 - base[1]) * k)
  }

  retire() {
    if (this.state !== 'done') this.end(true, false)
  }

  private end(retired: boolean, wrecked: boolean) {
    this.state = 'done'
    this.car.boost = 0
    this.result = {
      time: retired || wrecked ? Infinity : Math.max(1, this.clock - (this.o.fx.startBonus ?? 0)),
      top: this.top,
      drift: this.drift,
      smoke: this.smoke,
      damage: { ...this.car.damage },
      wrecked,
      retired,
    }
    this.onFinish?.(this.result)
  }

  hit(strength: number) {
    this.shake = Math.min(1, this.shake + strength)
  }

  private camera(dt: number) {
    const car = this.car, cam = this.world.camera
    const fwd = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading))
    // Aim between the nose and the direction of travel, so a slide shows its angle.
    const travel = new THREE.Vector3(car.vel.x, 0, car.vel.y)
    if (travel.dot(fwd) > 3) fwd.add(travel.normalize()).normalize()
    this.camDir.lerp(fwd, 1 - Math.exp(-dt * 5)).normalize()
    const want = car.pos.clone().addScaledVector(this.camDir, -6.2).add(new THREE.Vector3(0, 2.4, 0))
    this.camPos.lerp(want, 1 - Math.exp(-dt * 10))
    cam.position.copy(this.camPos)
    this.shake = Math.max(0, this.shake - dt * 2.5)
    const j = this.shake * this.shake * 0.25
    cam.position.x += (Math.random() - 0.5) * j
    cam.position.y += (Math.random() - 0.5) * j
    cam.lookAt(car.pos.x + this.camDir.x * 3, car.pos.y + 1, car.pos.z + this.camDir.z * 3)
    shared.uHeadPos.value.set(car.pos.x, car.pos.y + 0.6, car.pos.z)
    shared.uHeadDir.value.set(Math.sin(car.heading), -0.06, Math.cos(car.heading)).normalize()
  }
}
