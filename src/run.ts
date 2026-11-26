import { rng } from './ps1'
import type { Card, CarDef, Data, Fx, TrackDef, Weather } from './data'
import type { CarSave } from './profile'
import type { Split } from './session'

// One run = one attempt at one track (D120): a single long road with the field timed at every
// split, a money pot that grows while driving clean and is banked at the splits (D137), position money
// at the finish, cards picked at the splits (D122) and the race end. No DOM and no meshes, so the autopilot can drive whole races headless. Randomness comes
// only from the run seed (D16): same seed, same weather, events, field noise and card offers.

export type Zone = 'body' | 'engine' | 'susp' | 'tyres'
export const ZONES: Zone[] = ['body', 'engine', 'susp', 'tyres']
export type Damage = Record<Zone, number> // damage %, 0 = new; body at 100 = wreck

export type TimeOfDay = 'day' | 'dawn' | 'dusk' | 'night'
export type EventKind = 'hazard' | 'fogbank' | 'shower' | 'lostpage' | 'tree'
export type StageEvent = { kind: EventKind; at: number } // at: share of the road
export type Conditions = { weather: Weather; tod: TimeOfDay; events: StageEvent[] }

export type StageResult = {
  time: number // s
  top: number // top speed, m/s
  drift: number // sliding angle × time, deg·s
  smoke: number // long drifts (Smoke show)
  damage: Damage
  wrecked: boolean
  retired: boolean
}
export type MoneyLine = { label: string; amount: number }
export type Standing = { name: string; nat: string; time: number; player?: boolean; rival?: boolean }
// better: rarer cards next, for beating the leader there or the car's own trigger (D32).
export type SplitReport = { k: number; time: number; position: number; ahead: boolean; better: boolean; money: MoneyLine[]; patch: number }
export type RunEnd = {
  time: number
  leader: number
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
const EVENTS: [EventKind, number][] = [['hazard', 0.35], ['tree', 0.2], ['fogbank', 0.15], ['shower', 0.15], ['lostpage', 0.15]]

export class Run {
  money = 0 // earned this race (banked)
  pot = 0 // on the road, not yet banked; a hit loses it (D137)
  clean = 0 // s since the last hit
  private rate = 1 // pot money multiplier from track, tier, cards and perks
  cards: Record<string, number> = {} // card id → level
  splits: SplitReport[] = []
  rerolls: number
  forgiven = 0 // wrecks survived (Second wind, Insurance)
  cleanSplits = 0
  done = false
  failed?: RunEnd['failed']
  readonly conditions: Conditions
  readonly trackMult: number
  readonly pull: number // side a damaged suspension pulls to
  private lastDamage: Damage = { body: 0, engine: 0, susp: 0, tyres: 0 }
  private lastSmoke = 0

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
    this.pull = rng(hash(seed, 'pull'))() < 0.5 ? -1 : 1
    this.rerolls = this.shop('reroll')
    // Weather, time of day and road events are new on every attempt (D128).
    const r = rng(hash(seed, 'conditions'))
    let roll = r(), weather: Weather = 'dry'
    for (const [k, p] of Object.entries(rules.weather.odds[track.country] ?? {}) as [Weather, number][]) if ((roll -= p) < 0) { weather = k; break }
    const t = r()
    // Night only in heroic (D65): about half the races there.
    const tod: TimeOfDay = this.heroic >= 1 && t < 0.5 ? 'night' : t < 0.6 ? 'day' : t < 0.8 ? 'dawn' : 'dusk'
    // One event in each of n equal slots of the road, clear of its first and last 6%.
    const [lo, hi] = rules.events, n = lo + Math.floor(r() * (hi - lo + 1)), events: StageEvent[] = []
    for (let k = 0; k < n; k++) {
      let w = r()
      const kind = EVENTS.find(([, p]) => (w -= p) < 0)?.[0] ?? 'hazard'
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

  // Field leader's time for the road (design.md §5): its reference at the track's recommended level,
  // faster per heroic tier, slower in bad weather.
  leaderTime(): number {
    return this.road.ref * this.track.pace * this.rules.heroic[this.heroic].pace * this.rules.weather.field[this.conditions.weather]
  }

  fieldTimes(): number[] {
    const lead = this.leaderTime(), n = this.rules.fieldNoise
    return this.track.field.map((d, k) => lead * d.skill * (1 + n * (2 * rng(hash(this.seed, 'field', k))() - 1)))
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
    for (const line of this.rules.upgrades.lines) {
      const [key, steps] = this.rules.upgrades.fx[line]
      out[key] = (out[key] ?? 0) + steps.slice(0, up[line]).reduce((a, b) => a + b, 0)
    }
    if (up.unique) add(this.car.unique[up.unique - 1])
    for (const [id, level] of Object.entries(this.cards)) {
      const fx = this.card(id).fx
      if (fx) add(fx, this.rules.cards.level[level - 1])
    }
    add({ notesAhead: this.per('seasoned-co-driver'), puncture: -this.per('puncture-proof') })
    if (out.cleanStreak) out.topSpeed = (out.topSpeed ?? 0) + Math.min(0.05, out.cleanStreak * this.cleanSplits)
    if (this.heroic >= 3) out.noteLate = (out.noteLate ?? 0) + 1 // Hungover co-driver (design.md §9)
    return out
  }

  // The pot (D137): money per km driven, ×1 more for every `step` s without a hit, up to `max`.
  get potMult() {
    return Math.min(this.rules.pot.max, 1 + Math.floor(this.clean / this.rules.pot.step))
  }

  drive(metres: number, dt: number) {
    this.clean += dt
    if (metres > 0) this.pot += (metres / 1000) * this.rules.pot.perKm * this.potMult * this.rate
  }

  // A dent or a trip back onto the road: the pot is gone and the multiplier starts again.
  hit() {
    this.pot = 0
    this.clean = 0
  }

  // Money from the road scales with the track, the tier, money cards and Sponsor deal, and
  // Underdog while outside the top 3 at the last split.
  private refresh() {
    const fx = this.fx(), last = this.splits[this.splits.length - 1]
    this.rate = this.mult * (1 + (fx.money ?? 0) + this.per('sponsor-deal') + (last && last.position > 3 ? fx.underdog ?? 0 : 0))
  }

  // A split (D124, D137): position against the field there, the pot banked, style bonuses, and the
  // patch-up the pit crew and spare parts give (% per zone, applied by the caller).
  split(sp: Split, damage: Damage, smoke: number, vmax: number): SplitReport {
    const { k, time, share } = sp, fx = this.fx(), field = this.fieldTimes().map((t) => t * share)
    const position = 1 + field.filter((t) => t < time).length
    const money: MoneyLine[] = []
    const add = (label: string, amount: number) => {
      amount = Math.round(amount)
      if (amount) money.push({ label, amount })
    }
    add('money.pot', this.pot)
    this.pot = 0
    const clean = !Object.keys(damage).some((z) => damage[z as keyof Damage] > this.lastDamage[z as keyof Damage] + 0.5)
    if (clean) this.cleanSplits++
    if (fx.sponsorDecal && position <= 5) add('money.decal', fx.sponsorDecal * this.trackMult)
    if (fx.smokeShow && smoke > this.lastSmoke) add('money.smoke', Math.min(400, fx.smokeShow * (smoke - this.lastSmoke)))
    this.lastSmoke = smoke
    for (const m of money) this.money += m.amount
    const patch = this.per('pit-crew') + (fx.freeRepair ?? 0)
    this.lastDamage = { ...damage }
    for (const z of Object.keys(damage) as (keyof Damage)[]) this.lastDamage[z] = Math.max(0, damage[z] - patch)
    const ahead = time < Math.min(...field), trig = this.car.trigger
    const own = (trig === 'clean' && clean) || (trig === 'speed' && sp.top >= vmax * 0.9) || (trig === 'drift' && sp.drift >= 60 * sp.km) || (trig === 'thrift' && damage.body < 20)
    const report = { k, time, position, ahead, better: ahead || own, money, patch }
    this.splits.push(report)
    this.refresh()
    return report
  }

  // Cards on offer at a split (D122): 3 (4 with the shop's Fourth card), rarer after a strong split
  // and with Lucky draw; the shared pool, the car's own cards, devil's deals and
  // repairs (more likely the more damage there is, a spare wheel with a puncture). Cards at their highest level are left out.
  offers(k: number, better: boolean, damage: Damage, punctured = false): string[] {
    const r = rng(hash(this.seed, 'offer', k, this.rerolls))
    const c = this.rules.cards, lucky = 1 + this.per('lucky-draw')
    const country = this.data.countries.find((x) => x.id === this.track.country)!
    const fits = (x: Card) =>
      (x.kind === 'shared' || x.kind === 'devil' || x.kind === 'repair' || x.kind === this.car.id) &&
      (this.cards[x.id] ?? 0) < (x.repair ? Infinity : x.max ?? 3) &&
      (!x.night || this.conditions.tod === 'night') &&
      (!x.surface || x.surface.includes(country.surface) || !!x.countries?.includes(country.id))
    const hurt = Math.max(damage.body, (damage.engine + damage.susp + damage.tyres) / 2)
    const weight = (x: Card) =>
      c.rarity[better ? 1 : 0][x.rarity - 1] * (x.rarity > 1 ? lucky : 1) *
      (x.kind === 'devil' ? c.devilWeight : x.kind === this.car.id ? c.carWeight : x.repair ? c.repairWeight * (punctured && x.repair.puncture ? 4 : Math.min(3, hurt / 15)) : 1)
    const pool = this.data.cards.filter(fits)
    const out: string[] = []
    for (let n = 3 + this.shop('fourth-card'); n > 0 && pool.length; n--) {
      let roll = r() * pool.reduce((a, x) => a + weight(x), 0)
      const i = Math.max(0, pool.findIndex((x) => (roll -= weight(x)) < 0))
      out.push(pool.splice(i, 1)[0].id)
    }
    return out
  }

  reroll(): boolean {
    if (this.rerolls <= 0) return false
    this.rerolls--
    return true
  }

  // Take a card: a level up, or an instant repair the caller applies to the car.
  take(id: string): Card {
    const c = this.card(id)
    if (!c.repair) this.cards[id] = (this.cards[id] ?? 0) + 1
    // A repair also lowers the mark the next split's clean check compares against.
    else for (const z of Object.keys(this.lastDamage) as (keyof Damage)[]) this.lastDamage[z] = Math.max(0, this.lastDamage[z] - (c.repair[z] ?? 0))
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

  // Race end (design.md §5, §10): the finish pays by final position, plus the podium and rival
  // bonuses and a personal best. A wreck or a retirement keeps the banked money (D123) and loses the
  // pot. Everything goes to the car's wallet; unlocks and records go on the car save.
  end(res: StageResult): RunEnd {
    const rules = this.rules, fx = this.fx(), mult = this.mult
    this.done = true
    if (res.wrecked) this.failed = 'wreck'
    if (res.retired) this.failed ??= 'retire'
    const times = this.fieldTimes()
    const standings: Standing[] = this.track.field.map((d, k) => ({ name: d.name, nat: d.nat, time: times[k], rival: k === this.track.rival }))
    if (!this.failed) standings.push({ name: '', nat: '', time: res.time, player: true })
    standings.sort((a, b) => a.time - b.time)
    const position = this.failed ? 0 : 1 + standings.findIndex((s) => s.player)
    const podium = position > 0 && position <= 3
    const rival = !this.failed && res.time < times[this.track.rival]
    const money: MoneyLine[] = []
    const add = (label: string, amount: number) => {
      amount = Math.round(amount)
      if (amount) money.push({ label, amount })
    }
    const s = this.save
    let pb: RunEnd['pb']
    if (!this.failed) {
      add('money.finish', rules.positionMoney[position - 1] * rules.finishMoney * mult * (1 + (fx.money ?? 0) + this.per('sponsor-deal')))
      if (podium) add('money.podium', rules.podiumBonus[position - 1] * mult)
      if (rival) add('money.rival', rules.rivalBonus * mult)
      const old = s.pb[this.track.id]
      if (old === undefined || res.time < old) {
        if (old !== undefined) add('money.pb', rules.pbBonus * this.trackMult)
        pb = { old }
        s.pb[this.track.id] = res.time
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
    return { time: res.time, leader: Math.min(...times), position, podium, rival, standings, money, earned, banked, failed: this.failed, unlocked, pb }
  }
}
