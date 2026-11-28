import { rng } from '../ps1'
import { controlDistances, type Country, type Mod, type Note, type PieceKind, type Road, type RoadDef, RoadIndex, RUNOFF, type Stage, STEP, SURFACES, reversed, sampleRoad } from './road'

// Stage generator, acceptance check and fun checks (D10, D18, D79, design.md §15). Runs offline
// through toolbox/gen-stages.mjs; the game only loads what it writes.

const G = 9.81
const CTRL = 6 // m between stored control points
// Reference driver at upgrade level 0: a mid car (§3 stats 3/3/3) at 90% of its ideal pace. *tune*
const REF = { grip: 1.1, power: 115000, mass: 1000, cda: 0.9, pace: 0.9 }
const CLEAR = 20 // m: road parts more than ALONG apart along the road must be this far apart,
const ALONG = 100
const STACK = 12 // unless one runs this far above the other
const SPAN = 30 // m: a bridge or tunnel covers the part of the road this close to the road it crosses (D80)
const TUNNEL = 25 // m: from this height difference the lower road tunnels instead of the upper one bridging
const MIN_WIDTH = 5 // drivable minimum, m
const GRADES = [50, 65, 80, 100, 125] // km/h at the ideal corner speed: under each is grade 1..5, above is 6
const CORNER = 1 / 300 // curvature (1/m) above which the road counts as a corner
const MUST_NOTE = 1 / 80 // curvature that must always be covered by a note
const RUN = RUNOFF / STEP
const CANDIDATES = 8 // layouts passing every check; the most fun one is kept (D79)
const TRIES = 80
const DEG = Math.PI / 180

type Rand = () => number
type Def = { id: string; name: string; seed: number; time: [number, number] } // one stage-like sector: target reference time range, s
type Corner = { i: number; e: number; dir: number; grade: number; span: number[] } // samples i..e; dir -1 left, 1 right
type Section = { to: number; t: number } // until path metre `to`; intensity 0 flowing … 1 hardest
type Layout = { pts: number[][]; width: number[]; pieces: Stage['pieces']; water: [number, number][] }

const pick = (r: Rand, [a, b]: [number, number]) => a + r() * (b - a)
const logPick = (r: Rand, [a, b]: [number, number]) => a * (b / a) ** r()
const round = (v: number) => Math.round(v * 10) / 10
const gradeAt = (mu: number, radius: number) => GRADES.findIndex((g) => Math.sqrt(mu * G * radius) * 3.6 < g) + 1 || 6
const smooth = (a: number[], w: number) =>
  a.map((_, i) => {
    let sum = 0, n = 0
    for (let j = Math.max(0, i - w); j <= Math.min(a.length - 1, i + w); j++, n++) sum += a[j]
    return sum / n
  })

// Runs of same-direction curvature above CORNER in `k`, gaps under 5 samples bridged.
function runs(k: number[], from: number, to: number, min: number) {
  const out: { i: number; e: number; sign: number }[] = []
  for (let i = from; i <= to; i++) {
    if (Math.abs(k[i]) < CORNER) continue
    const sign = Math.sign(k[i])
    let e = i
    for (let j = i + 1; j <= Math.min(to, e + 5); j++) if (Math.sign(k[j]) === sign && Math.abs(k[j]) >= CORNER) e = j
    if (e - i + 1 >= min) out.push({ i, e, sign })
    i = e
  }
  return out
}

function corners(road: Road, mu: number, from: number, to: number): Corner[] {
  const k = smooth(road.curv, 4)
  return runs(k, from, to, 3).map(({ i, e, sign }) => {
    const span = k.slice(i, e + 1).map(Math.abs)
    return { i, e, dir: sign > 0 ? -1 : 1, grade: gradeAt(mu, 1 / Math.max(...span)), span } // positive curvature turns left
  })
}

// Stage shape: settle in, alternate technical and flowing blocks, put the hardest block in the
// last third, then a fast run to the finish.
function plan(r: Rand, len: number): Section[] {
  const out: Section[] = [{ to: RUNOFF + 0.12 * len, t: 0.2 }]
  for (let s = out[0].to, tech = true; s < RUNOFF + 0.6 * len; tech = !tech) {
    s = Math.min(RUNOFF + 0.6 * len, s + pick(r, [300, 800]))
    out.push({ to: s, t: tech ? 0.7 : 0 })
  }
  out.push({ to: RUNOFF + 0.62 * len, t: 0.3 }, { to: RUNOFF + 0.8 * len, t: 1 }, { to: Infinity, t: 0 })
  return out
}

