import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));

const round = (n, digits = 3) => +n.toFixed(digits);
const mix = (a, b, t) => a + (b - a) * t;
const sub = (a, b) => a.map((n, i) => n - b[i]);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const rgb = hex => Buffer.from(hex, 'hex');
const mesh = () => ({ positions: [], uvs: [] });
const uv = ([x, y]) => [round((x + .5) / 128, 7), round(1 - (y + .5) / 128, 7)];

const trim = '272930', edge = '434752', recess = '14181f';
const red = 'd12419', seam = '811e20', stripe = 'fa4937';
const rubber = '0b1017', glass = '30434d', glassLine = '4b6570';
const silver = 'a3aeb1', white = 'f3f3e9', cream = 'f8eacc';
const amber = 'ec693c', gold = 'facc52', lensRed = 'd63538';
const navy = '142039', teal = '277c65', aqua = '46cccb';
const swatches = {
  trim: [108, 35, trim], edge: [115, 35, edge], recess: [122, 35, recess],
  rubber: [108, 41, rubber], glass: [115, 41, glassLine], red: [122, 41, red],
  metal: [108, 47, silver],
};
const pixel = name => swatches[name].slice(0, 2);
const side = ([, y, z]) => [mix(2, 103, (z + 1.935) / 3.98), mix(2, 48, (1.4 - y) / 1.18)];
const face = (x0, x1, y0, y1, half, top, bottom) => ([x, y]) =>
  [mix(x0, x1, (x + half) / (2 * half)), mix(y0, y1, (top - y) / (top - bottom))];
const front = face(2, 62, 51, 75, .702, .800, .242);
const rear = face(65, 125, 51, 75, .725, .938, .250);
const screen = face(2, 59, 78, 94, .749, 1.368, .927);
const hatch = face(65, 125, 78, 94, .744, 1.368, .937);
const top = (x0, x1, y0, y1, half, zMax, zMin) => ([x, , z]) =>
  [mix(x0, x1, (x + half) / (2 * half)), mix(y0, y1, (zMax - z) / (zMax - zMin))];
const bonnet = top(2, 60, 97, 116, .768, 1.996, .855);
const roofUv = top(65, 125, 97, 122, .622, .347, -1.245);

function triangle(target, vertices, pixels, outward) {
  const pts = vertices.map(p => p.map(n => round(n)));
  const normal = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
  assert(Math.hypot(...normal) > .000001, JSON.stringify(pts));
  assert(Math.abs(dot(normal, outward)) > .0000001, JSON.stringify(pts));
  const order = dot(normal, outward) > 0 ? [0, 1, 2] : [0, 2, 1];
  for (const index of order) {
    target.positions.push(...pts[index]);
    target.uvs.push(...uv(pixels[index]));
  }
}

const body = mesh();
const emit = (target, points, mapping, outward) => {
  const pixels = points.map(mapping);
  for (let i = 1; i < points.length - 1; i++) {
    const ids = [0, i, i + 1];
    triangle(target, ids.map(j => points[j]), ids.map(j => pixels[j]), outward);
  }
};
const bodyFace = (p, m, n) => emit(body, p, m, n);

const axles = [-1.225, 1.225];
const angles = [-10, 20, 50, 75, 105, 130, 160, 190].map(a => a * Math.PI / 180);
function archPoint(centre, angle, i, outer) {
  const radius = outer ? .396 : .349;
  const z = centre - radius * Math.cos(angle);
  const y = i === 0 || i === angles.length - 1 ? .25 : .32 + radius * Math.sin(angle);
  return { z, y };
}

