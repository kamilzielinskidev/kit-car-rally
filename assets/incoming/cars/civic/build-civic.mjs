import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const blue = '#2650CC', seam = '#172E76', blueTrim = '#2043AD';
const ink = '#141A26', trim = '#242D3C', glass = '#26354D', glassEdge = '#414D62';
const white = '#F1F1E8', fog = '#A1B1BF', lens = '#D4DFDF', cream = '#F5E5B8';
const amber = '#ECA43B', rust = '#BD6739', red = '#C22E3C', redBright = '#E34D4E', redDark = '#792634';
const rubber = '#20242B', groove = '#171A20', sidewall = '#2D333D';
const metal = '#697787', alloy = '#AAB6BD', silver = '#DAE0DD';
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const round = n => Math.round(n * 1000) / 1000 || 0;
const rgba = hex => [...Buffer.from(hex.slice(1), 'hex'), 255];

function bitmap(width, height, fill) {
  const pixels = Buffer.alloc(width * height * 4);
  if (fill) pixels.fill(Buffer.from(rgba(fill)));
  function pixel(x, y, color) {
    if (x >= 0 && x < width && y >= 0 && y < height) pixels.set(color, (x + y * width) * 4);
  }
  function region(x0, y0, x1, y1, color, contains) {
    const value = rgba(color);
    for (let y = Math.ceil(y0); y <= y1; y++) {
      for (let x = Math.ceil(x0); x <= x1; x++) if (!contains || contains(x, y)) pixel(x, y, value);
    }
  }
  const rect = (x0, y0, x1, y1, color) => region(x0, y0, x1, y1, color);
  const ellipse = (x, y, rx, ry, color) => region(x - rx, y - ry, x + rx, y + ry, color,
    (px, py) => ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 <= 1);
  function poly(points, color) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    region(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), color, (x, y) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[i], [bx, by] = points[j];
        if ((ay > y) !== (by > y) && x < mix(ax, bx, (y - ay) / (by - ay))) inside = !inside;
      }
      return inside;
    });
  }
  function line(x0, y0, x1, y1, color) {
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    const value = rgba(color);
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      pixel(Math.round(mix(x0, x1, t)), Math.round(mix(y0, y1, t)), value);
    }
  }
  return { width, height, pixels, pixel, rect, ellipse, poly, line };
}

function magick(args, input) {
  const result = spawnSync('magick', args, { input });
  assert.equal(result.status, 0, result.error?.message ?? result.stderr.toString());
  return result.stdout;
}

function save(image, name, alpha = false) {
  magick(['-size', `${image.width}x${image.height}`, '-depth', '8', 'rgba:-', '-strip',
    '-define', 'png:exclude-chunk=time', `${alpha ? 'PNG32' : 'PNG24'}:${name}`], image.pixels);
}

const bodyUV = (z, y) => [mix(1, 126, (z + 2.035) / 4.07), mix(43, 1, (y - .21) / .67)];
const fasciaUV = (rear, x, y) => [mix(rear ? 65 : 1, rear ? 126 : 62, (x + .70) / 1.40), mix(69, 47, (y - .23) / .60)];
const sideGlassUV = (z, y) => [mix(1, 45, (z + 1.83) / 2.77), mix(115, 98, (y - .78) / .56)];
const rimUV = (y, z) => [114.5 + z * 34.5, 109.5 - y * 34.5];
const sampleUV = ([x, y]) => [(x + .5) / 128, 1 - (y + .5) / 128];
const last = array => array.at(-1);
const stripeTop = .464, stripeBottom = .359;

const livery = bitmap(128, 128, ink);
const { rect, ellipse, poly, line } = livery;
rect(0, 0, 127, 44, blue);
function sidePoly(points, color) {
  poly(points.map(([z, y]) => bodyUV(z, y)), color);
}
function sideLine(points, color) {
  const pixels = points.map(([z, y]) => bodyUV(z, y));
  for (let i = 1; i < pixels.length; i++) line(...pixels[i - 1], ...pixels[i], color);
}
function band(yRange, x0, x1, yLow, yHigh, color) {
  rect(x0, Math.round(yRange(yHigh)), x1, Math.round(yRange(yLow)), color);
}
const sideY = y => bodyUV(0, y)[1];
band(sideY, 0, 127, stripeBottom, stripeTop, white);
band(sideY, 0, 127, .185, .267, trim);
sideLine([[-.625, .827], [-.582, .690], [-.545, .280], [.686, .280], [.754, .478], [.825, .815]], seam);
sideLine([[-.515, .728], [-.385, .728]], ink);
sideLine([[-1.37, .741], [-1.285, .741], [-1.285, .674], [-1.367, .674]], blueTrim);
sideLine([[-1.79, .739], [-1.73, .733]], rust);
sidePoly([[-2.035, .777], [-1.834, .777], [-1.767, .743], [-1.796, .660], [-2.035, .665]], ink);
sidePoly([[-2.035, .756], [-1.824, .756], [-1.799, .738], [-1.824, .681], [-2.035, .683]], red);
sideLine([[-2.035, .728], [-1.819, .728]], redBright);
sidePoly([[1.778, .654], [1.894, .674], [2.035, .664], [2.035, .564], [1.877, .568]], ink);
sidePoly([[1.823, .641], [1.905, .653], [2.035, .642], [2.035, .589], [1.88, .591]], amber);
sideLine([[.967, .612], [1.034, .612]], amber);
ellipse(...bodyUV(.065, .636), .157 * 125 / 4.07, .157 * 42 / .67, white);

