import * as THREE from 'three'
import { rng, shared } from './ps1'
import { FOG, type LookMaps } from './look'
import { type Obstacle, Track } from './track'
import { type Country, type Note, STEP, type Stage } from './stage/road'
import { pace } from './stage/generate'
import type { Car } from './car'
import { type Input, readInput } from './input'
import type { Data, Fx, Weather } from './data'
import type { Conditions, Damage, StageResult } from './run'
import type { World } from './world'
import { hazardMesh } from './models'

// One race being driven (design.md §5, §11, D120): countdown, clock, splits against the field, the
// card moment at each split (D121), pace notes, road events and hazards, damage, finish or failure.
// A race quit midway starts over (D134).

const DT = 1 / 240 // fixed physics step; tyre forces at low speed need small steps
const COUNT = 3 // s of countdown
const SLOW = { time: 1, scale: 0.25 } // the card moment: 1 s easing into and out of quarter speed (D121)
// Drift score (D146, D149), while the car drifts (car.ts, D152): points per second = slip angle in degrees ×
// speed in m/s × `rate`; a drift of `min` s or more adds 1 to the multiplier, up to `max`; the chain
// bar runs `time` s after a drift and waits on straights (road bending less than `straight` rad/m).
// When it empties, points × multiplier are banked. All *tune*.
const CHAIN = { rate: 0.1, min: 1, max: 5, time: 3, straight: 1 / 250 }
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
  fx: Fx // the run's, refreshed after every card (setFx)
  damage: Damage
  conditions: Conditions
  field: { name: string; time: number }[] // the field's race times, s
  rival: number // the rival's index in the field
  weatherGrip: (w: Weather) => { tarmac: number; loose: number }
  forgive: () => boolean // a wreck the car survives (Second wind, Insurance)
  seed: number // run seed: punctures repeat with the run (D16)
  score?: boolean // drift score and chain bar (drift test road)
}

// share: the split's share of the leader's race time, for the field's split times.
// top, drift, km: the sector that ended here (the cars' card triggers, D32).
export type Split = { k: number; time: number; share: number; field: number[]; top: number; drift: number; km: number }
export type Calls = { notes: Note[]; lost: boolean }
type RoadEvent = Conditions['events'][number] & { s: number; done: boolean }