const rearEnd = -1.755;
const frontEnd = 1.835;
const belt = [[rearEnd, .937, .744], [-.395, .942, .765], [.855, .927, .749], [frontEnd, .818, .748]];
const profile = z => {
  const i = belt.findIndex(([station]) => z <= station + .000001);
  const [z0, y0, x0] = belt[Math.max(0, i - 1)];
  const [z1, y1, x1] = belt[Math.max(1, i)];
  const t = (z - z0) / (z1 - z0);
  return [mix(y0, y1, t), mix(x0, x1, t)];
};
const stations = [
  ...belt.map(([z]) => ({ z, y: .25 })),
  ...axles.flatMap(z => angles.map((angle, i) => archPoint(z, angle, i, true))),
].sort((a, b) => a.z - b.z);

function sideColumn(sign, { z, y: low }) {
  const [beltY, beltX] = profile(z);
  const shoulderY = mix(.756, .730, Math.max(0, (z - .855) / (frontEnd - .855)));
  const edgeX = mix(.743, .791, (low - .25) / .45);
  return [
    [sign * edgeX, low, z],
    [sign * mix(edgeX, .803, .92), mix(low, shoulderY, .55), z],
    [sign * .789, shoulderY, z],
    [sign * beltX, beltY, z],
  ];
}

const endRows = {
  nose: [[.665, .242, 1.996], [.702, .502, 2.045],
    [.683, .726, 2.002], [.675, .800, 1.981]],
  tail: [[.681, .250, -1.873], [.725, .509, -1.935],
    [.713, .756, -1.879], [.694, .938, -1.842]],
};
for (const sign of [-1, 1]) {
  const outward = [sign, 0, 0];
  const columns = stations.map(p => sideColumn(sign, p));
  for (let i = 1; i < columns.length; i++) {
    for (let j = 1; j < columns[i].length; j++) {
      if (j === 3 && stations[i - 1].z >= .855) continue;
      bodyFace([columns[i - 1][j - 1], columns[i][j - 1], columns[i][j], columns[i - 1][j]], side, outward);
    }
  }
  const fender = columns.slice(stations.findIndex(p => p.z === .855));
  bodyFace([fender[0].at(-1), ...fender.map(column => column.at(-2)), fender.at(-1).at(-1)], side, outward);

  for (const centre of axles) {
    const outer = angles.map((a, i) => sideColumn(sign, archPoint(centre, a, i, true))[0]);
    const inner = angles.map((a, i) => {
      const { z, y } = archPoint(centre, a, i, false);
      return [sign * mix(.800, .821, Math.sin(a) ** 2), y, z];
    });
    const flared = outer.map(([, y, z], i) => {
      const strength = Math.max(0, Math.sin(angles[i])) / Math.sin(75 * Math.PI / 180);
      return [sign * mix(.783, .840, strength), mix(y, inner[i][1], .18), mix(z, inner[i][2], .18)];
    });
    const liner = inner.map(([, y, z]) => [sign * .547, y, z]);
    for (let i = 1; i < angles.length; i++) {
      bodyFace([outer[i - 1], outer[i], flared[i], flared[i - 1]], () => pixel('edge'), outward);
      bodyFace([flared[i - 1], flared[i], inner[i], inner[i - 1]], () => pixel('trim'), outward);
      const radial = [0, .32 - (inner[i][1] + inner[i - 1][1]) / 2, centre - (inner[i][2] + inner[i - 1][2]) / 2];
      bodyFace([inner[i - 1], inner[i], liner[i], liner[i - 1]], () => pixel('recess'), radial);
    }
  }

  for (const [name, column, direction] of [['nose', columns.at(-1), 1], ['tail', columns[0], -1]]) {
    const end = endRows[name].map(([x, y, z]) => [sign * x, y, z]);
    for (let i = 1; i < end.length; i++) {
      bodyFace([column[i - 1], end[i - 1], end[i], column[i]], side, [sign, 0, direction * .25]);
    }
  }
}
for (const [name, direction, mapping] of [['nose', 1, front], ['tail', -1, rear]]) {
  const rows = endRows[name];
  for (let i = 1; i < rows.length; i++) {
    const [x0, y0, z0] = rows[i - 1];
    const [x1, y1, z1] = rows[i];
    bodyFace([[-x0, y0, z0], [x0, y0, z0], [x1, y1, z1], [-x1, y1, z1]], mapping, [0, 0, direction]);
  }
}

