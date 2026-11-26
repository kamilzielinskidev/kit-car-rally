import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));

const width = 320, height = 240;
const car = JSON.parse(readFileSync('golf.json'));
const read = name => JSON.parse(readFileSync(name));
const lift = (p, d) => p.map((n, i) => n + d[i]);
const scale = (p, k) => p.map(n => n * k);
const sub = (a, b) => lift(a, scale(b, -1));
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const unit = p => scale(p, 1 / Math.hypot(...p));
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const light = unit([-.36, .82, .44]);
const bayer = [0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5];

function magick(args, input) {
  const run = spawnSync('magick', args, { input, maxBuffer: 24 * 1024 * 1024 });
  assert.equal(run.status, 0, run.error?.message ?? run.stderr.toString());
  return run.stdout;
}
const base = magick(['car_wolf_livery.png','-depth','8','rgb:-']);

function faces(mesh, tex, size, move = p => p, reflected = false) {
  const result = [];
  for (let i = 0; i < mesh.positions.length / 9; i++) {
    const order = reflected ? [0, 2, 1] : [0, 1, 2];
    const pos = order.map(j => move(mesh.positions.slice(i * 9 + j * 3, i * 9 + j * 3 + 3)));
    const uv = order.map(j => mesh.uvs.slice(i * 6 + j * 2, i * 6 + j * 2 + 2));
    result.push({pos, uv, tex, size, normal: unit(cross(sub(pos[1], pos[0]), sub(pos[2], pos[0])))});
  }
  return result;
}
function assemble(texture, pod) {
  const all = [...faces(car.body, texture, 128)];
  for (const w of car.wheels) {
    const sign = Math.sign(w[0]);
    all.push(...faces(car.wheel, texture, 128, ([x, y, z]) => lift([x * sign, y, z], w), sign < 0));
  }
  if (pod) {
    const part = read('golf_parts.json')[pod];
    const atlas = magick(['car_wolf_parts.png','-depth','8','rgb:-']);
    all.push(...faces(part, atlas, 64, p => lift(p, car.mounts.roof)));
  }
  return all;
}

const cameras = [
  {name:'front-quarter', eye:[-6.5, 1.70, 7.8]},
  {name:'side', eye:[-9, .7, 0], ortho:true},
  {name:'rear-quarter', eye:[-6.5, 1.84, -7.8]},
  {name:'chase', eye:[0, 2.4, -6], aim:[0, 1, 3], fov:62},
];

function render(mesh, {eye, aim = [0,.7,0], ortho, fov}) {
  const forward = unit(sub(aim, eye));
  const right = unit(cross([0,1,0], forward));
  const up = cross(forward, right);
  function project(p) {
    const delta = sub(p, eye);
    const z = dot(delta, forward);
    const factor = ortho ? 1 : 1 / z;
    return [dot(delta, right) * factor, dot(delta, up) * factor, z];
  }

  let zoom = (height / 2) / Math.tan(fov * Math.PI / 360);
  let ox = width / 2, oy = height / 2;
  if (!fov) {
    let xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity;
    for (const {pos} of mesh) {
      for (const p of pos) {
        const [x,y] = project(p);
        xmin = Math.min(xmin,x); xmax = Math.max(xmax,x);
        ymin = Math.min(ymin,y); ymax = Math.max(ymax,y);
      }
    }
    zoom = Math.min(264 / (xmax - xmin), 170 / (ymax - ymin));
    ox -= (xmin + xmax) * .5 * zoom;
    oy += (ymin + ymax) * .5 * zoom;
  }

  const color = Buffer.alloc(width * height * 3);
  const depth = new Float64Array(width * height).fill(-Infinity);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nx = (x + .5 - ox) / zoom, ny = (oy - y - .5) / zoom;
      const across = lift(scale(right, nx), scale(up, ny));
      const start = ortho ? lift(eye, across) : eye;
      const ray = ortho ? forward : lift(forward, across);
      const ground = ray[1] < -.00001 ? lift(start, scale(ray, -start[1] / ray[1])) : null;
      let shadow = 0;
      if (ground) {
        const dist = (ground[0] / 1.02) ** 8 + (ground[2] / 1.95) ** 8;
        shadow = 25 * Math.exp(-dist);
        for (const [wx,,wz] of car.wheels)
          shadow += 12 * Math.exp(-(((ground[0] - wx) / .17) ** 2 + ((ground[2] - wz) / .25) ** 2));
      } else if (ortho && Math.abs(start[1]) < .18) {
        shadow = 23 * Math.exp(-((start[2] / 1.8) ** 8 + (start[1] / .085) ** 2));
      }
      const fade = .10 * y + 8 * (1 - ((x - 160) / 170) ** 2) + bayer[(y & 3) * 4 + (x & 3)] / 8;
      const at = (y * width + x) * 3;
      [31,38,43].forEach((c, k) => { color[at + k] = clamp(Math.round(c + fade - shadow), 0, 255); });
    }
  }

  const edge = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  for (const {pos, uv, tex, size, normal} of mesh) {
    if (dot(normal, ortho ? scale(forward, -1) : sub(eye, pos[0])) <= 0) continue;
    const points = pos.map(project).map(([x,y,z]) => [
      Math.round(ox + x * zoom), Math.round(oy - y * zoom), ortho ? -z : 1 / z,
    ]);
    const [a,b,c] = points;
    const area = edge(a,b,c[0],c[1]);
    if (!area) continue;
    const xmin = Math.max(0, Math.min(...points.map(p => p[0])));
    const xmax = Math.min(width - 1, Math.max(...points.map(p => p[0])));
    const ymin = Math.max(0, Math.min(...points.map(p => p[1])));
    const ymax = Math.min(height - 1, Math.max(...points.map(p => p[1])));
    const l = .73 + .34 * Math.max(0, dot(normal, light));
    for (let y = ymin; y <= ymax; y++) {
      for (let x = xmin; x <= xmax; x++) {
        const u = edge(b,c,x + .5,y + .5) / area;
        const v = edge(c,a,x + .5,y + .5) / area;
        const w = 1 - u - v;
        if (Math.min(u, v, w) < -1e-9) continue;
        const dst = y * width + x;
        const z = a[2] * u + b[2] * v + c[2] * w;
        if (z <= depth[dst]) continue;
        depth[dst] = z;
        const tx = clamp(Math.floor((uv[0][0] * u + uv[1][0] * v + uv[2][0] * w) * size),0,size - 1);
        const ty = clamp(Math.floor((1 - uv[0][1] * u - uv[1][1] * v - uv[2][1] * w) * size),0,size - 1);
        const offset = (ty * size + tx) * 3;
        const dither = (bayer[(y & 3) * 4 + (x & 3)] - 7.5) / 16;
        for (let k = 0; k < 3; k++) {
          color[dst * 3 + k] = clamp(Math.round(tex[offset + k] * l * 31 / 255 + dither),0,31) * 255 / 31;
        }
      }
    }
  }
  return color;
}

