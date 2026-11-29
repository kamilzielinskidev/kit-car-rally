import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(dirname(fileURLToPath(import.meta.url)))

const font = [
  '111101101101111', '010110010010111', '111001111100111', '111001111001111',
  '101101111001001', '111100111001111', '111100111101111', '111001001001001',
  '111101111101111', '111101111001111',
]
const palette = {
  edge: '#090a0b', case: '#2b2d30', lip: '#404246', shade: '#1c1e21',
  fascia: '#222426', rim: '#35373a', face: '#121416', ink: '#e6e7df', minor: '#999e9c', needle: '#f5f4ec',
  hub: '#65696a', red: '#ad3533', redTick: '#f37a61',
  window: '#202522', windowEdge: '#0b0e0d', display: '#bce5a7',
  darkRed: '#542b2c', darkAmber: '#50412e', darkGreen: '#2e4036',
}
const spec = {
  id: 'civic',
  size: [160, 64],
  dials: [
    {
      value: 'kmh', pivot: [88, 32], length: 22, tail: 3, width: 2,
      needle: palette.needle, hub: palette.hub,
      from: { value: 0, angle: -90 }, to: { value: 220, angle: 156 },
    },
    {
      value: 'rpm', pivot: [33, 34], length: 19, tail: 3, width: 2,
      needle: palette.needle, hub: palette.hub,
      from: { value: 0, angle: -90 }, to: { value: 9000, angle: 136 }, redline: 8000,
    },
  ],
  readout: { rect: [78, 23, 21, 7], ink: palette.display },
}
const [width, height] = spec.size
const rgba = new Map(Object.values(palette).map(color => [color, Buffer.from(`${color.slice(1)}ff`, 'hex')]))
const face = Buffer.alloc(width * height * 4)
const offsetAt = (x, y) => (y * width + x) * 4
const colorAt = (bitmap, x, y) => bitmap.subarray(offsetAt(x, y), offsetAt(x, y) + 4)

function pixel(bitmap, x, y, color) {
  assert(x >= 0 && x < width && y >= 0 && y < height)
  rgba.get(color).copy(bitmap, offsetAt(x, y))
}

function rect(bitmap, x, y, w, h, color) {
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) pixel(bitmap, col, row, color)
  }
}

function line(bitmap, [x0, y0], [x1, y1], color) {
  let x = Math.round(x0), y = Math.round(y0)
  const endX = Math.round(x1), endY = Math.round(y1)
  const dx = Math.abs(endX - x), dy = -Math.abs(endY - y)
  const sx = x < endX ? 1 : -1, sy = y < endY ? 1 : -1
  let error = dx + dy
  for (;;) {
    pixel(bitmap, x, y, color)
    if (x === endX && y === endY) return
    const twice = 2 * error
    if (twice >= dy) { error += dy; x += sx }
    if (twice <= dx) { error += dx; y += sy }
  }
}

function polygon(bitmap, points, color) {
  for (let y = 0; y < height; y++) {
    const crossings = []
    for (const [i, [ax, ay]] of points.entries()) {
      const [bx, by] = points[(i + 1) % points.length]
      if ((ay > y) !== (by > y)) crossings.push(ax + (bx - ax) * (y - ay) / (by - ay))
    }
    crossings.sort((a, b) => a - b)
    for (let i = 0; i < crossings.length; i += 2) {
      const left = Math.ceil(crossings[i]), right = Math.floor(crossings[i + 1])
      rect(bitmap, left, y, right - left + 1, 1, color)
    }
  }
  for (const [i, point] of points.entries()) line(bitmap, point, points[(i + 1) % points.length], color)
}

function disc(bitmap, [cx, cy], radius, color) {
  for (let dy = -Math.floor(radius); dy <= radius; dy++) {
    const half = Math.floor(Math.sqrt(radius * radius - dy * dy))
    rect(bitmap, cx - half, cy + dy, 2 * half + 1, 1, color)
  }
}

function digits(bitmap, text, x, y, color) {
  for (const [j, digit] of [...text].entries()) {
    if (digit === ' ') continue
    assert(font[digit], `Unexpected glyph ${digit}`)
    for (let i = 0; i < 15; i++) {
      if (font[digit][i] === '1') pixel(bitmap, x + j * 4 + i % 3, y + Math.floor(i / 3), color)
    }
  }
}

const radians = degrees => degrees * Math.PI / 180
const angle = (dial, value) => radians(dial.from.angle + (value - dial.from.value) *
  (dial.to.angle - dial.from.angle) / (dial.to.value - dial.from.value))
const point = ([x, y], a, radius) => [x + Math.sin(a) * radius, y - Math.cos(a) * radius]

const { edge, lip, shade, fascia, rim, ink, minor, red, redTick, hub, windowEdge } = palette
polygon(face, [[0, 53], [6, 27], [11, 16], [24, 9], [43, 4], [67, 1], [98, 0], [123, 3],
  [141, 7], [151, 12], [155, 21], [159, 46], [159, 56], [156, 61], [151, 63], [7, 63], [2, 60], [0, 57]], edge)
