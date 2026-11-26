import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const car = JSON.parse(readFileSync('ae86.json', 'utf8'))
const colours = {
  yellow: 'eac21a', sun: 'f6d848', ochre: 'ac841c', black: '181a20',
  graphite: '29292f', slate: '42444a', steel: '78868e', ice: 'd8e3e8', white: 'ffffff',
  teal: '268997', deepTeal: '204b57', mint: '6edac3', violet: '553a72',
  pink: 'dd5072', cream: 'fff0c8',
}
const rgb = hex => Buffer.from(hex, 'hex')
const round = (n, places = 3) => Number(n.toFixed(places))
const clamp = (n, from, to) => Math.max(from, Math.min(to, n))

function readPixels(filename, size, channels) {
  const format = channels === 4 ? 'rgba:-' : 'rgb:-'
  const data = execFileSync('magick', [filename, '-depth', '8', format])
  assert.equal(data.length, size * size * channels, filename)
  return data
}

function writePng(filename, data, width, height, scale = 1) {
  const args = ['-size', `${width}x${height}`, '-depth', '8', 'rgb:-', '-strip']
  if (scale !== 1) args.push('-scale', `${scale * 100}%`)
  execFileSync('magick', [...args, `PNG24:${filename}`], { input: data })
}

function countColours(data, limit) {
  const palette = new Set()
  for (let i = 0; i < data.length; i += 3) palette.add(data.readUIntBE(i, 3))
  assert(palette.size <= limit)
  return palette.size
}

function paint(data, width, x, y, colour) {
  colour.copy(data, (y * width + x) * 3)
}

function rect(data, width, [x0, y0, x1, y1], hex) {
  const colour = rgb(hex)
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) paint(data, width, x, y, colour)
  }
}

const base = readPixels('car_kurolla_livery.png', 128, 3)
const stickers = readPixels('car_kurolla_stickers.png', 128, 4)
for (let i = 3; i < stickers.length; i += 4) assert([0, 255].includes(stickers[i]))

// These boxes crop the blank margins around stickers in the original sheet.
const stickerBoxes = {
  spark: [5, 4, 36, 37], flare: [48, 10, 79, 33], checks: [90, 11, 124, 30],
  wave: [5, 48, 37, 80], turbine: [90, 54, 124, 73],
  streaks: [4, 94, 37, 117], orbit: [47, 89, 80, 122], star: [92, 94, 122, 119],
}

function stamp(data, [name, x, y, width, height]) {
  const [x0, y0, x1, y1] = stickerBoxes[name]
  assert(x >= 0 && y >= 0 && x + width <= 128 && y + height <= 128)
  for (let v = 0; v < height; v++) {
    for (let u = 0; u < width; u++) {
      const sx = x0 + Math.floor((u + .5) * (x1 - x0 + 1) / width)
      const sy = y0 + Math.floor((v + .5) * (y1 - y0 + 1) / height)
      const source = (sy * 128 + sx) * 4
      if (stickers[source + 3] === 255) {
        paint(data, 128, x + u, y + v, stickers.subarray(source, source + 3))
      }
    }
  }
}

const firstStamps = [
  ['wave', 61, 18, 9, 9], ['checks', 20, 52, 10, 5],
]
const thirdStamps = [
  ...firstStamps, ['streaks', 86, 19, 12, 6], ['spark', 10, 51, 8, 8],
  ['flare', 94, 89, 9, 5], ['turbine', 113, 89, 10, 5],
]
const fifthStamps = [
  ['wave', 54, 15, 18, 13], ['streaks', 79, 17, 13, 7], ['spark', 95, 20, 8, 7],
  ['flare', 33, 17, 11, 7], ['checks', 16, 21, 13, 6],
  ['orbit', 17, 47, 19, 18], ['star', 6, 52, 9, 9], ['turbine', 34, 59, 12, 6],
  ['checks', 59, 52, 23, 12], ['streaks', 92, 89, 13, 6], ['star', 116, 89, 8, 6],
]

function recolour(data, box, choose, allowed = [colours.yellow]) {
  const [x0, y0, x1, y1] = box
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const offset = (y * 128 + x) * 3
      if (!allowed.includes(base.toString('hex', offset, offset + 3))) continue
      paint(data, 128, x, y, rgb(choose(x, y)))
    }
  }
}

