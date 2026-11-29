import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const facePath = new URL('gauge_golf.png', import.meta.url);
const previewPath = new URL('gauge_golf_x4.png', import.meta.url);
const checkPath = new URL('check_golf.png', import.meta.url);
const jsonPath = new URL('gauge_golf.json', import.meta.url);
const needle = '#efbe7f';
const hub = '#51463d';
const config = {
  id: 'golf',
  size: [160, 64],
  dials: [
    {
      value: 'kmh', pivot: [38, 32], length: 23, tail: 4, width: 2, needle, hub,
      from: { value: 0, angle: -156 }, to: { value: 260, angle: 135 },
    },
    {
      value: 'rpm', pivot: [121, 32], length: 23, tail: 4, width: 2, needle, hub,
      from: { value: 0, angle: -122 }, to: { value: 8000, angle: 120 }, redline: 6800,
    },
  ],
  readout: { rect: [69, 50, 22, 8], ink: '#242e26' },
};

const outline = '#07080a';
const plastic = '#25272b';
const plasticLight = '#34373c';
const well = '#191b1e';
const rim = '#292b2e';
const dialBlack = '#141619';
const ink = '#e2dfd2';
const muted = '#aaa99f';
const legend = '#54565a';
const reserve = '#d85539';
const redLead = '#963e30';
const redBand = '#ce5135';
const lcd = '#8e9b74';
const digits = [
  '111101101101111', '010110010010111', '111001111100111', '111001111001111',
  '101101111001001', '111100111001111', '111100111101111', '111001001001001',
  '111101111101111', '111101111001111',
];

class Bitmap {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = Buffer.alloc(width * height * 4);
  }

  set(x, y, color) {
    assert(x >= 0 && x < this.width && y >= 0 && y < this.height);
    this.data.writeUInt32BE(Number.parseInt(color.slice(1) + 'ff', 16), 4 * (y * this.width + x));
  }

  box(x, y, width, height, color) {
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) this.set(col, row, color);
    }
  }

  line([x, y], [endX, endY], color) {
    const points = [];
    const dx = Math.abs(endX - x);
    const dy = -Math.abs(endY - y);
    const stepX = Math.sign(endX - x);
    const stepY = Math.sign(endY - y);
    let error = dx + dy;
    while (true) {
      this.set(x, y, color);
      points.push([x, y]);
      if (x === endX && y === endY) return points;
      const twice = 2 * error;
      if (twice >= dy) { error += dy; x += stepX; }
      if (twice <= dx) { error += dx; y += stepY; }
    }
  }

  disc([x, y], radius, color) {
    for (let row = Math.ceil(y - radius); row <= y + radius; row++) {
      const span = Math.sqrt(radius ** 2 - (row - y) ** 2);
      this.box(Math.ceil(x - span), row, Math.floor(x + span) - Math.ceil(x - span) + 1, 1, color);
    }
  }

  print(value, x, y, color) {
    for (const char of String(value)) {
      if (char !== ' ') {
        for (let i = 0; i < 15; i++) {
          if (digits[Number(char)][i] === '1') this.set(x + i % 3, y + Math.floor(i / 3), color);
        }
      }
      x += 4;
    }
  }

  pixel(x, y) {
    return this.data.readUInt32BE(4 * (y * this.width + x));
  }

  save(path, scale = 1) {
    execFileSync('magick', [
      '-size', `${this.width}x${this.height}`, '-depth', '8', 'rgba:-',
      '-scale', `${scale * 100}%`, '-strip', 'PNG32:' + path.pathname,
    ], { input: this.data });
  }
}

function angleFor({ from, to }, value) {
  return from.angle + (value - from.value) * (to.angle - from.angle) / (to.value - from.value);
}

function at([x, y], angle, radius) {
  const radians = angle * Math.PI / 180;
  return [Math.round(x + radius * Math.sin(radians)), Math.round(y - radius * Math.cos(radians))];
}

const textWidth = value => String(value).length * 4 - 1;
const face = new Bitmap(...config.size);
const [width, height] = config.size;
const [speed, tach] = config.dials;

for (let y = 0; y < height; y++) {
  const inset = y === 0 ? 5 : y === 1 ? 2 : y < 10 ? 0 : 1 + Math.floor((y - 10) / 10);
  const left = inset + (y >= 62 ? (y - 61) * 2 : 0);
  face.box(left, y, width - 2 * left, 1, outline);
  if (y > 0 && y < 63) {
    face.box(left + 1, y, width - 2 * left - 2, 1, y < 4 ? plasticLight : plastic);
  }
  if (y >= 5 && y <= 59) face.box(left + 4, y, width - 2 * left - 8, 1, well);
  if (y >= 5 && y <= 59) face.set(left + 2, y, y < 33 ? plasticLight : plastic);
}
face.box(9, 4, 142, 1, outline);
face.box(10, 60, 140, 1, outline);
face.box(12, 61, 136, 1, plasticLight);

