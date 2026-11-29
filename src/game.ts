import * as THREE from 'three'
import { type Data, type Line, type TrackDef, loadRoad } from './data'
import { type CarSave, type Profile, carSave, newProfile, saveProfile } from './profile'
import { type RunEnd, Run, type StageResult, ZONES } from './run'
import { Car, type CarLook, type CarModel } from './car'
import type { LookMaps } from './look'
import { Session } from './session'
import type { Track } from './track'
import { Hud, calm } from './hud'
import { Garage } from './garage'
import { fitParts } from './parts'
import { type World, phone } from './world'
import { clock, lang, money, points, setLang, t } from './i18n'
import { closeOverlay, confirmBox, esc, hasOverlay, hideScreen, html, on, openOverlay, screen } from './ui'
import { damageIcon } from './icons'
import { audio } from './audio'
import { Autopilot, SKILLS } from './autopilot'
import { Fx } from './fx'
import { haptics, readInput } from './input'

// Game flow (design.md §2, §12, D120): title → car select → garage (upgrades, team perks) → rallies
// → race intro → the race, with a card pick at every split → race end newspaper → garage. The
// profile is saved when a race ends, after a purchase and on settings changes; a race quit midway
// starts over (D134).

const portrait = (id: string, cls = '') => `<img class="portrait ${cls}" src="textures/portrait_${id}.png" alt="" onerror="this.style.visibility='hidden'">`

type Debris = { obj: THREE.Object3D; vel: THREE.Vector3; spin: THREE.Vector3; floor: number }

const STEPS = ['steer', 'gas', 'hand'] // the controls intro (D179)

export class Game {
  private car: Car
  private garageView: Garage
  private hud = new Hud()
  private carId: string
  private run?: Run
  private session?: Session
  private fitted: THREE.Object3D[] = []
  private debris: Debris[] = []
  private photo = ''
  private fx = new Fx()
  private rerender: () => void = () => {}
  auto?: string // ?autopilot=good: the autopilot drives every stage (testing the flow)

