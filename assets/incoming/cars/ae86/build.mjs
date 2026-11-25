import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const colours = {
  yellow: '#eac21a', seam: '#94801e', rubber: '#222227', band: '#29292f',
  black: '#181a20', glass: '#343d49', slate: '#42444a', shadow: '#302f35',
  white: '#ffffff', silver: '#a6a7a0', alloy: '#707378', hub: '#53545b',
  red: '#ba392d', brake: '#e14c37', amber: '#eb9034', ivory: '#e9ddac',
}
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const add = (a, b) => a.map((x, i) => x + b[i])
const sub = (a, b) => a.map((x, i) => x - b[i])
const mul = (a, k) => a.map(x => x * k)
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0)
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d]
const unit = a => mul(a, 1 / Math.hypot(...a))
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const round = (x, places) => Number(x.toFixed(places))

function canvas(width, height, channels = 3, fill = '#000000') {
  const data = Buffer.alloc(width * height * channels)
  function pixel(x, y, colour) {
    if (x < 0 || x >= width || y < 0 || y >= height) return
    const offset = (y * width + x) * channels
    data[offset] = colour[0]
    data[offset + 1] = colour[1]
    data[offset + 2] = colour[2]
    if (channels === 4) data[offset + 3] = 255
  }
  function rect(x0, y0, x1, y1, colour) {
    const c = rgb(colour)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) pixel(x, y, c)
    }
  }
  function poly(points, colour) {
    const c = rgb(colour)
    const [xs, ys] = [0, 1].map(i => points.map(p => p[i]))
    for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++) {
      for (let x = Math.ceil(Math.min(...xs)); x <= Math.max(...xs); x++) {
        let inside = false
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [ax, ay] = points[j]
          const [bx, by] = points[i]
          if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside
        }
        if (inside) pixel(x, y, c)
      }
    }
  }
  function ellipse(x, y, rx, ry, colour) {
    const c = rgb(colour)
    for (let v = Math.ceil(y - ry); v <= y + ry; v++) {
      for (let u = Math.ceil(x - rx); u <= x + rx; u++) {
        if (((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 <= 1) pixel(u, v, c)
      }
    }
  }
  function line(a, b, colour) {
    const steps = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))
    const c = rgb(colour)
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0
      pixel(Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), c)
    }
  }
  function save(filename, scale = 1) {
    const header = `P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH ${channels}\nMAXVAL 255\nTUPLTYPE ${channels === 4 ? 'RGB_ALPHA' : 'RGB'}\nENDHDR\n`
    const args = ['pam:-', '-strip']
    if (scale !== 1) args.push('-scale', `${scale * 100}%`)
    args.push(`PNG${channels * 8}:${filename}`)
    execFileSync('magick', args, { input: Buffer.concat([Buffer.from(header), data]) })
  }
  if (channels === 3) rect(0, 0, width - 1, height - 1, fill)
  return { data, pixel, rect, poly, ellipse, line, save }
}

const atlas = canvas(128, 128, 3, colours.band)
const { rect, poly, ellipse, line } = atlas
const { yellow, seam, rubber, band, black, glass, slate, shadow, white, silver, alloy, hub, red, brake, amber, ivory } = colours
const side = ([, y, z]) => [2 + 123 * (z + 2.1) / 4.2, 38 - 35 * (y - .22) / 1.12]
const sidePoly = (points, colour) => poly(points.map(([z, y]) => side([0, y, z])), colour)
const sideLine = (a, b, colour) => line(side([0, a[1], a[0]]), side([0, b[1], b[0]]), colour)
const bonnet = ([x, , z]) => [25 + 22 * x / .72, 44 + 35 * (z - .82) / 1.28]
const roof = ([x, , z]) => [70 + 17 * x / .57, 44 + 24 * (z + .79) / 1.075]
const windshield = ([x, , z]) => [108.5 + 16 * x / lerp(.555, .693, (z - .285) / .535), 44 + 14 * (z - .285) / .535]
const hatch = ([x, , z]) => [108 + 16 * x / clamp(.551 + (-z - .79) * .14, .551, .697), 64 + 33 * (-z - .79) / 1.31]
const end = rear => ([x, y]) => [25 + x * 22 / .72, rear ? 125 - 19 * (y - .28) / .65 : 100 - 15 * (y - .28) / .51]

