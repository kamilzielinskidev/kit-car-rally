import * as THREE from 'three'
import { ps1Material, shared } from './ps1'
import type { Car, CarModel } from './car'
import type { Weather } from './data'

// Game-feel visuals (graphics plan §5–6, step 7): dust, gravel, snow spray, splashes and tyre smoke
// from the wheels; rain and snowfall round the camera; lamps that glow at dawn, dusk, night and in fog
// (brake lights always); exhaust flames on lift-off with the level-5 exhaust; a blurred rim disc at
// speed instead of strobing spokes. All camera-facing quads through the PS1 sprite shader.

const N = 420
const NEAR = [2, 5] // m from the camera: dust gone at the first, full size from the second (D185)

function puff(): THREE.DataTexture {
  const s = 16, d = new Uint8Array(s * s * 4)
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5) / 8, on = r < 1 && (r < 0.6 || ((x + y) & 1) === 0) // dithered edge
      d.set([255, 255, 255, on ? 255 : 0], (y * s + x) * 4)
    }
  const t = new THREE.DataTexture(d, s, s)
  t.needsUpdate = true
  return t
}

type P = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grow: number; r: number; g: number; b: number; h: number; gravity: number }

class Particles {
  readonly mesh: THREE.Mesh
  private ps: P[] = []
  private pos: THREE.BufferAttribute
  private corner: THREE.BufferAttribute
  private col: THREE.BufferAttribute
  private next = 0

  constructor(blend: THREE.Blending = THREE.NormalBlending) {
    const g = new THREE.BufferGeometry()
    this.pos = new THREE.BufferAttribute(new Float32Array(N * 12), 3)
    this.corner = new THREE.BufferAttribute(new Float32Array(N * 8), 2)
    this.col = new THREE.BufferAttribute(new Float32Array(N * 12), 3)
    const uv = new Float32Array(N * 8), index: number[] = []
    for (let i = 0; i < N; i++) {
      uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8)
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    }
    g.setAttribute('position', this.pos)
    g.setAttribute('corner', this.corner)
    g.setAttribute('color', this.col)
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setIndex(index)
    const m = ps1Material({ map: puff(), unlit: true, blend: true, sprite: true, vertexColors: true })
    m.blending = blend
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    for (let i = 0; i < N; i++) this.ps.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, grow: 0, r: 1, g: 1, b: 1, h: 1, gravity: 0 })
  }

  emit(p: Partial<P>) {
    const q = this.ps[this.next]
    this.next = (this.next + 1) % N
    Object.assign(q, { vx: 0, vy: 0, vz: 0, grow: 0, h: 1, gravity: 0, r: 1, g: 1, b: 1 }, p, { life: p.max ?? 1 })
  }

  // eye: the camera; puffs near it shrink away, so dust and smoke never blank the screen.
  update(dt: number, eye?: THREE.Vector3) {
    const pos = this.pos.array as Float32Array, cor = this.corner.array as Float32Array, col = this.col.array as Float32Array
    this.ps.forEach((p, i) => {
      let s = 0
      if (p.life > 0) {
        p.life -= dt
        p.vy -= p.gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        s = Math.max(0, p.size + p.grow * (p.max - p.life))
        if (eye) s *= THREE.MathUtils.clamp((Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) - NEAR[0]) / (NEAR[1] - NEAR[0]), 0, 1)
      }
      const w = s / 2, h = (s * p.h) / 2
      for (let k = 0, o = i * 12; k < 4; k++, o += 3) {
        pos[o] = p.x
        pos[o + 1] = p.y
        pos[o + 2] = p.z
        col[o] = p.r
        col[o + 1] = p.g
        col[o + 2] = p.b
      }
      const c = i * 8
      cor[c] = cor[c + 6] = -w
      cor[c + 2] = cor[c + 4] = w
      cor[c + 1] = cor[c + 3] = -h
      cor[c + 5] = cor[c + 7] = h
    })
    this.pos.needsUpdate = this.corner.needsUpdate = this.col.needsUpdate = true
  }

  clear() {
    for (const p of this.ps) p.life = 0
  }
}