function sponsorPaint(data) {
  const { yellow, teal, deepTeal, mint, violet, pink, cream } = colours
  recolour(data, [1, 1, 126, 27], (x, y) => {
    const sweep = x + 1.6 * (y - 19)
    if (sweep < 17 || sweep > 111) return yellow
    if (sweep < 23) return violet
    if (sweep < 28) return pink
    if (sweep < 48) return deepTeal
    if (sweep < 52) return mint
    if (sweep < 77) return cream
    if (sweep < 82) return pink
    if (sweep < 104) return teal
    return violet
  }, [yellow, colours.white])
  recolour(data, [1, 42, 49, 81], (x, y) => {
    // Keep the fender's shared solid-yellow sample and the closed lamp lids readable.
    const lidX = Math.min(x, 50 - x)
    if ((x === 45 && y === 57) || (y >= 67 && y <= 75 && lidX >= 8 && lidX <= 18)) return yellow
    const sweep = x - .55 * (y - 44)
    if (sweep < 3 || sweep > 39) return yellow
    if (sweep < 6) return pink
    if (sweep < 14) return violet
    if (sweep < 24) return teal
    if (sweep < 27) return mint
    if (sweep < 36) return cream
    return pink
  })
  recolour(data, [51, 42, 89, 70], (x, y) => {
    const sweep = x + .48 * (y - 55)
    if (sweep < 57 || sweep > 86) return yellow
    if (sweep < 60) return pink
    if (sweep < 71) return violet
    if (sweep < 74) return mint
    return teal
  })
  recolour(data, [90, 88, 126, 99], (x, y) => {
    const sweep = x + .9 * (y - 91)
    if (sweep < 96 || sweep >= 122) return yellow
    if (sweep < 100) return pink
    if (sweep < 112) return violet
    if (sweep < 116) return mint
    return teal
  })
}

const liveries = [firstStamps, thirdStamps, fifthStamps].map((stamps, i) => {
  const data = Buffer.from(base)
  const level = [1, 3, 5][i]
  if (level === 5) sponsorPaint(data)
  for (const sticker of stamps) stamp(data, sticker)
  const filename = `car_kurolla_livery_l${level}`
  writePng(`${filename}.png`, data, 128, 128)
  writePng(`${filename}_x4.png`, data, 128, 128, 4)
  console.log(`${filename}: ${countColours(data, 32)} colours, ${stamps.length} atlas stamps`)
  return { data, size: 128 }
})

const atlas = { data: Buffer.alloc(64 * 64 * 3), size: 64 }
const { yellow, sun, ochre, black, graphite, slate, steel, ice, white } = colours
const regions = {
  lens: [2, 2, 31, 19], lid: [34, 2, 61, 19], podSide: [2, 22, 31, 38],
  blade: [34, 22, 61, 38], stand: [2, 41, 31, 47], bladeEdge: [34, 41, 61, 47],
  endplate: [2, 50, 31, 61], dark: [39, 55, 39, 55],
}
const fill = (box, colour) => rect(atlas.data, 64, box, colour)
fill([0, 0, 63, 63], black)
fill(regions.lens, graphite)
fill([2, 2, 31, 3], ochre)
fill([5, 5, 28, 16], steel)
fill([5, 6, 28, 13], white)
fill([6, 14, 27, 15], ice)
for (const x of [10, 16, 22]) fill([x, 6, x, 13], ice)
fill(regions.lid, yellow)
fill([34, 3, 61, 3], sun)
fill([34, 17, 61, 19], ochre)
fill([34, 17, 61, 17], sun)
fill(regions.podSide, graphite)
fill([2, 25, 31, 25], slate)
fill([2, 22, 31, 24], ochre)
fill([2, 22, 31, 22], yellow)
fill(regions.blade, graphite)
fill([34, 25, 61, 33], slate)
fill([34, 23, 61, 24], ochre)
fill([34, 24, 61, 24], yellow)
fill(regions.stand, graphite)
fill([2, 42, 31, 43], slate)
fill(regions.bladeEdge, graphite)
fill([34, 41, 61, 43], slate)
fill([34, 42, 61, 42], yellow)
fill(regions.endplate, black)
fill([2, 50, 31, 57], yellow)
fill([2, 50, 31, 50], sun)
fill([2, 57, 31, 57], ochre)
fill([2, 58, 31, 60], graphite)
console.log(`Parts atlas: ${countColours(atlas.data, 16)} colours`)
writePng('car_kurolla_parts.png', atlas.data, 64, 64)

