import * as THREE from 'three'
import { ps1Material, textures } from './ps1'
import { ROAD_HALF, type Track } from './track'
import type { Input } from './input'

type V = [number, number, number]
type Out = { pos: number[]; col: number[] }

// Emits a triangle wound to face away from `centre`, so shapes can be listed without caring about winding.
function tri(o: Out, a: V, b: V, c: V, col: V, centre: V) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
  const m = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3 - centre[k])
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) [b, c] = [c, b]
  o.pos.push(...a, ...b, ...c)
  o.col.push(...col, ...col, ...col)
}

function quad(o: Out, a: V, b: V, c: V, d: V, col: V, centre: V) {
  tri(o, a, b, c, col, centre)
  tri(o, a, c, d, col, centre)
}

const rect = (y: number, x: number, z0: number, z1: number, x1 = x): V[] => [[-x, y, z0], [x, y, z0], [x1, y, z1], [-x1, y, z1]]

// Top and sides of a solid between two 4-corner outlines (bottom face is never seen).
function block(o: Out, bottom: V[], top: V[], side: V, topCol: V) {
  const all = [...bottom, ...top]
  const centre = [0, 1, 2].map((k) => all.reduce((s, v) => s + v[k], 0) / 8) as V
  quad(o, top[0], top[1], top[2], top[3], topCol, centre)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    quad(o, bottom[i], bottom[j], top[j], top[i], side, centre)
  }
}

function wheel(o: Out, cx: number, cy: number, cz: number) {
  const r = 0.32, hw = 0.11, out = Math.sign(cx), dark: V = [0.12, 0.12, 0.12], hub: V = [0.6, 0.6, 0.62]
  const centre: V = [cx, cy, cz]
  const ring = (x: number) => Array.from({ length: 8 }, (_, k): V => [x, cy + r * Math.cos((k * Math.PI) / 4), cz + r * Math.sin((k * Math.PI) / 4)])
  const inner = ring(cx - hw * out), outer = ring(cx + hw * out)
  for (let k = 0; k < 8; k++) quad(o, inner[k], inner[(k + 1) % 8], outer[(k + 1) % 8], outer[k], dark, centre)
  for (let k = 1; k < 7; k++) tri(o, outer[0], outer[k], outer[k + 1], hub, centre)
}

// Placeholder hatchback (~120 triangles, budget 600) until the real models (D26).
function carGeometry() {
  const o: Out = { pos: [], col: [] }
  const paint: V = [0.82, 0.14, 0.1], glass: V = [0.16, 0.22, 0.32]
  block(o, rect(0.32, 0.85, -1.95, 1.95), rect(0.86, 0.85, -1.9, 1.7), paint, paint)
  block(o, rect(0.86, 0.8, -1.85, 0.5), rect(1.4, 0.68, -1.65, -0.2), glass, paint)
  for (const x of [-0.8, 0.8]) for (const z of [-1.25, 1.25]) wheel(o, x, 0.32, z)
  for (const s of [-1, 1]) {
    quad(o, [s * 0.5, 0.6, 1.835], [s * 0.78, 0.6, 1.835], [s * 0.78, 0.74, 1.77], [s * 0.5, 0.74, 1.77], [1, 0.95, 0.75], [s * 0.64, 0.67, 1.6])
    quad(o, [s * 0.5, 0.62, -1.945], [s * 0.8, 0.62, -1.945], [s * 0.8, 0.76, -1.935], [s * 0.5, 0.76, -1.935], [0.75, 0.05, 0.05], [s * 0.65, 0.69, -1.7])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3))
  g.computeVertexNormals()
  return g
}

// Spike handling only; the sim-cade model (D33) is step 4.
const ACCEL = 9, TOP = 48, BRAKE = 14, DRAG = 0.0016, WHEELBASE = 2.45, MAX_STEER = 0.55, STEER_RATE = 5, LAT_ACC = 10

export class Car {
  readonly pos = new THREE.Vector3()
  readonly vel = new THREE.Vector2() // world x, z
  heading = 0 // forward = (sin, cos) in xz
  yawRate = 0
  steer = 0
  idx = 0
  lateral = 0
  readonly mesh = new THREE.Mesh(carGeometry(), ps1Material({ vertexColors: true }))
  readonly shadow: THREE.Mesh

  constructor(private track: Track) {
    const sg = new THREE.PlaneGeometry(2.1, 4.5).rotateX(-Math.PI / 2)
    sg.translate(0, 0.06, 0)
    this.shadow = new THREE.Mesh(sg, ps1Material({ map: textures.shadow, unlit: true, blend: true }))
    this.reset()
  }

  get speed() {
    return this.vel.length()
  }

  reset() {
    const f = this.track.fwd[this.idx]
    this.pos.copy(this.track.pts[this.idx])
    this.vel.set(0, 0)
    this.heading = Math.atan2(f.x, f.z)
    this.yawRate = this.steer = this.lateral = 0
  }

  step(dt: number, inp: Input) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading)
    let vf = this.vel.x * s + this.vel.y * c
    let vs = -this.vel.x * c + this.vel.y * s
    const grip = Math.abs(this.lateral) < ROAD_HALF + 0.5 ? 1 : 0.65
    this.steer += THREE.MathUtils.clamp(inp.steer - this.steer, -STEER_RATE * dt, STEER_RATE * dt)

    let a = inp.throttle * ACCEL * Math.max(0, 1 - vf / TOP)
    if (inp.brake > 0) a -= vf > 0.5 ? inp.brake * BRAKE : vf > -8 ? inp.brake * 4 : 0
    if (inp.handbrake) a -= Math.sign(vf) * 5
    a -= DRAG * vf * Math.abs(vf) + Math.sign(vf) * (grip < 1 ? 2 : 0.3)
    vf += a * dt
    if (Math.abs(vf) < 0.2 && !inp.throttle && !inp.brake) vf = 0

    const speed = Math.abs(vf)
    let yaw = (-vf * Math.tan((this.steer * MAX_STEER) / (1 + speed / 18))) / WHEELBASE
    if (inp.handbrake) yaw *= 1.6
    const maxYaw = (LAT_ACC * grip * (inp.handbrake ? 1.8 : 1)) / Math.max(speed, 1)
    yaw = THREE.MathUtils.clamp(yaw, -maxYaw, maxYaw)
    this.yawRate += (yaw - this.yawRate) * Math.min(1, (inp.handbrake ? 4 : 10) * dt)
    vs *= Math.exp(-(inp.handbrake ? 1.2 : 7 * grip) * dt)
    this.heading += this.yawRate * dt

    // Velocity stays in the old heading's frame, so a fast heading change shows up as slide next step.
    this.vel.set(vf * s - vs * c, vf * c + vs * s)
    this.pos.x += this.vel.x * dt
    this.pos.z += this.vel.y * dt
    const loc = this.track.locate(this.pos, this.idx)
    this.idx = loc.idx
    this.lateral = loc.lateral
    this.pos.y = loc.y
    if (Math.abs(this.lateral) > 16) this.reset()
  }

  // Place the mesh, pitched to the road gradient along the heading.
  sync() {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), f = this.track.fwd[this.idx]
    const g = this.track.slope[this.idx] * (s * f.x + c * f.z)
    this.mesh.position.copy(this.pos)
    this.mesh.lookAt(this.pos.x + s, this.pos.y + g, this.pos.z + c)
    this.shadow.position.copy(this.pos)
    this.shadow.quaternion.copy(this.mesh.quaternion)
  }
}
