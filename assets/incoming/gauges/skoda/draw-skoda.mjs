import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const cluster = {
  id: 'skoda',
  size: [160, 64],
  dials: [
    {
      value: 'kmh', pivot: [50, 31], length: 22, tail: 3, width: 2,
      needle: '#ee532f', hub: '#36353a',
      from: { value: 18, angle: -138 }, to: { value: 200, angle: 135 },
    },
    {
      value: 'rpm', pivot: [111, 31], length: 21, tail: 3, width: 2,
      needle: '#ee532f', hub: '#36353a',
      from: { value: 0, angle: -135 }, to: { value: 7000, angle: 135 }, redline: 5500,
    },
  ],
  readout: { rect: [101, 44, 21, 7], ink: '#25302c' },
};

const [width, height] = cluster.size;
const [speed, rev] = cluster.dials;
const face = Buffer.alloc(width * height * 4);
const colours = new Map();
const outline = '#101216';
const rim = '#535960';
const panel = '#2c3036';
const recess = '#1c2026';
const silver = '#b8bdc3';
const silverEdge = '#9da4ad';
const white = '#faf8ef';
const ink = '#252c34';
const screw = '#747982';
const green = '#538876';
const red = '#a83838';
const lcd = '#9da79a';

const font = [
  '111101101101111', '010110010010111', '111001111100111', '111001111001111',
  '101101111001001', '111100111001111', '111100111101111', '111001001001001',
  '111101111101111', '111101111001111',
];

function pixel(x, y, colour, image = face) {
  assert(x >= 0 && x < width && y >= 0 && y < height);
  if (!colours.has(colour)) colours.set(colour, Buffer.from(`${colour.slice(1)}ff`, 'hex'));
  colours.get(colour).copy(image, (y * width + x) * 4);
}

function rect(x, y, w, h, colour) {
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) pixel(col, row, colour);
  }
}

function polygon(points, colour) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[j];
        const [bx, by] = points[i];
        if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) {
          inside = !inside;
        }
      }
      if (inside) pixel(x, y, colour);
    }
  }
}

function disc([cx, cy], radius, colour) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= radius * radius) pixel(cx + dx, cy + dy, colour);
    }
  }
}

function line([x, y], [tipX, tipY], colour, image = face) {
  const dx = Math.abs(tipX - x);
  const dy = -Math.abs(tipY - y);
  const sx = Math.sign(tipX - x);
  const sy = Math.sign(tipY - y);
  let error = dx + dy;
  while (true) {
    pixel(x, y, colour, image);
    if (x === tipX && y === tipY) break;
    const twice = 2 * error;
    if (twice >= dy) { error += dy; x += sx; }
    if (twice <= dx) { error += dx; y += sy; }
  }
}

function digits(text, x, y, colour, image = face) {
  for (const digit of text) {
    if (digit !== ' ') {
      for (const [i, bit] of Array.from(font[Number(digit)]).entries()) {
        if (bit === '1') pixel(x + i % 3, y + Math.floor(i / 3), colour, image);
      }
    }
    x += 4;
  }
}

function angle(dial, value) {
  return dial.from.angle + (value - dial.from.value) *
    (dial.to.angle - dial.from.angle) / (dial.to.value - dial.from.value);
}

function radial([x, y], degrees, r) {
  const radians = degrees * Math.PI / 180;
  return [Math.round(x + r * Math.sin(radians)), Math.round(y - r * Math.cos(radians))];
}

function tick(pivot, degrees, outer, length, colour = white) {
  const inner = radial(pivot, degrees, outer - length + 1);
  line(inner, radial(pivot, degrees, outer), colour);
  return inner;
}

function band(dial, inner, outer, start, end, colour) {
  const [cx, cy] = dial.pivot;
  for (let dy = -outer; dy <= outer; dy++) {
    for (let dx = -outer; dx <= outer; dx++) {
      const radius = Math.hypot(dx, dy);
      const degrees = Math.atan2(dx, -dy) * 180 / Math.PI;
      if (radius >= inner && radius <= outer && degrees >= angle(dial, start) && degrees <= angle(dial, end)) {
        pixel(cx + dx, cy + dy, colour);
      }
    }
  }
}

// The flat-topped hood and the lamp strip hold all four pods in one housing.
polygon([[0, 37], [2, 27], [7, 17], [13, 11], [21, 6], [33, 2], [47, 0], [113, 0],
  [127, 2], [139, 6], [147, 11], [153, 17], [158, 27], [160, 37], [160, 51],
  [157, 57], [152, 62], [146, 64], [14, 64], [8, 62], [3, 57], [0, 51]], outline);
