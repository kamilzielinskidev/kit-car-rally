import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));

const size = 128;
const palette = Object.fromEntries(Object.entries({
  coal: '252229', rubber: '35343d', slate: '52596a', steel: '869396',
  rim: 'd2d8cd', cream: 'fff1cf', wool: 'e9dabc', woolShade: 'bca78d',
  horn: '9b8161', deepFur: '392927', darkFur: '4d3530', bristle: '65453b',
  barkShade: '57372d', bark: '7e4e34', barkLight: '9c6545', umber: '774b39',
  hide: 'a0694c', copper: 'be835b', sand: 'd69e66', sandLight: 'e9b97f',
  skin: 'dda184', rose: 'aa7062', red: 'b94838', tealDark: '275957',
  teal: '438b7a', mint: '79b99b', lamp: 'f8e29b', strawShade: '9b702f',
  straw: 'c69541', gold: 'e6b751', strawLight: 'f6ce71', trouser: '394959',
}).map(([name, hex]) => [name, Buffer.from(hex, 'hex')]));

const atlas = Buffer.alloc(size * size * 3);
const tiles = {};

function pixel(tile, x, y, color) {
  if (x >= 0 && y >= 0 && x < tile.w && y < tile.h) {
    palette[color].copy(atlas, ((tile.y + y) * size + tile.x + x) * 3);
  }
}

function box(tile, x, y, w, h, color) {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) pixel(tile, i, j, color);
  }
}

function tile(name, x, y, w, h, color) {
  assert(x >= 0 && y >= 0 && x + w <= size && y + h <= size);
  for (const other of Object.values(tiles)) {
    assert(x + w <= other.x || other.x + other.w <= x || y + h <= other.y || other.y + other.h <= y, name);
  }
  const area = { x, y, w, h };
  tiles[name] = area;
  box(area, 0, 0, w, h, color);
  return area;
}

function polygon(area, color, points) {
  for (let y = 0; y < area.h; y++) {
    for (let x = 0; x < area.w; x++) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[j];
        const [bx, by] = points[i];
        if ((ay > y + 0.5) !== (by > y + 0.5) &&
            x + 0.5 < ax + (bx - ax) * (y + 0.5 - ay) / (by - ay)) inside = !inside;
      }
      if (inside) pixel(area, x, y, color);
    }
  }
}

function noise(x, y) {
  return (Math.imul((x + 17) ^ Math.imul(y + 113, 269), 1597334677) >>> 23) / 512;
}

function dashes(area, y0, y1, color, density, width = 2) {
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < area.w; x++) {
      if (noise(x + area.x, y + area.y) < density) box(area, x, y, width, 1, color);
    }
  }
}

function eye(area, x, y, surround) {
  box(area, x - 1, y - 1, 5, 3, surround);
  box(area, x, y, 3, 2, 'coal');
  pixel(area, x + 1, y, 'cream');
}

box({ x: 0, y: 0, w: size, h: size }, 0, 0, size, size, 'deepFur');
for (const [i, color] of Object.keys(palette).entries()) {
  tile(color, 64 + i % 16 * 4, 44 + Math.floor(i / 16) * 4, 4, 4, color);
}

{
  const body = tile('boarBody', 0, 0, 24, 24, 'darkFur');
  polygon(body, 'bristle', [[0, 0], [24, 0], [24, 9], [17, 12], [13, 9], [6, 11], [0, 9]]);
  polygon(body, 'deepFur', [[0, 16], [7, 18], [14, 15], [24, 17], [24, 24], [0, 24]]);
  dashes(body, 1, 9, 'umber', 0.12);
  dashes(body, 6, 19, 'deepFur', 0.11, 3);
  const head = tile('boarHead', 0, 24, 24, 20, 'darkFur');
  polygon(head, 'bristle', [[0, 0], [19, 0], [19, 9], [11, 8], [4, 12], [0, 12]]);
  polygon(head, 'deepFur', [[0, 14], [10, 12], [22, 15], [24, 12], [24, 20], [0, 20]]);
  box(head, 21, 2, 3, 13, 'rose');
  box(head, 23, 6, 1, 2, 'deepFur');
  eye(head, 10, 7, 'umber');
}

{
  const body = tile('mooseBody', 24, 0, 24, 24, 'umber');
  polygon(body, 'hide', [[0, 0], [24, 0], [24, 7], [17, 6], [12, 12], [6, 14], [0, 11]]);
  polygon(body, 'darkFur', [[0, 19], [9, 20], [16, 15], [24, 10], [24, 24], [0, 24]]);
  dashes(body, 4, 19, 'bristle', 0.10, 3);
  const head = tile('mooseHead', 24, 24, 24, 20, 'darkFur');
  polygon(head, 'bristle', [[0, 0], [24, 0], [24, 13], [17, 16], [12, 8], [5, 10], [0, 11]]);
  polygon(head, 'umber', [[11, 9], [19, 7], [24, 7], [24, 16], [19, 17], [15, 15]]);
  polygon(head, 'deepFur', [[19, 11], [24, 10], [24, 20], [15, 20], [17, 17]]);
  eye(head, 12, 6, 'hide');
}

