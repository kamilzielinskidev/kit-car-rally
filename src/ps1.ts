import * as THREE from 'three'

// PS1 look (design.md §13): vertex snapping, affine UVs, Gouraud light, per-vertex fog,
// 15-bit colour with 4x4 Bayer dither. The canvas itself is the low-res target (CSS scales it up, pixelated).

export const shared = {
  uRes: { value: new THREE.Vector2(320, 240) },
  uLightDir: { value: new THREE.Vector3(0.5, 0.8, 0.3).normalize() },
  uLightColor: { value: new THREE.Color(0.72, 0.7, 0.62) },
  uAmbient: { value: new THREE.Color(0.45, 0.48, 0.55) },
  uFogColor: { value: new THREE.Color(0.68, 0.78, 0.88) },
  uFog: { value: new THREE.Vector2(80, 240) },
  // How much of the PS1's affine texture warp to keep: 1 = full swim on big polygons near the camera,
  // 0 = perspective-correct. A little keeps the look without the swimming (D85).
  uAffine: { value: 0.25 },
  // Car headlights (graphics plan §5): the road and roadside ahead of the car are lit per vertex.
  uHeadPos: { value: new THREE.Vector3() },
  uHeadDir: { value: new THREE.Vector3(0, 0, 1) },
  uHeadOn: { value: 0 }, // 0 off, 1 full (night); half at dawn, dusk and in fog
  uHeadRange: { value: 55 }, // m
}

const vertexShader = /* glsl */ `
uniform vec2 uRes;
uniform vec3 uLightDir, uLightColor, uAmbient;
uniform vec2 uFog;
uniform vec3 uHeadPos, uHeadDir;
uniform float uHeadOn, uHeadRange;
varying vec3 vUvw;
varying vec2 vUv;
varying vec3 vColor;
varying float vFog;

#ifdef SPRITE
attribute vec2 corner; // view-space offset from the anchor (feet) in metres, so the card faces the camera
#endif

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
#ifdef SPRITE
  mv.xy += corner;
#endif
#ifdef UNLIT
  vColor = vec3(1.0);
  vFog = 0.0;
#else
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vColor = uAmbient + uLightColor * max(dot(n, uLightDir), 0.0);
  vFog = clamp((-mv.z - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
  if (uHeadOn > 0.0) {
    vec3 d = (modelMatrix * vec4(position, 1.0)).xyz - uHeadPos;
    float dist = length(d);
    float cone = smoothstep(0.82, 0.97, dot(d / max(dist, 0.001), uHeadDir));
    float lit = uHeadOn * cone * clamp(1.0 - dist / uHeadRange, 0.0, 1.0) * clamp(dist / 3.0, 0.0, 1.0);
    vColor += vec3(1.0, 0.95, 0.8) * lit * 1.4;
    vFog *= 1.0 - 0.6 * lit;
  }
#endif
#ifdef USE_COLOR
  vColor *= color;
#endif
  vec4 clip = projectionMatrix * mv;
  if (clip.w > 0.0) {
    vec2 grid = uRes * 0.5;
    clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
  }
  gl_Position = clip;
  // GLSL ES 3.00 has no noperspective: interpolate uv*w and w, divide per fragment.
  vUvw = vec3(uv * clip.w, clip.w);
  vUv = uv;
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D map;
uniform vec3 uFogColor;
uniform float uAffine;
varying vec3 vUvw;
varying vec2 vUv;
varying vec3 vColor;
varying float vFog;

float bayer4(vec2 p) {
  ivec2 q = ivec2(p) & 3;
  const float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  return (m[q.x + q.y * 4] + 0.5) / 16.0;
}

void main() {
  vec4 tex = vec4(1.0);
#ifdef HAS_MAP
  tex = texture2D(map, mix(vUv, vUvw.xy / vUvw.z, uAffine));
#endif
#ifndef BLEND
  if (tex.a < 0.5) discard;
#endif
  vec3 c = mix(tex.rgb * vColor, uFogColor, vFog);
  c = floor(clamp(c, 0.0, 1.0) * 31.0 + bayer4(gl_FragCoord.xy)) / 31.0;
#ifdef BLEND
  gl_FragColor = vec4(c, tex.a);
#else
  gl_FragColor = vec4(c, 1.0);
#endif
}
`

type Opts = { map?: THREE.Texture; vertexColors?: boolean; unlit?: boolean; blend?: boolean; side?: THREE.Side; sprite?: boolean }

export function ps1Material(o: Opts = {}): THREE.ShaderMaterial {
  const defines: Record<string, string> = {}
  if (o.map) defines.HAS_MAP = ''
  if (o.unlit) defines.UNLIT = ''
  if (o.blend) defines.BLEND = ''
  if (o.sprite) defines.SPRITE = ''
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, map: { value: o.map ?? null } },
    vertexShader,
    fragmentShader,
    defines,
    vertexColors: !!o.vertexColors,
    transparent: !!o.blend,
    depthWrite: !o.blend,
    side: o.side ?? THREE.FrontSide,
  })
}

export function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Placeholder textures until the Codex batches (D42). Row 0 is the bottom of the image (v = 0).
function texture(w: number, h: number, seed: number, px: (x: number, y: number, r: () => number) => number[]): THREE.DataTexture {
  const r = rng(seed)
  const data = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(px(x, y, r), (y * w + x) * 4)
  const t = new THREE.DataTexture(data, w, h)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
}

const vary = (base: number[], n: number) => base.map((c) => Math.max(0, Math.min(255, c + n)))

