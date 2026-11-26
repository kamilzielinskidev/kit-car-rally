// Speedometer, bottom right (D138): a low-res dial in each car's own style, after the real clusters
// (Golf Mk2 GTI 16V: black, 260 km/h, orange needle; Civic EG VTi (EDM): black, 240 km/h, red needle;
// AE86 (JDM): 180 km/h, the scale turning orange above 100; Felicia (VDO): black, 200 km/h, aluminium
// ring), lookalikes with no badges or brand text (D14). Drawn pixel by pixel on a tiny canvas and
// scaled up pixelated like the 3D view, with a damped needle and a gear and speed readout.

export type GaugeLook = {
  max: number // km/h at the end of the scale
  tick: number // km/h between ticks
  label: number // km/h between numbers
  face: string
  ink: string
  needle: string
  ring: string
  accent?: string // scale colour from accentFrom km/h up (AE86)
  accentFrom?: number
}

const SIZE = 72 // canvas pixels
const C = SIZE / 2
const START = (140 * Math.PI) / 180 // angle of 0 km/h, clockwise from +x (screen y points down)
const SWEEP = (260 * Math.PI) / 180
// 3 × 5 pixel glyphs, rows top to bottom.
const FONT: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111',
  R: '110101110101101', N: '101111111111101', '-': '000000111000000',
}

export class Gauge {
  private ctx: CanvasRenderingContext2D
  private face = document.createElement('canvas')
  private look?: GaugeLook
  private shown = 0

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = canvas.height = this.face.width = this.face.height = SIZE
    this.ctx = canvas.getContext('2d')!
  }

  setLook(look: GaugeLook) {
    this.look = look
    this.shown = 0
    const g = this.face.getContext('2d')!
    g.clearRect(0, 0, SIZE, SIZE)
    disc(g, C, C, 35.5, '#000')
    disc(g, C, C, 34.5, look.ring)
    disc(g, C, C, 32.5, look.face)
    for (let v = 0; v <= look.max; v += look.tick) {
      const a = angle(look, v), major = v % look.label === 0, ink = look.accent && v >= (look.accentFrom ?? Infinity) ? look.accent : look.ink
      line(g, C + Math.cos(a) * 31, C + Math.sin(a) * 31, C + Math.cos(a) * (major ? 27 : 29), C + Math.sin(a) * (major ? 27 : 29), ink)
      if (major) {
        // Each number as far out as its box allows, so 3-digit ones clear the ticks.
        const s = String(v), w = s.length * 4 - 1, r = 25.5 - Math.abs(Math.cos(a)) * (w / 2) - Math.abs(Math.sin(a)) * 2.5
        text(g, s, Math.round(C + Math.cos(a) * r - w / 2), Math.round(C + Math.sin(a) * r - 2.5), ink, 1)
      }
    }
    // Readout window: gear and speed.
    g.fillStyle = '#000'
    g.fillRect(C - 12, C + 16, 25, 9)
    g.fillStyle = '#1b2a1b'
    g.fillRect(C - 11, C + 17, 23, 7)
  }

  draw(kmh: number, gear: string, dt: number) {
    const look = this.look, g = this.ctx
    if (!look) return
    this.shown += (kmh - this.shown) * Math.min(1, dt * 10)
    g.imageSmoothingEnabled = false
    g.clearRect(0, 0, SIZE, SIZE)
    g.drawImage(this.face, 0, 0)
    const a = angle(look, Math.min(this.shown, look.max * 1.04)) // pegs just past the end of the scale
    const tip = [C + Math.cos(a) * 28, C + Math.sin(a) * 28], tail = [C - Math.cos(a) * 5, C - Math.sin(a) * 5]
    line(g, tail[0], tail[1], tip[0], tip[1], look.needle)
    line(g, tail[0] + 0.7 * Math.sin(a), tail[1] - 0.7 * Math.cos(a), tip[0] + 0.7 * Math.sin(a), tip[1] - 0.7 * Math.cos(a), look.needle)
    disc(g, C, C, 3, '#2a2a2a')
    disc(g, C, C, 1.5, '#777')
    text(g, FONT[gear] ? gear : '-', C - 9, C + 18, '#9cff7a', 1)
    const sp = String(Math.round(Math.max(0, kmh))).padStart(3, ' ')
    text(g, sp, C - 1, C + 18, '#9cff7a', 1)
  }
}

const angle = (look: GaugeLook, v: number) => START + (v / look.max) * SWEEP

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

function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, scale: number) {
  g.fillStyle = color
  for (const [k, ch] of [...s].entries()) {
    const glyph = FONT[ch]
    if (!glyph) continue
    for (let i = 0; i < 15; i++) if (glyph[i] === '1') g.fillRect(x + k * 4 * scale + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale)
  }
}
