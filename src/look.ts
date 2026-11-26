import * as THREE from 'three'
import { ps1Material, rng, shared } from './ps1'
import type { Country, LookKey } from './stage/road'

// Country look (D84, toolbox/graphics-plan.md): its textures from public/textures/, a vertex-coloured
// sky dome, a ring of distant hills in haze so the world never visibly ends, and the fog and light.
// Countries without a look keep the placeholder textures and these defaults.

export type LookMaps = Partial<Record<LookKey, THREE.Texture>>

const DEFAULT = {
  sky: { zenith: [0.3, 0.48, 0.78], horizon: [0.68, 0.78, 0.88], hills: [0.46, 0.56, 0.5] },
  light: { dir: [0.5, 0.8, 0.3], color: [0.72, 0.7, 0.62], ambient: [0.45, 0.48, 0.55] },
}
const RING = { radius: 205, segments: 64, base: -45 } // m; the ring follows the camera like the dome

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

  // Sets fog, light and sky for a country and returns the clear colour.
  apply(country: Country): THREE.Color {
    const sky = { ...DEFAULT.sky, ...country.look?.sky }, light = { ...DEFAULT.light, ...country.look?.light }
    const horizon = new THREE.Color(...sky.horizon), zenith = new THREE.Color(...sky.zenith)
    shared.uFogColor.value.copy(horizon)
    shared.uLightDir.value.set(...(light.dir as [number, number, number])).normalize()
    shared.uLightColor.value.setRGB(...(light.color as [number, number, number]))
    shared.uAmbient.value.setRGB(...(light.ambient as [number, number, number]))
    const pos = this.dome.attributes.position, col = this.dome.attributes.color
    for (let i = 0; i < pos.count; i++) {
      const c = horizon.clone().lerp(zenith, Math.sqrt(Math.max(0, pos.getY(i) / 200)))
      col.setXYZ(i, c.r, c.g, c.b)
    }
    col.needsUpdate = true
    // Hill silhouettes: a jagged band, hazier towards its foot, its outline seeded per country.
    const r = rng([...country.id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7))
    const top = new THREE.Color(...sky.hills).lerp(horizon, 0.45), foot = horizon.clone().lerp(top, 0.3)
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