const add = (a, b) => a.map((x, i) => x + b[i])
const sub = (a, b) => a.map((x, i) => x - b[i])
const mul = (a, n) => a.map(x => x * n)
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0)
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d]
const unit = a => mul(a, 1 / Math.hypot(...a))
const edge = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])
const point = (mesh, i) => mesh.positions.slice(i, i + 3)

function bodyHeight(x, z) {
  let highest = -Infinity
  for (let i = 0; i < car.body.positions.length; i += 9) {
    const points = [i, i + 3, i + 6].map(j => point(car.body, j))
    const [a, b, c] = points.map(([px, , pz]) => [px, pz])
    const area = edge(a, b, ...c)
    if (area >= 0) continue
    const wa = edge(b, c, x, z) / area
    const wb = edge(c, a, x, z) / area
    const wc = 1 - wa - wb
    if (Math.min(wa, wb, wc) < -1e-8) continue
    highest = Math.max(highest, wa * points[0][1] + wb * points[1][1] + wc * points[2][1])
  }
  assert(Number.isFinite(highest), `No body surface at ${x}, ${z}`)
  return highest
}

function sunkFoot(x, z, mount) {
  return [x, bodyHeight(x, z + mount[2]) - mount[1] - .013, z]
}

function mesh() { return { positions: [], uvs: [] } }

function quad(part, vertices, outside, region) {
  const [x0, y0, x1, y1] = regions[region]
  const uv = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    .map(([x, y]) => [round((x + .5) / 64, 7), round(1 - (y + .5) / 64, 7)])
  const p = vertices.map(v => v.map(n => round(n)))
  for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
    const orientation = dot(cross(sub(p[b], p[a]), sub(p[c], p[a])), outside)
    assert(Math.abs(orientation) > 1e-8)
    for (const i of orientation > 0 ? [a, b, c] : [a, c, b]) {
      part.positions.push(...p[i])
      part.uvs.push(...uv[i])
    }
  }
}

const popups = mesh()
for (const centre of [-.389, .389]) {
  const [left, right] = [-1, 1].map(sign => {
    const rearX = centre + sign * .195
    const frontX = centre + sign * .202
    return [
      sunkFoot(rearX, .151, car.mounts.bonnet),
      sunkFoot(frontX, .547, car.mounts.bonnet),
      [frontX - sign * .009, .146, .524],
      [rearX - sign * .009, -.005, .168],
    ]
  })
  quad(popups, [left[2], right[2], right[1], left[1]], [0, 0, 1], 'lens')
  quad(popups, [left[3], right[3], right[2], left[2]], [0, 1, 0], 'lid')
  quad(popups, [left[2], left[3], left[0], left[1]], [-1, 0, 0], 'podSide')
  quad(popups, [right[2], right[3], right[0], right[1]], [1, 0, 0], 'podSide')
  quad(popups, [left[3], right[3], right[0], left[0]], [0, 0, -1], 'lid')
}

function span(part, left, right, sides) {
  for (const [i, j, direction, region] of sides) {
    quad(part, [left[i], right[i], right[j], left[j]], direction, region)
  }
}

function wing(blade, width, foot, standWidth, bottomZ, top, plate) {
  const part = mesh()
  const section = x => blade.map(([y, z]) => [x, y, z])
  const [left, right] = [-1, 1].map(side => section(side * width / 2))
  span(part, left, right, [
    [2, 3, [0, 1, 0], 'blade'], [0, 1, [0, -1, 0], 'dark'],
    [3, 0, [0, 0, 1], 'bladeEdge'], [2, 1, [0, 0, -1], 'bladeEdge'],
  ])

  for (const side of [-1, 1]) {
    const stand = x => [
      ...bottomZ.map(z => sunkFoot(x, z, car.mounts.rearWing)),
      ...top.map(([y, z]) => [x - side * .027, y, z]),
    ]
    const a = stand(side * foot - standWidth / 2)
    const b = stand(side * foot + standWidth / 2)
    quad(part, [a[3], a[2], a[1], a[0]], [-1, 0, 0], 'stand')
    quad(part, [b[3], b[2], b[1], b[0]], [1, 0, 0], 'stand')
    span(part, a, b, [[3, 0, [0, 0, 1], 'dark'], [2, 1, [0, 0, -1], 'dark']])

    if (plate) {
      const a = plate.map(([y, z]) => [side * (width / 2 - .017), y, z])
      const b = plate.map(([y, z]) => [side * (width / 2 + .015), y, z])
      quad(part, [a[3], a[2], a[1], a[0]], [-side, 0, 0], 'endplate')
      quad(part, [b[3], b[2], b[1], b[0]], [side, 0, 0], 'endplate')
      span(part, a, b, [
        [3, 2, [0, 1, 0], 'lid'], [0, 1, [0, -1, 0], 'dark'],
        [3, 0, [0, 0, 1], 'lid'], [2, 1, [0, 0, -1], 'lid'],
      ])
    } else {
      const cap = side < 0 ? left : right
      quad(part, [cap[3], cap[2], cap[1], cap[0]], [side, 0, 0], 'endplate')
    }
  }
  return part
}

