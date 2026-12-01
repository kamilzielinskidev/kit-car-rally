import { rng } from './ps1'
import type { Card, CarDef, Data, Fx, TrackDef, Weather } from './data'
import type { CarSave } from './profile'
import type { Split } from './session'

// One run = one attempt at one track (D120): a single road with the field scored at every split, the
// drift score paid out as money at the splits and the finish (D157), position money at the finish,
// cards picked at the splits (D122) and the race end. No DOM and no meshes, so the autopilot can
// drive whole races headless. Randomness comes only from the run seed (D16): same seed, same weather,
// events, field noise and card offers.

export type Damage = { body: number } // body damage %, 0 = new, 100 = wreck; the only zone left (D185)

export type TimeOfDay = 'day' | 'dawn' | 'dusk' | 'night'
export type EventKind = 'fogbank' | 'shower'
export type StageEvent = { kind: EventKind; at: number } // at: share of the road
export type Conditions = { weather: Weather; tod: TimeOfDay; events: StageEvent[] }

export type StageResult = {
  time: number // s
  score: number // banked drift score (D157)
  damage: Damage
  wrecked: boolean
  retired: boolean
  stats?: { best: number; top: number; longest: number; insane: number; lost: number } // for the results tally (D170)
}
export type MoneyLine = { label: string; amount: number }
export type Standing = { name: string; nat: string; score: number; player?: boolean; rival?: boolean }
// better: rarer cards next, for leading the field's score there (D157).
export type SplitReport = { k: number; score: number; position: number; ahead: boolean; better: boolean; money: MoneyLine[]; patch: number }
export type RunEnd = {
  time: number
  score: number
  leader: number // the field's best score
  position: number // 0 when failed
  podium: boolean
  rival: boolean
  standings: Standing[]
  money: MoneyLine[] // the finish's own lines; split money is already in `earned`
  earned: number // all money of the race, split money included
  banked: number
  failed?: 'wreck' | 'retire'
  unlocked?: 'next' | 'heroic'
  pb?: { old?: number }
}

const hash = (...k: (string | number)[]) => k.join('|').split('').reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)

export class Run {
  money = 0 // earned this race (paid at the splits)
  private rate = 1 // money multiplier from track, tier, cards and perks
  cards: Record<string, number> = {} // card id → level
  splits: SplitReport[] = []
  rerolls: number
  forgiven = 0 // wrecks survived (Second wind, Insurance)
  done = false
  failed?: RunEnd['failed']
  readonly conditions: Conditions
  readonly trackMult: number
  private lastScore = 0 // banked score at the last split
  private field?: number[][]
  private offered: string[] = [] // the cards on show now
  private declined = new Set<string>() // offered and passed over: not offered again this race (D185)

  constructor(
    readonly data: Data,
    readonly track: TrackDef,
    readonly car: CarDef,
    readonly save: CarSave,
    readonly heroic: number,
    readonly seed: number,
  ) {
    const rules = data.rules
    this.trackMult = 1 + rules.trackMoneyStep * (track.no - 1)
    this.rerolls = this.shop('reroll')
    // Weather, time of day and road events are new on every attempt (D128).
    const r = rng(hash(seed, 'conditions'))
    let roll = r(), weather: Weather = 'dry'
    for (const [k, p] of Object.entries(rules.weather.odds[track.country] ?? {}) as [Weather, number][]) if ((roll -= p) < 0) { weather = k; break }
    const t = r()
    // Night only in heroic (D65): about half the races there.
    const tod: TimeOfDay = this.heroic >= 1 && t < 0.5 ? 'night' : t < 0.6 ? 'day' : t < 0.8 ? 'dawn' : 'dusk'
    // One event in each of n equal slots of the road, clear of its first and last 6%: a shower only
    // when the forecast says damp, otherwise a fog bank; the race intro names them (D185).
    const [lo, hi] = rules.events, n = lo + Math.floor(r() * (hi - lo + 1)), events: StageEvent[] = []
    for (let k = 0; k < n; k++) {
      const kind: EventKind = weather === 'damp' && r() < 0.5 ? 'shower' : 'fogbank'
      events.push({ kind, at: 0.06 + (0.88 * (k + 0.2 + 0.6 * r())) / n })
    }
    this.conditions = { weather, tod, events }
    this.refresh()
    // Head start (D125): free common cards before the start.
    for (let k = 0; k < this.shop('head-start'); k++) {
      const pool = data.cards.filter((c) => c.kind === 'shared' && c.rarity === 1 && !c.night && !c.surface && !this.cards[c.id])
      this.cards[pool[Math.floor(r() * pool.length)].id] = 1
    }
  }

  get rules() {
    return this.data.rules
  }

  get road() {
    return this.data.roads.get(this.track.road)! // fetched before the run starts (loadRoad)
  }

  get mult() {
    return this.trackMult * this.rules.heroic[this.heroic].money
  }

  // Level of a permanent shop perk on this car (D125).
  shop(id: string) {
    return this.save.shop[id] ?? 0
  }

