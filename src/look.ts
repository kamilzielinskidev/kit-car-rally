import * as THREE from 'three'
import { ps1Material, rng, shared } from './ps1'
import type { Country, LookKey } from './stage/road'
import type { Weather } from './data'
import type { TimeOfDay } from './run'

// Country look (D84, toolbox/graphics-plan.md): its textures from public/textures/, a vertex-coloured
// sky dome, a ring of distant hills in haze so the world never visibly ends, and the fog and light.
// Countries without a look keep the placeholder textures and these defaults.

export type LookMaps = Partial<Record<LookKey, THREE.Texture>>

const DEFAULT = {
  sky: { zenith: [0.3, 0.48, 0.78], horizon: [0.68, 0.78, 0.88], hills: [0.46, 0.56, 0.5] },
  light: { dir: [0.5, 0.8, 0.3], color: [0.72, 0.7, 0.62], ambient: [0.45, 0.48, 0.55] },
}
const RING = { radius: 205, segments: 64, base: -45 } // m; the ring follows the camera like the dome

// Time of day and weather (design.md §5) tint the country's sky and light: [sky tint, sky mix, light,
// ambient]. Night is for heroic only (D65); the car's headlights do the rest there.
type C3 = [number, number, number]
const TOD: Record<TimeOfDay, { sky: C3; mix: number; light: C3; ambient: C3 }> = {
  day: { sky: [1, 1, 1], mix: 0, light: [1, 1, 1], ambient: [1, 1, 1] },
  dawn: { sky: [0.95, 0.62, 0.5], mix: 0.45, light: [1.15, 0.78, 0.58], ambient: [0.75, 0.72, 0.85] },
  dusk: { sky: [0.85, 0.45, 0.42], mix: 0.5, light: [1.1, 0.62, 0.42], ambient: [0.62, 0.55, 0.75] },
  night: { sky: [0.05, 0.07, 0.14], mix: 0.92, light: [0.18, 0.22, 0.38], ambient: [0.16, 0.18, 0.3] },
}
// Fog distances per weather, m (start, end).
export const FOG: Record<Weather, [number, number]> = { dry: [80, 240], damp: [70, 220], rain: [45, 170], fog: [12, 85], snow: [35, 150] }
const GREY: Partial<Record<Weather, number>> = { damp: 0.15, rain: 0.45, fog: 0.6, snow: 0.35 }

export async function loadMaps(country: Country): Promise<LookMaps> {
  const loader = new THREE.TextureLoader(), maps: LookMaps = {}
  await Promise.all(
    Object.entries(country.look?.textures ?? {}).map(async ([key, file]) => {
      const t = await loader.loadAsync(`textures/${file}`)
      t.magFilter = t.minFilter = THREE.NearestFilter
      t.generateMipmaps = false
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      maps[key as LookKey] = t
    }),
  )
  return maps
}

export class Sky {
  readonly group = new THREE.Group()
  private dome = new THREE.SphereGeometry(200, 12, 6)
  private ring = new THREE.BufferGeometry()

  constructor() {
    this.dome.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.dome.attributes.position.count * 3), 3))
    const domeMat = ps1Material({ unlit: true, vertexColors: true, side: THREE.BackSide })
    domeMat.depthWrite = false
    const dome = new THREE.Mesh(this.dome, domeMat)
    dome.renderOrder = -1
    const ring = new THREE.Mesh(this.ring, ps1Material({ unlit: true, vertexColors: true, side: THREE.DoubleSide }))
    for (const m of [dome, ring]) m.frustumCulled = false
    this.group.add(dome, ring)
  }

  // Sets fog, light and sky for a country, time of day and weather; returns the clear colour.
  apply(country: Country, tod: TimeOfDay = 'day', weather: Weather = 'dry'): THREE.Color {
    const sky = { ...DEFAULT.sky, ...country.look?.sky }, light = { ...DEFAULT.light, ...country.look?.light }
    const t = TOD[tod], grey = GREY[weather] ?? 0
    const tint = (c: number[], k = t.mix) => {
      const col = new THREE.Color(...(c as C3))
      col.lerp(new THREE.Color(...t.sky).multiply(new THREE.Color(1, 1, 1).lerp(col, 0.4)), k)
      const g = (col.r + col.g + col.b) / 3
      return col.lerp(new THREE.Color(g, g, g * 1.04), grey).multiplyScalar(1 - 0.25 * grey * (tod === 'night' ? 0 : 1))
    }
    const horizon = tint(sky.horizon), zenith = tint(sky.zenith, Math.min(1, t.mix * 1.1))
    shared.uFogColor.value.copy(horizon)
    shared.uFog.value.set(...FOG[weather])
    shared.uLightDir.value.set(...(light.dir as C3)).normalize()
    if (tod === 'dawn' || tod === 'dusk') shared.uLightDir.value.y *= 0.35 // low sun
    shared.uLightDir.value.normalize()
    shared.uLightColor.value.setRGB(...(light.color as C3)).multiply(new THREE.Color(...t.light)).multiplyScalar(1 - 0.4 * grey)
    shared.uAmbient.value.setRGB(...(light.ambient as C3)).multiply(new THREE.Color(...t.ambient))
    shared.uHeadOn.value = tod === 'night' ? 1 : tod === 'day' && weather !== 'fog' ? 0 : 0.5
    const pos = this.dome.attributes.position, col = this.dome.attributes.color
    for (let i = 0; i < pos.count; i++) {
      const c = horizon.clone().lerp(zenith, Math.sqrt(Math.max(0, pos.getY(i) / 200)))
      col.setXYZ(i, c.r, c.g, c.b)
    }
    col.needsUpdate = true
    // Hill silhouettes: a jagged band, hazier towards its foot, its outline seeded per country.
    const r = rng([...country.id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7))
    const top = tint(sky.hills).lerp(horizon, 0.45), foot = horizon.clone().lerp(top, 0.3)
    const waves = [0, 1, 2].map(() => ({ k: 2 + Math.floor(r() * 5), p: r() * 6.3, a: 6 + r() * 10 }))
    const p: number[] = [], c: number[] = [], index: number[] = []
    for (let s = 0; s <= RING.segments; s++) {
      const a = (s / RING.segments) * Math.PI * 2, x = Math.cos(a) * RING.radius, z = Math.sin(a) * RING.radius
      const h = 12 + waves.reduce((y, w) => y + w.a * Math.sin(a * w.k + w.p), 0)
      p.push(x, RING.base, z, x, Math.max(4, h), z)
      c.push(foot.r, foot.g, foot.b, top.r, top.g, top.b)
      if (s) index.push(2 * s - 2, 2 * s - 1, 2 * s, 2 * s - 1, 2 * s + 1, 2 * s)
    }
    this.ring.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    this.ring.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
    this.ring.setIndex(index)
    return horizon
  }
}