for (const rear of [false, true]) {
  const [left, right] = rear ? [64, 127] : [0, 63];
  const faceY = y => fasciaUV(rear, 0, y)[1];
  rect(left, 46, right, 70, blue);
  band(faceY, left, right, .220, .280, trim);
  band(faceY, left, right, stripeBottom, stripeTop, white);
  const patch = (points, color) => poly(points.map(([x, y]) => fasciaUV(rear, x, y)), color);
  const faceRect = (x0, y0, x1, y1, color) => {
    const p = fasciaUV(rear, x0, y1).map(Math.round), q = fasciaUV(rear, x1, y0).map(Math.round);
    rect(...p, ...q, color);
  };
  for (const sign of [-1, 1]) {
    const lamp = (points, color) => patch(points.map(([x, y]) => [sign * x, y]), color);
    if (rear) {
      lamp([[.205, .776], [.752, .776], [.752, .647], [.236, .650], [.205, .676]], ink);
      lamp([[.231, .754], [.751, .754], [.751, .676], [.244, .676], [.228, .696]], red);
      lamp([[.23, .75], [.751, .75], [.751, .724], [.23, .724]], redBright);
      lamp([[.239, .714], [.425, .714], [.425, .678], [.242, .678]], amber);
      lamp([[.257, .713], [.335, .713], [.335, .682], [.257, .682]], lens);
      lamp([[.447, .712], [.749, .712], [.749, .685], [.447, .685]], redDark);
    } else {
      lamp([[.168, .662], [.746, .662], [.746, .562], [.235, .562], [.181, .581]], ink);
      lamp([[.189, .642], [.742, .642], [.742, .589], [.242, .584], [.204, .605]], lens);
      lamp([[.212, .639], [.422, .639], [.422, .600], [.242, .600]], cream);
      lamp([[.562, .644], [.742, .644], [.742, .585], [.554, .585]], amber);
      lamp([[.562, .607], [.742, .607], [.742, .585], [.554, .585]], rust);
    }
  }
  if (rear) {
    faceRect(-.186, .551, .186, .659, ink);
    faceRect(-.143, .576, .143, .632, fog);
    faceRect(-.68, .473, .68, .506, trim);
    faceRect(-.462, .289, -.342, .322, redDark);
    faceRect(.342, .289, .462, .322, redDark);
  } else {
    faceRect(-.189, .594, .189, .636, ink);
    faceRect(-.156, .608, .156, .621, trim);
    patch([[-.431, .442], [.431, .442], [.375, .319], [-.375, .319]], ink);
    faceRect(-.329, .351, .329, .371, trim);
    faceRect(-.126, .364, .126, .414, glassEdge);
    faceRect(-.597, .312, -.497, .343, trim);
    faceRect(.497, .312, .597, .343, trim);
  }
}

rect(0, 72, 49, 95, blue);
line(9, 74, 12, 91, blueTrim);
line(40, 74, 37, 91, blueTrim);
line(12, 91, 37, 91, blueTrim);
line(9, 74, 40, 74, seam);
rect(51, 72, 95, 95, blue);
rect(97, 72, 127, 95, blue);
line(102, 90, 122, 90, blueTrim);

rect(0, 97, 46, 116, blue);
function sideWindow(points, color) {
  poly(points.map(([z, y]) => sideGlassUV(z, y)), color);
}
sideWindow([[-1.663, .863], [-1.014, 1.274], [-.421, 1.306], [.220, 1.265], [.829, .805], [-.416, .845]], ink);
sideWindow([[-1.517, .883], [-.971, 1.236], [-.511, 1.264], [-.553, .875]], glass);
sideWindow([[-.384, .868], [-.358, 1.270], [.188, 1.229], [.713, .834]], glass);
line(...sideGlassUV(.206, 1.223), ...sideGlassUV(.72, .825), glassEdge);
for (const [x0, x1] of [[48, 74], [76, 100]]) {
  rect(x0, 97, x1, 113, ink);
  rect(x0 + 2, 100, x1 - 2, 110, glass);
  line(x0 + 3, 110, x1 - 3, 110, trim);
}
line(53, 109, 62, 108, ink);
line(64, 109, 70, 108, ink);
line(86, 110, 92, 107, ink);

