import * as THREE from 'three'
import type { LookMaps } from './look'
import { ps1Material, textures } from './ps1'
import { type Country, type EdgeType, RoadIndex, RUNOFF, type Stage, STEP, type Surface, SURFACES, type SurfaceId, sampleRoad } from './stage/road'

// A stage built from its data file (D18): road, terrain around it, walls and props, plus the
// queries the car needs (where am I, what am I on, what am I touching).

const CHUNK = 25 // road samples per mesh chunk, so frustum culling works
const LANES = [-1, -0.33, 0.33, 1] // road columns as a share of the half width
const CELL = 8 // terrain grid, m
const TILE = 16 // terrain cells per mesh tile
const REACH = 150 // terrain reaches this far from the road, m; the ground always rises away from it, so its edge is a hill crest
const FLAT = 14 // terrain is flat this far from the road centre, then slopes
const DROP = { flat: 5, slope: -0.7, depth: 28 } // behind a rail the ground falls away to a valley floor (design.md §4, France)
const PART = 50 // samples: road parts further apart than this along the road blend their ground instead of meeting at a cliff
const BLEND = 60 // m: how close the other road part must be to blend with it
const VERGE = 1.5 // m of ground-textured shoulder from the road edge down to the terrain
const CLIMB = 0.5 // m: a rock cut face rising more than this above the car stops it (D117)
const GAP = 15 // m: shorter breaks between edge runs of one kind are closed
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
type Edge = EdgeType | 'tunnel' | 'tape'
const KINDS: Edge[] = ['wall', 'bank', 'rail', 'tunnel', 'tape']
// harm: share of impact damage (D43): snowbanks and tape are forgiving, walls are not.
// back: hard edges are solid from behind too, this thick, with a post at each end (D115).
const EDGES: Record<Edge, { gap: number; bounce: number; friction: number; harm: number; back?: number; profile: number[][]; map: THREE.Texture }> = {
  wall: { gap: 0.5, bounce: 0.2, friction: 0.5, harm: 1, back: 0.4, profile: [[0, -0.15], [0, 1.1], [0.4, 1.1]], map: textures.stone },
  bank: { gap: 0.4, bounce: 0.05, friction: 0.15, harm: 0.3, profile: [[-0.4, -0.1], [0.3, 0.9], [1.3, 1.1], [2.6, 0.2]], map: textures.snow },
  rail: { gap: 0.6, bounce: 0.3, friction: 0.25, harm: 0.8, back: 0.1, profile: [[0, 0.2], [0, 0.75], [0.1, 0.75]], map: textures.metal },
  tunnel: { gap: 0.5, bounce: 0.2, friction: 0.5, harm: 1, back: 0.5, profile: [], map: textures.stone },
  // Spectator tape: well off the road, soft, and it holds the car back from the crowd behind it.
  tape: { gap: 4, bounce: 0.05, friction: 0.6, harm: 0.1, profile: [[0, 0.8], [0, 1.05]], map: textures.tape },
}
const PERSON = { h: 1.75, w: 0.8, spacing: 0.9, row: 1.1 } // spectator card size and spacing, m
// Tunnel cross-section from the left road edge round to the right one: [side, metres beyond the road edge, height].
const TUBE = [[-1, 0, -0.02], [-1, 0.5, -0.15], [-1, 0.5, 4.2], [0, 0, 5.6], [1, 0.5, 4.2], [1, 0.5, -0.15], [1, 0, -0.02]]

const cell = (a: number, b: number) => a * 100003 + b // grid cell key without building strings