  private per(id: string) {
    return this.shop(id) * (this.data.shop.find((p) => p.id === id)?.per ?? 0)
  }

  card(id: string): Card {
    return this.data.cards.find((c) => c.id === id)!
  }

  // The field's score at each split and the finish (D157): the road's reference score per sector
  // (the drift autopilot's) × the track's leader factor × each driver's share, higher per heroic tier,
  // lower in bad weather, with noise per sector from the run seed.
  fieldScores(): number[][] {
    if (this.field) return this.field
    const lead = (this.track.pace * this.rules.heroic[this.heroic].score) / this.rules.weather.field[this.conditions.weather], n = this.rules.fieldNoise
    return (this.field = this.track.field.map((d, k) => {
      const r = rng(hash(this.seed, 'field', k))
      let sum = 0
      return (this.road.scores ?? []).map((v) => (sum += v * lead * d.skill * (1 + n * (2 * r() - 1))))
    }))
  }

  // Everything that changes the car: trait, upgrades, unique line, cards at their level and the shop
  // perks that act on the car, summed (Fx keys are added; the car turns them into multipliers).
  fx(): Fx {
    const out: Fx = {}
    const add = (fx: Fx, k = 1) => {
      for (const [key, v] of Object.entries(fx)) out[key] = (out[key] ?? 0) + v * k
    }
    add(this.car.trait)
    const up = this.save.up
    for (const line of this.rules.upgrades.lines)
      for (const [key, steps] of Object.entries(this.rules.upgrades.fx[line])) out[key] = (out[key] ?? 0) + steps.slice(0, up[line]).reduce((a, b) => a + b, 0)
    if (up.unique) add(this.car.unique[up.unique - 1])
    for (const [id, level] of Object.entries(this.cards)) {
      const fx = this.card(id).fx
      if (fx) add(fx, this.rules.cards.level[level - 1])
    }
    add({ chainStart: this.shop('chain-starter'), chainTime: this.per('fuse') })
    // Heroic rules, stacking (D185): II halves the drift assist, III cuts the chain bar by 1 s.
    if (this.heroic >= 2) add({ driftAssist: -0.5 })
    if (this.heroic >= 3) add({ chainTime: -1 })
    return out
  }

  // Money from points scales with the track, the tier, money cards and Sponsor deal, and
  // Underdog while outside the top 3 at the last split.
  private refresh() {
    const fx = this.fx(), last = this.splits[this.splits.length - 1]
    this.rate = this.mult * (1 + (fx.money ?? 0) + this.per('sponsor-deal') + (last && last.position > 3 ? fx.underdog ?? 0 : 0))
  }

  // A split (D157): position against the field's score there, the sector's points paid out, style
  // bonuses, and the patch-up the pit crew and spare parts give (% per zone, applied by the caller).
  split(sp: Split): SplitReport {
    const { k, score } = sp, fx = this.fx(), field = this.fieldScores().map((f) => f[k])
    const position = 1 + field.filter((f) => f > score).length
    const money: MoneyLine[] = []
    const add = (label: string, amount: number) => {
      amount = Math.round(amount)
      if (amount) money.push({ label, amount })
    }
    add('money.points', (score - this.lastScore) * this.rules.points * this.rate)
    this.lastScore = score
    if (fx.sponsorDecal && position <= 5) add('money.decal', fx.sponsorDecal * this.trackMult)
    for (const m of money) this.money += m.amount
    const patch = this.per('pit-crew') + (fx.freeRepair ?? 0)
    const ahead = score > Math.max(...field)
    const report = { k, score, position, ahead, better: ahead, money, patch }
    this.splits.push(report)
    this.refresh()
    return report
  }

  // Cards on offer at a split (D122): 3 (4 with the shop's Fourth card), rarer after a strong split
  // and with Lucky draw; the shared pool, the car's own cards, devil's deals, and repairs and survival
  // cards, both more likely the more damage there is. Cards at their highest level are left out, and
  // (D185) cards passed over earlier in the race, and money cards at the first split; the second pick
  // always has a devil's deal, and a pick ahead of the leader at least one rare.
  offers(k: number, better: boolean, damage: Damage): string[] {
    const r = rng(hash(this.seed, 'offer', k, this.rerolls))
    const c = this.rules.cards, lucky = 1 + this.per('lucky-draw')
    const country = this.data.countries.find((x) => x.id === this.track.country)!
    const fits = (x: Card) =>
      (x.kind === 'shared' || x.kind === 'devil' || x.kind === 'repair' || x.kind === this.car.id) &&
      (this.cards[x.id] ?? 0) < (x.repair ? Infinity : x.max ?? 3) &&
      !this.declined.has(x.id) &&
      !(k === 0 && x.group === 'money') &&
      (!x.night || this.conditions.tod === 'night') &&
      (!x.surface || x.surface.includes(country.surface) || !!x.countries?.includes(country.id))
    const hurt = damage.body
    const weight = (x: Card) =>
      c.rarity[better ? 1 : 0][x.rarity - 1] * (x.rarity > 1 ? lucky : 1) *
      (x.kind === 'devil' ? c.devilWeight : x.kind === this.car.id ? c.carWeight : x.repair ? c.repairWeight * Math.min(3, hurt / 15) : x.group === 'survival' ? 0.3 + Math.min(2, hurt / 20) : 1)
    const pool = this.data.cards.filter(fits)
    const out: string[] = []
    const draw = (from: Card[]) => {
      let roll = r() * from.reduce((a, x) => a + weight(x), 0)
      const x = from[Math.max(0, from.findIndex((x) => (roll -= weight(x)) < 0))]
      pool.splice(pool.indexOf(x), 1)
      out.push(x.id)
    }
    const devils = pool.filter((x) => x.kind === 'devil')
    if (k === 1 && devils.length) draw(devils)
    for (let n = 3 + this.shop('fourth-card') - out.length; n > 0 && pool.length; n--) draw(pool)
    const rare = pool.filter((x) => x.rarity > 1)
    if (better && rare.length && !out.some((id) => this.card(id).rarity > 1)) {
      out.pop()
      draw(rare)
    }
    return (this.offered = out)
  }

