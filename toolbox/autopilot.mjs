// Balance runner (D97, D120): the autopilot drives whole races headless with the real car physics,
// run rules and card picks, and prints what balance depends on: race time against the field leader,
// damage at the finish, money per race, podiums. A measuring tool, not a test suite (D6).
// Run: npm run autopilot -- races [car] [skill] [level]   every road once, no cards (pace and damage)
//      npm run autopilot -- runs <car> <skill> <level> [tier] [touch]   every track once with cards
//      npm run autopilot -- career <car> <skill> <touch>   a whole normal campaign: retry until a podium,
//      spend the wallet on the cheapest upgrade or team perk after every race; touch = time penalty
//      for phone steering
import fs from 'node:fs'
import { createServer } from 'vite'
import * as THREE from 'three'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const load = (m) => server.ssrLoadModule(m)
const { Track } = await load('/src/track.ts')
const { Car, carLook } = await load('/src/car.ts')
const { Autopilot, SKILLS } = await load('/src/autopilot.ts')
const { STEP } = await load('/src/stage/road.ts')
const { pace } = await load('/src/stage/generate.ts')
const { Run, ZONES } = await load('/src/run.ts')
const { newCar } = await load('/src/profile.ts')
const { rng } = await load('/src/ps1.ts')

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const cars = read('public/data/cars.json'), countries = read('public/data/countries.json'), tracks = read('public/data/tracks.json')
const cards = read('public/data/cards.json'), shop = read('public/data/shop.json'), rules = read('public/data/rules.json')
const roads = new Map(tracks.map((t) => [t.road, read(`public/data/roads/${t.road}.json`)]))
const data = { cars, countries, tracks, cards, shop, rules, roads }
const looks = Object.fromEntries(cars.map((c) => [c.id, carLook(read(`public/data/cars/${c.id}.json`), new THREE.Texture())]))
const DT = 1 / 240

// Card rule: a repair when a zone is badly hurt, else the first card that is not a devil's deal.
function pickCard(run, offers, damage, punctured) {
  const hurt = Math.max(...ZONES.map((z) => damage[z]))
  const repair = offers.find((id) => run.card(id).repair)
  if (repair && (hurt > 45 || (run.card(repair).repair.puncture && punctured))) return repair
  return offers.find((id) => !run.card(id).repair && run.card(id).kind !== 'devil') ?? offers[0]
}

// Drive one race; with a run, splits pay and cards are picked as in the game. Returns the result.
function drive(road, country, def, run, skill, fx = run?.fx() ?? {}, weather = run?.conditions.weather ?? 'dry') {
  const track = new Track(road, country, {})
  const car = new Car(track, def, looks)
  car.setSpec(def, fx)
  car.dmgRules = rules.damage
  car.idx = track.startIdx
  car.reset()
  car.rand = rng(run ? run.seed * 31 : 1)
  car.weatherGrip = { tarmac: rules.weather.grip[weather], loose: rules.weather.loose[weather] }
  const grip = (0.8 + 0.1 * def.grip) * (1 + (fx.grip ?? 0)) * car.weatherGrip.tarmac
  const ap = new Autopilot(track, car, SKILLS[skill] ?? skill, grip)
  const p = pace(road, country), splits = road.splits ?? []
  // The pot (D137): lost on a hit (as in the game) or a trip back onto the road.
  if (run) {
    car.onDamage = (add, lx, lz, speed) => (add.body > 0.6 || (add.body > 0 && speed > 4)) && run.hit()
    car.onReset = () => run.hit()
  }
  let t = 0, top = 0, drift = 0, resets = 0, k = 0, sector = { top: 0, drift: 0 }, from = track.startIdx * STEP
  const end = track.finishIdx * STEP
  while (t < 2400 && !car.wrecked) {
    const lat = Math.abs(car.lateral), s0 = car.s
    car.step(DT, ap.input(DT))
    run?.drive(car.s - s0, DT)
    if (lat > 15 && Math.abs(car.lateral) < 2) resets++
    t += DT
    top = Math.max(top, car.speed)
    sector.top = Math.max(sector.top, car.speed)
    const slip = (Math.abs(car.slip) * 180) / Math.PI
    if (slip > 10 && car.speed > 8) {
      drift += slip * DT
      sector.drift += slip * DT
    }
    if (run && k < splits.length && car.s >= splits[k]) {
      const share = p.t[Math.round(splits[k] / STEP)] / p.t[p.finish]
      const rep = run.split({ k, time: t, share, field: [], ...sector, km: (splits[k] - from) / 1000 }, car.damage, 0, p.vmax)
      for (const z of ZONES) car.damage[z] = Math.max(0, car.damage[z] - rep.patch)
      const c = run.take(pickCard(run, run.offers(k, rep.better, car.damage, car.punctured), car.damage, car.punctured))
      if (c.repair) {
        for (const z of ZONES) car.damage[z] = Math.max(0, car.damage[z] - (c.repair[z] ?? 0))
        if (c.repair.puncture) car.punctured = false
      }
      car.setSpec(def, run.fx())
      from = splits[k]
      sector = { top: 0, drift: 0 }
      k++
    }
    if (car.wrecked && run?.forgive()) {
      car.wrecked = false
      car.damage.body = 85
      car.reset()
    }
    if (car.s >= end) break
  }
  track.dispose()
  const wrecked = car.wrecked || t >= 2400
  return { time: wrecked ? Infinity : t, top, drift, smoke: 0, damage: { ...car.damage }, wrecked, retired: false, resets, punctured: car.punctured }
}