polygon([[1, 37], [3, 27], [8, 18], [14, 12], [22, 7], [34, 3], [47, 1], [113, 1],
  [126, 3], [138, 7], [146, 12], [152, 18], [157, 27], [159, 37], [159, 50],
  [156, 57], [151, 61], [146, 63], [14, 63], [9, 61], [4, 57], [1, 50]], rim);
polygon([[2, 37], [4, 28], [9, 19], [15, 13], [23, 8], [35, 4], [48, 2], [112, 2],
  [125, 4], [137, 8], [145, 13], [151, 19], [156, 28], [158, 37], [158, 50],
  [155, 56], [150, 60], [144, 62], [16, 62], [10, 60], [5, 56], [2, 50]], recess);
polygon([[3, 39], [6, 31], [13, 23], [25, 16], [39, 10], [56, 7], [104, 7], [121, 10],
  [135, 16], [147, 23], [154, 31], [157, 39], [157, 50], [154, 55], [149, 59],
  [144, 61], [16, 61], [11, 59], [6, 55], [3, 50]], panel);
rect(79, 12, 6, 44, outline);
rect(80, 13, 4, 42, recess);
for (const [y, colour] of [[17, '#3c584e'], [24, '#394b60'], [43, '#60413e']]) rect(81, y, 2, 2, colour);
rect(25, 59, 110, 3, outline);
rect(26, 60, 108, 1, '#48434a');

for (const [dial, radius] of [[speed, 28], [rev, 26]]) {
  disc(dial.pivot, radius, outline);
  disc(dial.pivot, radius - 1, silver);
  band(dial, radius - 2, radius - 1, dial.from.value, dial.to.value, silverEdge);
  const [x, y] = dial.pivot;
  pixel(x - 9, y, screw);
  pixel(x + 9, y, screw);
  rect(x - 1, y - 1, 3, 3, screw);
  pixel(x, y, recess);
}

const speedTicks = new Map();
const revTicks = new Map();
speedTicks.set(speed.from.value, tick(speed.pivot, speed.from.angle, 24, 2, screw));
for (let value = 20; value <= 200; value += 10) {
  const major = value % 20 === 0;
  speedTicks.set(value, tick(speed.pivot, angle(speed, value), 27, major ? 4 : 2));
}
const speedLabels = [
  [20, 33, 42], [40, 29, 34], [60, 29, 23], [80, 33, 14], [100, 38, 9],
  [120, 52, 9], [140, 59, 14], [160, 63, 23], [180, 63, 34], [200, 59, 43],
];
for (const [value, x, y] of speedLabels) digits(String(value), x, y, ink);

band(rev, 22, 25, 2000, 3500, green);
band(rev, 22, 25, rev.redline, 7000, red);
for (let value = 0; value <= 7000; value += 500) {
  const major = value % 1000 === 0 || value === rev.redline;
  revTicks.set(value, tick(rev.pivot, angle(rev, value), 25, major ? 4 : 2));
}
const revLabels = [[0, 97, 38], [10, 91, 30], [20, 93, 19], [30, 101, 12],
  [40, 115, 12], [50, 122, 19], [60, 124, 30], [70, 123, 38]];
for (const [value, x, y] of revLabels) digits(String(value), x, y, ink);

// The transparent covers and six roller dividers reduce to two inset windows.
for (const [value, x, y] of [['229486', 38, 21], ['1110', 42, 39]]) {
  rect(x - 1, y - 1, value.length * 4 + 1, 7, outline);
  rect(x, y, value.length * 4 - 1, 5, recess);
  digits(value, x, y, '#bfc1bf');
}
rect(50, 53, 2, 2, outline);
pixel(50, 53, screw);

const [lcdX, lcdY, lcdW, lcdH] = cluster.readout.rect;
rect(lcdX - 1, lcdY - 1, lcdW + 2, lcdH + 2, outline);
rect(lcdX, lcdY, lcdW, lcdH, lcd);
pixel(136, 55, outline);
pixel(137, 55, screw);

// Each small gauge has the clipped upper and lower edges of the real face.
polygon([[8, 32], [18, 32], [22, 35], [25, 40], [25, 48], [22, 53],
  [17, 56], [8, 56], [4, 52], [3, 47], [4, 40]], outline);
polygon([[9, 33], [18, 33], [22, 37], [24, 41], [24, 48], [21, 53],
  [17, 55], [9, 55], [5, 51], [4, 47], [5, 41]], silver);
polygon([[142, 32], [152, 32], [156, 40], [157, 47], [156, 52], [152, 56],
  [143, 56], [138, 53], [135, 48], [135, 40], [138, 35]], outline);
polygon([[142, 33], [151, 33], [155, 41], [156, 47], [155, 51], [152, 55],
  [143, 55], [139, 53], [136, 48], [136, 41], [138, 37]], silver);

