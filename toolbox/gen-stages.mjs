// Stage generator runner (D18, design.md §15): reads public/data/countries.json, writes
// public/data/stages/<country>.json, prints the acceptance and fun checks, and redraws the map sheet
// toolbox/stage-maps.html from the stage files. Run: npm run stages
// A country whose stages do not all pass is not written.
import fs from 'node:fs'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { generate } = await server.ssrLoadModule('/src/stage/generate.ts')
const countries = JSON.parse(fs.readFileSync('public/data/countries.json', 'utf8'))
let failed = 0
for (const c of countries) {
  const out = c.stages.map((def) => generate(c, def))
  console.log(`\n${c.name}`)
  console.table(out.map((o) => o.report))
  const bad = out.filter((o) => o.problems.length).length
  failed += bad
  if (bad) continue
  fs.mkdirSync('public/data/stages', { recursive: true })
  fs.writeFileSync(`public/data/stages/${c.id}.json`, JSON.stringify(out.map((o) => o.stage)))
}
await server.close()
writeMaps()
if (failed) {
  console.error(`${failed} stage(s) failed the acceptance check`)
  process.exit(1)
}

// One page, 6 maps per row: road from above with set pieces, patches, hairpins, jumps and crests,
// plus the elevation profile and the numbers that matter for review.
function writeMaps() {
  const data = countries.map((c) => {
    const file = `public/data/stages/${c.id}.json`
    const stages = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []
    return {
      name: c.name,
      stages: stages.map((st) => ({
        id: st.id,
        length: st.length,
        ref: st.ref,
        refRev: st.refRev,
        xz: st.points.filter((_, i) => i % 6 !== 1 && i % 3 !== 1 && i % 6 < 3).map(Math.round),
        y: st.points.filter((_, i) => i % 6 === 1).map(Math.round),
        notes: st.notes.map((n) => [n.s, n.grade, n.mods.includes('jump') ? 2 : n.mods.includes('crest') ? 1 : 0]),
        pieces: st.pieces,
        patches: st.patches,
        structures: st.structures,
      })),
    }
  })
  fs.writeFileSync('toolbox/stage-maps.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Stage maps</title>
<style>
  :root { --bg: #f4f1ea; --card: #fff; --ink: #1d1d1b; --muted: #6b675f; --line: #ddd7cb; }
  @media (prefers-color-scheme: dark) { :root { --bg: #16161a; --card: #222228; --ink: #ecebe6; --muted: #a09d94; --line: #34343c; } }
  body { margin: 0; padding: 24px 16px; background: var(--bg); color: var(--ink); font: 13px/1.4 ui-sans-serif, system-ui, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; } p.sub { margin: 0 0 16px; color: var(--muted); }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-bottom: 20px; color: var(--muted); }
  .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 5px; vertical-align: -1px; }
  table { border-collapse: separate; border-spacing: 8px; width: 100%; table-layout: fixed; }
  th { text-align: left; font-size: 15px; padding: 14px 0 0; }
  td { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 8px; vertical-align: top; }
  canvas { width: 100%; display: block; }
  .id { font-weight: 600; } .meta { color: var(--muted); font-size: 12px; }
  .wrap { overflow-x: auto; }
</style></head><body>
<h1>Kit Car Rally: stage maps</h1>
<p class="sub">60 stages, forward direction (start = green square, finish = chequer). Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} by npm run stages.</p>
<div class="legend"><span><i style="background:#d33"></i>hairpin (grade 1)</span><span><i style="background:#f80"></i>jump</span><span><i style="background:#e5c400"></i>crest</span><span><i style="background:#3cf"></i>snow / ice patch</span><span><i style="background:#26f"></i>water</span><span><i style="background:#a0522d"></i>village</span><span><i style="background:#7a5cff"></i>switchbacks</span><span><i style="background:#6cf"></i>lake side</span><span><i style="background:#f80"></i>signature jump / splash (thick)</span><span><i style="background:#fff;border:2px solid #000"></i>bridge</span><span><i style="background:#000;border:2px solid #fff"></i>tunnel</span></div>
<div class="wrap"><table id="t"></table></div>
<script>
const DATA = ${JSON.stringify(data)}
const PIECE = { village: '#a0522d', switchbacks: '#7a5cff', lake: '#6cf', jump: '#f80', splash: '#26f' }
const PATCH = { snow: '#3cf', ice: '#3cf', water: '#26f' }
const dark = matchMedia('(prefers-color-scheme: dark)').matches
const t = document.getElementById('t')
for (const c of DATA) {
  t.insertAdjacentHTML('beforeend', '<tr><th colspan="6">' + c.name + '</th></tr>')
  for (let r = 0; r < c.stages.length; r += 6) {
    const tr = document.createElement('tr')
    for (const st of c.stages.slice(r, r + 6)) {
      const td = document.createElement('td'), cv = document.createElement('canvas')
      cv.width = 520; cv.height = 520
      td.append(cv)
      const corners = st.notes.filter((n) => n[1]).length, hair = st.notes.filter((n) => n[1] === 1).length, jumps = st.notes.filter((n) => n[2] === 2).length
      td.insertAdjacentHTML('beforeend', '<div class="id">' + st.id + '</div><div class="meta">' + (st.length / 1000).toFixed(2) + ' km · ref ' + st.ref + ' s (rev ' + st.refRev + ') · ' + corners + ' corners · ' + hair + ' hairpins · ' + jumps + ' jumps' + [...st.pieces, ...st.structures].map((p) => ' · ' + p[0]).join('') + '</div>')
      tr.append(td)
      draw(cv, st)
    }
    t.append(tr)
  }
}
function draw(cv, st) {
  const g = cv.getContext('2d'), W = cv.width, P = 24, mapH = 420
  const xs = [], zs = []
  for (let i = 0; i < st.xz.length; i += 2) { xs.push(st.xz[i]); zs.push(st.xz[i + 1]) }
  const minx = Math.min(...xs), maxx = Math.max(...xs), minz = Math.min(...zs), maxz = Math.max(...zs)
  const sc = Math.min((W - 2 * P) / (maxx - minx || 1), (mapH - 2 * P) / (maxz - minz || 1))
  const ox = (W - (maxx - minx) * sc) / 2, oz = (mapH - (maxz - minz) * sc) / 2
  // x mirrored, as in the in-game minimap: the right of forward +z is -x, so corners keep their side.
  const at = (i) => [ox + (maxx - xs[i]) * sc, oz + (maxz - zs[i]) * sc]
  const idx = (s) => Math.max(0, Math.min(xs.length - 1, Math.round((s / st.length) * (xs.length - 1))))
  const path = (a, b, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (let i = idx(a); i <= idx(b); i++) { const [x, y] = at(i); i === idx(a) ? g.moveTo(x, y) : g.lineTo(x, y) } g.stroke() }
  path(0, st.length, dark ? '#bbb' : '#444', 4)
  for (const [a, b, s] of st.patches) path(a, b, PATCH[s], 7)
  for (const [k, a, b] of st.pieces) path(a, b, PIECE[k], k === 'jump' || k === 'splash' ? 11 : 8)
  for (const [k, a, b] of st.structures) { path(a, b, k === 'bridge' ? '#000' : '#fff', 12); path(a, b, k === 'bridge' ? '#fff' : '#000', 7) }
  for (const [s, grade, lift] of st.notes) {
    const [x, y] = at(idx(s))
    if (grade === 1) { g.fillStyle = '#d33'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill() }
    if (lift) { g.fillStyle = lift === 2 ? '#f80' : '#e5c400'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y + 5); g.lineTo(x - 6, y + 5); g.fill() }
  }
  const [sx, sy] = at(0), [fx, fy] = at(xs.length - 1)
  g.fillStyle = '#1a1'; g.fillRect(sx - 7, sy - 7, 14, 14)
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { g.fillStyle = (a + b) % 2 ? '#fff' : '#000'; g.fillRect(fx - 7 + a * 7, fy - 7 + b * 7, 7, 7) }
  g.fillStyle = dark ? '#aaa' : '#666'; g.fillRect(P, mapH - 10, 200 * sc, 3); g.font = '18px system-ui'; g.fillText('200 m', P + 200 * sc + 8, mapH - 3)
  // Elevation along the stage.
  const top = mapH + 14, h = W - top - 10, ymin = Math.min(...st.y), ymax = Math.max(...st.y)
  g.strokeStyle = dark ? '#8c8' : '#2a7a2a'; g.lineWidth = 3; g.beginPath()
  st.y.forEach((v, i) => { const x = P + (i / (st.y.length - 1)) * (W - 2 * P), y = top + h - ((v - ymin) / (ymax - ymin || 1)) * h; i ? g.lineTo(x, y) : g.moveTo(x, y) })
  g.stroke(); g.fillStyle = dark ? '#aaa' : '#666'; g.textAlign = 'right'; g.fillText('height range ' + (ymax - ymin).toFixed(0) + ' m', W - P, top + 16); g.textAlign = 'left'
}
</script></body></html>
`)
}
