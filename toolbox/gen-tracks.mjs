// Track list (D120, D127): the 15 races in public/data/tracks.json, one long road each from
// public/data/roads/, in the interleaved order of design.md §4 (every country easy, then medium,
// then hard), with the field and its strength. Run: npm run tracks (after npm run roads)
import fs from 'node:fs'

// Country per race and its recommended average upgrade level; the n-th visit to a country drives its n-th road.
const TRACKS = [
  ['italy', 0], ['poland', 0], ['mexico', 1], ['france', 1], ['sweden', 1],
  ['italy', 1], ['poland', 2], ['mexico', 2], ['france', 2], ['sweden', 2],
  ['italy', 3], ['poland', 3], ['mexico', 3], ['france', 3], ['sweden', 3],
]
// Field leader's score as a share of the road's reference score (D157: the drift autopilot, skill
// good, in a Golf at upgrade level 0, no cards), per recommended level: upgrades and cards add
// points, so the field rises with the level. *tune* (drift plan phase 7)
const PACE = [1.05, 1.12, 1.19, 1.26]
// The first rallies teach the game (D44): a weaker field there.
const EASE = { 1: 0.9, 2: 0.94, 3: 0.95, 4: 0.97 }
// Field of 9 (D157): each driver's share of the leader's score. The rival is the third best, so
// beating the rival over the race is about a podium (D58).
const SKILL = [1, 0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79, 0.75]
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
  return { id: road.id, no: k + 1, name: road.name, country, road: road.id, level, pace: Math.round(PACE[level] * (EASE[k + 1] ?? 1) * 1000) / 1000, rival: RIVAL, field }
})
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
fs.writeFileSync('public/data/tracks.json', JSON.stringify(tracks))
console.log('wrote public/data/tracks.json')