function panel(path, mesh, camera) {
  magick(['-size',width + 'x' + height,'-depth','8','rgb:-','-scale','200%','-strip','PNG24:' + path], render(mesh, camera));
}

const masks = {
  'front-quarter': [
    ['#19191a','polygon 127,183 161,184 163,200 127,199'],
    ['#171617','polygon 100,224 148,227 148,244 100,241'],
    ['#211719','polygon 371,207 388,206 388,211 371,214'],
  ],
  side: [
    ['#222026','polygon 198,231 223,231 223,235 198,236'],
  ],
  'rear-quarter': [
    ['#b70b1a','polygon 464,147 480,147 483,157 465,158'],
    ['#19191c','polygon 453,155 486,153 493,181 459,182'],
    ['#363438','polygon 458,158 482,157 488,177 462,179'],
    ['#c50d1b','polygon 468,187 483,187 483,206 468,206'],
    ['#a30c18','polygon 518,186 536,186 536,203 518,203'],
  ],
};
function photo(name, out) {
  const args = ['refs/' + name + '.jpg','-resize','600x400!','-stroke','none'];
  for (const [color, shape] of masks[name]) args.push('-fill',color,'-draw',shape);
  if (name === 'front-quarter') {
    args.push('-stroke','#282729');
    for (const y of [185,188,192,196,199]) args.push('-draw','line 127,' + y + ' 162,' + (y + 1));
  }
  magick([...args,'-resize','640x','-background','#1b232a','-gravity','center',
    '-extent','640x480','-strip','PNG24:' + out]);
}

const scratch = mkdtempSync('preview-temp-');
try {
  const mesh = assemble(base);
  const views = cameras.map(camera => {
    const out = join(scratch, camera.name + '.png');
    panel(out, mesh, camera);
    return out;
  });
  const frame = ['-background','#1b232a','-geometry','+4+4'];
  magick(['montage', ...views, ...frame,'-tile','2x2','PNG24:preview.png']);
  const comparison = [];
  for (let i = 0; i < 3; i++) {
    const out = join(scratch, cameras[i].name + '-photo.png');
    photo(cameras[i].name, out);
    comparison.push(views[i], out);
  }
  magick(['montage', ...comparison, ...frame,'-tile','2x3','PNG24:compare.png']);

  if (process.argv[2]) {
    const panels = [];
    for (const [i, l] of [1,3,5].entries()) {
      const art = magick(['car_wolf_livery_l' + l + '.png','-depth','8','rgb:-']);
      const upgraded = assemble(art, 'unique' + (i + 1));
      for (const j of [0,2]) {
        const out = join(scratch, 'upgrade-' + l + '-' + j + '.png');
        panel(out, upgraded, cameras[j]);
        panels.push(out);
      }
    }
    magick(['montage', ...panels, ...frame,'-tile','2x3','PNG24:' + process.argv[2]]);
  }
} finally {
  rmSync(scratch,{recursive:true});
}
