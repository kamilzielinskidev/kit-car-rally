// Touch (D11, D177, D179): drag-steer on the left half, GAS and BRAKE on the right, slide down on GAS
// for the handbrake. Desktop: keyboard and gamepad.

export type Input = { steer: number; throttle: number; brake: number; handbrake: boolean }

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v))

const keys = new Set<string>()
addEventListener('keydown', (e) => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
  keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => keys.clear())

const touch = { steer: 0, gas: false, brake: false, hand: false }

// The thumb marker is a slot across the steering travel with a knob under the finger. Past full lock
// the slot follows the finger (D177), so steering back the other way starts at once.
const zone = document.getElementById('steer')!
const thumb = document.getElementById('thumb')!
const knob = thumb.firstElementChild as HTMLElement
let steerId = -1
let originX = 0
let reach = 60 // px from the origin to full lock
zone.addEventListener('pointerdown', (e) => {
  steerId = e.pointerId
  originX = e.clientX
  reach = Math.max(60, innerWidth * 0.1)
  thumb.style.width = `${reach * 2}px`
  thumb.style.left = `${e.clientX}px`
  thumb.style.top = `${e.clientY}px`
  knob.style.transform = ''
  thumb.style.visibility = 'visible'
})
zone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== steerId) return
  const dx = e.clientX - originX
  if (Math.abs(dx) > reach) originX = e.clientX - Math.sign(dx) * reach
  touch.steer = clamp1((e.clientX - originX) / reach)
  thumb.style.left = `${originX}px`
  thumb.style.top = `${e.clientY}px`
  knob.style.transform = `translateX(${touch.steer * reach}px)`
})
const endSteer = (e: PointerEvent) => {
  if (e.pointerId !== steerId) return
  steerId = -1
  touch.steer = 0
  thumb.style.visibility = 'hidden'
}
zone.addEventListener('pointerup', endSteer)
zone.addEventListener('pointercancel', endSteer)

// Pedals (D177, D179): one zone over the right half instead of hit boxes. Each finger presses the
// button nearest to it, up to 48 px past its edge, and moves to another as it slides, so a thumb
// rolls from GAS to BRAKE without lifting and a near miss still counts. Sliding 20 px down on GAS
// pulls the handbrake as well (picked from the mocks of D178). A short buzz on each press where the
// phone has one (Android) and the player has not turned vibration off.
export const haptics = { on: true }
const pedals = document.getElementById('pedals')!
const buttons = (['gas', 'brake'] as const).map((key) => ({ key, el: document.getElementById(key)! }))
const gas = buttons[0].el
const fingers = new Map<number, string[]>()
const pulls = new Map<number, number>() // px where each finger first pressed GAS
const PULL = 20 // px down from there that pulls the handbrake
const nearest = (x: number, y: number) => {
  let best = '', near = 48
  for (const { key, el } of buttons) {
    const r = el.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
    if (d < near) [best, near] = [key, d]
  }
  return best
}
const press = (e: PointerEvent) => {
  const id = e.pointerId
  if (e.type === 'pointerup' || e.type === 'pointercancel') {
    fingers.delete(id)
    pulls.delete(id)
  } else if (e.type === 'pointerdown' || fingers.has(id)) {
    const key = nearest(e.clientX, e.clientY)
    if (key === 'gas' && !pulls.has(id)) pulls.set(id, e.clientY)
    fingers.set(id, key === 'gas' && e.clientY - pulls.get(id)! > PULL ? ['gas', 'hand'] : [key])
  }
  const held = new Set([...fingers.values()].flat())
  for (const key of ['gas', 'brake', 'hand'] as const) {
    if (held.has(key) && !touch[key] && haptics.on) navigator.vibrate?.(10)
    touch[key] = held.has(key)
  }
  for (const { key, el } of buttons) el.classList.toggle('on', touch[key])
  gas.classList.toggle('pulled', touch.hand)
}
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) pedals.addEventListener(type, press)

export function readInput(): Input {
  const k = (...codes: string[]) => codes.some((c) => keys.has(c))
  let steer = (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0)
  let throttle = k('ArrowUp', 'KeyW') || touch.gas ? 1 : 0
  let brake = k('ArrowDown', 'KeyS') || touch.brake ? 1 : 0
  let handbrake = k('Space') || touch.hand
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad) continue
    const x = pad.axes[0] ?? 0
    if (Math.abs(x) > 0.12) steer = x
    throttle = Math.max(throttle, pad.buttons[7]?.value ?? 0)
    brake = Math.max(brake, pad.buttons[6]?.value ?? 0)
    handbrake ||= !!(pad.buttons[0]?.pressed || pad.buttons[5]?.pressed)
  }
  if (touch.steer) steer = touch.steer
  return { steer: clamp1(steer), throttle, brake, handbrake }
}