// Centreline every metre from the country's rules and the stage plan: plain, compound, "into" and
// braking-zone corners, straights with flat kinks, switchbacks and set pieces. Curvature is smoothed
// into easements and the road turns back towards the main direction so it does not curl into
// itself. Then hills, crests (some hiding a corner) and a width that follows the sections.
// `chain`: a sector of a long road (D130), which ends heading straight on along a RUNOFF straight so
// the next sector joins it by a plain shift, with no crest on either end's straight.
function layout(c: Country, r: Rand, len: number, chain = false): Layout {
  const sections = plan(r, len)
  const q = c.radius[1] / c.radius[0], mu = SURFACES[c.surface].mu * REF.grip
  const k: number[] = [], t: number[] = []
  const climbs: [number, number][] = [], bumps: [number, number, number][] = [], water: [number, number][] = []
  const pieces: Stage['pieces'] = []
  let heading = 0, last = 1, sinceTight = 0
  const now = () => sections.find((x) => k.length < x.to)!.t
  const push = (curv: number, n: number) => {
    for (let i = Math.round(n); i > 0; i--) {
      t.push(now())
      k.push(curv)
    }
  }
  const straight = (n: number) => {
    push(0, n)
    sinceTight += n
  }
  const corner = (radius: number, ang: number, dir: number) => {
    push(dir / radius, radius * ang)
    heading += dir * ang
    sinceTight = radius < c.radius[0] * q ** 0.35 ? 0 : sinceTight + radius * ang
  }
  // Either way at random, leaning back towards the main direction once the road wanders off it.
  const turn = () => (last = Math.abs(heading) > 1.4 || (Math.abs(heading) > 0.6 && r() < 0.7) ? -Math.sign(heading) : r() < 0.5 ? -last : last)
  const room = (dir: number, ang: number) => Math.min(ang, 2.4 - dir * heading)
  // Switchbacks: an even number of hairpins with uneven gaps (short, short, long), climbing.
  const switchbacks = (n: number) => {
    const from = k.length, gaps = [30 + 20 * r(), 30 + 20 * r(), 90 + 40 * r()]
    for (let i = 0; i < n; i++) {
      last = -last
      corner(c.radius[0] * (1.1 + 0.3 * r()), (165 + 15 * r()) * DEG, last)
      straight(gaps[i % 3])
    }
    climbs.push([from, k.length])
  }
  const piece = (kind: PieceKind) => {
    const s0 = k.length
    let side = 0
    if (kind === 'jump') {
      straight(150)
      bumps.push([s0 + 75, 2.6 + 0.6 * r(), 9])
    }
    if (kind === 'splash') {
      straight(120)
      bumps.push([s0 + 60, -1.2, 8])
      water.push([s0 + 48, s0 + 72])
    }
    if (kind === 'switchbacks') switchbacks(4)
    if (kind === 'village') {
      straight(20)
      const d = turn()
      corner(c.radius[0] * 1.6, room(d, 50 * DEG), d)
      straight(6)
      last = -d
      corner(c.radius[0] * 1.3, room(-d, 60 * DEG), -d)
      straight(30)
    }
    if (kind === 'lake') {
      straight(40)
      side = turn() // a left curve (1) has the lake outside it, on the right (1)
      corner(300 + 100 * r(), room(side, (40 + 30 * r()) * DEG), side)
      straight(60)
    }
    pieces.push([kind, s0, k.length, side])
  }

  const count = c.pieces ? Math.round(pick(r, c.pieces.count)) : 0
  const hard = c.pieces?.kind === 'village' || c.pieces?.kind === 'switchbacks'
  const at = Array.from({ length: count }, (_, i) => RUNOFF + len * (count === 1 && hard ? 0.62 : 0.2 + (0.6 * (i + 0.3 + 0.4 * r())) / count))
  const total = Math.round(len + 2 * RUNOFF)
  straight(RUNOFF) // run-up to the start line
  while (k.length < (chain ? total - RUNOFF : total)) {
    if (at.length && k.length >= at[0]) {
      at.shift()
      piece(c.pieces!.kind)
      continue
    }
    const tt = now()
    if (r() < c.straightShare * (1.3 - 0.8 * tt)) {
      // Long straights get flat kinks (8–15°, 150–300 m radius, called as 6) instead of staying dead straight.
      for (let n = pick(r, c.straight); n > 0; ) {
        const seg = Math.min(n, 60 + 60 * r())
        straight(seg)
        n -= seg
        if (n > 30 && r() < 0.6) {
          const d = r() < 0.5 ? -1 : 1
          corner(150 + 150 * r(), room(d, (8 + 7 * r()) * DEG), d)
        }
      }
      continue
    }
    if (c.hairpins && r() < c.hairpins) {
      switchbacks(r() < 0.5 ? 2 : 4)
      continue
    }
    const dir = turn()
    // Braking zone: after 120 m of fast road the next corner is tight, sometimes a lone hairpin.
    const brake = sinceTight > 120 && r() < 0.7
    const radius = logPick(r, brake ? [c.radius[0], c.radius[0] * q ** 0.25] : [c.radius[0] * q ** (0.5 * (1 - tt)), c.radius[0] * q ** (1 - 0.4 * tt)])
    const ang = room(dir, (brake && c.hairpins && r() < 0.3 ? 150 + 30 * r() : pick(r, c.angle)) * DEG)
    const style = r()
    if (style < 0.2) {
      // Compound: two radii one way, so the corner tightens or opens on purpose.
      const ratio = 1.7 + 0.8 * r()
      corner(radius, ang * 0.45, dir)
      corner(Math.max(c.radius[0], r() < 0.5 ? radius / ratio : radius * ratio), ang * 0.55, dir)
    } else if (style < 0.2 + 0.25 * tt) {
      // "Into": straight into a tighter corner the other way.
      corner(radius, ang, dir)
      straight(12 * r())
      last = -dir
      corner(Math.max(c.radius[0], radius / (1.3 + 0.7 * r())), room(-dir, pick(r, c.angle) * DEG), -dir)
    } else corner(radius, ang, dir)
  }
  if (chain) {
    // Swing back to the main direction on a wide curve, then the straight the next sector joins.
    const h = k.reduce((a, b) => a + b, 0), n = Math.round(200 * Math.abs(h))
    if (n) push(-h / n, n)
    straight(RUNOFF)
  } else k.length = t.length = total
  const ends = (s: number) => chain && (s < RUNOFF + 30 || s > k.length - RUNOFF - 30)

  const curv = smooth(k, 8)
  const bends = runs(curv, RUNOFF, total - 1, 6).map(({ i, e }) => {
    const peak = Math.max(...curv.slice(i, e + 1).map(Math.abs))
    return { i, e, grade: gradeAt(mu, 1 / peak) }
  })
  const waves = [0, 1, 2].map(() => ({ a: c.hills * (0.3 + 0.7 * r()), l: 200 + r() * 700, p: r() * 6.3 }))
  const ys = curv.map((_, s) => waves.reduce((y, w) => y + w.a * Math.sin((2 * Math.PI * s) / w.l + w.p), 0))
  let steep = 0
  for (let s = 1; s < ys.length; s++) steep = Math.max(steep, Math.abs(ys[s] - ys[s - 1]))
  const f = steep > c.maxGrade ? c.maxGrade / steep : 1
  const y = ys.map((v) => v * f)
  for (const [a, b] of climbs) for (let s = a; s < y.length; s++) y[s] += c.maxGrade * 0.8 * (Math.min(s, b) - a)
  if (c.bumps) {
    // Never land in a grade 1–2 corner in either direction (acceptance check): keep 80 m clear around any bump.
    const landing = (s: number) => !bends.some((b) => b.grade <= 2 && b.e > s - 80 && b.i < s + 80)
    // Crests and jumps on straight, fast sections...
    for (let s = Math.round(pick(r, c.bumps.gap)); s < y.length - 40; s += Math.round(pick(r, c.bumps.gap))) {
      if (curv.slice(Math.max(0, s - 30), s + 30).some((v) => Math.abs(v) > 1 / 200) || !landing(s) || ends(s)) continue
      bumps.push([s, pick(r, c.bumps.height), 6 + r() * 6])
    }
    // ...and at 60% of grade 3–5 corners a crest 30–60 m before it (or after it, for the reversed
    // stage), hiding it.
    for (const b of bends) {
      const d = pick(r, [30, 60]), s = r() < 0.5 ? b.i - d : b.e + d
      if (b.grade >= 3 && b.grade <= 5 && b.i > RUNOFF + 60 && r() < 0.6 && landing(s) && !ends(s)) bumps.push([s, 1 + 0.6 * r(), 10])
    }
  }
  for (const [s, height, w] of bumps)
    for (let m = Math.max(0, Math.round(s - 3 * w)); m < Math.min(y.length, s + 3 * w); m++) y[m] += height * Math.exp(-(((m - s) / w) ** 2))

  // Width follows the sections (narrow when technical), with a pinch at one or two fast corners.
  const width = smooth(t.map((x) => c.width[1] - (c.width[1] - c.width[0]) * x), 40)
  const fast = bends.filter((b) => b.grade >= 4)
  for (let n = Math.min(fast.length, 1 + Math.round(r())); n > 0; n--) {
    const b = fast.splice(Math.floor(r() * fast.length), 1)[0], mid = Math.round((b.i + b.e) / 2)
    const narrow = Math.max(MIN_WIDTH, c.width[0] - 0.6)
    for (let m = Math.max(0, mid - 25); m < Math.min(width.length, mid + 25); m++) width[m] -= (width[m] - narrow) * Math.max(0, 1 - Math.abs(m - mid) / 25)
  }

  const pts: number[][] = []
  let x = 0, z = 0, h = 0
  curv.forEach((kk, s) => {
    pts.push([x, y[s], z])
    h += kk
    x += Math.sin(h)
    z += Math.cos(h)
  })
  return { pts, width, pieces, water }
}

