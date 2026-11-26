// Screens (design.md §12): one screen at a time in #ui; only the top one takes input, Back pops.
// Every screen opens with a focused control so keyboard and gamepad work everywhere (game-ui-ux).

const root = document.getElementById('ui')!
let back: (() => void) | null = null
let overlay: HTMLElement | null = null

export function html(strings: TemplateStringsArray, ...vals: unknown[]): string {
  return strings.reduce((s, str, i) => s + str + (i < vals.length ? String(vals[i] ?? '') : ''), '')
}

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

// Replace the screen. `onBack` runs on Escape, gamepad B or the screen's [data-back] button.
export function screen(markup: string, onBack: (() => void) | null = null, cls = ''): HTMLElement {
  closeOverlay()
  root.innerHTML = `<div class="screen ${cls}">${markup}</div>`
  root.hidden = false
  back = onBack
  wire(root)
  focusFirst(root)
  return root.firstElementChild as HTMLElement
}

export function hideScreen() {
  root.hidden = true
  root.innerHTML = ''
  back = null
}

// Modal on top of whatever is showing (pause, settings, confirm).
let overlayBack: (() => void) | null = null
export function openOverlay(markup: string, onBack: () => void): HTMLElement {
  closeOverlay()
  overlay = document.createElement('div')
  overlay.className = 'overlay'
  overlay.innerHTML = `<div class="panel">${markup}</div>`
  document.body.appendChild(overlay)
  overlayBack = onBack
  wire(overlay)
  focusFirst(overlay)
  return overlay
}

export function closeOverlay() {
  overlay?.remove()
  overlay = null
  overlayBack = null
}

export const hasOverlay = () => !!overlay

function wire(scope: HTMLElement) {
  scope.querySelectorAll<HTMLElement>('[data-back]').forEach((b) => b.addEventListener('click', () => (overlay && scope === overlay ? overlayBack : back)?.()))
}

function focusFirst(scope: HTMLElement) {
  const f = scope.querySelector<HTMLElement>('[autofocus], .primary:not([disabled]), button:not([disabled])')
  f?.focus({ preventScroll: true })
}

export function on(scope: HTMLElement, sel: string, fn: (el: HTMLElement, e: Event) => void, ev = 'click') {
  scope.querySelectorAll<HTMLElement>(sel).forEach((el) => el.addEventListener(ev, (e) => fn(el, e)))
}

export function confirmBox(text: string, yes: string, no: string): Promise<boolean> {
  return new Promise((ok) => {
    const o = openOverlay(`<p>${text}</p><div class="row"><button class="danger" data-yes>${yes}</button><button class="primary" data-no>${no}</button></div>`, () => {
      closeOverlay()
      ok(false)
    })
    on(o, '[data-yes]', () => (closeOverlay(), ok(true)))
    on(o, '[data-no]', () => (closeOverlay(), ok(false)))
  })
}

// Spatial focus: arrows move to the nearest focusable control in that direction.
function move(dx: number, dy: number) {
  const scope = overlay ?? root
  const items = [...scope.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"], input')].filter((e) => e.offsetParent)
  const cur = document.activeElement as HTMLElement
  if (!items.includes(cur)) return items[0]?.focus()
  const a = cur.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2
  let best: HTMLElement | null = null, score = Infinity
  for (const e of items) {
    if (e === cur) continue
    const b = e.getBoundingClientRect(), bx = b.x + b.width / 2, by = b.y + b.height / 2
    const along = (bx - ax) * dx + (by - ay) * dy
    if (along <= 4) continue
    const across = Math.abs((bx - ax) * dy) + Math.abs((by - ay) * dx)
    const s = along + across * 2.5
    if (s < score) { score = s; best = e }
  }
  best?.focus()
  best?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

export const uiActive = () => !root.hidden || !!overlay

addEventListener('keydown', (e) => {
  if (!uiActive()) return
  const dirs: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
  const target = e.target as HTMLElement
  if (dirs[e.code] && !(target instanceof HTMLInputElement && (e.code === 'ArrowLeft' || e.code === 'ArrowRight'))) {
    e.preventDefault()
    move(...dirs[e.code])
  }
  if (e.code === 'Escape' || e.code === 'Backspace') {
    e.preventDefault()
    e.stopImmediatePropagation() // the game's own Escape (pause) must not reopen what was just closed
    ;(overlay ? overlayBack : back)?.()
  }
})

// Gamepad in menus: stick or d-pad moves focus, A clicks, B goes back.
let padHeld = ''
let padTime = 0
export function pollMenuPad(now: number) {
  if (!uiActive()) return
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad) continue
    const b = (i: number) => !!pad.buttons[i]?.pressed
    const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0
    const key = b(12) || y < -0.6 ? 'up' : b(13) || y > 0.6 ? 'down' : b(14) || x < -0.6 ? 'left' : b(15) || x > 0.6 ? 'right' : b(0) ? 'a' : b(1) ? 'b' : ''
    if (key !== padHeld || (key && now - padTime > 350 && 'updownleftright'.includes(key))) {
      if (key) padTime = now
      if (key && key !== padHeld) padTime = now + 150
      padHeld = key
      if (key === 'up') move(0, -1)
      if (key === 'down') move(0, 1)
      if (key === 'left') move(-1, 0)
      if (key === 'right') move(1, 0)
      if (key === 'a') (document.activeElement as HTMLElement)?.click()
      if (key === 'b') (overlay ? overlayBack : back)?.()
    }
    return
  }
}
