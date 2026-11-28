import type { Car } from './car'

// Audio (design.md §14, D92, D93): buses master → music, SFX, engine, volume sliders in dB. The engine
// and tyres are synthesized live from rpm, throttle, speed and slip; one-shots play CC0 samples from
// public/audio/ when listed in public/audio/sounds.json, otherwise a synthesized stand-in. Music
// loops come from public/audio/music/. The context starts on the first tap or key (iOS rule).

type Voice = { osc: OscillatorNode[]; gain: GainNode; filter: BiquadFilterNode; noise: AudioBufferSourceNode; noiseGain: GainNode; noiseFilter: BiquadFilterNode }
type Tyres = { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode; squeal: GainNode; squealFilter: BiquadFilterNode }

// Engine character per car (design.md §14): Golf grunty, Civic high-rev scream, AE86 raspy, Škoda buzzy.
const CHARACTER: Record<string, { waves: OscillatorType[]; mix: number[]; cutoff: number; drive: number; sub: number }> = {
  golf: { waves: ['sawtooth', 'square', 'sine'], mix: [0.5, 0.2, 0.6], cutoff: 900, drive: 2.2, sub: 0.5 },
  civic: { waves: ['sawtooth', 'sawtooth', 'square'], mix: [0.5, 0.35, 0.15], cutoff: 1700, drive: 1.6, sub: 1 },
  ae86: { waves: ['sawtooth', 'square', 'sawtooth'], mix: [0.45, 0.35, 0.3], cutoff: 1250, drive: 3.4, sub: 0.5 },
  skoda: { waves: ['square', 'square', 'sine'], mix: [0.45, 0.25, 0.35], cutoff: 1100, drive: 1.8, sub: 0.5 },
}
const db = (v: number) => (v <= -40 ? 0 : Math.pow(10, v / 20))

class Audio {
  private ctx?: AudioContext
  private master!: GainNode
  private musicBus!: GainNode
  private sfxBus!: GainNode
  private engineBus!: GainNode
  private noiseBuf!: AudioBuffer
  private voice?: Voice
  private tyres?: Tyres
  private carId = ''
  private samples = new Map<string, AudioBuffer>()
  private sampleList: Record<string, string[]> = {}
  private tracks: Record<string, string> = {}
  private musicEl?: HTMLAudioElement
  private musicName = ''
  private want = { music: -8, sfx: -4 }
  private lastThrottle = 0
  private popTimer = 0
  exhaust = 0 // engine upgrade level: louder, pops and bangs on lift-off from L3 (D48)

  constructor() {
    const unlock = () => {
      this.start()
      if (this.ctx?.state === 'suspended') void this.ctx.resume()
      this.musicEl?.play().catch(() => {})
    }
    addEventListener('pointerdown', unlock)
    addEventListener('keydown', unlock)
    void fetch('audio/sounds.json')
      .then((r) => (r.ok ? r.json() : {}))
      .then((j: { sfx?: Record<string, string[]>; music?: Record<string, string> }) => {
        this.sampleList = j.sfx ?? {}
        this.tracks = j.music ?? {}
        if (this.musicName) this.music(this.musicName, true)
      })
      .catch(() => {})
  }

  private start() {
    if (this.ctx) return
    const ctx = (this.ctx = new AudioContext())
    this.master = ctx.createGain()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.ratio.value = 4
    this.master.connect(comp).connect(ctx.destination)
    this.musicBus = ctx.createGain()
    this.sfxBus = ctx.createGain()
    this.engineBus = ctx.createGain()
    this.musicBus.connect(this.master)
    this.sfxBus.connect(this.master)
    this.engineBus.connect(this.sfxBus)
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = this.noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.volume(this.want.music, this.want.sfx)
    for (const [name, files] of Object.entries(this.sampleList))
      files.forEach((f, k) =>
        fetch(`audio/${f}`)
          .then((r) => r.arrayBuffer())
          .then((b) => ctx.decodeAudioData(b))
          .then((buf) => this.samples.set(`${name}#${k}`, buf))
          .catch(() => {}),
      )
  }

  volume(music: number, sfx: number) {
    this.want = { music, sfx }
    if (this.musicEl) this.musicEl.volume = db(music)
    if (!this.ctx) return
    this.musicBus.gain.value = db(music)
    this.sfxBus.gain.value = db(sfx)
  }

  // Pause menu, hidden tab: everything stops, music included.
  pause(on: boolean) {
    if (on) this.musicEl?.pause()
    else this.musicEl?.play().catch(() => {})
    if (!this.ctx) return
    if (on) void this.ctx.suspend()
    else void this.ctx.resume()
  }

  // Music (D93): a looping track per screen or country, from public/audio/music/ when present.
  // A jingle (win, lose) plays once, then `after` takes over.
  music(name: string, force = false, after?: string): void {
    if (name === this.musicName && !force) return
    this.musicName = name
    const file = this.tracks[name] ?? this.tracks[name.split('-')[0]]
    if (this.musicEl && this.musicEl.dataset.file === file) return
    this.musicEl?.pause()
    this.musicEl = undefined
    if (!file) return after ? this.music(after) : undefined
    const el = new window.Audio(`audio/music/${file}`)
    el.loop = !after
    if (after) el.onended = () => this.musicName === name && this.music(after)
    el.dataset.file = file
    el.volume = db(this.want.music)
    this.musicEl = el
    el.play().catch(() => {}) // before the first tap browsers refuse; unlock() retries
  }