{
  const body = tile('goatBody', 48, 0, 24, 24, 'wool');
  polygon(body, 'cream', [[0, 0], [24, 0], [24, 11], [19, 15], [12, 13], [6, 6], [0, 8]]);
  polygon(body, 'sand', [[0, 1], [6, 1], [9, 5], [8, 11], [5, 15], [0, 14]]);
  polygon(body, 'woolShade', [[0, 19], [6, 18], [9, 20], [17, 20], [21, 16], [24, 15], [24, 24], [0, 24]]);
  polygon(body, 'copper', [[22, 0], [24, 0], [24, 14], [18, 15], [17, 12], [19, 9]]);
  dashes(body, 12, 20, 'woolShade', 0.08);
  const head = tile('goatHead', 48, 24, 24, 20, 'cream');
  polygon(head, 'sand', [[0, 0], [18, 0], [18, 5], [16, 9], [10, 10], [8, 14], [0, 15]]);
  polygon(head, 'woolShade', [[0, 15], [8, 16], [16, 14], [20, 13], [24, 13], [24, 20], [0, 20]]);
  box(head, 22, 5, 2, 4, 'horn');
  eye(head, 14, 7, 'horn');
}

{
  const body = tile('dogBody', 72, 0, 24, 24, 'sand');
  polygon(body, 'copper', [[0, 0], [22, 0], [22, 6], [18, 8], [16, 13], [14, 11], [10, 12], [7, 8], [3, 10], [0, 8]]);
  polygon(body, 'sandLight', [[0, 17], [6, 18], [11, 15], [15, 16], [19, 10], [24, 11], [24, 24], [0, 24]]);
  dashes(body, 3, 18, 'hide', 0.10, 2);
  const head = tile('dogHead', 72, 24, 24, 20, 'sand');
  polygon(head, 'copper', [[0, 0], [15, 0], [14, 6], [9, 9], [4, 12], [0, 12]]);
  polygon(head, 'sandLight', [[2, 17], [10, 16], [14, 14], [21, 15], [24, 13], [24, 20], [2, 20]]);
  polygon(head, 'bristle', [[16, 10], [20, 8], [24, 8], [24, 15], [18, 15], [13, 14]]);
  box(head, 22, 8, 2, 4, 'coal');
  eye(head, 12, 6, 'copper');
}

{
  const body = tile('cowBody', 96, 0, 24, 24, 'hide');
  polygon(body, 'copper', [[0, 0], [24, 0], [24, 4], [17, 7], [11, 5], [5, 8], [0, 6]]);
  polygon(body, 'umber', [[0, 15], [5, 19], [13, 17], [19, 14], [24, 10], [24, 24], [0, 24]]);
  polygon(body, 'sand', [[1, 17], [4, 16], [10, 19], [10, 24], [0, 24]]);
  dashes(body, 3, 19, 'copper', 0.07, 3);
  const head = tile('cowHead', 96, 24, 24, 20, 'hide');
  polygon(head, 'copper', [[0, 0], [22, 0], [21, 5], [14, 6], [8, 10], [0, 8]]);
  polygon(head, 'umber', [[0, 9], [8, 11], [14, 9], [21, 11], [24, 10], [24, 20], [0, 20]]);
  box(head, 19, 4, 5, 12, 'woolShade');
  box(head, 21, 7, 3, 7, 'rose');
  box(head, 23, 8, 1, 2, 'umber');
  eye(head, 14, 6, 'horn');
}

for (const [i, [name, coat, lower, hoof]] of [
  ['boar', 'darkFur', 'bristle', 'coal'], ['moose', 'bristle', 'horn', 'deepFur'],
  ['goat', 'cream', 'woolShade', 'horn'], ['dog', 'sand', 'sandLight', 'copper'],
  ['cow', 'hide', 'woolShade', 'deepFur'],
].entries()) {
  const leg = tile(name + 'Leg', i * 12, 44, 12, 12, coat);
  polygon(leg, lower, [[0, 6], [4, 5], [8, 6], [12, 5], [12, 12], [0, 12]]);
  box(leg, 0, 9, 12, 3, hoof);
}