rect(102, 97, 127, 122, groove);
ellipse(114.5, 109.5, 10.6, 10.6, rubber);
ellipse(114.5, 109.5, 8.9, 8.9, sidewall);
ellipse(114.5, 109.5, 7.9, 7.9, silver);
ellipse(114.5, 109.5, 6.6, 6.6, trim);
for (let i = 0; i < 5; i++) {
  const angle = i * 2 * Math.PI / 5 - Math.PI / 2;
  const polar = (radius, angleOffset) => [114.5 + Math.cos(angle + angleOffset) * radius,
    109.5 + Math.sin(angle + angleOffset) * radius];
  poly([polar(1.6, -.59), polar(6.9, -.24), polar(7.9, .14), polar(2.5, .51)], alloy);
}
ellipse(114.5, 109.5, 2.6, 2.6, silver);
ellipse(114.5, 109.5, 1, 1, metal);
rect(0, 117, 46, 127, rubber);
line(0, 120, 46, 120, groove);
line(0, 124, 46, 124, groove);
for (let x = 4; x <= 42; x += 6) {
  line(x, 121, x + 2, 123, sidewall);
  line(x, 118, x + 1, 119, groove);
  line(x + 1, 125, x, 126, groove);
}
const swatches = { blue: [51, 119], trim: [60, 119], dark: [69, 119], abs: [78, 119], metal: [87, 119] };
for (const [name, color] of Object.entries({ blue, trim, dark: ink, abs: glassEdge, metal })) {
  const [x, y] = swatches[name];
  rect(x - 3, y - 3, x + 3, y + 3, color);
}

const stickers = bitmap(128, 128);
function emblem(column, row, draw) {
  const left = 42 * column + 1, top = 42 * row + 1;
  const shape = (points, color) => stickers.poly(points.map(([x, y]) => [left + x, top + y]), color);
  const disc = (x, y, rx, ry, color) => stickers.ellipse(left + x, top + y, rx, ry, color);
  const box = (x0, y0, x1, y1, color) => stickers.rect(left + x0, top + y0, left + x1, top + y1, color);
  draw(shape, disc, box);
}
const navy = '#18203B', ivory = '#F6E9CF', jade = '#36BD97', sky = '#56A5DC';
const yellow = '#F7C74C', coral = '#F0654E', purple = '#7757B5', pink = '#F191A0';
function star(x, y, outer, inner) {
  return Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 5 - .5) * Math.PI, radius = i % 2 ? inner : outer;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });
}
emblem(0, 0, (p, e) => {
  e(20, 20, 17, 12, ivory); e(20, 20, 15, 10, navy);
  p([[4, 22], [13, 22], [20, 11], [28, 11], [23, 18], [34, 18], [26, 22], [18, 30], [12, 30], [18, 22]], yellow);
  p([[7, 18], [15, 15], [12, 18]], coral);
});
emblem(1, 0, (p, e) => {
  p([[6, 10], [20, 5], [34, 10], [32, 27], [20, 36], [8, 27]], ivory);
  p([[8, 11], [20, 7], [32, 11], [30, 26], [20, 33], [10, 26]], navy);
  p([[20, 10], [24, 17], [23, 20], [29, 17], [29, 24], [25, 29], [17, 30], [12, 25], [12, 20], [17, 23], [16, 17]], coral);
  p([[20, 18], [21, 23], [25, 22], [23, 27], [19, 30], [16, 26]], yellow);
});
emblem(2, 0, (p, e, r) => {
  e(20, 20, 16, 16, navy); e(20, 20, 14, 14, ivory);
  e(20, 20, 11, 11, jade);
  p([[10, 17], [17, 17], [20, 11], [24, 16], [31, 16], [27, 23], [20, 23], [17, 28], [12, 25]], navy);
  for (const [x, y] of [[12, 18], [18, 15], [23, 17], [18, 21], [24, 21], [13, 23]]) r(x, y, x + 2, y + 2, ivory);
});
emblem(0, 1, p => {
  p([[1, 13], [14, 16], [20, 10], [26, 16], [39, 13], [34, 24], [23, 30], [17, 30], [6, 24]], navy);
  p([[4, 16], [16, 19], [20, 15], [24, 19], [36, 16], [32, 22], [23, 26], [17, 26], [8, 22]], sky);
  p([[4, 16], [16, 19], [14, 22], [7, 20]], ivory);
  p([[36, 16], [24, 19], [26, 22], [33, 20]], ivory);
  p(star(20, 20, 13, 6.6), navy); p(star(20, 20, 10, 5), yellow);
});
emblem(1, 1, p => {
  p([[20, 3], [37, 20], [20, 37], [3, 20]], navy);
  p([[20, 6], [34, 20], [20, 34], [6, 20]], ivory);
  p([[20, 9], [31, 20], [20, 31], [9, 20]], purple);
  p([[12, 20], [21, 12], [28, 20], [23, 20], [23, 26], [17, 26], [17, 20]], ivory);
  p([[23, 21], [23, 26], [17, 26]], pink);
});
emblem(2, 1, p => {
  p([[3, 15], [36, 8], [38, 14], [29, 30], [4, 34], [1, 28]], navy);
  p([[4, 24], [11, 13], [17, 12], [10, 23], [10, 28], [4, 29]], coral);
  p([[14, 22], [20, 11], [27, 10], [20, 21], [20, 26], [14, 27]], yellow);
  p([[24, 20], [30, 10], [35, 10], [29, 20], [29, 25], [24, 26]], ivory);
});
emblem(0, 2, (p, e) => {
  e(20, 20, 16, 13, navy); e(20, 20, 14, 11, coral);
  p([[7, 23], [17, 15], [20, 18], [26, 12], [33, 22], [27, 22], [25, 18], [19, 24], [16, 21], [13, 24]], ivory);
  p([[10, 26], [30, 24], [26, 28], [14, 29]], yellow);
});
emblem(1, 2, p => {
  p([[3, 11], [14, 7], [20, 12], [26, 7], [37, 11], [33, 24], [20, 33], [7, 24]], navy);
  p([[6, 13], [14, 10], [20, 15], [26, 10], [34, 13], [31, 22], [20, 30], [9, 22]], jade);
  p([[9, 14], [15, 14], [20, 19], [25, 14], [31, 14], [29, 19], [20, 26], [11, 19]], ivory);
  p([[15, 14], [20, 19], [25, 14], [24, 20], [20, 23], [16, 20]], sky);
});
emblem(2, 2, (p, e) => {
  e(20, 20, 15, 15, navy); e(20, 20, 13, 13, purple);
  e(20, 20, 10, 10, ivory); e(20, 20, 7, 7, navy);
  p([[4, 30], [27, 10], [35, 9], [33, 16], [11, 34]], navy);
  p([[8, 29], [28, 12], [32, 12], [31, 15], [11, 31]], pink);
  p(star(20, 20, 6, 2.6), yellow);
});

