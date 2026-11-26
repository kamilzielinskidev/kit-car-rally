// Route-map generator (D18, D20, D60, design.md §4–5): builds the 15 tracks in public/data/tracks.json
// from the stage files. Each track is a fixed branching map: rows ordered by difficulty, 2–3 nodes per
// row (one Power Stage node on the last row), every stage variant (stage × direction) at most once per
// map, links that never cross, every node reachable. Prints a check per track; nothing is written if
// one fails. Run: npm run tracks
import fs from 'node:fs'

// design.md §4: number, village, country, rows (= stages per run), recommended average upgrade level.
const TRACKS = [
  ['apricale', 'Apricale', 'italy', 8, 0], ['paprotki', 'Paprotki', 'poland', 8, 0], ['otates', 'Otates', 'mexico', 8, 1],
  ['la-breole', 'La Bréole', 'france', 8, 1], ['rammen', 'Rämmen', 'sweden', 8, 1], ['baiardo', 'Baiardo', 'italy', 9, 1],
  ['babki', 'Babki', 'poland', 9, 2], ['el-chocolate', 'El Chocolate', 'mexico', 9, 2], ['saint-disdier', 'Saint-Disdier', 'france', 9, 2],
  ['vargasen', 'Vargåsen', 'sweden', 9, 2], ['triora', 'Triora', 'italy', 10, 3], ['stanczyki', 'Stańczyki', 'poland', 10, 3],
  ['guanajuatito', 'Guanajuatito', 'mexico', 10, 3], ['saint-leger', 'Saint-Léger-les-Mélèzes', 'france', 10, 3], ['syssleback', 'Sysslebäck', 'sweden', 10, 3],
]
// Field leader's pace as a share of the stage reference time (D37: the reference is at upgrade level 0),
// per recommended level. Set in step 9 from the autopilot (D97): a decent phone player (the "good"
// autopilot plus 6% for touch steering) at the recommended level drives about 3% under the leader,
// which is around the rival, so a podium needs a clean run.
const PACE = [1.125, 1.108, 1.093, 1.079]
// The reference (an ideal grip-limited lap) sits closer to what a driver can do in some countries than
// others: snow is harder to drive near the limit, and Italy's walls cost time in real runs. Measured
// with the autopilot in step 9.
const COUNTRY_PACE = { italy: 1.02, poland: 1, mexico: 0.995, france: 0.995, sweden: 1.022 }
// The first rallies teach the game (D44): a slower field there, so a new player is not stuck early.
const EASE = { 1: 1.03, 2: 1.015, 3: 1.02, 4: 1.01 }
// Field of 9 (design.md §5): the leader at the track's pace, the slowest 17% behind (spread widened in
// the step 9 review so one touch tier or upgrade level moves a few places, not podium or nothing). The rival is
// the third fastest, so beating the rival over the run is about a podium (D58).
const SKILL = [1, 1.02, 1.04, 1.06, 1.08, 1.1, 1.12, 1.14, 1.17]
const RIVAL = 2

// Fictional drivers; the rival of each country comes first and appears on all three of its tracks.
const DRIVERS = {
  italy: [['Enzo Ribaldi', 'ITA'], ['Marco Bellandi', 'ITA'], ['Giulia Moretti', 'ITA'], ['Paolo Cassani', 'ITA'], ['Luca Ferrandi', 'ITA'], ['Sandro Velluti', 'ITA']],
  poland: [['Marek Sobczyk', 'POL'], ['Tomasz Wierzba', 'POL'], ['Anna Zielna', 'POL'], ['Piotr Kalinek', 'POL'], ['Krzysztof Duda', 'POL'], ['Jerzy Malak', 'POL']],
  mexico: [['Diego Saldívar', 'MEX'], ['Rafael Ortega', 'MEX'], ['Mariana Robles', 'MEX'], ['Luis Carranza', 'MEX'], ['Héctor Ibarra', 'MEX'], ['Tomás Villegas', 'MEX']],
  france: [['Thierry Vasseur', 'FRA'], ['Julien Marchal', 'FRA'], ['Camille Bertin', 'FRA'], ['Olivier Dufresne', 'FRA'], ['Pierre Lagarde', 'FRA'], ['Lucien Arnaud', 'FRA']],
  sweden: [['Ingrid Sjöberg', 'SWE'], ['Mats Lindqvist', 'SWE'], ['Nils Ekholm', 'SWE'], ['Lars Hägg', 'SWE'], ['Johan Forsell', 'SWE'], ['Erik Dahlgren', 'SWE']],
  abroad: [['Klaus Brenner', 'GER'], ['Gareth Pryce', 'GBR'], ['Juha Kallio', 'FIN'], ['Pablo Arbizu', 'ESP'], ['Ole Haugen', 'NOR'], ['Jan Novotný', 'CZE'], ['Dirk Maes', 'BEL'], ['Rui Tavares', 'POR']],
}

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Difficulty of one stage variant: tight corners (grade 1–3 weigh 9/4/1), jumps and low-grip patches
// per minute, plus a little for length.
function difficulty(notes, ref) {
  const hard = notes.reduce((a, n) => a + (n.grade ? Math.max(0, 4 - n.grade) ** 2 : 0) + (n.mods.includes('jump') ? 3 : 0) + (n.mods.includes('Caution!') ? 2 : 0), 0)
  return (hard / ref) * 60 + ref / 30
}