{
  const shell = tile('coach', 0, 56, 32, 24, 'teal');
  polygon(shell, 'mint', [[0, 0], [32, 0], [32, 5], [12, 10], [5, 11], [0, 8]]);
  polygon(shell, 'tealDark', [[0, 17], [11, 18], [19, 16], [32, 15], [32, 24], [0, 24]]);
  box(shell, 1, 8, 3, 4, 'red');
  const shield = tile('shield', 32, 56, 20, 24, 'teal');
  polygon(shield, 'mint', [[0, 0], [20, 0], [20, 6], [17, 9], [17, 21], [14, 24], [6, 24], [3, 20], [3, 9], [0, 6]]);
  polygon(shield, 'tealDark', [[5, 2], [15, 2], [17, 5], [17, 9], [14, 12], [6, 12], [3, 9], [3, 5]]);
  polygon(shield, 'lamp', [[6, 3], [14, 3], [16, 6], [15, 9], [12, 11], [8, 11], [5, 9], [4, 6]]);
  box(shield, 7, 4, 6, 2, 'cream');
  const wheel = tile('wheel', 52, 56, 24, 24, 'rubber');
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24; x++) {
      const radius = Math.hypot(x - 11.5, y - 11.5);
      if (radius < 6.5) pixel(wheel, x, y, 'rim');
      if (radius < 4.8) pixel(wheel, x, y, 'steel');
      if (radius < 2.6) pixel(wheel, x, y, 'slate');
    }
  }
  const visor = tile('visor', 76, 56, 20, 20, 'cream');
  polygon(visor, 'slate', [[0, 8], [4, 6], [16, 6], [20, 8], [20, 20], [0, 20]]);
  polygon(visor, 'skin', [[4, 9], [16, 9], [17, 12], [15, 19], [5, 19], [3, 12]]);
  box(visor, 5, 10, 3, 2, 'deepFur');
  box(visor, 12, 10, 3, 2, 'deepFur');
  box(visor, 9, 12, 2, 4, 'rose');
  box(visor, 8, 17, 4, 1, 'deepFur');
  const helmet = tile('helmet', 96, 56, 24, 20, 'cream');
  polygon(helmet, 'slate', [[0, 15], [10, 15], [13, 11], [17, 7], [24, 6], [24, 20], [0, 20]]);
  polygon(helmet, 'skin', [[18, 10], [24, 8], [24, 20], [19, 19], [17, 15]]);
  box(helmet, 22, 11, 2, 1, 'deepFur');
  box(helmet, 11, 13, 3, 3, 'steel');
}

{
  const bark = tile('grain', 0, 88, 42, 36, 'bark');
  for (let y = 0; y < bark.h; y++) {
    for (let x = 0; x < bark.w; x++) {
      const groove = (y + Math.floor(x / 10) + Math.floor(2 * Math.sin(x / 8)) + 36) % 9;
      if (groove === 0 || (groove === 1 && x % 7 > 2)) pixel(bark, x, y, 'barkShade');
      if (groove === 3 || (groove === 4 && x % 13 < 6)) pixel(bark, x, y, 'barkLight');
    }
  }
  dashes(bark, 1, 35, 'umber', 0.065, 3);
  const wood = tile('wood', 42, 88, 24, 32, 'sand');
  const straw = tile('strawWrap', 66, 88, 36, 36, 'straw');
  const hay = tile('strawEnd', 102, 88, 26, 36, 'gold');
  for (let y = 0; y < wood.h; y++) {
    for (let x = 0; x < wood.w; x++) {
      const dx = (x - 11) / 12;
      const dy = (y - 15) / 16;
      const rings = Math.hypot(dx * 1.08, dy) * 16 + 0.45 * Math.sin(dx * 8 + dy * 3);
      if (Math.floor(rings) % 4 === 1) pixel(wood, x, y, 'copper');
      if (Math.floor(rings) % 4 === 3) pixel(wood, x, y, 'sandLight');
      if (rings > 14) pixel(wood, x, y, 'bark');
      if (Math.abs(dy + dx * 0.47) < 0.05 && dx < -0.39) pixel(wood, x, y, 'barkShade');
    }
  }
  dashes(straw, 0, 36, 'gold', 0.40, 4);
  dashes(straw, 0, 36, 'strawShade', 0.20, 3);
  dashes(straw, 0, 36, 'strawLight', 0.17, 2);
  for (const x of [8, 27]) {
    box(straw, x, 0, 1, straw.h, 'strawShade');
    box(straw, x + 1, 0, 1, straw.h, 'strawLight');
  }
  for (let y = 0; y < hay.h; y++) {
    for (let x = 0; x < hay.w; x++) {
      const dx = (x - 12.6) / 13;
      const dy = (y - 17.5) / 18;
      const r = Math.hypot(dx, dy);
      const roll = (r * 4.2 - Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1;
      if (r > 0.94 || roll < 0.17) pixel(hay, x, y, 'strawShade');
      else if (roll < 0.34) pixel(hay, x, y, 'straw');
      else if (roll < 0.51 || noise(x, y) < 0.12) pixel(hay, x, y, 'strawLight');
    }
  }
}

const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, n) => a.map(v => v * n);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
const unit = a => mul(a, 1 / Math.hypot(...a));
const mean = points => mul(points.reduce(add), 1 / points.length);
const normal = ([a, b, c]) => cross(sub(b, a), sub(c, a));
const extent = (points, axis) => [Math.min(...points.map(p => p[axis])), Math.max(...points.map(p => p[axis]))];
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function texel(name, u = 0.5, v = 0.5) {
  const { x, y, w, h } = tiles[name];
  return [(x + 0.5 + u * (w - 1)) / size, 1 - (y + 0.5 + v * (h - 1)) / size];
}

const solid = name => points => points.map(() => texel(name));
const projectTexture = (name, points, horizontal = 2, vertical = 1) => {
  const [left, right] = extent(points, horizontal);
  const [bottom, top] = extent(points, vertical);
  return face => face.map(p => texel(name, (p[horizontal] - left) / (right - left), (top - p[vertical]) / (top - bottom)));
};

const broad = [[0.62, 1], [-0.62, 1], [-1, 0.07], [-0.64, -1], [0.64, -1], [1, 0.07]];
const cheek = [[0, 1], [-1, 0.40], [-0.77, -1], [0.77, -1], [1, 0.40]];
const square = [[0.86, 1], [-0.86, 1], [-1, -1], [1, -1]];
const three = [[0.86, 0.86], [-0.86, 0.86], [0, -1]];

