import { rng } from './ps1'
import { type CarDef, type Data, type Fx, type MapNode, type Perk, type TrackDef, type Weather, variantKey } from './data'
import type { CarSave } from './profile'

// One run = one attempt at one track (D16, design.md §5): route picks, field and standings, money,
// damage carried between stages, the service park, perks, last chance and the run end. No DOM and no
// meshes, so the autopilot (step 9) can play whole runs headless. Randomness comes only from the run
// seed (D16): same seed, same weather, events, field noise and perk offers.

export type Zone = 'body' | 'engine' | 'susp' | 'tyres'
export const ZONES: Zone[] = ['body', 'engine', 'susp', 'tyres'] // also the repair order (D43)
export type Damage = Record<Zone, number> // damage %, 0 = new; body at 100 = wreck

export type TimeOfDay = 'day' | 'dawn' | 'dusk' | 'night'
export type EventKind = 'hazard' | 'fogbank' | 'shower' | 'lostpage' | 'tree'
export type StageEvent = { kind: EventKind; at: number } // at: share of the stage, 0.3–0.8
export type Conditions = { weather: Weather; tod: TimeOfDay; event?: StageEvent }
export type Forecast = { kind: Weather; chance: number }

export type ActivePerk = { id: string; left: number } // stages left; Infinity = whole run
export type StageResult = {
  time: number // s, launch control included
  top: number // top speed, m/s
  drift: number // sliding angle × time, deg·s
  smoke: number // long drifts (Smoke show)
  damage: Damage
  wrecked: boolean
  retired: boolean
}
export type Standing = { name: string; nat: string; total: number; last: number; player?: boolean; rival?: boolean }
export type StageReport = {
  time: number
  leader: number
  position: number // on the stage, 1–10
  overall: number
  standings: Standing[]
  money: { label: string; amount: number }[]
  pb?: { old?: number }
  lastChance: boolean
  better: number // perk offer quality: 0 = 3 offers, 1+ = 4 offers
  failed?: 'wreck' | 'time' | 'retire'
}
export type ServiceReport = { free: Damage; paid: Damage; cost: number; covered: number; left: Damage; repairStop: boolean; noRepair: boolean }
export type RunEnd = { position: number; podium: boolean; rival: boolean; bonuses: { label: string; amount: number }[]; banked: number; failed?: string; unlocked?: string }

const hash = (...k: (string | number)[]) => k.join('|').split('').reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)
const zero = (): Damage => ({ body: 0, engine: 0, susp: 0, tyres: 0 })

export class Run {
  row = 0
  node: MapNode | null = null
  path: number[] = [] // picked node index per row
  money = 0
  damage = zero()
  perks: ActivePerk[] = []
  lastChance = false
  repairSpend = 0
  paidRepair = 0 // repairs paid from run money so far (Shoestring trigger needs none)
  cleanStages = 0
  conditions: Conditions = { weather: 'dry', tod: 'day' }
  forecasts: Forecast[][]
  totals: number[] // per field driver
  playerTotal = 0
  voucher = false // the stage just driven was a Repair voucher node
  better = 0
  log: { stage: string; position: number; time: number; wrecked?: boolean; event?: EventKind; hit?: boolean; weather: Weather }[] = []
  done = false
  failed: StageReport['failed']
  readonly trackMult: number
  readonly pull: number // side a damaged suspension pulls to

  constructor(
    readonly data: Data,
    readonly track: TrackDef,
    readonly car: CarDef,
    readonly save: CarSave,
    readonly heroic: number,
    readonly seed: number,
  ) {
    this.trackMult = 1 + data.rules.trackMoneyStep * (track.no - 1)
    this.totals = track.field.map(() => 0)
    const r = rng(hash(seed, 'forecast'))
    const odds = data.rules.weather.odds[track.country] ?? {}
    this.forecasts = track.map.map((row) =>
      row.map(() => {
        let roll = r(), kind: Weather = 'dry'
        for (const [k, p] of Object.entries(odds) as [Weather, number][]) if ((roll -= p) < 0) { kind = k; break }
        return { kind, chance: kind === 'dry' ? 1 : 0.4 + 0.1 * Math.floor(r() * 6) }
      }),
    )
    this.pull = rng(hash(seed, 'pull'))() < 0.5 ? -1 : 1
  }

  get rules() {
    return this.data.rules
  }

