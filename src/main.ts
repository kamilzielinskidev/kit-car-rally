import './style.css'
import * as THREE from 'three'
import { World } from './world'
import { loadData } from './data'
import { loadProfile } from './profile'
import { setLang } from './i18n'
import { type LookMaps, loadMaps } from './look'
import { type CarModel, carLook } from './car'
import { loadModels } from './models'
import { loadLiveries } from './parts'
import { Game } from './game'
import { Stats } from './stats'
import { pollMenuPad } from './ui'
import { audio } from './audio'

// Boot: renderer, data, profile and language, textures and models, then the title screen.

const world = new World()
const [data, profile] = await Promise.all([loadData(), loadProfile()])
await setLang(profile.settings.lang)
audio.volume(profile.settings.music, profile.settings.sfx)

const loader = new THREE.TextureLoader()
const models: Record<string, CarModel> = Object.fromEntries(await Promise.all(data.cars.map(async (c) => [c.id, await (await fetch(`data/cars/${c.id}.json`)).json()] as const)))
const looks = Object.fromEntries(await Promise.all(data.cars.map(async (c) => [c.id, carLook(models[c.id], await loader.loadAsync(`textures/${models[c.id].livery}`))] as const)))
const maps: Record<string, LookMaps> = Object.fromEntries(await Promise.all(data.countries.map(async (c) => [c.id, await loadMaps(c)] as const)))
await Promise.all([loadModels(), loadLiveries(models)])
document.getElementById('loading')?.remove()

const game = new Game(world, data, profile, looks, models, maps)
const q = new URLSearchParams(location.search)
game.auto = q.get('autopilot') ?? undefined
if (q.has('dev')) Object.assign(window, { game }) // browser checks poke at the flow
if (q.get('stage')) game.dev(q)
else game.title()

addEventListener('click', (e) => (e.target as HTMLElement).closest('button') && audio.sfx('click'), true)

// Gamepad: menus move with the stick or d-pad; Start pauses a stage (as Escape does).
let start = false
setInterval(() => {
  pollMenuPad(performance.now())
  const pressed = [...(navigator.getGamepads?.() ?? [])].some((p) => p?.buttons[9]?.pressed)
  if (pressed && !start) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }))
  start = pressed
}, 50)

// Frame-rate readout for performance checks (?stats).
if (q.has('stats')) {
  const el = document.getElementById('stats')!
  el.hidden = false
  const stats = new Stats(el, world.renderer, matchMedia('(pointer: coarse)').matches ? 30 : 60)
  world.onFrame = (cpu, now) => stats.frame(now, cpu, '')
}
