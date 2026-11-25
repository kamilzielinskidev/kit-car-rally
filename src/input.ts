// Touch (D11): drag-steer on the left half, buttons on the right. Desktop: keyboard and gamepad.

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

const zone = document.getElementById('steer')!
const thumb = document.getElementById('thumb')!
let steerId = -1
let originX = 0
zone.addEventListener('pointerdown', (e) => {
  steerId = e.pointerId
  originX = e.clientX
  thumb.style.left = `${e.clientX}px`
  thumb.style.top = `${e.clientY}px`
  thumb.style.visibility = 'visible'
})
zone.addEventListener('pointermove', (e) => {
  if (e.pointerId === steerId) touch.steer = clamp1((e.clientX - originX) / Math.max(60, innerWidth * 0.1))
})
const endSteer = (e: PointerEvent) => {
  if (e.pointerId !== steerId) return
  steerId = -1
  touch.steer = 0
  thumb.style.visibility = 'hidden'
}
zone.addEventListener('pointerup', endSteer)
zone.addEventListener('pointercancel', endSteer)

for (const [id, key] of [['gas', 'gas'], ['brake', 'brake'], ['hand', 'hand']] as const) {
  const el = document.getElementById(id)!
  const set = (on: boolean) => () => {
    touch[key] = on
    el.classList.toggle('on', on)
  }
  el.addEventListener('pointerdown', set(true))
  el.addEventListener('pointerup', set(false))
  el.addEventListener('pointercancel', set(false))
}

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
