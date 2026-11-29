import * as THREE from 'three'
import { ps1Material, textures } from './ps1'
import type { Surface } from './stage/road'
import type { Contact, Track } from './track'
import type { Input } from './input'
import type { Fx } from './data'
import type { Damage } from './run'

// Car models (D78, D82): Codex meshes, imported by toolbox/import-cars.mjs into public/data/cars/<id>.json.
export type MeshData = { positions: number[]; uvs: number[] }
export type CarModel = { id: string; livery: string; stickers: string; liveries?: string[]; body: MeshData; wheel: MeshData; wheels: number[][]; mounts: Record<string, number[]> }
export type CarLook = { body: THREE.BufferGeometry; wheel: THREE.BufferGeometry; material: THREE.Material; wheels: number[][] }

function geometry({ positions, uvs }: MeshData) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.computeVertexNormals()
  return g
}

export function carLook(model: CarModel, livery: THREE.Texture): CarLook {
  livery.magFilter = livery.minFilter = THREE.NearestFilter
  livery.generateMipmaps = false
  return { body: geometry(model.body), wheel: geometry(model.wheel), material: ps1Material({ map: livery }), wheels: model.wheels }
}

// Car data (D4, D74): design.md §3 stats on a 1–5 scale, loaded from public/data/cars.json.
// drift (D159): the car's own drift handling: target slip angle, degrees added by steering into or
// out of the corner and by the gas, assist strength (× DRIFT.kp and DRIFT.cap), share of the scrubbed
// speed given back, share of the engine's push put down while drifting.
export type DriftSpec = { target: number; steer: number; gas: number; assist: number; giveBack: number; traction: number }
export type CarSpec = { id: string; name: string; drive: 'front' | 'rear'; power: number; grip: number; weight: number; toughness: number; drift: DriftSpec }

// Damage tuning (design.md §7, public/data/rules.json): impact speed under `free` m/s costs nothing,
// `half` % of the body at `free + full` m/s, growing with the square.
export type DamageRules = { free: number; full: number; half: number; power: number; front: number[]; rear: number[]; side: number[]; landing: number; landingPct: number; puncture: [number, number] }
const LOOSE = new Set(['gravel', 'dirt', 'loose sand', 'grass', 'water']), SNOWY = new Set(['snow', 'ice', 'deep snow'])

// Sim-cade model (D33): two-axle bicycle model with tyre force from slip angle, longitudinal weight
// transfer, a friction circle per axle and an automatic gearbox. All numbers *tune* (step 9).
// In the air the car falls at 1.6 g (D142): true 1 g reads floaty and straight-lined behind a chase
// camera, so flights are shorter and visibly curve down, as in arcade rally games.
const AIR_G = 1.6 * 9.81
const G = 9.81, WHEELBASE = 2.45, CG_H = 0.5, WHEEL_R = 0.3, CDA = 0.9
const GEARS = [3.4, 2.1, 1.5, 1.15, 0.92], FINAL = 4.1
const IDLE = 900, REDLINE = 7000, UPSHIFT = 6700, DOWNSHIFT = 3000, KICKDOWN = 3800, SHIFT_TIME = 0.15
const MAX_STEER = 0.6, STEER_RATE = 5, ASSIST = 0.5, ASSIST_FREE = 0.06
const TYRE_B = 14, TYRE_C = 1.3 // lateral grip peaks near 11° of slip
const REAR_BIAS = 1.1 // rear tyres grip a little more, so at the limit every car leans to understeer
const BRAKE_G = 1.1, BRAKE_FRONT = 0.65, HANDBRAKE_LAT = 0.35, ENGINE_BRAKE = 500, REVERSE_F = 3500
const RPM_TO_RAD = Math.PI / 30
const BODY_REACH = 1.2, BODY_R = 0.95 // the body for collisions: circles this far front and back (walls, D76), a capsule between them (round things, D174)
const VERGE_REACH = 1.5 // m past the road edge where crests still launch the car (the shoulder)
// Shown wheel spin is capped: faster spins strobe at 30 FPS (blurred rim swap: step 7).
const WHEEL_SPIN_MAX = 20 // rad/s
// Physics drift (D151–D154), in every race: the tyre model always runs. Letting go of the handbrake or
// of a brake tap while steering at speed takes the rear grip away for a moment; while drifting, an
// assist turns the car so the slip angle heads for a target set by the steering and the gas, a spin
// guard stops spins and part of the scrubbed speed is given back. Shared numbers here, each car's own
// in its `drift` (D159). All *tune*.
const RAD = Math.PI / 180
const DRIFT = {
  entrySteer: 0.3, // steering share an entry needs
  tap: 0.3, // s: a brake press shorter than this is a tap
  recover: 0.6, // s for the rear grip to come back from HANDBRAKE_LAT after an entry
  enter: 40 / 3.6, // m/s: a drift starts above this…
  hold: 30 / 3.6, // … and ends below this
  angle: 10 * RAD, // least slip angle of a drift
  exit: 8 * RAD, // the assist's target at full steering out of the corner, under `angle` so the drift ends
  kp: 6, // assist force per rad of angle error, × weight × the car's assist
  kd: 1.5, // … less this per rad/s the angle is already moving
  cap: 0.5, // assist force at most, × weight × the car's assist
  spin: 60 * RAD, // past this slip angle the spin guard acts…
  spinTime: 0.15, // … easing the yaw over this many s
  swing: 90 * RAD, // rad/s the body may turn against the direction of travel while drifting
}