const pair = ([x, y, z]) => [[-x, y, z], [x, y, z]];
const across = (rowA, rowB, mapping, normal) => {
  const [a, b] = pair(rowA), [c, d] = pair(rowB);
  bodyFace([a, b, d, c], mapping, normal);
};
const band = (a, b, mapping, normal) => {
  for (let i = 1; i < a.length; i++) bodyFace([a[i - 1], a[i], b[i], b[i - 1]], mapping, normal);
};
const beltRow = z => [...profile(z)].reverse().concat(z);

const bonnetCowl = beltRow(.855);
const bonnetFront = endRows.nose.at(-1);
// The long bonnet has a shallow raised centre and single-plane shoulder facets.
const bonnetRow = ([x, y, z], lift) => [[-x,y,z], [-x * .73,y + lift,z], [x * .73,y + lift,z], [x,y,z]];
function splitEdge(row, start, end, mapping, normal) {
  for (let i = 1; i < row.length - 1; i++) {
    // A triangle fan from a point off the subdivided row keeps the edge welded.
    bodyFace([start, row[i - 1], row[i]], mapping, normal);
  }
  bodyFace([start, row.at(-2), row.at(-1), end], mapping, normal);
}
const bonnetNeck = bonnetRow(beltRow(frontEnd), .021);
band(bonnetRow(bonnetCowl, .026), bonnetNeck, bonnet, [0, 1, 0]);
splitEdge(bonnetNeck, ...pair(bonnetFront), bonnet, [0, 1, 0]);

const A = [.602, 1.368, .347], B = [.622, 1.368, -.395], C = [.612, 1.368, -1.245];
const crown = [[.543, 1.4, .300], [.558, 1.4, -.395], [.552, 1.4, -1.214]];
const rails = [A, B, C];
const tailGlass = beltRow(rearEnd);
const cowl = bonnetRow(bonnetCowl, .026);
for (const sign of [-1, 1]) {
  const point = ([x, y, z]) => [sign * x, y, z];
  for (let i = 1; i < rails.length; i++) {
    const back = rails[i], ahead = rails[i - 1];
    const low = stations.filter(({z}) => z >= (i === 1 ? -.395 : rearEnd) && z <= (i === 1 ? .855 : -.395));
    bodyFace([point(ahead), point(back), ...low.map(({z}) => point(beltRow(z)))], side, [sign, 0, 0]);
    bodyFace([point(ahead), point(back), point(crown[i]), point(crown[i - 1])], roofUv, [0, 1, 0]);
  }
}
splitEdge(cowl, ...pair(A), screen, [0, 0, 1]);
across(A, crown[0], roofUv, [0, 1, 0]);
across(crown[0], crown[1], roofUv, [0, 1, 0]);
across(crown[1], crown[2], roofUv, [0, 1, 0]);
across(crown[2], C, roofUv, [0, 1, 0]);
across(C, tailGlass, hatch, [0, 0, -1]);
across(tailGlass, endRows.tail.at(-1), () => pixel('red'), [0, 1, 0]);

function accessory(ringA, ringB, axis, map) {
  const centre = ring => ring[0].map((_, i) => ring.reduce((sum, p) => sum + p[i], 0) / ring.length);
  const middle = centre([...ringA, ...ringB]);
  const limit = ringA.length;
  for (let i = 0; i < limit; i++) {
    const j = (i + 1) % limit;
    const face = [ringA[i], ringA[j], ringB[j], ringB[i]];
    bodyFace(face, map(i), sub(centre(face), middle));
  }
  bodyFace(ringB, map(limit), axis);
}
for (const sign of [-1, 1]) {
  const mirrorRing = (x, z, y, w, h) => [[-w,-h], [w,-h], [w,h], [-w,h]]
    .map(([dz,dy]) => [sign * x, y + dy, z + dz]);
  accessory(mirrorRing(.674, .768, .978, .033, .027), mirrorRing(.784, .780, .985, .063, .042),
    [sign, 0, 0], i => () => pixel(i === 3 ? 'glass' : 'trim'));
}

