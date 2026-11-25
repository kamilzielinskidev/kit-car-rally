import * as THREE from 'three'
import { ps1Material, textures } from './ps1'
import { type Country, type EdgeType, RoadIndex, RUNOFF, type Stage, STEP, type Surface, SURFACES, type SurfaceId, sampleRoad } from './stage/road'

// A stage built from its data file (D18): road, terrain around it, walls and props, plus the
// queries the car needs (where am I, what am I on, what am I touching).

const CHUNK = 25 // road samples per mesh chunk, so frustum culling works
const LANES = [-1, -0.33, 0.33, 1] // road columns as a share of the half width
const CELL = 8 // terrain grid, m
const TILE = 12 // terrain cells per mesh tile
const REACH = 90 // terrain reaches this far from the road, m
const FLAT = 14 // terrain is flat this far from the road centre, then slopes
const DROP = { flat: 5, slope: -0.7 } // behind a rail the ground falls away (design.md §4, France)
const LAKE = { shore: 4, level: -0.35, far: 75 } // lake edge set piece: shore width, ice level, extent (m)

const MAPS: Record<SurfaceId, THREE.Texture> = {
  tarmac: textures.tarmac,
  gravel: textures.gravel,
  dirt: textures.dirt,
  snow: textures.snowRoad,
  ice: textures.ice,
  grass: textures.grass,
  sand: textures.sand,
  deepSnow: textures.snow,
  water: textures.water,
}
const TREES = { pine: textures.tree, birch: textures.birch, cactus: textures.cactus }

// Road-edge types (D76): where the solid face sits beyond the road edge, how it bounces and scrapes,
// and its cross-section as [offset from the face, height] pairs from the road side outwards.
// Snowbanks are soft and slippery so you can lean on them (design.md §4, Sweden). Tunnel walls are
// drawn by the tube itself (D80).
type Edge = EdgeType | 'tunnel'
const KINDS: Edge[] = ['wall', 'bank', 'rail', 'tunnel']
const EDGES: Record<Edge, { gap: number; bounce: number; friction: number; profile: number[][]; map: THREE.Texture }> = {
  wall: { gap: 0.5, bounce: 0.2, friction: 0.5, profile: [[0, -0.15], [0, 1.1], [0.4, 1.1]], map: textures.stone },
  bank: { gap: 0.4, bounce: 0.05, friction: 0.15, profile: [[-0.4, -0.1], [0.3, 0.9], [1.3, 1.1], [2.6, 0.2]], map: textures.snow },
  rail: { gap: 0.6, bounce: 0.3, friction: 0.25, profile: [[0, 0.2], [0, 0.75], [0.1, 0.75]], map: textures.metal },
  tunnel: { gap: 0.5, bounce: 0.2, friction: 0.5, profile: [], map: textures.stone },
}
// Tunnel cross-section from the left road edge round to the right one: [side, metres beyond the road edge, height].
const TUBE = [[-1, 0, -0.02], [-1, 0.5, -0.15], [-1, 0.5, 4.2], [0, 0, 5.6], [1, 0.5, 4.2], [1, 0.5, -0.15], [1, 0, -0.02]]

export type Location = { idx: number; lateral: number; y: number; s: number }
export type Contact = { nx: number; nz: number; depth: number; bounce: number; friction: number }
type Prop = { x: number; z: number; r: number; y0: number; y1: number } // y0..y1: height it stands over

export class Track {
  readonly pts: THREE.Vector3[]
  readonly fwd: THREE.Vector3[]
  readonly slope: number[]
  readonly half: number[]
  readonly group = new THREE.Group()
  readonly startIdx = RUNOFF / STEP
  readonly finishIdx: number
  private edgeL: Uint8Array // KINDS index + 1 per sample, 0 = open
  private edgeR: Uint8Array
  private skip: Uint8Array // samples the terrain ignores: bridge decks and tunnel insides
  private props = new Map<string, Prop[]>()
  private surf: SurfaceId[] // road surface per sample, with patches
  private lake: Int8Array // side of a lake edge set piece per sample (-1 left, 1 right, 0 none)
  private off: Surface
  private grid = { x0: 0, z0: 0, w: 0, h: 0, y: new Float32Array(0) }