const add = (a, b) => a.map((n, i) => n + b[i]);
const sub = (a, b) => a.map((n, i) => n - b[i]);
const scale = (a, c) => a.map(n => n * c);
const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = a => scale(a, 1 / Math.hypot(...a));
const lerp = (a, b, t) => a.map((n, i) => mix(n, b[i], t));
const mesh = () => ({ positions: [], uvs: [] });
const body = mesh(), wheel = mesh();

function face(target, points, mapping, outside) {
  points = points.map(p => p.map(round));
  const n = cross(sub(points[1], points[0]), sub(points[2], points[0]));
  assert(Math.hypot(...n) > 1e-8, `Degenerate triangle ${JSON.stringify(points)}`);
  if (dot(n, outside) < 0) [points[1], points[2]] = [points[2], points[1]];
  for (const p of points) {
    target.positions.push(...p);
    const pixel = typeof mapping === 'function' ? mapping(p) : mapping;
    target.uvs.push(...sampleUV(pixel).map(v => Number(v.toFixed(6))));
  }
}
function quad(target, [a, b, c, d], mapping, outside) {
  face(target, [a, b, c], mapping, outside);
  face(target, [a, c, d], mapping, outside);
}
function strip(rowA, rowB, mapping, outside) {
  for (let i = 1; i < rowA.length; i++) quad(body, [rowA[i - 1], rowA[i], rowB[i], rowB[i - 1]], mapping, outside);
}

const axle = 1.225, archRadius = .393;
const shell = [ // z, shoulder width, shoulder height, sill width, sill height
  [-1.910, .696, .778, .674, .260], [-1.830, .752, .838, .728, .244],
  [-1.670, .807, .848, .766, .231], [-1.440, .836, .846, .794, .227],
  [-1.080, .840, .838, .794, .225], [-.810, .835, .830, .788, .225],
  [-.470, .827, .824, .781, .225], [.27, .822, .814, .778, .225],
  [.710, .836, .797, .785, .225], [.940, .845, .785, .788, .227],
  [1.225, .835, .762, .787, .228], [1.520, .821, .731, .768, .231],
  [1.720, .791, .706, .750, .238], [1.850, .745, .681, .709, .250],
  [1.920, .685, .669, .670, .262],
];
function section(z) {
  const i = shell.findIndex(row => row[0] >= z);
  if (i <= 0) return shell[i === 0 ? 0 : shell.length - 1];
  const lo = shell[i - 1], hi = shell[i];
  return lerp(lo, hi, (z - lo[0]) / (hi[0] - lo[0]));
}
const arches = [-axle, axle].map(center => [-1, -.875, -.5, 0, .5, .875, 1].map(t => round(center + t * archRadius)));
const cabinStart = -1.830, cabinEnd = .940, roofStart = -1.050, roofEnd = .275;
const roofCenterZ = -.400;
const roofCenterT = (roofCenterZ - roofStart) / (roofEnd - roofStart);
const roofCenterSideZ = round(mix(cabinStart, cabinEnd, roofCenterT));
const bonnetCenterZ = 1.389;
const stations = [...new Set([-1.910, cabinStart, -1.670, -.810, roofCenterSideZ, .27, .710,
  cabinEnd, bonnetCenterZ, 1.720, 1.850, 1.920, ...arches.flat()])].sort((a, b) => a - b);
