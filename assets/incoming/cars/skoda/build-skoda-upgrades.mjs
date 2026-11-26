import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const car = JSON.parse(readFileSync('skoda.json'));
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 16 << 20 });
const load = (file, channels = 3) => magick([file, '-depth', '8', channels === 3 ? 'rgb:-' : 'rgba:-']);
const base = load('car_felicity_livery.png');
const stickers = load('car_felicity_stickers.png', 4);
const round = n => Math.round(n * 1000) / 1000;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const unit = a => a.map(v => v / Math.hypot(...a));

function canvas(w, h, fill = '777777') {
  const data = Buffer.alloc(w * h * 3).fill(Buffer.from(fill, 'hex'));
  const put = (x, y, rgb) => data.set(rgb, 3 * (y * w + x));
  function pixel(x, y, hex) {
    put(x, y, Buffer.from(hex, 'hex'));
  }
  function rect(x, y, width, height, hex) {
    const row = Buffer.alloc(width * 3).fill(Buffer.from(hex, 'hex'));
    for (let j = y; j < y + height; j++) row.copy(data, 3 * (j * w + x));
  }
  function line(x, y, x2, y2, hex) {
    const steps = Math.max(Math.abs(x2 - x), Math.abs(y2 - y), 1);
    for (let i = 0; i <= steps; i++) {
      pixel(Math.round(x + (x2 - x) * i / steps), Math.round(y + (y2 - y) * i / steps), hex);
    }
  }
  return { data, w, h, put, pixel, rect, line };
}

function save(file, { data, w, h }) {
  magick(['-size', `${w}x${h}`, '-depth', '8', 'rgb:-', '-strip', `PNG24:${file}`], data);
}

const decal = {
  bolt: [19, 11, 23, 20],
  star: [86, 10, 24, 22],
  ring: [36, 50, 23, 23],
  flame: [65, 51, 26, 23],
  diamonds: [98, 53, 29, 18],
  sun: [52, 92, 25, 23],
};
function stamp(image, name, cx, cy, w, h) {
  const [sx, sy, sw, sh] = decal[name];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = sx + Math.floor((x + .5) * sw / w);
      const v = sy + Math.floor((y + .5) * sh / h);
      const i = 4 * (v * 128 + u);
      if (stickers[i + 3] === 255) {
        image.put(cx + x - Math.floor(w / 2), cy + y - Math.floor(h / 2), stickers.subarray(i, i + 3));
      }
    }
  }
}

const l1 = [
  ['bolt', 50, 31, 9, 8],
  ['sun', 21, 58, 8, 8],
];
const l3 = [
  ...l1,
  ['ring', 31, 31, 10, 10],
  ['diamonds', 30, 68, 12, 8],
  ['star', 87, 101, 8, 7],
  ['flame', 104, 101, 9, 8],
];
const l5 = [
  ['flame', 61, 32, 14, 13],
  ['diamonds', 25, 30, 15, 9],
  ['bolt', 85, 27, 10, 9],
  ['star', 42, 32, 8, 8],
  ['sun', 22, 61, 20, 19],
  ['bolt', 29, 72, 8, 7],
  ['ring', 57, 58, 14, 14],
  ['star', 64, 78, 12, 12],
  ['ring', 87, 101, 9, 9],
  ['flame', 104, 101, 10, 10],
];