const wing2 = wing(
  [[.168, .14], [.231, -.14], [.264, -.135], [.200, .14]], 1.23, .401, .082,
  [.141, -.024], [[.233, -.058], [.202, .084]],
)
const wing3 = wing(
  [[.553, .22], [.660, -.22], [.705, -.216], [.598, .22]], 1.62, .480, .112,
  [.156, -.022], [[.659, -.137], [.611, .047]],
  [[.500, .234], [.612, -.245], [.800, -.262], [.664, .231]],
)
const parts = { popups, wing2, wing3 }

function checkMeshes() {
  for (const [name, limit] of Object.entries({ popups: 40, wing2: 50, wing3: 50 })) {
    const part = parts[name]
    const count = part.positions.length / 9
    assert(Number.isInteger(count) && count > 0 && count <= limit)
    assert.equal(part.uvs.length, count * 6)
    assert(part.uvs.every(n => Number.isFinite(n) && n >= 0 && n <= 1))
    assert(part.positions.every(n => Number.isFinite(n) && n === round(n)))
    const edges = new Set()
    for (let i = 0; i < part.positions.length; i += 9) {
      const [a, b, c] = [i, i + 3, i + 6].map(j => point(part, j))
      assert(Math.hypot(...cross(sub(b, a), sub(c, a))) > 0)
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        const key = `${p}|${q}`
        assert(!edges.has(key), `Inconsistent winding in ${name}: ${key}`)
        edges.add(key)
      }
    }
    console.log(`${name}: ${count} / ${limit} triangles`)
  }
}

function meshRows(values, stride) {
  const rows = []
  for (let i = 0; i < values.length; i += stride) rows.push('      ' + values.slice(i, i + stride).join(', '))
  return rows.join(',\n')
}

checkMeshes()
const entries = Object.entries(parts).map(([name, { positions, uvs }]) =>
  `  "${name}": {\n    "positions": [\n${meshRows(positions, 9)}\n    ],\n    "uvs": [\n${meshRows(uvs, 6)}\n    ]\n  }`)
writeFileSync('ae86_parts.json', `{\n${entries.join(',\n')}\n}\n`)
assert.deepEqual(JSON.parse(readFileSync('ae86_parts.json', 'utf8')), parts)

