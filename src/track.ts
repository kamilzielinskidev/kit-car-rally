import * as THREE from 'three'
import { ps1Material, rng, textures } from './ps1'

// Spike test road: a closed ~3 km gravel loop through forest, built in 50 m chunks so frustum culling works.

const STEP = 2 // m between samples
const CHUNK = 25 // samples per mesh chunk
export const ROAD_HALF = 3.5
const ROAD_X = [-3.5, -1.2, 1.2, 3.5]
const GROUND_X = [3.5, 5, 7, 10, 14, 20, 28, 40, 60] // one side, mirrored for the other
const FLAT = 14 // ground is flat up to this offset, then slopes

export type Location = { idx: number; lateral: number; y: number }

export class Track {
  readonly pts: THREE.Vector3[]
  readonly fwd: THREE.Vector3[] = [] // unit, xz only
  readonly slope: number[] = [] // dy per metre along fwd
  readonly group = new THREE.Group()

  constructor(seed = 7) {
    const r = rng(seed)
    const ctrl: THREE.Vector3[] = []
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const rad = 420 + r() * 260
      ctrl.push(new THREE.Vector3(Math.cos(a) * rad, (r() - 0.5) * 24, Math.sin(a) * rad))
    }
    const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal')
    const n = Math.round(curve.getLength() / STEP)
    this.pts = curve.getSpacedPoints(n).slice(0, n)
    for (let i = 0; i < n; i++) {
      const d = this.pts[(i + 1) % n].clone().sub(this.pts[(i - 1 + n) % n])
      const xz = Math.hypot(d.x, d.z)
      this.fwd.push(new THREE.Vector3(d.x / xz, 0, d.z / xz))
      this.slope.push(d.y / xz)
    }
    this.build(seed)
  }

  // Right of forward f is (-f.z, 0, f.x).
  private at(i: number, x: number, y: number, out: number[]) {
    const p = this.pts[i % this.pts.length], f = this.fwd[i % this.pts.length]
    out.push(p.x - f.z * x, p.y + y, p.z + f.x * x)
  }

  private groundY(i: number, x: number) {
    const ax = Math.abs(x)
    if (ax <= FLAT) return ax > ROAD_HALF ? -0.05 : 0
    const k = 0.25 + 0.4 * Math.sin(i * 0.031 + Math.sign(x) * 1.7) * Math.sin(i * 0.013 + 2)
    return -0.05 + (ax - FLAT) * k
  }

  private strip(from: number, to: number, xs: number[], uScale: number | null, vScale: number) {
    const pos: number[] = [], uv: number[] = [], index: number[] = []
    const cols = xs.length
    for (let i = from; i <= to; i++) {
      xs.forEach((x, c) => {
        this.at(i, x, this.groundY(i, x), pos)
        uv.push(uScale === null ? c / (cols - 1) : x / uScale, (i * STEP) / vScale)
      })
    }
    for (let row = 0; row < to - from; row++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = row * cols + c, b = a + 1, d = a + cols, e = d + 1
        index.push(a, b, d, b, e, d)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }

  private trees(from: number, to: number, r: () => number) {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = []
    for (let i = from; i < to; i++) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          if (r() > 0.5) continue
          const x = side * (9 + Math.pow(r(), 0.7) * 46)
          const h = 6 + r() * 5, w = h * 0.45
          const p: number[] = []
          this.at(i, x, this.groundY(i, x) - 0.2, p)
          const base = pos.length / 3
          const a = r() * Math.PI
          for (const ang of [a, a + Math.PI / 2]) {
            const dx = (Math.cos(ang) * w) / 2, dz = (Math.sin(ang) * w) / 2
            pos.push(p[0] - dx, p[1], p[2] - dz, p[0] + dx, p[1], p[2] + dz, p[0] + dx, p[1] + h, p[2] + dz, p[0] - dx, p[1] + h, p[2] - dz)
            uv.push(0, 0, 1, 0, 1, 1, 0, 1)
          }
          for (let q = 0; q < 2; q++) {
            const o = base + q * 4
            index.push(o, o + 1, o + 2, o, o + 2, o + 3)
          }
        }
      }
    }
    for (let v = 0; v < pos.length / 3; v++) nor.push(0, 1, 0) // light cards evenly
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    return g
  }

  private build(seed: number) {
    const road = ps1Material({ map: textures.gravel })
    const ground = ps1Material({ map: textures.grass })
    const tree = ps1Material({ map: textures.tree, side: THREE.DoubleSide })
    const left = GROUND_X.map((x) => -x).reverse()
    const n = this.pts.length
    for (let c = 0; c * CHUNK < n; c++) {
      const from = c * CHUNK, to = Math.min(from + CHUNK, n)
      const r = rng(seed * 1000 + c)
      this.group.add(
        new THREE.Mesh(this.strip(from, to, ROAD_X, null, 7), road),
        new THREE.Mesh(this.strip(from, to, left, 8, 8), ground),
        new THREE.Mesh(this.strip(from, to, GROUND_X, 8, 8), ground),
        new THREE.Mesh(this.trees(from, to, r), tree),
      )
    }
  }

  locate(p: THREE.Vector3, hint: number): Location {
    const n = this.pts.length
    let idx = hint, best = Infinity
    for (let k = -10; k <= 10; k++) {
      const i = (hint + k + n) % n, q = this.pts[i]
      const d = (p.x - q.x) ** 2 + (p.z - q.z) ** 2
      if (d < best) { best = d; idx = i }
    }
    const q = this.pts[idx], f = this.fwd[idx]
    const dx = p.x - q.x, dz = p.z - q.z
    const along = dx * f.x + dz * f.z
    const lateral = -dx * f.z + dz * f.x
    return { idx, lateral, y: q.y + along * this.slope[idx] + this.groundY(idx, lateral) }
  }
}