// Control points every CTRL m of the path, with its width.
function controls(lay: Layout) {
  const points: number[] = [], width: number[] = [], len = lay.pts.length - 1
  for (let s = 0; ; s += CTRL) {
    const m = Math.min(s, len), q = lay.pts[m]
    points.push(round(q[0]), round(q[1]), round(q[2]))
    width.push(round(lay.width[m]))
    if (m === len) return { points, width }
  }
}

// Ideal speed at every sample for the reference car from a standing start at `from`: the corner
// limit from grip, then acceleration (forward pass) and braking (backward pass). Uphill slows.
function profile(road: Road, mu: number[], from: number, to: number): number[] {
  const k = smooth(road.curv, 4)
  const v = road.pts.map((_, i) => Math.sqrt((mu[i] * G) / Math.max(Math.abs(k[i]), 1e-4)))
  v[from] = 0
  for (let i = from; i < to; i++) {
    const u = Math.max(v[i], 1)
    const a = Math.min(mu[i] * G, REF.power / (REF.mass * u)) - (REF.cda * u * u) / REF.mass - G * road.slope[i]
    v[i + 1] = Math.min(v[i + 1], Math.sqrt(Math.max(0, v[i] ** 2 + 2 * a * STEP)))
  }
  for (let i = to - 1; i >= from; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 0.9 * mu[i] * G * STEP))
  return v
}

const legTime = (v: number[], i: number) => (2 * STEP) / Math.max(v[i] + v[i + 1], 0.5) / REF.pace

// Pace notes from the spline (D12): curvature → grade and direction, shape → long/tightens/opens,
// a tighter corner straight after the other way → into, inside wall or prop → don't cut, vertical
// curvature at speed → crest/jump, low-grip patch → Caution!.
function paceNotes(road: Road, st: Stage, c: Country, mu: number, v: number[], from: number, to: number): Note[] {
  const inside = new Set<string>()
  // Snowbanks line nearly every Swedish corner and are soft, so they are not worth a call.
  if (c.edge?.type !== 'bank') for (const [side, a, b] of st.walls) for (let i = Math.ceil(a / STEP); i <= b / STEP; i++) inside.add(`${i},${side}`)
  for (const [s, lat, kind] of st.props) {
    const i = Math.round(s / STEP)
    if (kind !== 2 && Math.abs(lat) < (road.half[i] ?? 0) + 1.5) for (let j = i - 3; j <= i + 3; j++) inside.add(`${j},${Math.sign(lat)}`)
  }
  const notes: Note[] = corners(road, mu, from, to).map(({ i, e, dir, grade, span }) => {
    const mods: Mod[] = []
    if ((e - i) * STEP > 90) mods.push('long')
    if (span.length >= 10) {
      const third = Math.floor(span.length / 3), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
      const first = mean(span.slice(0, third)), end = mean(span.slice(-third))
      if (end > 1.4 * first) mods.push('tightens')
      else if (first > 1.4 * end) mods.push('opens')
    }
    const q = Math.floor((e - i) / 4) // only the middle half, where a cut would happen
    for (let j = i + q; j <= e - q; j++) if (inside.has(`${j},${dir}`)) { mods.push("don't cut"); break }
    return { s: i * STEP, to: e * STEP, grade, dir, mods }
  })
  for (let n = 0; n + 1 < notes.length; n++) {
    const a = notes[n], b = notes[n + 1]
    if (b.s - a.to <= 25 && b.dir === -a.dir && b.grade < a.grade) a.mods.push('into')
  }
  // Crests and jumps: peaks of the lift the reference car would feel over the top.
  let last = -Infinity
  for (let i = from + 2; i <= to - 2; i++) {
    const lift = (i: number) => (v[i] ** 2 * -(road.slope[i + 2] - road.slope[i - 2])) / (4 * STEP) / G
    const l = lift(i)
    if (l < 0.6 || l < lift(i - 1) || l < lift(i + 1) || (i - last) * STEP < 30) continue
    last = i
    attach(notes, i * STEP, l > 1 ? 'jump' : 'crest', from)
  }
  for (const [a] of st.patches) if (a >= from * STEP && a <= to * STEP) attach(notes, a, 'Caution!', from)
  for (const [kind, a] of st.structures) if (a >= from * STEP && a <= to * STEP) attach(notes, a, kind, from)
  return notes.sort((a, b) => a.s - b.s)
}

// Add a modifier to the corner at s, or a call of its own when s is on a straight.
function attach(notes: Note[], s: number, mod: Mod, from: number) {
  const corner = notes.find((n) => n.grade && s >= n.s && s <= n.to)
  if (corner) corner.mods.push(mod)
  else notes.push({ s: Math.max(from * STEP, s - 10), to: s, grade: 0, dir: 0, mods: [mod] })
}

function drive(road: Road, st: Stage, c: Country, mu: number) {
  const to = road.pts.length - 1 - RUN
  const mus = road.pts.map(() => mu)
  for (const [a, b, surface] of st.patches)
    for (let i = Math.ceil(a / STEP); i <= Math.min(road.pts.length - 1, b / STEP); i++) mus[i] = SURFACES[surface].mu * REF.grip
  const v = profile(road, mus, RUN, to)
  let t = 0
  for (let i = RUN; i < to; i++) t += legTime(v, i)
  return { notes: paceNotes(road, st, c, mu, v, RUN, to), ref: round(t), to, v }
}