function zRing([z, y, width, height, x = 0], shape = broad) {
  return { center: [x, y, z], points: shape.map(([u, v]) => [x + u * width, y + v * height, z]) };
}

function yRing([y, x, z, width, depth], shape = square) {
  return { center: [x, y, z], points: shape.map(([u, v]) => [x + u * width, y, z + v * depth]) };
}

function axleRing(x, y, z, radius, sides) {
  return { center: [x, y, z], points: Array.from({ length: sides }, (_, i) => {
    const a = 2 * Math.PI * i / sides - Math.PI / 2;
    return [x, y + radius * Math.sin(a), z + radius * Math.cos(a)];
  }) };
}

class Mesh {
  positions = [];
  uvs = [];

  face(vertices, outward, texture) {
    const oriented = dot(normal(vertices), outward) > 0 ? vertices : [vertices[0], ...vertices.slice(1).reverse()];
    const uvs = texture(oriented);
    for (let i = 1; i < oriented.length - 1; i++) {
      const triangle = [oriented[0], oriented[i], oriented[i + 1]];
      assert(dot(normal(triangle), outward) > 1e-10, `Invalid face ${JSON.stringify(triangle)}`);
      this.positions.push(...triangle.flat());
      this.uvs.push(...[uvs[0], uvs[i], uvs[i + 1]].flat());
    }
  }

  loft(rings, side, start, end) {
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i];
      const b = rings[i + 1];
      for (let j = 0; j < a.points.length; j++) {
        const k = (j + 1) % a.points.length;
        const vertices = [a.points[j], a.points[k], b.points[k], b.points[j]];
        this.face(vertices, sub(mean(vertices), mean([a.center, b.center])), side(i, j, vertices));
      }
    }
    if (start) this.face(rings[0].points, sub(rings[0].center, rings[1].center), start);
    if (end) this.face(rings.at(-1).points, sub(rings.at(-1).center, rings.at(-2).center), end);
  }

  spike(base, tip, colors) {
    const center = mean([...base, tip]);
    for (let i = 0; i < base.length; i++) {
      const face = [base[i], base[(i + 1) % base.length], tip];
      this.face(face, sub(mean(face), center), solid(colors[i % colors.length]));
    }
  }
}

function coat(mesh, name, rows, outline, capBack, capFront) {
  const rings = rows.map(row => zRing(row, outline));
  const mapping = projectTexture(name, rings.flatMap(ring => ring.points));
  mesh.loft(rings, () => mapping, capBack && solid(capBack), capFront && solid(capFront));
}

function stride(mesh, name, phase, sockets, step, lift, shape = square) {
  for (const [pair, [x, y, z, w, d, toeW, toeD]] of sockets.entries()) {
    for (const side of [-1, 1]) {
      const swing = phase * side * (pair === 0 ? -1 : 1);
      const knee = yRing([y, side * x, z, w, d], shape);
      const toe = yRing([swing > 0 ? lift : 0, side * (x + 0.012), z + swing * step, toeW, toeD], shape);
      const bottom = { boar: 'coal', moose: 'deepFur', goat: 'horn', dog: 'copper', cow: 'deepFur' }[name];
      mesh.loft([knee, toe], (_i, _j, corners) => points => points.map(p =>
        texel(name + 'Leg', corners[0] === p || corners[3] === p ? 0 : 1, knee.points.includes(p) ? 0 : 1)),
      null, solid(bottom));
    }
  }
}

function mirrored(mesh, side, base, tip, colors) {
  const reflect = ([x, y, z]) => [side * x, y, z];
  mesh.spike(base.map(reflect), reflect(tip), colors);
}

function boar(mesh, phase) {
  coat(mesh, 'boarBody', [[-0.635, 0.53, 0.157, 0.205], [-0.30, 0.555, 0.247, 0.255], [0.255, 0.595, 0.235, 0.305]], broad, 'darkFur', 'bristle');
  coat(mesh, 'boarHead', [[0.16, 0.63, 0.217, 0.229], [0.435, 0.55, 0.141, 0.161], [0.70, 0.460, 0.102, 0.079]], cheek, null, 'rose');
  for (const side of [-1, 1]) {
    mirrored(mesh, side, [[0.065, 0.774, 0.304], [0.166, 0.725, 0.345], [0.135, 0.756, 0.232]], [0.168, 0.889, 0.259], ['darkFur', 'bristle', 'rose']);
    mirrored(mesh, side, [[0.087, 0.433, 0.537], [0.156, 0.407, 0.586], [0.141, 0.462, 0.615]], [0.189, 0.586, 0.671], ['cream', 'wool', 'cream']);
  }
  mesh.spike([[-0.029, 0.576, -0.625], [0.029, 0.576, -0.625], [0, 0.631, -0.618]], [0, 0.655, -0.70], ['bristle', 'darkFur']);
  stride(mesh, 'boar', phase, [[0.134, 0.393, -0.435, 0.064, 0.093, 0.044, 0.063], [0.151, 0.424, 0.191, 0.067, 0.086, 0.042, 0.061]], 0.105, 0.048);
}

