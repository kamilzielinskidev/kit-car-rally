import * as THREE from 'three'
import { ps1Material, shared } from './ps1'
import { Track } from './track'
import { type Country, type Note, reversed, type Stage, STEP } from './stage/road'
import { Car, carLook, type CarModel, type CarSpec } from './car'
import { readInput } from './input'
import { Stats } from './stats'
import { Minimap } from './minimap'

// Colours are used as written (display values), as on the PS1; no sRGB conversion anywhere.
THREE.ColorManagement.enabled = false

const HEIGHT = 240 // internal resolution (design.md §13)
const DT = 1 / 240 // fixed physics step; tyre forces at low speed need small steps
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

const load = async <T>(url: string): Promise<T> => (await fetch(url)).json()
const cars = await load<CarSpec[]>('data/cars.json')
const countries = await load<Country[]>('data/countries.json')
const stages = (await Promise.all(countries.map((c) => load<Stage[]>(`data/stages/${c.id}.json`)))).flat()

let stageNo = 0
let rev = false
const textureLoader = new THREE.TextureLoader()
const looks = Object.fromEntries(
  await Promise.all(
    cars.map(async (c) => {
      const model = await load<CarModel>(`data/cars/${c.id}.json`)
      return [c.id, carLook(model, await textureLoader.loadAsync(`textures/${model.livery}`))] as const
    }),
  ),
)

let track = new Track(stages[0], countries[0])
const car = new Car(track, cars[0], looks)
scene.add(sky, track.group, car.mesh, car.shadow)

const stats = new Stats(document.getElementById('stats')!, renderer, target)
const notesEl = document.getElementById('notes')!
const minimap = new Minimap(document.getElementById('map') as HTMLCanvasElement)
minimap.setTrack(track)
const camDir = new THREE.Vector3()
const camPos = new THREE.Vector3()

// Stage run for testing: the clock starts when the car crosses the start line, stops at the finish.
let clock = 0
let running = false
let result = ''

function start() {
  car.idx = track.startIdx
  car.reset()
  clock = 0
  running = false
  result = ''
  camDir.set(Math.sin(car.heading), 0, Math.cos(car.heading))
  camPos.copy(car.pos).addScaledVector(camDir, -6.2).add(new THREE.Vector3(0, 2.4, 0))
}
start()

function loadStage() {
  scene.remove(track.group)
  track.dispose()
  const st = rev ? reversed(stages[stageNo]) : stages[stageNo]
  track = new Track(st, countries.find((c) => c.id === st.country)!)
  scene.add(track.group)
  car.track = track
  minimap.setTrack(track)
  start()
}

// Keys 1–4 switch car mid-drive, so the same corner can be compared (D74).
// Stage select for testing: [ and ] previous / next stage, 5–9 first stage of a country (in
// countries.json order), R drives it reversed, Enter restarts.
addEventListener('keydown', (e) => {
  const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code)
  if (cars[i]) car.setSpec(cars[i])
  const country = countries[['Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'].indexOf(e.code)]
  if (country) {
    stageNo = stages.findIndex((s) => s.country === country.id)
    loadStage()
  }
  if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
    stageNo = (stageNo + (e.code === 'BracketRight' ? 1 : stages.length - 1)) % stages.length
    loadStage()
  }
  if (e.code === 'KeyR') {
    rev = !rev
    loadStage()
  }
  if (e.code === 'Enter') start()
})

const time = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`
const call = (n: Note) => [n.grade ? `${n.dir < 0 ? 'L' : 'R'}${n.grade}` : '', ...n.mods].filter(Boolean).join(' ')
let notesText = ''

// Pace notes (D12): the current call and the next one, called ~3 s ahead at the current speed.
function showNotes() {
  const ahead = track.stage.notes.filter((n) => n.s > car.s)
  const near = ahead.length && ahead[0].s - car.s < Math.max(30, car.speed * 3)
  const text = result || (near ? ahead.slice(0, 2).map(call).join('   >   ') : '')
  if (text !== notesText) notesEl.textContent = notesText = text
}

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
    if (running) clock += DT
    if (!running && !result && car.s > track.startIdx * STEP) running = true
    if (running && car.s >= track.finishIdx * STEP) {
      running = false
      result = `FINISH ${time(clock)}   ${((100 * clock) / track.stage.ref).toFixed(1)}% of reference`
    }
  }
  car.sync()
  showNotes()
  minimap.draw(car)

  const fwd = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading))
  // Aim between the nose and the direction of travel, so a slide shows its angle.
  const travel = new THREE.Vector3(car.vel.x, 0, car.vel.y)
  if (travel.dot(fwd) > 3) fwd.add(travel.normalize()).normalize()
  camDir.lerp(fwd, 1 - Math.exp(-dt * 5)).normalize()
  const want = car.pos.clone().addScaledVector(camDir, -6.2).add(new THREE.Vector3(0, 2.4, 0))
  camPos.lerp(want, 1 - Math.exp(-dt * 10))
  camera.position.copy(camPos)
  camera.lookAt(car.pos.x + camDir.x * 3, car.pos.y + 1, car.pos.z + camDir.z * 3)
  sky.position.copy(camera.position)

  renderer.render(scene, camera)
  stats.frame(
    now,
    performance.now() - t0,
    `${Math.round(car.speed * 3.6)} km/h   gear ${car.gearLabel}   ${Math.round(car.rpm / 100) * 100} rpm   ${car.surface.name}\n` +
      `${car.spec.name} (keys 1-4)\n` +
      `${track.stage.id}${rev ? ' reversed' : ''}   ${time(clock)}   reference ${time(track.stage.ref)}   ([ ] stage, 5-9 country, R reverse, Enter restart)`,
  )
}
requestAnimationFrame(frame)