const spoiler = (x, anchorZ, tipZ, anchorY, tipY) => [
  [-x, anchorY, anchorZ], [x, anchorY, anchorZ], [x * .96, tipY, tipZ], [-x * .96, tipY, tipZ],
];
const spoilerLower = spoiler(.574, -1.266, -1.460, 1.336, 1.332);
const spoilerUpper = spoiler(.568, -1.266, -1.473, 1.355, 1.357);
accessory(spoilerLower, spoilerUpper, [0, 1, 0], i => () => pixel(i === 4 ? 'edge' : 'trim'));

for (const x of [-.541, -.475]) {
  const pipe = (z, radius) => Array.from({length: 6}, (_, i) =>
    [x + radius * Math.cos(i * Math.PI / 3), .239 + radius * Math.sin(i * Math.PI / 3), z]);
  const collar = pipe(-1.916, .032), rim = pipe(-1.921, .022);
  const outer = pipe(-1.810, .031);
  for (let i = 0; i < collar.length; i++) {
    const j = (i + 1) % collar.length;
    const normal = [collar[i][0] + collar[j][0] - 2 * x, collar[i][1] + collar[j][1] - .478, 0];
    bodyFace([outer[i], outer[j], collar[j], collar[i]], () => pixel('metal'), normal);
    bodyFace([collar[i], collar[j], rim[j], rim[i]], () => pixel('metal'), [0, 0, -1]);
  }
  bodyFace(rim, () => pixel('rubber'), [0, 0, -1]);
}

const wheel = mesh();
const wheelFace = ([, y, z]) => [115.5 + z / .32 * 9.1, 11.5 - y / .32 * 9.1];
const tyre = Array.from({length: 10}, (_, i) => [.1, .32 * Math.cos(i * Math.PI / 5), .32 * Math.sin(i * Math.PI / 5)]);
for (let i = 0; i < tyre.length; i++) {
  const a = tyre[i], b = tyre[(i + 1) % tyre.length];
  emit(wheel, [[.1, 0, 0], a, b], wheelFace, [1, 0, 0]);
  const tread = [a, [-.1, a[1], a[2]], [-.1, b[1], b[2]], b];
  const treadUv = [[107, 25], [125, 25], [125, 30], [107, 30]];
  emit(wheel, tread, (_, j) => treadUv[j], [0, a[1] + b[1], a[2] + b[2]]);
}

const bonnetHeight = mix(.953, .839, (1.32 - .855) / (frontEnd - .855));
const model = {
  id: 'golf', body, wheel,
  wheels: [[-.716, .32, 1.225], [.716, .32, 1.225], [-.714, .32, -1.225], [.714, .32, -1.225]],
  mounts: {
    exhaust: [-.541, .239, -1.921], roof: [0, 1.4, -.46], rearWing: [0, 1.356, -1.40],
    frontBumper: [0, .502, 2.045], rearBumper: [0, .509, -1.935], bonnet: [0, round(bonnetHeight), 1.32],
  },
};

function magick(args, input) {
  const run = spawnSync('magick', args, { input, maxBuffer: 16 * 1024 * 1024 });
  assert.equal(run.status, 0, run.error?.message ?? run.stderr.toString());
  return run.stdout;
}