// Orthographic review renderer with snapped vertices, affine UVs and 5-bit RGB.
const panelWidth = 320
const panelHeight = 180
const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
const light = unit([.38, 1, .56])
function render(objects, { offset, aim, scale, ground = false }) {
  const image = Buffer.alloc(panelWidth * panelHeight * 3)
  const look = unit(offset)
  const right = unit(cross([0, 1, 0], look))
  const up = cross(look, right)
  const centreX = panelWidth / 2
  const centreY = panelHeight / 2
  const project = point => {
    const p = sub(point, aim)
    return [Math.round(centreX + scale * dot(p, right)), Math.round(centreY - scale * dot(p, up)), dot(p, look)]
  }
  const depth = new Float32Array(panelWidth * panelHeight).fill(-Infinity)
  for (let y = 0; y < panelHeight; y++) {
    for (let x = 0; x < panelWidth; x++) {
      let tone = 43 + Math.floor(y / 12)
      if (ground) {
        const p = add(aim, add(mul(right, (x - centreX) / scale), mul(up, (centreY - y) / scale)))
        const [px, , pz] = sub(p, mul(look, p[1] / look[1]))
        const shadow = Math.hypot(px / 1.0, pz / 2.0)
        tone -= Math.round(23 * clamp((1.22 - shadow) * 3.7, 0, 1))
      }
      const i = (y * panelWidth + x) * 3
      image[i] = tone
      image[i + 1] = tone + 5
      image[i + 2] = tone + 9
    }
  }
  for (const { part, texture, origin = [0, 0, 0], mirror = false } of objects) {
    const { data, size } = texture
    for (let i = 0; i < part.positions.length; i += 9) {
      const order = mirror ? [0, 2, 1] : [0, 1, 2]
      const positions = order.map(j => {
        const p = point(part, i + j * 3)
        if (mirror) p[0] *= -1
        return add(p, origin)
      })
      const normal = unit(cross(sub(positions[1], positions[0]), sub(positions[2], positions[0])))
      if (dot(normal, look) <= 0) continue
      const [a, b, c] = positions.map(project)
      const area = edge(a, b, c[0], c[1])
      if (!area) continue
      const tex = order.map(j => {
        const offset = 2 * (i / 3 + j)
        return part.uvs.slice(offset, offset + 2)
      })
      const xs = [a[0], b[0], c[0]]
      const ys = [a[1], b[1], c[1]]
      const shade = .68 + .34 * Math.max(0, dot(normal, light))
      for (let y = Math.max(0, Math.min(...ys)); y < Math.min(panelHeight, Math.max(...ys)); y++) {
        for (let x = Math.max(0, Math.min(...xs)); x < Math.min(panelWidth, Math.max(...xs)); x++) {
          const wa = edge(b, c, x + .5, y + .5) / area
          const wb = edge(c, a, x + .5, y + .5) / area
          const wc = 1 - wa - wb
          if (Math.min(wa, wb, wc) < -1e-8) continue
          const z = wa * a[2] + wb * b[2] + wc * c[2]
          const index = y * panelWidth + x
          if (z <= depth[index]) continue
          depth[index] = z
          const uv = [0, 1].map(j => wa * tex[0][j] + wb * tex[1][j] + wc * tex[2][j])
          const u = clamp(Math.floor(size * uv[0]), 0, size - 1)
          const v = clamp(Math.floor(size * (1 - uv[1])), 0, size - 1)
          const source = (v * size + u) * 3
          const dither = bayer[y % 4][x % 4] / 16
          for (let channel = 0; channel < 3; channel++) {
            const quantized = Math.floor(data[source + channel] * shade * 31 / 255 + dither)
            image[index * 3 + channel] = Math.round(clamp(quantized, 0, 31) * 255 / 31)
          }
        }
      }
    }
  }
  assert(depth.some(Number.isFinite))
  return image
}

const previewWidth = 1952
const contactTop = 744
const previewHeight = contactTop + 544
const preview = Buffer.alloc(previewWidth * previewHeight * 3, 31)
function blit(data, width, height, ox, oy, scale) {
  assert(ox + width * scale <= previewWidth && oy + height * scale <= previewHeight)
  for (let y = 0; y < height * scale; y++) {
    for (let x = 0; x < width * scale; x++) {
      const source = (Math.floor(y / scale) * width + Math.floor(x / scale)) * 3
      const target = ((oy + y) * previewWidth + ox + x) * 3
      data.copy(preview, target, source, source + 3)
    }
  }
}

const partCameras = [
  { offset: [1.4, 1.70, 2], aim: [0, .045, .34], scale: 151 },
  { offset: [-1.6, 1.02, -2], aim: [0, .095, .01], scale: 175 },
  { offset: [-1.6, 1.04, -2], aim: [0, .35, -.04], scale: 142 },
]
const carCameras = [
  { offset: [5.5, 2.1, 6.0], aim: [0, .61, 0], scale: 59, ground: true },
  { offset: [-5.1, 2.2, -6.5], aim: [0, .65, 0], scale: 59, ground: true },
  { offset: [6.5, 2.6, 5.3], aim: [0, .81, 0], scale: 59, ground: true },
]
for (const [i, part] of [popups, wing2, wing3].entries()) {
  const texture = liveries[i]
  const x = 8 + i * 648
  blit(render([{ part, texture: atlas }], partCameras[i]), panelWidth, panelHeight, x, 8, 2)
  const mounted = [
    { part: car.body, texture },
    ...car.wheels.map(origin => ({ part: car.wheel, texture, origin, mirror: origin[0] < 0 })),
    { part: popups, texture: atlas, origin: car.mounts.bonnet },
  ]
  if (i > 0) mounted.push({ part, texture: atlas, origin: car.mounts.rearWing })
  blit(render(mounted, carCameras[i]), panelWidth, panelHeight, x, 376, 2)
}
preview.fill(119, contactTop * previewWidth * 3)
for (const [i, { data, size }] of [...liveries, atlas].entries()) {
  blit(data, size, size, 32 + i * 544, contactTop + (544 - 4 * size) / 2, 4)
}
writePng('preview.png', preview, previewWidth, previewHeight)
