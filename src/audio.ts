import type { Car } from './car'
import { get } from './load'

// Audio (design.md §14, D92, D93): buses master → music, SFX, engine, volume sliders in dB. The engine
// and tyres are synthesized live from rpm, throttle, speed and slip; one-shots play CC0 samples from
// public/audio/ when listed in public/audio/sounds.json, otherwise a synthesized stand-in. Music
// loops come from public/audio/music/. All of it is fetched at boot (D183); the context starts on the
// first tap or key (iOS rule) and decodes the samples then.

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
// Music levels (D185): dB that bring each track to about −16 dBFS RMS, from the files' measured RMS
// (Poland −7.8 … garage −21.8); a limiter on the music bus takes the lifted peaks.
const LEVEL: Record<string, number> = { 'drive-poland': -8.2, heroic: -5.1, 'drive-italy': -4.9, lose: -4.9, 'drive-sweden': -2.8, menu: -0.8, win: -0.8, 'drive-france': 1.2, 'drive-mexico': 4.1, garage: 5.8 }
const level = (el: HTMLAudioElement) => LEVEL[el.dataset.file!.replace(/\.\w+$/, '')] ?? 0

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
  private raw = new Map<string, ArrayBuffer>() // fetched, not decoded yet
  private urls: Record<string, string> = {} // music file → its fetched copy
  private sampleList: Record<string, string[]> = {}
  private tracks: Record<string, string> = {}
  private musicEl?: HTMLAudioElement
  private musicGain?: GainNode // the playing track's level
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
  }

  // Boot (D183): the sample list first, then every music track and sample.
  async list() {
    const r = await get('audio/sounds.json')
    const j: { sfx?: Record<string, string[]>; music?: Record<string, string> } = r.ok ? await r.json() : {}
    this.sampleList = j.sfx ?? {}
    this.tracks = j.music ?? {}
  }

  async preload() {
    await Promise.all([
      ...Object.values(this.tracks).map(async (f) => (this.urls[f] = URL.createObjectURL(await (await get(`audio/music/${f}`, 1_200_000)).blob()))),
      ...Object.entries(this.sampleList).flatMap(([name, files]) => files.map(async (f, k) => this.raw.set(`${name}#${k}`, await (await get(`audio/${f}`)).arrayBuffer()))),
    ])
    this.decode()
  }

  private decode() {
    if (!this.ctx) return
    for (const [key, buf] of this.raw) {
      this.raw.delete(key)
      this.ctx
        .decodeAudioData(buf)
        .then((b) => this.samples.set(key, b))
        .catch(() => {})
    }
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
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -6
    limit.knee.value = 6
    limit.ratio.value = 12
    limit.attack.value = 0.003
    limit.release.value = 0.25
    this.musicBus.connect(limit).connect(this.master)
    this.sfxBus.connect(this.master)
    this.engineBus.connect(this.sfxBus)
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = this.noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.volume(this.want.music, this.want.sfx)
    this.decode()
    this.route()
  }

  // The playing track goes through the music bus (D185): iOS ignores an <audio> element's volume.
  // Until the sound is unlocked, the element's own volume stands in.
  private route() {
    const el = this.musicEl
    if (!el || !this.ctx || el.dataset.routed) return
    el.dataset.routed = '1'
    el.volume = 1
    this.musicGain = this.ctx.createGain()
    this.musicGain.gain.value = db(level(el))
    this.ctx.createMediaElementSource(el).connect(this.musicGain).connect(this.musicBus)
  }

  volume(music: number, sfx: number) {
    this.want = { music, sfx }
    if (this.musicEl && !this.ctx) this.musicEl.volume = Math.min(1, db(music + level(this.musicEl)))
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
    this.musicGain?.disconnect()
    this.musicEl = this.musicGain = undefined
    if (!file) return after ? this.music(after) : undefined
    const el = new window.Audio(this.urls[file] ?? `audio/music/${file}`)
    el.loop = !after
    if (after) el.onended = () => this.musicName === name && this.music(after)
    el.dataset.file = file
    el.volume = Math.min(1, db(this.want.music + level(el)))
    this.musicEl = el
    this.route()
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
    src.connect(tf).connect(tg).connect(this.engineBus)
    const squealFilter = ctx.createBiquadFilter(), squeal = ctx.createGain()
    squealFilter.type = 'bandpass'
    squealFilter.frequency.value = 1400
    squealFilter.Q.value = 18
    squeal.gain.value = 0
    src.connect(squealFilter).connect(squeal).connect(this.engineBus)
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
      case 'fuse': return this.tone(2400, 0.025, 0.05, 'square')
      case 'bank': [1046, 1318, 1568].forEach((f, k) => this.tone(f, 0.16, 0.2, 'triangle', 1, k * 0.05)); return
      case 'bank-big': [523, 659, 784, 1046, 1318, 1568].forEach((f, k) => this.tone(f, 0.22, 0.22, 'square', 1, k * 0.06)); return
      case 'chain-lost': [392, 330, 262].forEach((f, k) => this.tone(f, 0.3, 0.14, 'sawtooth', 0.9, k * 0.14)); return
      case 'drop': return this.tone(392, 0.22, 0.14, 'sawtooth', 0.7)
    }
  }

  // A bank (D185): the engine and tyres dip for a moment under its chord.
  duck() {
    if (!this.ctx) return
    const g = this.engineBus.gain, t = this.ctx.currentTime
    g.cancelScheduledValues(t)
    g.setTargetAtTime(0.4, t, 0.02)
    g.setTargetAtTime(1, t + 0.35, 0.15)
  }

  // Score feel (D170). A drift's chime climbs a pentatonic scale through the chain (Peggle), two
  // octaves at most; the best words add a sparkle an octave up. Louder than the engine (D185).
  drift(n: number, tier: number) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const k = Math.min(n - 1, 10), f = 523 * Math.pow(2, Math.floor(k / 5) + [0, 2, 4, 7, 9][k % 5] / 12)
    this.tone(f, 0.14, 0.16 + tier * 0.03, 'triangle')
    if (tier >= 3) this.tone(f * 2, 0.2, 0.1, 'triangle', 1, 0.06)
  }

  // The multiplier steps up: two rising notes, higher with each step.
  mult(m: number) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const f = 659 * Math.pow(2, (m - 2) / 6)
    this.tone(f, 0.08, 0.16, 'square')
    this.tone(f * 1.5, 0.14, 0.16, 'square', 1, 0.07)
  }

  // A count-up tick, higher as the counter nears its target (0–1).
  tick(f: number) {
    if (this.ctx?.state === 'running') this.tone(1100 + f * 1100, 0.02, 0.035, 'square')
  }
}

export const audio = new Audio()