  private decline(but?: string) {
    for (const id of this.offered) if (id !== but && !this.card(id).repair) this.declined.add(id)
  }

  reroll(): boolean {
    if (this.rerolls <= 0) return false
    this.rerolls--
    this.decline()
    return true
  }

  // Take a card: a level up, or an instant repair the caller applies to the car.
  take(id: string): Card {
    const c = this.card(id)
    this.decline(id)
    if (!c.repair) this.cards[id] = (this.cards[id] ?? 0) + 1
    this.refresh()
    return c
  }

  // A wreck the car survives at a little body left: once per Second wind, once with Insurance.
  forgive(): boolean {
    const lives = (this.cards['second-wind'] ? 1 : 0) + this.shop('insurance')
    if (this.forgiven >= lives) return false
    this.forgiven++
    return true
  }

  retire() {
    this.failed = 'retire'
    this.done = true
  }

  // Race end (design.md §5, §10, D157): the finish pays the last sector's points and the final
  // position, plus the podium and rival bonuses and a best score. A wreck or a retirement keeps the
  // split money (D123) and loses the last sector's points. Everything goes to the car's wallet; unlocks
  // and records go on the car save.
  end(res: StageResult): RunEnd {
    const rules = this.rules, fx = this.fx(), mult = this.mult
    this.done = true
    if (res.wrecked) this.failed = 'wreck'
    if (res.retired) this.failed ??= 'retire'
    const totals = this.fieldScores().map((f) => f[f.length - 1] ?? 0)
    const standings: Standing[] = this.track.field.map((d, k) => ({ name: d.name, nat: d.nat, score: totals[k], rival: k === this.track.rival }))
    if (!this.failed) standings.push({ name: '', nat: '', score: res.score, player: true })
    standings.sort((a, b) => b.score - a.score)
    const position = this.failed ? 0 : 1 + standings.findIndex((s) => s.player)
    const podium = position > 0 && position <= 3
    const rival = !this.failed && res.score > totals[this.track.rival]
    const money: MoneyLine[] = []
    const add = (label: string, amount: number) => {
      amount = Math.round(amount)
      if (amount) money.push({ label, amount })
    }
    const s = this.save
    let pb: RunEnd['pb']
    if (!this.failed) {
      add('money.points', (res.score - this.lastScore) * rules.points * this.rate)
      add('money.finish', rules.positionMoney[position - 1] * rules.finishMoney * mult * (1 + (fx.money ?? 0) + this.per('sponsor-deal')))
      if (podium) add('money.podium', rules.podiumBonus[position - 1] * mult)
      if (rival) add('money.rival', rules.rivalBonus * mult)
      const old = s.pb[this.track.id]
      if (old === undefined || res.score > old) {
        if (old !== undefined) add('money.pb', rules.pbBonus * this.trackMult)
        pb = { old }
        s.pb[this.track.id] = Math.round(res.score)
      }
    }
    const earned = this.money + money.reduce((a, m) => a + m.amount, 0)
    const banked = Math.max(0, earned)
    s.wallet += banked
    s.runs++
    const t = (s.tracks[this.track.id] ??= { beaten: false, heroic: 0, best: 0 })
    let unlocked: RunEnd['unlocked']
    if (podium) {
      if (!t.beaten && this.heroic === 0) unlocked = this.track.no < this.data.tracks.length ? 'next' : 'heroic'
      if (this.heroic === 0) t.beaten = true
      else t.heroic = Math.max(t.heroic, this.heroic)
    }
    if (position && (!t.best || position < t.best)) t.best = position
    return { time: res.time, score: res.score, leader: Math.max(...totals), position, podium, rival, standings, money, earned, banked, failed: this.failed, unlocked, pb }
  }
}