  get heroicMult() {
    return this.rules.heroic[this.heroic].money
  }

  // Nodes the player may pick next (indices into the current row).
  choices(): number[] {
    if (this.row === 0) return this.track.map[0].map((_, i) => i)
    return this.track.map[this.row - 1][this.path[this.row - 1]].next
  }

  // Pick a node of the current row: its weather resolves now (D64), with the time of day and event.
  pick(i: number) {
    this.path[this.row] = i
    this.node = this.track.map[this.row][i]
    const r = rng(hash(this.seed, 'stage', this.row))
    const f = this.forecasts[this.row][i]
    const weather: Weather = r() < f.chance ? f.kind : f.kind === 'rain' ? 'damp' : 'dry'
    const t = r()
    // Night only in heroic (D65): about half the stages there.
    const tod = this.heroic >= 1 && t < 0.5 ? 'night' : t < 0.6 ? 'day' : t < 0.8 ? 'dawn' : 'dusk'
    let event: StageEvent | undefined
    if (this.node.type !== 'shakedown' && r() < this.rules.eventChance) {
      const kinds: [EventKind, number][] = [['hazard', 0.35], ['tree', 0.2], ['fogbank', 0.15], ['shower', 0.15], ['lostpage', 0.15]]
      let roll = r()
      const kind = kinds.find(([, w]) => (roll -= w) < 0)?.[0] ?? 'hazard'
      event = { kind, at: 0.3 + 0.5 * r() }
    }
    this.conditions = { weather, tod, event }
  }

  get stage() {
    return this.data.stages.get(this.node!.stage)!
  }

  get variant() {
    return variantKey(this.node!.stage, this.node!.rev)
  }

  // Field leader's time for the current stage (design.md §5): the stage reference at the track's
  // recommended level, faster per heroic tier, slower in bad weather.
  leaderTime(): number {
    const st = this.stage, ref = this.node!.rev ? st.refRev : st.ref
    return ref * this.track.pace * this.rules.heroic[this.heroic].pace * this.rules.weather.field[this.conditions.weather]
  }

  fieldTimes(): number[] {
    const lead = this.leaderTime(), n = this.rules.fieldNoise
    return this.track.field.map((d, k) => lead * d.skill * (1 + n * (2 * rng(hash(this.seed, 'field', this.row, k))() - 1)))
  }

