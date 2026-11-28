// Long-road generator runner (D130): reads the roads of public/data/countries.json, writes
// public/data/roads/<id>.json with the field's reference score per sector (D157), prints each
// sector's checks, and draws the map sheet toolbox/road-maps.html, plus the jump and drift test
// roads. Run: npm run roads [road id…]   (no ids: all 15 and both test roads)
import fs from 'node:fs'
import { createServer } from 'vite'
import * as THREE from 'three'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const load = (m) => server.ssrLoadModule(m)
const { generateRoad, jumpTest, driftTest } = await load('/src/stage/generate.ts')
const { Track } = await load('/src/track.ts')
const { Car, carLook } = await load('/src/car.ts')
const { Autopilot, SKILLS, race } = await load('/src/autopilot.ts')
const { Score } = await load('/src/score.ts')
const { rng } = await load('/src/ps1.ts')
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const countries = read('public/data/countries.json'), rules = read('public/data/rules.json'), golf = read('public/data/cars.json')[0]
const looks = { [golf.id]: carLook(read(`public/data/cars/${golf.id}.json`), new THREE.Texture()) }

// The field's reference score (D157): the drift autopilot, skill good, in a Golf at upgrade level 0
// with no trait or cards, dry, scored as in a race. A sector it did not finish gets the mean of the others.
function reference(road, country) {
  const track = new Track(road, country, {})
  const car = new Car(track, golf, looks)
  car.setSpec(golf, {})
  car.dmgRules = rules.damage
  car.rand = rng(1)
  car.idx = track.startIdx
  car.reset()
  const r = race(track, car, new Autopilot(track, car, SKILLS.good, 0.8 + 0.1 * golf.grip), new Score(track), road.splits ?? [])
  track.dispose()
  const n = (road.splits?.length ?? 0) + 1, mean = r.sectors.reduce((a, b) => a + b, 0) / Math.max(1, r.sectors.length)
  road.scores = Array.from({ length: n }, (_, k) => Math.round(r.sectors[k] ?? mean))
  return `reference ${road.scores.reduce((a, b) => a + b, 0)} pts in ${Number.isFinite(r.time) ? `${(r.time / 60).toFixed(1)} min` : r.wrecked ? 'WRECKED' : 'TIME OUT'}, ${r.resets} resets`
}
const only = process.argv.slice(2)
let failed = 0
fs.mkdirSync('public/data/roads', { recursive: true })
for (const c of countries)
  for (const def of c.roads) {
    if (only.length && !only.includes(def.id)) continue
    const t0 = Date.now(), { road, reports } = generateRoad(c, def)
    const bad = reports.find((r) => r.result !== 'pass')
    if (!road) {
      console.log(`${def.id}: FAILED at sector ${reports.length}: ${bad?.result} (${((Date.now() - t0) / 1000).toFixed(0)} s)`)
      failed++
      continue
    }
    const ref = reference(road, c)
    console.log(`${def.id}: ${(road.length / 1000).toFixed(1)} km, ref ${(road.ref / 60).toFixed(1)} min, ${road.splits.length} splits, ${road.notes.length} notes, ${ref} (${((Date.now() - t0) / 1000).toFixed(0)} s)`)
    fs.writeFileSync(`public/data/roads/${def.id}.json`, JSON.stringify(road))
  }
// The test roads: jump (D141, Poland's gravel, ?race=jump-test) and drift (D149, Italy's tarmac, ?race=drift-test).
for (const [id, make, country] of [['jump-test', jumpTest, 'poland'], ['drift-test', driftTest, 'italy']]) {
  if (only.length && !only.includes(id)) continue
  const c = countries.find((x) => x.id === country), road = make(c)
  console.log(`${id}: ${reference(road, c)}`)
  fs.writeFileSync(`public/data/roads/${id}.json`, JSON.stringify(road))
}
await server.close()
writeMaps()
if (failed) {
  console.error(`${failed} road(s) failed`)
  process.exit(1)
}