const clamp = THREE.MathUtils.clamp
const tyre = (slip: number) => Math.sin(TYRE_C * Math.atan(TYRE_B * slip))
const dir = (v: number) => clamp(v / 0.5, -1, 1) // sign without chatter around zero speed

// Drive and brake are capped by the axle's grip; whatever they use is lost for cornering.
function circle(fx: number, fy: number, limit: number): [number, number] {
  if (limit <= 0) return [0, 0] // wheels in the air
  fx = clamp(fx, -limit, limit)
  const lat = limit * Math.sqrt(1 - 0.65 * (fx / limit) ** 2)
  return [fx, clamp(fy, -lat, lat)]
}

// Stats plus the run's modifiers (trait, upgrades, perks: Fx keys are summed shares, see run.ts).
function physics(s: CarSpec, fx: Fx) {
  const f = (k: string) => fx[k] ?? 0
  const mass = (700 + 100 * s.weight) * (1 + f('weight'))
  const front = s.drive === 'front' ? 0.61 : 0.53 // share of weight on the front axle
  const power = (70 + 15 * s.power) * 1000 * (1 + f('power'))
  return {
    mass,
    inertia: mass * 1.5,
    front,
    a: WHEELBASE * (1 - front), // centre of mass to front axle
    b: WHEELBASE * front, // centre of mass to rear axle
    power,
    torque: power / (4500 * RPM_TO_RAD), // flat to 4500 rpm, constant power above
    grip: (0.8 + 0.1 * s.grip) * (1 + f('grip') + 0.5 * f('handling')),
    rwd: s.drive === 'rear',
    accel: 1 + f('accel'),
    cda: CDA / (1 + f('topSpeed')) ** 3, // top speed goes with the cube root of power over drag
    steerRate: STEER_RATE * (1 + 2 * f('handling')) * (1 + f('steerRate')),
    highRev: f('highRev'), // extra power above the band (Civic, D32)
    band: (0.8 + f('highRevBand')) * REDLINE,
    // The car's drift numbers with the cards' and upgrades' (D158, D160).
    drift: {
      target: s.drift.target * RAD, // slip angle the assist aims for, plus:
      steer: (s.drift.steer + f('driftAngle')) * RAD, // × steering into the corner (0 to 1): the angle kit widens this
      gas: s.drift.gas * RAD, // × gas, faded out when steering out of the corner
      assist: s.drift.assist * Math.max(0.1, 1 + f('driftAssist')),
      giveBack: Math.min(0.9, s.drift.giveBack + f('driftKeep')),
      traction: Math.min(1, s.drift.traction * (1 + f('driftTraction'))),
      entryGrip: Math.max(0.05, HANDBRAKE_LAT - f('entryGrip')), // rear side grip right after an entry…
      recover: DRIFT.recover + f('entryTime'), // … coming back over this many s
    },
    downhill: f('downhill'),
    harm: (1.25 - 0.1 * s.toughness) / (1 + f('toughness')),
    zoneHarm: [1 + f('dmgBody'), 1 + f('dmgEngine'), 1 + f('dmgSusp'), 1 + f('dmgTyre')],
    bullBar: f('bullBar'),
    puncture: Math.max(0, 1 + f('puncture')),
    surface: { tarmac: 1 + f('gripTarmac'), loose: 1 + f('gripLoose'), snow: 1 + f('gripSnow') },
  }
}

