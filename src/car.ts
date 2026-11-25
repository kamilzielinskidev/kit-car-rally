import * as THREE from 'three'
import { ps1Material, textures } from './ps1'
import type { Surface } from './stage/road'
import type { Contact, Track } from './track'
import type { Input } from './input'

// Car models (D78, D82): Codex meshes, imported by toolbox/import-cars.mjs into public/data/cars/<id>.json.
export type MeshData = { positions: number[]; uvs: number[] }
export type CarModel = { id: string; livery: string; stickers: string; body: MeshData; wheel: MeshData; wheels: number[][]; mounts: Record<string, number[]> }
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
export type CarSpec = { id: string; name: string; drive: 'front' | 'rear'; power: number; grip: number; weight: number; toughness: number }

// Sim-cade model (D33): two-axle bicycle model with tyre force from slip angle, longitudinal weight
// transfer, a friction circle per axle and an automatic gearbox. All numbers *tune* (step 9).
const G = 9.81, WHEELBASE = 2.45, CG_H = 0.5, WHEEL_R = 0.3, CDA = 0.9
const GEARS = [3.4, 2.1, 1.5, 1.15, 0.92], FINAL = 4.1
const IDLE = 900, REDLINE = 7000, UPSHIFT = 6700, DOWNSHIFT = 3000, KICKDOWN = 3800, SHIFT_TIME = 0.15
const MAX_STEER = 0.6, STEER_RATE = 5, ASSIST = 0.5, ASSIST_FREE = 0.06
const TYRE_B = 14, TYRE_C = 1.3 // lateral grip peaks near 11° of slip
const REAR_BIAS = 1.1 // rear tyres grip a little more, so at the limit every car leans to understeer
const BRAKE_G = 1.1, BRAKE_FRONT = 0.65, HANDBRAKE_LAT = 0.35, ENGINE_BRAKE = 500, REVERSE_F = 3500
const RPM_TO_RAD = Math.PI / 30
const BODY_REACH = 1.2, BODY_R = 0.95 // two circles along the body for collisions (D76)
// Shown wheel spin is capped: faster spins strobe at 30 FPS (blurred rim swap: step 7).
const WHEEL_SPIN_MAX = 20 // rad/s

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

