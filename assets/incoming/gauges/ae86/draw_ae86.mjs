import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const white = '#e5e4d9'
const amber = '#e9ac56'
const red = '#f46261'
const orange = '#ff9944'
const black = '#0b0c0e'
const dialFace = '#191a1d'
const glass = '#111617'
const ink = '#e0e9cb'
const font = [
  '111101101101111', '010110010010111', '111001111100111',
  '111001111001111', '101101111001001', '111100111001111',
  '111100111101111', '111001001001001', '111101111101111',
  '111101111001111',
]

const id = 'ae86'
const size = [160, 64]
const [w, h] = size
const readout = { rect: [39, 28, 21, 7], ink }
const speed = {
  value: 'kmh', pivot: [50, 37], length: 22, tail: 6, width: 1,
  needle: orange, hub: '#333337',
  from: { value: 0, angle: -120 }, to: { value: 180, angle: 96 },
}
const rpm = {
  value: 'rpm', pivot: [106, 37], length: 22, tail: 6, width: 1,
  needle: orange, hub: '#333337',
  from: { value: 0, angle: -110 }, to: { value: 8000, angle: 90 },
  redline: 7700,
}
const dials = [speed, rpm]

function linePoints([x, y], [endX, endY]) {
  const dx = Math.abs(endX - x)
  const dy = -Math.abs(endY - y)
  const stepX = Math.sign(endX - x)
  const stepY = Math.sign(endY - y)
  let error = dx + dy
  const points = []
  while (true) {
    points.push([x, y])
    if (x === endX && y === endY) return points
    const twice = 2 * error
    if (twice >= dy) { error += dy; x += stepX }
    if (twice <= dx) { error += dx; y += stepY }
  }
}

class Raster {
  constructor(source) {
    this.bytes = source ? Buffer.from(source.bytes) : Buffer.alloc(w * h * 4)
  }

  pixel(x, y, colour) {
    assert(x >= 0 && x < w && y >= 0 && y < h)
    this.bytes.writeUInt32BE(parseInt(colour.slice(1) + 'ff', 16), (y * w + x) * 4)
  }

  box(x, y, width, height, colour) {
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) this.pixel(col, row, colour)
    }
  }

  polygon(points, colour) {
    const edges = points.map((point, i) => [point, points[(i + 1) % points.length]])
    for (let y = 0; y < h; y++) {
      const scan = y + 0.5
      const crossings = edges
        .filter(([[, ay], [, by]]) => scan >= Math.min(ay, by) && scan < Math.max(ay, by))
        .map(([[ax, ay], [bx, by]]) => Math.ceil(ax + (scan - ay) * (bx - ax) / (by - ay) - 0.5))
        .sort((a, b) => a - b)
      for (let i = 0; i < crossings.length; i += 2) {
        this.box(crossings[i], y, crossings[i + 1] - crossings[i], 1, colour)
      }
    }
  }

  line(from, to, colour) {
    const points = linePoints(from, to)
    for (const [x, y] of points) this.pixel(x, y, colour)
    return points
  }

  text(label, x, y, colour) {
    for (let i = 0; i < label.length; i++) {
      if (label[i] === ' ') continue
      for (const [j, bit] of [...font[Number(label[i])]].entries()) {
        if (bit === '1') this.pixel(x + 4 * i + j % 3, y + Math.floor(j / 3), colour)
      }
    }
  }
}

function direction({ from, to }, value) {
  const angle = (from.angle + (value - from.value) / (to.value - from.value) * (to.angle - from.angle)) * Math.PI / 180
  return [Math.sin(angle), -Math.cos(angle)]
}

function point([x, y], [dx, dy], radius) {
  return [Math.round(x + dx * radius), Math.round(y + dy * radius)]
}

const face = new Raster()
face.polygon([[11, 0], [149, 0], [153, 3], [155, 22], [160, 55], [160, 61], [157, 64], [3, 64], [0, 61], [0, 55], [5, 22], [7, 3]], black)
face.polygon([[11, 1], [149, 1], [152, 4], [154, 23], [159, 55], [159, 60], [156, 63], [4, 63], [1, 60], [1, 55], [6, 23], [8, 4]], '#30343a')
face.polygon([[11, 2], [149, 2], [152, 5], [153, 12], [148, 8], [12, 8], [7, 12], [8, 5]], '#41454b')
face.box(14, 2, 132, 1, '#565a5e')
face.polygon([[13, 6], [147, 6], [150, 9], [157, 54], [155, 59], [5, 59], [3, 54], [10, 9]], black)
face.polygon([[14, 8], [146, 8], [149, 11], [156, 54], [154, 57], [6, 57], [4, 54], [11, 11]], '#24262a')
face.polygon([[10, 59], [150, 59], [156, 61], [154, 62], [6, 62], [4, 61]], '#23262b')
face.box(14, 59, 132, 1, '#41454b')

