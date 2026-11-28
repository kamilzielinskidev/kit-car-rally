import * as THREE from 'three'
import type { Car, CarModel } from './car'
import type { CarSave } from './profile'
import { carPartMesh, partMesh } from './models'
import { ps1Material } from './ps1'

// Visible upgrades (D48, design.md §10): parts at levels 1, 3 and 5 of each line, escalating to comic;
// the unique line shows at levels 1–3. Generic parts are scaled to the car's width (made for 1.68 m).
// fitted lists the parts that can fly off at body-damage thresholds (D63), most comic first.

const liveries = new Map<string, THREE.Material>()

export async function loadLiveries(models: Record<string, CarModel>) {
  const loader = new THREE.TextureLoader()
  await Promise.all(
    Object.values(models).flatMap((m) =>
      (m.liveries ?? []).map(async (file) => {
        const tex = await loader.loadAsync(`textures/${file}`)
        tex.magFilter = tex.minFilter = THREE.NearestFilter
        tex.generateMipmaps = false
        liveries.set(file, ps1Material({ map: tex }))
      }),
    ),
  )
}

export function fitParts(car: Car, model: CarModel, up: CarSave['up']): THREE.Object3D[] {
  car.extras.clear()
  const fitted: THREE.Object3D[] = []
  const sx = car.halfWidth / 0.84
  const at = (mesh: THREE.Object3D | null, mount: number[] | undefined, scaleX = sx, mirror = false) => {
    if (!mesh || !mount) return null
    mesh.position.fromArray(mount)
    mesh.scale.x = mirror ? -scaleX : scaleX
    car.extras.add(mesh)
    return mesh
  }
  const m = model.mounts
  const lvl = (n: number, a: number, b: number, c: number) => (n >= 5 ? c : n >= 3 ? b : n >= 1 ? a : null)

  // Unique line (D48): Golf roof pod, Civic wing, AE86 pop-ups and drift wing, Škoda roof rack.
  const u = up.unique
  if (u) {
    if (car.spec.id === 'ae86') {
      fitted.push(...[at(carPartMesh('ae86', 'popups'), m.bonnet, 1), u >= 2 ? at(carPartMesh('ae86', u >= 3 ? 'wing3' : 'wing2'), m.rearWing, 1) : null].filter((x): x is THREE.Mesh => !!x))
    } else {
      const mount = car.spec.id === 'civic' ? m.rearWing : m.roof
      const p = at(carPartMesh(car.spec.id, `unique${u}`), mount, 1)
      if (p) fitted.push(p)
    }
  }
  const body = lvl(up.body, 1, 3, 5)
  if (body) {
    const top = at(partMesh(body >= 5 ? 'armour5' : body >= 3 ? 'cage3' : ''), m.roof)
    if (top) fitted.push(top)
    const bar = at(partMesh('bashbar1'), m.frontBumper)
    if (bar) fitted.push(bar)
  }
  const susp = lvl(up.suspension, 1, 3, 5)
  if (susp && susp >= 3)
    for (const k of [2, 3]) {
      const w = model.wheels[k], p = at(partMesh(susp >= 5 ? 'flap5' : 'flap3'), w, 1, w[0] > 0)
      if (p) fitted.push(p)
    }
  // The angle kit shows as today's tyre parts, the diff as the gearbox stickers and liveries (D160).
  const tyres = lvl(up.angle, 1, 3, 5)
  if (tyres && tyres >= 3)
    for (const w of model.wheels) {
      const p = at(partMesh('flare3'), w, 1, w[0] > 0)
      if (p) fitted.push(p)
    }
  const ex = lvl(up.engine, 1, 3, 5)
  if (ex) {
    const p = at(partMesh(`exhaust${ex}`), m.exhaust, 1)
    if (p) fitted.push(p)
  }
  const gear = lvl(up.diff, 1, 3, 5)
  const livery = gear ? model.liveries?.[gear === 1 ? 0 : gear === 3 ? 1 : 2] : undefined
  car.dress(susp ? 0.04 : 0, tyres === 5 ? 1.55 : tyres === 3 ? 1.3 : tyres === 1 ? 1.15 : 1, tyres === 5 ? 0.07 : tyres === 3 ? 0.03 : 0, livery ? liveries.get(livery) : undefined)
  return fitted
}