  constructor(
    private world: World,
    private data: Data,
    private profile: Profile,
    private looks: Record<string, CarLook>,
    private models: Record<string, CarModel>,
    private maps: Record<string, LookMaps>,
  ) {
    this.carId = data.cars[0].id
    // The car needs a track to stand on; until the first stage a one-point stand-in will do.
    const stand = { pts: [new THREE.Vector3()], fwd: [new THREE.Vector3(0, 0, 1)], slope: [0], surface: () => ({ name: 'tarmac', mu: 1, roll: 0 }) }
    this.car = new Car(stand as unknown as Track, data.cars[0], looks)
    this.car.dmgRules = data.rules.damage
    this.garageView = new Garage(world, this.car)
    addEventListener('keydown', (e) => {
      // Cards while frozen (D121): 1–4 pick, R rerolls.
      if (!this.session?.frozen) return
      const n = Number(e.key)
      const el = n >= 1 && n <= 4 ? document.querySelector<HTMLElement>(`.picks [data-card="${n - 1}"]`) : e.code === 'KeyR' ? document.querySelector<HTMLElement>('.picks [data-reroll]') : null
      el?.click()
    })
    addEventListener('keydown', (e) => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.session?.state !== 'done' && this.session && !hasOverlay()) this.pause()
    })
    document.getElementById('pause')!.addEventListener('click', () => this.session && this.session.state !== 'done' && !hasOverlay() && this.pause())
    document.addEventListener('visibilitychange', () => document.hidden && this.session?.state === 'run' && !hasOverlay() && this.pause())
  }

  private get def() {
    return this.data.cars.find((c) => c.id === this.carId)!
  }

  private get save(): CarSave {
    return carSave(this.profile, this.carId)
  }

  private persist() {
    void saveProfile(this.profile)
  }


  private dressCar() {
    this.car.setSpec(this.def)
    this.fitted = fitParts(this.car, this.models[this.carId], this.save.up)
  }

  // Leaving a stage for any screen: nothing may stay paused.
  private unpause() {
    closeOverlay()
    this.world.paused = false
    audio.pause(false)
  }

  private backdrop() {
    this.unpause()
    audio.stopEngine()
    this.world.scene.remove(this.fx.group)
    this.fx.clear()
    this.session?.dispose()
    this.session = undefined
    this.hud.hide()
    this.clearDebris()
    this.dressCar()
    if (!this.run) this.car.undent() // dents stay on the car through a run's menus
    this.garageView.enter()
  }

  // Exit to the title mid-race = retire: the split money is kept (D123) and the profile saved.
  private exitRun() {
    if (this.run && !this.run.done) this.settle({ time: Infinity, score: this.session?.score.banked ?? 0, damage: { ...this.car.damage }, wrecked: false, retired: true })
    this.run = undefined
    this.title()
  }

  // The race is over: money and records onto the profile.
  private settle(res: StageResult): RunEnd {
    const run = this.run!, end = run.end(res)
    this.profile.cars[this.carId] = run.save
    this.persist()
    return end
  }

  // Title (design.md §12).
  title() {
    this.backdrop()
    audio.music('menu')
    this.rerender = () => this.title()
    screen(html`<div class="title">
      <h1 class="logo">Kit Car<br><span>Rally</span></h1>
      <p class="tag">${t('title.tagline')}</p>
      <div class="col">
        <button class="primary big" data-play>${t('title.play')}</button>
        <button data-settings>${t('title.settings')}</button>
      </div></div>`, null, 'menu')
    on(document.body, '[data-play]', () => this.carSelect())
    on(document.body, '[data-settings]', () => this.settings())
  }

  // Car select (D44): difficulty stars, crew, one-line pitch, stats.
  carSelect() {
    this.backdrop()
    this.rerender = () => this.carSelect()
    const bar = (v: number) => `<span class="bar"><i style="width:${v * 20}%"></i></span>`
    const el = screen(html`<h2>${t('cars.title')}</h2>
      <div class="cards">${this.data.cars
        .map(
          (c) => html`<button class="card car" data-car="${c.id}">
          <span class="crew">${portrait(c.crew[0])}${portrait(c.crew[1])}</span>
          <b class="name">${esc(c.name)}</b>
          <span class="stars" aria-label="${t('cars.difficulty')} ${c.stars}/3">${'★'.repeat(c.stars)}${'☆'.repeat(3 - c.stars)}</span>
          <span class="pitch">${t(`car.${c.id}.pitch`)}</span>
          <span class="stats">${(['power', 'grip', 'weight', 'toughness'] as const).map((s) => `<span>${t(`stat.${s}`)}</span>${bar(c[s])}`).join('')}</span>
          <span class="trait">${t(`car.${c.id}.trait`)}</span>
        </button>`,
        )
        .join('')}</div>
      <div class="row"><button data-back>${t('back')}</button></div>`, () => this.title(), 'menu wide')
    on(el, '[data-car]', (b) => {
      this.carId = b.dataset.car!
      this.garage()
    })
    on(el, '[data-car]', (b) => {
      this.carId = b.dataset.car!
      this.dressCar()
    }, 'focus')
    el.querySelector<HTMLElement>(`[data-car="${this.carId}"]`)?.focus()
    this.dressCar()
  }

  // Garage (D37, D48): upgrades bought from this car's wallet; the car spins after a purchase.
  garage() {
    this.backdrop()
    audio.music('garage')
    this.rerender = () => this.garage()
    const s = this.save, rules = this.data.rules.upgrades
    const lines: (Line | 'unique')[] = [...rules.lines, 'unique']
    const avg = rules.lines.reduce((a, l) => a + s.up[l], 0) / rules.lines.length
    const el = screen(html`<div class="side">
      <h2>${esc(this.def.name)}</h2>
      <p class="wallet">${t('garage.wallet')} <b>${money(s.wallet)}</b></p>
      <div class="ups">${lines
        .map((l) => {
          const lv = s.up[l], max = l === 'unique' ? 3 : 5, prices = l === 'unique' ? rules.uniquePrice : rules.price
          const name = l === 'unique' ? t(`up.unique.${this.carId}`) : t(`up.${l}`)
          const desc = l === 'unique' ? t(`up.unique.${this.carId}.desc`) : t(`up.${l}.desc`)
          const price = prices[lv]
          return html`<div class="up">
            <span class="up-name">${name}<small>${desc}</small></span>
            <span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>
            ${lv >= max ? `<span class="maxed">${t('garage.max')}</span>` : `<button data-buy="${l}" ${price > s.wallet ? 'disabled' : ''}>${money(price)}</button>`}
          </div>`
        })
        .join('')}</div>
      <p class="muted">${t('garage.avg', { n: avg.toFixed(1) })}</p>
      <div class="row"><button class="primary" data-tracks>${t('garage.tracks')}</button><button data-shop>${t('shop.title')}</button><button data-back>${t('garage.cars')}</button></div>
    </div>`, () => this.carSelect(), 'menu garage')
    on(el, '[data-shop]', () => this.shop())
    on(el, '[data-buy]', (b) => {
      const l = b.dataset.buy as Line | 'unique'
      const price = (l === 'unique' ? rules.uniquePrice : rules.price)[s.up[l]]
      if (price > s.wallet) return
      s.wallet -= price
      s.up[l]++
      this.persist()
      audio.sfx('buy')
      this.garage()
      this.garageView.celebrate()
      document.querySelector<HTMLElement>(`[data-buy="${l}"]`)?.focus()
    })
    on(el, '[data-tracks]', () => this.tracks())
  }

  private unlocked(k: number) {
    return k === 0 || !!this.save.tracks[this.data.tracks[k - 1].id]?.beaten
  }

  // Rallies (D46, D47, D127): 15 races in order, each opening after a podium on the one before; heroic
  // tiers open together once normal is beaten.
  tracks(focus?: string) {
    this.backdrop()
    this.rerender = () => this.tracks(focus)
    const s = this.save, rules = this.data.rules.upgrades
    const avg = rules.lines.reduce((a, l) => a + s.up[l], 0) / rules.lines.length
    const el = screen(html`<div class="side wide-side">
      <h2>${t('tracks.title')}</h2>
      <div class="tracks">${this.data.tracks
        .map((tr, k) => {
          const ts = s.tracks[tr.id], open = this.unlocked(k)
          return html`<button class="track ${open ? '' : 'locked'}" data-track="${tr.id}" ${open ? '' : 'disabled'}>
            <span class="no">${tr.no}</span><span class="tn">${esc(tr.name)}<small>${open ? t(`country.${tr.country}`) : t('tracks.locked')}</small></span>
            <span class="badges">${ts?.beaten ? `<i class="badge gold">${t('tracks.beaten')}</i>` : ''}${ts?.heroic ? `<i class="badge">${t(`tier.${ts.heroic}`)}</i>` : ''}${open ? '' : '🔒'}</span>
          </button>`
        })
        .join('')}</div>
      <div class="row"><button data-back>${t('back')}</button></div>
    </div>
    <div class="detail" id="detail"></div>`, () => this.garage(), 'menu garage')
    const detail = (id: string) => {
      const tr = this.data.tracks.find((x) => x.id === id)!, ts = s.tracks[tr.id]
      const tiers = ts?.beaten ? [0, 1, 2, 3] : [0]
      const road = this.data.countries.find((c) => c.id === tr.country)!.roads.find((r) => r.id === tr.road)!
      el.querySelector('#detail')!.innerHTML = html`<h3>${tr.no}. ${esc(tr.name)}</h3>
        <p>${t(`country.${tr.country}`)} · ${t(`surface.${this.data.countries.find((c) => c.id === tr.country)!.surface}`)} · ${t('tracks.minutes', { n: Math.round((road.sectors * (road.time[0] + road.time[1])) / 2 / 60 * 1.3) })} · ${t('tracks.splits', { n: road.sectors - 1 })}</p>
        <p class="${avg + 0.05 < tr.level ? 'warn' : ''}">${t('tracks.level', { n: tr.level })} (${t('tracks.yours', { n: avg.toFixed(1) })})</p>
        ${ts?.best ? `<p>${t('tracks.best', { n: ts.best })}</p>` : ''}${s.pb[tr.id] ? `<p class="muted">${t('map.pb', { t: points(s.pb[tr.id]) })}</p>` : ''}
        <div class="tiers">${tiers
          .map((k) => {
            const lv = this.data.rules.heroicLevel[k]
            return `<button class="${k ? 'heroic' : 'primary'}" data-start="${k}"><b>${t(`tier.${k}`)}</b>${k ? `<small>${t(`tier.${k}.desc`)}${lv ? ` · ${t('tracks.level', { n: lv })}` : ''}</small>` : ''}</button>`
          })
          .join('')}</div>`
      on(el.querySelector('#detail') as HTMLElement, '[data-start]', (b) => void this.startRun(tr, Number(b.dataset.start)))
    }
    on(el, '[data-track]', (b) => detail(b.dataset.track!), 'focus')
    on(el, '[data-track]', (b) => {
      detail(b.dataset.track!)
      el.querySelector<HTMLElement>('#detail [data-start]')?.focus()
    })
    const last = focus ?? [...this.data.tracks].reverse().find((_, i) => this.unlocked(this.data.tracks.length - 1 - i))!.id
    el.querySelector<HTMLElement>(`[data-track="${last}"]`)?.focus()
    detail(last)
  }

  // Team perks (D125): permanent, bought per car from its wallet, changing how races play out.
  shop() {
    this.backdrop()
    this.rerender = () => this.shop()
    const s = this.save
    const el = screen(html`<div class="side">
      <h2>${t('shop.title')}</h2>
      <p class="wallet">${t('garage.wallet')} <b>${money(s.wallet)}</b></p>
      <div class="ups">${this.data.shop
        .map((p) => {
          const lv = s.shop[p.id] ?? 0, max = p.price.length, price = p.price[lv]
          const [name, desc] = t(`shop.${p.id}`).split('|')
          return html`<div class="up">
            <span class="up-name">${name}<small>${desc}</small></span>
            <span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>
            ${lv >= max ? `<span class="maxed">${t('garage.max')}</span>` : `<button data-buy="${p.id}" ${price > s.wallet ? 'disabled' : ''}>${money(price)}</button>`}
          </div>`
        })
        .join('')}</div>
      <div class="row"><button data-back>${t('back')}</button></div>
    </div>`, () => this.garage(), 'menu garage')
    on(el, '[data-buy]', (b) => {
      const p = this.data.shop.find((x) => x.id === b.dataset.buy)!, lv = s.shop[p.id] ?? 0
      if (p.price[lv] > s.wallet) return
      s.wallet -= p.price[lv]
      s.shop[p.id] = lv + 1
      this.persist()
      audio.sfx('buy')
      this.shop()
      document.querySelector<HTMLElement>(`[data-buy="${p.id}"]`)?.focus()
    })
  }

  private async startRun(track: TrackDef, heroic: number) {
    // The car save is copied: a race's changes (money, records) land on the profile at its end.
    const save: CarSave = structuredClone(this.save)
    this.run = new Run(this.data, track, this.def, save, heroic, (Date.now() ^ (Math.random() * 1e9)) >>> 0)
    await loadRoad(this.data, track.road)
    this.raceIntro()
  }

  // Race intro (design.md §2): the road, its length and the forecast.
  raceIntro() {
    const run = this.run!, c = run.conditions, tr = run.track
    const country = this.data.countries.find((x) => x.id === tr.country)!
    this.backdrop()
    this.rerender = () => this.raceIntro()
    const el = screen(html`<div class="intro">
      <p class="kicker">${t('intro.rally', { n: tr.no })} · ${t(`tier.${run.heroic}`)}</p>
      <h1>${esc(tr.name)}</h1>
      <p>${t(`country.${tr.country}`)} · ${t(`surface.${country.surface}`)} · ${t('intro.km', { km: ((run.road.length - 120) / 1000).toFixed(1) })} · ${t('tracks.splits', { n: run.road.splits?.length ?? 0 })}</p>
      <p class="cond">${t(`weather.${c.weather}`)} · ${t(`tod.${c.tod}`)}</p>
      <div class="row"><button class="primary big" data-start>${t('intro.start')}</button><button data-back>${t('back')}</button></div>
    </div>`, () => {
      this.run = undefined
      this.tracks(tr.id)
    }, 'run')
    on(el, '[data-start]', () => this.drive())
  }

  // Drive the race, after a loading frame: building a long road's terrain takes a moment on a phone.
  private drive() {
    screen(html`<div class="intro"><h1>${t('loading')}</h1></div>`, null, 'run')
    requestAnimationFrame(() => setTimeout(() => this.start(), 0))
  }

  private start() {
    if (!this.run) return
    const run = this.run, stage = run.road
    hideScreen()
    this.garageView.leave()
    this.clearDebris()
    const country = this.data.countries.find((c) => c.id === stage.country)!
    const scores = run.fieldScores()
    this.car.setSpec(this.def, run.fx())
    this.car.undent()
    this.fitted = fitParts(this.car, this.models[this.carId], this.save.up)
    this.car.pull = run.pull
    audio.exhaust = this.save.up.engine
    const rules = this.data.rules
    this.session = new Session(this.world, this.car, {
      stage,
      country,
      maps: this.maps[country.id],
      fx: run.fx(),
      damage: { body: 0, engine: 0, susp: 0, tyres: 0 },
      conditions: run.conditions,
      field: run.track.field.map((d, k) => ({ name: d.name, scores: scores[k] })),
      rival: run.track.rival,
      weatherGrip: (w) => ({ tarmac: rules.weather.grip[w], loose: rules.weather.loose[w] }),
      forgive: () => run.forgive(),
      seed: run.seed * 31,
    })
    this.world.scene.add(this.car.mesh, this.car.shadow, this.fx.group)
    this.fx.fit(this.car, this.models[this.carId])
    this.fx.flames = this.save.up.engine >= 5
    this.fx.setWeather(run.conditions.weather)
    const s = this.session
    this.car.onLand = (vy) => vy > 4 && s.hit(Math.min(0.6, (vy - 4) / 8))
    // A hit or a trip back onto the road loses the chain (D146), knocks do not.
    const lose = (speed = Infinity) => s.score.hit(speed)
    this.car.onReset = lose
    // Score feel (D170): words, stamps, flights and sounds from the score's events.
    s.score.on = {
      drift: (p, tags, n) => this.hud.drift(p, tags, n, s.score.fx),
      mult: (m) => this.hud.mult(m),
      bank: (total, p, m) => this.hud.bank(total, p, m, s.score.banked) === 2 && !calm && s.punch(),
      lost: (total) => this.hud.lost(total),
    }
    this.hud.show(s, this.def.id, this.def.gauge)
    // Controls intro (D179), once per profile: the countdown waits with the car held on the line until
    // each control is tried (steer, gas, handbrake). A step not done in 8 s moves on, so nobody is stuck.
    const learn = { step: this.auto || this.profile.tips.includes('learn') ? 3 : 0, left: 8, ok: false }
    if (learn.step === 0) {
      this.profile.tips.push('learn')
      s.hold = true
      this.hud.learn(STEPS[0])
    }
    haptics.on = this.profile.settings.vibration
    s.onCount = (n) => {
      this.hud.count(n)
      audio.sfx(n ? 'beep' : 'go')
    }
    s.onSplit = (sp) => {
      const rep = run.split(sp)
      // Pit crew and spare parts patch every zone a little at each split (D125).
      for (const z of ZONES) this.car.damage[z] = Math.max(0, this.car.damage[z] - rep.patch)
      this.hud.split(sp, rep.position, `+${money(rep.money.reduce((a, m) => a + m.amount, 0))}`)
      audio.sfx('split')
    }
    s.onPick = (sp) => this.cards(sp.k, run.splits[sp.k]?.better ?? false)
    s.onEvent = (kind) => {
      if (kind === 'hazard') audio.sfx(`animal-${run.track.country === 'mexico' ? 'mexico' : run.track.country}`)
      if (kind === 'shower') this.fx.setWeather('rain')
      if (kind === 'forgiven') {
        this.hud.message(t('hud.forgiven'), 3)
        audio.sfx('alarm')
      }
    }
    let crossed = 0
    let scraped = 0
    this.car.onDamage = (add, lx, lz, speed) => {
      // A hit: a dent's worth of damage, or any body damage from closing at 4 m/s or more (with the
      // steep curve (D136) a 30 km/h knock costs little but is still a hit); slower is a scrape.
      const hit = add.body > 0.6 || (add.body > 0 && speed > 4)
      if (add.body > 0 && !hit && performance.now() - scraped > 400) {
        scraped = performance.now()
        audio.sfx('scrape', 0.5)
      }
      if (hit) {
        lose(speed)
        this.car.dent(lx * 0.9, lz, Math.min(0.14, add.body / 120))
        s.hit(Math.min(1, add.body / 25))
        audio.sfx(add.body > 8 ? 'crash' : 'hit', Math.min(1, speed / 20))
        if (this.profile.settings.vibration) navigator.vibrate?.(Math.min(120, add.body * 6))
      }
      // Comic parts fly off at 60%, 35% and 15% body left (D63).
      const now = [40, 65, 85].filter((v) => this.car.damage.body >= v).length
      for (; crossed < now; crossed++) this.flyOff()
    }
    s.onFinish = (res) => this.finished(res)
    if (this.auto) {
      const ap = new Autopilot(s.track, this.car, SKILLS[this.auto] ?? SKILLS.good, (0.8 + 0.1 * this.def.grip) * this.car.weatherGrip.tarmac)
      s.input = () => ap.input(1 / 60)
    }
    let punctured = false, wet = false
    this.world.mode = {
      update: (dt, now) => {
        s.update(dt, now)
        if (learn.step < 3) this.teach(learn, s, dt)
        this.hud.pot(s.score.points, s.score.mult, s.score.cap)
        this.hud.chain(s.score.share, s.score.bar)
        this.hud.frame(s, this.car, dt)
        this.updateDebris(dt)
        const sc = s.score, heat = sc.points <= 0 ? 0 : sc.mult >= sc.cap ? 3 : sc.mult >= 4 ? 2 : sc.mult >= 3 ? 1 : 0
        this.fx.update(s.frozen ? 0 : dt, this.car, this.world.camera, s.throttle, s.brake, heat)
        if (sc.inCrowd && s.track.cheer(this.car.s, now / 1000)) audio.sfx('cheer', 0.3)
        audio.engine(this.car, s.state, s.throttle)
        if (this.car.punctured && !punctured) audio.sfx('puncture')
        punctured = this.car.punctured
        const inWater = this.car.surface.name === 'water'
        if (inWater && !wet && this.car.speed > 5) audio.sfx('splash')
        wet = inWater
      },
    }
    audio.music(run.heroic ? 'heroic' : `drive-${country.id}`)
  }

  // One frame of the controls intro (D179): a step is done when its control is used, and its tick
  // shows for 0.6 s.
  private teach(l: { step: number; left: number; ok: boolean }, s: Session, dt: number) {
    const inp = readInput()
    if (!l.ok && [Math.abs(inp.steer) > 0.5, inp.throttle > 0, inp.handbrake][l.step]) {
      l.ok = true
      l.left = 0.6
      this.hud.learn(STEPS[l.step], true)
      audio.sfx('click')
    }
    if ((l.left -= dt) > 0) return
    l.step++
    l.ok = false
    l.left = 8
    this.hud.learn(STEPS[l.step])
    if (l.step === 3) s.hold = false
  }

  // The card pick (D121, D122): the game is frozen; pick one of the offers (or reroll), then it eases
  // back to speed.
  private cards(k: number, better: boolean) {
    const run = this.run!, s = this.session!
    const offers = run.offers(k, better, this.car.damage, this.car.punctured)
    const tag = (id: string) => {
      const c = run.card(id)
      return c.kind === 'devil' ? t('card.devil') : c.kind === 'repair' ? t('card.repair') : c.kind === run.car.id ? t('card.car') : ''
    }
    const card = (id: string, i: number) => {
      const c = run.card(id), lv = run.cards[id] ?? 0
      return html`<button class="pick r${c.rarity} ${c.kind === 'devil' ? 'devil' : ''} ${c.repair ? 'repair' : ''}" data-card="${i}">
        <span class="key">${i + 1}</span><img class="art" src="textures/cards/${id}.png" alt="" onerror="this.style.visibility='hidden'"><b>${t(`card.${id}`)}</b><small>${tag(id) || t(`rarity.${c.rarity}`)}</small>
        <span class="what">${this.cardText(id, lv + 1)}</span>
        ${c.repair ? '' : `<i class="lv">${lv ? `${'I'.repeat(lv)} → ${'I'.repeat(lv + 1)}` : t('card.new')}</i>`}
      </button>`
    }
    const o = openOverlay(html`<div class="picks"><h2>${t(run.splits[k]?.ahead ? 'cards.ahead' : better ? 'cards.better' : 'cards.title')}</h2>
      <div class="row ${offers.length > 3 ? 'four' : ''}">${offers.map(card).join('')}</div>
      ${run.rerolls ? `<button data-reroll>${t('cards.reroll', { n: run.rerolls })}</button>` : ''}
      ${this.held()}</div>`, () => {})
    o.classList.add('cards-overlay')
    if (this.auto) setTimeout(() => o.querySelector<HTMLElement>('[data-card="0"]')?.click(), 300) // browser checks drive on
    on(o, '[data-card]', (b) => {
      const c = run.take(offers[Number(b.dataset.card)])
      if (c.repair) {
        for (const z of ZONES) this.car.damage[z] = Math.max(0, this.car.damage[z] - (c.repair[z] ?? 0))
        if (c.repair.puncture) this.car.punctured = false
      }
      const fx = run.fx()
      this.car.setSpec(this.def, fx)
      s.setFx(fx)
      closeOverlay()
      audio.sfx('perk')
      s.resume()
    })
    on(o, '[data-reroll]', () => {
      if (!run.reroll()) return
      closeOverlay()
      this.cards(k, better)
    })
  }

  // The cards held this race, with their levels.
  private held() {
    const run = this.run!, ids = Object.keys(run.cards)
    return ids.length ? `<p class="held">${ids.map((id) => `${t(`card.${id}`)} ${'I'.repeat(run.cards[id])}`).join(' · ')}</p>` : ''
  }

  // What a card does at a level, from its fx keys (fx.<key> texts) or its repair.
  private cardText(id: string, level: number) {
    const c = this.run!.card(id), k = this.data.rules.cards.level[Math.min(level, 3) - 1]
    if (c.repair) return ZONES.filter((z) => c.repair![z]).map((z) => t('fx.repair', { zone: t(`zone.${z}`), v: c.repair![z]! })).concat(c.repair.puncture ? [t('fx.puncture.fix')] : []).join(', ')
    return Object.entries(c.fx ?? {})
      .map(([key, v]) => {
        const x = v * k, pct = Math.round(Math.abs(x) * 100), sign = x < 0 ? '−' : '+'
        return t(`fx.${key}`, { v: `${sign}${pct}%`, p: `${pct}%`, n: Math.round(x), d: Math.abs(x).toFixed(1), sd: `${sign}${Math.abs(x).toFixed(1)}`, m: money(key === 'sponsorDecal' ? x * this.run!.trackMult : x) })
      })
      .join(', ')
  }

  private flyOff() {
    const part = this.fitted.shift()
    const obj = part ?? new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.3), this.car.mesh.children[0] instanceof THREE.Mesh ? (this.car.mesh.children[0] as THREE.Mesh).material : undefined)
    const wp = new THREE.Vector3()
    ;(part ?? this.car.mesh).getWorldPosition(wp)
    const q = new THREE.Quaternion()
    ;(part ?? this.car.mesh).getWorldQuaternion(q)
    obj.removeFromParent()
    obj.position.copy(wp).add(new THREE.Vector3(0, 0.6, 0))
    obj.quaternion.copy(q)
    this.world.scene.add(obj)
    const v = new THREE.Vector3(this.car.vel.x * 0.6 + (Math.random() - 0.5) * 4, 4 + Math.random() * 3, this.car.vel.y * 0.6 + (Math.random() - 0.5) * 4)
    this.debris.push({ obj, vel: v, spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), floor: this.car.pos.y })
    audio.sfx('part')
  }

  private updateDebris(dt: number) {
    for (const d of this.debris) {
      if (d.obj.position.y <= d.floor + 0.05 && d.vel.y <= 0) continue
      d.vel.y -= 9.81 * dt
      d.obj.position.addScaledVector(d.vel, dt)
      d.obj.rotation.x += d.spin.x * dt
      d.obj.rotation.y += d.spin.y * dt
      d.obj.rotation.z += d.spin.z * dt
      if (d.obj.position.y < d.floor + 0.05) {
        d.obj.position.y = d.floor + 0.05
        d.vel.multiplyScalar(0.3)
        d.vel.y = 0
      }
    }
  }

  private clearDebris() {
    for (const d of this.debris) this.world.scene.remove(d.obj)
    this.debris = []
  }

  private finished(res: StageResult) {
    const s = this.session!
    audio.sfx(res.wrecked ? 'crash' : res.retired ? 'fail' : 'finish')
    if (!res.wrecked && !res.retired) audio.sfx('cheer', 0.7)
    if (res.wrecked) this.hud.message(t('hud.wreck'), 3)
    else if (!res.retired) this.hud.board(res.score, s.o.field.map((d) => d.scores[d.scores.length - 1]))
    // Keep one frame for the newspaper photo.
    this.world.onFrame = () => {
      try {
        this.photo = this.world.canvas.toDataURL('image/png')
      } catch {
        this.photo = ''
      }
      this.world.onFrame = undefined
    }
    window.setTimeout(() => {
      if (!this.run || this.session !== s) return // exited meanwhile
      this.raceEnd(res)
    }, res.retired ? 0 : 1800)
  }

  // Race end (D67, D124): newspaper front page with the final standings, the money of the race and
  // what it unlocked; the profile is saved here.
  raceEnd(res: StageResult) {
    const run = this.run!, end = this.settle(res)
    this.backdrop()
    audio.music(end.podium ? 'win' : 'lose', false, 'menu')
    audio.sfx(end.failed ? 'fail' : 'paper')
    const rival = run.track.field[run.track.rival].name
    const village = run.track.name, car = this.def.name
    const head = this.headline(run, end, village, car)
    const sub = end.failed ? t(`results.failed.${end.failed}`) : end.rival ? t('paper.rival', { rival }) : t('paper.rivalLost', { rival })
    const splitMoney = run.splits.reduce((a, sp) => a + sp.money.reduce((b, m) => b + m.amount, 0), 0)
    const table = end.standings
      .map((st, i) => {
        const gap = i ? `−${points(end.standings[0].score - st.score)}` : points(st.score)
        return html`<tr class="${st.player ? 'me' : st.rival ? 'rival' : ''}"><td>${i + 1}</td><td>${st.player ? `<b>${t('results.you')}</b>` : esc(st.name)}${st.rival ? ' ⚔' : ''}</td><td>${gap}</td></tr>`
      })
      .join('')
    const el = screen(html`<div class="paper">
      <div class="mast"><b>${t('paper.name')}</b><span>${new Date().toLocaleDateString(lang === 'pl' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long' })} 1998 · ${t('paper.price')}</span></div>
      <h1>${esc(head)}</h1>
      <div class="paper-body">
        ${this.photo ? `<img class="photo" src="${this.photo}" alt="">` : '<div class="photo"></div>'}
        <div>
          <p class="sub">${esc(sub)}</p>
          ${end.position ? `<p>${t('end.position')}: <b>P${end.position}</b> · <span data-count>${points(end.score)}</span> · ${clock(end.time)}${end.pb ? ` · <span class="good">${t('results.pb')}</span>` : ''}</p>` : ''}
          ${end.position && res.stats ? `<p class="tally">${this.tally(res.stats)}</p>` : ''}
          <table class="money"><tr><td>${t('money.splits', { n: run.splits.length })}</td><td>${money(splitMoney)}</td></tr>${end.money.map((b) => `<tr><td>${t(b.label)}</td><td>${money(b.amount)}</td></tr>`).join('')}<tr class="sum"><td>${t('end.banked', { car: esc(car) })}</td><td>${money(end.banked)}</td></tr></table>
          ${end.unlocked ? `<p class="good">${t(end.unlocked === 'next' ? 'end.unlocked' : 'end.heroicOpen')}</p>` : ''}
        </div>
        ${end.position ? `<table class="standings">${table}</table>` : ''}
      </div>
      <div class="row"><button class="primary" data-garage>${t('end.garage')}</button></div>
    </div>`, null, 'run paperbg')
    on(el, '[data-garage]', () => {
      this.run = undefined
      this.garage()
    })
    // The score counts up in ticks, then the tally appears (D170).
    const count = el.querySelector<HTMLElement>('[data-count]')
    if (count && !calm) {
      const t0 = performance.now()
      let tick = 0
      const step = (now: number) => {
        if (!count.isConnected) return
        const k = Math.min(1, (now - t0) / 1200)
        count.textContent = points(end.score * (1 - (1 - k) ** 3))
        if (k < 1 && now - tick > 60) {
          tick = now
          audio.tick(k)
        }
        if (k < 1) requestAnimationFrame(step)
      }
      count.textContent = points(0)
      requestAnimationFrame(step)
    }
  }

  private tally(st: NonNullable<StageResult['stats']>) {
    return [
      t('tally.best', { n: points(st.best) }),
      t('tally.top', { n: st.top }),
      t('tally.longest', { n: st.longest.toFixed(1) }),
      t('tally.insane', { n: st.insane }),
      t('tally.lost', { n: st.lost }),
    ].join(' · ')
  }

  private headline(run: Run, end: RunEnd, village: string, car: string): string {
    const short = car.split(' ').slice(1).join(' ')
    if (end.failed === 'wreck') return t('paper.wreck', { car: short, village })
    if (end.failed) return t('paper.retire', { car: short, village })
    if (end.position > 3 && run.conditions.events.some((e) => e.kind === 'hazard')) {
      const animal = { poland: 'boar', sweden: 'moose', mexico: 'goat', france: 'cow', italy: 'vespa' }[run.track.country]!
      return t('paper.animal', { animal: t(`animal.${animal}`), village })
    }
    if (end.position === 1) return run.save.up.body >= 5 ? t('paper.plywood', { car: short, village }) : t('paper.win', { car: short, village })
    if (end.position <= 3) return t('paper.podium', { car: short, village, pos: end.position })
    if (run.conditions.weather !== 'dry') return t('paper.weather', { village, weather: t(`weather.${run.conditions.weather}`).toLowerCase() })
    return t('paper.mid', { car: short, village, pos: end.position })
  }

  // Pause (D50): resume, settings, retire run, exit to main menu (= retire).
  pause() {
    this.world.paused = true
    audio.pause(true)
    const resume = () => {
      closeOverlay()
      this.world.paused = false
      audio.pause(false)
    }
    const o = openOverlay(html`<h2>${t('pause.title')}</h2>
      <div class="col"><button class="primary" data-resume>${t('pause.resume')}</button>
      <button data-settings>${t('title.settings')}</button>
      <button class="danger" data-retire>${t('pause.retire')}</button>
      <button class="danger" data-exit>${t('pause.exit')}</button></div>
      <p class="muted">${t('pause.retireNote')}</p>`, resume)
    on(o, '[data-resume]', resume)
    on(o, '[data-settings]', () => this.settings(() => this.pause()))
    const retire = async (exit: boolean) => {
      if (!(await confirmBox(`${t('confirm')} ${t('pause.retireNote')}`, t('yes'), t('no')))) return this.pause()
      this.world.paused = false
      audio.pause(false)
      this.session?.retire()
      if (exit) this.exitRun() // exit = retire (D51)
    }
    on(o, '[data-retire]', () => retire(false))
    on(o, '[data-exit]', () => retire(true))
  }

  // Settings (D50): language, music and sound volume, vibration (Android), reset progress.
  settings(back?: () => void) {
    const s = this.profile.settings
    const close = () => {
      closeOverlay()
      this.persist()
      if (back) back()
    }
    const canVibrate = 'vibrate' in navigator && !/iPhone|iPad/.test(navigator.userAgent)
    const o = openOverlay(html`<h2>${t('settings.title')}</h2>
      <div class="settings">
        <span>${t('settings.lang')}</span><span class="row"><button data-lang="en" class="${lang === 'en' ? 'on' : ''}">English</button><button data-lang="pl" class="${lang === 'pl' ? 'on' : ''}">Polski</button></span>
        <label for="s-music">${t('settings.music')}</label><input id="s-music" type="range" min="-40" max="0" step="2" value="${s.music}">
        <label for="s-sfx">${t('settings.sfx')}</label><input id="s-sfx" type="range" min="-40" max="0" step="2" value="${s.sfx}">
        ${canVibrate ? `<span>${t('settings.vibration')}</span><button data-vib>${s.vibration ? t('on') : t('off')}</button>` : ''}
        <span>${t('settings.reset')}</span><button class="danger" data-reset>${t('settings.reset')}</button>
      </div>
      <div class="row"><button class="primary" data-back>${t('back')}</button></div>`, close)
    on(o, '[data-lang]', async (b) => {
      s.lang = b.dataset.lang as 'en' | 'pl'
      await setLang(s.lang)
      this.persist()
      closeOverlay()
      if (!this.session) this.rerender()
      this.settings(back)
    })
    on(o, '#s-music', (el) => {
      s.music = Number((el as HTMLInputElement).value)
      audio.volume(s.music, s.sfx)
    }, 'input')
    on(o, '#s-sfx', (el) => {
      s.sfx = Number((el as HTMLInputElement).value)
      audio.volume(s.music, s.sfx)
      audio.sfx('beep')
    }, 'input')
    on(o, '[data-vib]', (b) => {
      s.vibration = haptics.on = !s.vibration
      b.textContent = s.vibration ? t('on') : t('off')
    })
    on(o, '[data-reset]', async () => {
      if (!(await confirmBox(`${t('confirm')} ${t('settings.resetNote')}`, t('yes'), t('no')))) return this.settings(back)
      const fresh = newProfile()
      fresh.settings = s
      this.profile.cars = fresh.cars
      this.profile.tips = []
      this.persist()
      this.run = undefined
      this.title()
    })
  }

  // Dev drive (?race=italy-road-1&car=ae86&heroic=1&tod=night&weather=rain&event=hazard): one race
  // straight away, for testing and screenshots.
  async dev(q: URLSearchParams) {
    // ?race=jump-test: the jump test road (D141), raced against the first Polish field;
    // ?race=drift-test: the drift test road (D149), against the first Italian field.
    const poland = this.data.tracks.find((tr) => tr.country === 'poland')!, italy = this.data.tracks.find((tr) => tr.country === 'italy')!
    const race = q.get('race')
    const test = race === 'jump-test' ? { ...poland, id: 'jump-test', name: 'Jump test', road: 'jump-test' } : race === 'drift-test' ? { ...italy, id: 'drift-test', name: 'Drift test', road: 'drift-test' } : undefined
    const track = test ?? this.data.tracks.find((tr) => tr.id === q.get('race')) ?? this.data.tracks[0]
    this.carId = q.get('car') ?? this.carId
    this.run = new Run(this.data, track, this.def, structuredClone(this.save), Number(q.get('heroic') ?? 0), 7)
    const c = this.run.conditions
    if (q.get('weather')) c.weather = q.get('weather') as never
    if (q.get('tod')) c.tod = q.get('tod') as never
    if (q.get('event')) c.events = [{ kind: q.get('event') as never, at: 0.02 }]
    await loadRoad(this.data, track.road)
    this.drive()
  }
}