function shoulder(z, sign) {
  const [, width, height] = section(z);
  return [sign * width, height, z];
}
function flank(z, sign) {
  const [, width, high, lowWidth, low] = section(z);
  const arch = arches.find(([start, ...rest]) => z > start && z < last(rest));
  const center = arch ? arch[3] : 0;
  const footY = arch ? .292 + .429 * Math.sqrt(1 - ((z - center) / archRadius) ** 2) : low;
  const midY = mix(footY, high, .53);
  const ridgeY = mix(low, high, .78), ridgeX = Math.min(.845, width + .012);
  const widthAt = y => y < ridgeY ? mix(lowWidth, ridgeX, (y - low) / (ridgeY - low))
    : mix(ridgeX, width, (y - ridgeY) / (high - ridgeY));
  return [[sign * widthAt(footY), footY, z], [sign * widthAt(midY), midY, z], shoulder(z, sign)];
}
for (const sign of [-1, 1]) {
  for (let i = 1; i < stations.length; i++) {
    const [a, midA, b] = flank(stations[i - 1], sign), [d, midD, c] = flank(stations[i], sign);
    const mapping = ([, y, z]) => bodyUV(z, y);
    if (i === 1) {
      for (const edge of [[a, midA], [midA, b], [b, c]]) face(body, [d, ...edge], mapping, [sign, 0, 0]);
    } else if (i === stations.length - 1) {
      for (const edge of [[b, c], [c, midD], [midD, d]]) face(body, [a, ...edge], mapping, [sign, 0, 0]);
    } else {
      quad(body, [a, b, c, d], mapping, [sign, 0, 0]);
    }
  }
  for (const arch of arches) {
    const path = stations.filter(z => z >= arch[0] && z <= last(arch));
    for (let i = 1; i < path.length; i++) {
      const a = flank(path[i - 1], sign)[0], b = flank(path[i], sign)[0];
      const inset = ([, y, z]) => [sign * .594, y + .012, z];
      const mid = lerp(a, b, .5);
      quad(body, [a, b, inset(b), inset(a)], swatches.dark, [0, .30 - mid[1], arch[3] - mid[2]]);
    }
  }
}

const columns = [-1, -.74, 0, .74, 1];
function capRows(rear) {
  const sign = rear ? -1 : 1;
  const side = flank(rear ? stations[0] : last(stations), 1);
  const center = rear ? [[.240, 1.977], [.493, 2.035], [.813, 2.002]]
    : [[.251, 1.980], [.478, 2.035], [.674, 1.999]];
  return side.map(([x, y, z], row) => columns.map(w => {
    if (Math.abs(w) === 1) return [w * x, y, z];
    const slope = Math.abs(w) * .35;
    return [w * x, mix(center[row][0], y, slope), mix(sign * center[row][1], z, slope)];
  }));
}
const rearCap = capRows(true), frontCap = capRows(false);
for (const [rear, rows] of [[true, rearCap], [false, frontCap]]) {
  for (let i = 1; i < rows.length; i++) strip(rows[i - 1], rows[i], ([x, y]) => fasciaUV(rear, x, y), [0, 0, rear ? -1 : 1]);
}
function deckRow(z, crown) {
  const [width, y] = shoulder(z, 1);
  return columns.map(w => [width * w, y + crown * (1 - Math.abs(w) ** 3), z]);
}
function top(rows, mapping) {
  for (let i = 1; i < rows.length; i++) strip(rows[i - 1], rows[i], mapping, [0, 1, 0]);
}
const frontDeck = stations.filter(z => z >= cabinEnd && z < last(stations)).map(z => deckRow(z, mix(.037, .011, (z - cabinEnd) / (1.92 - cabinEnd))));
const rearDeck = [last(rearCap), deckRow(cabinStart, .042)];
top([...frontDeck, last(frontCap)], ([x, , z]) => [mix(1, 48, (x + .845) / 1.69), mix(73, 94, (z - cabinEnd) / (2 - cabinEnd))]);
top(rearDeck, ([x, , z]) => [mix(98, 126, (x + .76) / 1.52), mix(94, 73, (z + 2.002) / .172)]);