function sponsorPaint(image) {
  const green = new Set(['1e9a47', '155931', '176535', '228047']);
  const pearl = 'eef0e7', plum = '553170', coral = 'df5359', mint = '43c3ad', gold = 'ffc452';
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 3;
      const original = base.subarray(i, i + 3).toString('hex');
      const bodywork = green.has(original);
      let colour;
      if (x < 106 && y >= 20 && y < 41 && bodywork) {
        const stripe = x + 1.25 * (y - 20);
        if (stripe < 39) colour = plum;
        else if (stripe < 52) colour = coral;
        else if (stripe < 56) colour = pearl;
        else if (stripe < 66) colour = plum;
        else if (stripe < 69) colour = mint;
        else if (stripe > 102 && stripe < 107) colour = mint;
        else if (stripe >= 107 && stripe < 111) colour = plum;
        if (original === '155931' && colour) colour = '29363a';
      }
      if (original === pearl && y >= 46 && y < 91 && x < 75) {
        const bonnet = x < 41;
        const stripe = (bonnet ? x : x - 42) + (bonnet ? .73 : .79) * (y - 48);
        if (stripe < 17) colour = plum;
        else if (stripe < 28) colour = mint;
        else if (stripe < 35) colour = plum;
        else if (stripe < 40) colour = coral;
        else if (stripe < 42) colour = gold;
        else if (stripe > 56) colour = plum;
      }
      if (x < 62 && y >= 106 && y < 121 && bodywork && x + .7 * (y - 106) < 26) {
        colour = x + .7 * (y - 106) < 18 ? plum : coral;
      }
      if (x > 63 && y >= 94 && y < 116 && bodywork) {
        const stripe = x + 1.3 * (y - 96);
        if (stripe < 100) colour = plum;
        else if (stripe < 107) colour = coral;
        else if (stripe < 110) colour = pearl;
        else if (stripe < 114) colour = mint;
      }
      if (colour) image.pixel(x, y, colour);
    }
  }
}

const liveries = [l1, l3, l5].map((decals, i) => {
  const image = canvas(128, 128);
  base.copy(image.data);
  if (i === 2) sponsorPaint(image);
  for (const placement of decals) stamp(image, ...placement);
  return image;
});

const atlas = canvas(64, 64, '22282d');
const { rect, line, pixel } = atlas;
const ink = '22282d', coal = '343c42', steel = '56616a', zinc = 'a6adb0';
const sand = 'cfb07a', cream = 'f3d99e', wood = '99673d', bark = '5b432f';
const olive = '717c47', moss = '465138', khaki = 'a3a669';
const oxblood = '773b33', brick = 'b5513f', orange = 'da8750';
const teal = '347878', foam = '84b9a4';

const deck = [0, 0, 16, 16], rim = [16, 0, 16, 8], tread = [16, 8, 16, 8], hub = [32, 0, 16, 16];
const bagTop = [48, 0, 16, 16], bagSide = [0, 16, 16, 12], bagEnd = [16, 16, 8, 12];
const cansSide = [24, 16, 16, 16], canRed = [40, 16, 8, 16], canGreen = [48, 16, 8, 16], cansTop = [0, 28, 16, 12];
const crateSide = [16, 32, 16, 16], chairCloth = [48, 32, 16, 17];
const rollEnd = [0, 40, 16, 16], rollCloth = [16, 48, 24, 16];
const chairStrut = [48, 51, 8, 1];

rect(...deck, coal);
rect(1, 1, 14, 14, ink);
for (const y of [1, 5, 10, 14]) {
  rect(0, y, 16, 2, steel);
  rect(1, y, 14, 1, zinc);
}
rect(0, 0, 1, 16, zinc);
rect(15, 0, 1, 16, steel);
rect(...rim, coal);
rect(16, 0, 16, 2, zinc);
rect(16, 2, 16, 2, steel);
for (const x of [18, 27]) {
  rect(x, 4, 3, 4, ink);
  pixel(x + 1, 2, coal);
}
rect(...tread, coal);
for (let x = 17; x <= 30; x += 4) {
  line(x, 8, x + 1, 11, ink);
  line(x + 1, 11, x, 15, ink);
  pixel(x + 1, 8, steel);
  pixel(x + 1, 15, steel);
}
for (let y = 0; y < 16; y++) {
  for (let x = 0; x < 16; x++) {
    const r = Math.hypot(x - 7.5, y - 7.5);
    const angle = Math.atan2(y - 7.5, x - 7.5);
    const spoke = Math.cos(angle * 5) > .23;
    pixel(32 + x, y, r > 7 ? coal : r > 5.2 ? ink : r > 4.4 ? zinc :
      r > 1.75 ? (spoke ? zinc : steel) : r > 1 ? coal : zinc);
  }
}

