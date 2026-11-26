import * as THREE from 'three'
import { type Data, type Line, type MapNode, type TrackDef, variantKey } from './data'
import { type CarSave, type Profile, carSave, newProfile, saveProfile } from './profile'
import { type Damage, type RunEnd, Run, type StageReport, type StageResult, ZONES } from './run'
import { Car, type CarLook, type CarModel } from './car'
import type { LookMaps } from './look'
import { reversed } from './stage/road'
import { Session } from './session'
import type { Track } from './track'
import { Hud } from './hud'
import { Garage } from './garage'
import { fitParts } from './parts'
import { type World, phone } from './world'
import { clock, lang, money, setLang, t, variants } from './i18n'
import { closeOverlay, confirmBox, esc, hasOverlay, hideScreen, html, on, openOverlay, screen } from './ui'
import { damageIcon } from './icons'
import { audio } from './audio'
import { Autopilot, SKILLS } from './autopilot'
import { Fx } from './fx'

// Game flow (design.md §2, §12): title → car select → garage → rallies → run (route map → service →
// stage intro → stage → results …) → run end newspaper → garage. Profile saved only when a run ends,
// after a purchase and on settings changes (D51).

const STORY = [1, 4, 8, 12, 15] // tracks with a story beat per car (design.md §3)
const portrait = (id: string, cls = '') => `<img class="portrait ${cls}" src="textures/portrait_${id}.png" alt="" onerror="this.style.visibility='hidden'">`