function moose(mesh, phase) {
  coat(mesh, 'mooseBody', [[-1.40, 1.15, 0.155, 0.18], [-0.87, 1.17, 0.325, 0.28], [0.37, 1.23, 0.353, 0.355]], cheek, 'umber', 'bristle');
  coat(mesh, 'mooseHead', [[0.19, 1.21, 0.316, 0.32], [0.785, 1.456, 0.229, 0.22], [1.40, 1.30, 0.167, 0.18]], cheek, null, 'deepFur');
  for (const side of [-1, 1]) {
    mirrored(mesh, side, [[0.128, 1.56, 0.660], [0.184, 1.565, 0.802], [0.174, 1.504, 0.742]], [0.401, 1.611, 0.556], ['umber', 'darkFur', 'hide']);
    const palmPoint = ([x, y, z]) => [x * side, y, 0.2 + z * 0.75];
    const outline = [[0.13, 1.57, 0.822], [0.36, 1.746, 0.63], [0.75, 1.774, 0.17],
      [0.925, 1.99, 0.02], [0.68, 1.94, 0.244], [0.65, 2.1, 0.244],
      [0.52, 1.97, 0.368], [0.40, 2.07, 0.465], [0.30, 1.85, 0.632]]
      .map(palmPoint);
    const front = palmPoint([0.43, 1.874, 0.601]);
    const back = palmPoint([0.43, 1.874, 0.452]);
    const shell = ['horn', 'woolShade', 'horn', 'woolShade', 'wool', 'woolShade', 'wool', 'woolShade', 'horn'];
    for (let i = 0; i < outline.length; i++) {
      const edge = [outline[i], outline[(i + 1) % outline.length]];
      mesh.face([...edge, front], [0, 0, 1], solid(shell[i]));
      mesh.face([...edge, back], [0, 0, -1], solid(i % 2 ? 'woolShade' : 'horn'));
    }
  }
  stride(mesh, 'moose', phase, [[0.213, 1.106, -0.99, 0.122, 0.144, 0.058, 0.105], [0.221, 1.139, 0.239, 0.113, 0.149, 0.064, 0.110]], 0.233, 0.098, three);
}

function goat(mesh, phase) {
  coat(mesh, 'goatBody', [[-0.53, 0.54, 0.131, 0.167], [-0.209, 0.551, 0.171, 0.202], [0.22, 0.574, 0.16, 0.191]], broad, 'sand', 'wool');
  coat(mesh, 'goatHead', [[0.152, 0.632, 0.138, 0.143], [0.337, 0.693, 0.111, 0.114], [0.60, 0.588, 0.071, 0.064]], cheek, null, 'woolShade');
  for (const side of [-1, 1]) {
    mirrored(mesh, side, [[0.030, 0.774, 0.333], [0.09, 0.751, 0.313], [0.058, 0.755, 0.264]], [0.094, 0.90, 0.207], ['horn', 'woolShade', 'copper']);
    mirrored(mesh, side, [[0.078, 0.718, 0.306], [0.097, 0.675, 0.307], [0.092, 0.683, 0.362]], [0.21, 0.70, 0.235], ['wool', 'woolShade', 'sand']);
  }
  mesh.spike([[-0.051, 0.548, 0.517], [0.051, 0.548, 0.517], [0, 0.562, 0.567]], [0, 0.436, 0.504], ['woolShade', 'wool', 'cream']);
  mesh.spike([[-0.047, 0.644, -0.483], [0.047, 0.644, -0.483], [0, 0.712, -0.475]], [0, 0.811, -0.60], ['wool', 'cream', 'sand']);
  stride(mesh, 'goat', phase, [[0.113, 0.453, -0.395, 0.044, 0.062, 0.027, 0.047], [0.113, 0.472, 0.145, 0.045, 0.061, 0.028, 0.046]], 0.103, 0.056);
}

function dog(mesh, phase) {
  coat(mesh, 'dogBody', [[-0.34, 0.303, 0.077, 0.107], [-0.171, 0.318, 0.112, 0.13], [0.142, 0.349, 0.116, 0.151]], broad, 'copper', 'sand');
  coat(mesh, 'dogHead', [[0.127, 0.372, 0.092, 0.112], [0.259, 0.408, 0.089, 0.115], [0.45, 0.365, 0.055, 0.057]], cheek, null, 'coal');
  mirrored(mesh, -1, [[0.024, 0.501, 0.254], [0.078, 0.452, 0.238], [0.067, 0.473, 0.199]], [0.094, 0.60, 0.208], ['bristle', 'copper', 'darkFur']);
  mirrored(mesh, 1, [[0.035, 0.494, 0.282], [0.078, 0.46, 0.240], [0.044, 0.494, 0.211]], [0.145, 0.507, 0.224], ['bristle', 'hide', 'copper']);
  const tail = [[-0.32, 0.351, 0.040, 0.043], [-0.39, 0.404, 0.025, 0.035], [-0.45, 0.483, 0.010, 0.012]].map(row => zRing(row, three));
  mesh.loft(tail, (i) => solid(i ? 'sand' : 'copper'), null, solid('sandLight'));
  stride(mesh, 'dog', phase, [[0.07, 0.262, -0.256, 0.039, 0.048, 0.022, 0.037], [0.076, 0.284, 0.094, 0.041, 0.049, 0.024, 0.036]], 0.068, 0.029);
}