for (const { pivot: [cx, cy] } of dials) {
  for (let y = cy - 28; y <= 55; y++) {
    const halfWidth = Math.floor(Math.sqrt(28 ** 2 - (y - cy) ** 2))
    face.box(cx - halfWidth, y, 2 * halfWidth + 1, 1, black)
  }
  for (let y = cy - 27; y <= 54; y++) {
    const halfWidth = Math.floor(Math.sqrt(27 ** 2 - (y - cy) ** 2))
    face.box(cx - halfWidth, y, 2 * halfWidth + 1, 1, dialFace)
  }
}

const ticks = { kmh: new Map(), rpm: new Map() }
function tick(dial, value, innerRadius, colour) {
  const heading = direction(dial, value)
  const [start, end] = [innerRadius, 26].map(radius => point(dial.pivot, heading, radius))
  const pixels = face.line(start, end, colour)
  assert(pixels.length >= (innerRadius === 23 ? 3 : 1) && pixels.length <= (innerRadius === 23 ? 4 : 2))
  ticks[dial.value].set(value, { pixels, colour })
}

for (let value = 0; value <= 180; value += 10) {
  const major = value % 20 === 0
  const innerRadius = major ? 23 : [130, 150].includes(value) ? 26 : 25
  tick(speed, value, innerRadius, value >= 100 ? amber : white)
}

for (let value = 0; value <= 7000; value += 250) {
  const major = value % 1000 === 0
  tick(rpm, value, major ? 23 : 25, white)
}
tick(rpm, 7300, 26, amber)
tick(rpm, 7500, 25, amber)
tick(rpm, rpm.redline, 23, red)
tick(rpm, 8000, 23, red)

const speedLabelCentres = [
  [34, 46], [32, 39], [33, 31], [37, 24], [40, 19],
  [50, 17], [62, 19], [67, 25], [67, 33], [67, 40],
]
for (const [i, [x, y]] of speedLabelCentres.entries()) {
  const label = String(i * 20)
  face.text(label, x - (label.length * 2 - 1), y - 2, white)
}
for (let value = 0; value <= 8000; value += 1000) {
  const [x, y] = point(rpm.pivot, direction(rpm, value), 19)
  face.text(String(value / 1000), x - 1, y - 2, white)
}

// The upper slot is the odometer and the lower slit is the trip counter.
const [rx, ry, rw, rh] = readout.rect
face.box(rx - 1, ry - 1, rw + 2, rh + 2, black)
face.box(rx, ry, rw, rh, glass)
face.box(rx, ry + rh, rw, 1, '#36383b')
face.box(43, 45, 15, 5, black)
face.box(44, 46, 13, 3, '#151719')
face.box(59, 47, 5, 1, '#696960')
face.box(101, 45, 9, 1, '#696960')
face.box(102, 51, 7, 3, black)
face.box(104, 52, 3, 1, '#344255')
face.box(73, 51, 3, 3, black)
face.pixel(74, 52, '#565a5e')

function lamp(x, y, colour) {
  face.box(x, y, 7, 3, black)
  face.box(x + 2, y + 1, 3, 1, colour)
}

const warningColours = ['#544129', '#542d31', '#4c4239', '#542d31']
for (const [i, colour] of warningColours.entries()) {
  lamp(12 - (i >> 1), 21 + i * 5, colour)
  lamp(141 + (i >> 1), 21 + i * 5, warningColours[3 - i])
}
face.box(72, 11, 5, 5, black)
face.box(82, 11, 5, 5, black)
face.box(73, 13, 4, 1, '#4e6958')
face.box(83, 13, 4, 1, '#4e6958')
face.pixel(74, 12, '#4e6958')
face.pixel(85, 12, '#4e6958')
face.pixel(74, 14, '#4e6958')
face.pixel(85, 14, '#4e6958')

// The three auxiliary gauges read along horizontal strips on the real face.
function auxiliary(x, width, position, limit) {
  const y = 46
  face.box(x, y, width, 8, black)
  face.box(x + 1, y + 1, width - 2, 6, dialFace)
  face.box(x + 2, y + 2, width - 4, 1, '#a7a69b')
  face.box(x + 2, y + 3, 1, 1, '#a7a69b')
  face.box(x + Math.floor(width / 2), y + 3, 1, 1, '#a7a69b')
  face.box(x + width - 3, y + 3, 1, 1, '#a7a69b')
  if (limit !== undefined) face.box(x + limit, y + 2, 2, 1, '#ac4341')
  const tip = x + 2 + Math.round((width - 5) * position)
  face.line([x + Math.floor(width / 2), y + 6], [tip, y + 2], orange)
}

auxiliary(8, 17, 0.75, 2)
auxiliary(118, 16, 0.61)
auxiliary(136, 16, 0.5, 12)
face.box(18, 55, 3, 1, '#696960')
face.box(124, 55, 3, 1, '#696960')
face.box(142, 55, 3, 1, '#696960')

function magick(args, input) {
  return execFileSync('magick', args, { input, maxBuffer: 8 * 1024 * 1024 })
}

