import * as THREE from 'three'

// Shared by the game and the stage generator (D18): data types, surfaces and road sampling.
// Both sides sample the stored control points with the same code, so they see the same road.

export const STEP = 2 // m between road samples
export const RUNOFF = 60 // m of road before the start line and after the finish line

// mu = grip, roll = rolling resistance as a share of weight. All *tune* (step 9).
export type Surface = { name: string; mu: number; roll: number }
export const SURFACES = {
  tarmac: { name: 'tarmac', mu: 1, roll: 0.015 },
  gravel: { name: 'gravel', mu: 0.72, roll: 0.03 },
  dirt: { name: 'dirt', mu: 0.68, roll: 0.035 },
  snow: { name: 'snow', mu: 0.5, roll: 0.03 },
  ice: { name: 'ice', mu: 0.3, roll: 0.015 },
  grass: { name: 'grass', mu: 0.55, roll: 0.08 },
  sand: { name: 'loose sand', mu: 0.5, roll: 0.08 },
  deepSnow: { name: 'deep snow', mu: 0.4, roll: 0.12 },
  water: { name: 'water', mu: 0.45, roll: 0.3 },
} satisfies Record<string, Surface>
export type SurfaceId = keyof typeof SURFACES

export type EdgeType = 'wall' | 'bank' | 'rail'
export type LookKey = 'road' | 'ground' | 'verge' | 'rock' | 'wall' | 'bank' | 'snow' | 'ice' | 'roof' | 'house' | 'tree' | 'tree2' | 'people'
// Set pieces, 1–3 per stage (design.md §15): Poland signature jump, Italy walled village chicane,
// France stacked switchbacks, Mexico watersplash, Sweden flat-out lake edge.
export type PieceKind = 'jump' | 'village' | 'switchbacks' | 'splash' | 'lake'

// Generator rules and look per country (D4: public/data/countries.json, design.md §4).
export type Country = {
  id: string
  name: string
  surface: SurfaceId
  offroad: SurfaceId
  width: [number, number] // road width range, m
  radius: [number, number] // corner radius range, m; the first value is the country's minimum
  angle: [number, number] // corner angle range, degrees
  straight: [number, number] // straight length range, m
  straightShare: number // chance that the next segment is a straight
  hairpins?: number // chance that a corner becomes a climbing run of 2 or 4 hairpins
  hills: number // elevation amplitude, m
  maxGrade: number
  bumps?: { gap: [number, number]; height: [number, number] } // crests and jumps on straights, m
  edge?: { type: EdgeType; share: number; run: [number, number] } // chance a roadside run has one
  patches?: { surface: SurfaceId[]; share: number; run: [number, number] } // low-grip road patches
  trees: { density: number; map: 'pine' | 'birch' | 'cactus'; height: number }
  rocks: number // 0–1
  pieces?: { kind: PieceKind; count: [number, number] }
  boundary?: { offset: [number, number]; gap: [number, number]; rock: number } // tree line off the road, m (rock = share of rocks)
  maxGap?: number // fun check: longest seconds without a call (default 10)
  maxShare?: number // fun check: largest share of corners one grade (1–5) may have (default 0.4)
  counts?: Partial<Record<'jump' | 'hairpin' | 'crestCorner' | 'into', [number, number]>> // fun check: per-stage ranges
  // Look (D84): texture files in public/textures/, sky colours and light; colours are 0–1 RGB.
  look?: {
    textures?: Partial<Record<LookKey, string>>
    sky?: { zenith: number[]; horizon: number[]; hills: number[] }
    light?: { dir: number[]; color: number[]; ambient: number[] }
    tree2Height?: number // second tree card's height as a share of the first (default 0.6)
  }
  stages: { id: string; name: string; seed: number; time: [number, number] }[] // name: a village or pass nearby; time: target reference time range, s
  roads: RoadDef[] // long-race roads (D120), easy to hard
}

// A long road (D130): `sectors` stage-like sectors of `time` reference seconds each, chained.
export type RoadDef = { id: string; name: string; seed: number; sectors: number; time: [number, number] }

export type Mod = 'long' | 'tightens' | 'opens' | 'into' | "don't cut" | 'crest' | 'jump' | 'bridge' | 'tunnel' | 'Caution!'
// grade 1 (hairpin) to 6 (flat out); grade 0 with dir 0 is a lone crest or jump. dir: -1 left, 1 right.
export type Note = { s: number; to: number; grade: number; dir: number; mods: Mod[] }

export type Stage = {
  id: string
  country: string
  seed: number // seed actually used, after deterministic re-rolls (D10)
  length: number // m
  points: number[] // x, y, z control points
  width: number[] // road width at each control point
  walls: [number, number, number][] // side (-1 left, 1 right), from s, to s; the country's edge type
  patches: [number, number, SurfaceId][] // from s, to s, road surface there
  pieces: [PieceKind, number, number, number][] // kind, from s, to s, side (-1 left, 1 right, 0 both)
  structures: ['bridge' | 'tunnel', number, number][] // where the stage crosses itself (D80): kind, from s, to s
  crowds: [number, number, number][] // spectator groups: s, side, people
  props: [number, number, number, number][] // s, lateral, kind (0 tree, 1 rock, 2 house, 3/4 tree-line tree/rock), scale
  notes: Note[]
  notesRev: Note[]
  ref: number // reference time at upgrade level 0, s (D37)
  refRev: number
  splits?: number[] // long roads (D121): s of each split, on the straight where two sectors join, m
}