function cow(mesh, phase) {
  coat(mesh, 'cowBody', [[-1.095, 1.024, 0.235, 0.332], [-0.57, 1.039, 0.374, 0.421], [0.445, 1.056, 0.332, 0.444]], broad, 'hide', 'hide');
  coat(mesh, 'cowHead', [[0.315, 1.108, 0.26, 0.345], [0.756, 1.096, 0.202, 0.26], [1.15, 0.922, 0.141, 0.131]], cheek, null, 'rose');
  for (const side of [-1, 1]) {
    mirrored(mesh, side, [[0.08, 1.285, 0.74], [0.133, 1.265, 0.803], [0.139, 1.292, 0.708]], [0.247, 1.467, 0.731], ['cream', 'wool', 'horn']);
    mirrored(mesh, side, [[0.148, 1.215, 0.756], [0.183, 1.146, 0.791], [0.174, 1.163, 0.701]], [0.358, 1.204, 0.723], ['hide', 'sand', 'rose']);
  }
  mesh.spike([[-0.050, 1.173, -1.09], [0.053, 1.167, -1.09], [0, 1.242, -1.079]], [0, 0.762, -1.15], ['umber', 'bristle', 'darkFur']);
  const bell = [yRing([0.940, 0, 0.698, 0.048, 0.062]), yRing([0.634, 0, 0.739, 0.11, 0.074])];
  mesh.loft(bell, (_i, j) => solid(['gold', 'gold', 'straw', 'strawLight'][j]), null, solid('barkShade'));
  stride(mesh, 'cow', phase, [[0.252, 0.787, -0.761, 0.095, 0.127, 0.066, 0.090], [0.234, 0.819, 0.316, 0.091, 0.109, 0.062, 0.091]], 0.172, 0.072);
}

function scooter(mesh) {
  for (const [z, sides] of [[-0.615, 6], [0.629, 7]]) {
    const wheels = [-0.087, 0.087].map(x => axleRing(x, 0.278, z, 0.278, sides));
    const face = projectTexture('wheel', wheels[0].points);
    mesh.loft(wheels, () => solid('rubber'), face, face);
  }
  const shell = [[-0.9, 0.568, 0.158, 0.116], [-0.53, 0.573, 0.237, 0.187], [0.36, 0.37, 0.181, 0.091]].map(row => zRing(row, square));
  const shellSide = projectTexture('coach', shell.flatMap(ring => ring.points));
  mesh.loft(shell, (i, j) => (i === 0 && j === 0 ? solid('trouser') : shellSide), solid('teal'), solid('tealDark'));
  const shield = [yRing([0.341, 0, 0.54, 0.153, 0.181]), yRing([1.065, 0, 0.442, 0.183, 0.097])];
  const shieldFace = projectTexture('shield', shield.flatMap(ring => ring.points), 0);
  mesh.loft(shield, (_i, j) => j === 0 ? shieldFace : solid(j === 2 ? 'tealDark' : 'teal'), solid('tealDark'), solid('mint'));
  const torso = [yRing([0.741, 0, -0.375, 0.167, 0.112]), yRing([1.334, 0, -0.215, 0.207, 0.125])];
  mesh.loft(torso, (_i, j) => solid(['cream', 'wool', 'woolShade', 'wool'][j]), null, solid('cream'));
  const helmet = [[-0.31, 1.451, 0.111, 0.143], [-0.04, 1.453, 0.101, 0.147]].map(row => zRing(row, cheek));
  const helmetSide = projectTexture('helmet', helmet.flatMap(ring => ring.points));
  mesh.loft(helmet, () => helmetSide, solid('cream'), projectTexture('visor', helmet[1].points, 0));
  for (const side of [-1, 1]) {
    const arm = [yRing([1.257, side * 0.179, -0.201, 0.081, 0.101], three),
      yRing([1.033, side * 0.244, 0.450, 0.034, 0.045], three)];
    mesh.loft(arm, (_i, _j, vertices) => points => points.map(p => texel('sleeve',
      p === vertices[0] || p === vertices[3] ? 0 : 1, arm[0].points.includes(p) ? 0 : 1)));
    mirrored(mesh, side, [[0.125, 0.813, -0.461], [0.236, 0.706, -0.421], [0.172, 0.424, 0.26]],
      [0.213, 0.704, 0.186], ['slate', 'trouser', 'trouser']);
  }
}

function wrap(name, ring, band, edges) {
  return points => points.map(p => {
    const i = edges.indexOf(p);
    return texel(name, i < 2 ? ring[0] : ring[1], (band + (i === 0 || i === 3 ? 0 : 1)) / ring[2]);
  });
}

