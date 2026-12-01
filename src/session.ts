import * as THREE from 'three'
import { shared } from './ps1'
import { FOG, type LookMaps } from './look'
import { Track } from './track'
import { type Country, STEP, type Stage } from './stage/road'
import type { Car } from './car'
import { type Input, readInput } from './input'
import type { Data, Fx, Weather } from './data'
import type { Conditions, Damage, StageResult } from './run'
import type { World } from './world'
import { Score } from './score'

// One race being driven (design.md §5, §11, D120): countdown, clock, splits against the field, the
// card moment at each split (D121), road events, damage, finish or failure.
// A race quit midway starts over (D134).

const DT = 1 / 240 // fixed physics step; tyre forces at low speed need small steps
const COUNT = 3 // s of countdown
const SLOW = { time: 1, scale: 0.25 } // the card moment: 1 s easing into and out of quarter speed (D121)
const FINISH = { time: 2, scale: 0.3 } // through the line: slow motion easing back over 2 s (D185)
const PUNCH = { time: 0.4, fov: 6 } // a big bank widens the view for a moment (D170), s and degrees

export type SessionOpts = {
  stage: Stage
  country: Country
  maps: LookMaps
  fx: Fx // the run's, refreshed after every card (setFx)
  damage: Damage
  conditions: Conditions
  field: { name: string; scores: number[] }[] // the field's score at each split and the finish (D157)
  rival: number // the rival's index in the field
  weatherGrip: (w: Weather) => { tarmac: number; loose: number }
  forgive: () => boolean // a wreck the car survives (Second wind, Insurance)
}

// score: banked so far, with the chain banked at the split (D157); field: the field's scores there.
export type Split = { k: number; time: number; score: number; field: number[] }
type RoadEvent = Conditions['events'][number] & { s: number; done: boolean }

export class Session {
  readonly track: Track
  state: 'count' | 'run' | 'done' = 'count'
  clock = 0
  private countLeft = COUNT
  hold = false // the countdown waits on the line (the controls intro, D179)
  result?: StageResult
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
  readonly score: Score
  private checkpoints: number[] // s, m
  private events: RoadEvent[]
  private moment?: { phase: 'in' | 'hold' | 'out'; t: number; split: Split }
  private showered = false
  private camDir = new THREE.Vector3()
  private camPos = new THREE.Vector3()
  private shake = 0
  private punchLeft = 0
  private finishLeft = 0 // s of the finish's slow motion left
  private fov: number // the camera's own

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
    car.reset()
    car.wrecked = false
    const a = this.track.startIdx * STEP, b = this.track.finishIdx * STEP
    this.checkpoints = o.stage.splits ?? []
    this.shares = this.checkpoints.map((s) => (s - a) / (b - a))
    this.events = o.conditions.events.map((e) => ({ ...e, s: a + e.at * (b - a), done: false }))
    this.score = new Score(this.track, o.fx)
    this.setFx(o.fx)
    this.fov = world.camera.fov
    this.camDir.set(Math.sin(car.heading), 0, Math.cos(car.heading))
    this.camPos.copy(car.pos).addScaledVector(this.camDir, -6.2).add(new THREE.Vector3(0, 2.4, 0))
    this.track.stream(this.camPos.x, this.camPos.z)
  }

  // After a card: the run's new fx (the car gets them from the game).
  setFx(fx: Fx) {
    this.o.fx = fx
    this.score.fx = fx
    shared.uHeadRange.value = 55 * (1 + (fx.lights ?? 0))
  }

  dispose() {
    this.world.camera.fov = this.fov
    this.world.camera.updateProjectionMatrix()
    this.world.scene.remove(this.track.group)
    this.track.dispose()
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
      if (this.state === 'count' && !this.hold) {
        if (this.countLeft === COUNT) this.onCount?.(COUNT)
        const before = Math.ceil(this.countLeft)
        this.countLeft -= DT
        if (Math.ceil(this.countLeft) !== before) this.onCount?.(Math.max(0, Math.ceil(this.countLeft)))
        if (this.countLeft <= 0) this.state = 'run'
      } else if (this.state === 'run') this.clock += DT
      car.step(DT, this.state === 'run' ? inp : held)
      if (this.state !== 'run') continue
      this.score.step(car, DT)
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
    this.fogBank()
    car.sync()
    this.track.animate(now / 1000)
    this.camera(gdt)
    if (this.punchLeft > 0) {
      // Real time, so the punch is the same during the card moment's slow-down.
      this.punchLeft = Math.max(0, this.punchLeft - dt)
      const k = 1 - this.punchLeft / PUNCH.time, cam = this.world.camera
      cam.fov = this.fov + PUNCH.fov * (k < 0.2 ? k / 0.2 : ((1 - k) / 0.8) ** 2)
      cam.updateProjectionMatrix()
    }
    this.track.stream(this.camPos.x, this.camPos.z)
  }

  punch() {
    this.punchLeft = PUNCH.time
  }

  // The card moment (D121): ease into quarter speed, freeze while the cards are up, ease back out.
  // Past the finish line: slow motion, easing back.
  private timeScale(dt: number) {
    if (this.state === 'done') {
      if (this.finishLeft <= 0) return 1
      this.finishLeft = Math.max(0, this.finishLeft - dt)
      const k = 1 - this.finishLeft / FINISH.time
      return FINISH.scale + (1 - FINISH.scale) * k * k
    }
    const m = this.moment
    if (!m) return 1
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

  // A split banks the chain (D157).
  private split(k: number) {
    this.score.bank('split')
    const s: Split = { k, time: this.clock, score: this.score.banked, field: this.o.field.map((d) => d.scores[k]) }
    this.splits.push(s)
    this.onSplit?.(s)
    this.moment = { phase: 'in', t: 0, split: s }
  }

  private trigger(ev: RoadEvent) {
    ev.done = true
    if (ev.kind === 'shower') this.shower()
    this.onEvent?.(ev.kind)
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

  // The finish banks the chain too; a wreck or a retirement loses it (D123).
  private end(retired: boolean, wrecked: boolean) {
    this.state = 'done'
    if (retired || wrecked) this.score.drop()
    else {
      this.score.bank('finish')
      this.finishLeft = FINISH.time
    }
    this.result = {
      time: retired || wrecked ? Infinity : this.clock,
      score: this.score.banked,
      damage: { ...this.car.damage },
      wrecked,
      retired,
      stats: { ...this.score.stats },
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