  constructor(readonly stage: Stage, country: Country) {
    const road = sampleRoad(stage.points, stage.width, stage.length)
    this.pts = road.pts
    this.fwd = road.fwd
    this.slope = road.slope
    this.half = road.half
    const n = this.pts.length
    this.finishIdx = n - 1 - RUNOFF / STEP
    this.off = SURFACES[country.offroad]
    const span = (a: number, b: number, set: (i: number) => void) => {
      for (let i = Math.max(0, Math.ceil(a / STEP)); i <= Math.min(n - 1, b / STEP); i++) set(i)
    }
    this.edgeL = new Uint8Array(n)
    this.edgeR = new Uint8Array(n)
    this.skip = new Uint8Array(n)
    const kind = country.edge ? KINDS.indexOf(country.edge.type) + 1 : 0
    for (const [side, a, b] of stage.walls) span(a, b, (i) => ((side < 0 ? this.edgeL : this.edgeR)[i] = kind))
    // Bridges get rails and tunnels their walls on both sides; the terrain ignores the deck and the
    // tunnel inside, so it follows the other road there (D80).
    for (const [s, a, b] of stage.structures) {
      span(a, b, (i) => (this.edgeL[i] = this.edgeR[i] = KINDS.indexOf(s === 'bridge' ? 'rail' : 'tunnel') + 1))
      span(s === 'tunnel' ? a + 10 : a, s === 'tunnel' ? b - 10 : b, (i) => (this.skip[i] = 1))
    }
    this.surf = this.pts.map(() => country.surface)
    for (const [a, b, id] of stage.patches) span(a, b, (i) => (this.surf[i] = id))
    this.lake = new Int8Array(n)
    for (const [kind, a, b, side] of stage.pieces) if (kind === 'lake') span(a, b, (i) => (this.lake[i] = side))

    this.terrain(MAPS[country.offroad])
    // Road in chunks of one surface each, so patches get their own texture.
    const mats = new Map<SurfaceId, THREE.Material>()
    for (let from = 0; from < n - 1; ) {
      let to = from + 1
      while (to < n - 1 && to - from < CHUNK && this.surf[to] === this.surf[from]) to++
      const id = this.surf[from]
      if (!mats.has(id)) mats.set(id, ps1Material({ map: MAPS[id] }))
      this.group.add(new THREE.Mesh(this.strip(to, from), mats.get(id)))
      from = to
    }
    this.walls()
    this.lakes()
    this.bridges(new RoadIndex(road))
    this.tunnels()
    this.roadside(TREES[country.trees.map], country.trees.height)
  }

  // Right of forward f is (-f.z, 0, f.x).
  private at(i: number, lateral: number) {
    const p = this.pts[i], f = this.fwd[i]
    return [p.x - f.z * lateral, p.z + f.x * lateral]
  }