export class Session {
  readonly track: Track
  state: 'count' | 'run' | 'done' = 'count'
  clock = 0
  private countLeft = COUNT
  result?: StageResult
  calls: Calls = { notes: [], lost: false }
  splits: Split[] = []
  readonly shares: number[] // each split's share of the road, for the HUD bar
  onSplit?: (s: Split) => void // the split is crossed: money and the HUD
  onPick?: (s: Split) => void // the game is frozen: show the cards, then call resume()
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
  private sector = { top: 0, drift: 0 }
  readonly chain = { points: 0, mult: 1, bar: 0, banked: 0, time: 0 } // bar: s left; time: s into the current drift
  private straight?: Uint8Array // per road sample: 1 where the chain bar waits
  private notes: Note[]
  private checkpoints: number[] // s, m
  private pace: ReturnType<typeof pace>
  private events: RoadEvent[]
  private hazard?: { mesh: THREE.Object3D; frames: THREE.Object3D[]; lat: number; dir: number; s: number; on: boolean; done: boolean; kind: (typeof HAZARD)[string] }
  private logs: THREE.Object3D[] = []
  private logObstacles: Obstacle[] = []
  private moment?: { phase: 'in' | 'hold' | 'out'; t: number; split: Split }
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
    car.punctured = car.wrecked = false
    this.pace = pace(o.stage, o.country)
    this.vmax = this.pace.vmax
    const a = this.track.startIdx * STEP, b = this.track.finishIdx * STEP
    this.checkpoints = o.stage.splits ?? []
    this.shares = this.checkpoints.map((s) => (s - a) / (b - a))
    this.notes = o.stage.notes.map((n) => ({ ...n, mods: [...n.mods] }))
    this.events = o.conditions.events.map((e) => ({ ...e, s: a + e.at * (b - a), done: false }))
    for (const ev of this.events) {
      // Roof light pod levels 2–3 (Golf, design.md §3) spot hazards sooner.
      const warn = 1 + (o.fx.warn ?? 0)
      if (ev.kind === 'hazard' || ev.kind === 'tree') this.notes.push({ s: ev.s - 30 * warn, to: ev.s, grade: 0, dir: 0, mods: ['Caution!'] })
      if (ev.kind === 'tree') this.fallenTree(ev.s)
    }
    this.notes.sort((x, y) => x.s - y.s)
    if (o.score) {
      // Straight: the road turns less than CHAIN.straight per metre over the 20 m around the sample.
      const f = this.track.fwd, n = f.length, k = 5
      this.straight = new Uint8Array(n)
      for (let i = 0; i < n; i++) {
        const a = f[Math.max(0, i - k)], b = f[Math.min(n - 1, i + k)]
        this.straight[i] = Math.acos(Math.min(1, a.x * b.x + a.z * b.z)) < CHAIN.straight * 2 * k * STEP ? 1 : 0
      }
    }
    this.setFx(o.fx)
    this.camDir.set(Math.sin(car.heading), 0, Math.cos(car.heading))
    this.camPos.copy(car.pos).addScaledVector(this.camDir, -6.2).add(new THREE.Vector3(0, 2.4, 0))
    this.track.stream(this.camPos.x, this.camPos.z)
  }

  // After a card: the run's new fx (the car gets them from the game).
  setFx(fx: Fx) {
    this.o.fx = fx
    shared.uHeadRange.value = 55 * (1 + (fx.lights ?? 0))
  }

  dispose() {
    this.world.scene.remove(this.track.group)
    this.track.dispose()
    if (this.hazard) this.world.scene.remove(this.hazard.mesh)
    for (const log of this.logs) this.world.scene.remove(log)
    this.car.track.obstacles = []
  }

  // A log across one lane, flagged by a Caution! call (design.md §8).
  private fallenTree(s: number) {
    const i = Math.round(s / STEP), p = this.track.pts[i], f = this.track.fwd[i], half = this.track.half[i]
    const side = Math.sin(s) > 0 ? 1 : -1
    const log = hazardMesh('log')
    // Log along the lane: from the edge to just past the centre line.
    const mid = side * half * 0.45
    log.position.set(p.x - f.z * mid, p.y, p.z + f.x * mid)
    log.rotation.y = Math.atan2(f.x, f.z) + Math.PI / 2
    this.world.scene.add(log)
    this.logs.push(log)
    for (let l = -0.1; l <= 1.05; l += 0.27) {
      const lat = side * half * l
      this.logObstacles.push({ x: p.x - f.z * lat, z: p.z + f.x * lat, y: p.y, r: 0.45, harm: 0.9 })
    }
    this.track.obstacles = [...this.logObstacles]
  }

  // An animal (or a Vespa) crossing at s, placed when the car gets near; one at a time.
  private placeHazard(s: number) {
    if (this.hazard) this.world.scene.remove(this.hazard.mesh)
    const kind = HAZARD[this.o.country.id] ?? HAZARD.poland
    const model = kind.model === 'goat' && Math.sin(s) > 0.3 ? 'dog' : kind.model
    const frames = model === 'vespa' ? [hazardMesh('vespa')] : [hazardMesh(`${model}A`), hazardMesh(`${model}B`)]
    const mesh = new THREE.Group()
    frames.forEach((m, k) => {
      m.visible = k === 0
      mesh.add(m)
    })
    mesh.visible = false
    this.world.scene.add(mesh)
    const dir = Math.cos(s) > 0 ? 1 : -1
    this.hazard = { mesh, frames, lat: 0, dir, s, on: false, done: false, kind }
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
    this.track.obstacles = [...this.logObstacles, { x, z, y: p.y, r: h.kind.r, harm: h.kind.harm }]
    if (Math.abs(h.lat) > half + 8) {
      h.done = true
      h.mesh.visible = false
      this.track.obstacles = [...this.logObstacles]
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
    this.calls = { notes: near ? this.notes.slice(from, from + 2 + Math.round(fx.notesAhead ?? 0)) : [], lost: false }
  }

  scale = 1 // game time per real time this frame (the card moment slows it)

  update(dt: number, now: number) {
    const car = this.car
    const scale = (this.scale = this.timeScale(dt))
    this.acc += dt * scale
    const inp = this.input?.() ?? readInput()
    // Before the start and after the finish the handbrake holds the car (the brake pedal at a standstill
    // would select reverse).
    const held: Input = { steer: this.state === 'count' ? inp.steer : 0, throttle: 0, brake: 0, handbrake: true }
    this.throttle = this.state === 'done' ? 0 : inp.throttle
    this.brake = this.state === 'run' ? inp.brake : 1
    while (this.acc >= DT) {
      this.acc -= DT
      if (this.state === 'count') {
        const before = Math.ceil(this.countLeft)
        this.countLeft -= DT
        if (Math.ceil(this.countLeft) !== before) this.onCount?.(Math.max(0, Math.ceil(this.countLeft)))
        if (this.countLeft <= 0) this.state = 'run'
      } else if (this.state === 'run') this.clock += DT
      car.step(DT, this.state === 'run' ? inp : held)
      if (this.state !== 'run') continue
      this.top = Math.max(this.top, car.speed)
      this.sector.top = Math.max(this.sector.top, car.speed)
      const slipDeg = (Math.abs(car.slip) * 180) / Math.PI
      if (slipDeg > 10 && car.speed > 8 && !car.air) {
        this.drift += slipDeg * DT
        this.sector.drift += slipDeg * DT
      }
      this.slide = slipDeg > 15 && car.speed > 11 ? this.slide + DT : 0
      if (Math.abs(this.slide - 1.5) < DT / 2) this.smoke++
      if (this.straight) this.scoreDrift()
      const k = this.splits.length
      if (k < this.checkpoints.length && car.s >= this.checkpoints[k] && !this.moment) this.split(k)
      for (const ev of this.events) if (!ev.done && car.s >= ev.s) this.trigger(ev)
      if (car.wrecked && this.o.forgive()) {
        // Second wind or Insurance: the wreck is survived at 15% body, back on the road.
        car.wrecked = false
        car.damage.body = 85
        car.reset()
        car.blink = 1.5
        this.onEvent?.('forgiven')
      }
      if (car.wrecked) return this.end(false, true)
      if (car.s >= this.track.finishIdx * STEP) return this.end(false, false)
      if (this.moment?.phase === 'hold') break
    }
    const gdt = dt * scale // game time: visuals slow and freeze with it
    this.nextHazard()
    this.moveHazard(gdt, now)
    this.fogBank()
    this.updateCalls()
    car.sync()
    this.track.animate(now / 1000)
    this.camera(gdt)
    this.track.stream(this.camPos.x, this.camPos.z)
  }

  // The card moment (D121): ease into quarter speed, freeze while the cards are up, ease back out.
  private timeScale(dt: number) {
    const m = this.moment
    if (!m || this.state === 'done') return 1
    m.t += dt
    if (m.phase === 'in') {
      if (m.t < SLOW.time) return 1 + (SLOW.scale - 1) * (m.t / SLOW.time)
      m.phase = 'hold'
      this.onPick?.(m.split)
    }
    if (m.phase === 'hold') return 0
    if (m.t < SLOW.time) return SLOW.scale + (1 - SLOW.scale) * (m.t / SLOW.time)
    this.moment = undefined
    return 1
  }

  // Cards picked: ease back to normal speed.
  resume() {
    if (this.moment?.phase === 'hold') this.moment = { ...this.moment, phase: 'out', t: 0 }
  }

  get frozen() {
    return this.moment?.phase === 'hold'
  }

  get smokeCount() {
    return this.smoke
  }

  // Share of the chain bar left, for the HUD.
  get chainShare() {
    return this.chain.bar / CHAIN.time
  }

  private scoreDrift() {
    const ch = this.chain, car = this.car
    if (car.drifting) {
      ch.points += ((Math.abs(car.slip) * 180) / Math.PI) * car.speed * CHAIN.rate * DT
      ch.time += DT
      if (ch.time >= CHAIN.min && ch.time - DT < CHAIN.min) ch.mult = Math.min(CHAIN.max, ch.mult + 1)
      ch.bar = CHAIN.time
      return
    }
    ch.time = 0
    if (ch.bar <= 0) return
    if (!this.straight![car.idx]) ch.bar -= DT
    if (ch.bar <= 0) {
      ch.banked += ch.points * ch.mult
      this.dropChain()
    }
  }

  // A wall hit or a trip back onto the road (game.ts): the unbanked points and the multiplier go.
  dropChain() {
    Object.assign(this.chain, { points: 0, mult: 1, bar: 0, time: 0 })
  }

  private split(k: number) {
    const share = this.pace.t[Math.round(this.checkpoints[k] / STEP)] / this.pace.t[this.pace.finish]
    const from = k ? this.checkpoints[k - 1] : this.track.startIdx * STEP
    const s: Split = { k, time: this.clock, share, field: this.o.field.map((d) => share * d.time), ...this.sector, km: (this.checkpoints[k] - from) / 1000 }
    this.sector = { top: 0, drift: 0 }
    this.splits.push(s)
    // Grudge: extra speed while the rival is ahead on the split.
    this.car.boost = s.time > s.field[this.o.rival] ? this.o.fx.grudge ?? 0 : 0
    this.onSplit?.(s)
    this.moment = { phase: 'in', t: 0, split: s }
  }

  // The next hazard event comes into play 300 m before its spot.
  private nextHazard() {
    const ev = this.events.find((e) => e.kind === 'hazard' && !e.done && e.s - this.car.s < 300)
    if (ev && this.hazard?.s !== ev.s) this.placeHazard(ev.s)
  }

  private trigger(ev: RoadEvent) {
    ev.done = true
    if (ev.kind === 'lostpage') this.lostUntil = this.clock + 20
    if (ev.kind === 'shower') this.shower()
    if (ev.kind !== 'hazard' && ev.kind !== 'tree') this.onEvent?.(ev.kind)
  }

  private shower() {
    if (this.showered) return
    this.showered = true
    this.car.weatherGrip = this.o.weatherGrip('rain')
    this.world.renderer.setClearColor(this.world.sky.apply(this.o.country, this.o.conditions.tod, 'rain'))
  }

  // Fog bank (design.md §8): visibility drops for one section around the event point.
  private fogBank() {
    let k = 0
    for (const ev of this.events) {
      if (ev.kind !== 'fogbank') continue
      const d = this.car.s - ev.s
      k = Math.max(k, d < -120 || d > 220 ? 0 : Math.min(1, Math.min(d + 120, 220 - d) / 60))
    }
    if (!this.events.some((e) => e.kind === 'fogbank')) return
    const base = FOG[this.showered ? 'rain' : this.o.conditions.weather]
    shared.uFog.value.set(base[0] + (8 - base[0]) * k, base[1] + (55 - base[1]) * k)
  }

  retire() {
    if (this.state !== 'done') this.end(true, false)
  }

  private end(retired: boolean, wrecked: boolean) {
    this.state = 'done'
    this.car.boost = 0
    this.result = {
      time: retired || wrecked ? Infinity : this.clock,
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
    // Height follows more slowly, so a jump lifts the car in the frame (D140).
    const y = this.camPos.y + (want.y - this.camPos.y) * (1 - Math.exp(-dt * 4))
    this.camPos.lerp(want, 1 - Math.exp(-dt * 10))
    this.camPos.y = y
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