face.box(66, 6, 28, 54, outline);
face.box(67, 7, 26, 52, well);

for (const { pivot } of config.dials) {
  face.disc(pivot, 28.5, outline);
  face.disc(pivot, 27.5, rim);
  face.disc(pivot, 26.5, dialBlack);
}

function label(text, [x, y]) {
  face.print(text, x - Math.floor(textWidth(text) / 2), y - 2, ink);
}

const ticks = new Map();
function tick(dial, value, innerRadius, color, outerRadius = 27) {
  const angle = angleFor(dial, value);
  const points = face.line(at(dial.pivot, angle, innerRadius), at(dial.pivot, angle, outerRadius), color);
  ticks.set(`${dial.value}:${value}`, { points, color });
}

tick(speed, 0, 24.5, muted);
for (let value = 20; value <= 260; value += 10) {
  const major = value % 20 === 0;
  if (value === 50) {
    tick(speed, value, 24, reserve);
    const [x, y] = at(speed.pivot, angleFor(speed, value), 26);
    face.box(x - 1, y, 3, 2, reserve);
  } else {
    tick(speed, value, major ? 24 : 26, major ? ink : muted);
  }
}
// Inset wide glyph groups so they clear the tick ring.
for (const [value, x, y] of [[20, 26, 46], [60, 20, 32], [100, 26, 19], [140, 38, 12],
  [180, 50, 19], [220, 54, 32], [260, 51, 45]]) label(value, [x, y]);

const [tachX, tachY] = tach.pivot;
for (let y = tachY - 27; y <= tachY + 27; y++) {
  for (let x = tachX; x <= tachX + 27; x++) {
    const radius = Math.hypot(x - tachX, y - tachY);
    const angle = Math.atan2(x - tachX, tachY - y) * 180 / Math.PI;
    if (radius >= 23.5 && radius <= 27 && angle >= angleFor(tach, tach.redline) && angle <= tach.to.angle) {
      face.set(x, y, angle < angleFor(tach, 7200) ? redLead : redBand);
    }
  }
}
for (let value = 0; value <= 8000; value += 200) {
  const major = value % 1000 === 0;
  if (value === tach.redline) tick(tach, value, 24, redLead);
  else tick(tach, value, major ? 24 : 26, major ? ink : muted);
  if (major && value > 0) label(value / 1000, at(tach.pivot, angleFor(tach, value), 20));
}

// The odometer rollers sit on either side of the speedometer spindle.
for (const [x, y, reading] of [[26, 23, '086412'], [29, 37, '0328']]) {
  face.box(x, y, textWidth(reading) + 2, 7, outline);
  face.print(reading, x + 1, y + 1, muted);
}
face.box(42, 38, 3, 5, '#c6b89f');
face.print(8, 42, 38, '#79372f');
face.box(36, 47, 5, 1, legend);
face.box(118, 23, 7, 1, legend);
face.disc([38, 53], 1, outline);
for (const { pivot: [x, y] } of config.dials) {
  face.disc([x, y], 2, outline);
  face.set(x, y - 1, plasticLight);
  face.set(x - 10, y, outline);
  face.set(x + 10, y, outline);
}
face.set(...at(speed.pivot, speed.from.angle, 21), outline);
face.set(...at(tach.pivot, tach.from.angle, 21), outline);

// Coolant at the top of the center stack. Fuel is set into the right dial.
face.box(68, 8, 24, 15, outline);
face.box(69, 9, 22, 13, dialBlack);
const coolant = [79, 20];
for (const [angle, start, end] of [[-60, 8, 11], [-48, 8, 11], [0, 9, 10], [56, 8, 11]]) {
  face.line(at(coolant, angle, start), at(coolant, angle, end), muted);
}
face.set(82, 13, '#5e2526');
face.line(coolant, at(coolant, 0, 7), needle);
face.set(...coolant, hub);

const fuel = [121, 46];
for (let y = 45; y <= 57; y++) {
  const halfWidth = Math.min(11, 6 + Math.floor((y - 45) / 2));
  face.box(fuel[0] - halfWidth, y, 2 * halfWidth + 1, 1, outline);
  if (y > 45 && y < 57) face.box(fuel[0] - halfWidth + 1, y, 2 * halfWidth - 1, 1, well);
}
face.box(119, 42, 4, 1, legend);
for (const [angle, color] of [[223, reserve], [211, muted], [180, muted], [154, muted], [137, muted]]) {
  face.line(at(fuel, angle, 8), at(fuel, angle, 11), color);
}
face.line(fuel, at(fuel, 154, 7), needle);
face.set(...fuel, hub);