rect(1, 1, 126, 40, yellow)
rect(1, 29, 126, 40, band)
rect(1, 28, 126, 28, rubber)
rect(1, 36, 126, 40, black)
sidePoly([[-1.609,.959],[-.764,1.285],[.256,1.285],[.748,.954]], rubber)
sidePoly([[-1.471,.976],[-.747,1.253],[-.455,1.253],[-.499,.975]], glass)
sidePoly([[-.414,1.253],[.237,1.253],[.669,.975],[-.460,.975]], glass)
sideLine([-.62,.9],[-.568,.86], seam)
sideLine([-.568,.86],[-.55,.54], seam)
sideLine([.73,.921],[.755,.834], seam)
sideLine([.755,.834],[.737,.53], seam)
sideLine([-.55,.54],[.737,.53], seam)
sideLine([-.478,.842],[-.327,.846], band)
sideLine([-.478,.81],[-.35,.812], seam)
sideLine([-1.965,.856],[-1.835,.84], red)
sideLine([-1.965,.824],[-1.865,.811], amber)
sideLine([1.816,.699],[1.986,.675], amber)
sideLine([1.848,.665],[2.045,.642], black)
const [roundelX, roundelY] = side([0, .73, .058])
ellipse(roundelX, roundelY, 5.4, 5.8, white)

rect(1, 42, 49, 81, yellow)
for (const s of [-1, 1]) {
  const lid = [[7, 76], [19, 76], [18, 67], [7, 66]].map(([x, y]) => [25 + s * (x - 25), y])
  lid.forEach((point, i) => line(point, lid[(i + 1) % lid.length], seam))
}
line([3, 45], [47, 45], seam)
rect(51, 42, 89, 70, yellow)
rect(51, 43, 89, 43, seam)
rect(91, 42, 126, 60, rubber)
poly([[94,45],[123,45],[124,56],[122,57],[95,57],[93,56]], glass)
line([99, 56], [111, 55], black)
line([112, 56], [121, 55], black)
rect(90, 62, 126, 99, yellow)
poly([[93,65],[124,65],[125,86],[122,88],[94,88],[91,86]], rubber)
poly([[95,67],[122,67],[123,85],[121,86],[95,86],[93,85]], glass)
line([105, 86], [109, 83], black)
line([100, 82], [112, 83], black)
line([92, 95], [124, 95], seam)

rect(1, 83, 49, 102, band)
rect(1, 83, 49, 88, yellow)
rect(1, 89, 49, 95, black)
rect(5, 90, 17, 92, amber)
rect(33, 90, 45, 92, amber)
rect(5, 91, 9, 92, ivory)
rect(41, 91, 45, 92, ivory)
rect(19, 89, 31, 93, black)
line([19, 90], [31, 90], slate)
line([19, 92], [31, 92], shadow)
rect(17, 97, 33, 99, black)
rect(21, 94, 29, 97, slate)
rect(1, 100, 49, 102, black)

rect(1, 104, 49, 126, band)
rect(1, 105, 49, 108, yellow)
rect(1, 109, 49, 116, black)
for (const x of [4, 32]) {
  rect(x, 110, x + 14, 114, red)
  rect(x, 110, x + 14, 111, brake)
  rect(x, 113, x + 14, 114, amber)
}
rect(15, 113, 18, 114, ivory)
rect(32, 113, 35, 114, ivory)
rect(20, 113, 30, 117, shadow)
rect(21, 114, 29, 116, slate)
rect(1, 118, 49, 118, slate)
rect(1, 123, 49, 126, black)

rect(51, 72, 76, 97, rubber)
ellipse(63.5, 84.5, 9.1, 9.1, slate)
ellipse(63.5, 84.5, 7.65, 7.65, silver)
ellipse(63.5, 84.5, 6.2, 6.2, hub)
poly([[61,78],[65,78],[66,83],[70,81],[71,85],[66,87],[67,91],[63,92],[62,87],[57,89],[56,85],[61,83]], alloy)
ellipse(63.5, 84.5, 2.2, 2.2, silver)
ellipse(63.5, 84.5, .9, .9, hub)
rect(51, 99, 79, 109, rubber)
rect(55, 99, 56, 109, band)
rect(73, 99, 74, 109, band)
rect(82, 101, 85, 104, alloy)
rect(86, 101, 89, 104, black)
rect(82, 106, 85, 109, slate)