rect(...bagTop, teal);
rect(49, 1, 14, 1, foam);
rect(49, 14, 14, 2, moss);
rect(...bagSide, teal);
rect(0, 18, 16, 1, foam);
rect(0, 25, 16, 3, moss);
for (const x of [3, 11]) {
  rect(48 + x, 0, 2, 16, sand);
  rect(x, 16, 2, 12, sand);
  rect(x, 19, 2, 2, orange);
  pixel(x, 19, cream);
}
rect(54, 5, 4, 5, ink);
line(54, 5, 54, 9, steel);
rect(...bagEnd, teal);
rect(17, 17, 6, 2, foam);
rect(17, 22, 6, 3, moss);
rect(18, 22, 4, 1, ink);
rect(16, 26, 8, 2, coal);

function canPanel(x, y, w, shade, bright, dark) {
  rect(x, y, w, 16, dark);
  rect(x + 1, y + 2, w - 2, 12, shade);
  line(x + 1, y + 2, x + w - 2, y + 2, bright);
  line(x + 1, y + 4, x + w - 2, y + 11, dark);
  line(x + w - 2, y + 4, x + 1, y + 11, dark);
  line(x + 1, y + 13, x + w - 2, y + 13, bright);
}
canPanel(24, 16, 8, brick, orange, oxblood);
canPanel(32, 16, 8, olive, khaki, moss);
rect(31, 16, 1, 16, ink);
canPanel(40, 16, 8, brick, orange, oxblood);
canPanel(48, 16, 8, olive, khaki, moss);
rect(0, 28, 8, 12, brick);
rect(8, 28, 8, 12, olive);
for (const x of [0, 8]) {
  rect(x + 2, 30, 3, 8, x === 0 ? orange : khaki);
  rect(x + 3, 32, 2, 5, ink);
  rect(x + 5, 28, 2, 2, zinc);
}
rect(7, 28, 1, 12, ink);

rect(...crateSide, wood);
for (const y of [32, 37, 42, 47]) {
  rect(16, y, 16, 1, bark);
  if (y < 47) rect(16, y + 1, 16, 1, sand);
}
rect(16, 32, 2, 16, sand);
rect(30, 32, 2, 16, sand);
for (const [x, y] of [[18, 33], [27, 33], [18, 44], [27, 44]]) pixel(x, y, bark);
line(18, 44, 28, 34, sand);
line(18, 45, 28, 35, sand);

rect(...rollCloth, sand);
rect(16, 49, 24, 3, cream);
rect(16, 61, 24, 3, wood);
line(16, 55, 39, 55, cream);
for (const x of [20, 34]) {
  rect(x, 48, 3, 16, oxblood);
  rect(x, 48, 1, 16, orange);
}
rect(...rollEnd, cream);
for (let y = 0; y < 16; y++) {
  for (let x = 0; x < 16; x++) {
    const dx = x - 7.5, dy = y - 7.5;
    const r = Math.hypot(dx / 1.12, dy);
    const turn = (r + Math.atan2(dy, dx) * .48 + 8) % 3.4;
    if (turn < 1 || r > 7.4) pixel(x, 40 + y, r > 7.4 ? sand : wood);
  }
}

rect(...chairCloth, coal);
rect(51, 35, 10, 11, teal);
rect(51, 35, 10, 2, foam);
rect(51, 45, 10, 2, moss);
rect(52, 40, 8, 1, foam);
for (const x of [49, 62]) {
  rect(x, 33, 1, 16, zinc);
  pixel(x, 32, ink);
  pixel(x, 48, cream);
}
rect(...chairStrut, steel);
rect(49, 51, 4, 1, zinc);

const mesh = () => ({ positions: [], uvs: [] });
const tileUV = ([x, y, w, h], [a, b]) => [(x + .5 + a * (w - 1)) / 64, 1 - (y + .5 + b * (h - 1)) / 64];
const square = [[0, 0], [1, 0], [1, 1], [0, 1]];