const roofKeys = [[roofStart, .557, 1.300, .022], [roofCenterZ, .608, 1.325, .025], [roofEnd, .575, 1.300, .026]];
function roofRow(bottomZ) {
  const z = bottomZ === roofCenterSideZ ? roofCenterZ : mix(roofStart, roofEnd, (bottomZ - cabinStart) / (cabinEnd - cabinStart));
  const [a, b] = z < roofCenterZ ? roofKeys.slice(0, 2) : roofKeys.slice(1);
  const [, width, y, crown] = lerp(a, b, (z - a[0]) / (b[0] - a[0]));
  return columns.map(w => [w * width, y + crown * (1 - Math.abs(w) ** 3), z]);
}
const cabinStations = stations.filter(z => z >= cabinStart && z <= cabinEnd);
const roof = cabinStations.map(roofRow);
const roofUV = ([x, , z]) => [mix(52, 94, (x + .61) / 1.22), mix(73, 94, (z - roofStart) / (roofEnd - roofStart))];
const roofSplit = cabinStations.indexOf(roofCenterSideZ);
for (const [first, end] of [[0, roofSplit], [roofSplit, roof.length - 1]]) {
  strip(roof[first].slice(1, 4), roof[end].slice(1, 4), roofUV, [0, 1, 0]);
  for (const [edgeColumn, innerColumn] of [[0, 1], [4, 3]]) {
    const inner = roof[first][innerColumn];
    for (let i = first + 1; i <= end; i++) {
      face(body, [inner, roof[i - 1][edgeColumn], roof[i][edgeColumn]], roofUV, [0, 1, 0]);
    }
    face(body, [inner, roof[end][edgeColumn], roof[end][innerColumn]], roofUV, [0, 1, 0]);
  }
}
for (const [sign, edge] of [[-1, 0], [1, 4]]) {
  for (let i = 1; i < cabinStations.length; i++) {
    quad(body, [shoulder(cabinStations[i - 1], sign), shoulder(cabinStations[i], sign), roof[i][edge], roof[i - 1][edge]],
      ([, y, z]) => sideGlassUV(z, y), [sign, 0, 0]);
  }
}
const hatchTop = roof[0].map(([x, y, z], i) => [x + .013 * columns[i], y - .025, z - .054]);
for (const [isRear, upper, lower] of [[true, hatchTop, rearDeck[1]], [false, last(roof), frontDeck[0]]]) {
  const [lo, hi] = isRear ? [76, 100] : [48, 74];
  strip(upper, lower, ([x, , z]) => {
    const t = clamp((z - upper[2][2]) / (lower[2][2] - upper[2][2]), 0, 1);
    const halfWidth = mix(upper[4][0], lower[4][0], t);
    return [mix(lo, hi, clamp((x / halfWidth + 1) / 2, 0, 1)), mix(98, 112, t)];
  }, [0, .6, isRear ? -1 : 1]);
}

const spoiler = columns.map(w => [w * .571, 1.329 - .028 * Math.abs(w) ** 2, -1.241 + .043 * Math.abs(w)]);
const spoilerBottom = spoiler.map(([x, y, z]) => [x, y - .026, z + .008]);
strip(roof[0], spoiler, swatches.blue, [0, 1, 0]);
strip(spoiler, spoilerBottom, swatches.trim, [0, 0, -1]);
strip(spoilerBottom, hatchTop, swatches.dark, [0, -1, 0]);
for (const [sign, i] of [[-1, 0], [1, 4]]) {
  quad(body, [roof[0][i], spoiler[i], spoilerBottom[i], hatchTop[i]], swatches.blue, [sign, 0, 0]);
  face(body, [roof[0][i], hatchTop[i], rearDeck[1][i]], swatches.blue, [sign, 0, 0]);
}

for (const sign of [-1, 1]) {
  const inner = [[.930, .767], [.942, .680], [.889, .685], [.882, .751]].map(([y, z]) => [sign * .751, y, z]);
  const outer = [[.937, .731], [.942, .665], [.895, .670], [.905, .720]].map(([y, z]) => [sign * .844, y, z]);
  const outward = [[0, 1, 0], [0, 0, -1], [0, -1, 0], [0, 0, 1]];
  const shades = [swatches.blue, swatches.abs, swatches.trim, swatches.blue];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(body, [inner[i], inner[j], outer[j], outer[i]], shades[i], outward[i]);
  }
  quad(body, outer, swatches.trim, [sign, 0, 0]);
}

const exhaust = [.490, .239, -2.021];
for (let i = 0; i < 6; i++) {
  const ring = (step, radius, z) => {
    const phi = step * Math.PI / 3;
    return [exhaust[0] + Math.cos(phi) * radius, exhaust[1] + Math.sin(phi) * radius, z];
  };
  const a = ring(i, .033, exhaust[2]), b = ring(i + 1, .033, exhaust[2]);
  const aInner = ring(i, .022, exhaust[2] + .006), bInner = ring(i + 1, .022, exhaust[2] + .006);
  quad(body, [a, b, ring(i + 1, .035, -1.916), ring(i, .035, -1.916)], swatches.abs,
    [Math.cos((i + .5) * Math.PI / 3), Math.sin((i + .5) * Math.PI / 3), 0]);
  quad(body, [a, b, bInner, aInner], swatches.metal, [0, 0, -1]);
  face(body, [aInner, bInner, [exhaust[0], exhaust[1], exhaust[2] + .006]], swatches.dark, [0, 0, -1]);
}

