import * as THREE from 'three'
import { ps1Material } from './ps1'
import type { MeshData } from './car'

// Codex meshes besides the cars (D94): road hazards and upgrade parts, imported by
// toolbox/import-models.mjs into public/data/models.json with their atlases in public/textures/.
// Until a mesh exists the game uses a plain stand-in box, so nothing waits on the art.

type Set = { atlas: string; meshes: Record<string, MeshData> }
export type Models = { hazards?: Set; parts?: Set; cars?: Record<string, Set> }

let models: Models = {}
const materials = new Map<string, THREE.Material>()
const geometries = new Map<string, THREE.BufferGeometry>()

export async function loadModels() {
  try {
    const r = await fetch('data/models.json')
    if (r.ok) models = await r.json()
  } catch {
    models = {}
  }
  const loader = new THREE.TextureLoader()
  const sets = [models.hazards, models.parts, ...Object.values(models.cars ?? {})].filter(Boolean) as Set[]
  await Promise.all(
    sets.map(async (s) => {
      const t = await loader.loadAsync(`textures/${s.atlas}`)
      t.magFilter = t.minFilter = THREE.NearestFilter
      t.generateMipmaps = false
      materials.set(s.atlas, ps1Material({ map: t }))
    }),
  )
}

function mesh(set: Set | undefined, name: string, fallback: [number, number, number, number]): THREE.Mesh {
  const data = set?.meshes[name]
  if (!set || !data) {
    const [w, h, d, color] = fallback
    const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0)
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(0).flatMap(() => new THREE.Color(color).toArray()), 3))
    return new THREE.Mesh(g, ps1Material({ vertexColors: true }))
  }
  const key = `${set.atlas}:${name}`
  let g = geometries.get(key)
  if (!g) {
    g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2))
    g.computeVertexNormals()
    geometries.set(key, g)
  }
  return new THREE.Mesh(g, materials.get(set.atlas))
}

const STAND_IN: Record<string, [number, number, number, number]> = {
  boar: [0.6, 0.8, 1.4, 0x3a2a1e], moose: [0.8, 2, 2.6, 0x4a3524], goat: [0.4, 0.8, 1.1, 0xe8e0d0], dog: [0.3, 0.55, 0.85, 0xc8a060],
  cow: [0.8, 1.4, 2.2, 0x8a5a3a], vespa: [0.6, 1.5, 1.7, 0x9fd0c0], log: [5, 0.6, 0.6, 0x5a4028], hay: [1.2, 1.4, 1.4, 0xd8b850],
}

export const hazardMesh = (name: string) => mesh(models.hazards, name, STAND_IN[name.replace(/[AB]$/, '')] ?? [1, 1, 1, 0xff00ff])
export const partMesh = (name: string) => (models.parts?.meshes[name] ? mesh(models.parts, name, [0, 0, 0, 0]) : null)
export const carPartMesh = (car: string, name: string) => (models.cars?.[car]?.meshes[name] ? mesh(models.cars[car], name, [0, 0, 0, 0]) : null)