const texture = Buffer.alloc(128 * 128 * 3);
function set(target, x, y, color) {
  if (x >= 0 && x < 128 && y >= 0 && y < 128) color.copy(target, (y * 128 + x) * 3);
}
function rect(x0, y0, x1, y1, color) {
  const c = rgb(color);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(texture, x, y, c);
}
function poly(points, color) {
  const c = rgb(color);
  const ymin = Math.ceil(Math.min(...points.map(p => p[1])));
  const ymax = Math.floor(Math.max(...points.map(p => p[1])));
  for (let y = ymin; y <= ymax; y++) {
    const cuts = [];
    for (let i = 0; i < points.length; i++) {
      const [x0,y0] = points[i], [x1,y1] = points[(i + 1) % points.length];
      if ((y0 > y) !== (y1 > y)) cuts.push(mix(x0, x1, (y - y0) / (y1 - y0)));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length; i += 2) {
      for (let x = Math.ceil(cuts[i]); x <= cuts[i + 1]; x++) set(texture, x, y, c);
    }
  }
}
function line(x0, y0, x1, y1, color) {
  const c = rgb(color);
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= steps; i++) set(texture, Math.round(mix(x0,x1,i / steps)), Math.round(mix(y0,y1,i / steps)), c);
}
function ellipse(cx, cy, rx, ry, color) {
  const c = rgb(color);
  for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(texture, x, y, c);
    }
  }
}

rect(0, 0, 127, 127, red);
for (const [x, y, color] of Object.values(swatches)) rect(x - 2, y - 2, x + 2, y + 2, color);

// Side atlas runs tail to nose and gives the door and quarter glass a single scale.
const fromSide = ([z, y]) => side([0, y, z]);
const sidePoly = (points, color) => poly(points.map(fromSide), color);
const sideLine = (a, b, color) => line(...fromSide(a), ...fromSide(b), color);
sidePoly([[-1.49, .971], [-1.228, 1.308], [-1.17, 1.334], [-.495, 1.334],
  [-.449, 1.310], [-.447, .990], [-.508, .963], [-1.428, .958]], rubber);
sidePoly([[-1.444, .982], [-1.210, 1.291], [-1.153, 1.310], [-.520, 1.310],
  [-.491, 1.284], [-.488, .989]], glass);
sidePoly([[-.386, .984], [-.380, 1.313], [-.338, 1.339], [.306, 1.330],
  [.377, 1.303], [.790, .977], [.740, .946], [-.338, .953]], rubber);
sidePoly([[-.341, .989], [-.335, 1.307], [.302, 1.306], [.351, 1.284], [.736, .979]], glass);
sideLine([-1.400, .982], [-.521, .985], glassLine);
sideLine([-.319, .989], [.709, .979], glassLine);
sideLine([-.407, .946], [-.449, .403], seam);
sideLine([-.449, .403], [-.408, .329], seam);
sideLine([.771, .943], [.737, .812], seam);
sideLine([.737, .812], [.733, .325], seam);
sideLine([-.406, .329], [.729, .329], seam);
sideLine([-.333, .849], [-.144, .849], recess);
sideLine([-.301, .858], [-.190, .858], edge);
sideLine([-1.598,.488], [1.605,.488], edge);
sideLine([-1.598,.464], [1.630,.464], recess);
sidePoly([[-1.610,.305],[1.610,.305],[1.610,.223],[-1.610,.223]], trim);
for (const [z0,z1] of [[-1.97,-1.54],[1.54,2.08]]) {
  sidePoly([[z0,.531],[z1,.531],[z1,.394],[z0,.394]], trim);
  sideLine([z0,.506],[z1,.506],edge);
}
sidePoly([[1.786,.648],[2.07,.655],[2.07,.603],[1.786,.597]],recess);
sideLine([1.818,.624],[2.04,.630],amber);
sidePoly([[-1.953,.842],[-1.735,.841],[-1.699,.665],[-1.953,.658]], seam);
sideLine([-1.944,.794],[-1.743,.792],amber);
sideLine([-1.933,.742],[-1.731,.741],lensRed);
sideLine([-1.930,.711],[-1.723,.711],lensRed);
const roundel = fromSide([.101,.669]);
ellipse(...roundel, .176 * 101 / 3.98, .176 * 46 / 1.18, 'ffffff');