face.box(68, 26, 24, 13, outline);
face.box(69, 27, 22, 11, dialBlack);
const lamps = ['#2d533e', '#5e2526', '#34363a', '#5e2526', '#303951'];
for (const [index, color] of lamps.entries()) {
  const x = 72 + index * 4;
  face.box(x - 1, 28, 2, 1, legend);
  for (const y of [32, 36]) {
    face.box(x - 1, y - 1, 3, 3, outline);
    face.set(x, y, y === 32 ? color : plasticLight);
  }
}
face.box(71, 42, 18, 2, dialBlack);
const [lcdX, lcdY, lcdW, lcdH] = config.readout.rect;
face.box(lcdX - 1, lcdY - 2, lcdW + 2, lcdH + 3, outline);
face.box(lcdX, lcdY - 1, lcdW, 1, '#667355');
face.box(lcdX, lcdY, lcdW, lcdH, lcd);

face.save(facePath);
face.save(previewPath, 4);
writeFileSync(jsonPath, JSON.stringify(config, null, 2) + '\n');
const calibration = JSON.parse(readFileSync(jsonPath, 'utf8'));
const samples = [[0, 0], [100, 3000], [140, 4000], [260, calibration.dials[1].redline]];
const gutter = 4;
const check = new Bitmap(width * 2 + gutter, height * 2 + gutter);

function drawNeedle(bitmap, dial, value) {
  const angle = angleFor(dial, value);
  const start = at(dial.pivot, angle, -dial.tail);
  const end = at(dial.pivot, angle, dial.length);
  bitmap.line(start, end, dial.needle);
  if (dial.width === 2) {
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const sideways = ([x, y]) => Math.abs(dx) < Math.abs(dy) ? [x - Math.sign(dy), y] : [x, y + Math.sign(dx)];
    bitmap.line(sideways(start), sideways(end), dial.needle);
  }
  bitmap.disc(dial.pivot, 2, dial.hub);
  return end;
}

function checkTip(dial, value, [x, y]) {
  const [cx, cy] = dial.pivot;
  const dx = x - cx;
  const dy = y - cy;
  const length = Math.hypot(dx, dy);
  const { points, color } = ticks.get(`${dial.value}:${value}`);
  const expectedPixel = Number.parseInt(color.slice(1) + 'ff', 16);
  const [tickX, tickY] = points[0];
  assert.equal(face.pixel(tickX, tickY), expectedPixel, `${dial.value} ${value} tick ink`);
  const miss = Math.abs(dx * (tickY - cy) - dy * (tickX - cx)) / length;
  const gap = Math.hypot(tickX - x, tickY - y);
  assert(miss <= 1 && gap >= 1 && gap <= 2, `${dial.value} ${value}: miss ${miss}, gap ${gap}`);
  return miss;
}

const errors = [];
for (const [index, values] of samples.entries()) {
  const panel = new Bitmap(width, height);
  face.data.copy(panel.data);
  for (const [dialIndex, dial] of calibration.dials.entries()) {
    const value = values[dialIndex];
    errors.push(checkTip(dial, value, drawNeedle(panel, dial, value)));
    for (const [x, y] of ticks.get(`${dial.value}:${value}`).points) {
      assert.equal(panel.pixel(x, y), face.pixel(x, y), `${dial.value} ${value} needle clears tick`);
    }
  }
  const { rect: [x, y, w, h], ink: readoutInk } = calibration.readout;
  const readout = '3 127';
  assert(w >= 21 && h >= 7 && textWidth(readout) <= w && h >= 5);
  const background = Number.parseInt(lcd.slice(1) + 'ff', 16);
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) assert.equal(face.pixel(col, row), background);
  }
  panel.print(readout, x + Math.floor((w - textWidth(readout)) / 2), y + Math.floor((h - 5) / 2), readoutInk);
  const offsetX = index % 2 * (width + gutter);
  const offsetY = Math.floor(index / 2) * (height + gutter);
  for (let row = 0; row < height; row++) {
    panel.data.copy(check.data, 4 * ((offsetY + row) * check.width + offsetX), row * width * 4, (row + 1) * width * 4);
  }
}
check.save(checkPath, 4);
assert(checkTip(tach, 8000, at(tach.pivot, tach.to.angle, tach.length)) <= 1);

const png = execFileSync('magick', [facePath.pathname, '-depth', '8', 'rgba:-']);
assert.deepEqual(png, face.data);
const colors = new Set();
const alpha = new Set();
for (let i = 0; i < png.length; i += 4) {
  colors.add(png.readUInt32BE(i));
  alpha.add(png[i + 3]);
}
assert(colors.size <= 32);
assert.deepEqual([...alpha].sort((a, b) => a - b), [0, 255]);
console.log(`${width} x ${height}, ${colors.size - 1} opaque colors + transparency. Needle misses: ${errors.map(v => v.toFixed(2)).join(', ')} px.`);
