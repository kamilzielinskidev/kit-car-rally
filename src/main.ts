import * as THREE from 'three'
import { ps1Material, shared } from './ps1'
import { Track } from './track'
import { Car } from './car'
import { readInput } from './input'
import { Stats } from './stats'

// Colours are used as written (display values), as on the PS1; no sRGB conversion anywhere.
THREE.ColorManagement.enabled = false

const HEIGHT = 240 // internal resolution (design.md §13)
const DT = 1 / 60 // fixed physics step
const phone = matchMedia('(pointer: coarse)').matches
const target = phone ? 30 : 60 // D8
const frameMs = 1000 / target

const canvas = document.querySelector('canvas')!
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
renderer.outputColorSpace = THREE.LinearSRGBColorSpace
renderer.setPixelRatio(1)
renderer.setClearColor(shared.uFogColor.value)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.3, 250)

function resize() {
  const w = Math.round((HEIGHT * innerWidth) / innerHeight)
  renderer.setSize(w, HEIGHT, false)
  shared.uRes.value.set(w, HEIGHT)
  camera.aspect = w / HEIGHT
  camera.updateProjectionMatrix()
}
addEventListener('resize', resize)
resize()

const skyGeo = new THREE.SphereGeometry(200, 12, 6)
const zenith = new THREE.Color(0.3, 0.48, 0.78)
const skyCol: number[] = []
for (let i = 0; i < skyGeo.attributes.position.count; i++) {
  const t = Math.max(0, skyGeo.attributes.position.getY(i) / 200)
  const col = shared.uFogColor.value.clone().lerp(zenith, Math.sqrt(t))
  skyCol.push(col.r, col.g, col.b)
}
skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyCol, 3))
const skyMat = ps1Material({ unlit: true, vertexColors: true, side: THREE.BackSide })
skyMat.depthWrite = false
const sky = new THREE.Mesh(skyGeo, skyMat)
sky.renderOrder = -1
sky.frustumCulled = false

const track = new Track()
const car = new Car(track)
scene.add(sky, track.group, car.mesh, car.shadow)

const stats = new Stats(document.getElementById('stats')!, renderer, target)
const camDir = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading))
const camPos = car.pos.clone().addScaledVector(camDir, -6.2).add(new THREE.Vector3(0, 2.4, 0))

let lastTick = performance.now()
let lastFrame = lastTick
let budget = 0
let acc = 0

function frame(now: number) {
  requestAnimationFrame(frame)
  // Cap to the target rate on any display refresh (60/120/144 Hz).
  budget += now - lastTick
  lastTick = now
  if (budget < frameMs - 1) return
  budget = Math.min(budget - frameMs, frameMs)

  const t0 = performance.now()
  const dt = Math.min((now - lastFrame) / 1000, 0.1)
  lastFrame = now
  acc += dt
  const inp = readInput()
  while (acc >= DT) {
    car.step(DT, inp)
    acc -= DT
  }
  car.sync()

  const fwd = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading))
  camDir.lerp(fwd, 1 - Math.exp(-dt * 5)).normalize()
  const want = car.pos.clone().addScaledVector(camDir, -6.2).add(new THREE.Vector3(0, 2.4, 0))
  camPos.lerp(want, 1 - Math.exp(-dt * 10))
  camera.position.copy(camPos)
  camera.lookAt(car.pos.x + camDir.x * 3, car.pos.y + 1, car.pos.z + camDir.z * 3)
  sky.position.copy(camera.position)

  renderer.render(scene, camera)
  stats.frame(now, performance.now() - t0, car.speed * 3.6)
}
requestAnimationFrame(frame)
