// Model import (D94): approved Codex batch 3 output from assets/incoming/ into what the game loads:
// public/data/models.json (hazards, generic upgrade parts, each car's unique parts) with their atlases,
// the gearbox-line liveries listed in public/data/cars/<id>.json, and the portraits, all copied to
// public/textures/. Codex models use x = the object's right; the game's +x is the left, so x is
// mirrored and the triangle winding swapped, as in import-cars.mjs. Triangle budgets are checked.
// Run: npm run models (after npm run cars)
import fs from 'node:fs'

const NAMES = { golf: 'wolf', civic: 'civil', ae86: 'kurolla', skoda: 'felicity' }
const LIMIT = { hazard: 120, log: 80, hay: 40, part: 90, unique: 70 }
const PORTRAITS = ['jurgen', 'heike', 'kenji', 'tom', 'yui', 'goro', 'pavel', 'marta', 'rival_italy', 'rival_poland', 'rival_mexico', 'rival_france', 'rival_sweden']

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const copy = (from, to = from.split('/').pop()) => fs.copyFileSync(from, `public/textures/${to}`)
const mirror = ({ positions, uvs }) => {
  const p = positions.slice(), t = uvs.slice()
  for (let i = 0; i < p.length; i += 3) p[i] = -p[i]
  for (let k = 0; k < p.length / 9; k++) {
    for (let c = 0; c < 3; c++) [p[k * 9 + 3 + c], p[k * 9 + 6 + c]] = [p[k * 9 + 6 + c], p[k * 9 + 3 + c]]
    for (let c = 0; c < 2; c++) [t[k * 6 + 2 + c], t[k * 6 + 4 + c]] = [t[k * 6 + 4 + c], t[k * 6 + 2 + c]]
  }
  return { positions: p, uvs: t }
}
function set(file, atlas, limit) {
  const meshes = {}
  for (const [name, m] of Object.entries(read(file))) {
    const tris = m.positions.length / 9
    if (tris > limit(name) || m.uvs.length !== (m.positions.length / 3) * 2 || m.uvs.some((v) => v < 0 || v > 1)) throw new Error(`${file} ${name}: ${tris} triangles or bad UVs`)
    meshes[name] = mirror(m)
  }
  return { atlas, meshes }
}

const models = {
  hazards: set('assets/incoming/hazards/hazards.json', 'hazards.png', (n) => (n === 'log' ? LIMIT.log : n === 'hay' ? LIMIT.hay : LIMIT.hazard)),
  parts: set('assets/incoming/parts/parts.json', 'parts.png', () => LIMIT.part),
  cars: {},
}
copy('assets/incoming/hazards/hazards.png')
copy('assets/incoming/parts/parts.png')
for (const [id, name] of Object.entries(NAMES)) {
  const dir = `assets/incoming/cars/${id}`
  models.cars[id] = set(`${dir}/${id}_parts.json`, `car_${name}_parts.png`, () => LIMIT.unique)
  copy(`${dir}/car_${name}_parts.png`)
  const liveries = [1, 3, 5].map((l) => `car_${name}_livery_l${l}.png`)
  for (const f of liveries) copy(`${dir}/${f}`)
  const car = read(`public/data/cars/${id}.json`)
  car.liveries = liveries
  fs.writeFileSync(`public/data/cars/${id}.json`, JSON.stringify(car))
}
for (const p of PORTRAITS) copy(`assets/incoming/portraits/portrait_${p}.png`)
fs.writeFileSync('public/data/models.json', JSON.stringify(models))
const count = (s) => Object.keys(s.meshes).length
console.log(`models.json: ${count(models.hazards)} hazards, ${count(models.parts)} parts, ${Object.values(models.cars).map(count).join('/')} unique parts; ${PORTRAITS.length} portraits; 12 liveries`)