export type Road = {
  pts: THREE.Vector3[]
  fwd: THREE.Vector3[] // unit, xz only
  slope: number[] // dy per metre along fwd
  curv: number[] // signed heading change per metre, positive turns left
  half: number[] // half road width
  length: number // m, a whole number of samples
}

function spline(points: number[]) {
  const ctrl: THREE.Vector3[] = []
  for (let i = 0; i < points.length; i += 3) ctrl.push(new THREE.Vector3(points[i], points[i + 1], points[i + 2]))
  const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal')
  curve.arcLengthDivisions = ctrl.length * 8
  return { ctrl, curve }
}

// Distance along the road to each control point, m, on the same curve sampleRoad() walks.
export function controlDistances(points: number[]): number[] {
  const { ctrl, curve } = spline(points), lengths = curve.getLengths((ctrl.length - 1) * 8) // control point j sits at t = j / (n - 1)
  return ctrl.map((_, j) => lengths[j * 8])
}

// Without `length` the curve's own length is used; stored stages pass theirs so every load matches.
export function sampleRoad(points: number[], width: number[], length?: number): Road {
  const { ctrl, curve } = spline(points)
  const n = Math.round((length ?? curve.getLength()) / STEP)
  const pts = curve.getSpacedPoints(n)
  const fwd: THREE.Vector3[] = [], slope: number[] = [], half: number[] = [], heading: number[] = []
  for (let i = 0; i <= n; i++) {
    const d = pts[Math.min(i + 1, n)].clone().sub(pts[Math.max(i - 1, 0)])
    const xz = Math.hypot(d.x, d.z)
    fwd.push(new THREE.Vector3(d.x / xz, 0, d.z / xz))
    slope.push(d.y / xz)
    heading.push(Math.atan2(d.x, d.z))
    const t = curve.getUtoTmapping(i / n, 0) * (width.length - 1), j = Math.min(Math.floor(t), width.length - 2) // distance 0: map from u
    half.push((width[j] + (width[j + 1] - width[j]) * (t - j)) / 2)
  }
  const curv = heading.map((_, i) => {
    const a = Math.max(i - 1, 0), b = Math.min(i + 1, n)
    let dh = heading[b] - heading[a]
    dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI
    return dh / ((b - a) * STEP)
  })
  return { pts, fwd, slope, curv, half, length: n * STEP }
}

// Same road driven the other way (D60): geometry and roadside are mirrored, notes and times swap.
export function reversed(st: Stage): Stage {
  const points: number[] = []
  for (let i = st.points.length - 3; i >= 0; i -= 3) points.push(st.points[i], st.points[i + 1], st.points[i + 2])
  return {
    ...st,
    points,
    width: [...st.width].reverse(),
    walls: st.walls.map(([side, a, b]) => [-side, st.length - b, st.length - a]),
    patches: st.patches.map(([a, b, surface]) => [st.length - b, st.length - a, surface]),
    pieces: st.pieces.map(([kind, a, b, side]) => [kind, st.length - b, st.length - a, -side]),
    structures: st.structures.map(([kind, a, b]) => [kind, st.length - b, st.length - a]),
    crowds: st.crowds.map(([s, side, n]) => [st.length - s, -side, n]),
    props: st.props.map(([s, lat, kind, scale]) => [st.length - s, -lat, kind, scale]),
    notes: st.notesRev,
    notesRev: st.notes,
    ref: st.refRev,
    refRev: st.ref,
  }
}

// Road samples bucketed in a grid, for "which road points are near here" queries.
export class RoadIndex {
  private cells = new Map<string, number[]>()

  constructor(private road: Road, private cell = 20) {
    road.pts.forEach((p, i) => {
      const k = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`
      const list = this.cells.get(k)
      if (list) list.push(i)
      else this.cells.set(k, [i])
    })
  }

  near(x: number, z: number, r: number): number[] {
    const out: number[] = [], c = this.cell
    for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++)
      for (let cz = Math.floor((z - r) / c); cz <= Math.floor((z + r) / c); cz++) out.push(...(this.cells.get(`${cx},${cz}`) ?? []))
    return out
  }

  nearest(x: number, z: number, r: number): { i: number; d: number } {
    let i = -1, d2 = r * r
    for (const j of this.near(x, z, r)) {
      const p = this.road.pts[j], e = (p.x - x) ** 2 + (p.z - z) ** 2
      if (e < d2) { d2 = e; i = j }
    }
    return { i, d: Math.sqrt(d2) }
  }
}