const coolant = [13, 44];
for (const degrees of [53, 76, 99, 122, 142]) tick(coolant, degrees, 10, 2);
line([20, 37], [22, 38], red);
pixel(21, 37, red);
digits('110', 8, 35, ink);
digits('70', 7, 49, ink);
line(coolant, radial(coolant, 99, 7), speed.needle);
disc(coolant, 1, speed.hub);

const fuel = [147, 44];
for (const degrees of [-138, -114, -90, -66, -42]) tick(fuel, degrees, 10, 2);
line([139, 51], [140, 52], red);
pixel(139, 52, red);
digits('1', 149, 35, ink);
digits('0', 150, 49, ink);
line(fuel, radial(fuel, -66, 7), speed.needle);
disc(fuel, 1, speed.hub);

const panels = [[speed.from.value, rev.from.value], [100, 3000], [120, 4000], [200, rev.redline]];
const gutter = 4;
const checkWidth = width * 2 + gutter;
const checkHeight = height * 2 + gutter;
const check = Buffer.alloc(checkWidth * checkHeight * 4);
let maxError = 0;

for (const [index, values] of panels.entries()) {
  const sample = Buffer.from(face);
  for (const [i, dial] of cluster.dials.entries()) {
    const value = values[i];
    const degrees = angle(dial, value);
    const tail = radial(dial.pivot, degrees, -dial.tail);
    const tip = radial(dial.pivot, degrees, dial.length);
    const [cx, cy] = dial.pivot;
    const [tx, ty] = [speedTicks, revTicks][i].get(value);
    const tickColour = dial === speed && value === speed.from.value ? screw : white;
    assert(face.readUInt32BE((ty * width + tx) * 4) === colours.get(tickColour).readUInt32BE());
    const [dx, dy] = [tip[0] - cx, tip[1] - cy];
    const [ox, oy] = Math.abs(dx) >= Math.abs(dy) ? [0, -Math.sign(dy) || 1] : [-Math.sign(dx) || 1, 0];
    const tips = [tip];
    line(tail, tip, dial.needle, sample);
    if (dial.width === 2) {
      const secondTip = [tip[0] + ox, tip[1] + oy];
      line([tail[0] + ox, tail[1] + oy], secondTip, dial.needle, sample);
      tips.push(secondTip);
    }
    for (const [px, py] of tips) {
      const [vx, vy] = [px - cx, py - cy];
      const radius = Math.hypot(vx, vy);
      const error = Math.abs(vx * (ty - cy) - vy * (tx - cx)) / radius;
      const gap = Math.round((vx * (tx - px) + vy * (ty - py)) / radius);
      maxError = Math.max(maxError, error);
      assert(error <= 1, `${dial.value} ${value} misses its tick by ${error}px`);
      assert(gap === 1 || gap === 2, `${dial.value} ${value} has a ${gap}px gap to its tick`);
    }
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 2; x++) {
        if (Math.abs(x) + Math.abs(y) < 4) pixel(cx + x, cy + y, dial.hub, sample);
      }
    }
  }
  if (index === 1) {
    const readout = '3 127';
    assert(readout.length * 4 - 1 <= lcdW && 5 <= lcdH);
    digits(readout, lcdX + 1, lcdY + 1, cluster.readout.ink, sample);
  }
  const left = index % 2 * (width + gutter);
  const top = Math.floor(index / 2) * (height + gutter);
  for (let y = 0; y < height; y++) {
    sample.copy(check, ((top + y) * checkWidth + left) * 4, y * width * 4, (y + 1) * width * 4);
  }
}

const palette = new Set();
for (let i = 0; i < face.length; i += 4) {
  assert(face[i + 3] === 0 || face[i + 3] === 255);
  palette.add(face.readUInt32BE(i));
}
assert(height === 64 && width <= 160 && palette.size <= 32);
for (let y = lcdY; y < lcdY + lcdH; y++) {
  for (let x = lcdX; x < lcdX + lcdW; x++) {
    assert(face.readUInt32BE((y * width + x) * 4) === colours.get(lcd).readUInt32BE());
  }
}

function writePng(image, w, h, name, scale = 1) {
  execFileSync('magick', ['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', '-sample', `${scale * 100}%`,
    '-strip', `PNG32:${name}`], { input: image });
}

writeFileSync('gauge_skoda.json', `${JSON.stringify(cluster, null, 2)}\n`);
writePng(face, width, height, 'gauge_skoda.png');
writePng(face, width, height, 'gauge_skoda_x4.png', 4);
writePng(check, checkWidth, checkHeight, 'check_skoda.png', 4);
console.log(`${width}×${height}, ${palette.size} RGBA colours, maximum tick alignment error ${maxError.toFixed(2)} px`);
