import type * as THREE from 'three'

// Step 3 gate readout (D53): FPS, worst 1 s window, dropped frames, CPU time, scene load, device.

export class Stats {
  private frames: number[] = []
  private cpu = 0
  private cpuN = 0
  private lastText = 0
  private start = performance.now()
  private device: string
  private gpu: string

  constructor(private el: HTMLElement, private renderer: THREE.WebGLRenderer, private target: number) {
    const ua = navigator.userAgent
    const browser = ua.match(/(Version|CriOS|Chrome|Firefox)\/[\d.]+/)?.[0] ?? ''
    this.device = `${ua.match(/\(([^)]+)\)/)?.[1] ?? ua} · ${browser}`
    const uad = (navigator as Navigator & { userAgentData?: { platform: string; getHighEntropyValues(h: string[]): Promise<Record<string, string>> } }).userAgentData
    uad?.getHighEntropyValues(['platformVersion', 'model']).then((v) => (this.device = `${uad.platform} ${v.platformVersion} ${v.model} · ${browser}`))
    const gl = renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    this.gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  }

  frame(now: number, cpuMs: number, kmh: number) {
    const f = this.frames
    f.push(now)
    while (f[0] < now - 60000) f.shift()
    this.cpu += cpuMs
    this.cpuN++
    if (now - this.lastText < 500) return
    this.lastText = now

    const fps = f.filter((t) => t > now - 1000).length
    let worst = Infinity
    for (let s = 1; s <= 10 && now - s * 1000 >= f[0]; s++) {
      const a = now - s * 1000
      worst = Math.min(worst, f.filter((t) => t > a && t <= a + 1000).length)
    }
    const slow = (1000 / this.target) * 1.5
    let drops = 0
    for (let i = 1; i < f.length; i++) if (f[i] - f[i - 1] > slow) drops++
    const info = this.renderer.info.render
    const w = this.renderer.domElement
    const secs = Math.min(60, Math.round((now - this.start) / 1000))
    this.el.textContent =
      `FPS ${fps} / ${this.target}   worst 1s ${worst === Infinity ? '-' : worst}   drops ${drops} in ${secs}s\n` +
      `cpu ${(this.cpu / this.cpuN).toFixed(1)} ms   ${w.width}x${w.height}   tris ${(info.triangles / 1000).toFixed(1)}k   calls ${info.calls}\n` +
      `${Math.round(kmh)} km/h\n${this.device}\n${this.gpu}`
    this.cpu = this.cpuN = 0
  }
}