type Debris = { obj: THREE.Object3D; vel: THREE.Vector3; spin: THREE.Vector3; floor: number }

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

  private tip(key: string): string {
    if (this.profile.tips.includes(key)) return ''
    this.profile.tips.push(key)
    const co = this.def.crew[1]
    return `<div class="tip">${portrait(co, 'small')}<p>${t(`tip.${key}`)}</p></div>`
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

  // Menu between stages (route map, service, intro, results): settings or exit to the title.
  private wireMenu(el: HTMLElement) {
    el.insertAdjacentHTML('afterbegin', `<button class="menu-btn" data-menu aria-label="${t('pause.title')}">≡</button>`)
    on(el, '[data-menu]', () => {
      const o = openOverlay(html`<h2>${t('pause.title')}</h2>
        <div class="col"><button class="primary" data-resume>${t('pause.resume')}</button>
        <button data-settings>${t('title.settings')}</button>
        <button class="danger" data-exit>${t('pause.exit')}</button></div>
        <p class="muted">${t('pause.retireNote')}</p>`, () => closeOverlay())
      on(o, '[data-resume]', () => closeOverlay())
      on(o, '[data-settings]', () => this.settings())
      on(o, '[data-exit]', async () => {
        if (await confirmBox(`${t('confirm')} ${t('pause.retireNote')}`, t('yes'), t('no'))) this.exitRun()
      })
    })
  }

  // Exit to the title mid-run = retire (D51): the run is settled as failed and the profile saved.
  private exitRun() {
    if (this.run) {
      if (!this.run.done) this.run.retire()
      this.run.end()
      this.profile.cars[this.carId] = this.run.save
      this.persist()
      this.run = undefined
    }
    this.title()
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
          <span class="trait">${t(`car.${c.id}.trigger`)}</span>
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
      <div class="row"><button class="primary" data-tracks>${t('garage.tracks')}</button><button data-back>${t('garage.cars')}</button></div>
    </div>`, () => this.carSelect(), 'menu garage')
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

  // Rallies (D46, D47): 15 tracks in order, each opening after a podium on the one before; heroic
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
            <span class="no">${tr.no}</span><span class="tn">${esc(tr.name)}<small>${open ? `${t(`country.${tr.country}`)} · ${t('tracks.stages', { n: tr.rows })}` : t('tracks.locked')}</small></span>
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
      el.querySelector('#detail')!.innerHTML = html`<h3>${tr.no}. ${esc(tr.name)}</h3>
        <p>${t(`country.${tr.country}`)} · ${t(`surface.${this.data.countries.find((c) => c.id === tr.country)!.surface}`)} · ${t('tracks.stages', { n: tr.rows })}</p>
        <p class="${avg + 0.05 < tr.level ? 'warn' : ''}">${t('tracks.level', { n: tr.level })} (${t('tracks.yours', { n: avg.toFixed(1) })})</p>
        ${ts?.best ? `<p>${t('tracks.best', { n: ts.best })}</p>` : ''}
        <div class="tiers">${tiers
          .map((k) => {
            const lv = this.data.rules.heroicLevel[k]
            return `<button class="${k ? 'heroic' : 'primary'}" data-start="${k}"><b>${t(`tier.${k}`)}</b>${k ? `<small>${t(`tier.${k}.desc`)}${lv ? ` · ${t('tracks.level', { n: lv })}` : ''}</small>` : ''}</button>`
          })
          .join('')}</div>`
      on(el.querySelector('#detail') as HTMLElement, '[data-start]', (b) => this.startRun(tr, Number(b.dataset.start)))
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

  private startRun(track: TrackDef, heroic: number) {
    // The car save is copied: a run's changes (personal bests) only land on the profile at its end (D51).
    const save: CarSave = structuredClone(this.save)
    this.run = new Run(this.data, track, this.def, save, heroic, (Date.now() ^ (Math.random() * 1e9)) >>> 0)
    this.routeMap()
  }

  // Route map (D20, D60, D64, D66): the predefined map, the nodes that can be picked next lit.
  routeMap() {
    const run = this.run!, tr = run.track
    this.backdrop()
    audio.music('garage')
    this.rerender = () => this.routeMap()
    const can = run.choices()
    const W = 100, rowsH = tr.rows
    const pos = (row: number, i: number, n: number) => [((i + 1) / (n + 1)) * W, 6 + (row / Math.max(1, rowsH - 1)) * 88]
    const lines: string[] = []
    tr.map.forEach((row, r) =>
      row.forEach((node, i) => {
        if (r === rowsH - 1) return
        const [x1, y1] = pos(r, i, row.length)
        for (const j of node.next) {
          const [x2, y2] = pos(r + 1, j, tr.map[r + 1].length)
          const walked = run.path[r] === i && (run.path[r + 1] === j || (r + 1 === run.row && can.includes(j)))
          lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${walked ? 'walked' : ''}"/>`)
        }
      }),
    )
    const nodes = tr.map
      .flatMap((row, r) =>
        row.map((node, i) => {
          const [x, y] = pos(r, i, row.length)
          const state = r < run.row ? (run.path[r] === i ? 'done' : 'past') : r === run.row && can.includes(i) ? 'open' : 'future'
          return `<button class="node ${node.type} ${state}" style="left:${x}%;top:${y}%" data-node="${r},${i}" ${state === 'open' ? '' : 'tabindex="-1"'} ${state === 'open' ? '' : 'disabled'}><span>${this.nodeIcon(node)}</span></button>`
        }),
      )
      .join('')
    const el = screen(html`<div class="maphead"><h2>${esc(tr.name)} · ${t(`tier.${run.heroic}`)}</h2><p>${t('map.pick')} · ${t('service.money', { n: money(run.money).slice(1) })}</p></div>
      <div class="map"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines.join('')}</svg>${nodes}</div>
      <div class="nodeinfo" id="nodeinfo"></div>
      ${this.tip('route')}`, null, 'run routemap')
    this.wireMenu(el)
    const info = (r: number, i: number) => {
      const node = tr.map[r][i], st = this.data.stages.get(node.stage)!, f = run.forecasts[r][i]
      const country = this.data.countries.find((c) => c.id === st.country)!
      const name = country.stages.find((d) => d.id === st.id)?.name ?? st.id
      const pb = run.save.pb[variantKey(node.stage, node.rev)]
      const reward = node.type === 'voucher' && run.heroic >= 2 ? t('node.voucher.reward2') : t(`node.${node.type}.reward`, { win: Math.round(run.rules.bet.win * run.trackMult), lose: Math.round(run.rules.bet.lose * run.trackMult) })
      el.querySelector('#nodeinfo')!.innerHTML = html`<h3>${t(`node.${node.type}`)}: ${esc(name)}${node.rev ? ` <small>(${t('map.reversed')})</small>` : ''}</h3>
        <p>${t(`surface.${country.surface}`)} · ${t('intro.km', { km: ((st.length - 120) / 1000).toFixed(1) })} · ${f.kind === 'dry' ? t('weather.dry') : t('forecast', { p: Math.round(f.chance * 100), w: t(`weather.${f.kind}`) })}</p>
        <p>${reward}</p><p class="muted">${pb ? t('map.pb', { t: clock(pb) }) : t('map.nopb')}</p>
        ${can.includes(i) && r === run.row ? `<button class="primary" data-go="${i}">${t('map.drive')}</button>` : ''}`
      on(el.querySelector('#nodeinfo') as HTMLElement, '[data-go]', (b) => this.pickNode(Number(b.dataset.go)))
    }
    // A tap selects a node and shows its details; Drive (or a second tap on it) starts it.
    let armed = ''
    on(el, '[data-node]', (b) => info(...(b.dataset.node!.split(',').map(Number) as [number, number])), 'focus')
    on(el, '[data-node]', (b) => {
      const [r, i] = b.dataset.node!.split(',').map(Number)
      info(r, i)
      if (armed === b.dataset.node && r === run.row && can.includes(i)) return this.pickNode(i)
      armed = b.dataset.node!
    })
    const first = el.querySelector<HTMLElement>('.node.open')
    first?.focus()
    if (first) info(...(first.dataset.node!.split(',').map(Number) as [number, number]))
    el.querySelector('.map')?.scrollTo({ top: 0 })
  }

  private nodeIcon(n: MapNode) {
    return { stage: 'SS', shakedown: 'SD', bet: '$', voucher: 'FIX', power: '★' }[n.type]
  }

  private pickNode(i: number) {
    const run = this.run!
    run.pick(i)
    if (run.row > 0) this.service()
    else this.intro()
  }

  // Service park (D35, D36, D56): repairs happen on their own, then pick one perk.
  service() {
    const run = this.run!, rep = run.service()
    this.rerender = () => {}
    const rival = run.track.field[run.track.rival]
    const ahead = run.playerTotal < run.totals[run.track.rival]
    const jab = variants(`rival.${run.track.country}.${ahead ? 'behind' : 'ahead'}`)
    const line = jab[run.row % jab.length]
    const offers = run.offers()
    const zones = ZONES.map(
      (z) => html`<div class="zone"><span>${t(`zone.${z}`)}</span><span class="zbar"><i class="left" style="width:${100 - rep.left[z]}%"></i><i class="fixed" style="width:${rep.free[z] + rep.paid[z]}%"></i></span><span>${Math.round(100 - rep.left[z])}%</span></div>`,
    ).join('')
    const perkCard = (id: string) => {
      const p = run.perk(id), [name, desc] = t(`perk.${id}`).split('|')
      const tag = p.kind === 'devil' ? `<i class="badge devil">${t('perk.devil')}</i>` : p.kind === run.car.id ? `<i class="badge">${t('perk.car')}</i>` : ''
      return html`<button class="card perk ${p.kind === 'devil' ? 'devil' : ''}" data-perk="${id}"><b>${name}</b>${tag}<span>${desc}</span><small>${t(`perk.dur.${p.dur}`)}</small></button>`
    }
    const el = screen(html`<h2>${t('service.title')}</h2>
      <div class="service">
        <div class="repairs">
          ${rep.noRepair ? `<p class="warn">${t('service.none')}</p>` : rep.repairStop ? `<p>${t('service.stop')}</p>` : ''}
          ${zones}
          <p>${t('service.cost', { n: money(rep.cost).slice(1) })}${rep.covered ? ` · ${t('service.covered', { n: money(rep.covered).slice(1) })}` : ''} · ${t('service.money', { n: money(run.money).slice(1) })}</p>
          <div class="jab">${portrait(`rival_${run.track.country}`, 'small')}<p>${esc(line)}<small>${esc(rival.name)}</small></p></div>
          ${this.tip('repair')}
        </div>
        <div class="perks"><h3>${t('service.pick')}</h3><div class="cards">${offers.map(perkCard).join('')}</div>${this.tip('perk')}</div>
      </div>`, null, 'run')
    this.wireMenu(el)
    on(el, '[data-perk]', (b) => {
      run.take(b.dataset.perk!)
      audio.sfx('perk')
      this.intro()
    })
    el.querySelector<HTMLElement>('[data-perk]')?.focus()
  }

  // Stage intro (design.md §2): village, stage, weather and time of day; story beat on the track's
  // first stage (design.md §3).
  intro() {
    const run = this.run!, st = run.stage, c = run.conditions
    const country = this.data.countries.find((x) => x.id === st.country)!
    const name = country.stages.find((d) => d.id === st.id)?.name ?? st.id
    this.rerender = () => this.intro()
    let story = ''
    if (run.row === 0 && STORY.includes(run.track.no)) {
      story = `<div class="story">${portrait(this.def.crew[0], 'small')}${portrait(this.def.crew[1], 'small')}<p>${t(`story.${this.carId}.${run.track.no}`)}</p></div>`
    }
    const el = screen(html`<div class="intro">
      <p class="kicker">${esc(run.track.name)} · ${t('intro.ss', { n: run.row + 1, total: run.track.rows })}</p>
      <h1>${esc(name)}${run.node!.rev ? ` <small>(${t('map.reversed')})</small>` : ''}</h1>
      <p>${t(`node.${run.node!.type}`)} · ${t(`surface.${country.surface}`)} · ${t('intro.km', { km: ((st.length - 120) / 1000).toFixed(1) })}</p>
      <p class="cond">${t(`weather.${c.weather}`)} · ${t(`tod.${c.tod}`)}</p>
      ${run.lastChance ? `<p class="warn">${t('hud.lastChance')}</p>${this.tip('lastChance')}` : ''}
      ${story}
      ${run.row === 0 ? this.tip('notes') : ''}
      <button class="primary big" data-start>${t('intro.start')}</button>
    </div>`, null, 'run')
    this.wireMenu(el)
    on(el, '[data-start]', () => this.drive())
  }

  // Drive the stage.
  private drive() {
    const run = this.run!, node = run.node!
    hideScreen()
    this.garageView.leave()
    this.clearDebris()
    const base = this.data.stages.get(node.stage)!
    const stage = node.rev ? reversed(base) : base
    const country = this.data.countries.find((c) => c.id === stage.country)!
    const times = run.fieldTimes()
    this.car.setSpec(this.def, run.fx())
    this.fitted = fitParts(this.car, this.models[this.carId], this.save.up)
    // Damage carries over, so do its looks: dents stay, parts lost above a threshold stay off (D63).
    if (run.damage.body < 1) this.car.undent()
    const gone = [40, 65, 85].filter((v) => run.damage.body >= v).length
    for (const p of this.fitted.splice(0, gone)) p.removeFromParent()
    this.car.pull = run.pull
    audio.exhaust = this.save.up.engine
    const rules = this.data.rules
    this.session = new Session(this.world, this.car, {
      stage,
      country,
      maps: this.maps[country.id],
      fx: run.fx(),
      damage: run.damage,
      conditions: run.conditions,
      field: run.track.field.map((d, k) => ({ name: d.name, time: times[k] })),
      rival: run.track.rival,
      weatherGrip: (w) => ({ tarmac: rules.weather.grip[w], loose: rules.weather.loose[w] }),
      useOnce: (key) => run.useOnce(key),
      seed: run.seed * 31 + run.row,
    })
    this.world.scene.add(this.car.mesh, this.car.shadow, this.fx.group)
    this.fx.fit(this.car, this.models[this.carId])
    this.fx.flames = this.save.up.engine >= 5
    this.fx.setWeather(run.conditions.weather)
    const s = this.session
    this.car.onLand = (vy) => vy > 4 && s.hit(Math.min(0.6, (vy - 4) / 8))
    const last = run.log.length ? `P${this.lastOverall ?? '-'}` : 'P-'
    this.hud.show(s, last, run.lastChance)
    if (run.track.no === 1 && run.row === 0 && !this.profile.tips.includes('controls')) {
      this.profile.tips.push('controls')
      this.hud.message(`${t('tip.controls')}  ${phone ? t('hud.hint') : t('hud.hintKeys')}`, 8)
    }
    s.onCount = (n) => {
      this.hud.count(n)
      audio.sfx(n ? 'beep' : 'go')
    }
    s.onSplit = (sp) => {
      this.hud.split(sp)
      audio.sfx('split')
    }
    s.onEvent = (kind) => {
      if (kind === 'lostpage') this.hud.message(t('hud.lost'), 3)
      if (kind === 'hazard') audio.sfx(`animal-${run.track.country === 'mexico' ? 'mexico' : run.track.country}`)
      if (kind === 'shower') this.fx.setWeather('rain')
    }
    if (run.lastChance) audio.sfx('alarm')
    let crossed = [40, 65, 85].filter((v) => run.damage.body >= v).length
    let scraped = 0
    this.car.onDamage = (add, lx, lz, speed) => {
      if (add.body > 0 && add.body <= 0.6 && performance.now() - scraped > 400) {
        scraped = performance.now()
        audio.sfx('scrape', 0.5)
      }
      if (add.body > 0.6) {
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
        this.hud.frame(s, this.car)
        this.updateDebris(dt)
        this.fx.update(dt, this.car, this.world.camera, s.throttle, s.brake)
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

  private lastOverall?: number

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
    else if (!res.retired) this.hud.board(res.time, s.o.field.map((d) => d.time))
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
      const report = this.run.finish(res, s.vmax)
      this.lastOverall = report.overall || this.lastOverall
      this.results(report)
    }, res.retired ? 0 : 1800)
  }

  // Stage results (design.md §5): time, stage and overall position, standings, money.
  results(rep: StageReport) {
    const run = this.run!
    this.unpause()
    audio.stopEngine()
    this.session?.dispose()
    this.session = undefined
    this.hud.hide()
    this.clearDebris()
    this.garageView.enter(this.data.countries.find((c) => c.id === run.track.country))
    audio.music('garage')
    this.rerender = () => {}
    if (rep.failed) audio.sfx('fail')
    const table = rep.standings
      .map((st, i) => {
        const gap = i ? `+${(st.total - rep.standings[0].total).toFixed(1)}` : clock(st.total)
        return html`<tr class="${st.player ? 'me' : st.rival ? 'rival' : ''}"><td>${i + 1}</td><td>${st.player ? `<b>${t('results.you')}</b>` : esc(st.name)}${st.rival ? ' ⚔' : ''}</td><td>${st.player ? '' : st.nat}</td><td>${clock(st.last)}</td><td>${gap}</td></tr>`
      })
      .join('')
    const el = screen(html`<h2>${t('results.title')}</h2>
      <div class="results">
        <div>
          ${rep.failed ? `<p class="warn big">${t(`results.failed.${rep.failed}`)}</p>` : html`
          <p class="bigtime">${clock(rep.time)}</p>
          <p>${t('results.leader')} ${clock(rep.leader)} · ${t('results.position')} <b>P${rep.position}</b> · ${t('results.overall')} <b>P${rep.overall}</b></p>
          ${rep.pb ? `<p class="good">${t('results.pb')}</p>` : ''}
          ${rep.lastChance ? `<p class="warn">${t('results.lastChance')}</p>` : ''}
          ${rep.better ? `<p class="good">${t('results.better')}</p>` : ''}
          <table class="money">${rep.money.map((m) => `<tr><td>${t(m.label)}</td><td>${money(m.amount)}</td></tr>`).join('')}<tr class="sum"><td>${t('money.run')}</td><td>${money(run.money)}</td></tr></table>`}
          <div class="dmgline">${damageIcon(run.damage)}</div>
        </div>
        ${rep.failed ? '' : `<table class="standings">${table}</table>`}
      </div>
      ${rep.failed ? '' : this.tip('standings')}
      ${run.damage.body > 10 ? this.tip('damage') : ''}
      <div class="row"><button class="primary" data-next>${t('continue')}</button></div>`, null, 'run')
    if (!run.done) this.wireMenu(el)
    on(el, '[data-next]', () => (run.done ? this.runEnd() : this.routeMap()))
  }

  // Run end (D67): newspaper front page, money banked, unlocks; the profile is saved here (D51).
  runEnd() {
    const run = this.run!, end: RunEnd = run.end()
    // Commit the run's car save (money, unlocks, personal bests) to the profile.
    this.profile.cars[this.carId] = run.save
    this.persist()
    this.backdrop()
    audio.music(end.podium ? 'win' : 'lose', false, 'menu')
    audio.sfx('paper')
    const rival = run.track.field[run.track.rival].name
    const village = run.track.name, car = this.def.name
    const head = this.headline(run, end, village, car)
    const sub = end.failed ? '' : end.rival ? t('paper.rival', { rival }) : t('paper.rivalLost', { rival })
    const el = screen(html`<div class="paper">
      <div class="mast"><b>${t('paper.name')}</b><span>${new Date().toLocaleDateString(lang === 'pl' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long' })} 1998 · ${t('paper.price')}</span></div>
      <h1>${esc(head)}</h1>
      <div class="paper-body">
        ${this.photo ? `<img class="photo" src="${this.photo}" alt="">` : '<div class="photo"></div>'}
        <div>
          <p class="sub">${esc(sub)}</p>
          ${end.position ? `<p>${t('end.position')}: <b>P${end.position}</b></p>` : ''}
          <table class="money">${end.bonuses.map((b) => `<tr><td>${t(b.label)}</td><td>${money(b.amount)}</td></tr>`).join('')}<tr class="sum"><td>${t('end.banked', { car: esc(car) })}</td><td>${money(end.banked)}</td></tr></table>
          ${end.unlocked ? `<p class="good">${t(end.unlocked === 'next' ? 'end.unlocked' : 'end.heroicOpen')}</p>` : ''}
        </div>
      </div>
      <div class="row"><button class="primary" data-garage>${t('end.garage')}</button></div>
    </div>`, null, 'run paperbg')
    on(el, '[data-garage]', () => {
      this.run = undefined
      this.garage()
    })
  }

  private headline(run: Run, end: RunEnd, village: string, car: string): string {
    const short = car.split(' ').slice(1).join(' ')
    if (end.failed === 'wreck') return t('paper.wreck', { car: short, village })
    if (end.failed === 'time') return t('paper.time', { car: short, village })
    if (end.failed) return t('paper.retire', { car: short, village })
    const hit = run.log.find((l) => l.event === 'hazard')
    if (end.position > 3 && hit) {
      const animal = { poland: 'boar', sweden: 'moose', mexico: 'goat', france: 'cow', italy: 'vespa' }[run.track.country]!
      return t('paper.animal', { animal: t(`animal.${animal}`), village })
    }
    if (end.position === 1) return run.save.up.body >= 5 ? t('paper.plywood', { car: short, village }) : t('paper.win', { car: short, village })
    if (end.position <= 3) return t('paper.podium', { car: short, village, pos: end.position })
    const wet = run.log.find((l) => l.weather !== 'dry')
    if (wet) return t('paper.weather', { village, weather: t(`weather.${wet.weather}`).toLowerCase() })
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
      s.vibration = !s.vibration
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

  // Dev drive (?stage=italy-03&car=ae86&rev=1&tod=night&weather=rain&event=hazard): one stage
  // straight away, for testing and screenshots.
  dev(q: URLSearchParams) {
    const stageId = q.get('stage')!
    const country = this.data.countries.find((c) => stageId.startsWith(c.id))!
    const track = this.data.tracks.find((tr) => tr.country === country.id)!
    this.carId = q.get('car') ?? this.carId
    this.run = new Run(this.data, track, this.def, structuredClone(this.save), Number(q.get('heroic') ?? 0), 7)
    const row = track.map.findIndex((r) => r.some((n) => n.stage === stageId))
    this.run.row = Math.max(0, row)
    this.run.node = { stage: stageId, rev: q.get('rev') === '1', type: 'stage', next: [] }
    this.run.conditions = { weather: (q.get('weather') as never) ?? 'dry', tod: (q.get('tod') as never) ?? 'day', event: q.get('event') ? { kind: q.get('event') as never, at: 0.1 } : undefined }
    if (q.get('damage')) this.run.damage = { body: 50, engine: 50, susp: 50, tyres: 50 } as Damage
    this.drive()
  }
}