export const textures = {
  gravel: texture(64, 64, 1, (_x, _y, r) => {
    const k = r()
    const n = (r() - 0.5) * 36 + (k < 0.05 ? 45 : k < 0.1 ? -35 : 0)
    return [...vary([122, 100, 72], n), 255]
  }),
  tarmac: texture(64, 64, 5, (_x, _y, r) => [...vary([80, 80, 84], (r() - 0.5) * 22 + (r() < 0.04 ? 30 : 0)), 255]),
  // Packed snow with two darker wheel ruts (u spans the road width).
  snowRoad: texture(64, 64, 6, (x, _y, r) => {
    const rut = Math.abs(x - 25) < 2.5 || Math.abs(x - 39) < 2.5
    return [...vary(rut ? [158, 164, 176] : [200, 206, 216], (r() - 0.5) * 16), 255]
  }),
  snow: texture(64, 64, 7, (_x, _y, r) => [...vary([228, 233, 240], (r() - 0.5) * 14), 255]),
  dirt: texture(64, 64, 9, (_x, _y, r) => [...vary([176, 112, 62], (r() - 0.5) * 34 + (r() < 0.06 ? -30 : 0)), 255]),
  sand: texture(64, 64, 10, (_x, _y, r) => [...vary([198, 150, 96], (r() - 0.5) * 26), 255]),
  ice: texture(64, 64, 11, (x, y, r) => [...vary((x + y * 2) % 23 < 2 ? [236, 244, 252] : [168, 196, 220], (r() - 0.5) * 12), 255]),
  rock: texture(64, 64, 16, (x, y, r) => [...vary([118, 112, 104], (r() - 0.5) * 40 + ((x * 7 + y * 3) % 17 < 2 ? -30 : 0)), 255]),
  white: texture(1, 1, 17, () => [255, 255, 255, 255]),
  tape: texture(16, 4, 18, (x) => (x < 8 ? [220, 30, 30, 255] : [240, 240, 240, 255])),
  // Spectators until the drawn ones arrive: four 16 × 32 figures side by side (jacket, trousers, skin, hair).
  people: texture(64, 32, 19, (x, y) => {
    const v = x >> 4, cx = (x & 15) - 7.5, jacket = [[200, 40, 40], [40, 80, 180], [230, 190, 40], [40, 140, 70]][v], legs = [[40, 40, 60], [70, 60, 50], [30, 30, 30], [90, 90, 110]][v]
    if (y < 13 && Math.abs(cx + (y < 6 ? 0 : 0)) < 2.5 && (Math.abs(cx) > 0.5 || y > 1)) return [...legs, 255]
    if (y >= 13 && y < 25 && Math.abs(cx) < 4.5 - (y > 22 ? 1 : 0)) return [...jacket, 255]
    if (y >= 25 && y < 31 && Math.abs(cx) < 2.5) return y > 28 ? [70, 45, 25, 255] : [225, 180, 140, 255]
    return [0, 0, 0, 0]
  }),
  water: texture(64, 64, 15, (x, y, r) => [...vary((x * 3 + y * 5) % 29 < 3 ? [150, 190, 220] : [60, 110, 160], (r() - 0.5) * 14), 255]),
  metal: texture(16, 16, 12, (_x, y, r) => [...vary(y % 8 < 2 ? [120, 124, 130] : [172, 176, 182], (r() - 0.5) * 10), 255]),
  // Dry-stone wall: offset courses of blocks with darker joints.
  stone: texture(32, 32, 8, (x, y, r) => {
    const joint = y % 8 === 0 || (x + ((y >> 3) % 2) * 8) % 16 === 0
    return [...vary(joint ? [92, 86, 76] : [150, 138, 118], (r() - 0.5) * 24), 255]
  }),
  grass: texture(64, 64, 2, (_x, _y, r) => [...vary([72, 108, 48], (r() - 0.5) * 40 - (r() < 0.08 ? 25 : 0)), 255]),
  tree: texture(32, 64, 3, (x, y, r) => {
    const dx = Math.abs(x - 15.5)
    if (y < 10 && dx < 1.5) return [92, 64, 40, 255]
    const tier = 15 - ((y - 6) % 16)
    const half = ((64 - y) / 58) * 14 * (0.75 + tier / 40)
    if (y >= 6 && dx < half) return [...vary([34, 78, 44], (r() - 0.5) * 30 - (dx > half - 2 ? 12 : 0)), 255]
    return [0, 0, 0, 0]
  }),
  birch: texture(32, 64, 13, (x, y, r) => {
    const dx = Math.abs(x - 15.5)
    if (dx < 1.5 && y < 40) return r() < 0.2 ? [40, 40, 36, 255] : [226, 224, 214, 255]
    const half = Math.max(0, 12 - Math.abs(y - 44) * 0.6)
    if (y >= 22 && dx < half) return [...vary([108, 150, 64], (r() - 0.5) * 36), 255]
    return [0, 0, 0, 0]
  }),
  cactus: texture(32, 64, 14, (x, y, r) => {
    const col = vary([70, 128, 70], (r() - 0.5) * 24)
    if (Math.abs(x - 15.5) < 3.5 && y < 60) return [...col, 255]
    if ((Math.abs(x - 7) < 2.5 && y > 24 && y < 46) || (x > 7 && x < 13 && y > 24 && y < 29)) return [...col, 255]
    if ((Math.abs(x - 24) < 2.5 && y > 30 && y < 52) || (x > 18 && x < 24 && y > 30 && y < 35)) return [...col, 255]
    return [0, 0, 0, 0]
  }),
  shadow: texture(16, 16, 4, (x, y) => {
    const d = Math.hypot((x - 7.5) / 8, (y - 7.5) / 8)
    return [0, 0, 0, Math.max(0, 1 - d * d) * 150]
  }),
}