// Nose. The grille keeps a one-pixel border around separate reflector sizes.
rect(1, 53, 63, 64, stripe);
rect(2, 54, 62, 63, recess);
for (const y of [55,58,61,63]) rect(3, y, 61, y, edge);
for (const [x,r] of [[8,4.45],[19,3.28],[45,3.28],[56,4.45]]) {
  ellipse(x, 58.6, r + .65, r + .5, rubber);
  ellipse(x, 58.6, r, r, silver);
  ellipse(x - .08, 58.45, r - .9, r - .78, white);
  line(x - r + 1.15, 60.8, x + r - 1.15, 60.8, silver);
  line(x - 1.15, 56.5, x - 1.15, 58.8, cream);
}
rect(1, 66, 63, 70, trim);
rect(2, 66, 62, 66, edge);
rect(23, 67, 41, 70, rubber);
rect(24, 68, 40, 69, recess);
for (const x of [6,49]) {
  rect(x, 67, x + 9, 69, recess);
  rect(x + 1, 67, x + 8, 68, amber);
  line(x + 2, 67, x + 6, 67, gold);
}
rect(3, 72, 61, 75, trim);
rect(15, 72, 49, 73, rubber);
for (const x of [7,51]) rect(x, 72, x + 4, 73, silver);
rect(1, 75, 63, 76, rubber);

// Tail lamps are big enough to survive the chase view. The hatch recess stays blank.
poly([[66,55],[80,55],[84,63],[65,63]],recess);
poly([[110,55],[124,55],[125,63],[106,63]],recess);
poly([[67,56],[80,56],[82,62],[66,62]],lensRed);
poly([[110,56],[123,56],[124,62],[108,62]],lensRed);
rect(67,56,79,57,amber);
rect(111,56,123,57,amber);
rect(68,58,79,58,cream);
rect(111,58,122,58,cream);
rect(66,62,82,62,seam);
rect(108,62,124,62,seam);
poly([[84,56],[106,56],[109,63],[81,63]],seam);
rect(86,57,104,57,trim);
rect(85,58,105,62,recess);
rect(87,59,103,61,edge);
rect(64,64,126,64,seam);
rect(64,66,126,71,trim);
rect(64,66,126,66,edge);
rect(64,70,126,71,recess);
rect(64,74,126,76,trim);
rect(69,73,77,73,lensRed);
rect(113,73,121,73,lensRed);

// Glass seals, wipers and panel gaps are drawn into separate projections.
poly([[8,94],[14,80],[18,79],[45,79],[49,80],[55,94]],rubber);
poly([[10,93],[16,81],[47,81],[53,93]],glass);
line(12,92,50,92,glassLine);
line(15,92,30,89,recess);
line(34,92,45,89,recess);
poly([[67,95],[71,82],[74,79],[116,79],[120,82],[123,95]],rubber);
poly([[69,93],[74,81],[116,81],[121,93]],glass);
line(72,92,118,92,glassLine);
line(103,92,85,88,recess);
line(103,92,97,94,recess);
line(8,98,55,98,seam);
line(8,98,5,113,seam);
line(55,98,58,113,seam);
line(6,115,56,115,seam);
rect(18,114,44,114,trim);
for (let x = 20; x <= 42; x += 4) rect(x,114,x + 1,114,edge);
line(68,99,67,118,seam);
line(122,99,123,118,seam);
line(70,121,121,121,seam);

// Telephone-dial alloy stamped directly onto the tyre's outer-face projection.
rect(105, 1, 126, 22, recess);
ellipse(115.5,11.5,9.1,9.1,trim);
ellipse(115.5,11.5,7.8,7.8,recess);
ellipse(115.5,11.5,6.65,6.65,silver);
ellipse(115.5,11.5,5.9,5.9,white);
ellipse(115.5,11.5,5.3,5.3,silver);
for (let n = 0; n < 5; n++) {
  const a = n * Math.PI * 2 / 5 - Math.PI / 2;
  const x = 115.5 + 4.0 * Math.cos(a), y = 11.5 + 4.0 * Math.sin(a);
  ellipse(x,y,1.55,1.5,recess);
}
ellipse(115.5,11.5,1.8,1.8,edge);
ellipse(115.5,11.5,.82,.82,silver);
rect(106, 24, 126, 31, trim);
for (const x of [111,115,118,122]) line(x,25,x + 1,30,recess);
line(107,26,110,28,edge);
line(122,27,126,25,edge);