// Acceptance check (design.md §15); returns the problems, empty = pass.
// refs: allowed reference time, s; a chained sector (D130) has its own target, so only a sanity range.
function check(c: Country, road: Road, index: RoadIndex, ref: number, notes: Note[], to: number, dir: string, built: Stage['structures'], refs = [60, 120]): string[] {
  const out: string[] = []
  // Road parts far apart along the road keep CLEAR m apart, except where they cross on a bridge or
  // in a tunnel (D80), which needs STACK m of height between them.
  const crossing = (i: number) => built.some(([, a, b]) => i * STEP >= a && i * STEP <= b)
  for (let i = 0; i < road.pts.length && !out.length; i += 2) {
    const p = road.pts[i]
    for (const j of index.near(p.x, p.z, CLEAR)) {
      const q = road.pts[j]
      if (Math.abs(i - j) * STEP <= ALONG || Math.hypot(p.x - q.x, p.z - q.z) >= CLEAR) continue
      if (!(crossing(i) || crossing(j)) || Math.abs(p.y - q.y) < STACK) {
        out.push(`${dir}: road at ${i * STEP} m too close to ${j * STEP} m`)
        break
      }
    }
  }
  const minR = 1 / Math.max(...smooth(road.curv, 2).map(Math.abs))
  if (minR < c.radius[0] * 0.85) out.push(`${dir}: radius ${minR.toFixed(1)} m under minimum ${c.radius[0]} m`)
  if (Math.min(...road.half) * 2 < MIN_WIDTH) out.push(`${dir}: width under ${MIN_WIDTH} m`)
  if (ref < refs[0] || ref > refs[1]) out.push(`${dir}: reference time ${ref} s outside ${refs[0]}–${refs[1]} s`)
  const k = smooth(road.curv, 4)
  for (let i = RUN; i <= to; i++)
    if (Math.abs(k[i]) >= MUST_NOTE && !notes.some((n) => n.grade && i * STEP >= n.s && i * STEP <= n.to)) {
      out.push(`${dir}: corner at ${i * STEP} m has no pace note`)
      break
    }
  for (const j of notes.filter((n) => n.mods.includes('jump')))
    if (notes.some((n) => n.grade && n.grade <= 2 && n.s > j.s && n.s < j.to + 60)) out.push(`${dir}: jump at ${j.s} m lands on a grade ≤ 2 corner`)
  return out
}

// Fun checks (D79): rhythm and variety of the calls at reference pace. Returns the problems and a
// score used to pick the best of the passing layouts. Thresholds *tune* (step 9).
function fun(c: Country, notes: Note[], v: number[], from: number, to: number) {
  const time: number[] = []
  let total = 0
  for (let i = from; i <= to; i++) {
    time[i] = total
    if (i < to) total += legTime(v, i)
  }
  const at = (s: number) => time[Math.min(to, Math.max(from, Math.round(s / STEP)))]
  const calls = notes.map((n) => ({ n, t: at(n.s) }))
  const turns = calls.filter((x) => x.n.grade)
  const out: string[] = []
  const ts = [0, ...calls.map((x) => x.t), total]
  const gap = Math.max(...ts.slice(1).map((x, i) => x - ts[i]))
  if (gap > (c.maxGap ?? 10)) out.push(`${gap.toFixed(1)} s without a call`)
  // The HUD shows two calls, so never three inside 2 s.
  if (calls.some((x, i) => calls[i + 2] && calls[i + 2].t - x.t < 2)) out.push('3 calls inside 2 s')
  const grades = new Map<number, number>()
  for (const x of turns) grades.set(x.n.grade, (grades.get(x.n.grade) ?? 0) + 1)
  // Flat-out 6s are breathers, so they do not count towards one grade dominating.
  const top = Math.max(0, ...[...grades].filter(([g]) => g < 6).map(([, n]) => n)) / turns.length
  if (grades.size < 4) out.push(`only ${grades.size} grades`)
  if (top > (c.maxShare ?? 0.4)) out.push(`one grade is ${Math.round(top * 100)}% of corners`)
  let same = 1, alt = 1, maxSame = 1, maxAlt = 1
  for (let i = 1; i < turns.length; i++) {
    const a = turns[i - 1].n, b = turns[i].n
    same = b.grade < 6 && a.grade === b.grade && a.dir === b.dir && a.mods.join() === b.mods.join() ? same + 1 : 1 // flat-out 6s may repeat
    // An "into" pair and hairpin after hairpin are meant to swap sides, so they do not count.
    alt = b.dir !== -a.dir ? 1 : a.mods.includes('into') || (a.grade === 1 && b.grade === 1) ? alt : alt + 1
    maxSame = Math.max(maxSame, same)
    maxAlt = Math.max(maxAlt, alt)
  }
  if (maxSame > 3) out.push(`${maxSame} identical calls in a row`)
  if (maxAlt > 10) out.push(`${maxAlt} left-right alternations in a row`)
  // Big brakes: speed drops of 40 km/h or more, peak to the next low.
  let brakes = 0, hi = 0
  for (let i = from + 1; i < to; i++) {
    hi = Math.max(hi, v[i])
    if (v[i] <= v[i - 1] && v[i] < v[i + 1]) {
      if (hi - v[i] >= 40 / 3.6) brakes++
      hi = v[i]
    }
  }
  if (brakes < 2) out.push(`${brakes} big brakes`)
  // Rest: after 15 s of hard corners (mean grade 2.5 or tighter), 5 s with nothing grade 3 or tighter within the next 15 s.
  for (const x of turns) {
    const win = turns.filter((y) => y.t >= x.t && y.t < x.t + 15), end = x.t + 15
    if (win.length < 3 || win.reduce((a, y) => a + y.n.grade, 0) / win.length > 2.5 || end + 5 > total) continue
    const hard = [end, ...turns.filter((y) => y.n.grade <= 3 && y.t >= end && y.t < end + 15).map((y) => y.t), Math.min(total, end + 15)]
    if (!hard.slice(1).some((y, i) => y - hard[i] >= 5)) {
      out.push('no rest after a hard block')
      break
    }
  }
  const count = {
    jump: notes.filter((n) => n.mods.includes('jump')).length,
    hairpin: turns.filter((x) => x.n.grade === 1).length,
    into: notes.filter((n) => n.mods.includes('into')).length,
    crestCorner: notes.filter((n) => !n.grade && (n.mods.includes('crest') || n.mods.includes('jump')) && notes.some((m) => m.grade >= 3 && m.grade <= 5 && m.s > n.to && m.s - n.to < 60)).length,
  }
  for (const [key, [lo, hi2]] of Object.entries(c.counts ?? {})) {
    const n = count[key as keyof typeof count]
    if (n < lo || n > hi2) out.push(`${n} ${key} (want ${lo}–${hi2})`)
  }
  const score = grades.size + new Set(notes.flatMap((n) => n.mods)).size + Math.min(brakes, 6) + Math.min(count.into, 4) / 2 + Math.min(count.crestCorner, 3) - Math.max(0, top - 0.25) * 10
  return { problems: out, score, count, brakes, metrics: { gap: round(gap), maxSame, maxAlt, top: round(top), grades: grades.size, brakes, ...count } }
}