function trunk(mesh) {
  const rings = [axleRing(-2.5, 0.276, 0.005, 0.261, 8), axleRing(0, 0.30, 0, 0.30, 8), axleRing(2.50, 0.265, -0.029, 0.248, 8)];
  const [start, end] = [rings[0], rings[2]].map(r => projectTexture('wood', r.points));
  mesh.loft(rings, (i, j, points) => wrap('grain', [i / 2, (i + 1) / 2, 8], j, points), start, end);
  for (const [base, cut] of [
    [[0.42, -1.77, -0.096, 0.156, 0.116], [0.80, -1.96, -0.183, 0.105, 0.083]],
    [[0.394, -0.27, 0.141, 0.157, 0.125], [0.64, -0.12, 0.338, 0.090, 0.084]],
    [[0.422, 1.34, -0.045, 0.171, 0.128], [0.704, 1.47, -0.148, 0.103, 0.076]],
  ]) {
    const branch = [yRing(base), yRing(cut)];
    mesh.loft(branch, (_i, j, points) => wrap('grain', [0.18, 0.52, 4], j, points), null,
      projectTexture('wood', branch[1].points, 2, 0));
  }
}

function bale(mesh) {
  const rings = [-0.60, 0.60].map(x => axleRing(x, 0.70, 0, 0.70, 10));
  const end = projectTexture('strawEnd', rings[0].points);
  mesh.loft(rings, (_i, j, points) => wrap('strawWrap', [0, 1, 10], j, points), end, end);
}

const sleeve = tile('sleeve', 76, 78, 20, 10, 'wool');
box(sleeve, 0, 3, 20, 5, 'skin');
box(sleeve, 0, 8, 20, 2, 'rubber');

const scene = [
  ['boar', boar, 1.4, 0.9, 120], ['moose', moose, 2.8, 2.1, 120],
  ['goat', goat, 1.2, 0.9, 120], ['dog', dog, 0.9, 0.6, 120], ['cow', cow, 2.3, 1.5, 120],
  ['vespa', scooter, 1.8, 1.6, 120, 2], ['log', trunk, 5, 0.8, 80, 0], ['hay', bale, 1.2, 1.4, 40, 0],
];
const meshes = {};
const pointsOf = positions => Array.from({ length: positions.length / 3 }, (_, i) => positions.slice(i * 3, i * 3 + 3));

for (const [name, build, length, height, budget, lengthAxis] of scene) {
  const poses = lengthAxis === undefined ? ['A', 'B'] : [''];
  for (const pose of poses) {
    const key = name + pose;
    const mesh = new Mesh();
    build(mesh, pose === 'B' ? -1 : 1);
    const points = pointsOf(mesh.positions);
    const offset = [0, 0, 0];
    for (const axis of [0, 2]) offset[axis] = extent(points, axis).reduce((a, b) => a + b) / 2;
    const vertices = points.map(p => sub(p, offset).map(v => Math.round(v * 1000) / 1000 || 0));
    const bounds = [0, 1, 2].map(axis => extent(vertices, axis));
    assert(points.length % 3 === 0 && points.length / 3 <= budget, key);
    assert(mesh.uvs.length === points.length * 2 && mesh.uvs.every(uv => uv >= 0 && uv <= 1), key);
    assert(bounds[1][0] === 0 && bounds[1][1] === height, key);
    assert(Math.abs(bounds[lengthAxis ?? 2][1] - bounds[lengthAxis ?? 2][0] - length) <= 0.001, key);
    assert([0, 2].every(axis => Math.abs(bounds[axis][0] + bounds[axis][1]) <= 0.00101), key);

    const edges = new Map();
    const seen = new Set();
    for (let i = 0; i < vertices.length; i += 3) {
      const triangle = vertices.slice(i, i + 3);
      assert(Math.hypot(...normal(triangle)) > 1e-7, `${key} degenerate triangle`);
      const pairs = triangle.map(p => String(p));
      const triangleKey = [...pairs].sort().join('/');
      assert(!seen.has(triangleKey), `${key} duplicate triangle`);
      seen.add(triangleKey);
      for (let j = 0; j < 3; j++) {
        const a = pairs[j];
        const b = pairs[(j + 1) % 3];
        const edge = a < b ? `${a}/${b}` : `${b}/${a}`;
        const tally = edges.get(edge) ?? [0, 0];
        tally[a < b ? 0 : 1]++;
        assert(tally[0] <= 1 && tally[1] <= 1, `${key} inconsistent winding at ${edge}`);
        edges.set(edge, tally);
      }
    }
    meshes[key] = { positions: vertices.flat(), uvs: mesh.uvs };
    if (pose === 'B') {
      const first = meshes[name + 'A'];
      const legStart = (points.length - 4 * (name === 'moose' ? 7 : 10) * 3) * 3;
      assert.deepEqual(meshes[key].positions.slice(0, legStart), first.positions.slice(0, legStart));
      assert.deepEqual(meshes[key].uvs, first.uvs);
      assert.notDeepEqual(meshes[key].positions.slice(legStart), first.positions.slice(legStart));
    }
  }
}

const width = 640;
const height = 336;
const bitmap = Buffer.alloc(width * height * 3);
const depths = new Float64Array(width * height).fill(-Infinity);
const shadows = new Uint8Array(width * height);
const sun = unit([-0.49, 0.84, 0.34]);