polygon(face, [[1, 53], [7, 28], [12, 17], [25, 10], [44, 5], [68, 2], [98, 1], [123, 4],
  [140, 8], [150, 13], [154, 22], [158, 46], [158, 55], [155, 60], [150, 62], [8, 62], [3, 59], [1, 56]], palette.case)
polygon(face, [[3, 53], [9, 29], [14, 19], [27, 12], [46, 7], [69, 4], [98, 3], [122, 6],
  [139, 10], [148, 15], [152, 23], [156, 47], [156, 55], [152, 59], [8, 59], [4, 57]], fascia)
line(face, [8, 61], [151, 61], shade)
line(face, [8, 62], [150, 62], rim)
for (const [start, end] of [[[13, 17], [25, 11]], [[25, 11], [44, 6]], [[44, 6], [68, 3]],
  [[68, 3], [99, 2]], [[99, 2], [123, 5]], [[123, 5], [140, 9]], [[140, 9], [150, 14]]]) {
  line(face, start, end, lip)
}

const [speed, tach] = spec.dials
for (const [pivot, radius] of [[speed.pivot, 29], [tach.pivot, 26], [[136, 34], 19]]) {
  disc(face, pivot, radius, edge)
  disc(face, pivot, radius - 1, rim)
  disc(face, pivot, radius - 2, palette.face)
}

const redStart = angle(tach, tach.redline)
for (let dy = 0; dy <= 25; dy++) {
  for (let dx = 0; dx <= 25; dx++) {
    const radius = Math.hypot(dx, dy), a = Math.atan2(dx, -dy)
    if (radius >= 21.5 && radius <= 24 && a >= redStart && a <= angle(tach, tach.to.value) + radians(5)) {
      pixel(face, tach.pivot[0] + dx, tach.pivot[1] + dy, red)
    }
  }
}

const scales = [
  { dial: speed, step: 10, radius: 27, labels: [
    [66, 35], [65, 26], [67, 20], [73, 14], [81, 11], [90, 11],
    [95, 17], [100, 24], [100, 30], [98, 37], [94, 44], [86, 50],
  ] },
  { dial: tach, step: 500, radius: 24, labels: [
    [14, 37], [15, 26], [17, 20], [25, 15], [33, 14],
    [42, 16], [48, 23], [50, 31], [49, 39], [44, 46],
  ] },
]
const tickColor = (dial, value, major) => value >= dial.redline
  ? (major ? redTick : palette.darkRed) : (major ? ink : minor)

for (const { dial, step, radius } of scales) {
  for (let value = 0; value <= dial.to.value; value += step) {
    const a = angle(dial, value), major = value % (step * 2) === 0
    line(face, point(dial.pivot, a, radius - 3), point(dial.pivot, a, major ? radius : radius - 2), tickColor(dial, value, major))
  }
  const [x, y] = dial.pivot
  disc(face, dial.pivot, 2, edge)
  pixel(face, x, y, rim)
  pixel(face, x - dial.length + 1, y - 1, hub)
}

const [readX, readY, readW, readH] = spec.readout.rect
rect(face, readX - 1, readY - 1, readW + 2, readH + 2, windowEdge)
rect(face, readX, readY, readW, readH, palette.window)
rect(face, 81, 40, 15, 4, windowEdge)
for (const x of [82, 85, 88, 91, 94]) rect(face, x, 41, 2, 2, x === 94 ? palette.darkAmber : fascia)
rect(face, 30, 24, 6, 1, minor)
rect(face, 37, 24, 2, 1, minor)
rect(face, 85, 19, 3, 1, rim)
rect(face, 89, 19, 2, 1, rim)

for (const { pivot, start, end, needle, accent } of [
  { pivot: [122, 31], start: 132, end: 48, needle: 69, accent: 132 },
  { pivot: [150, 31], start: -132, end: -48, needle: -90, accent: -48 },
]) {
  for (let a = Math.min(start, end); a < Math.max(start, end); a++) {
    line(face, point(pivot, radians(a), 11), point(pivot, radians(a + 1), 11), minor)
  }
  for (const a of [start, (start + end) / 2, end]) {
    line(face, point(pivot, radians(a), 9), point(pivot, radians(a), 12), a === accent ? redTick : ink)
  }
  line(face, pivot, point(pivot, radians(needle), 9), ink)
  disc(face, pivot, 1, hub)
}
for (const [x, y, color] of [[51, 7, palette.darkGreen], [57, 7, palette.darkRed], [63, 7, palette.darkAmber],
  [113, 9, palette.darkAmber], [119, 9, palette.darkRed], [125, 9, palette.darkGreen],
  [117, 14, palette.darkGreen], [61, 53, palette.darkRed]]) {
  rect(face, x, y, 4, 3, edge)
  rect(face, x + 1, y + 1, 2, 1, color)
}
disc(face, [115, 53], 2, edge)
pixel(face, 114, 52, hub)

