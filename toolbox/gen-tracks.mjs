// Track list (D120, D127): the 15 races in public/data/tracks.json, one long road each from
// public/data/roads/, in the interleaved order of design.md §4 (every country easy, then medium,
// then hard), with the field and its pace. Run: npm run tracks (after npm run roads)
import fs from 'node:fs'

// Country per race and its recommended average upgrade level; the n-th visit to a country drives its n-th road.
const TRACKS = [
  ['italy', 0], ['poland', 0], ['mexico', 1], ['france', 1], ['sweden', 1],
  ['italy', 1], ['poland', 2], ['mexico', 2], ['france', 2], ['sweden', 2],
  ['italy', 3], ['poland', 3], ['mexico', 3], ['france', 3], ['sweden', 3],
]
// Field leader's pace as a share of the stage reference time (D37: the reference is at upgrade level 0),
// per recommended level. Set in step 9 from the autopilot (D97): a decent phone player (the "good"
// autopilot plus 6% for touch steering) at the recommended level drives about 3% under the leader,
// which is around the rival, so a podium needs a clean run.
// Long races (D120): damage adds up over 15–20 min, so the harder tracks' field is eased a little.
const PACE = [1.125, 1.108, 1.1, 1.095]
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

const countries = JSON.parse(fs.readFileSync('public/data/countries.json', 'utf8'))
const problems = []
const tracks = TRACKS.map(([country, level], k) => {
  const r = rng(1000 + k * 17)
  const road = countries.find((c) => c.id === country).roads[Math.floor(k / 5)]
  const file = `public/data/roads/${road.id}.json`
  if (!fs.existsSync(file)) problems.push(`${road.id}: no road file (npm run roads)`)
  const local = DRIVERS[country], abroad = [...DRIVERS.abroad].sort(() => r() - 0.5)
  const others = [...local.slice(1).sort(() => r() - 0.5).slice(0, 5), ...abroad.slice(0, 3)].sort(() => r() - 0.5)
  others.splice(RIVAL, 0, local[0])
  const field = others.map(([driver, nat], i) => ({ name: driver, nat, skill: SKILL[i] }))
  console.log(`${String(k + 1).padStart(2)} ${road.name.padEnd(22)} ${road.id}`)
  return { id: road.id, no: k + 1, name: road.name, country, road: road.id, level, pace: Math.round(PACE[level] * COUNTRY_PACE[country] * (EASE[k + 1] ?? 1) * 1000) / 1000, rival: RIVAL, field }
})
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
fs.writeFileSync('public/data/tracks.json', JSON.stringify(tracks))
console.log('wrote public/data/tracks.json')