const decals = canvas(128, 128, 4)
const ink = '#202632', paper = '#fff0c8', gold = '#ffc34e', rust = '#e05e31'
const mint = '#6edac3', aqua = '#268997', berry = '#dd5072', plum = '#553a72', lime = '#bdd858'
function emblem(x, y, draw) {
  draw((points, c) => decals.poly(points.map(([u, v]) => [u + x, v + y]), c),
    (u, v, rx, ry, c) => decals.ellipse(u + x, v + y, rx, ry, c))
}
emblem(4, 4, (p) => {
  p([[17,0],[33,15],[33,20],[17,34],[1,20],[1,15]], ink)
  p([[17,3],[30,17],[17,31],[4,17]], rust)
  p([[15,26],[11,22],[11,17],[16,12],[17,7],[22,13],[21,17],[24,16],[24,22],[20,26]], gold)
  p([[17,25],[15,22],[19,17],[20,22],[19,25]], paper)
})
emblem(47, 4, (p) => {
  p([[5,6],[28,6],[33,11],[33,22],[26,30],[9,30],[1,23],[1,11]], ink)
  p([[6,8],[27,8],[31,12],[31,21],[25,28],[10,28],[3,22],[3,12]], plum)
  p([[17,9],[20,15],[29,18],[20,21],[17,27],[14,21],[5,18],[14,15]], paper)
  p([[17,14],[18,17],[22,18],[18,19],[17,22],[16,19],[12,18],[16,17]], berry)
})
emblem(90, 4, (p) => {
  p([[5,7],[35,7],[30,27],[0,27]], ink)
  p([[7,9],[33,9],[32,12],[6,12]], aqua)
  p([[6,13],[32,13],[29,23],[3,23]], paper)
  for (let i = 0; i < 4; i++) {
    const x = 6 + 6 * i
    const y = 13 + 5 * (i % 2)
    p([[x,y],[x+6,y],[x+5,y+5],[x-1,y+5]], ink)
  }
  p([[3,24],[29,24],[28,25],[2,25]], mint)
})
emblem(4, 47, (p, e) => {
  e(17,17,16,16,ink)
  e(17,17,13,13,aqua)
  p([[5,19],[10,16],[13,10],[18,8],[24,11],[26,15],[21,14],[18,16],[23,19],[28,17],[27,22],[22,25],[16,24],[11,21]], mint)
  p([[10,16],[13,10],[18,8],[24,11],[25,13],[19,11],[15,12],[13,16]], paper)
})
emblem(47, 47, (p) => {
  p([[10,3],[25,3],[32,10],[31,24],[24,31],[9,31],[2,24],[3,10]], ink)
  p([[11,5],[24,5],[30,11],[29,23],[23,29],[10,29],[4,23],[5,11]], paper)
  p([[19,7],[10,19],[16,19],[14,27],[25,14],[19,14],[22,7]], berry)
})
emblem(90, 47, (p, e) => {
  p([[0,10],[12,10],[15,7],[20,7],[23,10],[35,10],[32,17],[30,21],[23,23],[20,27],[15,27],[12,23],[5,21],[3,17]], ink)
  p([[2,12],[13,12],[13,15],[4,15]], gold)
  p([[5,17],[13,17],[14,20],[7,20]], rust)
  p([[22,12],[33,12],[31,15],[22,15]], gold)
  p([[22,17],[30,17],[28,20],[21,20]], rust)
  e(17.5,17,6,7,rust)
  e(17.5,17,3.5,4.5,gold)
})
emblem(4, 89, (p) => {
  p([[8,5],[25,5],[34,14],[34,21],[26,29],[8,29],[0,21],[0,13]], ink)
  p([[7,10],[12,10],[19,17],[12,24],[7,24],[14,17]], aqua)
  p([[14,10],[19,10],[26,17],[19,24],[14,24],[21,17]], mint)
  p([[21,10],[25,10],[32,17],[25,24],[21,24],[27,17]], lime)
})
emblem(47, 89, (p, e) => {
  p([[17,0],[23,8],[34,17],[23,26],[17,34],[11,26],[0,17],[11,8]], ink)
  e(17,17,9,9,plum)
  p([[3,18],[14,12],[24,9],[30,10],[30,14],[24,19],[12,24],[5,24],[5,21],[13,21],[25,15],[27,12],[23,12],[12,16],[6,20]], berry)
  p([[18,6],[20,13],[26,15],[20,17],[18,24],[16,17],[10,15],[16,13]], paper)
})
emblem(90, 89, (p) => {
  p([[4,5],[31,5],[33,8],[32,22],[18,31],[3,22],[2,8]], ink)
  p([[6,8],[29,8],[30,11],[29,21],[18,28],[6,21],[5,11]], gold)
  p([[8,10],[27,10],[27,20],[18,26],[8,20]], rust)
  p([[17,10],[20,15],[26,15],[21,19],[23,24],[17,21],[12,24],[13,19],[9,15],[15,15]], paper)
})

