import type { Car } from './car'
import type { Track } from './track'
import { STEP } from './stage/road'

// Map around the car, top right (D120: a long road does not fit at once): the road 1 km each way
// with the splits and the finish, redrawn every frame at low resolution (scaled up pixelated, like
// the 3D view). World +z is up and x is mirrored, since the right of forward +z is -x: a right turn
// in the car is a right turn on the map.

const SIZE = 128 // canvas pixels
const SPAN = 800 // m across the map
const REACH = 500 // road samples drawn each way of the car (1 km)

export class Minimap {
  private ctx: CanvasRenderingContext2D
  private track?: Track
  private splits: number[] = []

  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = canvas.height = SIZE
    this.ctx = canvas.getContext('2d')!
  }

  setTrack(track: Track) {
    this.track = track
    this.splits = (track.stage.splits ?? []).map((s) => Math.round(s / STEP))
  }

  draw(car: Car) {
    const g = this.ctx, track = this.track
    g.clearRect(0, 0, SIZE, SIZE)
    if (!track) return
    const sc = SIZE / SPAN, px = (x: number, z: number): [number, number] => [SIZE / 2 + (car.pos.x - x) * sc, SIZE / 2 + (car.pos.z - z) * sc]
    const pts = track.pts, from = Math.max(0, car.idx - REACH), to = Math.min(pts.length - 1, car.idx + REACH)
    for (const [color, width] of [['#000', 4], ['#fff', 2]] as const) {
      g.strokeStyle = color
      g.lineWidth = width
      g.lineJoin = 'round'
      g.beginPath()
      for (let i = from; i <= to; i += 3) g.lineTo(...px(pts[i].x, pts[i].z))
      g.stroke()
    }
    const mark = (i: number, color: string) => {
      if (i < from || i > to) return
      const [x, y] = px(pts[i].x, pts[i].z)
      g.fillStyle = color
      g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5)
    }
    for (const i of this.splits) mark(i, '#0bd')
    mark(track.startIdx, '#2c2')
    mark(track.finishIdx, '#e22')
    const x = SIZE / 2, y = SIZE / 2, fx = -Math.sin(car.heading), fy = -Math.cos(car.heading)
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