function circlePoint(index, x) {
  return [x, .32 * Math.cos(index * Math.PI / 4), .32 * Math.sin(index * Math.PI / 4)].map(round);
}
for (let i = 0; i < 8; i++) {
  const outA = circlePoint(i, .1), outB = circlePoint(i + 1, .1);
  const inA = circlePoint(i, -.1), inB = circlePoint(i + 1, -.1);
  face(wheel, [[.1, 0, 0], outA, outB], ([, y, z]) => rimUV(y, z), [1, 0, 0]);
  const tread = ([x, y, z]) => {
    const fromA = dot(sub([.1, y, z], outA), sub(outB, outA)) / dot(sub(outB, outA), sub(outB, outA));
    return [mix(2, 44, (i + clamp(fromA, 0, 1)) / 8), mix(118, 126, (x + .1) / .2)];
  };
  quad(wheel, [outA, outB, inB, inA], tread, [0, outA[1] + outB[1], outA[2] + outB[2]]);
}

const model = {
  id: 'civic', body, wheel,
  wheels: [[-.720, .320, axle], [.720, .320, axle], [-.720, .320, -axle], [.720, .320, -axle]],
  mounts: {
    exhaust: [exhaust[0], exhaust[1], round(exhaust[2] + .006)],
    roof: roof[cabinStations.indexOf(roofCenterSideZ)][2].map(round),
    rearWing: spoiler[2].map(round), frontBumper: frontCap[1][2].map(round), rearBumper: rearCap[1][2].map(round),
    bonnet: frontDeck.find(row => row[2][2] === bonnetCenterZ)[2].map(round),
  },
};

function triangles(part, offset = [0, 0, 0], mirror = false) {
  const { positions, uvs } = part;
  const result = [];
  for (let i = 0; i < positions.length; i += 9) {
    const points = (mirror ? [0, 2, 1] : [0, 1, 2]).map(j => {
      const vertex = positions.slice(i + 3 * j, i + 3 * (j + 1));
      if (mirror) vertex[0] = -vertex[0];
      const uvIndex = i * 2 / 3 + 2 * j;
      return [add(vertex, offset), uvs.slice(uvIndex, uvIndex + 2)];
    });
    result.push(points);
  }
  return result;
}
const scene = [...triangles(body), ...model.wheels.flatMap(center => triangles(wheel, center, center[0] < 0))];
const light = unit([.32, .92, -.31]);
const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const edge = ([ax, ay], [bx, by], x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);

function view(eye, target, focal, ortho = false) {
  const width = 384, height = 240, panel = bitmap(width, height);
  const forward = unit(sub(target, eye)), right = unit(cross(forward, [0, 1, 0])), up = cross(right, forward);
  const depth = new Float64Array(width * height).fill(Infinity);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = (x + .5 - width / 2) / focal, sy = (height / 2 - y - .5) / focal;
      const screenOffset = add(scale(right, sx), scale(up, sy));
      const origin = ortho ? add(eye, screenOffset) : eye;
      const ray = ortho ? forward : add(forward, screenOffset);
      let level = 159 + 21 * y / height - 15 * ((x - width / 2) / (width / 2)) ** 2;
      if (ray[1] < 0) {
        const floor = add(origin, scale(ray, -origin[1] / ray[1]));
        const [fx, , fz] = floor;
        const underbody = 39 * Math.exp(-((fx / 1.12) ** 4 + (fz / 2.08) ** 4) * 1.15);
        const contact = Math.max(...model.wheels.map(([wx, , wz]) => 36 * Math.exp(-((fx - wx) ** 2 / .035 + (fz - wz) ** 2 / .088))));
        level -= underbody + contact;
      }
      panel.pixel(x, y, [Math.round(level - 5), Math.round(level + 3), Math.round(level + 11), 255]);
    }
  }
  const project = point => {
    const offset = sub(point, eye), z = dot(forward, offset);
    const zoom = ortho ? focal : focal / z;
    return [Math.round(width / 2 + zoom * dot(right, offset)), Math.round(height / 2 - zoom * dot(up, offset)), z];
  };
  for (const tri of scene) {
    const [[a], [b], [c]] = tri;
    const normal = unit(cross(sub(b, a), sub(c, a)));
    if (dot(normal, ortho ? scale(forward, -1) : sub(eye, a)) <= 0) continue;
    const [p, q, r] = tri.map(([point]) => project(point));
    const area = edge(p, q, r[0], r[1]);
    if (!area) continue;
    const minX = Math.max(0, Math.min(p[0], q[0], r[0])), maxX = Math.min(width - 1, Math.max(p[0], q[0], r[0]));
    const minY = Math.max(0, Math.min(p[1], q[1], r[1])), maxY = Math.min(height - 1, Math.max(p[1], q[1], r[1]));
    const brightness = .76 + .27 * Math.max(0, dot(normal, light));
    const [[, ap], [, aq], [, ar]] = tri;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w0 = edge(q, r, x + .5, y + .5) / area, w1 = edge(r, p, x + .5, y + .5) / area;
        const w2 = 1 - w0 - w1;
        if (Math.min(w0, w1, w2) < -1e-8) continue;
        const z = ortho ? w0 * p[2] + w1 * q[2] + w2 * r[2] : 1 / (w0 / p[2] + w1 / q[2] + w2 / r[2]);
        if (z >= depth[x + y * width]) continue;
        depth[x + y * width] = z;
        const u = ap[0] * w0 + aq[0] * w1 + ar[0] * w2, v = ap[1] * w0 + aq[1] * w1 + ar[1] * w2;
        const tx = clamp(Math.floor(u * 128), 0, 127), ty = clamp(Math.floor((1 - v) * 128), 0, 127);
        const at = (ty * 128 + tx) * 4;
        const color = [0, 1, 2].map(k => {
          const value = livery.pixels[at + k] * brightness * 31 / 255;
          return Math.round(clamp(Math.floor(value + (bayer[y % 4][x % 4] + .5) / 16), 0, 31) * 255 / 31);
        });
        panel.pixel(x, y, [...color, 255]);
      }
    }
  }
  return panel;
}
function contactSheet() {
  const panels = [
    view([3.23, 1.96, 4.21], [0, .63, .03], 327),
    view([6, 1.23, 0], [0, .64, 0], 65, true),
    view([-3.31, 2.05, -4.22], [0, .63, -.03], 327),
    view([0, 2.40, -6], [0, .68, .04], 253),
  ];
  const image = bitmap(786, 498, '#202632');
  for (const [i, panel] of panels.entries()) {
    const left = 6 + (i % 2) * 390, top = 6 + Math.floor(i / 2) * 246;
    image.rect(left - 1, top - 1, left + panel.width, top + panel.height, '#3C4656');
    for (let y = 0; y < panel.height; y++) {
      panel.pixels.copy(image.pixels, (left + (top + y) * image.width) * 4, y * panel.width * 4, (y + 1) * panel.width * 4);
    }
  }
  return image;
}