function mesh() { return { positions: [], uvs: [] } }
function face(mesh, points, mapping, outside) {
  const normal = cross(sub(points[1], points[0]), sub(points[2], points[0]))
  if (Math.hypot(...normal) < 1e-9) return
  const orientation = dot(normal, outside)
  assert(Math.abs(orientation) > 1e-9, 'Face has no outward direction')
  const ordered = orientation > 0 ? points : [points[0], points[2], points[1]]
  for (const p of ordered) {
    const [u, v] = mapping(p)
    mesh.positions.push(...p.map(x => round(x, 3)))
    mesh.uvs.push(round((u + .5) / 128, 6), round(1 - (v + .5) / 128, 6))
  }
}
function quad(mesh, a, b, c, d, mapping, outside) {
  face(mesh, [a, b, c], mapping, outside)
  face(mesh, [a, c, d], mapping, outside)
}

const profile = [
  // z, maximum half-width at the shoulder, body rail height, sill height
  [-2.1,.711,.853,.303], [-1.99,.765,.883,.275], [-1.845,.793,.895,.247],
  [-1.725,.799,.886,.247], [-1.225,.804,.912,.247], [-.79,.799,.938,.247],
  [.285,.798,.938,.247], [.82,.795,.925,.247], [1.225,.804,.875,.247],
  [1.62,.792,.824,.247], [1.92,.761,.774,.275], [2.1,.711,.727,.298],
]
const greenhouse = [
  // z, roof-edge half-width and height, roof centre height
  [-1.725,.697,0,0], [-.79,.551,1.315,1.328], [-.47,.566,1.325,1.34],
  [.02,.569,1.325,1.34], [.285,.555,1.315,1.328], [.82,.693,0,0],
]
function sample(rows, z) {
  const i = Math.max(0, rows.findIndex(row => row[0] >= z) - 1)
  const [a, b] = rows.slice(i, i + 2)
  return a.slice(1).map((x, column) => lerp(x, b[column + 1], (z - a[0]) / (b[0] - a[0])))
}
const arches = new Map()
for (const axle of [-1.225, 1.225]) {
  for (let i = 0; i <= 4; i++) {
    const angle = i * Math.PI / 4
    const z = round(axle - .398 * Math.cos(angle), 6)
    const atSill = i === 0 || i === 4
    arches.set(z, { i, atSill, y: atSill ? .247 : .32 + .398 * Math.sin(angle),
      lipZ: axle - .365 * Math.cos(angle), lipY: .32 + .365 * Math.sin(angle) })
  }
}
// Avoid narrow slices where an arch station almost coincides with a body station.
const archZ = [...arches.keys()]
const stations = [...new Set([...archZ, ...greenhouse.map(row => row[0]),
  ...profile.map(row => row[0]).filter(z => archZ.every(a => Math.abs(z - a) > .018)),
])].sort((a, b) => a - b)
function section(z, sign) {
  const [w, y, sill] = sample(profile, z)
  const arch = arches.get(z)
  const railX = w - .102
  const rail = [sign * railX, y + .014, z]
  const hood = [0, y + .027, z]
  let top = rail
  let centre = hood
  if (z > -1.725 && z < .82) {
    const rows = greenhouse.map(([at, width, edgeY, centerY]) => {
      const railY = sample(profile, at)[1]
      return [at, width, edgeY || railY + .014, centerY || railY + .027]
    })
    const [x, edgeY, centerY] = sample(rows, z)
    top = [sign * x, edgeY, z]
    centre = [0, centerY, z]
  }
  const bottom = [sign * (w - .033), arch?.y ?? sill, z]
  const lip = arch && (arch.atSill ? bottom : [sign * Math.min(.815, w + .011), arch.lipY, arch.lipZ])
  return { bottom, lip, shoulder: [sign * w, y - .075, z],
    fender: [sign * (w - .028), y, z], rail, top, centre }
}
const body = mesh()
for (const sign of [-1, 1]) {
  const out = [sign, 0, 0]
  for (let i = 0; i < stations.length - 1; i++) {
    const a = section(stations[i], sign)
    const b = section(stations[i + 1], sign)
    quad(body, a.bottom, b.bottom, b.shoulder, a.shoulder, side, out)
    quad(body, a.shoulder, b.shoulder, b.fender, a.fender, side, out)
    const z = (stations[i] + stations[i + 1]) / 2
    const panel = z < -.79 ? hatch : z < .285 ? roof : z < .82 ? windshield : bonnet
    if (a.lip && b.lip && arches.get(stations[i]).i < arches.get(stations[i + 1]).i) {
      quad(body, a.lip, b.lip, b.bottom, a.bottom, side, out)
    }
    quad(body, a.fender, b.fender, b.rail, a.rail, () => [45, 57], [0, 1, 0])
    quad(body, a.rail, b.rail, b.top, a.top, side, out)
    quad(body, a.top, b.top, b.centre, a.centre, panel, [0, 1, 0])
  }
  const upper = p => [0, p[1], p[2]]
  for (const z of [-2.1, 2.1]) {
    const s = section(z, sign)
    const cap = end(z < 0)
    quad(body, s.bottom, s.shoulder, upper(s.shoulder), upper(s.bottom), cap, [0, 0, Math.sign(z)])
    face(body, [s.shoulder, s.fender, upper(s.shoulder)], cap, [0, 0, Math.sign(z)])
    face(body, [s.fender, s.rail, upper(s.shoulder)], cap, [0, 0, Math.sign(z)])
    face(body, [s.rail, s.centre, upper(s.shoulder)], cap, [0, 0, Math.sign(z)])
  }
}