// One page, 3 maps per row: road from above with set pieces, patches, structures and splits, plus
// the elevation profile.
function writeMaps() {
  const data = countries.map((c) => ({
    name: c.name,
    roads: c.roads.filter((d) => fs.existsSync(`public/data/roads/${d.id}.json`)).map((d) => {
      const st = JSON.parse(fs.readFileSync(`public/data/roads/${d.id}.json`, 'utf8'))
      return {
        id: st.id, name: d.name, length: st.length, ref: st.ref, splits: st.splits,
        xz: st.points.filter((_, i) => i % 3 !== 1).filter((_, i) => i % 4 < 2).map(Math.round),
        y: st.points.filter((_, i) => i % 6 === 1).map(Math.round),
        notes: st.notes.map((n) => [n.s, n.grade, n.mods.includes('jump') ? 2 : 0]),
        pieces: st.pieces, patches: st.patches, structures: st.structures,
      }
    }),
  }))
  fs.writeFileSync('toolbox/road-maps.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Road maps</title>
<style>
  :root { --bg: #f4f1ea; --card: #fff; --ink: #1d1d1b; --muted: #6b675f; --line: #ddd7cb; }
  @media (prefers-color-scheme: dark) { :root { --bg: #16161a; --card: #222228; --ink: #ecebe6; --muted: #a09d94; --line: #34343c; } }
  body { margin: 0; padding: 24px 16px; background: var(--bg); color: var(--ink); font: 13px/1.4 ui-sans-serif, system-ui, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; } p.sub { margin: 0 0 16px; color: var(--muted); }
  table { border-collapse: separate; border-spacing: 8px; width: 100%; table-layout: fixed; }
  th { text-align: left; font-size: 15px; padding: 14px 0 0; }
  td { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 8px; vertical-align: top; }
  canvas { width: 100%; display: block; } .id { font-weight: 600; } .meta { color: var(--muted); font-size: 12px; } .wrap { overflow-x: auto; }
</style></head><body>
<h1>Kit Car Rally: road maps</h1>
<p class="sub">15 long roads (start = green square, finish = chequer, splits = cyan dots, hairpins red, jumps orange). Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} by npm run roads.</p>
<div class="wrap"><table id="t"></table></div>
<script>
const DATA = ${JSON.stringify(data)}
const PIECE = { village: '#a0522d', switchbacks: '#7a5cff', lake: '#6cf', jump: '#f80', splash: '#26f' }
const PATCH = { snow: '#3cf', ice: '#3cf', water: '#26f' }
const dark = matchMedia('(prefers-color-scheme: dark)').matches
const t = document.getElementById('t')
for (const c of DATA) {
  t.insertAdjacentHTML('beforeend', '<tr><th colspan="3">' + c.name + '</th></tr>')
  const tr = document.createElement('tr')
  for (const st of c.roads) {
    const td = document.createElement('td'), cv = document.createElement('canvas')
    cv.width = 700; cv.height = 900
    td.append(cv)
    const corners = st.notes.filter((n) => n[1]).length, hair = st.notes.filter((n) => n[1] === 1).length, jumps = st.notes.filter((n) => n[2] === 2).length
    td.insertAdjacentHTML('beforeend', '<div class="id">' + st.id + ' · ' + st.name + '</div><div class="meta">' + (st.length / 1000).toFixed(1) + ' km · ref ' + (st.ref / 60).toFixed(1) + ' min · ' + st.splits.length + ' splits · ' + corners + ' corners · ' + hair + ' hairpins · ' + jumps + ' jumps · ' + st.pieces.length + ' set pieces · ' + st.structures.length + ' bridges/tunnels</div>')
    tr.append(td)
    draw(cv, st)
  }
  t.append(tr)
}
function draw(cv, st) {
  const g = cv.getContext('2d'), W = cv.width, P = 20, mapH = 760
  const xs = [], zs = []
  for (let i = 0; i < st.xz.length; i += 2) { xs.push(st.xz[i]); zs.push(st.xz[i + 1]) }
  const minx = Math.min(...xs), maxx = Math.max(...xs), minz = Math.min(...zs), maxz = Math.max(...zs)
  const sc = Math.min((W - 2 * P) / (maxx - minx || 1), (mapH - 2 * P) / (maxz - minz || 1))
  const ox = (W - (maxx - minx) * sc) / 2, oz = (mapH - (maxz - minz) * sc) / 2
  const at = (i) => [ox + (maxx - xs[i]) * sc, oz + (maxz - zs[i]) * sc]
  const idx = (s) => Math.max(0, Math.min(xs.length - 1, Math.round((s / st.length) * (xs.length - 1))))
  const path = (a, b, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (let i = idx(a); i <= idx(b); i++) { const [x, y] = at(i); i === idx(a) ? g.moveTo(x, y) : g.lineTo(x, y) } g.stroke() }
  path(0, st.length, dark ? '#bbb' : '#444', 2)
  for (const [a, b, s] of st.patches) path(a, b, PATCH[s], 5)
  for (const [k, a, b] of st.pieces) path(a, b, PIECE[k], 7)
  for (const [k, a, b] of st.structures) { path(a, b, k === 'bridge' ? '#000' : '#fff', 8); path(a, b, k === 'bridge' ? '#fff' : '#000', 4) }
  for (const [s, grade, lift] of st.notes) {
    const [x, y] = at(idx(s))
    if (grade === 1) { g.fillStyle = '#d33'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill() }
    if (lift) { g.fillStyle = '#f80'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill() }
  }
  for (const s of st.splits) { const [x, y] = at(idx(s)); g.fillStyle = '#0bd'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke() }
  const [sx, sy] = at(0), [fx, fy] = at(xs.length - 1)
  g.fillStyle = '#1a1'; g.fillRect(sx - 7, sy - 7, 14, 14)
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { g.fillStyle = (a + b) % 2 ? '#fff' : '#000'; g.fillRect(fx - 7 + a * 7, fy - 7 + b * 7, 7, 7) }
  g.fillStyle = dark ? '#aaa' : '#666'; g.fillRect(P, mapH - 10, 1000 * sc, 3); g.font = '16px system-ui'; g.fillText('1 km', P + 1000 * sc + 8, mapH - 3)
  const top = mapH + 14, h = cv.height - top - 10, ymin = Math.min(...st.y), ymax = Math.max(...st.y)
  g.strokeStyle = dark ? '#8c8' : '#2a7a2a'; g.lineWidth = 2; g.beginPath()
  st.y.forEach((v, i) => { const x = P + (i / (st.y.length - 1)) * (W - 2 * P), y = top + h - ((v - ymin) / (ymax - ymin || 1)) * h; i ? g.lineTo(x, y) : g.moveTo(x, y) })
  g.stroke(); g.fillStyle = dark ? '#aaa' : '#666'; g.textAlign = 'right'; g.fillText('height range ' + (ymax - ymin).toFixed(0) + ' m', W - P, top + 16); g.textAlign = 'left'
}
</script></body></html>
`)
}
