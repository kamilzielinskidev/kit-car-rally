// Instrument cluster, bottom right (D176): each car's real cluster (Golf Mk2 GTI 16V, Civic EG VTi,
// AE86 zenki, Felicia facelift) as PS1 pixel art by Codex from `toolbox/codex-brief-gauges.md`,
// lookalikes with no badges or brand text (D14). The face is `textures/gauges/<car>.png`; the
// speedometer and rev counter needles are drawn on it here from the car's `gauge` in `cars.json`,
// pixel by pixel and damped, with the gear and speed in the cluster's display window. The canvas
// is the face's own size, scaled up pixelated like the 3D view.
// Phones (D179): a simpler gauge, the speedometer alone (no rev counter): round and drawn here in the
// car's cluster colours (`gauge.phone`) with the cluster's speed range and needle, the speed in a
// window like the cluster's display; 40 px, shown ×2.

import { phone } from './world'

type Dial = {
  value: 'kmh' | 'rpm'
  pivot: [number, number] // face pixels from the top-left
  length: number // px from the pivot to the tip
  tail: number
  width: 1 | 2
  needle: string
  hub: string
  from: { value: number; angle: number } // the stop pin; angle in degrees clockwise from 12 o'clock
  to: { value: number; angle: number } // the last labelled value; the scale is linear in between
  redline?: number // rpm where the face's red zone starts
}
type Simple = { face: string; ink: string; ring: string; window: string; tick: number; label: number; accent?: string; accentFrom?: number }
export type GaugeLook = { size: [number, number]; dials: Dial[]; readout: { rect: [number, number, number, number]; ink: string }; phone: Simple }

// 3 × 5 pixel glyphs, rows top to bottom (the same font is on the faces).
const FONT: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111',
  R: '110101110101101', N: '101111111111101', '-': '000000111000000',
}

export class Gauge {
  private ctx: CanvasRenderingContext2D
  private face: HTMLImageElement | HTMLCanvasElement = new Image()
  private look?: GaugeLook
  private shown: number[] = []

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
  }

  setLook(car: string, look: GaugeLook) {
    if (phone) [look, this.face] = simple(look)
    else (this.face = new Image()).src = `textures/gauges/${car}.png`
    this.look = look
    this.shown = look.dials.map((d) => d.from.value)
    ;[this.canvas.width, this.canvas.height] = look.size
  }

  // revs: engine speed as a share of the red line, so every car shifts at its own dial's red line.
  draw(kmh: number, revs: number, gear: string, dt: number) {
    const look = this.look, g = this.ctx
    if (!look) return
    g.clearRect(0, 0, look.size[0], look.size[1])
    if (this.face.width) g.drawImage(this.face, 0, 0)
    look.dials.forEach((d, i) => {
      const target = d.value === 'kmh' ? kmh : revs * (d.redline ?? d.to.value)
      this.shown[i] += (target - this.shown[i]) * Math.min(1, dt * 10)
      const a = angle(d, Math.min(Math.max(this.shown[i], d.from.value), d.to.value * 1.04)) // pegs just past the last label
      const [x, y] = d.pivot, dx = Math.sin(a), dy = -Math.cos(a)
      line(g, x - dx * d.tail, y - dy * d.tail, x + dx * d.length, y + dy * d.length, d.needle)
      // Width 2: a second line one pixel to the side.
      if (d.width === 2) line(g, x - dx * d.tail - dy, y - dy * d.tail + dx, x + dx * d.length - dy, y + dy * d.length + dx, d.needle)
      disc(g, x, y, 2.5, d.hub)
    })
    const [rx, ry, rw, rh] = look.readout.rect
    const speed = String(Math.round(Math.max(0, kmh))).padStart(3, ' '), s = phone ? speed : `${FONT[gear] ? gear : '-'} ${speed}`
    text(g, s, rx + Math.floor((rw - s.length * 4 + 1) / 2), ry + Math.floor((rh - 5) / 2), look.readout.ink)
  }
}

// Radians clockwise from 12 o'clock for value v on dial d.
const angle = (d: Dial, v: number) => ((d.from.angle + ((v - d.from.value) / (d.to.value - d.from.value)) * (d.to.angle - d.from.angle)) * Math.PI) / 180

// The phone gauge: the cluster's speedometer as a 260° dial with ticks only, and its face.
const R = 20 // px: radius, and the centre
function simple(look: GaugeLook): [GaugeLook, HTMLCanvasElement] {
  const p = look.phone, k = look.dials.find((d) => d.value === 'kmh')!
  const dial: Dial = { ...k, pivot: [R, R], length: 14, tail: 3, width: 2, from: { value: k.from.value, angle: -130 }, to: { value: k.to.value, angle: 130 } }
  const face = document.createElement('canvas')
  face.width = face.height = 2 * R
  const g = face.getContext('2d')!
  disc(g, R, R, R - 0.5, '#000')
  disc(g, R, R, R - 1.5, p.ring)
  disc(g, R, R, R - 2.5, p.face)
  for (let v = Math.ceil(k.from.value / p.tick) * p.tick; v <= k.to.value; v += p.tick) {
    const a = angle(dial, v), dx = Math.sin(a), dy = -Math.cos(a), r = v % p.label ? 15 : 13
    line(g, R + dx * 16, R + dy * 16, R + dx * r, R + dy * r, v >= (p.accentFrom ?? Infinity) ? p.accent! : p.ink)
  }
  // The speed window, under the hub in the gap of the scale.
  g.fillStyle = '#000'
  g.fillRect(R - 7, R + 7, 15, 9)
  g.fillStyle = p.window
  g.fillRect(R - 6, R + 8, 13, 7)
  return [{ ...look, size: [2 * R, 2 * R], dials: [dial], readout: { rect: [R - 6, R + 8, 13, 7], ink: look.readout.ink } }, face]
}

function disc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  g.fillStyle = color
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    const dy = y + 0.5 - cy, w = r * r - dy * dy
    if (w < 0) continue
    const half = Math.sqrt(w)
    g.fillRect(Math.round(cx - half), y, Math.round(cx + half) - Math.round(cx - half), 1)
  }
}

// Bresenham: hard pixels, no smoothing.
function line(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string) {
  g.fillStyle = color
  let x = Math.round(x0), y = Math.round(y0)
  const xe = Math.round(x1), ye = Math.round(y1), dx = Math.abs(xe - x), dy = -Math.abs(ye - y), sx = x < xe ? 1 : -1, sy = y < ye ? 1 : -1
  let err = dx + dy
  for (;;) {
    g.fillRect(x, y, 1, 1)
    if (x === xe && y === ye) return
    const e2 = 2 * err
    if (e2 >= dy) { err += dy; x += sx }
    if (e2 <= dx) { err += dx; y += sy }
  }
}

function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, color: string) {
  g.fillStyle = color
  for (const [k, ch] of [...s].entries()) {
    const glyph = FONT[ch]
    if (!glyph) continue
    for (let i = 0; i < 15; i++) if (glyph[i] === '1') g.fillRect(x + k * 4 + (i % 3), y + Math.floor(i / 3), 1, 1)
  }
}
