// Car import (D78, D82): takes the approved Codex output in assets/incoming/cars/<id>/ for every car
// in public/data/cars.json and writes what the game loads: public/data/cars/<id>.json and the livery
// and sticker textures in public/textures/. Codex models use x = the car's right; in three.js a car
// facing +z has +x on its left, so x is mirrored here (and triangle winding swapped to stay outward).
// Run: npm run cars
import fs from 'node:fs'

const NAMES = { golf: 'wolf', civic: 'civil', ae86: 'kurolla', skoda: 'felicity' }
const LIMITS = { body: 600, wheel: 32 } // design.md §13: car body ≤ 600 triangles

const mirror = ({ positions, uvs }) => {
  const p = positions.slice(), t = uvs.slice()
  for (let i = 0; i < p.length; i += 3) p[i] = -p[i]
  // Swap the 2nd and 3rd vertex of each triangle.
  for (let k = 0; k < p.length / 9; k++) {
    for (let c = 0; c < 3; c++) [p[k * 9 + 3 + c], p[k * 9 + 6 + c]] = [p[k * 9 + 6 + c], p[k * 9 + 3 + c]]
    for (let c = 0; c < 2; c++) [t[k * 6 + 2 + c], t[k * 6 + 4 + c]] = [t[k * 6 + 4 + c], t[k * 6 + 2 + c]]
  }
  return { positions: p, uvs: t }
}
const flipX = ([x, y, z]) => [-x, y, z]

fs.mkdirSync('public/data/cars', { recursive: true })
fs.mkdirSync('public/textures', { recursive: true })
for (const { id } of JSON.parse(fs.readFileSync('public/data/cars.json', 'utf8'))) {
  const dir = `assets/incoming/cars/${id}`, name = NAMES[id]
  const m = JSON.parse(fs.readFileSync(`${dir}/${id}.json`, 'utf8'))
  for (const part of ['body', 'wheel']) {
    const tris = m[part].positions.length / 9
    if (tris > LIMITS[part] || m[part].uvs.length !== (m[part].positions.length / 3) * 2) throw new Error(`${id} ${part}: ${tris} triangles or bad UVs`)
  }
  const out = {
    id,
    livery: `car_${name}_livery.png`,
    stickers: `car_${name}_stickers.png`,
    body: mirror(m.body),
    wheel: mirror(m.wheel),
    wheels: m.wheels.map(flipX), // front-left, front-right, rear-left, rear-right
    mounts: Object.fromEntries(Object.entries(m.mounts).map(([k, v]) => [k, flipX(v)])),
  }
  fs.writeFileSync(`public/data/cars/${id}.json`, JSON.stringify(out))
  for (const f of [out.livery, out.stickers]) fs.copyFileSync(`${dir}/${f}`, `public/textures/${f}`)
  console.log(id, out.body.positions.length / 9, 'body +', out.wheel.positions.length / 9, 'wheel triangles,', Object.keys(out.mounts).length, 'mounts')
}