for (const name of ['car_wolf_parts.png','car_wolf_stickers.png','golf_parts.json']) copyFileSync('../golf/' + name, name);
const sticker = magick(['car_wolf_stickers.png','-depth','8','rgba:-']);
const cells = [
  [4, 6, 29, 33], [35, 8, 62, 28], [66, 12, 93, 27], [99, 7, 122, 29],
  [4, 46, 32, 72], [35, 46, 61, 71], [67, 49, 93, 70], [97, 50, 126, 66],
  [35, 86, 62, 114], [67, 91, 92, 110],
];
function stamp(target, [cell, x, y, w, h]) {
  const [a, b, c, d] = cells[cell];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const sx = a + Math.floor((dx + .5) * (c - a + 1) / w);
      const sy = b + Math.floor((dy + .5) * (d - b + 1) / h);
      const at = (sy * 128 + sx) * 4;
      assert([0,255].includes(sticker[at + 3]));
      if (sticker[at + 3]) set(target,x + dx,y + dy,sticker.subarray(at,at + 3));
    }
  }
}

const sideDecal = [0, 62, 27, 5, 6];
const club = [sideDecal, [4, 18, 23, 6, 7], [1, 16, 101, 10, 7], [3, 42, 104, 8, 6], [7, 87, 84, 10, 5]];
const loud = [
  [4,16,24,8,9], [7,23,25,10,6], [0,39,28,7,8], [5,61,26,8,9],
  [6,74,28,7,6], [1,12,101,12,10], [8,27,102,13,12], [3,47,103,7,7],
  [6,89,104,13,10], [7,100,84,11,6], [9,79,85,8,6], [2,91,52,9,4],
];

function scheme(target) {
  for (let y = 2; y <= 122; y++) {
    for (let x = 2; x <= 125; x++) {
      const i = (y * 128 + x) * 3;
      if (texture.toString('hex', i, i + 3) !== red) continue;
      let t;
      if (x <= 103 && y <= 48) t = (x - 39) * .63 + (y - 25);
      if (x <= 60 && y >= 97 && y <= 116) t = (x - 33) * .91 + (y - 106);
      if (x >= 65 && y >= 97) t = (x - 91) * .70 - (y - 108);
      if (x >= 65 && y >= 51 && y <= 75) t = (x - 106) + y - 58;
      if (t === undefined) continue;
      const c = t < -10 ? teal : t < -7 ? aqua : t < 2 ? navy : t < 5 ? gold : t < 9 ? cream : red;
      set(target,x,y,rgb(c));
    }
  }
}
for (const [suffix, decals] of [['', []], ['_l1', [sideDecal]], ['_l3', club], ['_l5', loud]]) {
  const art = Buffer.from(texture);
  if (suffix === '_l5') scheme(art);
  for (const decal of decals) stamp(art,decal);
  const name = 'car_wolf_livery' + suffix;
  magick(['-size','128x128','-depth','8','rgb:-','-strip','PNG24:' + name + '.png'],art);
  magick([name + '.png','-scale','400%','-strip','PNG24:' + name + '_x4.png']);
  checkImage(name + '.png', 128, 32);
  checkImage(name + '_x4.png', 512, 32);
  const enlarged = magick([name + '_x4.png','-depth','8','rgb:-']);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      assert.equal(enlarged.readUIntBE((y * 512 + x) * 3, 3),
        art.readUIntBE(((y >> 2) * 128 + (x >> 2)) * 3, 3));
    }
  }
}