export class Car {
  readonly pos = new THREE.Vector3()
  readonly vel = new THREE.Vector2() // world x, z
  heading = 0 // forward = (sin, cos) in xz
  yawRate = 0 // positive turns right
  steer = 0
  gear = 0
  rpm = IDLE
  reversing = false
  idx = 0
  lateral = 0
  s = 0 // distance along the road, m
  air = false // over a crest or jump: no tyre grip until landing
  private vy = 0 // vertical speed, m/s
  private groundY = 0
  private pitch = 0 // nose up, rad: follows the road on the ground, carries on and settles in the air (D140)
  private pitchRate = 0
  private squash = 0 // m the body dips on a landing, springing back
  private ride = 0
  surface!: Surface
  spec!: CarSpec
  private p!: ReturnType<typeof physics>
  private fx: Fx = {}
  // Damage per zone in %, shared with the run (D43); the stage session reads the events.
  damage: Damage = { body: 0, engine: 0, susp: 0, tyres: 0 }
  dmgRules?: DamageRules
  weatherGrip = { tarmac: 1, loose: 1 } // set per stage from the weather
  pull = 1 // side a damaged suspension pulls to
  punctured = false
  wrecked = false
  slip = 0 // body slip angle, rad (drift score, skid sounds)
  drifting = false
  private slipRate = 0 // rad/s the slip angle grows
  private loose = 0 // 1 right after a drift entry, down to 0 as the rear grip comes back
  private brakeTime = 0 // s the brake has been held
  onDamage?: (zone: Damage, localX: number, localZ: number, speed: number) => void
  onLand?: (vy: number) => void
  onReset?: () => void // put back on the road mid-race
  private hbTime = 0
  private stuckTime = 0
  private lookId = ''
  private stuckS = 0
  rand = Math.random // the stage session seeds it from the run seed, so punctures repeat with the run
  blink = 0 // s left of blinking after being put back on the road (D119)
  private ax = 0 // smoothed longitudinal acceleration, drives weight transfer
  private shift = 0
  readonly mesh = new THREE.Group()
  readonly shadow: THREE.Mesh
  private body = new THREE.Mesh()
  // Front-left, front-right, rear-left, rear-right: a pivot that steers and a mesh that spins.
  private wheels = [0, 1, 2, 3].map(() => ({ pivot: new THREE.Object3D(), mesh: new THREE.Mesh() }))
  readonly extras = new THREE.Group() // upgrade parts (parts.ts), riding with the body
  private tyre = { scale: 1, out: 0 }
  private base?: Float32Array // undented body positions
  private turn = 0 // steering angle at the front wheels, assist included
  private spin = [0, 0] // front and rear wheel angle, rad
  private spinRate = [0, 0] // rad/s

  constructor(public track: Track, spec: CarSpec, private looks: Record<string, CarLook>) {
    const sg = new THREE.PlaneGeometry(2.1, 4.5).rotateX(-Math.PI / 2)
    sg.translate(0, 0.06, 0)
    this.shadow = new THREE.Mesh(sg, ps1Material({ map: textures.shadow, unlit: true, blend: true }))
    this.mesh.add(this.body, this.extras)
    this.wheels.forEach(({ pivot, mesh }, k) => {
      if (k % 2 === 0) mesh.scale.x = -1 // the wheel mesh faces right; mirror it for the left side
      pivot.add(mesh)
      this.mesh.add(pivot)
    })
    this.setSpec(spec)
    this.reset()
  }

  setSpec(spec: CarSpec, fx: Fx = this.fx) {
    this.spec = spec
    this.fx = fx
    this.p = physics(spec, fx)
    const look = this.looks[spec.id]
    if (this.lookId !== spec.id) {
      this.lookId = spec.id
      this.body.geometry.dispose()
      this.body.geometry = look.body.clone() // own copy, so dents stay on this car between stages
      this.base = undefined
    }
    this.body.material = look.material
    this.wheels.forEach(({ pivot, mesh }, k) => {
      pivot.position.fromArray(look.wheels[k])
      pivot.position.x += Math.sign(look.wheels[k][0]) * this.tyre.out
      mesh.geometry = look.wheel
      mesh.material = look.material
    })
  }