function face(out, points, tile, normal, texture = square) {
  for (let i = 1; i < points.length - 1; i++) {
    const n = cross(sub(points[i], points[0]), sub(points[i + 1], points[0]));
    assert(Math.abs(dot(n, normal)) > 1e-7);
    const indices = dot(n, normal) > 0 ? [0, i, i + 1] : [0, i + 1, i];
    for (const j of indices) {
      out.positions.push(...points[j].map(round));
      out.uvs.push(...tileUV(tile, texture[j]).map(round));
    }
    const p = out.positions.slice(-9);
    assert(dot(cross(sub(p.slice(3, 6), p.slice(0, 3)), sub(p.slice(6), p.slice(0, 3))), normal) > 0);
  }
}

// Open-bottom solids sit on the roof or tray. End textures face down from the top lip.
function loadBox(out, base, top, [lid, sides, rear, front], transposeTop = false) {
  const corners = ([x0, x1, y, z0, z1]) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  const [a, b, c, d] = corners(base);
  const [e, f, g, h] = corners(top);
  if (lid) {
    face(out, [e, f, g, h], lid, [0, 1, 0], transposeTop ? [[0, 0], [0, 1], [1, 1], [1, 0]] : square);
  }
  face(out, [e, f, b, a], rear, [0, 0, -1]);
  face(out, [h, g, c, d], front, [0, 0, 1]);
  face(out, [e, h, d, a], sides, [-1, 0, 0]);
  face(out, [f, g, c, b], sides, [1, 0, 0]);
}

function spareTyre(out) {
  const ring = y => Array.from({ length: 6 }, (_, i) => {
    const angle = Math.PI * i / 3;
    return [-.246 + .238 * Math.cos(angle), y, .015 + .238 * Math.sin(angle)];
  });
  const top = ring(.163), bottom = ring(.052);
  const uv = top.map(([x, , z]) => [(x + .484) / .476, (.253 - z) / .476]);
  face(out, top, hub, [0, 1, 0], uv);
  for (let i = 0; i < top.length; i++) {
    const j = (i + 1) % top.length;
    face(out, [top[i], top[j], bottom[j], bottom[i]], tread, sub(top[i], [-.246, .163, .015]));
  }
}

function mattress(out) {
  const profile = [[.361, -.639], [.361, -.286], [.600, -.365], [.600, -.556]];
  const left = profile.map(([y, z]) => [-.484, y, z]);
  const right = profile.map(([y, z]) => [.483, y > .361 ? y - .006 : y, z + .025]);
  const end = [[0, 1], [1, 1], [.78, 0], [.24, 0]];
  face(out, left, rollEnd, [-1, 0, 0], end);
  face(out, right, rollEnd, [1, 0, 0], end);
  for (const [a, b, normal] of [[0, 1, [0, -1, 0]], [1, 2, [0, 0, 1]], [2, 3, [0, 1, 0]], [3, 0, [0, 0, -1]]]) {
    face(out, [left[a], right[a], right[b], left[b]], rollCloth, normal);
  }
}

function chair(out) {
  const fold = [[-.434, .234, -.684], [-.063, .257, -.699]];
  const high = [[-.464, .425, -.621], [-.126, .467, -.632]];
  face(out, [...high, fold[1], fold[0]], chairCloth, [0, 0, -1]);
  face(out, [fold[0], add(fold[0], [.047, .002, 0]), [-.048, .052, -.687]], chairStrut, [0, 0, -1],
    [[0, 0], [1, 0], [.4, 0]]);
  face(out, [fold[1], add(fold[1], [-.047, -.002, 0]), [-.457, .052, -.691]], chairStrut, [0, 0, -1],
    [[0, 0], [1, 0], [.4, 0]]);
}