type Opts = { chain?: boolean; extra?: (road: Road) => string[]; tries?: number; candidates?: number }

// One layout at `len` metres from start to finish, with its roadside, notes and times both ways;
// a chained sector (D130) one way only, plus the caller's extra check.
export function build(c: Country, def: Def, seed: number, len: number, mu: number, o: Opts = {}) {
  const r = rng(seed)
  const lay = layout(c, r, len, o.chain)
  const { points, width } = controls(lay)
  const road = sampleRoad(points, width)
  const index = new RoadIndex(road)
  const st: Stage = { id: def.id, country: c.id, seed, length: road.length, points, width, ...roadside(c, r, road, index, lay, mu), structures: structures(road, index), notes: [], notesRev: [], ref: 0, refRev: 0 }
  const fwd = drive(road, st, c, mu)
  if (o.chain) {
    Object.assign(st, { notes: fwd.notes, ref: fwd.ref })
    const f1 = fun(c, fwd.notes, fwd.v, RUN, fwd.to)
    const problems = [...check(c, road, index, fwd.ref, fwd.notes, fwd.to, 'forward', st.structures, [20, 120]), ...f1.problems, ...(o.extra?.(road) ?? [])]
    return { st, problems, score: f1.score, f: f1, b: f1 }
  }
  const rev = reversed(st)
  const roadRev = sampleRoad(rev.points, rev.width, rev.length)
  const bwd = drive(roadRev, rev, c, mu)
  Object.assign(st, { notes: fwd.notes, ref: fwd.ref, notesRev: bwd.notes, refRev: bwd.ref })
  const problems = [...check(c, road, index, fwd.ref, fwd.notes, fwd.to, 'forward', st.structures), ...check(c, roadRev, new RoadIndex(roadRev), bwd.ref, bwd.notes, bwd.to, 'reversed', rev.structures)]
  const f1 = fun(c, fwd.notes, fwd.v, RUN, fwd.to), f2 = fun(c, bwd.notes, bwd.v, RUN, bwd.to)
  problems.push(...f1.problems.map((p) => `forward: ${p}`), ...f2.problems.map((p) => `reversed: ${p}`))
  return { st, problems, score: f1.score + f2.score, f: f1, b: f2 }
}