function save(path, pixels, width, height, scale = 1) {
  const resize = scale === 1 ? [] : ['-sample', `${100 * scale}%`]
  magick(['-size', `${width}x${height}`, '-depth', '8', 'rgba:-', ...resize,
    '-strip', `PNG32:${path}`], pixels)
  const decoded = magick([path, '-depth', '8', 'rgba:-'])
  assert.equal(decoded.length, width * height * 4 * scale ** 2)
  for (let y = 0; y < height * scale; y++) {
    for (let x = 0; x < width * scale; x++) {
      const source = (Math.floor(y / scale) * width + Math.floor(x / scale)) * 4
      const target = (y * width * scale + x) * 4
      assert.equal(decoded.readUInt32BE(target), pixels.readUInt32BE(source))
    }
  }
}

const faceColours = new Set()
for (let i = 0; i < face.bytes.length; i += 4) {
  assert([0, 255].includes(face.bytes[i + 3]))
  faceColours.add(face.bytes.readUInt32BE(i))
}
assert(w <= 160 && h === 64 && faceColours.size <= 32)
assert(rw >= 21 && rh >= 7)
for (let y = ry; y < ry + rh; y++) {
  for (let x = rx; x < rx + rw; x++) {
    assert.equal(face.bytes.readUInt32BE((y * w + x) * 4), 0x111617ff)
  }
}
for (const { pivot: [x, y] } of dials) {
  for (let row = y; row <= y + 4; row++) {
    for (let col = x - 4; col <= x + 4; col++) {
      assert.equal(face.bytes.readUInt32BE((row * w + col) * 4), 0x191a1dff)
    }
  }
}
for (const dial of dials) {
  for (const { pixels, colour } of ticks[dial.value].values()) {
    for (const [x, y] of pixels) {
      assert.equal(face.bytes.readUInt32BE((y * w + x) * 4), parseInt(colour.slice(1) + 'ff', 16),
        `${dial.value} tick overwritten at ${x},${y}`)
    }
  }
}

writeFileSync(`gauge_${id}.json`, JSON.stringify({ id, size, dials, readout }, null, 2) + '\n')
save(`gauge_${id}.png`, face.bytes, w, h)
save(`gauge_${id}_x4.png`, face.bytes, w, h, 4)

const calibration = JSON.parse(readFileSync(`gauge_${id}.json`, 'utf8'))
const sample = '3 127'
const sampleWidth = sample.length * 4 - 1
assert(sampleWidth <= rw && 5 <= rh)
const gap = 6
const proofWidth = 2 * w + gap
const proofHeight = 2 * h + gap
const proof = Buffer.alloc(proofWidth * proofHeight * 4)
const [speedDial, rpmDial] = calibration.dials
const poses = [[0, 0], [100, 3000], [80, 4000], [speedDial.to.value, rpmDial.redline]]
for (const [panel, values] of poses.entries()) {
  const preview = new Raster(face)
  for (const [i, dial] of calibration.dials.entries()) {
    const value = values[i]
    const heading = direction(dial, value)
    const tail = point(dial.pivot, heading, -dial.tail)
    const tip = point(dial.pivot, heading, dial.length)
    preview.line(tail, tip, dial.needle)
    if (dial.width === 2) {
      const [dx, dy] = Math.abs(heading[0]) > Math.abs(heading[1]) ? [0, 1] : [1, 0]
      preview.line([tail[0] + dx, tail[1] + dy], [tip[0] + dx, tip[1] + dy], dial.needle)
    }
    const [x, y] = dial.pivot
    preview.box(x - 1, y - 1, 3, 3, dial.hub)
    const [mark] = ticks[dial.value].get(value).pixels
    const [dx, dy] = [tip[0] - tail[0], tip[1] - tail[1]]
    const [tx, ty] = [mark[0] - tip[0], mark[1] - tip[1]]
    const miss = Math.abs(dx * ty - dy * tx) / Math.hypot(dx, dy)
    const gapToTick = Math.hypot(tx, ty)
    assert(miss <= 1 && gapToTick >= 1 && gapToTick <= 2,
      `${dial.value} ${value}: tip ${tip}, inner tick ${mark}, lateral miss ${miss.toFixed(2)} px`)
    console.log(`${dial.value} ${value}: tip ${tip}, inner tick ${mark}, lateral miss ${miss.toFixed(2)} px`)
  }
  preview.text(sample, rx + Math.floor((rw - sampleWidth) / 2), ry + 1, calibration.readout.ink)
  const col = (panel % 2) * (w + gap)
  const row = Math.floor(panel / 2) * (h + gap)
  for (let y = 0; y < h; y++) {
    preview.bytes.copy(proof, ((row + y) * proofWidth + col) * 4, y * w * 4, (y + 1) * w * 4)
  }
}
save(`check_${id}.png`, proof, proofWidth, proofHeight, 4)
console.log(`${w} × ${h}, ${faceColours.size} RGBA colours including transparency`)