export type Location = { idx: number; lateral: number; y: number; s: number }
export type Contact = { nx: number; nz: number; depth: number; bounce: number; friction: number; harm: number }
// Something moving on the road (road hazards, design.md §8): a round solid the stage session moves.
export type Obstacle = { x: number; z: number; y: number; r: number; harm: number }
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
  private crowd: { phase: number[]; uv?: THREE.BufferAttribute; rows: number } = { phase: [], rows: 1 }
  private crowdZones: { a: number; b: number; side: number; near: number }[] = [] // s range, side, m behind the road edge
  private props = new Map<number, Prop[]>() // by grid cell, key cell(x, z)
  private surf: SurfaceId[] // road surface per sample, with patches
  private lake: Int8Array // side of a lake edge set piece per sample (-1 left, 1 right, 0 none)
  private off: Surface
  private grid = { x0: 0, z0: 0, w: 0, h: 0, y: new Float32Array(0) }
  obstacles: Obstacle[] = []

  constructor(readonly stage: Stage, country: Country, private maps: LookMaps = {}) {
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
    for (const edge of [this.edgeL, this.edgeR]) closeGaps(edge)
    // Bridges get rails and tunnels their walls on both sides; the terrain ignores the deck and the
    // tunnel inside, so it follows the other road there (D80).
    for (const [s, a, b] of stage.structures) {
      span(a, b, (i) => (this.edgeL[i] = this.edgeR[i] = KINDS.indexOf(s === 'bridge' ? 'rail' : 'tunnel') + 1))
      span(s === 'tunnel' ? a + 10 : a, s === 'tunnel' ? b - 10 : b, (i) => (this.skip[i] = 1))
    }
    this.tapes()
    // Hard edges end in a solid post, so a car coming off the road cannot slip in where one starts or ends.
    for (const [side, edge] of [[-1, this.edgeL], [1, this.edgeR]] as const)
      for (let i = 0; i < n; i++) {
        const kind = KINDS[edge[i] - 1], back = kind && EDGES[kind].back
        if (back === undefined || (edge[i - 1] === edge[i] && edge[i + 1] === edge[i])) continue
        const [x, z] = this.at(i, side * (this.half[i] + EDGES[kind].gap + back / 2)), y = this.pts[i].y
        this.addProp(x, z, 0.3, y - 0.15, y + Math.max(1, ...EDGES[kind].profile.map(([, h]) => h)))
      }
    this.surf = this.pts.map(() => country.surface)
    for (const [a, b, id] of stage.patches) span(a, b, (i) => (this.surf[i] = id))
    this.lake = new Int8Array(n)
    for (const [kind, a, b, side] of stage.pieces) if (kind === 'lake') span(a, b, (i) => (this.lake[i] = side))

    this.terrain(maps.ground ?? MAPS[country.offroad])
    // Road in chunks of one surface each, so patches get their own texture, each with its shoulders.
    const mats = new Map<SurfaceId, THREE.Material>(), vergeMat = ps1Material({ map: maps.verge ?? maps.ground ?? MAPS[country.offroad] })
    for (let from = 0; from < n - 1; ) {
      let to = from + 1
      while (to < n - 1 && to - from < CHUNK && this.surf[to] === this.surf[from]) to++
      const id = this.surf[from]
      const patch = id === 'snow' || id === 'ice' ? maps[id] : undefined
      if (!mats.has(id)) mats.set(id, ps1Material({ map: (id === country.surface && maps.road) || patch || MAPS[id] }))
      this.group.add(new THREE.Mesh(this.strip(to, from), mats.get(id)))
      from = to
    }
    // Shoulders in longer pieces: they are cheap, and fewer meshes keep the draw calls down.
    for (let from = 0; from < n - 1; from += 4 * CHUNK) this.group.add(new THREE.Mesh(this.verge(Math.min(n - 1, from + 4 * CHUNK), from), vergeMat))
    this.walls()
    this.lakes()
    this.bridges(new RoadIndex(road))
    this.tunnels()
    this.roadside(maps.tree ?? TREES[country.trees.map], country.trees.height, maps.tree2, country.look?.tree2Height)
    this.spectators(maps.people ?? textures.people)
  }

  // Where a crowd stands on an open side, run tape in front of it (behind walls and snowbanks the
  // edge does the job; on bridges, in tunnels and above rail drops there are no crowds).
  private crowdSpot(s: number, side: number) {
    const i = Math.min(this.pts.length - 1, Math.max(0, Math.round(s / STEP)))
    const kind = KINDS[(side < 0 ? this.edgeL : this.edgeR)[i] - 1]
    return { i, kind, ok: !this.skip[i] && kind !== 'rail' && kind !== 'tunnel' }
  }

  private tapes() {
    const n = this.pts.length, tape = KINDS.indexOf('tape') + 1
    for (const [s, side, people] of this.stage.crowds) {
      const { ok, kind } = this.crowdSpot(s, side)
      if (!ok || kind) continue
      const reach = (people * PERSON.spacing) / 2 + 5, edge = side < 0 ? this.edgeL : this.edgeR
      for (let i = Math.max(0, Math.round((s - reach) / STEP)); i <= Math.min(n - 1, Math.round((s + reach) / STEP)); i++) if (!edge[i]) edge[i] = tape
    }
  }

  // Spectators: camera-facing cards in one or two rows, behind the tape, wall or snowbank. The sheet
  // has one 16 × 32 px cell per person; a second row of cells is the same people waving, and
  // animate() flips each person between the rows at their own rhythm.
  private spectators(map: THREE.Texture) {
    const pos: number[] = [], corner: number[] = [], uv: number[] = [], nor: number[] = [], index: number[] = []
    const { width, height } = map.image as { width: number; height: number }
    const variants = Math.max(1, Math.round(width / 16)), rows = Math.max(1, Math.round(height / 32))
    for (const [s, side, people] of this.stage.crowds) {
      const spot = this.crowdSpot(s, side)
      if (!spot.ok) continue
      const behind = spot.kind && spot.kind !== 'tape' ? EDGES[spot.kind].gap + (spot.kind === 'bank' ? 3 : 1.2) : EDGES.tape.gap + 1.2
      this.crowdZones.push({ a: s - (people * PERSON.spacing) / 2, b: s + (people * PERSON.spacing) / 2, side, near: behind })
      for (let k = 0; k < people; k++) {
        const hash = Math.abs(Math.sin(s * 12.9898 + k * 78.233) * 43758.5453) % 1
        const i = Math.min(this.pts.length - 1, Math.max(0, Math.round((s + (k - people / 2) * PERSON.spacing) / STEP)))
        const [x, z] = this.at(i, side * (this.half[i] + behind + (k % 2) * PERSON.row + hash * 0.4))
        const g = this.groundAt(x, z), y = Number.isNaN(g) ? this.pts[i].y : g
        const v = Math.floor(hash * variants), h = PERSON.h * (0.92 + 0.16 * hash), o = pos.length / 3
        for (const [cx, cy] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
          pos.push(x, y, z)
          corner.push(cx * PERSON.w * (h / PERSON.h), cy * h)
          uv.push((v + cx + 0.5) / variants, 1 - (1 - cy) / rows) // top row: watching
          nor.push(0, 1, 0)
        }
        index.push(o, o + 1, o + 2, o, o + 2, o + 3)
        this.crowd.phase.push(hash * 10)
      }
    }
    if (!index.length) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setIndex(index)
    const mesh = new THREE.Mesh(g, ps1Material({ map, sprite: true, side: THREE.DoubleSide }))
    mesh.frustumCulled = false // the cards grow from their anchors in view space
    this.group.add(mesh)
    if (rows > 1) Object.assign(this.crowd, { uv: g.attributes.uv as THREE.BufferAttribute, rows })
  }

  // A car centred at s, lateral is in among the spectators (with its body's reach around the centre).
  inCrowd(idx: number, s: number, lateral: number) {
    return this.crowdZones.some((c) => {
      const l = c.side * lateral - this.half[idx] - c.near
      return s > c.a - 2 && s < c.b + 2 && l > -1 && l < PERSON.row + 1.4
    })
  }

  // Wave: each spectator is in the waving row for a moment now and then (cheap: a few hundred UVs).
  animate(t: number) {
    const { uv, rows, phase } = this.crowd
    if (!uv) return
    phase.forEach((p, k) => {
      const wave = Math.sin(t * 6 + p) > 0.3 && Math.sin(t * 0.7 + p * 3) > -0.2
      for (let c = 0; c < 4; c++) uv.setY(k * 4 + c, 1 - ((c < 2 ? 1 : 0) + (wave ? 1 : 0)) / rows)
    })
    uv.needsUpdate = true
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

  // Shoulders: from the road edge down to the terrain, so the road does not sit on a visible lip.
  // Left out on bridge decks and in tunnels.
  private verge(to: number, from: number) {
    const pos: number[] = [], uv: number[] = [], index: number[] = []
    for (const side of [-1, 1]) {
      for (let i = from; i <= to; i++) {
        for (const off of [0, VERGE]) {
          const [x, z] = this.at(i, side * (this.half[i] + off)), g = this.groundAt(x, z), y = this.pts[i].y
          pos.push(x, off && !Number.isNaN(g) ? Math.min(g, y - 0.05) : y - 0.01, z)
          uv.push(side * off * 0.5, (i * STEP) / 8)
        }
        const o = pos.length / 3 - 2
        if (i > from && !this.skip[i] && !this.skip[i - 1]) index.push(o - 2, o, o - 1, o, o + 1, o - 1)
      }
    }
    return geometry(pos, uv, index)
  }

  // Height grid around the road. Each vertex is flat near its nearest road sample and rises away
  // from it; where another part of the road (a switchback leg) is also near, the two heights blend
  // across the gap instead of meeting at a cliff.
  private terrain(map: THREE.Texture) {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const p of this.pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z)
    }
    const x0 = minX - REACH - CELL, z0 = minZ - REACH - CELL
    const w = Math.ceil((maxX - x0 + REACH + CELL) / CELL) + 1, h = Math.ceil((maxZ - z0 + REACH + CELL) / CELL) + 1
    const best = new Float32Array(w * h).fill(Infinity), near = new Int32Array(w * h)
    const best2 = new Float32Array(w * h).fill(Infinity), near2 = new Int32Array(w * h) // nearest on another road part
    const r = Math.ceil(REACH / CELL)
    this.pts.forEach((p, i) => {
      if (this.skip[i]) return
      const gx = Math.round((p.x - x0) / CELL), gz = Math.round((p.z - z0) / CELL)
      for (let a = gx - r; a <= gx + r; a++)
        for (let b = gz - r; b <= gz + r; b++) {
          if (a < 0 || b < 0 || a >= w || b >= h) continue
          const k = b * w + a, d2 = (x0 + a * CELL - p.x) ** 2 + (z0 + b * CELL - p.z) ** 2
          const other = Math.abs(i - near[k]) > PART
          if (d2 < best[k]) {
            if (other) { best2[k] = best[k]; near2[k] = near[k] }
            best[k] = d2
            near[k] = i
          } else if (other && d2 < best2[k]) { best2[k] = d2; near2[k] = i }
        }
    })
    const rise = (x: number, z: number) => 0.35 + 0.25 * Math.sin(x * 0.011 + 1.7) * Math.sin(z * 0.013 + 2)
    // In a dip the ground sinks by the dip's depth over a cell, so a straight cell cannot poke through the road.
    const n = this.pts.length, sag = this.pts.map((p, i) => Math.max(0, (this.pts[Math.max(0, i - 4)].y + this.pts[Math.min(n - 1, i + 4)].y) / 2 - p.y))
    const y = new Float32Array(w * h).fill(NaN)
    for (let b = 0; b < h; b++)
      for (let a = 0; a < w; a++) {
        const k = b * w + a
        if (best[k] > REACH * REACH) continue
        const x = x0 + a * CELL, z = z0 + b * CELL, p = this.pts[near[k]], f = this.fwd[near[k]], d = Math.sqrt(best[k])
        const side = -(x - p.x) * f.z + (z - p.z) * f.x < 0 ? -1 : 1
        const drop = KINDS[(side < 0 ? this.edgeL : this.edgeR)[near[k]] - 1] === 'rail'
        // Under a lake the ground sinks below the ice so only the ice shows.
        if (this.lake[near[k]] === side && d > this.half[near[k]] + LAKE.shore) y[k] = p.y - 1.5
        else if (drop) y[k] = p.y - 0.15 - Math.min(DROP.depth, Math.max(0, d - DROP.flat) * -DROP.slope)
        else {
          // Floor height slides from this road part's to the other's across the gap between them,
          // fading out when the other part is BLEND m or more away. Within FLAT of a road the floor is
          // that road's, so no terrain cell over the road ever rises; legs closer than that meet at a
          // steep cut, which is drawn as rock.
          const d2 = Math.sqrt(best2[k]), e1 = Math.max(0, d - FLAT), e2 = Math.max(0, d2 - FLAT)
          const t = d2 < BLEND ? (e1 / (e1 + e2 || 1)) * Math.min(1, (BLEND - d2) / 20) : 0
          const floor = (i: number) => this.pts[i].y - 0.2 - 0.5 * sag[i]
          y[k] = floor(near[k]) * (1 - t) + (t ? floor(near2[k]) * t : 0) + Math.max(0, d - FLAT) * rise(x, z)
        }
      }
    // Last, press the ground beside the road just below the road surface right next to it (the
    // road height at the vertex's own point along the road, so a slope or crest does not drag it
    // down), and below every leg it is beside (hairpin insides), so grass never shows through.
    const reach = Math.ceil((8 + CELL) / CELL)
    this.pts.forEach((p, i) => {
      if (this.skip[i]) return
      const f = this.fwd[i], gx = Math.round((p.x - x0) / CELL), gz = Math.round((p.z - z0) / CELL)
      for (let a = gx - reach; a <= gx + reach; a++)
        for (let b = gz - reach; b <= gz + reach; b++) {
          if (a < 0 || b < 0 || a >= w || b >= h) continue
          const dx = x0 + a * CELL - p.x, dz = z0 + b * CELL - p.z, along = dx * f.x + dz * f.z, across = -dx * f.z + dz * f.x
          if (Math.abs(along) > STEP / 2 + 0.01 || Math.abs(across) > this.half[i] + CELL) continue
          const k = b * w + a
          y[k] = Math.min(y[k], p.y + along * this.slope[i] - 0.2 - 1.2 * sag[i])
        }
    })
    this.grid = { x0, z0, w, h, y }

    // Fake ambient occlusion in the vertex colours: darker shoulders, wall bases and ground under
    // trees, rocks and houses, which also breaks up the texture repeat.
    const ao = new Float32Array(w * h).fill(1)
    for (let k = 0; k < w * h; k++) {
      if (!(best[k] < REACH * REACH)) continue
      const i = near[k], p = this.pts[i], f = this.fwd[i], d = Math.sqrt(best[k])
      const side = -(x0 + (k % w) * CELL - p.x) * f.z + (z0 + Math.floor(k / w) * CELL - p.z) * f.x < 0 ? -1 : 1
      const edge = KINDS[(side < 0 ? this.edgeL : this.edgeR)[i] - 1]
      if (edge && edge !== 'tunnel' && edge !== 'tape' && d < this.half[i] + EDGES[edge].gap + 3) ao[k] = 0.72
      else if (d < this.half[i] + 3) ao[k] = 0.85
    }
    for (const [s, lat, kind] of this.stage.props) {
      const [x, z] = this.at(Math.min(this.pts.length - 1, Math.round(s / STEP)), lat), reach = kind === 2 ? 6 : 3.5
      for (let a = Math.floor((x - reach - x0) / CELL); a <= Math.ceil((x + reach - x0) / CELL); a++)
        for (let b = Math.floor((z - reach - z0) / CELL); b <= Math.ceil((z + reach - z0) / CELL); b++)
          if (a >= 0 && b >= 0 && a < w && b < h && (x0 + a * CELL - x) ** 2 + (z0 + b * CELL - z) ** 2 < reach * reach) ao[b * w + a] *= 0.78
    }

    const mats = [ps1Material({ map, vertexColors: true }), ps1Material({ map: this.maps.rock ?? textures.rock, vertexColors: true })]
    for (let ta = 0; ta < w - 1; ta += TILE)
      for (let tb = 0; tb < h - 1; tb += TILE) {
        const pos: number[] = [], uv: number[] = [], col: number[] = [], index: number[] = [], ids = new Map<number, number>()
        const vert = (a: number, b: number) => {
          const k = b * w + a
          let v = ids.get(k)
          if (v === undefined) {
            ids.set(k, (v = pos.length / 3))
            pos.push(x0 + a * CELL, y[k], z0 + b * CELL)
            uv.push(a, b)
            col.push(ao[k], ao[k], ao[k])
          }
          return v
        }
        const steep: number[] = []
        for (let a = ta; a < Math.min(ta + TILE, w - 1); a++)
          for (let b = tb; b < Math.min(tb + TILE, h - 1); b++) {
            const k = b * w + a, ys = [k, k + 1, k + w, k + w + 1].map((q) => y[q])
            if (ys.some(Number.isNaN)) continue
            // Split along the 10–01 diagonal; groundAt() follows the same split. Cuts steeper than 1:1 are rock.
            const cell = [vert(a, b), vert(a, b + 1), vert(a + 1, b), vert(a + 1, b), vert(a, b + 1), vert(a + 1, b + 1)]
            if (Math.max(...ys) - Math.min(...ys) > CELL) steep.push(...cell)
            else index.push(...cell)
          }
        if (!index.length && !steep.length) continue
        const g = geometry(pos, uv, [...index, ...steep])
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
        g.addGroup(0, index.length, 0)
        g.addGroup(index.length, steep.length, 1)
        this.group.add(new THREE.Mesh(g, mats))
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

  // Rock cut at x, z (a terrain cell steeper than 1:1, drawn as rock): its height and uphill slope.
  private cut(x: number, z: number) {
    const g = this.grid, fx = (x - g.x0) / CELL, fz = (z - g.z0) / CELL, a = Math.floor(fx), b = Math.floor(fz)
    if (a < 0 || b < 0 || a >= g.w - 1 || b >= g.h - 1) return
    const k = b * g.w + a, y00 = g.y[k], y10 = g.y[k + 1], y01 = g.y[k + g.w], y11 = g.y[k + g.w + 1]
    if (!(Math.max(y00, y10, y01, y11) - Math.min(y00, y10, y01, y11) > CELL)) return // also NaN: no terrain
    const lower = fx - a + fz - b <= 1 // the same triangle split as groundAt()
    return { y: this.groundAt(x, z), gx: (lower ? y10 - y00 : y11 - y01) / CELL, gz: (lower ? y01 - y00 : y11 - y10) / CELL }
  }

  // Each edge kind's cross-section swept along its runs, split into chunks for culling.
  private walls() {
    const n = this.pts.length, mats = new Map<Edge, THREE.Material>(), posts = out()
    for (const [side, edge] of [[-1, this.edgeL], [1, this.edgeR]] as const)
      for (let i = 0; i < n; ) {
        const kind = KINDS[edge[i] - 1]
        if (!kind || !EDGES[kind].profile.length) { i++; continue }
        let e = i
        while (e + 1 < n && edge[e + 1] === edge[i] && e - i < CHUNK) e++
        const { gap, profile, map } = EDGES[kind], rows = profile.length
        const vs = profile.map((_, k) => profile.slice(1, k + 1).reduce((v, q, m) => v + Math.hypot(q[0] - profile[m][0], q[1] - profile[m][1]), 0))
        const look = kind === 'wall' ? this.maps.wall : kind === 'bank' ? this.maps.bank : undefined
        if (!mats.has(kind)) mats.set(kind, ps1Material({ map: look ?? map, side: THREE.DoubleSide }))
        const mat = mats.get(kind)
        if (e > i) {
          const pos: number[] = [], uv: number[] = [], index: number[] = []
          for (let j = i; j <= e; j++) {
            profile.forEach(([o, h], k) => {
              const [x, z] = this.at(j, side * (this.half[j] + gap + o))
              pos.push(x, this.pts[j].y + h, z)
              uv.push((j * STEP) / 3, vs[k] / 3)
            })
            if (j > i) {
              const a = (j - i - 1) * rows, b = a + rows
              for (let k = 0; k < rows - 1; k++) index.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1)
            }
          }
          this.group.add(new THREE.Mesh(geometry(pos, uv, index), mat))
          // Tape hangs from thin posts every 4 m.
          if (kind === 'tape')
            for (let j = i; j <= e; j += 2) {
              const f = this.fwd[j], lat = side * (this.half[j] + gap), [x, z] = this.at(j, lat), y = this.pts[j].y
              const a: V = [x - f.x * 0.05, y - 0.25, z - f.z * 0.05], b: V = [x + f.x * 0.05, y - 0.25, z + f.z * 0.05]
              quad(posts, a, b, [b[0], y + 1.1, b[2]], [a[0], y + 1.1, a[2]], [0.3, 0.3, 0.32], [x - f.z * side, y, z + f.x * side])
            }
        }
        i = e > i && edge[e + 1] === edge[e] ? e : e + 1 // a run cut for culling continues from its last sample
      }
    if (posts.pos.length) this.group.add(solid([posts], [ps1Material({ vertexColors: true, side: THREE.DoubleSide })]))
  }

  // Bridge decks (D80): a slab under the road, and square piers every 16 m down to the ground below,
  // left out where they would stand on the road underneath. Piers are solid.
  private bridges(index: RoadIndex) {
    const o = out(), grey: V = [0.56, 0.55, 0.53]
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
    if (o.pos.length) this.group.add(solid([o], [ps1Material({ vertexColors: true })]))
  }

  // Tunnel tubes (D80): walls and a peaked roof over the road; the hillside lies over them.
  private tunnels() {
    const mat = ps1Material({ map: this.maps.wall ?? textures.stone, side: THREE.DoubleSide })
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
      // A portal face round each mouth, so the tube reads as cut into the hillside.
      for (const j of [i0, i1]) {
        const w = this.half[j] + 0.5, W = w + 4, y0 = -1, P = (lat: number, h: number) => {
          const [x, z] = this.at(j, lat)
          return [x, this.pts[j].y + h, z]
        }
        const quads = [[-W, -w, y0, 8], [w, W, y0, 8], [-w, w, 5.6, 8]]
        const fp: number[] = [], fu: number[] = [], fi: number[] = []
        for (const [l0, l1, h0, h1] of quads) {
          const o = fp.length / 3
          fp.push(...P(l0, h0), ...P(l1, h0), ...P(l1, h1), ...P(l0, h1))
          fu.push(l0 / 2, h0 / 2, l1 / 2, h0 / 2, l1 / 2, h1 / 2, l0 / 2, h1 / 2)
          fi.push(o, o + 1, o + 2, o, o + 2, o + 3)
        }
        // The two triangles between the wall tops (4.2 m) and the roof peak (5.6 m).
        const o = fp.length / 3
        fp.push(...P(-w, 4.2), ...P(0, 5.6), ...P(-w, 5.6), ...P(w, 4.2), ...P(w, 5.6), ...P(0, 5.6))
        fu.push(0, 2.1, w / 2, 2.8, 0, 2.8, w, 2.1, w, 2.8, w / 2, 2.8)
        fi.push(o, o + 1, o + 2, o + 3, o + 4, o + 5)
        this.group.add(new THREE.Mesh(geometry(fp, fu, fi), mat))
      }
    }
  }

  // Lowest of `y` and the ground (sunk 0.2 m) under the given points, so nothing floats on a slope.
  private lowest(y: number, points: [number, number][]) {
    return Math.min(y, ...points.map(([x, z]) => this.groundAt(x, z) - 0.2).filter((g) => !Number.isNaN(g)))
  }

  private addProp(x: number, z: number, r: number, y0: number, y1: number) {
    const key = cell(Math.floor(x / CELL), Math.floor(z / CELL))
    if (!this.props.has(key)) this.props.set(key, [])
    this.props.get(key)!.push({ x, z, r, y0, y1 })
  }

  // Flat ice beside the road along a lake edge set piece, out from a short shore.
  private lakes() {
    const n = this.pts.length, mat = ps1Material({ map: this.maps.ice ?? textures.ice })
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
      i = e > i && this.lake[e + 1] === side ? e : e + 1
    }
  }

  // Trees (two crossed cards) and rocks (rough octahedra), both solid, and village houses, merged
  // per road chunk. A second tree card, when the country has one, takes 40% of the trees at its own height.
  private roadside(treeMap: THREE.Texture, treeHeight: number, tree2?: THREE.Texture, tree2Height = 0.6) {
    const chunks = new Map<number, { tree: number[][]; rock: number[][]; house: number[][] }>()
    for (const [s, lat, kind, scale] of this.stage.props) {
      const i = Math.min(this.pts.length - 1, Math.round(s / STEP))
      const [x, z] = this.at(i, lat)
      const g = this.groundAt(x, z)
      const y = (Number.isNaN(g) ? this.pts[i].y : g) - 0.2
      const c = Math.floor(i / (2 * CHUNK)) // props in 100 m pieces: fewer draw calls, still culled
      if (!chunks.has(c)) chunks.set(c, { tree: [], rock: [], house: [] })
      const what = (['tree', 'rock', 'house', 'tree', 'rock'] as const)[kind]
      chunks.get(c)![what].push([x, y, z, scale, s * 12.9898 + lat * 78.233, this.fwd[i].x, this.fwd[i].z])
      // A house (half 3 × 2.5 m at size 1, 4.5 m to the eaves) is two circles along its ridge (D117).
      if (what === 'house') for (const u of [-0.5, 0.5]) this.addProp(x + this.fwd[i].x * u * scale, z + this.fwd[i].z * u * scale, 2.5 * scale, y, y + 4.5 * scale)
      else this.addProp(x, z, what === 'rock' ? 0.7 * scale : 0.35, y, y + (what === 'rock' ? 1.1 : treeHeight) * scale)
    }
    const cards = [treeMap, tree2].filter((t) => t !== undefined).map((map, v) => ({
      mat: ps1Material({ map, side: THREE.DoubleSide }),
      aspect: ((map.image as { width: number }).width / (map.image as { height: number }).height) * 0.9,
      height: v ? tree2Height : 1,
    }))
    const rockMat = ps1Material({ map: this.maps.rock ?? textures.white, vertexColors: true })
    const houseMats = [ps1Material({ map: this.maps.house ?? textures.white, vertexColors: true }), ps1Material({ map: this.maps.roof ?? textures.white, vertexColors: true })]
    for (const { tree, rock, house } of chunks.values()) {
      for (const [v, card] of cards.entries()) {
        const mine = tree.filter(([, , , , seed]) => (cards.length > 1 && Math.abs(seed * 7.13) % 1 < 0.4 ? 1 : 0) === v)
        if (!mine.length) continue
        const pos: number[] = [], uv: number[] = [], index: number[] = [], nor: number[] = []
        for (const [x, y, z, scale, seed] of mine) {
          const h = treeHeight * scale * card.height, w = h * card.aspect, a = seed % Math.PI
          for (const ang of [a, a + Math.PI / 2]) {
            const dx = (Math.cos(ang) * w) / 2, dz = (Math.sin(ang) * w) / 2, o = pos.length / 3
            const yb = this.lowest(y, [[x - dx, z - dz], [x + dx, z + dz]]) // on a slope, stand on the lower end
            pos.push(x - dx, yb, z - dz, x + dx, yb, z + dz, x + dx, yb + h, z + dz, x - dx, yb + h, z - dz)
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
        this.group.add(new THREE.Mesh(g, card.mat))
      }
      if (rock.length) {
        const o = out()
        for (const [x, y, z, scale, seed] of rock) {
          const r = 0.8 * scale, top: V = [x, y + 1.1 * scale, z], bottom: V = [x, y, z], centre: V = [x, y + 0.4 * scale, z]
          const ring = [0, 1, 2, 3].map((k): V => {
            const a = seed + (k * Math.PI) / 2
            return [x + Math.cos(a) * r, y + 0.4 * scale, z + Math.sin(a) * r]
          })
          for (let k = 0; k < 4; k++) {
            const a = ring[k], b = ring[(k + 1) % 4], shade = 0.85 + 0.1 * ((k + Math.floor(seed)) % 3)
            tri(o, top, b, a, [shade, shade, shade], centre, [[0.5, 1], [(k + 1) / 4, 0.4], [k / 4, 0.4]])
            tri(o, bottom, a, b, [shade * 0.8, shade * 0.8, shade * 0.8], centre, [[0.5, 0], [k / 4, 0.4], [(k + 1) / 4, 0.4]])
          }
        }
        this.group.add(solid([o], [rockMat]))
      }
      if (house.length) {
        // Box with a pitched roof, ridge along the road. Plaster and roof textures repeat every 4 m;
        // without them the colours carry the look (design.md §13: ochre, pink, terracotta).
        const walls = out(), roof = out(), m = 0.25
        for (const [x, y, z, size, seed, fx, fz] of house) {
          const w = 3 * size, d = 2.5 * size, h = 4.5 * size, rise = 2 * size
          const foot = (u: number, v: number): [number, number] => [x + fx * u - fz * v, z + fz * u + fx * v]
          const low = this.lowest(y, [foot(-w, -d), foot(w, -d), foot(w, d), foot(-w, d)])
          const at = (u: number, v: number, up: number): V => [x + fx * u - fz * v, low + up, z + fz * u + fx * v]
          const centre: V = [x, low + h / 2, z]
          const tint: V = this.maps.house ? (Math.floor(seed) % 2 ? [1, 1, 1] : [1, 0.9, 0.86]) : Math.floor(seed) % 2 ? [0.86, 0.68, 0.45] : [0.9, 0.62, 0.55]
          const tile: V = this.maps.roof ? [1, 1, 1] : [0.72, 0.3, 0.18]
          const base = [at(-w, -d, 0), at(w, -d, 0), at(w, d, 0), at(-w, d, 0)], top = base.map(([px, py, pz]): V => [px, py + h, pz])
          const ridge = [at(-w, 0, h + rise), at(w, 0, h + rise)]
          for (let k = 0; k < 4; k++) {
            const len = (k % 2 ? 2 * d : 2 * w) * m
            quad(walls, base[k], base[(k + 1) % 4], top[(k + 1) % 4], top[k], tint, centre, [[0, 0], [len, 0], [len, h * m], [0, h * m]])
          }
          const slope = Math.hypot(d, rise) * m, run = 2 * w * m
          quad(roof, top[0], top[1], ridge[1], ridge[0], tile, centre, [[0, 0], [run, 0], [run, slope], [0, slope]])
          quad(roof, top[3], top[2], ridge[1], ridge[0], tile, centre, [[0, 0], [run, 0], [run, slope], [0, slope]])
          tri(walls, top[0], top[3], ridge[0], tint, centre, [[0, h * m], [2 * d * m, h * m], [d * m, (h + rise) * m]])
          tri(walls, top[1], top[2], ridge[1], tint, centre, [[0, h * m], [2 * d * m, h * m], [d * m, (h + rise) * m]])
        }
        this.group.add(solid([walls, roof], houseMats))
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
    let ground = Math.abs(lateral) < this.half[idx] ? road : this.onLake(idx, lateral) ? q.y + LAKE.level : this.groundAt(x, z)
    // On the shoulder the car follows the verge strip down from the road edge, not a step.
    const out = Math.abs(lateral) - this.half[idx]
    if (out > 0 && out < VERGE && !Number.isNaN(ground)) ground = road + (Math.min(ground, road - 0.05) - road) * (out / VERGE)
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
      const { gap, bounce, friction, harm, back } = EDGES[kind], lim = this.half[idx] + gap, l = side * lateral
      // A hard edge pushes out to whichever side of its middle the car is on. A soft one only pushes
      // from the road side, so a car that got behind a snowbank or tape is not pulled through it.
      const mid = back === undefined ? lim + 0.5 : lim + back / 2
      if (l + r > lim && l < mid) out.push({ nx: side * f.z, nz: -side * f.x, depth: l + r - lim, bounce, friction, harm })
      else if (back !== undefined && l >= mid && l - r < lim + back) out.push({ nx: -side * f.z, nz: side * f.x, depth: lim + back - l + r, bounce, friction, harm })
    }
    // Rock cuts (D117): off the road, the rim point deepest under a face rising more than CLIMB above
    // the car pushes it back downhill. Not in tunnels, where the hillside lies over the road.
    if (!this.skip[idx]) {
      let deepest: Contact | undefined
      for (let k = 0; k < 8; k++) {
        const c = Math.cos((k * Math.PI) / 4), sn = Math.sin((k * Math.PI) / 4)
        if (Math.abs(lateral + r * (sn * f.x - c * f.z)) < this.half[idx] + VERGE) continue // on the road or its shoulder
        const q = this.cut(x + c * r, z + sn * r), up = q ? Math.hypot(q.gx, q.gz) : 0
        if (!q || !up) continue
        const depth = Math.min(0.5, (q.y - y - CLIMB) / up)
        if (depth > (deepest?.depth ?? 0)) deepest = { nx: -q.gx / up, nz: -q.gz / up, depth, bounce: 0.2, friction: 0.5, harm: 1 }
      }
      if (deepest) out.push(deepest)
    }
    const end = (this.pts.length - 1) * STEP
    if (s < r) out.push({ nx: f.x, nz: f.z, depth: r - s, bounce: 0.2, friction: 0.5, harm: 0 })
    if (s > end - r) out.push({ nx: -f.x, nz: -f.z, depth: s - end + r, bounce: 0.2, friction: 0.5, harm: 0 })
    for (const q of this.obstacles) {
      const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz)
      if (d < r + q.r && d > 1e-6 && Math.abs(y - q.y) < 3) out.push({ nx: dx / d, nz: dz / d, depth: r + q.r - d, bounce: 0.25, friction: 0.4, harm: q.harm })
    }
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL)
    for (let a = cx - 1; a <= cx + 1; a++)
      for (let b = cz - 1; b <= cz + 1; b++)
        for (const q of this.props.get(cell(a, b)) ?? []) {
          if (y < q.y0 - 1 || y > q.y1) continue
          const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz)
          if (d < r + q.r && d > 1e-6) out.push({ nx: dx / d, nz: dz / d, depth: r + q.r - d, bounce: 0.3, friction: 0.3, harm: 1 })
        }
    return out
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose()
        for (const m of [o.material].flat()) m.dispose()
      }
    })
  }
}