// Deterministic re-rolls from the stage seed (D10) until CANDIDATES layouts pass the acceptance
// and fun checks; the highest-scoring one is kept.
export function generate(c: Country, def: Def, o: Opts = {}) {
  const mu = SURFACES[c.surface].mu * REF.grip
  const found: ReturnType<typeof build>[] = []
  const reasons = new Map<string, number>()
  let tries = 0
  for (; tries < (o.tries ?? TRIES) && found.length < (o.candidates ?? CANDIDATES); tries++) {
    const seed = tries ? def.seed * 1000 + tries : def.seed
    const target = pick(rng(seed + 7), def.time)
    // Lay out at a guessed length, then rescale it so the reference time lands near the target.
    let b = build(c, def, seed, target * 23, mu, o)
    b = build(c, def, seed, (b.st.length - 2 * RUNOFF) * (target / b.st.ref), mu, o)
    // A sector's closing curve does not scale with it: two more rounds bring it to the target.
    for (let n = o.chain ? 2 : 0, len = b.st.length - 2 * RUNOFF; n > 0; n--) b = build(c, def, seed, (len *= target / b.st.ref), mu, o)
    if (!b.problems.length) found.push(b)
    for (const p of b.problems) {
      const key = p.replace(/[\d.]+/g, '#')
      reasons.set(key, (reasons.get(key) ?? 0) + 1)
    }
  }
  const best = found.sort((a, b) => b.score - a.score)[0]
  const stage = best?.st
  const corners = stage?.notes.filter((n) => n.grade) ?? []
  const report = {
    id: def.id,
    seed: stage?.seed,
    tries,
    passed: found.length,
    'length m': stage?.length,
    'ref s': stage?.ref,
    'rev ref s': stage?.refRev,
    corners: corners.length,
    hairpins: corners.filter((n) => n.grade === 1).length,
    jumps: best?.f.count.jump,
    into: best?.f.count.into,
    'crest>corner': best?.f.count.crestCorner,
    brakes: best?.f.brakes,
    pieces: stage?.pieces.map((p) => p[0]).join(' '),
    result: stage ? 'pass' : [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${n}× ${k}`).join('; '),
  }
  return { stage, problems: stage ? [] : [...reasons.keys()], report }
}

// Edges where they matter (outside fast corners, inside slow ones) plus random runs, set-piece
// dressing, trees and rocks kept clear of every part of the road, and low-grip patches on the
// entries of medium corners.
function roadside(c: Country, r: Rand, road: Road, index: RoadIndex, lay: Layout, mu: number): Pick<Stage, 'walls' | 'props' | 'patches' | 'pieces' | 'crowds'> {
  const scale = road.length / (lay.pts.length - 1) // path metres → road distance
  const pieces: Stage['pieces'] = lay.pieces.map(([kind, a, b, side]) => [kind, round(a * scale), round(b * scale), side])
  const inPiece = (kind: string, s: number, side?: number) => pieces.some(([k, a, b, sd]) => k === kind && s >= a && s <= b && (side === undefined || side === sd))
  const turns = corners(road, mu, 0, road.pts.length - 1)
  let walls: Stage['walls'] = []
  const edge = c.edge
  if (edge) {
    // Rails guard one side per run, where the ground drops away; 0 = pick the side per run.
    for (const fixed of edge.type === 'rail' ? [0] : [-1, 1])
      for (let s = 0; s < road.length; ) {
        const len = pick(r, edge.run)
        if (r() < edge.share) walls.push([fixed || (r() < 0.5 ? -1 : 1), round(s), round(Math.min(s + len, road.length))])
        s += len
      }
    for (const tc of turns) {
      const a = tc.i * STEP, b = tc.e * STEP
      if (tc.grade >= 4 && r() < 0.6) walls.push([-tc.dir, round(Math.max(0, a - 20)), round(Math.min(road.length, b + 20))])
      else if (tc.grade <= 2 && edge.type !== 'rail' && r() < 0.5) walls.push([tc.dir, round(a), round(b)])
    }
  }
  for (const [kind, a, b] of pieces) if (kind === 'village') walls.push([-1, a, b], [1, a, b])
  // A lake edge stays open on the lake side.
  for (const [kind, la, lb, side] of pieces)
    if (kind === 'lake')
      walls = walls.flatMap(([sd, a, b]): Stage['walls'] => {
        if (sd !== side || b <= la || a >= lb) return [[sd, a, b]]
        return ([[a, la], [lb, b]] as const).filter(([u, w]) => w - u > 2).map(([u, w]) => [sd, u, w])
      })

  const props: Stage['props'] = []
  const clear = (x: number, z: number, margin: number) =>
    index.near(x, z, 12).every((i) => Math.hypot(road.pts[i].x - x, road.pts[i].z - z) > road.half[i] + margin)
  for (let s = 0; s < road.length; s += 4) {
    const i = Math.round(s / STEP), p = road.pts[i], f = road.fwd[i]
    for (const side of [-1, 1]) {
      const put = (lat: number, kind: number, size: number, margin: number) => {
        if (clear(p.x - f.z * lat, p.z + f.x * lat, margin)) props.push([s, round(lat), kind, round(size)])
      }
      const open = !inPiece('village', s) && !inPiece('lake', s, side)
      if (r() < c.trees.density && open) put(side * (road.half[i] + 3 + r() ** 0.7 * 50), 0, 0.8 + r() * 0.5, 2.5)
      if (r() < c.rocks * 0.3 && open) put(side * (road.half[i] + 1 + r() * 6), 1, 0.6 + r() * 0.7, 0.8)
    }
  }
  // Village houses behind the walls, both sides.
  for (const [kind, a, b] of pieces)
    if (kind === 'village')
      for (let s = a; s < b; s += 10 + 4 * r())
        for (const side of [-1, 1]) {
          const i = Math.round(s / STEP), p = road.pts[i], f = road.fwd[i], size = 0.8 + 0.4 * r(), lat = side * (road.half[i] + 2.4 + 3 * size)
          if (clear(p.x - f.z * lat, p.z + f.x * lat, 4)) props.push([round(s), round(lat), 2, round(size)])
        }

  const patches: Stage['patches'] = []
  if (c.patches)
    for (const tc of turns)
      if (tc.grade >= 3 && tc.grade <= 5 && tc.i * STEP > RUNOFF + 20 && r() < c.patches.share) {
        const a = tc.i * STEP - pick(r, [10, 30])
        patches.push([round(a), round(Math.min(road.length - RUNOFF, a + pick(r, c.patches.run))), c.patches.surface[Math.floor(r() * c.patches.surface.length)]])
      }
  for (const [a, b] of lay.water) patches.push([round(a * scale), round(b * scale), 'water'])

  // Everything below is drawn last from the stream, so it adds to a stage without changing it.
  // Tree line: a row of trees (and some rocks) off each open side, so a car that leaves the road is
  // stopped before it gets far; open sides only, never on a rail drop or the lake side.
  const edged = (s: number, side: number) => walls.some(([sd, a, b]) => sd === side && s >= a - 5 && s <= b + 5)
  const open = (s: number, side: number) => !inPiece('lake', s, side) && !inPiece('village', s)
  // Two staggered rows 2.5 m apart, so there is no straight gap a car fits through.
  if (c.boundary)
    for (const side of [-1, 1])
      for (const row of [0, 1])
        for (let s = row * 2; s < road.length; s += pick(r, c.boundary.gap)) {
          if (r() < 0.04 || edged(s, side) || !open(s, side)) continue
          const i = Math.min(road.pts.length - 1, Math.round(s / STEP)), p = road.pts[i], f = road.fwd[i]
          const lat = side * (road.half[i] + pick(r, c.boundary.offset) + row * 2.5), rock = r() < c.boundary.rock
          if (clear(p.x - f.z * lat, p.z + f.x * lat, 2.5)) props.push([round(s), round(lat), rock ? 4 : 3, round(rock ? 1 + 0.5 * r() : 0.8 + 0.4 * r())]) // 3/4: tree-line tree/rock
        }
  // Spectators: at the start and finish, on the inside of hairpins, at set pieces and now and then,
  // never on a rail (drop) side or a lake side. Behind a wall they need no tape (the game adds tape).
  const crowds: Stage['crowds'] = []
  const crowd = (s: number, side: number, n: number) => {
    const kind = walls.find(([sd, a, b]) => sd === side && s >= a && s <= b)
    if (s < 10 || s > road.length - 10 || !open(s, side) || (kind && c.edge?.type === 'rail') || crowds.some(([q, sd]) => sd === side && Math.abs(q - s) < 25)) return
    crowds.push([round(s), side, n])
  }
  for (const side of [-1, 1]) {
    crowd(RUNOFF - 8, side, 18)
    crowd(road.length - RUNOFF + 12, side, 18)
  }
  for (const tc of turns) if (tc.grade <= 3 && r() < 0.8) crowd(((tc.i + tc.e) / 2) * STEP, tc.dir, 10 + Math.floor(r() * 10))
  for (const [kind, a, b] of pieces) if (kind !== 'lake') for (const side of [-1, 1]) crowd((a + b) / 2, side, 12 + Math.floor(r() * 9))
  for (let s = 150; s < road.length - 150; s += 160) if (r() < 0.7) crowd(s + pick(r, [-50, 50]), r() < 0.5 ? -1 : 1, 6 + Math.floor(r() * 10))
  // Rocks are still rolled, so every stage keeps its layout, but not shipped: they looked bad (D88).
  return { walls, props: props.filter(([, , kind]) => kind !== 1 && kind !== 4), patches: patches.sort((a, b) => a[0] - b[0]), pieces, crowds: crowds.sort((a, b) => a[0] - b[0]) }
}

// Where the stage crosses itself (D80): road parts more than ALONG apart passing within a road width
// of each other (the acceptance check already makes them STACK m apart in height). The upper part
// becomes a bridge, or the lower part a tunnel once it runs TUNNEL m below, over the stretch within
// SPAN m of the other road; tunnels run 10 m further each way so their mouths sit in the hillside.
function structures(road: Road, index: RoadIndex): Stage['structures'] {
  const out: Stage['structures'] = [], n = road.pts.length
  // Close pairs, grouped per crossing; each crossing is decided at its closest pair.
  const crossings: { i: number; j: number; d: number }[] = []
  for (let i = 0; i < n; i++) {
    const p = road.pts[i]
    for (const j of index.near(p.x, p.z, 12)) {
      const q = road.pts[j], d = Math.hypot(p.x - q.x, p.z - q.z)
      if (j <= i || (j - i) * STEP <= ALONG || d > road.half[i] + road.half[j] + 2) continue
      const same = crossings.find((x) => Math.abs(x.i - i) < 40 && Math.abs(x.j - j) < 40)
      if (!same) crossings.push({ i, j, d })
      else if (d < same.d) Object.assign(same, { i, j, d })
    }
  }
  // Closest first; a shallow crossing can leave a second group inside the first one's structure.
  for (const { i, j } of crossings.sort((x, y) => x.d - y.d)) {
    if (out.some(([, a, b]) => (i * STEP >= a && i * STEP <= b) || (j * STEP >= a && j * STEP <= b))) continue
    const p = road.pts[i], q = road.pts[j]
    const tunnel = Math.abs(p.y - q.y) >= TUNNEL, iUpper = p.y > q.y
    const own = tunnel !== iUpper ? i : j, other = own === i ? j : i
    const gap = (k: number) => {
      let d = Infinity
      for (let m = Math.max(0, other - 40); m <= Math.min(n - 1, other + 40); m++) d = Math.min(d, Math.hypot(road.pts[k].x - road.pts[m].x, road.pts[k].z - road.pts[m].z))
      return d
    }
    let a = own, b = own
    while (a > 0 && gap(a - 1) < SPAN) a--
    while (b < n - 1 && gap(b + 1) < SPAN) b++
    const ext = tunnel ? 10 / STEP : 0
    out.push([tunnel ? 'tunnel' : 'bridge', round(Math.max(0, a - ext) * STEP), round(Math.min(n - 1, b + ext) * STEP)])
  }
  return out.sort((x, y) => x[1] - y[1])
}

// Reference pace along a stored stage (used by the game for split times and the top-speed target):
// time from the start line at every sample, and the fastest reference speed, m/s.
export function pace(st: Stage, c: Country) {
  const road = sampleRoad(st.points, st.width, st.length)
  const mu = SURFACES[c.surface].mu * REF.grip
  const { v, to } = drive(road, st, c, mu)
  const t = new Float32Array(road.pts.length)
  for (let i = RUN; i < to; i++) t[i + 1] = t[i] + legTime(v, i)
  for (let i = to + 1; i < t.length; i++) t[i] = t[to]
  return { t, vmax: Math.max(...v.slice(RUN, to)), start: RUN, finish: to }
}

// Long road (D130): `def.sectors` sectors, each laid out and checked like a stage and kept clear of
// the sectors before it, chained end to start (every sector ends heading straight on, so a plain
// shift joins them) with the heights blended over the join. Every third sector carries the
// country's set piece. Splits sit on the straight at each join; notes and the reference time are
// worked out on the whole road.
export function generateRoad(c: Country, def: RoadDef) {
  const mu = SURFACES[c.surface].mu * REF.grip
  const cells = new Map<string, number[][]>() // placed samples so far, by 20 m cell
  const key = (x: number, z: number) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`
  const parts: { st: Stage; dx: number; dy: number; dz: number }[] = []
  const reports: ReturnType<typeof generate>['report'][] = []
  let end = [0, 0, 0], placed = 0
  for (let k = 0; k < def.sectors; k++) {
    const sc: Country = {
      ...c,
      pieces: k % 3 === 1 ? c.pieces : undefined,
      counts: Object.fromEntries(Object.entries(c.counts ?? {}).map(([n, [lo, hi]]) => [n, [Math.floor(lo / 2), hi]])),
    }
    const from = end
    // Clear of every earlier sector, except the run next to the join.
    const away = (road: Road) => {
      const dx = from[0] - road.pts[0].x, dz = from[2] - road.pts[0].z
      for (let i = ALONG / STEP; i < road.pts.length; i += 2) {
        const x = road.pts[i].x + dx, z = road.pts[i].z + dz
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++)
            for (const [px, pz, n] of cells.get(key(x + a * 20, z + b * 20)) ?? [])
              if (n < placed - ALONG / STEP && Math.hypot(px - x, pz - z) < CLEAR) return ['too close to an earlier sector']
      }
      return []
    }
    const o = generate(sc, { id: `${def.id}-${k + 1}`, name: def.name, seed: def.seed * 100 + k, time: def.time }, { chain: true, extra: away, tries: 400, candidates: 3 })
    reports.push(o.report)
    if (!o.stage) return { road: undefined, reports }
    const st = o.stage, n = st.points.length / 3
    const dx = from[0] - st.points[0], dy = from[1] - st.points[1], dz = from[2] - st.points[2]
    const road = sampleRoad(st.points, st.width, st.length)
    road.pts.forEach((p, i) => {
      const x = p.x + dx, z = p.z + dz, list = cells.get(key(x, z))
      if (list) list.push([x, z, placed + i])
      else cells.set(key(x, z), [[x, z, placed + i]])
    })
    placed += road.pts.length
    parts.push({ st, dx, dy, dz })
    end = [st.points[3 * n - 3] + dx, st.points[3 * n - 2] + dy, st.points[3 * n - 1] + dz]
  }

  // Control points end to start (each sector's first point is the last one's twin), joins smoothed.
  const points: number[] = [], width: number[] = [], starts: number[] = []
  parts.forEach(({ st, dx, dy, dz }, k) => {
    starts.push(Math.max(0, points.length / 3 - 1))
    for (let j = k ? 1 : 0; j < st.points.length / 3; j++) {
      points.push(st.points[3 * j] + dx, st.points[3 * j + 1] + dy, st.points[3 * j + 2] + dz)
      width.push(st.width[j])
    }
  })
  const W = Math.round(RUNOFF / CTRL), y = (j: number) => points[3 * j + 1]
  for (const J of starts.slice(1)) {
    // Cubic from the height and grade 60 m before the join to those 60 m after it.
    const a = J - W, b = J + W, L = (b - a) * CTRL, y0 = y(a), y1 = y(b), g0 = (y(a) - y(a - 1)) / CTRL, g1 = (y(b + 1) - y(b)) / CTRL
    for (let j = a + 1; j < b; j++) {
      const t = (j - a) / (b - a), t2 = t * t, t3 = t2 * t
      points[3 * j + 1] = (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * L * g0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * L * g1
    }
  }
  for (let i = 0; i < points.length; i++) points[i] = round(points[i])
  const at = controlDistances(points)
  const total = at[at.length - 1]
  // Sector distances onto the whole road.
  const maps = parts.map(({ st }, k) => {
    const s0 = at[starts[k]], s1 = k + 1 < parts.length ? at[starts[k + 1]] : total, f = (s1 - s0) / st.length
    return (s: number) => round(s0 + s * f)
  })
  const all = <T,>(get: (st: Stage) => T[], move: (x: T, m: (s: number) => number) => T) => parts.flatMap(({ st }, k) => get(st).map((x) => move(x, maps[k])))
  const st: Stage = {
    id: def.id,
    country: c.id,
    seed: def.seed,
    length: 0,
    points,
    width,
    walls: all((s) => s.walls, ([side, a, b], m) => [side, m(a), m(b)]),
    patches: all((s) => s.patches, ([a, b, id], m) => [m(a), m(b), id]),
    pieces: all((s) => s.pieces, ([kind, a, b, side], m) => [kind, m(a), m(b), side]),
    structures: all((s) => s.structures, ([kind, a, b], m) => [kind, m(a), m(b)]),
    crowds: all((s) => s.crowds, ([s, side, n], m) => [m(s), side, n]),
    props: all((s) => s.props, ([s, lat, kind, scale], m) => [m(s), lat, kind, scale]),
    notes: [],
    notesRev: [],
    ref: 0,
    refRev: 0,
    // 35 m before the join, so the whole card moment (D121) stays on the 120 m straight.
    splits: starts.slice(1).map((j) => round(at[j] - 35)),
  }
  const road = sampleRoad(st.points, st.width)
  st.length = road.length
  // A sector checked its trees against its own road only; one standing on another sector's road goes.
  const index = new RoadIndex(road), n = road.pts.length
  st.props = st.props.filter(([s, lat]) => {
    const i = Math.min(n - 1, Math.round(s / STEP)), p = road.pts[i], f = road.fwd[i], x = p.x - f.z * lat, z = p.z + f.x * lat
    return index.near(x, z, 12).every((j) => Math.hypot(road.pts[j].x - x, road.pts[j].z - z) > road.half[j] + 2.5)
  })
  const d = drive(road, st, c, mu)
  Object.assign(st, { notes: d.notes, ref: d.ref, refRev: d.ref })
  return { road: st, reports }
}

// Jump test road (D141): a straight gravel run with one jump of each kind, 250 m apart, for trying the
// jump physics: hop, crest, rally jump, kicker, table-top, step-down, double crest, big jump, a jump
// into a corner and a compression. Built like a road (notes and reference pace from drive()), no
// splits or events; the game opens it with ?race=jump-test.
export function jumpTest(c: Country): Stage {
  const gauss = (h: number, w: number) => (d: number) => h * Math.exp(-((d / w) ** 2))
  // Height profile of each feature around its own centre, m.
  const kicker = (d: number) => (d < -15 || d > 6 ? 0 : d < 0 ? 1.6 * (1 + d / 15) : 1.6 * (1 - d / 6))
  const table = (d: number) => (d < -14 ? 0 : d < 0 ? 2 * (1 + d / 14) : d < 25 ? 2 : d < 31 ? 2 * (1 - (d - 25) / 6) : 0)
  const features: { at: number; y: (d: number) => number }[] = [
    { at: 300, y: gauss(1, 12) }, // hop
    { at: 550, y: gauss(2, 10) }, // crest
    { at: 800, y: gauss(3, 9) }, // rally jump
    { at: 1050, y: kicker }, // short steep ramp, sharp drop
    { at: 1300, y: table }, // table-top: fly off a plateau
    { at: 1550, y: (d) => (d < 0 ? 0 : -Math.min(4, d * 0.5)) }, // step-down: the road falls 4 m and stays there
    { at: 1800, y: (d) => gauss(1.8, 8)(d) + gauss(1.8, 8)(d - 35) }, // double crest
    { at: 2100, y: gauss(3.8, 12) }, // big jump
    { at: 2400, y: gauss(2.5, 9) }, // jump into a right-hander 50 m on
    { at: 2700, y: gauss(-2, 12) }, // compression
  ]
  const len = 3000, pts: number[][] = []
  let x = 0, z = 0, h = 0
  for (let s = 0; s <= len; s++) {
    let y = 0
    for (const f of features) y += f.y(s - f.at)
    const k = s > 2450 && s < 2450 + 40 * Math.PI / 2 ? 1 / 40 : 0 // the 90° right-hander after the corner jump
    pts.push([x, y, z])
    h -= k
    x += Math.sin(h)
    z += Math.cos(h)
  }
  const points: number[] = [], width: number[] = []
  for (let s = 0; s <= len; s += CTRL) {
    points.push(round(pts[s][0]), round(pts[s][1]), round(pts[s][2]))
    width.push(7)
  }
  const road = sampleRoad(points, width)
  const props: Stage['props'] = [], crowds: Stage['crowds'] = []
  for (let s = 20; s < road.length - 20; s += 7) for (const side of [-1, 1]) props.push([s, side * (7 + (s * 13 % 9)), 0, 1])
  for (const f of features) for (const side of [-1, 1]) crowds.push([f.at + 25, side, 12])
  const st: Stage = { id: 'jump-test', country: c.id, seed: 1, length: road.length, points, width, walls: [], patches: [], pieces: [], structures: [], crowds, props, notes: [], notesRev: [], ref: 0, refRev: 0, splits: [] }
  const d = drive(road, st, c, SURFACES[c.surface].mu * REF.grip)
  return Object.assign(st, { notes: d.notes, ref: d.ref, refRev: d.ref })
}

// Drift test road (D149): flat Italian tarmac, 9 m wide, about 2.8 km of sweepers both ways, S-bends,
// two hairpins (18 m radius), one 300 m straight and a walled section; trees stand well back for
// run-off. No splits or events; the game opens it with ?race=drift-test.
export function driftTest(c: Country): Stage {
  // Segments: length m, turn in degrees (positive right), walls on both sides.
  const plan: [number, number, boolean?][] = [
    [200, 0], [160, 90], [70, 0], [140, -90], [80, 0], // sweepers
    [50, 70], [50, -70], [50, 70], [50, -70], [100, 0], // S-bends
    [57, 180], [120, 0], // hairpin
    [50, -50, true], [40, 0, true], [50, 50, true], [40, 0, true], // walled section
    [300, 0], [57, -180], [100, 0], // the straight, hairpin
    [190, 120], [80, 0], [60, -60], [60, 60], [60, -60], [80, 0], [130, -60], [90, 0], [100, 90], [200, 0],
  ]
  const pts: number[][] = [], walls: Stage['walls'] = []
  let x = 0, z = 0, h = 0
  for (const [len, deg, wall] of plan) {
    if (wall) walls.push([-1, pts.length, pts.length + len], [1, pts.length, pts.length + len])
    for (let d = 0; d < len; d++) {
      pts.push([x, 0, z])
      h -= (deg * Math.PI) / 180 / len
      x += Math.sin(h)
      z += Math.cos(h)
    }
  }
  const points: number[] = [], width: number[] = []
  for (let s = 0; s < pts.length; s += CTRL) {
    points.push(round(pts[s][0]), 0, round(pts[s][2]))
    width.push(9)
  }
  const road = sampleRoad(points, width)
  const props: Stage['props'] = []
  for (let s = 20; s < road.length - 20; s += 7) for (const side of [-1, 1]) props.push([s, side * (11 + (s * 13 % 9)), 0, 1])
  const st: Stage = { id: 'drift-test', country: c.id, seed: 1, length: road.length, points, width, walls, patches: [], pieces: [], structures: [], crowds: [], props, notes: [], notesRev: [], ref: 0, refRev: 0, splits: [] }
  const d = drive(road, st, c, SURFACES[c.surface].mu * REF.grip)
  return Object.assign(st, { notes: d.notes, ref: d.ref, refRev: d.ref })
}