for (const sign of [-1, 1]) {
  const root = [[.650,.975,.593],[.650,1.013,.608],[.650,1.005,.682],[.650,.971,.699]]
  const housing = [[.810,.990,.561],[.814,1.046,.571],[.808,1.036,.685],[.808,.984,.700]]
  const point = ([x, y, z]) => [sign * x, y, z]
  const [a, b, c, d] = root.map(point)
  const [e, f, g, h] = housing.map(point)
  const shell = () => [87, 102]
  quad(body, a, e, f, b, () => [83, 107], [0, 0, -1])
  quad(body, b, f, g, c, shell, [0, 1, 0])
  quad(body, c, g, h, d, shell, [0, 0, 1])
  quad(body, d, h, e, a, shell, [0, -1, 0])
  quad(body, e, f, g, h, shell, [sign, 0, 0])
}

const exhaust = [-.54, .257, -2.1]
const tip = [], pipe = []
for (let i = 0; i < 6; i++) {
  const t = i * Math.PI / 3
  tip.push(add(exhaust, [.038 * Math.cos(t), .028 * Math.sin(t), 0]))
  pipe.push(add(exhaust, [.035 * Math.cos(t), .026 * Math.sin(t), .16]))
}
for (let i = 0; i < 6; i++) {
  const j = (i + 1) % 6
  quad(body, tip[i], tip[j], pipe[j], pipe[i], () => [83, 102], sub(tip[i], exhaust))
  const inner = p => add(exhaust, mul(sub(p, exhaust), .70))
  quad(body, tip[i], tip[j], inner(tip[j]), inner(tip[i]), () => [83, 102], [0, 0, -1])
  face(body, [inner(tip[i]), inner(tip[j]), exhaust], () => [87, 102], [0, 0, -1])
}