  private noise(): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource()
    src.buffer = this.noiseBuf
    src.loop = true
    return src
  }

  private shaper(amount: number) {
    const ws = this.ctx!.createWaveShaper(), n = 1024, curve = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1
      curve[i] = Math.tanh(x * amount)
    }
    ws.curve = curve
    return ws
  }

  private buildEngine(id: string) {
    const ctx = this.ctx!, ch = CHARACTER[id] ?? CHARACTER.golf
    this.stopEngine()
    const gain = ctx.createGain()
    gain.gain.value = 0
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 2
    const shape = this.shaper(ch.drive)
    filter.connect(shape).connect(gain).connect(this.engineBus)
    const osc = ch.waves.map((w, k) => {
      const o = ctx.createOscillator()
      o.type = w
      const g = ctx.createGain()
      g.gain.value = ch.mix[k] * 0.3
      o.connect(g).connect(filter)
      o.start()
      return o
    })
    const noise = this.noise(), noiseGain = ctx.createGain(), noiseFilter = ctx.createBiquadFilter()
    noiseFilter.type = 'bandpass'
    noiseFilter.Q.value = 1.5
    noiseGain.gain.value = 0
    noise.connect(noiseFilter).connect(noiseGain).connect(gain)
    noise.start()
    this.voice = { osc, gain, filter, noise, noiseGain, noiseFilter }
    // Tyres: rolling noise per surface and a squeal when sliding on tarmac.
    const src = this.noise(), tg = ctx.createGain(), tf = ctx.createBiquadFilter()
    tf.type = 'lowpass'
    tg.gain.value = 0
    src.connect(tf).connect(tg).connect(this.sfxBus)
    const squealFilter = ctx.createBiquadFilter(), squeal = ctx.createGain()
    squealFilter.type = 'bandpass'
    squealFilter.frequency.value = 1400
    squealFilter.Q.value = 18
    squeal.gain.value = 0
    src.connect(squealFilter).connect(squeal).connect(this.sfxBus)
    src.start()
    this.tyres = { src, gain: tg, filter: tf, squeal, squealFilter }
    this.carId = id
  }

  stopEngine() {
    if (!this.voice) return
    for (const o of this.voice.osc) o.stop()
    this.voice.noise.stop()
    this.voice.gain.disconnect()
    this.tyres?.src.stop()
    this.tyres?.gain.disconnect()
    this.tyres?.squeal.disconnect()
    this.voice = this.tyres = undefined
    this.carId = ''
  }

  // Per frame while driving: pitch and filter follow rpm, loudness follows throttle (design.md §14).
  engine(car: Car, state: string, throttle: number) {
    if (!this.ctx || this.ctx.state !== 'running') return
    if (this.carId !== car.spec.id) this.buildEngine(car.spec.id)
    const v = this.voice!, t = this.ctx.currentTime, ch = CHARACTER[car.spec.id] ?? CHARACTER.golf
    const f = car.rpm / 30 // 4 cylinders: two firings per revolution
    v.osc[0].frequency.setTargetAtTime(f, t, 0.03)
    v.osc[1].frequency.setTargetAtTime(f * 2.01, t, 0.03)
    v.osc[2].frequency.setTargetAtTime(f * ch.sub, t, 0.03)
    const load = 0.35 + 0.65 * throttle
    v.filter.frequency.setTargetAtTime(ch.cutoff * (0.5 + car.rpm / 6000) * (0.6 + 0.6 * throttle), t, 0.05)
    v.noiseFilter.frequency.setTargetAtTime(f * 6, t, 0.05)
    v.noiseGain.gain.setTargetAtTime(0.08 * load, t, 0.05)
    v.gain.gain.setTargetAtTime(0.35 * load * (1 + 0.12 * this.exhaust), t, 0.04)
    // Pops and bangs on lift-off at high rpm with a big exhaust.
    if (this.exhaust >= 3 && this.lastThrottle > 0.5 && throttle < 0.1 && car.rpm > 4500) this.popTimer = 0.5
    if (this.popTimer > 0) {
      this.popTimer -= 1 / 30
      if (Math.random() < 0.25) this.burst(0.05, 300 + Math.random() * 400, 0.5)
    }
    this.lastThrottle = throttle
    const ty = this.tyres!, sp = car.speed, surf = car.surface.name
    const loose = surf !== 'tarmac' && surf !== 'ice'
    ty.filter.frequency.setTargetAtTime(loose ? 900 + sp * 30 : 400 + sp * 12, t, 0.1)
    ty.gain.gain.setTargetAtTime(Math.min(0.5, sp / 40) * (loose ? 0.45 : 0.18) * (car.air ? 0 : 1), t, 0.08)
    const slide = Math.abs(car.slip)
    ty.squeal.gain.setTargetAtTime(!loose && !car.air && sp > 6 && slide > 0.12 ? Math.min(0.5, (slide - 0.12) * 3) : 0, t, 0.05)
  }

  private burst(len: number, freq: number, vol: number, type: BiquadFilterType = 'lowpass') {
    const ctx = this.ctx!, t = ctx.currentTime
    const src = this.noise(), g = ctx.createGain(), f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + len)
    src.connect(f).connect(g).connect(this.sfxBus)
    src.start(t, Math.random())
    src.stop(t + len + 0.05)
  }

  private tone(freq: number, len: number, vol: number, type: OscillatorType = 'square', slide = 0, at = 0) {
    const ctx = this.ctx!, t = ctx.currentTime + at
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + len)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + len)
    o.connect(g).connect(this.sfxBus)
    o.start(t)
    o.stop(t + len + 0.05)
  }

  // One-shot effects: a CC0 sample when one is listed, else a synthesized stand-in.
  sfx(name: string, vol = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const variants = this.sampleList[name]?.length ?? 0
    const buf = variants ? this.samples.get(`${name}#${Math.floor(Math.random() * variants)}`) : undefined
    if (buf) {
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain()
      src.buffer = buf
      src.playbackRate.value = 0.94 + Math.random() * 0.12 // a little variation against repetition
      g.gain.value = vol
      src.connect(g).connect(this.sfxBus)
      src.start()
      return
    }
    const r = Math.random()
    switch (name) {
      case 'beep': return this.tone(660, 0.18, 0.25)
      case 'go': return this.tone(1320, 0.45, 0.3)
      case 'split': return this.tone(990, 0.08, 0.12, 'triangle')
      case 'hit': return this.burst(0.12, 500 + r * 300, 0.6 * vol)
      case 'crash': this.burst(0.5, 260, 0.9 * vol); return this.burst(0.25, 2400, 0.35 * vol, 'highpass')
      case 'part': return this.burst(0.3, 3000, 0.3, 'bandpass')
      case 'buy': this.tone(1046, 0.1, 0.2, 'square'); return this.tone(1568, 0.25, 0.2, 'square', 1, 0.08)
      case 'perk': [523, 659, 784, 1046].forEach((f, k) => this.tone(f, 0.18, 0.15, 'triangle', 1, k * 0.07)); return
      case 'finish': [784, 988, 1175].forEach((f, k) => this.tone(f, 0.3, 0.18, 'square', 1, k * 0.12)); return
      case 'win': [523, 659, 784, 1046, 784, 1046].forEach((f, k) => this.tone(f, 0.28, 0.16, 'square', 1, k * 0.13)); return
      case 'fail': case 'lose': [392, 330, 262].forEach((f, k) => this.tone(f, 0.35, 0.16, 'sawtooth', 0.9, k * 0.18)); return
      case 'click': return this.tone(1800, 0.03, 0.08, 'square')
      case 'animal-poland': return this.tone(110, 0.4, 0.25, 'sawtooth', 0.7) // grunt
      case 'animal-sweden': return this.tone(170, 0.9, 0.2, 'sawtooth', 0.6) // moose call
      case 'animal-mexico': return this.tone(520, 0.35, 0.18, 'square', 0.85) // bleat
      case 'animal-france': return this.tone(140, 1, 0.22, 'sawtooth', 0.8) // moo
      case 'animal-italy': return this.tone(380, 0.6, 0.12, 'square', 1.3) // scooter
      case 'fuse': return this.tone(2400, 0.025, 0.05, 'square')
      case 'bank': [1046, 1318, 1568].forEach((f, k) => this.tone(f, 0.16, 0.1, 'triangle', 1, k * 0.05)); return
      case 'bank-big': [523, 659, 784, 1046, 1318, 1568].forEach((f, k) => this.tone(f, 0.22, 0.12, 'square', 1, k * 0.06)); return
      case 'chain-lost': [392, 330, 262].forEach((f, k) => this.tone(f, 0.3, 0.1, 'sawtooth', 0.9, k * 0.14)); return
    }
  }

  // Score feel (D170). A drift's chime climbs a pentatonic scale through the chain (Peggle), two
  // octaves at most; the best words add a sparkle an octave up.
  drift(n: number, tier: number) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const k = Math.min(n - 1, 10), f = 523 * Math.pow(2, Math.floor(k / 5) + [0, 2, 4, 7, 9][k % 5] / 12)
    this.tone(f, 0.14, 0.08 + tier * 0.02, 'triangle')
    if (tier >= 3) this.tone(f * 2, 0.2, 0.05, 'triangle', 1, 0.06)
  }

  // The multiplier steps up: two rising notes, higher with each step.
  mult(m: number) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const f = 659 * Math.pow(2, (m - 2) / 6)
    this.tone(f, 0.08, 0.1, 'square')
    this.tone(f * 1.5, 0.14, 0.1, 'square', 1, 0.07)
  }

  // A count-up tick, higher as the counter nears its target (0–1).
  tick(f: number) {
    if (this.ctx?.state === 'running') this.tone(1100 + f * 1100, 0.02, 0.035, 'square')
  }
}

export const audio = new Audio()