function physics(s: CarSpec) {
  const mass = 700 + 100 * s.weight
  const front = s.drive === 'front' ? 0.61 : 0.53 // share of weight on the front axle
  const power = (70 + 15 * s.power) * 1000
  return {
    mass,
    inertia: mass * 1.5,
    front,
    a: WHEELBASE * (1 - front), // centre of mass to front axle
    b: WHEELBASE * front, // centre of mass to rear axle
    power,
    torque: power / (4500 * RPM_TO_RAD), // flat to 4500 rpm, constant power above
    grip: 0.8 + 0.1 * s.grip,
    rwd: s.drive === 'rear',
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
  surface!: Surface
  spec!: CarSpec
  private p!: ReturnType<typeof physics>
  private ax = 0 // smoothed longitudinal acceleration, drives weight transfer
  private shift = 0
  readonly mesh = new THREE.Group()
  readonly shadow: THREE.Mesh
  private body = new THREE.Mesh()
  // Front-left, front-right, rear-left, rear-right: a pivot that steers and a mesh that spins.
  private wheels = [0, 1, 2, 3].map(() => ({ pivot: new THREE.Object3D(), mesh: new THREE.Mesh() }))
  private turn = 0 // steering angle at the front wheels, assist included
  private spin = [0, 0] // front and rear wheel angle, rad
  private spinRate = [0, 0] // rad/s

  constructor(public track: Track, spec: CarSpec, private looks: Record<string, CarLook>) {
    const sg = new THREE.PlaneGeometry(2.1, 4.5).rotateX(-Math.PI / 2)
    sg.translate(0, 0.06, 0)
    this.shadow = new THREE.Mesh(sg, ps1Material({ map: textures.shadow, unlit: true, blend: true }))
    this.mesh.add(this.body)
    this.wheels.forEach(({ pivot, mesh }, k) => {
      if (k % 2 === 0) mesh.scale.x = -1 // the wheel mesh faces right; mirror it for the left side
      pivot.add(mesh)
      this.mesh.add(pivot)
    })
    this.setSpec(spec)
    this.reset()
  }

  setSpec(spec: CarSpec) {
    this.spec = spec
    this.p = physics(spec)
    const look = this.looks[spec.id]
    this.body.geometry = look.body
    this.body.material = look.material
    this.wheels.forEach(({ pivot, mesh }, k) => {
      pivot.position.fromArray(look.wheels[k])
      mesh.geometry = look.wheel
      mesh.material = look.material
    })
  }

  get speed() {
    return this.vel.length()
  }

  get gearLabel() {
    return this.reversing ? 'R' : String(this.gear + 1)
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
  }

  step(dt: number, inp: Input) {
    const p = this.p
    const s = Math.sin(this.heading), c = Math.cos(this.heading)
    const u = this.vel.x * s + this.vel.y * c // forward speed
    const v = -this.vel.x * c + this.vel.y * s // sideways speed, positive to the right
    const speed = Math.hypot(u, v)
    this.surface = this.track.surface(this.idx, this.lateral)
    const mu = this.surface.mu * p.grip

    // Less lock at speed, plus a gentle counter-steer once the rear slides past ASSIST_FREE (D33).
    this.steer += clamp(inp.steer - this.steer, -STEER_RATE * dt, STEER_RATE * dt)
    const slip = Math.atan2(v - this.yawRate * p.b, Math.max(Math.abs(u), 1))
    const slide = slip - clamp(slip, -ASSIST_FREE, ASSIST_FREE)
    const delta = clamp((this.steer * MAX_STEER) / (1 + Math.abs(u) / 18) + (u > 3 ? ASSIST * slide : 0), -MAX_STEER, MAX_STEER)
    this.turn = delta

    // Weight transfer: accelerating loads the rear axle, braking the front.
    const frontShare = clamp(p.front - (this.ax * CG_H) / (G * WHEELBASE), 0.15, 0.85)
    const grounded = this.air ? 0 : 1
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

    let drive = 0
    if (this.reversing) drive = u > -7 ? -inp.brake * REVERSE_F : 0
    else if (!inp.throttle) drive = -ENGINE_BRAKE * dir(u)
    else if (this.shift <= 0 && this.rpm < REDLINE)
      drive = (inp.throttle * Math.min(p.torque, p.power / (this.rpm * RPM_TO_RAD)) * GEARS[this.gear] * FINAL * 0.9) / WHEEL_R
    if (p.rwd && inp.handbrake) drive = 0 // locked rear wheels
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
    // Rear axle; the handbrake locks it, so it slides and loses most of its side grip.
    const hb = inp.handbrake
    const [fxR, fyR] = circle(
      (p.rwd ? drive : 0) - brake * (1 - BRAKE_FRONT) * dir(u) - (hb ? 0.6 * gripR * dir(u) : 0),
      -gripR * (hb ? HANDBRAKE_LAT : 1) * tyre(Math.atan2(v - this.yawRate * p.b, Math.max(Math.abs(u), 3))),
      gripR,
    )

    const front = fxF * sd + fyF * cd
    const tf = this.track.fwd[this.idx], uphill = this.track.slope[this.idx] * (s * tf.x + c * tf.z)
    const fx = fxF * cd - fyF * sd + fxR - CDA * u * Math.abs(u) - (this.surface.roll * dir(u) + uphill) * p.mass * G * grounded
    const fy = front + fyR
    this.ax += (fx / p.mass - this.ax) * Math.min(1, 8 * dt)
    this.vel.x += ((s * fx - c * fy) / p.mass) * dt
    this.vel.y += ((c * fx + s * fy) / p.mass) * dt
    this.yawRate += ((p.a * front - p.b * fyR) / p.inertia) * dt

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
      for (const hit of this.track.contacts(this.pos.x + rx, this.pos.z + rz, this.pos.y, BODY_R, this.idx)) this.impulse(rx, rz, hit)
    }
    const loc = this.track.locate(this.pos.x, this.pos.z, this.idx)
    this.idx = loc.idx
    this.lateral = loc.lateral
    this.s = loc.s
    // Leave the ground where it falls away faster than gravity pulls the car down (crests, jumps).
    // On the ground the car rises and falls with the road's slope along its motion.
    const vy = this.vy - G * dt, y = this.pos.y + vy * dt
    const f = this.track.fwd[loc.idx]
    this.air = y > loc.y + 0.05
    this.vy = this.air ? vy : this.track.slope[loc.idx] * (this.vel.x * f.x + this.vel.y * f.z)
    this.pos.y = this.air ? y : loc.y
    this.groundY = loc.y
    if (Math.abs(this.lateral) > 16) this.reset()
  }

  // Push the body out of a wall or prop, then bounce and scrape at the contact point r from the
  // centre, so a glancing hit with the nose also turns the car. No damage yet (step 6).
  private impulse(rx: number, rz: number, h: Contact) {
    const p = this.p
    this.pos.x += h.nx * h.depth
    this.pos.z += h.nz * h.depth
    const spin = -this.yawRate // rate of heading change; a point at r moves spin * (r.z, -r.x)
    const vx = this.vel.x + spin * rz, vz = this.vel.y - spin * rx
    const vn = vx * h.nx + vz * h.nz
    if (vn >= 0) return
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
    const s = Math.sin(this.heading), c = Math.cos(this.heading), f = this.track.fwd[this.idx]
    const g = this.air ? this.vy / Math.max(this.speed, 1) : this.track.slope[this.idx] * (s * f.x + c * f.z)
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