const wheel = mesh()
const rim = ([, y, z]) => [63.5 + 11 * z / .32, 84.5 - 11 * y / .32]
const tread = ([x]) => [52 + (x + .1) / .2 * 26, 104]
const octagon = Array.from({ length: 8 }, (_, i) => {
  const t = i * Math.PI / 4
  return [.1, .32 * Math.cos(t), .32 * Math.sin(t)]
})
for (let i = 0; i < 8; i++) {
  const a = octagon[i], b = octagon[(i + 1) % 8]
  quad(wheel, a, b, [-.1, b[1], b[2]], [-.1, a[1], a[2]], tread, [0, a[1], a[2]])
}
for (let i = 1; i < 7; i++) face(wheel, [octagon[0], octagon[i], octagon[i + 1]], rim, [1, 0, 0])

const model = {
  id: 'ae86', body, wheel,
  wheels: [[-.715,.32,1.225],[.715,.32,1.225],[-.715,.32,-1.225],[.715,.32,-1.225]],
  mounts: {
    exhaust, roof: section(-.225, 1).centre, rearWing: section(-1.99, 1).centre,
    frontBumper: [0,.36,2.1], rearBumper: [0,.36,-2.1], bonnet: section(1.46, 1).centre,
  },
}
for (const mount of Object.values(model.mounts)) mount.forEach((x, i) => { mount[i] = round(x, 3) })

function verify() {
  for (const [part, budget] of [[body, 500], [wheel, 24]]) {
    const count = part.positions.length / 9
    assert(Number.isInteger(count) && count > 0 && count <= budget, `Triangle count ${count} exceeds ${budget}`)
    assert.equal(part.uvs.length, count * 6)
    assert(part.uvs.every(uv => Number.isFinite(uv) && uv >= 0 && uv <= 1))
    const edges = new Set()
    for (let i = 0; i < part.positions.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map(offset => part.positions.slice(i + offset, i + offset + 3))
      assert(Math.hypot(...cross(sub(b, a), sub(c, a))) > 0, `Degenerate triangle at ${i / 9}`)
      for (const [from, to] of [[a, b], [b, c], [c, a]]) {
        const key = `${from}|${to}`
        assert(!edges.has(key), `Repeated directed edge ${key}`)
        edges.add(key)
      }
    }
  }
  for (const [image, channels, limit] of [[atlas, 3, 32], [decals, 4, 16]]) {
    const seen = new Set()
    for (let i = 0; i < image.data.length; i += channels) seen.add(image.data.subarray(i, i + channels).toString('hex'))
    assert(seen.size <= limit && image.data.length === 128 * 128 * channels)
  }
}

function format(model) {
  const rows = (values, size) => Array.from({ length: values.length / size },
    (_, i) => '      ' + values.slice(i * size, (i + 1) * size).join(', '))
  const part = mesh => `{\n    "positions": [\n${rows(mesh.positions, 9).join(',\n')}\n    ],\n    "uvs": [\n${rows(mesh.uvs, 6).join(',\n')}\n    ]\n  }`
  const mounts = Object.entries(model.mounts).map(([name, p]) => `    "${name}": ${JSON.stringify(p)}`)
  return `{\n  "id": "${model.id}",\n  "body": ${part(model.body)},\n  "wheel": ${part(model.wheel)},\n  "wheels": ${JSON.stringify(model.wheels)},\n  "mounts": {\n${mounts.join(',\n')}\n  }\n}\n`
}

verify()
writeFileSync('ae86.json', format(model))
atlas.save('car_kurolla_livery.png')
atlas.save('car_kurolla_livery_x4.png', 4)
decals.save('car_kurolla_stickers.png')

const preview = canvas(812, 492, 3, '#1c2329')
const asset = JSON.parse(readFileSync('ae86.json', 'utf8'))
const panels = [
  { x: 4, y: 4, eye: [5.5, 2.62, 6.15], aim: [0, .64, .06], focal: 568 },
  { x: 408, y: 4, eye: [7.2, 1.32, 0], aim: [0, .64, 0], scale: 74 },
  { x: 4, y: 248, eye: [-5.1, 2.55, -6.15], aim: [0, .63, -.05], focal: 548 },
  { x: 408, y: 248, eye: [0, 2.4, -6], aim: [0, .65, .05], focal: 366 },
]
const light = unit([-.39, 1, -.31])
const bayer = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]
const edge = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])

