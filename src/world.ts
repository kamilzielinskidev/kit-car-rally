import * as THREE from 'three'
import { shared } from './ps1'
import { Sky } from './look'

// The 3D side shared by every screen: low-res renderer, camera, sky and the frame loop capped at the
// target rate (D8). Whatever is active (garage turntable or a stage session) gets update(dt) per frame.

THREE.ColorManagement.enabled = false // colours are used as written, as on the PS1

export const phone = matchMedia('(pointer: coarse)').matches
const target = phone ? 30 : 60

export type Mode = { update(dt: number, now: number): void }

export class World {
  readonly canvas = document.querySelector('canvas')!
  readonly renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' })
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.3, 250)
  readonly sky = new Sky()
  height = 240 // internal resolution (design.md §13); dropped to 180 when frames run long
  mode: Mode | null = null
  paused = false
  private lost = false
  private slow = 0
  private last = performance.now()
  private drawn = this.last
  private budget = 0
  onFrame?: (cpuMs: number, now: number) => void
  snap?: () => void // once, right after the next frame is drawn (the newspaper photo)

  constructor() {
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.setPixelRatio(1)
    this.scene.add(this.sky.group)
    addEventListener('resize', () => this.resize())
    this.resize()
    // Mobile browsers drop the WebGL context when the tab is backgrounded (step 8): keep it
    // restorable, stop drawing meanwhile; three.js re-uploads everything on restore.
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.lost = true
    })
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false
      this.resize()
    })
    requestAnimationFrame((t) => this.frame(t))
  }

  resize() {
    const w = Math.round((this.height * innerWidth) / innerHeight)
    this.renderer.setSize(w, this.height, false)
    shared.uRes.value.set(w, this.height)
    this.camera.aspect = w / this.height
    this.camera.updateProjectionMatrix()
  }

  private frame(now: number) {
    requestAnimationFrame((t) => this.frame(t))
    // Cap to the target rate on any display refresh (60/120/144 Hz).
    this.budget += now - this.last
    this.last = now
    if (this.budget < 1000 / target - 1) return
    this.budget = Math.min(this.budget - 1000 / target, 1000 / target)
    const dt = Math.min((now - this.drawn) / 1000, 0.1)
    this.drawn = now
    if (this.paused || this.lost || document.hidden) return
    const t0 = performance.now()
    this.mode?.update(dt, now)
    this.sky.group.position.copy(this.camera.position)
    this.renderer.render(this.scene, this.camera)
    this.snap?.()
    this.snap = undefined
    const cpu = performance.now() - t0
    // Resolution scaling (design.md §13, step 8): 240 → 180 px after 3 s of long frames.
    this.slow = cpu > 1000 / target - 4 ? this.slow + dt : Math.max(0, this.slow - dt)
    if (this.slow > 3 && this.height > 180) {
      this.height = 180
      this.resize()
    }
    this.onFrame?.(cpu, now)
  }
}