function countColors(image) {
  const colors = new Set();
  for (let i = 0; i < image.pixels.length; i += 4) colors.add(image.pixels.readUInt32BE(i));
  return colors.size;
}
const counts = [body.positions.length / 9, wheel.positions.length / 9];
console.log(`Body ${counts[0]} tris, wheel ${counts[1]} tris, livery ${countColors(livery)} colors, decals ${countColors(stickers)} RGBA values`);
for (const [part, limit] of [[body, 500], [wheel, 24]]) {
  assert.equal(part.positions.length % 9, 0);
  assert(part.positions.length / 9 <= limit);
  assert.equal(part.positions.length / 3, part.uvs.length / 2);
  assert(part.uvs.every(n => n >= 0 && n <= 1));
  assert(part.positions.every(n => n === round(n)));
}
const savedBody = triangles(body).flat().map(([point]) => point.join(','));
for (const [name, point] of Object.entries(model.mounts)) assert(savedBody.includes(point.join(',')), name);
assert(countColors(livery) <= 32);
assert(countColors(stickers) <= 16);
const meshExtent = (poses, axis, pick) => pick(...poses.filter((_, i) => i % 3 === axis));
assert.deepEqual([0, 1, 2].map(i => meshExtent(body.positions, i, Math.max)), [.845, 1.35, 2.035]);
assert.deepEqual([0, 2].map(i => meshExtent(body.positions, i, Math.min)), [-.845, -2.035]);
const arrayLines = (array, stride) => Array.from({ length: array.length / stride }, (_, i) => `      ${array.slice(i * stride, (i + 1) * stride).join(', ')}`).join(',\n');
const writeMesh = part => `{\n    "positions": [\n${arrayLines(part.positions, 9)}\n    ],\n    "uvs": [\n${arrayLines(part.uvs, 6)}\n    ]\n  }`;
writeFileSync('civic.json', `{
  "id": "${model.id}",
  "body": ${writeMesh(body)},
  "wheel": ${writeMesh(wheel)},
  "wheels": [${model.wheels.map(p => JSON.stringify(p)).join(', ')}],
  "mounts": {
${Object.entries(model.mounts).map(([key, point]) => `    "${key}": ${JSON.stringify(point)}`).join(',\n')}
  }
}\n`);
assert.deepEqual(JSON.parse(readFileSync('civic.json', 'utf8')), model);
save(livery, 'car_civil_livery.png');
magick(['car_civil_livery.png', '-scale', '400%', '-strip', '-define', 'png:exclude-chunk=time', 'PNG24:car_civil_livery_x4.png']);
save(stickers, 'car_civil_stickers.png', true);
save(contactSheet(), 'preview.png');
