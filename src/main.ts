import './style.css'
import * as THREE from 'three'
import { World, phone } from './world'
import { loadData, loadRoad } from './data'
import { loadProfile } from './profile'
import { setLang, t } from './i18n'
import { count, get, progress } from './load'
import { type LookMaps, loadMaps } from './look'
import { type CarModel, carLook } from './car'
import { loadModels } from './models'
import { loadLiveries } from './parts'
import { Game } from './game'
import { Stats } from './stats'
import { pollMenuPad } from './ui'
import { audio } from './audio'

// Boot (D183): renderer, then every asset with a progress bar (data, profile and language, roads,
// textures and models, pictures, fonts, sound and music), then "Tap to start", then the title screen.

const world = new World()
const loading = document.getElementById('loading')!, bar = loading.querySelector('progress')!, note = loading.querySelector('span')!
const draw = (k: number) => {
  bar.value = Math.max(bar.value, k) // a file found late never moves the bar back
  note.textContent = `${Math.floor(bar.value * 100)}%`
}
const pictures: HTMLImageElement[] = [] // kept, so the screens' <img> tags find them decoded
const picture = (src: string) => {
  const img = new Image()
  img.src = src
  pictures.push(img)
  return count(img.decode().catch(() => {})) // a missing picture is hidden where it shows
}

async function boot() {
  // The small lists that name everything else; the bar pulses meanwhile.
  const [data, profile] = await Promise.all([loadData(), loadProfile(), audio.list()])
  await setLang(profile.settings.lang)
  audio.volume(profile.settings.music, profile.settings.sfx)
  const models: Record<string, CarModel> = Object.fromEntries(await Promise.all(data.cars.map(async (c) => [c.id, await (await get(`data/cars/${c.id}.json`)).json()] as const)))
  // Everything else is asked for at once; the bar starts once all of it is counted.
  const loader = new THREE.TextureLoader()
  const all = Promise.all([
    audio.preload(), // first: the music is most of the bytes
    Promise.all(data.cars.map(async (c) => [c.id, carLook(models[c.id], await loader.loadAsync(`textures/${models[c.id].livery}`))] as const)).then(Object.fromEntries),
    Promise.all(data.countries.map(async (c) => [c.id, await loadMaps(c)] as const)).then((m) => Object.fromEntries(m) as Record<string, LookMaps>),
    loadModels(),
    loadLiveries(models),
    ...data.tracks.map((tr) => loadRoad(data, tr.road)),
    ...data.cards.map((c) => picture(`textures/cards/${c.id}.png`)),
    ...data.cars.flatMap((c) => [...c.crew.map((id) => picture(`textures/portrait_${id}.png`)), phone ? null : picture(`textures/gauges/${c.id}.png`)]),
    ...['1em Racing', '500 1em Chakra', '700 1em Chakra'].map((f) => count(document.fonts.load(f), 100_000)),
  ])
  progress.on = draw
  const [, looks, maps] = await all
  return { data, profile, looks, models, maps }
}

const { data, profile, looks, models, maps } = await boot().catch((e) => {
  // A failed download says so instead of hanging; a tap tries again.
  console.error(e)
  progress.on = () => {} // the other downloads go on
  loading.classList.add('failed')
  note.textContent = t('load.failed') === 'load.failed' ? 'Loading failed. Tap to try again.' : t('load.failed') // the text itself may be what failed
  addEventListener('click', () => location.reload())
  return new Promise<never>(() => {})
})
progress.on = () => {}

// Browsers keep sound off until a tap or key; this one starts the title music with the title.
// Browser checks (D96) go straight on.
if (!navigator.webdriver) {
  loading.classList.add('ready')
  note.textContent = t(phone ? 'load.tap' : 'load.key')
  await new Promise<void>((go) => {
    const start = (e: Event) => {
      e.preventDefault() // the Enter that starts must not also press PLAY on the title (D185)
      removeEventListener('click', start)
      removeEventListener('keydown', start)
      go()
    }
    addEventListener('click', start)
    addEventListener('keydown', start)
  })
}
loading.remove()

const game = new Game(world, data, profile, looks, models, maps)
const q = new URLSearchParams(location.search)
game.auto = q.get('autopilot') ?? undefined
if (q.has('dev')) Object.assign(window, { game }) // browser checks poke at the flow
if (q.get('race')) void game.dev(q)
else game.title()

addEventListener('click', (e) => (e.target as HTMLElement).closest('button') && audio.sfx('click'), true)

// Mobile hardening (step 8): no pinch zoom (iOS ignores user-scalable=no), no long-press menu, sound
// off while the tab is hidden, and on Android fullscreen landscape from the first tap (iOS has no
// Fullscreen API for pages; there the rotate screen asks for landscape).
document.addEventListener('gesturestart', (e) => e.preventDefault())
document.addEventListener('contextmenu', (e) => e.preventDefault())
document.addEventListener('visibilitychange', () => !world.paused && audio.pause(document.hidden))
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
if (phone && !ios)
  addEventListener(
    'pointerup',
    () => {
      document.documentElement
        .requestFullscreen?.({ navigationUI: 'hide' })
        .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
        .catch(() => {})
    },
    { once: true },
  )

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