for (const { dial, step, labels } of scales) {
  for (const [i, [x, y]] of labels.entries()) {
    const label = String(i * step * 2 / (dial === tach ? 1000 : 1))
    for (let row = y; row < y + 5; row++) {
      for (let col = x; col < x + label.length * 4 - 1; col++) {
        assert(colorAt(face, col, row).equals(rgba.get(palette.face)),
          `${dial.value} label ${label} overlaps artwork at ${col},${row}`)
      }
    }
    digits(face, label, x, y, ink)
  }
}

writeFileSync('gauge_civic.json', `${JSON.stringify(spec, null, 2)}\n`)
const config = JSON.parse(readFileSync('gauge_civic.json', 'utf8'))

function drawNeedle(bitmap, dial, value) {
  const a = angle(dial, value)
  const tail = point(dial.pivot, a, -dial.tail), tip = point(dial.pivot, a, dial.length)
  line(bitmap, tail, tip, dial.needle)
  if (dial.width === 2) {
    const normalX = -Math.cos(a), normalY = -Math.sin(a)
    const [dx, dy] = Math.abs(normalX) > Math.abs(normalY) ? [Math.sign(normalX), 0] : [0, Math.sign(normalY)]
    const offset = ([x, y]) => [x + dx, y + dy]
    line(bitmap, offset(tail), offset(tip), dial.needle)
  }
  disc(bitmap, dial.pivot, 2.3, dial.hub)
}

// Measure the rendered tip's alignment with the tick along the quantized needle ray.
let maxError = 0
for (const [{ step, radius }, dial] of scales.map((scale, i) => [scale, config.dials[i]])) {
  for (let value = 0; value <= dial.to.value; value += step) {
    const a = angle(dial, value)
    const tip = point(dial.pivot, a, dial.length).map(Math.round)
    const major = value % (step * 2) === 0
    const tick = point(dial.pivot, a, radius - 3).map(Math.round)
    assert(colorAt(face, ...tick).equals(rgba.get(tickColor(dial, value, major))), `${dial.value} ${value}: tick obscured`)
    const [dx, dy] = tip.map((n, i) => n - dial.pivot[i])
    const [tx, ty] = tick.map((n, i) => n - dial.pivot[i])
    const error = Math.abs(dx * ty - dy * tx) / Math.hypot(dx, dy)
    assert(error <= 1, `${dial.value} ${value}: ${error.toFixed(2)} px off tick`)
    maxError = Math.max(maxError, error)
  }
}

const sample = '3 127'
const sampleWidth = sample.length * 4 - 1
assert(sampleWidth + 2 <= readW && 5 + 2 <= readH)
for (let y = readY; y < readY + readH; y++) {
  for (let x = readX; x < readX + readW; x++) {
    assert(colorAt(face, x, y).equals(rgba.get(palette.window)))
  }
}
const gap = 6, checkWidth = 2 * width + gap, checkHeight = 2 * height + gap
const check = Buffer.alloc(checkWidth * checkHeight * 4)
const positions = [[0, 0], [100, 3000], [120, 5000], [config.dials[0].to.value, config.dials[1].redline]]
for (const [i, values] of positions.entries()) {
  const panel = Buffer.from(face)
  for (const [j, dial] of config.dials.entries()) {
    drawNeedle(panel, dial, values[j])
    const tip = point(dial.pivot, angle(dial, values[j]), dial.length).map(Math.round)
    assert(colorAt(panel, ...tip).equals(rgba.get(dial.needle)))
    assert(!colorAt(face, ...tip).equals(rgba.get(dial.needle)))
  }
  digits(panel, sample, readX + 1, readY + 1, config.readout.ink)
  const left = i % 2 * (width + gap), top = Math.floor(i / 2) * (height + gap)
  for (let y = 0; y < height; y++) {
    panel.copy(check, ((top + y) * checkWidth + left) * 4, y * width * 4, (y + 1) * width * 4)
  }
}

function save(name, bitmap, w, h, zoom) {
  const resize = zoom === 1 ? [] : ['-scale', `${zoom * 100}%`]
  execFileSync('magick', ['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', ...resize, '-strip', `PNG32:${name}`], { input: bitmap })
}

const colors = new Set()
for (let i = 0; i < face.length; i += 4) {
  assert(face[i + 3] === 0 || face[i + 3] === 255)
  colors.add(face.subarray(i, i + 4).toString('hex'))
}
assert(colors.size <= 32)
assert(!colors.has(`${palette.needle.slice(1)}ff`))
save('gauge_civic.png', face, width, height, 1)
save('gauge_civic_x4.png', face, width, height, 4)
save('check_civic.png', check, checkWidth, checkHeight, 4)
console.log(`${width}×${height}, ${colors.size} RGBA colors, max needle alignment error ${maxError.toFixed(2)} px`)