  // Visible upgrades (D48): ride height, wider tyres pushed out, livery, bolt-on parts.
  dress(ride: number, tyreScale: number, tyreOut: number, material?: THREE.Material) {
    this.tyre = { scale: tyreScale, out: tyreOut }
    const look = this.looks[this.spec.id]
    this.body.position.y = this.extras.position.y = this.ride = ride
    this.body.material = material ?? look.material
    this.wheels.forEach(({ pivot, mesh }, k) => {
      pivot.position.x = look.wheels[k][0] + Math.sign(look.wheels[k][0]) * tyreOut
      mesh.scale.x = (k % 2 === 0 ? -1 : 1) * tyreScale
      mesh.material = material ?? look.material
    })
  }

  // Dent the body around a point (car space, metres): vertices within 0.8 m move inwards, more
  // the closer they are (D43). undent() restores the body, e.g. after a full repair.
  dent(lx: number, lz: number, depth: number) {
    const pos = this.body.geometry.attributes.position as THREE.BufferAttribute
    this.base ??= Float32Array.from(pos.array as Float32Array)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), d = Math.hypot(x - lx, z - lz)
      if (d > 0.8 || y < 0.15) continue
      const k = depth * (1 - d / 0.8) ** 2, len = Math.hypot(x, z * 0.45) || 1
      pos.setXYZ(i, x - (x / len) * k, y - k * 0.3, z - ((z * 0.45) / len) * k)
    }
    pos.needsUpdate = true
    this.body.geometry.computeVertexNormals()
  }

  undent() {
    if (!this.base) return
    const pos = this.body.geometry.attributes.position as THREE.BufferAttribute
    ;(pos.array as Float32Array).set(this.base)
    pos.needsUpdate = true
    this.body.geometry.computeVertexNormals()
  }

  // Bounding half-width of the body, for fitting generic parts.
  get halfWidth() {
    this.body.geometry.computeBoundingBox()
    return this.body.geometry.boundingBox!.max.x
  }

  get speed() {
    return this.vel.length()
  }

  get gearLabel() {
    return this.reversing ? 'R' : String(this.gear + 1)
  }

  // Engine speed as a share of the red line, for the rev counter.
  get revs() {
    return this.rpm / REDLINE
  }

  reset() {
    const f = this.track.fwd[this.idx]
    this.pos.copy(this.track.pts[this.idx])
    this.vel.set(0, 0)
    this.heading = Math.atan2(f.x, f.z)
    this.yawRate = this.steer = this.lateral = this.gear = this.ax = this.shift = 0
    this.rpm = IDLE
    this.vy = 0
    this.air = false
    this.spinRate = [0, 0]
    this.groundY = this.pos.y
    this.surface = this.track.surface(this.idx, 0)
    this.hbTime = this.stuckTime = this.blink = 0
    this.drifting = false
    this.loose = this.brakeTime = 0
  }

  private surfaceGrip(name: string) {
    const p = this.p.surface, w = this.weatherGrip
    if (SNOWY.has(name)) return p.snow * w.loose
    if (LOOSE.has(name)) return p.loose * w.loose
    return p.tarmac * w.tarmac
  }

  // Damage to the zones (design.md §7), scaled by the car's toughness, upgrades and perks.
  private harm(body: number, engine: number, susp: number, tyres: number, localX: number, localZ: number, speed: number) {
    const k = this.p.harm, z = this.p.zoneHarm, d = this.damage
    const add = { body: body * k * z[0], engine: engine * k * z[1], susp: susp * k * z[2], tyres: tyres * k * z[3] }
    d.body = Math.min(100, d.body + add.body)
    d.engine = Math.min(100, d.engine + add.engine)
    d.susp = Math.min(100, d.susp + add.susp)
    d.tyres = Math.min(100, d.tyres + add.tyres)
    if (d.body >= 100) this.wrecked = true
    this.onDamage?.(add, localX, localZ, speed)
  }

  step(dt: number, inp: Input) {
    if (this.blink > 0) this.blink -= dt
    const p = this.p
    const s = Math.sin(this.heading), c = Math.cos(this.heading)
    const u = this.vel.x * s + this.vel.y * c // forward speed
    const v = -this.vel.x * c + this.vel.y * s // sideways speed, positive to the right
    const speed = Math.hypot(u, v)
    this.surface = this.track.surface(this.idx, this.lateral)
    const dmg = this.damage
    const mu = this.surface.mu * p.grip * this.surfaceGrip(this.surface.name) * (1 - 0.2 * (dmg.tyres / 100)) * (this.punctured ? 0.88 : 1)

    // Less lock at speed, plus a gentle counter-steer once the rear slides past ASSIST_FREE (D33).
    // A damaged suspension turns in slower and pulls to one side.
    const rate = p.steerRate * (1 - 0.4 * (dmg.susp / 100))
    const want = clamp(inp.steer + this.pull * 0.12 * (dmg.susp / 100) * Math.min(1, Math.abs(u) / 10), -1, 1)
    this.steer += clamp(want - this.steer, -rate * dt, rate * dt)
    const slip = Math.atan2(v - this.yawRate * p.b, Math.max(Math.abs(u), 1))
    const was = Math.abs(this.slip)
    this.slip = Math.abs(u) > 3 ? Math.atan2(v, Math.abs(u)) : 0
    this.slipRate = (Math.abs(this.slip) - was) / dt
    const slide = slip - clamp(slip, -ASSIST_FREE, ASSIST_FREE)
    const delta = clamp((this.steer * MAX_STEER) / (1 + Math.abs(u) / 18) + (u > 3 ? ASSIST * slide : 0), -MAX_STEER, MAX_STEER)
    this.turn = delta
    // Drift entry (D152): the handbrake let go, or a brake tap let go, while steering at speed.
    const released = (this.hbTime > 0 && !inp.handbrake) || (this.brakeTime > 0 && this.brakeTime < DRIFT.tap && !inp.brake)
    if (released && Math.abs(this.steer) > DRIFT.entrySteer && speed > DRIFT.enter) this.loose = 1
    else this.loose = Math.max(0, this.loose - dt / p.drift.recover)
    this.brakeTime = inp.brake > 0 ? this.brakeTime + dt : 0
    // An entry counts as a drift while the rear grip comes back, so the assist swings the tail out.
    this.drifting = !this.air && (Math.abs(this.slip) > DRIFT.angle || this.loose > 0) && speed > (this.drifting ? DRIFT.hold : DRIFT.enter)

    // Weight transfer: accelerating loads the rear axle, braking the front.
    const frontShare = clamp(p.front - (this.ax * CG_H) / (G * WHEELBASE), 0.15, 0.85)
    // Over a small hop the wheels stay on the ground for the suspension's travel (D140): full grip up
    // to 0.1 m of body lift, none from 0.25 m.
    const grounded = this.air ? clamp(1 - (this.pos.y - this.groundY - 0.1) / 0.15, 0, 1) : 1
    const gripF = mu * frontShare * p.mass * G * grounded
    const gripR = mu * (1 - frontShare) * p.mass * G * REAR_BIAS * grounded

    // Automatic gearbox; hold brake at a standstill to reverse.
    this.reversing = inp.brake > 0 && !inp.throttle && u < 0.5
    const wheelRpm = Math.abs(u) / WHEEL_R / RPM_TO_RAD
    this.rpm = Math.max(wheelRpm * GEARS[this.gear] * FINAL, IDLE + inp.throttle * 2600) // clutch slips at launch
    if (this.shift > 0) this.shift -= dt
    else if (this.gear < GEARS.length - 1 && this.rpm > UPSHIFT) {
      this.gear++
      this.shift = SHIFT_TIME
    } else if (this.gear > 0 && this.rpm < (inp.throttle > 0.5 ? KICKDOWN : DOWNSHIFT) && wheelRpm * GEARS[this.gear - 1] * FINAL < UPSHIFT - 300) this.gear--

    // Engine damage costs 1% power per 5%, at most 20% (design.md §7).
    const tf0 = this.track.fwd[this.idx], downhill = this.track.slope[this.idx] * (s * tf0.x + c * tf0.z) < -0.02
    const kick = this.rpm > p.band ? 1 + p.highRev : 1
    const extra = downhill ? 1 + p.downhill : 1
    const powerNow = p.power * (1 - Math.min(0.2, dmg.engine / 500)) * kick * extra
    let drive = 0
    if (this.reversing) drive = u > -7 ? -inp.brake * REVERSE_F : 0
    else if (!inp.throttle) drive = -ENGINE_BRAKE * dir(u)
    else if (this.shift <= 0 && this.rpm < REDLINE)
      drive = (inp.throttle * Math.min(p.torque * kick * extra, powerNow / (this.rpm * RPM_TO_RAD)) * GEARS[this.gear] * FINAL * 0.9 * p.accel) / WHEEL_R
    if (p.rwd && inp.handbrake) drive = 0 // locked rear wheels
    if (this.drifting && drive > 0) drive *= p.drift.traction
    const brake = this.reversing ? 0 : inp.brake * BRAKE_G * p.mass * G

    // Wheel spin for the looks: rolling speed; rears locked by the handbrake; driven wheels spin up
    // when the drive is more than their tyres can take.
    const roll = u / WHEEL_R, held = p.rwd ? gripR : gripF
    const boost = held > 0 ? Math.min(1, Math.max(0, Math.abs(drive) - held) / held) * 25 * Math.sign(drive) : 0
    this.spinRate = [roll + (p.rwd ? 0 : boost), inp.handbrake ? 0 : roll + (p.rwd ? boost : 0)]
    for (const k of [0, 1]) this.spin[k] += clamp(this.spinRate[k], -WHEEL_SPIN_MAX, WHEEL_SPIN_MAX) * dt

    // Front axle, worked out in the steered wheel's frame.
    const cd = Math.cos(delta), sd = Math.sin(delta)
    const vfLat = v + this.yawRate * p.a
    const wLong = u * cd + vfLat * sd, wLat = -u * sd + vfLat * cd
    const [fxF, fyF] = circle(
      (p.rwd ? 0 : drive) - brake * BRAKE_FRONT * dir(wLong),
      -gripF * tyre(Math.atan2(wLat, Math.max(Math.abs(wLong), 3))),
      gripF,
    )
    // Rear axle; the handbrake locks it, so it slides and loses most of its side grip. After a drift
    // entry the side grip climbs back from there (D152).
    const hb = inp.handbrake
    const [fxR, fyR] = circle(
      (p.rwd ? drive : 0) - brake * (1 - BRAKE_FRONT) * dir(u) - (hb ? 0.6 * gripR * dir(u) : 0),
      -gripR * (hb ? HANDBRAKE_LAT : 1 - (1 - p.drift.entryGrip) * this.loose) * tyre(Math.atan2(v - this.yawRate * p.b, Math.max(Math.abs(u), 3))),
      gripR,
    )
    // The drift assist only turns the car (as a sideways force at the rear axle would): pushing it
    // along would feed it speed.
    const assist = this.drifting ? this.driftAssist(inp.throttle) : 0

    const front = fxF * sd + fyF * cd
    const tf = this.track.fwd[this.idx], uphill = this.track.slope[this.idx] * (s * tf.x + c * tf.z)
    const cda = p.cda * (this.punctured ? 1.6 : 1) / (downhill ? (1 + p.downhill) ** 3 : 1)
    let fx = fxF * cd - fyF * sd + fxR - cda * u * Math.abs(u) - (this.surface.roll * dir(u) + uphill) * p.mass * G * grounded
    const fy = front + fyR
    // While drifting, give back a share of the speed the side forces take off along the direction of
    // travel (D152).
    this.hbTime = inp.handbrake ? this.hbTime + dt : 0
    const giveBack = this.drifting ? p.drift.giveBack : 0
    if (giveBack > 0 && speed > 5) {
      const along = (fx * u + fy * v) / speed + cda * speed * speed // tyre forces only
      if (along < 0) fx -= ((giveBack * along) / speed) * u
    }
    this.ax += (fx / p.mass - this.ax) * Math.min(1, 8 * dt)
    const travel = Math.atan2(this.vel.x, this.vel.y)
    this.vel.x += ((s * fx - c * fy) / p.mass) * dt
    this.vel.y += ((c * fx + s * fy) / p.mass) * dt
    this.yawRate += ((p.a * front - p.b * (fyR + assist)) / p.inertia) * dt
    // Spin guard (D152): past `spin` of slip, while it still grows, the yaw eases towards the turn of
    // the direction of travel; while drifting, the body swings round no faster than `swing` against it,
    // so a flick from one side to the other stays a swing, not a pendulum.
    let turn = travel - Math.atan2(this.vel.x, this.vel.y) // positive turns right, as the yaw
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI
    const path = turn / dt, rel = this.yawRate - path, ease = 1 - Math.exp(-dt / DRIFT.spinTime)
    if (Math.abs(this.slip) > DRIFT.spin && this.slipRate > 0) this.yawRate -= rel * ease
    else if (this.drifting && Math.abs(rel) > DRIFT.swing) this.yawRate -= Math.sign(rel) * (Math.abs(rel) - DRIFT.swing) * ease

    // Slip angles mean little at walking pace: blend towards rolling without sliding
    // (rear axle has no sideways speed, front wheels roll where they point).
    const low = Math.min(1, speed / 4)
    if (low < 1 && !this.air) {
      const kin = (u * Math.tan(delta)) / WHEELBASE
      this.yawRate = kin + (this.yawRate - kin) * low
      const u2 = this.vel.x * s + this.vel.y * c, v2 = kin * p.b + (-this.vel.x * c + this.vel.y * s - kin * p.b) * low
      this.vel.set(u2 * s - v2 * c, u2 * c + v2 * s)
      if (speed < 0.2 && !inp.throttle && !inp.brake) this.vel.set(0, 0)
    }
    this.heading -= this.yawRate * dt

    this.pos.x += this.vel.x * dt
    this.pos.z += this.vel.y * dt
    for (const off of [BODY_REACH, -BODY_REACH]) {
      const rx = Math.sin(this.heading) * off, rz = Math.cos(this.heading) * off
      for (const hit of this.track.contacts(this.pos.x + rx, this.pos.z + rz, this.pos.y, BODY_R, this.idx)) this.impulse(rx, rz, hit, off, dt)
    }
    const ux = Math.sin(this.heading), uz = Math.cos(this.heading)
    for (const hit of this.track.rounds(this.pos.x, this.pos.z, ux, uz, BODY_REACH, this.pos.y, BODY_R)) this.impulse(ux * hit.t, uz * hit.t, hit, hit.t, dt)
    // A puncture wears the suspension until a Spare wheel card fixes it (design.md §7, D126).
    if (this.punctured && speed > 5) this.harm(0, 0, 0.05 * dt, 0, 0, 0, 0)
    const loc = this.track.locate(this.pos.x, this.pos.z, this.idx)
    this.idx = loc.idx
    this.lateral = loc.lateral
    this.s = loc.s
    // Leave the ground where the road bends down over a crest faster than the car can fall at this
    // speed (its bend × speed² beyond AIR_G), or where it drops away (a cliff edge); then fly until the
    // ground comes back up (D140). On the ground the car rises and falls with the road's slope.
    const f = this.track.fwd[loc.idx], along = this.vel.x * f.x + this.vel.y * f.z
    const vy = this.vy - AIR_G * dt, y = this.pos.y + vy * dt
    const wasAir = this.air
    const onRoad = Math.abs(loc.lateral) < this.track.half[loc.idx] + VERGE_REACH
    if (!wasAir) this.air = y > loc.y + 0.05 || (onRoad && along > 5 && -this.track.bend(loc.idx) * along * along > AIR_G)
    else this.air = y > loc.y
    // Hard landings hurt the suspension; every landing dips the body.
    if (wasAir && !this.air) {
      if (this.dmgRules) {
        const r = this.dmgRules, hard = -vy - r.landing
        if (hard > 0) this.harm(0, 0, hard * r.landingPct, 0, 0, 0, -vy)
      }
      this.squash = Math.min(0.14, Math.max(0, -vy) * 0.02)
      this.onLand?.(-vy)
    }
    this.vy = this.air ? (wasAir ? vy : this.vy) : this.track.slope[loc.idx] * along
    this.pos.y = this.air ? (wasAir ? y : this.pos.y + this.vy * dt) : loc.y
    this.groundY = loc.y
    // Pitch: the road's on the ground; in the air the car keeps turning the way it left the ramp
    // and settles towards its flight path.
    const roadPitch = Math.atan(this.track.slope[loc.idx] * (s * f.x + c * f.z))
    if (this.air) {
      const path = Math.atan2(this.vy, Math.max(speed, 1))
      this.pitchRate += ((path - this.pitch) * 10 - this.pitchRate * 3) * dt
      this.pitch += this.pitchRate * dt
    } else {
      this.pitchRate = clamp((roadPitch - this.pitch) / dt, -1.2, 1.2)
      this.pitch = roadPitch
    }
    this.squash *= Math.exp(-dt * 7)
    // Off the road: too far out, into the crowd (D118), or off it and getting nowhere along it for 3 s
    // (wedged between trees, bouncing on a trunk) → back on the road.
    const off = Math.abs(this.lateral) > this.track.half[this.idx] + 1.5
    if (!off || Math.abs(this.s - this.stuckS) > 2 || !(inp.throttle > 0 || inp.brake > 0)) {
      this.stuckTime = 0
      this.stuckS = this.s
    } else this.stuckTime += dt
    if (Math.abs(this.lateral) > 16 || this.stuckTime > 3 || this.track.inCrowd(this.idx, this.s, this.lateral)) {
      this.reset()
      this.blink = 1.5
      this.onReset?.()
    }
  }

  // Drift assist (D152, D153): the turning a sideways force at the rear axle would give, signed to swing
  // the tail out further while the slip angle is under its target and to pull it back when over; damped,
  // capped. Steering into the corner and the gas raise the target; steering out lowers it towards
  // DRIFT.exit.
  private driftAssist(throttle: number) {
    const d = this.p.drift
    // Which way the tail is out; right after an entry, the way the steering asks for.
    const side = Math.abs(this.slip) > DRIFT.angle ? Math.sign(this.slip) : -Math.sign(this.steer)
    const into = clamp(-side * this.steer, -1, 1)
    // Into the corner: up to `steer` more; out of it: down to DRIFT.exit, whatever the angle kit adds.
    const base = d.target + d.gas * throttle * Math.min(1, 1 + into)
    const target = into >= 0 ? base + d.steer * into : base + (DRIFT.exit - base) * -into
    const cap = DRIFT.cap * d.assist
    const f = clamp(DRIFT.kp * d.assist * (target - Math.abs(this.slip)) - DRIFT.kd * this.slipRate, -cap, cap)
    return side * f * this.p.mass * G
  }

  // Push the body out of a wall or prop, then bounce and scrape at the contact point r from the
  // centre, so a glancing hit with the nose also turns the car. No damage yet (step 6).
  private impulse(rx: number, rz: number, h: Contact, localZ: number, dt: number) {
    const p = this.p
    this.pos.x += h.nx * h.depth
    this.pos.z += h.nz * h.depth
    const spin = -this.yawRate // rate of heading change; a point at r moves spin * (r.z, -r.x)
    const vx = this.vel.x + spin * rz, vz = this.vel.y - spin * rx
    const vn = vx * h.nx + vz * h.nz
    if (vn >= 0) return
    const r = this.dmgRules
    if (r) {
      // Impact damage grows steeply with the closing speed (D136): knocks are cheap, a fast tree is not;
      // scraping along costs a little.
      const eff = Math.max(0, -vn - r.free) * h.harm
      const fwd = Math.abs(h.nx * Math.sin(this.heading) + h.nz * Math.cos(this.heading)) > 0.6
      const split = !fwd ? r.side : localZ > 0 ? r.front : r.rear
      const pct = -vn < p.bullBar ? 0 : r.half * (eff / r.full) ** r.power
      const scrape = Math.abs(vx * -h.nz + vz * h.nx) * dt * 0.03 * h.harm
      // Contact point in car space (mesh +x is world (cos, -sin) of the heading).
      const lx = -(h.nx * Math.cos(this.heading) - h.nz * Math.sin(this.heading)) * BODY_R
      if (pct > 0.05 || scrape > 0) this.harm(pct * split[0] + scrape, pct * split[1], pct * split[2], pct * split[3], lx, localZ, -vn)
      if (eff > 0 && !this.punctured && this.rand() < (r.puncture[0] + (r.puncture[1] * this.damage.tyres) / 100) * p.puncture * Math.min(1, eff / 10)) this.punctured = true
    }
    const tx = -h.nz, tz = h.nx
    const an = rz * h.nx - rx * h.nz, at = rz * tx - rx * tz
    const jn = (-(1 + h.bounce) * vn) / (1 / p.mass + (an * an) / p.inertia)
    const jt = clamp(-(vx * tx + vz * tz) / (1 / p.mass + (at * at) / p.inertia), -h.friction * jn, h.friction * jn)
    this.vel.x += (jn * h.nx + jt * tx) / p.mass
    this.vel.y += (jn * h.nz + jt * tz) / p.mass
    this.yawRate -= (jn * an + jt * at) / p.inertia
  }

  // Place the mesh, pitched to the road gradient along the heading.
  sync() {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), g = Math.tan(this.pitch)
    this.body.position.y = this.extras.position.y = this.ride - this.squash
    this.mesh.visible = this.blink <= 0 || Math.floor(this.blink * 8) % 2 === 1 // off and on, 4 times a second
    this.mesh.position.copy(this.pos)
    this.mesh.lookAt(this.pos.x + s, this.pos.y + g, this.pos.z + c)
    this.shadow.position.set(this.pos.x, this.groundY, this.pos.z)
    this.shadow.quaternion.copy(this.mesh.quaternion)
    // A right turn (positive angle) yaws the front wheels towards -x, the car's right.
    this.wheels.forEach(({ pivot, mesh }, k) => {
      pivot.rotation.y = k < 2 ? -this.turn : 0
      mesh.rotation.x = this.spin[k < 2 ? 0 : 1]
    })
  }
}