// Spray tint by the chain's multiplier (D170): ×3, ×4, the cap.
const TINT = [[1, 0.93, 0.55], [1, 0.66, 0.3], [1, 0.42, 0.55]]

const DUST: Record<string, number[]> = {
  gravel: [0.62, 0.52, 0.4], dirt: [0.72, 0.5, 0.32], 'loose sand': [0.8, 0.64, 0.44], grass: [0.45, 0.4, 0.3],
  snow: [0.95, 0.96, 1], 'deep snow': [0.95, 0.96, 1], ice: [0.85, 0.9, 1], water: [0.75, 0.85, 0.95], tarmac: [0.7, 0.7, 0.72],
}

export class Fx {
  readonly group = new THREE.Group()
  private dust = new Particles()
  private sky = new Particles()
  private glow = new Particles(THREE.AdditiveBlending)
  private weather: Weather = 'dry'
  private lamps = { front: [] as number[][], rear: [] as number[][], exhaust: [0, 0, 0] }
  private flame = 0
  private lastThrottle = 0
  private blur: THREE.Mesh[] = []
  flames = false // level-5 exhaust fitted

  constructor() {
    this.group.add(this.dust.mesh, this.sky.mesh, this.glow.mesh)
  }

  // Lamp positions from the car model: front corners of the nose, rear corners of the tail.
  fit(car: Car, model: CarModel) {
    const m = model.mounts, hw = car.halfWidth
    this.lamps.front = [-1, 1].map((sd) => [sd * hw * 0.68, (m.frontBumper?.[1] ?? 0.4) + 0.22, (m.frontBumper?.[2] ?? 2) - 0.02])
    this.lamps.rear = [-1, 1].map((sd) => [sd * hw * 0.72, (m.rearBumper?.[1] ?? 0.4) + 0.3, (m.rearBumper?.[2] ?? -2) + 0.02])
    this.lamps.exhaust = m.exhaust ?? [0.5, 0.26, -1.9]
    // Blurred rim discs on the outer wheel faces (shown above ~40 km/h).
    for (const b of this.blur) {
      b.removeFromParent()
      b.geometry.dispose()
      ;(b.material as THREE.Material).dispose()
    }
    this.blur = model.wheels.map((w) => {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.21, 8).rotateY(w[0] > 0 ? Math.PI / 2 : -Math.PI / 2), ps1Material({ unlit: true, vertexColors: false }))
      ;(disc.material as THREE.ShaderMaterial).defines.FLAT = ''
      disc.position.set(w[0] + Math.sign(w[0]) * 0.115, w[1], w[2])
      disc.visible = false
      car.extras.add(disc)
      return disc
    })
  }

  setWeather(w: Weather) {
    this.weather = w
    this.sky.clear()
  }

  clear() {
    this.dust.clear()
    this.glow.clear()
    this.sky.clear()
  }

  // heat: 0 plain, 1–3 the multiplier's tint; 3 also throws sparks from the rear wheels while drifting.
  update(dt: number, car: Car, cam: THREE.Camera, throttle: number, brake: number, heat = 0) {
    const sp = car.speed, surf = car.surface.name, slide = Math.abs(car.slip)
    const s = Math.sin(car.heading), c = Math.cos(car.heading)
    const world = (l: number[]) => new THREE.Vector3(l[0], l[1], l[2]).applyMatrix4(car.mesh.matrixWorld)
    // Wheel spray: loose surfaces always kick something up; tarmac only smokes in a slide.
    const loose = surf !== 'tarmac'
    const rate = car.air ? 0 : loose ? Math.min(1, sp / 25) * (0.6 + slide * 3) : slide > 0.15 && sp > 6 ? 0.8 : 0
    const tint = heat && surf !== 'water' ? TINT[heat - 1] : undefined
    const col = (DUST[surf] ?? DUST.gravel).map((v, k) => (tint ? v * 0.4 + tint[k] * 0.6 : v)), light = Math.min(1.2, shared.uAmbient.value.r + shared.uLightColor.value.r * 0.6)
    for (const sd of [-0.7, 0.7])
      if (Math.random() < rate * dt * (surf.includes('snow') || surf === 'ice' ? 22 : 40)) {
        const x = car.pos.x - s * 1.3 + c * sd, z = car.pos.z - c * 1.3 - s * sd
        const snow = surf.includes('snow') || surf === 'ice'
        this.dust.emit({
          x, y: car.pos.y + 0.15, z, vx: -s * sp * 0.15 + (Math.random() - 0.5) * 2, vy: 1 + Math.random() * (snow ? 2.5 : 1.5), vz: -c * sp * 0.15 + (Math.random() - 0.5) * 2,
          max: snow ? 0.7 : loose ? 1.4 : 1, size: snow ? 0.14 : 0.4, grow: snow ? 0.45 : loose ? 1.9 : 2.2, gravity: snow || surf === 'water' ? 6 : 0.4,
          r: Math.min(1, col[0] * light * 1.2), g: Math.min(1, col[1] * light * 1.2), b: Math.min(1, col[2] * light * 1.2),
        })
      }
    if (heat === 3 && car.drifting && !car.air)
      for (const sd of [-0.7, 0.7])
        if (Math.random() < dt * 30)
          this.glow.emit({
            x: car.pos.x - s * 1.3 + c * sd, y: car.pos.y + 0.12, z: car.pos.z - c * 1.3 - s * sd, vx: -s * sp * 0.3 + (Math.random() - 0.5) * 3, vy: 1.5 + Math.random() * 2.5, vz: -c * sp * 0.3 + (Math.random() - 0.5) * 3,
            max: 0.3, size: 0.12, gravity: 9, r: 1, g: 0.75, b: 0.3,
          })
    // Weather round the camera (D64): rain streaks or snowflakes.
    if (this.weather === 'rain' || this.weather === 'snow') {
      const rain = this.weather === 'rain'
      const area = rain ? 36 : 22
      for (let k = 0; k < (rain ? 8 : 5); k++)
        this.sky.emit({
          x: cam.position.x + (Math.random() - 0.5) * area, y: cam.position.y + (rain ? 6 : 1) + Math.random() * 6, z: cam.position.z + (Math.random() - 0.5) * area,
          vx: rain ? 0 : (Math.random() - 0.5) * 1.5, vy: rain ? -16 : -2.2, vz: 0, max: rain ? 0.9 : 2.8, size: rain ? 0.03 : 0.13, h: rain ? 18 : 1,
          r: 0.75 * light + 0.1, g: 0.8 * light + 0.1, b: 0.9 * light + 0.12,
        })
    }
    // Lamps: headlights and tail lights glow when the headlights are on; brake lights always.
    const on = shared.uHeadOn.value > 0
    car.mesh.updateMatrixWorld()
    if (on) for (const l of this.lamps.front) this.glow.emit({ ...xyz(world(l)), max: dt * 1.01, size: 0.55, r: 1, g: 0.92, b: 0.7 })
    if (on || brake > 0.1) for (const l of this.lamps.rear) this.glow.emit({ ...xyz(world(l)), max: dt * 1.01, size: brake > 0.1 ? 0.5 : 0.3, r: 1, g: 0.15, b: 0.1 })
    // Exhaust flames on lift-off at high revs (D48 level 5).
    if (this.flames && this.lastThrottle > 0.5 && throttle < 0.1 && car.rpm > 4500) this.flame = 0.45
    this.lastThrottle = throttle
    if (this.flame > 0) {
      this.flame -= dt
      if (Math.random() < 0.7) this.glow.emit({ ...xyz(world([this.lamps.exhaust[0], this.lamps.exhaust[1], this.lamps.exhaust[2] - 0.35])), max: 0.06, size: 0.35 + Math.random() * 0.3, r: 1, g: 0.55, b: 0.1 })
    }
    for (const b of this.blur) b.visible = sp > 11
    this.dust.update(dt, cam.position)
    this.sky.update(dt)
    this.glow.update(dt)
  }
}

const xyz = (v: THREE.Vector3) => ({ x: v.x, y: v.y, z: v.z })
