import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const car = JSON.parse(readFileSync('civic.json', 'utf8'));
const rgb = hex => Buffer.from(hex, 'hex');
const blue = '2650cc', teal = '36bd97', yellow = 'f7c74c', ivory = 'f1f1e8';
const navy = '18203b', coral = 'f0654e';

function magick(args, input) {
  const result = spawnSync('magick', args, { input, maxBuffer: 16 * 1024 * 1024 });
  assert.equal(result.status, 0, result.error?.message ?? result.stderr.toString());
  return result.stdout;
}

function readPixels(name, width, height, channels = 'rgb') {
  const pixels = magick([name, '-depth', '8', `${channels}:-`]);
  assert.equal(pixels.length, width * height * channels.length);
  return pixels;
}

function save(name, width, height, pixels) {
  magick(['-size', `${width}x${height}`, '-depth', '8', 'rgb:-', '-strip', `PNG24:${name}`], pixels);
}

function checkTexture(name, size, budget) {
  const [dimensions, channels] = magick(['identify', '-format', '%wx%h %[channels]', name]).toString().split(/\s+/);
  assert.equal(dimensions, `${size}x${size}`);
  assert.equal(channels, 'srgb');
  const pixels = readPixels(name, size, size);
  const colors = new Set();
  for (let i = 0; i < pixels.length; i += 3) colors.add(pixels.readUIntBE(i, 3));
  assert(colors.size <= budget, `${name}: ${colors.size} colours`);
  console.log(`${name}: ${size} × ${size}, ${colors.size} colours`);
}

const base = readPixels('car_civil_livery.png', 128, 128);
const stickers = readPixels('car_civil_stickers.png', 128, 128, 'rgba');
const cells = Array.from({ length: 9 }, (_, cell) => {
  const left = 42 * (cell % 3), top = 42 * Math.floor(cell / 3);
  let x0 = left + 41, y0 = top + 41, x1 = left, y1 = top;
  for (let y = top; y < top + 42; y++) {
    for (let x = left; x < left + 42; x++) {
      const alpha = stickers[(y * 128 + x) * 4 + 3];
      assert(alpha === 0 || alpha === 255);
      if (alpha === 0) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  assert(x1 > x0 && y1 > y0);
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
});

function stamp(texture, [cell, x, y, width, height]) {
  assert(x >= 0 && x + width <= 128 && y >= 0 && y + height <= 128);
  const [left, top, sourceWidth, sourceHeight] = cells[cell];
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const sx = left + Math.floor((dx + .5) * sourceWidth / width);
      const sy = top + Math.floor((dy + .5) * sourceHeight / height);
      const source = (sy * 128 + sx) * 4;
      if (stickers[source + 3]) stickers.copy(texture, ((y + dy) * 128 + x + dx) * 3, source, source + 3);
    }
  }
}

const small = [[0, 49, 16, 10, 8], [4, 74, 12, 8, 10]];
const club = [...small, [3, 15, 4, 11, 8], [5, 103, 10, 13, 8],
  [2, 14, 77, 9, 10], [6, 26, 79, 12, 8], [7, 72, 53, 10, 8]];
const sponsor = [[3, 13, 5, 15, 11], [7, 33, 10, 11, 9], [0, 56, 8, 22, 17],
  [4, 81, 16, 10, 11], [5, 101, 9, 14, 10], [0, 13, 76, 24, 16], [5, 38, 86, 9, 7],
  [8, 66, 77, 15, 15], [0, 104, 78, 17, 13], [6, 72, 53, 10, 8], [7, 110, 54, 11, 8]];

function sponsorPaint(texture) {
  const scheme = (p, start, end) => p < start ? teal : p < start + 2 ? navy :
    p < end ? yellow : p < end + 3 ? ivory : blue;
  for (let y = 0; y <= 95; y++) {
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 3;
      const old = base.toString('hex', i, i + 3);
      let color;
      if (y <= 38 && [blue, ivory].includes(old)) {
        color = scheme(x + 1.03 * y, 56, 84);
        if (color === blue && x + 1.03 * y >= 101 && x + 1.03 * y <= 104) color = coral;
        if (y >= 27 && old === ivory && color === blue) color = ivory;
      } else if (y >= 46 && y <= 70 && x >= 64 && old === blue) {
        color = teal;
      } else if (y >= 72 && [blue, '2043ad'].includes(old)) {
        if (x <= 49) color = scheme(x + (y - 72) * .76, 12, 31);
        if (x >= 51 && x <= 95) color = scheme(x + (y - 72) * .7, 68, 88);
        if (x >= 97) color = teal;
        if (old === '2043ad' && color === blue) color = old;
      }
      if (color) rgb(color).copy(texture, i);
    }
  }
}