function render({ x: ox, y: oy, eye, aim, focal, scale }) {
  const w = 400, h = 240, cx = w / 2, cy = h / 2 - 4
  const view = unit(sub(aim, eye))
  const right = unit(cross(view, [0, 1, 0]))
  const up = cross(right, view)
  const depth = new Float32Array(w * h).fill(Infinity)
  const project = p => {
    const d = sub(p, eye)
    const z = dot(d, view)
    const zoom = scale ?? focal / z
    return [Math.round(cx + zoom * dot(d, right)), Math.round(cy - zoom * dot(d, up)), z]
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = x + .5 - cx, sy = cy - y - .5
      const offset = add(mul(right, sx), mul(up, sy))
      const origin = scale ? add(eye, mul(offset, 1 / scale)) : eye
      const ray = scale ? view : add(view, mul(offset, 1 / focal))
      const t = -origin[1] / ray[1]
      const floor = scale || t > 0
      const ground = add(origin, mul(ray, t))
      const distant = clamp((t - 4) / 20, 0, 1)
      const penumbra = clamp((1.22 - Math.hypot(ground[0] / .91, (ground[2] + .04) / 2.08)) * 4.5, 0, 1)
      const contact = clamp(1 - Math.hypot((Math.abs(ground[0]) - .715) * 5.2,
        (Math.abs(ground[2]) - 1.225) * 4.1), 0, 1)
      const tone = floor ? Math.round(65 - 24 * distant - 26 * penumbra - 15 * contact) : 41
      preview.pixel(ox + x, oy + y, [tone, tone + 6, tone + 10])
    }
  }
  function draw(mesh, centre = [0, 0, 0], mirror = false) {
    for (let i = 0, uv = 0; i < mesh.positions.length; i += 9, uv += 6) {
      const order = mirror ? [0, 2, 1] : [0, 1, 2]
      const p = order.map(j => {
        const point = mesh.positions.slice(i + 3 * j, i + 3 * j + 3)
        if (mirror) point[0] *= -1
        return add(point, centre)
      })
      const normal = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])))
      if (dot(normal, scale ? mul(view, -1) : sub(eye, p[0])) <= 0) continue
      const points = p.map(project)
      const [a, b, c] = points
      const area = edge(a, b, c[0], c[1])
      if (area === 0) continue
      const tex = order.map(j => mesh.uvs.slice(uv + 2 * j, uv + 2 * j + 2))
      const xs = points.map(p => p[0]), ys = points.map(p => p[1])
      const shade = .75 + .29 * Math.max(0, dot(normal, light))
      for (let y = Math.max(0, Math.min(...ys)); y < Math.min(h, Math.max(...ys)); y++) {
        for (let x = Math.max(0, Math.min(...xs)); x < Math.min(w, Math.max(...xs)); x++) {
          const s = edge(b, c, x + .5, y + .5) / area
          const t = edge(c, a, x + .5, y + .5) / area
          const r = 1 - s - t
          if (Math.min(s, t, r) < -1e-9) continue
          const z = scale ? s * a[2] + t * b[2] + r * c[2] : 1 / (s / a[2] + t / b[2] + r / c[2])
          const index = y * w + x
          if (z >= depth[index]) continue
          depth[index] = z
          const u = clamp(Math.floor(128 * (s * tex[0][0] + t * tex[1][0] + r * tex[2][0])), 0, 127)
          const v = clamp(Math.floor(128 * (1 - s * tex[0][1] - t * tex[1][1] - r * tex[2][1])), 0, 127)
          const src = (v * 128 + u) * 3
          const dither = bayer[y % 4][x % 4] / 16
          const lit = [0, 1, 2].map(j => Math.round(clamp(Math.floor(atlas.data[src + j] * shade * 31 / 255 + dither), 0, 31) * 255 / 31))
          preview.pixel(ox + x, oy + y, lit)
        }
      }
    }
  }
  draw(asset.body)
  for (const centre of asset.wheels) draw(asset.wheel, centre, centre[0] < 0)
  assert(depth.some(Number.isFinite))
}
panels.forEach(render)
preview.save('preview.png', 2)
console.log(`${body.positions.length / 9} body triangles, ${wheel.positions.length / 9} wheel triangles`)