const upgrades = Object.fromEntries([1, 2, 3].map(level => {
  const out = mesh();
  loadBox(out, [-.490, .490, -.049, -.674, .289], [-.507, .507, .052, -.698, .310], [deck, rim, rim, rim]);
  const x = level === 1 ? -.215 : .047;
  const z = level === 1 ? -.355 : -.153;
  loadBox(out, [x, x + .425, .052, z, z + .425], [x + .036, x + .395, .252, z + .055, z + .384],
    [bagTop, bagEnd, bagSide, bagSide]);
  if (level >= 2) {
    spareTyre(out);
    loadBox(out, [.171, .483, .052, -.670, -.213], [.192, .462, .365, -.651, -.234],
      [cansTop, cansSide, canRed, canGreen], true);
  }
  if (level === 3) {
    // The mattress underside closes the crate's top across its entire footprint.
    loadBox(out, [-.475, -.113, .052, -.619, -.288], [-.475, -.113, .361, -.619, -.288],
      [null, crateSide, crateSide, crateSide]);
    mattress(out);
    chair(out);
  }
  return [`unique${level}`, out];
}));

function checkMesh(name, { positions, uvs }) {
  const triangles = positions.length / 9;
  assert(triangles > 0 && triangles % 1 === 0 && triangles <= 70);
  assert(uvs.length === triangles * 6 && uvs.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
  assert([...positions, ...uvs].every(n => n === round(n)));
  for (let i = 0; i < positions.length; i += 9) {
    const a = positions.slice(i, i + 3), b = positions.slice(i + 3, i + 6), c = positions.slice(i + 6, i + 9);
    assert(Math.hypot(...cross(sub(b, a), sub(c, a))) > 0);
  }
  const height = Math.max(...positions.filter((_, i) => i % 3 === 1));
  console.log(`${name}: ${triangles} triangles, +${height} m above mount`);
  return height;
}

const partsFile = 'skoda_parts.json';
const meshRows = (values, stride) => Array.from({ length: values.length / stride }, (_, i) =>
  '      ' + values.slice(i * stride, (i + 1) * stride).join(', ')).join(',\n');
const partJSON = Object.entries(upgrades).map(([name, { positions, uvs }]) =>
  `  "${name}": {\n    "positions": [\n${meshRows(positions, 9)}\n    ],\n    "uvs": [\n${meshRows(uvs, 6)}\n    ]\n  }`);
writeFileSync(partsFile, `{\n${partJSON.join(',\n')}\n}\n`);
const parsed = JSON.parse(readFileSync(partsFile));
const heights = Object.entries(parsed).map(([name, part]) => checkMesh(name, part));
assert(heights[0] < heights[1] && heights[1] < heights[2] && heights[2] === .6);
assert.deepEqual(car.mounts.roof, [0, 1.372, -.705]);

function blit4(image, target, ox = 0, oy = 0) {
  for (let y = 0; y < 4 * image.h; y++) {
    for (let x = 0; x < 4 * image.w; x++) {
      const i = ((y >> 2) * image.w + (x >> 2)) * 3;
      target.put(ox + x, oy + y, image.data.subarray(i, i + 3));
    }
  }
}

function checkPNG(file, source, colourLimit) {
  const [w, h, channels, count] = magick(['identify', '-format', '%w\n%h\n%[channels]\n%k', file]).toString().split('\n');
  assert(+w === source.w && +h === source.h && /^srgb\b/.test(channels) && +count <= colourLimit, file);
  assert(load(file).equals(source.data), `${file} pixel round-trip`);
  console.log(`${file}: ${w} × ${h}, ${count} opaque colours`);
}

const partsFilePNG = 'car_felicity_parts.png';
save(partsFilePNG, atlas);
checkPNG(partsFilePNG, atlas, 16);
for (let i = 0; i < liveries.length; i++) {
  const image = liveries[i];
  const filename = `car_felicity_livery_l${2 * i + 1}`;
  save(`${filename}.png`, image);
  checkPNG(`${filename}.png`, image, 32);
  const zoom = canvas(512, 512);
  blit4(image, zoom);
  save(`${filename}_x4.png`, zoom);
  checkPNG(`${filename}_x4.png`, zoom, 32);
}

const preview = canvas(1840, 1032);
const edge = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
const light = unit([-2, 6, -2]);
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function render(ox, oy, w, h, view, part, livery) {
  const { eye, aim, focal } = view;
  const heading = unit(sub(aim, eye));
  const right = unit(cross(heading, [0, 1, 0]));
  const up = cross(right, heading);
  const depth = new Float32Array(w * h).fill(Infinity);
  const project = p => {
    const d = sub(p, eye);
    const z = dot(d, heading);
    return [Math.round(w / 2 + focal * dot(d, right) / z), Math.round(h / 2 - focal * dot(d, up) / z), z];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ray = add(heading, add(right.map(v => v * (x + .5 - w / 2) / focal),
        up.map(v => v * (h / 2 - y - .5) / focal)));
      const t = -eye[1] / ray[1];
      const ground = add(eye, ray.map(v => v * t));
      const shadow = !livery || t < 0 ? 0 :
        clamp((1.16 - Math.hypot(ground[0] / .92, (ground[2] + .02) / 1.99)) * 3, 0, 1);
      const grey = Math.round(76 + y * .084 - 26 * shadow);
      preview.put(ox + x, oy + y, [grey - 3, grey, grey + 3]);
    }
  }
  function draw(geometry, texture, origin = [0, 0, 0], mirror = false) {
    const { positions, uvs } = geometry;
    const order = mirror ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0, j = 0; i < positions.length; i += 9, j += 6) {
      const p = order.map(k => {
        const point = positions.slice(i + 3 * k, i + 3 * k + 3);
        if (mirror) point[0] *= -1;
        return add(point, origin);
      });
      const normal = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
      if (dot(normal, sub(eye, p[0])) <= 0) continue;
      const [a, b, c] = p.map(project);
      const area = edge(a, b, c[0], c[1]);
      if (!area) continue;
      const tex = order.map(k => uvs.slice(j + 2 * k, j + 2 * k + 2));
      const shade = .70 + .34 * Math.max(0, dot(normal, light));
      for (let y = Math.max(0, Math.min(a[1], b[1], c[1])); y < Math.min(h, Math.max(a[1], b[1], c[1])); y++) {
        for (let x = Math.max(0, Math.min(a[0], b[0], c[0])); x < Math.min(w, Math.max(a[0], b[0], c[0])); x++) {
          const s = edge(b, c, x + .5, y + .5) / area;
          const t = edge(c, a, x + .5, y + .5) / area;
          const r = 1 - s - t;
          if (Math.min(s, t, r) < -1e-9) continue;
          const z = 1 / (s / a[2] + t / b[2] + r / c[2]);
          const k = y * w + x;
          if (z >= depth[k]) continue;
          depth[k] = z;
          const u = s * tex[0][0] + t * tex[1][0] + r * tex[2][0];
          const v = s * tex[0][1] + t * tex[1][1] + r * tex[2][1];
          const tx = clamp(Math.floor(u * texture.w), 0, texture.w - 1);
          const ty = clamp(Math.floor((1 - v) * texture.h), 0, texture.h - 1);
          const index = (ty * texture.w + tx) * 3;
          const dither = bayer[(y % 4) * 4 + x % 4] / 16;
          const rgb = texture.data.subarray(index, index + 3).map(value =>
            Math.round(clamp(Math.floor(value * shade * 31 / 255 + dither), 0, 31) * 255 / 31));
          preview.put(ox + x, oy + y, rgb);
        }
      }
    }
  }
  if (livery) {
    draw(car.body, livery);
    for (const wheel of car.wheels) draw(car.wheel, livery, wheel, wheel[0] < 0);
  }
  draw(part, atlas, livery ? car.mounts.roof : undefined);
  assert(depth.some(Number.isFinite));
}

liveries.forEach((livery, i) => {
  const x = 12 + 520 * i;
  const part = parsed[`unique${i + 1}`];
  render(x, 12, 512, 240, { eye: [5.2, 3.28, 5.5], aim: [0, .94, 0], focal: 556 }, part, livery);
  render(x, 260, 512, 240, { eye: [-5.4, 3.22, -5.6], aim: [0, .94, 0], focal: 551 }, part, livery);
  render(1572, 12 + 164 * i, 256, 160, { eye: [-1.91, 1.63, -1.74], aim: [0, .18, -.17], focal: 305 }, part);
  blit4(livery, preview, x, 508);
});
blit4(atlas, preview, 1572, 508);
save('preview.png', preview);