const liveries = [small, club, sponsor].map((decals, index) => {
  const texture = Buffer.from(base);
  if (index === 2) sponsorPaint(texture);
  for (const decal of decals) stamp(texture, decal);
  const name = `car_civil_livery_l${[1, 3, 5][index]}`;
  save(`${name}.png`, 128, 128, texture);
  magick([`${name}.png`, '-scale', '400%', '-strip', `PNG24:${name}_x4.png`]);
  checkTexture(`${name}.png`, 128, 32);
  checkTexture(`${name}_x4.png`, 512, 32);
  const enlarged = readPixels(`${name}_x4.png`, 512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      assert.equal(enlarged.readUIntBE((y * 512 + x) * 3, 3),
        texture.readUIntBE(((y >> 2) * 128 + (x >> 2)) * 3, 3));
    }
  }
  return texture;
});

const patches = {
  top: [0, 0, 63, 19], bottom: [0, 22, 63, 33],
  front: [0, 36, 30, 43], back: [33, 36, 63, 43],
  plate: [0, 46, 25, 63], stand: [28, 46, 63, 63],
};
const black = '191d25', carbon = '2e3641', lightCarbon = '3c4652';
const shadeBlue = '1d3e9f', brightBlue = '426cdb';
const atlas = Buffer.alloc(64 * 64 * 3).fill(rgb(black));
function paintPatch(name, colorAt) {
  const [x0, y0, x1, y1] = patches[name];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) rgb(colorAt(x - x0, y - y0)).copy(atlas, (y * 64 + x) * 3);
  }
}

paintPatch('top', (x, y) => {
  if (y >= 17) return shadeBlue;
  if (x < 3 || x > 60) return shadeBlue;
  if (y < 2 || y === 14) return brightBlue;
  return blue;
});
paintPatch('bottom', (x, y) => (x < 2 || x > 61 || y > 9) ? black :
  ((x >> 3) + (y >> 2)) % 2 ? carbon : '333c47');
paintPatch('front', (_, y) => y < 3 ? brightBlue : blue);
paintPatch('back', (_, y) => y < 3 ? lightCarbon : black);
paintPatch('plate', (x, y) => y >= 9 + x * .21 ? carbon : y <= 2 ? brightBlue :
  y >= 7 + x * .21 ? shadeBlue : blue);
paintPatch('stand', (x, y) => (x < 3 || x > 32 || y >= 16) ? black :
  y > 1 && y < 4 ? lightCarbon : carbon);
save('car_civil_parts.png', 64, 64, atlas);
checkTexture('car_civil_parts.png', 64, 16);

const add = (a, b) => a.map((n, i) => n + b[i]);
const sub = (a, b) => a.map((n, i) => n - b[i]);
const mul = (a, s) => a.map(n => n * s);
const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = a => mul(a, 1 / Math.hypot(...a));
const round = n => Math.round(n * 1000) / 1000 || 0;
const mesh = () => ({ positions: [], uvs: [] });
const normal = ([a, b, c]) => cross(sub(b, a), sub(c, a));

function uv(patch, u, v) {
  const [x0, y0, x1, y1] = patches[patch];
  return [(x0 + u * (x1 - x0) + .5) / 64, 1 - (y0 + v * (y1 - y0) + .5) / 64];
}

function prism(mesh, left, right, profile, sides, caps) {
  const center = [(left + right) / 2,
    ...profile.reduce((sum, point) => add(sum, mul(point, 1 / profile.length)), [0, 0])];
  function quad(points, uvs) {
    for (const indices of [[0, 1, 2], [0, 2, 3]]) {
      const vertices = indices.map(i => points[i].map(round));
      const n = normal(vertices);
      assert(Math.hypot(...n) > 0);
      if (dot(n, sub(vertices[0], center)) < 0) [indices[1], indices[2]] = [indices[2], indices[1]];
      assert(dot(normal(indices.map(i => points[i].map(round))), sub(vertices[0], center)) > 0);
      for (const i of indices) {
        mesh.positions.push(...points[i].map(round));
        mesh.uvs.push(...uvs[i]);
      }
    }
  }

  for (const [i, patch] of sides.entries()) {
    if (!patch) continue;
    const a = profile[i], b = profile[(i + 1) % profile.length];
    quad([[left, ...a], [right, ...a], [right, ...b], [left, ...b]],
      [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => uv(patch, u, v)));
  }
  if (caps) {
    const ys = profile.map(p => p[0]), zs = profile.map(p => p[1]);
    const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
    const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
    const uvs = profile.map(([y, z]) => uv(caps, (z - z0) / (z1 - z0), (y1 - y) / (y1 - y0)));
    for (const x of [left, right]) quad(profile.map(p => [x, ...p]), uvs);
  }
}