  // Everything that changes the car: trait, upgrades, unique line and active perks, summed (Fx keys
  // are added; the car turns them into multipliers).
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
    for (const p of this.perks) add(this.perk(p.id).fx)
    if (out.cleanStreak) out.topSpeed = (out.topSpeed ?? 0) + Math.min(0.05, out.cleanStreak * this.cleanStages)
    if (this.heroic >= 3) out.noteLate = (out.noteLate ?? 0) + 1 // Hungover co-driver (design.md §9)
    return out
  }

  perk(id: string): Perk {
    return this.data.perks.find((p) => p.id === id)!
  }

  // Stage finished (or failed): field, standings, money, PB, bet, last chance, offer quality.
  finish(res: StageResult, vmax: number): StageReport {
    const node = this.node!, rules = this.rules, fx = this.fx()
    const times = this.fieldTimes(), lead = Math.min(...times)
    const report: StageReport = { time: res.time, leader: lead, position: 0, overall: 0, standings: [], money: [], lastChance: false, better: 0 }
    const newDamage = ZONES.some((z) => res.damage[z] > this.damage[z] + 0.5)
    this.damage = { ...res.damage }
    if (res.wrecked || res.retired) {
      this.failed = report.failed = res.wrecked ? 'wreck' : 'retire'
      this.log.push({ stage: this.variant, position: 10, time: Infinity, wrecked: res.wrecked, event: this.conditions.event?.kind, weather: this.conditions.weather })
      this.done = true
      return report
    }
    times.forEach((t, k) => (this.totals[k] += t))
    this.playerTotal += res.time
    report.position = 1 + times.filter((t) => t < res.time).length
    const standings: Standing[] = this.track.field.map((d, k) => ({ name: d.name, nat: d.nat, total: this.totals[k], last: times[k], rival: k === this.track.rival }))
    standings.push({ name: '', nat: '', total: this.playerTotal, last: res.time, player: true })
    standings.sort((a, b) => a.total - b.total)
    report.standings = standings
    report.overall = 1 + standings.findIndex((s) => s.player)
    this.log.push({ stage: this.variant, position: report.position, time: res.time, event: this.conditions.event?.kind, weather: this.conditions.weather })

    // Money (design.md §10).
    const mult = this.trackMult * this.heroicMult
    const add = (label: string, amount: number) => {
      amount = Math.round(amount)
      if (!amount) return
      report.money.push({ label, amount })
      this.money = Math.max(0, this.money + amount)
    }
    if (node.type !== 'shakedown') {
      let base = rules.positionMoney[report.position - 1] * mult * (node.type === 'power' ? 2 : 1)
      base *= 1 + (fx.money ?? 0) + (report.position > 3 ? fx.underdog ?? 0 : 0)
      add('money.position', base)
      if (fx.sponsorDecal && report.position <= 5) add('money.decal', fx.sponsorDecal * this.trackMult)
      if (fx.smokeShow && res.smoke) add('money.smoke', Math.min(400, fx.smokeShow * res.smoke))
      if (node.type === 'bet') add(res.time <= lead * rules.bet.within ? 'money.betWon' : 'money.betLost', (res.time <= lead * rules.bet.within ? rules.bet.win : -rules.bet.lose) * this.trackMult)
      const old = this.save.pb[this.variant]
      if (old !== undefined && res.time < old) add('money.pb', rules.pbBonus * this.trackMult)
    }
    const old = this.save.pb[this.variant]
    if (old === undefined || res.time < old) {
      report.pb = { old }
      this.save.pb[this.variant] = res.time // kept on the car save object; persisted only at run end (D51)
    }

    // Last chance (D57): the first stage over 150% of the leader's time; the second fails the run,
    // unless Second wind forgives it once.
    if (res.time > lead * rules.lastChance) {
      if (!this.lastChance) this.lastChance = report.lastChance = true
      else if (this.useOnce('secondWind')) report.lastChance = true
      else {
        this.failed = report.failed = 'time'
        this.done = true
      }
    }

    // Better perk offers (D19, D59): beat the target time, the car's own trigger, after a Shakedown.
    const trig = this.car.trigger
    const own =
      (trig === 'clean' && !newDamage) ||
      (trig === 'speed' && res.top >= vmax * rules.offer.topSpeed) ||
      (trig === 'drift' && res.drift >= rules.offer.driftPerKm * (this.stage.length / 1000)) ||
      (trig === 'thrift' && this.repairSpend <= (this.save.tracks[this.track.id]?.minRepair ?? Infinity) && this.paidRepair === 0 && res.damage.body < 20)
    this.better = report.better = (res.time <= lead * rules.offer.targetTime ? 1 : 0) + (own ? 1 : 0) + (node.type === 'shakedown' ? 1 : 0)
    if (!newDamage) this.cleanStages++
    this.voucher = node.type === 'voucher'
    // Perks that last a number of stages count down.
    this.perks = this.perks.filter((p) => p.left === Infinity || --p.left > 0)
    if (this.row === this.track.rows - 1) this.done = true
    else this.row++
    return report
  }

  useOnce(key: string): boolean {
    const i = this.perks.findIndex((p) => this.perk(p.id).fx[key])
    if (i < 0) return false
    this.perks.splice(i, 1)
    return true
  }

  // Service park (D35, D36, D56): free 20% per zone, then paid repairs in order until the money runs
  // out. Heroic II and up (Private team): nothing, except a full paid repair stop after a voucher node.
  service(): ServiceReport {
    const fx = this.fx(), rules = this.rules
    const free = zero(), paid = zero()
    const repairStop = this.heroic >= 2 && this.voucher
    const noRepair = this.heroic >= 2 && !this.voucher
    let cost = 0, covered = 0
    if (!noRepair) {
      const freePct = repairStop ? 0 : rules.freeRepair + (fx.freeRepair ?? 0)
      for (const z of ZONES) {
        free[z] = Math.min(this.damage[z], freePct)
        this.damage[z] -= free[z]
      }
      let cash = fx.freeRepairCash ?? 0
      const per = rules.repairPerPct * this.trackMult * Math.max(0.2, 1 + (fx.repairCost ?? 0)) * (this.voucher ? 0.5 : 1)
      for (const z of ZONES) {
        const afford = Math.min(this.damage[z], (cash + this.money) / per)
        if (afford <= 0) continue
        const price = afford * per, fromCash = Math.min(cash, price)
        cash -= fromCash
        this.money -= price - fromCash
        covered += fromCash
        cost += price - fromCash
        paid[z] = afford
        this.damage[z] -= afford
      }
      this.money = Math.max(0, Math.round(this.money))
      this.repairSpend += cost
      this.paidRepair += cost
    }
    this.perks = this.perks.filter((p) => this.perk(p.id).dur !== 'service') // Village mechanic is used up
    return { free, paid, cost: Math.round(cost), covered: Math.round(covered), left: { ...this.damage }, repairStop, noRepair }
  }

  // 3 perk offers, 4 with a better offer (and rarer ones more likely with 2+): shared pool, the car's
  // own perks and rare devil's deals (D17, D61). Run-long perks already taken are not offered again.
  offers(): string[] {
    const r = rng(hash(this.seed, 'offer', this.row))
    const o = this.rules.offer, boost = this.better >= 2 ? 2 : 1
    const taken = new Set(this.perks.filter((p) => p.left === Infinity).map((p) => p.id))
    // Tyre compounds only where their upside applies: sticky on tarmac rallies, studs on snow.
    const surface = this.data.countries.find((c) => c.id === this.track.country)?.surface
    const fits = (p: Perk) => (p.id === 'sticky-compound' ? surface === 'tarmac' : p.id === 'studded-tyres' ? surface === 'snow' || this.track.country === 'france' : true)
    const pool = this.data.perks.filter((p) => (p.kind === 'shared' || p.kind === 'devil' || p.kind === this.car.id) && !taken.has(p.id) && (!p.night || this.heroic >= 1) && fits(p))
    const weight = (p: Perk) => (p.kind === 'devil' ? o.devilWeight * boost : p.kind === this.car.id ? o.carWeight * boost : 1)
    const out: string[] = []
    for (let n = this.better ? 4 : 3; n > 0 && pool.length; n--) {
      let roll = r() * pool.reduce((a, p) => a + weight(p), 0)
      const k = Math.max(0, pool.findIndex((p) => (roll -= weight(p)) < 0))
      out.push(pool.splice(k, 1)[0].id)
    }
    return out
  }

  take(id: string) {
    const p = this.perk(id)
    this.perks.push({ id, left: typeof p.dur === 'number' ? p.dur : Infinity })
    if (p.fx.loan) this.money += p.fx.loan
  }

  retire() {
    this.failed = 'retire'
    this.done = true
  }

  // Run end (design.md §5, §10): podium bonus, rival bonus, loan repaid; a failed run keeps the money
  // of completed stages and pays a repair bill (D23). Unlocks and records go on the car save.
  end(): RunEnd {
    const rules = this.rules, fx = this.fx(), mult = this.trackMult * this.heroicMult
    const bonuses: RunEnd['bonuses'] = []
    const rivalTotal = this.totals[this.track.rival]
    const ranked = [...this.totals, this.playerTotal].sort((a, b) => a - b)
    const position = this.failed ? 0 : 1 + ranked.indexOf(this.playerTotal)
    const podium = !this.failed && position <= 3
    const rival = !this.failed && this.playerTotal < rivalTotal
    if (podium) bonuses.push({ label: 'money.podium', amount: Math.round(rules.podiumBonus[position - 1] * mult) })
    if (rival) bonuses.push({ label: 'money.rival', amount: Math.round(rules.rivalBonus * mult) })
    if (this.failed) bonuses.push({ label: 'money.bill', amount: -Math.round(this.money * rules.failBill) })
    if (fx.repay) bonuses.push({ label: 'money.repay', amount: -fx.repay })
    const banked = this.money + bonuses.reduce((a, b) => a + b.amount, 0)
    const s = this.save
    s.wallet = Math.max(0, s.wallet + banked)
    s.runs++
    const t = (s.tracks[this.track.id] ??= { beaten: false, heroic: 0, best: 0 })
    let unlocked: string | undefined
    if (podium) {
      if (!t.beaten && this.heroic === 0) unlocked = 'next'
      if (this.heroic === 0) t.beaten = true
      else t.heroic = Math.max(t.heroic, this.heroic)
      t.minRepair = Math.min(t.minRepair ?? Infinity, this.repairSpend)
    }
    if (position && (!t.best || position < t.best)) t.best = position
    return { position, podium, rival, bonuses, banked, failed: this.failed, unlocked }
  }
}