const countries = JSON.parse(fs.readFileSync('public/data/countries.json', 'utf8'))
const pools = Object.fromEntries(
  countries.map((c) => {
    const stages = JSON.parse(fs.readFileSync(`public/data/stages/${c.id}.json`, 'utf8'))
    const variants = stages.flatMap((s) => [
      { stage: s.id, rev: false, ref: s.ref, d: difficulty(s.notes, s.ref) },
      { stage: s.id, rev: true, ref: s.refRev, d: difficulty(s.notesRev, s.refRev) },
    ])
    return [c.id, variants.sort((a, b) => a.d - b.d)]
  }),
)

const problems = []
const tracks = TRACKS.map(([id, name, country, rows, level], k) => {
  const r = rng(1000 + k * 17)
  const tier = Math.floor(k / 5) // 0, 1, 2: first, second, third visit to the country
  const pool = pools[country]
  // Node counts: 2 or 3 per row, the last row a single Power Stage.
  const counts = Array.from({ length: rows }, (_, i) => (i === rows - 1 ? 1 : i === 0 ? 2 : r() < 0.55 ? 3 : 2))
  while (counts.reduce((a, b) => a + b, 0) > pool.length) counts[counts.lastIndexOf(3)] = 2 // each variant once per map
  const total = counts.reduce((a, b) => a + b, 0)
  // The tier picks a window of the country's variants by difficulty: easier for the first visit.
  const from = Math.round(((pool.length - total) * tier) / 2)
  const window = pool.slice(from, from + total)
  // Fill the rows in difficulty order; a row never offers both directions of one stage.
  const fill = counts.map(() => [])
  for (const v of window) {
    const row = fill.findIndex((f, i) => f.length < counts[i] && !f.some((w) => w.stage === v.stage))
    fill[row >= 0 ? row : fill.findIndex((f, i) => f.length < counts[i])].push(v)
  }
  const map = fill.map((f) => f.sort(() => r() - 0.5).map((v) => ({ stage: v.stage, rev: v.rev, type: 'stage', next: [] })))
  // Links between rows: node i goes to the matching position in the next row, sometimes also to its
  // neighbour; any node left without a way in is linked from the nearest node above. Monotonic, so
  // links never cross.
  for (let row = 0; row < rows - 1; row++) {
    const a = map[row], b = map[row + 1], scale = (b.length - 1) / Math.max(1, a.length - 1)
    a.forEach((node, i) => {
      const j = Math.round(i * scale)
      node.next.push(j)
      const side = i * scale < j ? j - 1 : j + 1
      if (side >= 0 && side < b.length && r() < 0.45) node.next.push(side)
    })
    b.forEach((_, j) => {
      if (a.some((n) => n.next.includes(j))) return
      const i = Math.round(j / Math.max(1, scale))
      a[Math.min(a.length - 1, i)].next.push(j)
    })
    for (const node of a) node.next.sort((x, y) => x - y)
  }
  // Node types (D55, D60): one Shakedown in rows 1–3 on the shortest stage there, 1–2 Sponsor Bets in
  // the middle rows, up to 2 Repair vouchers, the Power Stage last.
  map[rows - 1][0].type = 'power'
  const early = map.slice(0, 3).flat()
  const ref = (n) => pool.find((v) => v.stage === n.stage && v.rev === n.rev).ref
  early.sort((x, y) => ref(x) - ref(y))[0].type = 'shakedown'
  const middle = map.slice(Math.floor(rows / 3), rows - 2).flat().filter((n) => n.type === 'stage')
  for (let i = 0, bets = 1 + (r() < 0.5 ? 1 : 0); i < bets && middle.length; i++) middle.splice(Math.floor(r() * middle.length), 1)[0].type = 'bet'
  const rest = map.slice(1, rows - 1).flat().filter((n) => n.type === 'stage')
  for (let i = 0; i < 2 && rest.length; i++) rest.splice(Math.floor(r() * rest.length), 1)[0].type = 'voucher'

  const local = DRIVERS[country], abroad = [...DRIVERS.abroad].sort(() => r() - 0.5)
  const others = [...local.slice(1).sort(() => r() - 0.5).slice(0, 5), ...abroad.slice(0, 3)].sort(() => r() - 0.5)
  others.splice(RIVAL, 0, local[0])
  const field = others.map(([driver, nat], i) => ({ name: driver, nat, skill: SKILL[i] }))

  // Check: every node reachable from row 0, every link valid, every variant once.
  const seen = new Set(map[0].map((_, i) => `0,${i}`))
  map.forEach((nodes, row) => nodes.forEach((n, i) => seen.has(`${row},${i}`) && n.next.forEach((j) => seen.add(`${row + 1},${j}`))))
  const nodes = map.flat()
  if (seen.size !== nodes.length) problems.push(`${id}: ${nodes.length - seen.size} unreachable node(s)`)
  if (new Set(nodes.map((n) => `${n.stage}${n.rev}`)).size !== nodes.length) problems.push(`${id}: a stage variant repeats`)
  if (map.slice(0, -1).some((row) => row.some((n) => !n.next.length))) problems.push(`${id}: dead end`)
  console.log(`${String(k + 1).padStart(2)} ${name.padEnd(24)} rows ${rows}  nodes ${nodes.length}  ${map.map((row) => row.map((n) => n.type[0]).join('')).join(' ')}`)
  return { id, no: k + 1, name, country, rows, level, pace: Math.round(PACE[level] * COUNTRY_PACE[country] * (EASE[k + 1] ?? 1) * 1000) / 1000, rival: RIVAL, field, map }
})

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
fs.writeFileSync('public/data/tracks.json', JSON.stringify(tracks))
console.log('wrote public/data/tracks.json')