const parts = { unique1: mesh(), unique2: mesh(), unique3: mesh() };
const blade = ['front', 'top', 'back', 'bottom'];
prism(parts.unique1, -.55, .55, [[-.033, .072], [.017, .079], [.092, -.138], [.056, -.145]], blade, 'plate');
prism(parts.unique2, -.661, .661, [[.228, .040], [.263, .047], [.318, -.249], [.300, -.255]], blade, 'plate');
prism(parts.unique3, -.817, .817, [[.391, .024], [.449, .042], [.484, -.387], [.458, -.417]], blade);
for (const sign of [-1, 1]) {
  const pylon = ['back', null, 'back', null];
  prism(parts.unique2, .34 * sign - .031, .34 * sign + .031,
    [[-.035, .132], [.260, -.069], [.285, -.166], [-.035, .045]], pylon, 'stand');
  prism(parts.unique3, .39 * sign - .044, .39 * sign + .044,
    [[-.035, .147], [.418, -.113], [.441, -.259], [-.035, .047]], pylon, 'stand');
  const cap = [[.353, .074], [.489, .050], [.521, -.405], [.417, -.465]];
  prism(parts.unique3, .829 * sign - .016, .829 * sign + .016, cap,
    ['front', 'front', 'back', 'back'], 'plate');
}

const rows = (values, stride) => Array.from({ length: values.length / stride }, (_, i) =>
  `      ${values.slice(i * stride, (i + 1) * stride).join(', ')}`).join(',\n');
const jsonParts = Object.entries(parts).map(([name, part]) => `  "${name}": {\n` +
  `    "positions": [\n${rows(part.positions, 9)}\n    ],\n    "uvs": [\n${rows(part.uvs, 6)}\n    ]\n  }`);
writeFileSync('civic_parts.json', `{\n${jsonParts.join(',\n')}\n}\n`);
assert.deepEqual(JSON.parse(readFileSync('civic_parts.json', 'utf8')), parts);
for (const [name, { positions, uvs }] of Object.entries(parts)) {
  assert.equal(positions.length % 9, 0);
  assert(positions.length / 9 <= 50);
  assert.equal(positions.length * 2, uvs.length * 3);
  assert(positions.every(n => Number.isFinite(n) && n === round(n)));
  assert(uvs.every(n => n >= 0 && n <= 1));
  console.log(`${name}: ${positions.length / 9} triangles`);
}
const axis = (part, axis) => part.positions.filter((_, i) => i % 3 === axis);
assert.equal(Math.max(...axis(parts.unique3, 0)) - Math.min(...axis(parts.unique3, 0)),
  Math.max(...axis(car.body, 0)) - Math.min(...axis(car.body, 0)));
assert.equal(round(Math.max(...axis(parts.unique3, 1)) + car.mounts.rearWing[1] - car.mounts.roof[1]), .5);