type V = [number, number, number]
type UV = [number, number]
type Out = { pos: number[]; col: number[]; uv: number[] }
const out = (): Out => ({ pos: [], col: [], uv: [] })

// Emits a triangle wound to face away from `centre`, so shapes can be listed without caring about winding.
function tri(o: Out, a: V, b: V, c: V, col: V, centre: V, uvs: UV[] = [[0, 0], [0, 0], [0, 0]]) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
  const m = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3 - centre[k])
  let [ta, tb, tc] = uvs
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) [b, c, tb, tc] = [c, b, tc, tb]
  o.pos.push(...a, ...b, ...c)
  o.col.push(...col, ...col, ...col)
  o.uv.push(...ta, ...tb, ...tc)
}

function quad(o: Out, a: V, b: V, c: V, d: V, col: V, centre: V, uvs: UV[] = [[0, 0], [0, 0], [0, 0], [0, 0]]) {
  tri(o, a, b, c, col, centre, [uvs[0], uvs[1], uvs[2]])
  tri(o, a, c, d, col, centre, [uvs[0], uvs[2], uvs[3]])
}

// A non-indexed, flat-shaded mesh from emitted triangles; several Outs become material groups.
function solid(parts: Out[], mats: THREE.Material[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(parts.flatMap((o) => o.pos), 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(parts.flatMap((o) => o.col), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(parts.flatMap((o) => o.uv), 2))
  g.computeVertexNormals()
  let start = 0
  parts.forEach((o, k) => {
    g.addGroup(start, o.pos.length / 3, k)
    start += o.pos.length / 3
  })
  return new THREE.Mesh(g, mats)
}


function geometry(pos: number[], uv: number[], index: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Close short breaks between runs of one edge kind, so barriers read as one continuous line.
function closeGaps(edge: Uint8Array) {
  for (let i = 1; i < edge.length; i++) {
    if (!edge[i - 1] || edge[i]) continue
    let j = i
    while (j < edge.length && !edge[j] && (j - i) * STEP < GAP) j++
    if (j < edge.length && edge[j] === edge[i - 1]) edge.fill(edge[i - 1], i, j)
    i = j
  }
}