  private strip(to: number, from: number) {
    const pos: number[] = [], uv: number[] = [], index: number[] = []
    for (let i = from; i <= to; i++) {
      LANES.forEach((l, c) => {
        const [x, z] = this.at(i, l * this.half[i])
        pos.push(x, this.pts[i].y, z)
        uv.push(c / (LANES.length - 1), (i * STEP) / 7)
      })
    }
    const cols = LANES.length
    for (let row = 0; row < to - from; row++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = row * cols + c, b = a + 1, d = a + cols, e = d + 1
        index.push(a, b, d, b, e, d)
      }
    }
    return geometry(pos, uv, index)
  }

  // Height grid around the road: each vertex takes the height of its nearest road sample, flat
  // near the road and sloping beyond, so roads that pass close to each other share one terrain.
  private terrain(map: THREE.Texture) {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const p of this.pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z)
    }
    const x0 = minX - REACH - CELL, z0 = minZ - REACH - CELL
    const w = Math.ceil((maxX - x0 + REACH + CELL) / CELL) + 1, h = Math.ceil((maxZ - z0 + REACH + CELL) / CELL) + 1
    const best = new Float32Array(w * h).fill(Infinity), near = new Int32Array(w * h)
    const r = Math.ceil(REACH / CELL)
    this.pts.forEach((p, i) => {
      if (this.skip[i]) return
      const gx = Math.round((p.x - x0) / CELL), gz = Math.round((p.z - z0) / CELL)
      for (let a = gx - r; a <= gx + r; a++)
        for (let b = gz - r; b <= gz + r; b++) {
          if (a < 0 || b < 0 || a >= w || b >= h) continue
          const k = b * w + a, d2 = (x0 + a * CELL - p.x) ** 2 + (z0 + b * CELL - p.z) ** 2
          if (d2 < best[k]) { best[k] = d2; near[k] = i }
        }
    })
    const y = new Float32Array(w * h).fill(NaN)
    for (let b = 0; b < h; b++)
      for (let a = 0; a < w; a++) {
        const k = b * w + a
        if (best[k] > REACH * REACH) continue
        const x = x0 + a * CELL, z = z0 + b * CELL, p = this.pts[near[k]], f = this.fwd[near[k]], d = Math.sqrt(best[k])
        const side = -(x - p.x) * f.z + (z - p.z) * f.x < 0 ? -1 : 1
        const drop = KINDS[(side < 0 ? this.edgeL : this.edgeR)[near[k]] - 1] === 'rail'
        const slope = 0.25 + 0.4 * Math.sin(x * 0.011 + 1.7) * Math.sin(z * 0.013 + 2)
        // Under a lake the ground sinks below the ice so only the ice shows.
        if (this.lake[near[k]] === side && d > this.half[near[k]] + LAKE.shore) y[k] = p.y - 1.5
        else y[k] = p.y - 0.15 + (drop ? Math.max(0, d - DROP.flat) * DROP.slope : Math.max(0, d - FLAT) * slope)
      }
    this.grid = { x0, z0, w, h, y }

    const mat = ps1Material({ map })
    for (let ta = 0; ta < w - 1; ta += TILE)
      for (let tb = 0; tb < h - 1; tb += TILE) {
        const pos: number[] = [], uv: number[] = [], index: number[] = [], ids = new Map<number, number>()
        const vert = (a: number, b: number) => {
          const k = b * w + a
          let v = ids.get(k)
          if (v === undefined) {
            ids.set(k, (v = pos.length / 3))
            pos.push(x0 + a * CELL, y[k], z0 + b * CELL)
            uv.push(a, b)
          }
          return v
        }
        for (let a = ta; a < Math.min(ta + TILE, w - 1); a++)
          for (let b = tb; b < Math.min(tb + TILE, h - 1); b++) {
            const k = b * w + a
            if ([k, k + 1, k + w, k + w + 1].some((q) => Number.isNaN(y[q]))) continue
            // Split along the 10–01 diagonal; groundAt() follows the same split.
            index.push(vert(a, b), vert(a, b + 1), vert(a + 1, b), vert(a + 1, b), vert(a, b + 1), vert(a + 1, b + 1))
          }
        if (index.length) this.group.add(new THREE.Mesh(geometry(pos, uv, index), mat))
      }
  }

  // Terrain mesh height at x, z; NaN outside the terrain.
  groundAt(x: number, z: number): number {
    const g = this.grid
    const fx = (x - g.x0) / CELL, fz = (z - g.z0) / CELL
    const a = Math.floor(fx), b = Math.floor(fz), tx = fx - a, tz = fz - b
    if (a < 0 || b < 0 || a >= g.w - 1 || b >= g.h - 1) return NaN
    const k = b * g.w + a, y00 = g.y[k], y10 = g.y[k + 1], y01 = g.y[k + g.w], y11 = g.y[k + g.w + 1]
    return tx + tz <= 1 ? y00 + (y10 - y00) * tx + (y01 - y00) * tz : y11 + (y01 - y11) * (1 - tx) + (y10 - y11) * (1 - tz)
  }

  // Each edge kind's cross-section swept along its runs, split into chunks for culling.
  private walls() {
    const n = this.pts.length, mats = new Map<Edge, THREE.Material>()
    for (const [side, edge] of [[-1, this.edgeL], [1, this.edgeR]] as const)
      for (let i = 0; i < n; ) {
        const kind = KINDS[edge[i] - 1]
        if (!kind || !EDGES[kind].profile.length) { i++; continue }
        let e = i
        while (e + 1 < n && edge[e + 1] === edge[i] && e - i < CHUNK) e++
        const { gap, profile, map } = EDGES[kind], rows = profile.length
        const vs = profile.map((_, k) => profile.slice(1, k + 1).reduce((v, q, m) => v + Math.hypot(q[0] - profile[m][0], q[1] - profile[m][1]), 0))
        if (!mats.has(kind)) mats.set(kind, ps1Material({ map, side: THREE.DoubleSide }))
        const mat = mats.get(kind)
        if (e > i) {
          const pos: number[] = [], uv: number[] = [], index: number[] = []
          for (let j = i; j <= e; j++) {
            profile.forEach(([o, h], k) => {
              const [x, z] = this.at(j, side * (this.half[j] + gap + o))
              pos.push(x, this.pts[j].y + h, z)
              uv.push((j * STEP) / 2, vs[k])
            })
            if (j > i) {
              const a = (j - i - 1) * rows, b = a + rows
              for (let k = 0; k < rows - 1; k++) index.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1)
            }
          }
          this.group.add(new THREE.Mesh(geometry(pos, uv, index), mat))
        }
        i = e + 1
      }
  }

  // Bridge decks (D80): a slab under the road, and square piers every 16 m down to the ground below,
  // left out where they would stand on the road underneath. Piers are solid.
  private bridges(index: RoadIndex) {
    const pos: number[] = [], col: number[] = [], o: Out = { pos, col }, grey: V = [0.56, 0.55, 0.53]
    const P = (j: number, lat: number, dy: number): V => {
      const [x, z] = this.at(j, lat)
      return [x, this.pts[j].y + dy, z]
    }
    for (const [kind, a, b] of this.stage.structures) {
      if (kind !== 'bridge') continue
      const i0 = Math.ceil(a / STEP), i1 = Math.min(this.pts.length - 1, Math.floor(b / STEP))
      for (let i = i0; i < i1; i++) {
        const w = this.half[i] + 0.7, w2 = this.half[i + 1] + 0.7, centre: V = [this.pts[i].x, this.pts[i].y - 0.5, this.pts[i].z]
        for (const sd of [-1, 1]) {
          quad(o, P(i, sd * w, -0.05), P(i + 1, sd * w2, -0.05), P(i + 1, sd * w2, -0.9), P(i, sd * w, -0.9), grey, centre)
          // The kerb between the road edge and the slab edge, so the deck has no gap beside the road.
          quad(o, P(i, sd * this.half[i], -0.02), P(i + 1, sd * this.half[i + 1], -0.02), P(i + 1, sd * w2, -0.05), P(i, sd * w, -0.05), grey, [centre[0], centre[1] - 1, centre[2]])
        }
        quad(o, P(i, -w, -0.9), P(i + 1, -w2, -0.9), P(i + 1, w2, -0.9), P(i, w, -0.9), grey, centre)
      }
      for (let i = i0 + 4; i < i1 - 3; i += 8) {
        const p = this.pts[i], f = this.fwd[i]
        if (index.near(p.x, p.z, 12).some((j) => !this.skip[j] && Math.hypot(this.pts[j].x - p.x, this.pts[j].z - p.z) < this.half[j] + 2.5)) continue
        const g = this.groundAt(p.x, p.z), base = (Number.isNaN(g) ? p.y - 30 : g) - 0.5, top = p.y - 0.9
        const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): [number, number] => [p.x + (f.x * u - f.z * v) * 0.8, p.z + (f.z * u + f.x * v) * 0.8])
        const centre: V = [p.x, (base + top) / 2, p.z]
        for (let k = 0; k < 4; k++) {
          const [ax, az] = c[k], [bx, bz] = c[(k + 1) % 4]
          quad(o, [ax, base, az], [bx, base, bz], [bx, top, bz], [ax, top, az], grey, centre)
        }
        this.addProp(p.x, p.z, 1.15, base, top)
      }
    }
    if (!pos.length) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.computeVertexNormals()
    this.group.add(new THREE.Mesh(g, ps1Material({ vertexColors: true })))
  }

  // Tunnel tubes (D80): walls and a peaked roof over the road; the hillside lies over them.
  private tunnels() {
    const mat = ps1Material({ map: textures.stone, side: THREE.DoubleSide })
    for (const [kind, a, b] of this.stage.structures) {
      if (kind !== 'tunnel') continue
      const pos: number[] = [], uv: number[] = [], index: number[] = [], rows = TUBE.length
      const i0 = Math.max(0, Math.ceil(a / STEP)), i1 = Math.min(this.pts.length - 1, Math.floor(b / STEP))
      for (let j = i0; j <= i1; j++) {
        TUBE.forEach(([side, gap, h], k) => {
          const [x, z] = this.at(j, side * (this.half[j] + gap))
          pos.push(x, this.pts[j].y + h, z)
          uv.push((j * STEP) / 2, k * 1.5)
        })
        if (j > i0) {
          const p = (j - i0 - 1) * rows, q = p + rows
          for (let k = 0; k < rows - 1; k++) index.push(p + k, q + k, p + k + 1, q + k, q + k + 1, p + k + 1)
        }
      }
      if (i1 > i0) this.group.add(new THREE.Mesh(geometry(pos, uv, index), mat))
    }
  }

  private addProp(x: number, z: number, r: number, y0: number, y1: number) {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`
    if (!this.props.has(key)) this.props.set(key, [])
    this.props.get(key)!.push({ x, z, r, y0, y1 })
  }

  // Flat ice beside the road along a lake edge set piece, out from a short shore.
  private lakes() {
    const n = this.pts.length, mat = ps1Material({ map: textures.ice })
    for (let i = 0; i < n; ) {
      const side = this.lake[i]
      if (!side) { i++; continue }
      let e = i
      while (e + 1 < n && this.lake[e + 1] === side && e - i < CHUNK) e++
      const pos: number[] = [], uv: number[] = [], index: number[] = []
      for (let j = i; j <= e; j++) {
        for (const off of [LAKE.shore, LAKE.far]) {
          const [x, z] = this.at(j, side * (this.half[j] + off))
          pos.push(x, this.pts[j].y + LAKE.level, z)
          uv.push(off / 8, (j * STEP) / 8)
        }
        if (j > i) {
          const a = (j - i - 1) * 2
          index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1)
        }
      }
      if (e > i) this.group.add(new THREE.Mesh(geometry(pos, uv, index), mat))
      i = e + 1
    }
  }

  // Trees (two crossed cards) and rocks (rough octahedra), both solid, and village houses, merged
  // per road chunk.
  private roadside(treeMap: THREE.Texture, treeHeight: number) {
    const chunks = new Map<number, { tree: number[][]; rock: number[][]; house: number[][] }>()
    for (const [s, lat, kind, scale] of this.stage.props) {
      const i = Math.min(this.pts.length - 1, Math.round(s / STEP))
      const [x, z] = this.at(i, lat)
      const g = this.groundAt(x, z)
      const y = (Number.isNaN(g) ? this.pts[i].y : g) - 0.2
      const c = Math.floor(i / CHUNK)
      if (!chunks.has(c)) chunks.set(c, { tree: [], rock: [], house: [] })
      chunks.get(c)![(['tree', 'rock', 'house'] as const)[kind]].push([x, y, z, scale, s * 12.9898 + lat * 78.233, this.fwd[i].x, this.fwd[i].z])
      if (kind !== 2) this.addProp(x, z, kind ? 0.7 * scale : 0.35, y, y + (kind ? 1.1 : treeHeight) * scale) // houses stand behind walls
    }
    const treeMat = ps1Material({ map: treeMap, side: THREE.DoubleSide })
    const rockMat = ps1Material({ vertexColors: true })
    for (const { tree, rock, house } of chunks.values()) {
      if (tree.length) {
        const pos: number[] = [], uv: number[] = [], index: number[] = [], nor: number[] = []
        for (const [x, y, z, scale, seed] of tree) {
          const h = treeHeight * scale, w = h * 0.45, a = seed % Math.PI
          for (const ang of [a, a + Math.PI / 2]) {
            const dx = (Math.cos(ang) * w) / 2, dz = (Math.sin(ang) * w) / 2, o = pos.length / 3
            pos.push(x - dx, y, z - dz, x + dx, y, z + dz, x + dx, y + h, z + dz, x - dx, y + h, z - dz)
            uv.push(0, 0, 1, 0, 1, 1, 0, 1)
            nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0) // light cards evenly
            index.push(o, o + 1, o + 2, o, o + 2, o + 3)
          }
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
        g.setIndex(index)
        this.group.add(new THREE.Mesh(g, treeMat))
      }
      if (rock.length || house.length) {
        const pos: number[] = [], col: number[] = []
        for (const [x, y, z, scale, seed] of rock) {
          const r = 0.8 * scale, top: V = [x, y + 1.1 * scale, z], bottom: V = [x, y, z]
          const ring = [0, 1, 2, 3].map((k): V => {
            const a = seed + (k * Math.PI) / 2
            return [x + Math.cos(a) * r, y + 0.4 * scale, z + Math.sin(a) * r]
          })
          for (let k = 0; k < 4; k++) {
            const a = ring[k], b = ring[(k + 1) % 4]
            pos.push(...top, ...b, ...a, ...bottom, ...a, ...b)
            const shade = 0.5 + 0.08 * ((k + Math.floor(seed)) % 3)
            for (let v = 0; v < 6; v++) col.push(shade, shade * 0.97, shade * 0.92)
          }
        }
        // Box with a pitched roof, ridge along the road (design.md §13 mood: ochre, pink, terracotta).
        const o: Out = { pos, col }
        for (const [x, y, z, size, seed, fx, fz] of house) {
          const w = 3 * size, d = 2.5 * size, h = 4.5 * size
          const at = (u: number, v: number, up: number): V => [x + fx * u - fz * v, y + up, z + fz * u + fx * v]
          const centre: V = [x, y + h / 2, z]
          const wall: V = Math.floor(seed) % 2 ? [0.86, 0.68, 0.45] : [0.9, 0.62, 0.55], tile: V = [0.72, 0.3, 0.18]
          const base = [at(-w, -d, 0), at(w, -d, 0), at(w, d, 0), at(-w, d, 0)], top = base.map(([px, py, pz]): V => [px, py + h, pz])
          const ridge = [at(-w, 0, h + 2 * size), at(w, 0, h + 2 * size)]
          for (let k = 0; k < 4; k++) quad(o, base[k], base[(k + 1) % 4], top[(k + 1) % 4], top[k], wall, centre)
          quad(o, top[0], top[1], ridge[1], ridge[0], tile, centre)
          quad(o, top[3], top[2], ridge[1], ridge[0], tile, centre)
          tri(o, top[0], top[3], ridge[0], wall, centre)
          tri(o, top[1], top[2], ridge[1], wall, centre)
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
        g.computeVertexNormals()
        this.group.add(new THREE.Mesh(g, rockMat))
      }
    }
  }

  surface(i: number, lateral: number): Surface {
    if (Math.abs(lateral) < this.half[i] + 0.5) return SURFACES[this.surf[i]]
    return this.onLake(i, lateral) ? SURFACES.ice : this.off
  }

  private onLake(i: number, lateral: number) {
    return this.lake[i] === Math.sign(lateral) && Math.abs(lateral) > this.half[i] + LAKE.shore
  }

  locate(x: number, z: number, hint: number): Location {
    const n = this.pts.length
    let idx = hint, best = Infinity
    for (let i = Math.max(0, hint - 10); i <= Math.min(n - 1, hint + 10); i++) {
      const q = this.pts[i], d = (x - q.x) ** 2 + (z - q.z) ** 2
      if (d < best) { best = d; idx = i }
    }
    const q = this.pts[idx], f = this.fwd[idx]
    const dx = x - q.x, dz = z - q.z
    const along = dx * f.x + dz * f.z
    const lateral = -dx * f.z + dz * f.x
    const road = q.y + along * this.slope[idx]
    const ground = Math.abs(lateral) < this.half[idx] ? road : this.onLake(idx, lateral) ? q.y + LAKE.level : this.groundAt(x, z)
    return { idx, lateral, y: Number.isNaN(ground) ? road : ground, s: idx * STEP + along }
  }

  // What a circle of radius r at x, z (car body at height y) touches: road-edge walls, the road ends,
  // trees, rocks and bridge piers (D76); props only at their own height, so a bridge clears them.
  contacts(x: number, z: number, y: number, r: number, hint: number): Contact[] {
    const out: Contact[] = []
    const { idx, lateral, s } = this.locate(x, z, hint)
    const f = this.fwd[idx]
    for (const [side, edge] of [[1, this.edgeR], [-1, this.edgeL]] as const) {
      const kind = KINDS[edge[idx] - 1]
      if (!kind) continue
      const { gap, bounce, friction } = EDGES[kind], lim = this.half[idx] + gap, l = side * lateral
      // Only from the road side: a car that got behind an edge is not pulled through it.
      if (l + r > lim && l < lim + 0.5) out.push({ nx: side * f.z, nz: -side * f.x, depth: l + r - lim, bounce, friction })
    }
    const end = (this.pts.length - 1) * STEP
    if (s < r) out.push({ nx: f.x, nz: f.z, depth: r - s, bounce: 0.2, friction: 0.5 })
    if (s > end - r) out.push({ nx: -f.x, nz: -f.z, depth: s - end + r, bounce: 0.2, friction: 0.5 })
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL)
    for (let a = cx - 1; a <= cx + 1; a++)
      for (let b = cz - 1; b <= cz + 1; b++)
        for (const q of this.props.get(`${a},${b}`) ?? []) {
          if (y < q.y0 - 1 || y > q.y1) continue
          const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz)
          if (d < r + q.r && d > 1e-6) out.push({ nx: dx / d, nz: dz / d, depth: r + q.r - d, bounce: 0.3, friction: 0.3 })
        }
    return out
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.Material
        o.geometry.dispose()
        m.dispose()
      }
    })
  }
}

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


function geometry(pos: number[], uv: number[], index: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