const country = (tr) => countries.find((c) => c.id === tr.country)
const pct = (a) => `${(100 * a).toFixed(1)}%`
const [mode = 'races', ...args] = process.argv.slice(2)

if (mode === 'races') {
  const [carId, skill = 'good', level = '0'] = args
  const lv = Number(level), up = { engine: lv, gearbox: lv, suspension: lv, tyres: lv, body: lv, unique: 0 }
  for (const def of cars.filter((c) => !carId || c.id === carId)) {
    console.log(`\n${def.name}, skill ${skill}, upgrade level ${lv}, no cards: time / reference, body damage at the finish`)
    for (const tr of tracks) {
      const run = new Run(data, tr, def, { ...newCar(), up }, 0, 1)
      const r = drive(run.road, country(tr), def, undefined, skill, run.fx(), 'dry')
      console.log(`${String(tr.no).padStart(2)} ${tr.name.padEnd(22)} ${r.wrecked ? 'WRECKED'.padEnd(8) : pct(r.time / run.road.ref).padEnd(8)} leader ${pct(run.leaderTime() / run.road.ref)}  body ${r.damage.body.toFixed(0)}%  engine ${r.damage.engine.toFixed(0)}%  susp ${r.damage.susp.toFixed(0)}%  resets ${r.resets}  ${(r.time / 60).toFixed(1)} min${r.punctured ? ' punctured' : ''}`)
    }
  }
}

// One race with cards; time × touch for phone steering.
function race(run, def, skill, touch) {
  const r = drive(run.road, country(run.track), def, run, skill)
  return { ...run.end({ ...r, time: r.time * touch }), body: r.damage.body }
}

if (mode === 'runs') {
  const [carId = 'golf', skill = 'good', level = '0', tierArg = '0', touchArg = '1'] = args
  const def = cars.find((c) => c.id === carId), lv = Number(level), tier = Number(tierArg), touch = Number(touchArg)
  const save = { ...newCar(), up: { engine: lv, gearbox: lv, suspension: lv, tyres: lv, body: lv, unique: Math.min(3, lv) } }
  let total = 0, podiums = 0
  for (const tr of tracks) {
    const run = new Run(data, tr, def, structuredClone(save), tier, 1000 + tr.no)
    const end = race(run, def, skill, touch)
    total += end.banked
    if (end.podium) podiums++
    console.log(`${String(tr.no).padStart(2)} ${tr.name.padEnd(22)} ${end.failed ? `FAILED (${end.failed})` : `P${end.position}`.padEnd(4)}  body ${end.body.toFixed(0)}%  banked $${end.banked}  cards ${Object.entries(run.cards).map(([id, l]) => `${id}${l > 1 ? ` ${l}` : ''}`).join(', ')}`)
  }
  console.log(`${def.name} ${skill} level ${lv} tier ${tier} ×${touch}: ${podiums}/15 podiums, $${total} banked`)
}

if (mode === 'career') {
  const [carId = 'golf', skill = 'good', touchArg = '1.04'] = args
  const def = cars.find((c) => c.id === carId), touch = Number(touchArg)
  let save = newCar(), k = 0, runs = 0, fails = 0, earned = 0, seed = 1, minutes = 0
  const lines = [...rules.upgrades.lines, 'unique']
  const price = (l) => (l === 'unique' ? rules.upgrades.uniquePrice : rules.upgrades.price)[save.up[l]]
  const avg = () => (rules.upgrades.lines.reduce((a, l) => a + save.up[l], 0) / 5).toFixed(1)
  while (k < tracks.length && runs < 80) {
    const tr = tracks[k]
    const run = new Run(data, tr, def, structuredClone(save), 0, seed++)
    const end = race(run, def, skill, touch)
    save = run.save
    runs++
    minutes += Number.isFinite(end.time) ? end.time / 60 : run.road.ref / 60
    earned += end.banked
    if (end.failed) fails++
    console.log(`${String(tr.no).padStart(2)} ${tr.name.padEnd(22)} ${end.failed ? `FAILED (${end.failed})`.padEnd(14) : `P${end.position}`.padEnd(14)} banked $${String(end.banked).padStart(6)}  wallet $${save.wallet}  level ${avg()} (rec ${tr.level})  team ${Object.values(save.shop).reduce((a, b) => a + b, 0)}`)
    if (end.podium) k++
    // Spend: cheapest affordable upgrade or team perk first, until nothing fits.
    for (;;) {
      const ups = lines.filter((l) => save.up[l] < (l === 'unique' ? 3 : 5)).map((l) => ({ price: price(l), buy: () => save.up[l]++ }))
      const perks = shop.filter((p) => (save.shop[p.id] ?? 0) < p.price.length).map((p) => ({ price: p.price[save.shop[p.id] ?? 0], buy: () => (save.shop[p.id] = (save.shop[p.id] ?? 0) + 1) }))
      const best = [...ups, ...perks].filter((o) => o.price <= save.wallet).sort((a, b) => a.price - b.price)[0]
      if (!best) break
      save.wallet -= best.price
      best.buy()
    }
  }
  console.log(`${def.name} ${skill} ×${touch}: ${k}/15 tracks beaten in ${runs} races (${fails} failed), ${(minutes / 60).toFixed(1)} h driving, $${earned} earned, final level ${avg()}`)
}
await server.close()
