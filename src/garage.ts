import * as THREE from 'three'
import { ps1Material, shared, textures } from './ps1'
import type { Car } from './car'
import type { Mode, World } from './world'
import type { Country } from './stage/road'

// Menu backdrop: the car on a turntable under a workshop light (design.md §12). After a purchase it
// spins round once, quickly (D48).

export class Garage implements Mode {
  private group = new THREE.Group()
  private angle = 0.6
  private spin = 0
  top = false // the car high and centred, over the car select's cards (D185); else right of a side panel

  constructor(
    private world: World,
    private car: Car,
  ) {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24).rotateX(-Math.PI / 2), ps1Material({ map: textures.tarmac }))
    floor.geometry.attributes.uv.array.forEach((_, i, a) => ((a as Float32Array)[i] *= 4))
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.7, 24).rotateX(-Math.PI / 2), ps1Material({ map: textures.metal }))
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 16).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ps1Material({ map: textures.grass }))
    ground.geometry.attributes.uv.array.forEach((_, i, a) => ((a as Float32Array)[i] *= 24))
    this.group.add(floor, ring, ground)
  }

  enter(country?: Country) {
    const w = this.world
    w.scene.add(this.group, this.car.mesh, this.car.shadow)
    w.renderer.setClearColor(w.sky.apply(country ?? ({ id: 'garage' } as Country), 'day', 'dry'))
    shared.uHeadOn.value = 0
    this.car.mesh.position.set(0, 0, 0)
    this.car.mesh.visible = true // a stage can end mid-blink (D119)
    this.car.shadow.position.set(0, 0.01, 0)
    this.top = false
    w.mode = this
  }

  leave() {
    this.world.scene.remove(this.group)
  }

  celebrate() {
    this.spin = Math.PI * 2
  }

  update(dt: number) {
    const turn = this.spin > 0 ? Math.min(this.spin, dt * 7) : dt * 0.35
    this.spin = Math.max(0, this.spin - turn)
    this.angle += turn
    this.car.mesh.rotation.set(0, this.angle, 0)
    this.car.shadow.rotation.set(0, this.angle, 0)
    const cam = this.world.camera
    // Frame the car slightly right of centre, so the menu panel on the left does not cover it.
    if (this.top) {
      cam.position.set(0, 1.4, 6.4)
      cam.lookAt(0, -1.2, 0)
    } else {
      cam.position.set(-2.4, 1.7, 6.2)
      cam.lookAt(-2.3, 0.5, 0)
    }
  }
}