function raster([a, b, c], [left, top, cellWidth, cellHeight], paint) {
  const [ax, ay] = a;
  const [bx, by] = b;
  const [cx, cy] = c;
  const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  if (Math.abs(area) < 1e-8) return;
  const x0 = Math.max(left, Math.ceil(Math.min(ax, bx, cx)));
  const x1 = Math.min(left + cellWidth - 1, Math.floor(Math.max(ax, bx, cx)));
  const y0 = Math.max(top, Math.ceil(Math.min(ay, by, cy)));
  const y1 = Math.min(top + cellHeight - 1, Math.floor(Math.max(ay, by, cy)));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / area;
      const v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / area;
      const w = 1 - u - v;
      if (Math.min(u, v, w) >= -1e-7) paint(y * width + x, u, v, w);
    }
  }
}

function draw(key, rect, camera, matching = key) {
  const [left, top, w, h] = rect;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = ((top + y) * width + left + x) * 3;
      const shade = Math.round(7 * (1 - y / h) - 10 * ((x / w - 0.5) ** 2 + (y / h - 0.5) ** 2));
      bitmap[i] = 109 + shade;
      bitmap[i + 1] = 117 + shade;
      bitmap[i + 2] = 124 + shade;
      if (x === 0 || y === 0) bitmap.fill(71, i, i + 3);
    }
  }
  const view = unit(camera);
  const right = unit([view[2], 0, -view[0]]);
  const up = cross(view, right);
  const toView = p => [dot(right, p), dot(up, p), dot(view, p)];
  const points = pointsOf(meshes[key].positions);
  const shadowPoint = ([x, y, z]) => [x - sun[0] * y / sun[1] * 0.73, 0, z - sun[2] * y / sun[1] * 0.73];
  const framedPoints = [...points, ...pointsOf(meshes[matching].positions)];
  const projected = [...framedPoints, ...framedPoints.map(shadowPoint)].map(toView);
  const [xmin, xmax] = extent(projected, 0);
  const [ymin, ymax] = extent(projected, 1);
  const scale = Math.min((w - 22) / (xmax - xmin), (h - 20) / (ymax - ymin));
  const screen = p => {
    const [x, y, z] = toView(p);
    return [left + w / 2 + (x - (xmin + xmax) / 2) * scale, top + h / 2 - (y - (ymin + ymax) / 2) * scale, z];
  };
  const ground = points.map(p => screen(shadowPoint(p)));
  for (let i = 0; i < ground.length; i += 3) {
    raster(ground.slice(i, i + 3), rect, pixel => {
      if (shadows[pixel]) return;
      shadows[pixel] = 1;
      for (let channel = 0; channel < 3; channel++) bitmap[pixel * 3 + channel] *= 0.77;
    });
  }
  const screens = points.map(screen);
  for (let i = 0; i < points.length; i += 3) {
    const n = unit(normal(points.slice(i, i + 3)));
    if (dot(n, view) <= 0) continue;
    const light = 0.57 + Math.max(dot(n, sun), 0) * 0.48;
    const tri = screens.slice(i, i + 3);
    const [ua, va, ub, vb, uc, vc] = meshes[key].uvs.slice(i * 2, i * 2 + 6);
    raster(tri, rect, (pixel, a, b, c) => {
      const depth = a * tri[0][2] + b * tri[1][2] + c * tri[2][2];
      if (depth <= depths[pixel]) return;
      depths[pixel] = depth;
      const x = clamp(Math.floor((a * ua + b * ub + c * uc) * size), 0, size - 1);
      const y = clamp(Math.floor((1 - (a * va + b * vb + c * vc)) * size), 0, size - 1);
      const texelIndex = (y * size + x) * 3;
      for (let channel = 0; channel < 3; channel++) {
        bitmap[pixel * 3 + channel] = clamp(Math.round(atlas[texelIndex + channel] * light), 0, 255);
      }
    });
  }
}

for (const [col, [name]] of scene.slice(0, 5).entries()) {
  const camera = name === 'moose' ? [-0.58, 0.20, 0.82] : [-0.81, 0.33, 0.60];
  draw(name + 'A', [col * 128, 0, 128, 110], camera, name + 'B');
  draw(name + 'B', [col * 128, 110, 128, 110], camera, name + 'A');
}
draw('vespa', [0, 220, 176, 116], [-0.82, 0.31, 0.62]);
draw('log', [176, 220, 288, 116], [-0.49, 0.38, 0.82]);
draw('hay', [464, 220, 176, 116], [-0.79, 0.37, 0.58]);

function savePng(file, rgb, w, h, enlarge = 1) {
  const args = ['-size', `${w}x${h}`, '-depth', '8', 'rgb:-', '-strip'];
  if (enlarge !== 1) args.push('-scale', `${100 * enlarge}%`);
  execFileSync('magick', [...args, `PNG24:${file}`], { input: rgb });
}

const json = `{\n${Object.entries(meshes).map(([key, mesh]) => `  ${JSON.stringify(key)}: ${JSON.stringify(mesh)}`).join(',\n')}\n}\n`;
assert.deepEqual(JSON.parse(json), meshes);
writeFileSync('hazards.json', json);
savePng('hazards.png', atlas, size, size);
savePng('hazards_x4.png', atlas, size, size, 4);
savePng('preview.png', bitmap, width, height, 2);
console.table(Object.entries(meshes).map(([mesh, { positions }]) => ({ mesh, triangles: positions.length / 9 })));