function checkImage(name, size, budget) {
  const [dimensions, channels, colours] = magick(['identify','-format','%wx%h|%[channels]|%k',name]).toString().split('|');
  assert.equal(dimensions, size + 'x' + size);
  assert.equal(channels.trim().split(/\s+/)[0], 'srgb');
  assert(+colours > 0 && +colours <= budget, name + ': ' + colours);
  console.log(name, colours + ' colours');
}

function triangles(part) {
  const result = [];
  for (let i = 0; i < part.positions.length; i += 9)
    result.push([0,3,6].map(j => part.positions.slice(i + j, i + j + 3)));
  return result;
}
function verifyMesh(label, part, limit) {
  const count = part.positions.length / 9;
  assert(Number.isInteger(count) && count > 0 && count <= limit, label + ': ' + count);
  assert.equal(part.uvs.length, count * 6);
  assert(part.positions.every(p => p === round(p)));
  assert(part.uvs.every(p => p >= 0 && p <= 1));
  const edges = new Map();
  for (const [a,b,c] of triangles(part)) {
    assert(Math.hypot(...cross(sub(b,a),sub(c,a))) > .000001, label + ': degenerate triangle');
    for (const [from,to] of [[a,b],[b,c],[c,a]]) {
      const p = from.join(','), q = to.join(',');
      const key = p < q ? p + '|' + q : q + '|' + p;
      const directions = edges.get(key) ?? new Set();
      const direction = p < q;
      assert(!directions.has(direction), label + ': inconsistent edge winding at ' + key);
      directions.add(direction);
      edges.set(key,directions);
    }
  }
  console.log(label, count);
}
verifyMesh('body', body, 600);
verifyMesh('wheel', wheel, 32);
assert.deepEqual(model.wheels.map(([, y, z]) => [y,z]), [[.32,1.225],[.32,1.225],[.32,-1.225],[.32,-1.225]]);
assert.deepEqual(model.wheels.map(([x]) => Math.sign(x)), [-1,1,-1,1]);
const bounds = (part, axis) => {
  const values = part.positions.filter((_, i) => i % 3 === axis);
  return [Math.min(...values), Math.max(...values)];
};
assert.deepEqual(bounds(body,0), [-.84,.84]);
assert.deepEqual(bounds(body,2), [-1.935,2.045]);
assert.equal(bounds(body,1)[1], 1.4);
assert(bounds(body,1)[0] > 0);
assert.deepEqual(bounds(wheel,0), [-.1,.1]);
assert.deepEqual(bounds(wheel,1), [-.32,.32]);
assert(triangles(wheel).flat().every(([,y,z]) => (!y && !z) || Math.abs(Math.hypot(y,z) - .32) < .00055));

const skin = triangles(body);
function onSurface(point) {
  return skin.some(([p,q,r]) => {
    const a = sub(q,p), b = sub(r,p), offset = sub(point,p);
    const n = cross(a,b), length = Math.hypot(...n);
    const s = dot(cross(offset,b),n) / length ** 2;
    const t = dot(cross(a,offset),n) / length ** 2;
    return Math.abs(dot(offset,n)) / length <= .00055 && s >= -.001 && t >= -.001 && s + t <= 1.001;
  });
}
for (const [name, position] of Object.entries(model.mounts)) assert(onSurface(position), name + ' is off the body');
for (const [key, pod] of Object.entries(JSON.parse(readFileSync('golf_parts.json')))) {
  verifyMesh(key, pod, 60);
  const foot = triangles(pod).flat().filter(p => p[1] === -.009);
  assert(foot.length >= 4 && foot.every(([x,,z]) => onSurface([x,1.4,z + model.mounts.roof[2]])));
}
checkImage('car_wolf_parts.png', 64, 16);
assert.deepEqual(readFileSync('car_wolf_stickers.png'), readFileSync('../golf/car_wolf_stickers.png'));

writeFileSync('golf.json', JSON.stringify(model) + '\n');
