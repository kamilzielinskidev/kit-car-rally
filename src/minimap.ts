import type { Car } from './car'
import type { Track } from './track'

// Whole-stage map, top right: the road drawn once per stage at low resolution (scaled up pixelated,
// like the 3D view), then the car marker on top each frame. World +z is up and x is mirrored, since
// the right of forward +z is -x: a right turn in the car is a right turn on the map.

const SIZE = 96 // canvas pixels
const PAD = 6

export class Minimap {
  private ctx: CanvasRenderingContext2D
  private bg = document.createElement('canvas')
  private map = { x: 0, z: 0, sc: 1 }

  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = canvas.height = this.bg.width = this.bg.height = SIZE
    this.ctx = canvas.getContext('2d')!
  }

  private px(x: number, z: number): [number, number] {
    return [PAD + (this.map.x - x) * this.map.sc, PAD + (this.map.z - z) * this.map.sc]
  }

  setTrack(track: Track) {
    const pts = track.pts
    const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z)
    const maxX = Math.max(...xs), maxZ = Math.max(...zs), w = maxX - Math.min(...xs), h = maxZ - Math.min(...zs)
    const room = SIZE - 2 * PAD, sc = room / Math.max(w, h, 1)
    // Centre the shorter side.
    this.map = { x: maxX + (room - w * sc) / 2 / sc, z: maxZ + (room - h * sc) / 2 / sc, sc }
    const g = this.bg.getContext('2d')!
    g.clearRect(0, 0, SIZE, SIZE)
    for (const [color, width] of [['#000', 4], ['#fff', 2]] as const) {
      g.strokeStyle = color
      g.lineWidth = width
      g.lineJoin = 'round'
      g.beginPath()
      for (let i = 0; i < pts.length; i += 3) g.lineTo(...this.px(pts[i].x, pts[i].z))
      g.stroke()
    }
    const mark = (i: number, color: string) => {
      const [x, y] = this.px(pts[i].x, pts[i].z)
      g.fillStyle = color
      g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5)
    }
    mark(track.startIdx, '#2c2')
    mark(track.finishIdx, '#e22')
  }

  draw(car: Car) {
    const g = this.ctx
    g.clearRect(0, 0, SIZE, SIZE)
    g.drawImage(this.bg, 0, 0)
    const [x, y] = this.px(car.pos.x, car.pos.z)
    const fx = -Math.sin(car.heading), fy = -Math.cos(car.heading)
    g.fillStyle = '#ffd400'
    g.strokeStyle = '#000'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(x + fx * 5, y + fy * 5)
    g.lineTo(x - fx * 3 - fy * 3, y - fy * 3 + fx * 3)
    g.lineTo(x - fx * 3 + fy * 3, y - fy * 3 - fx * 3)
    g.closePath()
    g.fill()
    g.stroke()
  }
}