function triangles(part, pixels, size, offset = [0, 0, 0], mirror = false) {
  const { positions, uvs } = part;
  return Array.from({ length: positions.length / 9 }, (_, face) => {
    const points = (mirror ? [0, 2, 1] : [0, 1, 2]).map(i => {
      const p = positions.slice(face * 9 + i * 3, face * 9 + i * 3 + 3);
      if (mirror) p[0] = -p[0];
      return add(p, offset);
    });
    const uv = (mirror ? [0, 2, 1] : [0, 1, 2]).map(i => uvs.slice(face * 6 + i * 2, face * 6 + i * 2 + 2));
    return { points, uv, pixels, size };
  });
}

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const light = unit([-.42, .86, -.30]);
const edge = ([ax, ay], [bx, by], x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
const clamp = (n, max) => Math.max(0, Math.min(max, n));

function render(scene, width, height, eye, target, scale, parked = false) {
  const pixels = Buffer.alloc(width * height * 3);
  const depth = new Float64Array(width * height).fill(Infinity);
  const forward = unit(sub(target, eye));
  const right = unit(cross(forward, [0, 1, 0])), up = cross(right, forward);
  function project(point) {
    const d = sub(point, eye);
    return [Math.round(width / 2 + scale * dot(right, d)), Math.round(height / 2 - scale * dot(up, d)),
      dot(forward, d)];
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let tone = 140 + 22 * y / height - 10 * ((x / width - .5) * 2) ** 2;
      if (parked) {
        const ray = add(eye, add(mul(right, (x - width / 2) / scale), mul(up, (height / 2 - y) / scale)));
        const [gx, , gz] = add(ray, mul(forward, -ray[1] / forward[1]));
        tone -= 39 * Math.exp(-((gx / 1.08) ** 4 + (gz / 2.02) ** 4));
      }
      pixels.set([tone - 4, tone, tone + 5], (y * width + x) * 3);
    }
  }
  for (const tri of scene) {
    const n = unit(normal(tri.points));
    if (dot(n, forward) >= 0) continue;
    const [p, q, r] = tri.points.map(project);
    const area = edge(p, q, ...r);
    if (!area) continue;
    const brightness = .72 + .30 * Math.max(0, dot(n, light));
    const xMax = Math.min(width - 1, Math.max(p[0], q[0], r[0]));
    const yMax = Math.min(height - 1, Math.max(p[1], q[1], r[1]));
    for (let y = Math.max(0, Math.min(p[1], q[1], r[1])); y <= yMax; y++) {
      for (let x = Math.max(0, Math.min(p[0], q[0], r[0])); x <= xMax; x++) {
        const a = edge(q, r, x + .5, y + .5) / area, b = edge(r, p, x + .5, y + .5) / area;
        const c = 1 - a - b;
        if (Math.min(a, b, c) < -1e-8) continue;
        const z = a * p[2] + b * q[2] + c * r[2], i = y * width + x;
        if (z >= depth[i]) continue;
        depth[i] = z;
        const [u, v] = add(add(mul(tri.uv[0], a), mul(tri.uv[1], b)), mul(tri.uv[2], c));
        const tx = clamp(Math.floor(u * tri.size), tri.size - 1);
        const ty = clamp(Math.floor((1 - v) * tri.size), tri.size - 1);
        const source = (ty * tri.size + tx) * 3;
        const dither = (bayer[(y % 4) * 4 + x % 4] + .5) / 16;
        for (let k = 0; k < 3; k++) {
          const level = clamp(Math.floor(tri.pixels[source + k] * brightness * 31 / 255 + dither), 31);
          pixels[i * 3 + k] = Math.round(level * 255 / 31);
        }
      }
    }
  }
  return pixels;
}

const sheetWidth = 1568, sheetHeight = 1040;
const preview = Buffer.alloc(sheetWidth * sheetHeight * 3, 119);
function place(pixels, width, height, x, y) {
  assert.equal(pixels.length, width * height * 3);
  assert(x >= 0 && x + width <= sheetWidth && y >= 0 && y + height <= sheetHeight);
  for (let row = 0; row < height; row++) {
    pixels.copy(preview, ((y + row) * sheetWidth + x) * 3, row * width * 3, (row + 1) * width * 3);
  }
}

for (const [i, part] of Object.values(parts).entries()) {
  const livery = liveries[i];
  const installed = [...triangles(car.body, livery, 128),
    ...car.wheels.flatMap(center => triangles(car.wheel, livery, 128, center, center[0] < 0)),
    ...triangles(part, atlas, 64, car.mounts.rearWing)];
  const eye = [-5.1, 2.78, -3.3], target = [0, .80, 0];
  place(render(installed, 512, 240, eye, target, 88, true), 512, 240, 8 + i * 520, 8);

  const name = `car_civil_livery_l${[1, 3, 5][i]}_x4.png`;
  place(readPixels(name, 512, 512), 512, 512, 8 + i * 520, 256);
  const partTarget = [0, [.029, .146, .239][i], [-.03, -.063, -.16][i]];
  const partEye = add(partTarget, [-2.15, 2.45, -3.45]);
  place(render(triangles(part, atlas, 64), 424, 256, partEye, partTarget, 200), 424, 256, 8 + i * 432, 776);
}
place(magick(['car_civil_parts.png', '-scale', '400%', '-depth', '8', 'rgb:-']), 256, 256, 1304, 776);
save('preview.png', sheetWidth, sheetHeight, preview);
