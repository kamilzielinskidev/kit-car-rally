// Balance runner (D97, D120, D157): the drift autopilot drives whole races headless with the real car
// physics, drift score, run rules and card picks, and prints what balance depends on: score against
// the field leader, damage at the finish, money per race, podiums. A measuring tool, not a test suite (D6).
// Run: npm run autopilot -- races [car] [skill] [level]   every road once, no cards (score and damage)
//      npm run autopilot -- runs <car> <skill> <level> [tier] [touch]   every track once with cards
//      npm run autopilot -- career <car> <skill> <touch>   a whole normal campaign: retry until a podium,
//      spend the wallet on the cheapest upgrade or team perk after every race; touch = score penalty
//      for phone steering (score ÷ touch)
import fs from 'node:fs'
import { createServer } from 'vite'
import * as THREE from 'three'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const load = (m) => server.ssrLoadModule(m)
const { Track } = await load('/src/track.ts')
const { Car, carLook } = await load('/src/car.ts')
const { Autopilot, SKILLS, race: drift } = await load('/src/autopilot.ts')
const { Score } = await load('/src/score.ts')
const { Run, ZONES } = await load('/src/run.ts')
const { newCar } = await load('/src/profile.ts')
const { rng } = await load('/src/ps1.ts')

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const cars = read('public/data/cars.json'), countries = read('public/data/countries.json'), tracks = read('public/data/tracks.json')
const cards = read('public/data/cards.json'), shop = read('public/data/shop.json'), rules = read('public/data/rules.json')
const roads = new Map(tracks.map((t) => [t.road, read(`public/data/roads/${t.road}.json`)]))
const data = { cars, countries, tracks, cards, shop, rules, roads }
const looks = Object.fromEntries(cars.map((c) => [c.id, carLook(read(`public/data/cars/${c.id}.json`), new THREE.Texture())]))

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
  const score = new Score(track, fx)
  const split = (k) => {
    const rep = run.split({ k, time: 0, score: score.banked, field: [] })
    for (const z of ZONES) car.damage[z] = Math.max(0, car.damage[z] - rep.patch)
    const c = run.take(pickCard(run, run.offers(k, rep.better, car.damage, car.punctured), car.damage, car.punctured))
    if (c.repair) {
      for (const z of ZONES) car.damage[z] = Math.max(0, car.damage[z] - (c.repair[z] ?? 0))
      if (c.repair.puncture) car.punctured = false
    }
    car.setSpec(def, (score.fx = run.fx()))
  }
  const r = drift(track, car, new Autopilot(track, car, SKILLS[skill] ?? skill, grip), score, road.splits ?? [], run && split)
  track.dispose()
  return { time: r.time, score: r.score, damage: { ...car.damage }, wrecked: !Number.isFinite(r.time), retired: false, resets: r.resets, punctured: car.punctured }
}

const country = (tr) => countries.find((c) => c.id === tr.country)
const pct = (a) => `${(100 * a).toFixed(1)}%`
const [mode = 'races', ...args] = process.argv.slice(2)

if (mode === 'races') {
  const [carId, skill = 'good', level = '0'] = args
  const lv = Number(level), up = { angle: lv, engine: lv, diff: lv, suspension: lv, body: lv, unique: 0 }
  for (const def of cars.filter((c) => !carId || c.id === carId)) {
    console.log(`\n${def.name}, skill ${skill}, upgrade level ${lv}, no cards: score / the leader's, body damage at the finish`)
    for (const tr of tracks) {
      const run = new Run(data, tr, def, { ...newCar(), up }, 0, 1)
      const r = drive(run.road, country(tr), def, undefined, skill, run.fx(), 'dry')
      const field = run.fieldScores().map((f) => f[f.length - 1]), place = 1 + field.filter((f) => f > r.score).length
      const ref = (run.road.scores ?? []).reduce((a, b) => a + b, 0)
      console.log(`${String(tr.no).padStart(2)} ${tr.name.padEnd(22)} ${r.wrecked ? 'WRECKED'.padEnd(8) : pct(r.score / Math.max(...field)).padEnd(8)} P${place}  ${Math.round(r.score)} pts (${pct(r.score / ref)} of the reference)  body ${r.damage.body.toFixed(0)}%  engine ${r.damage.engine.toFixed(0)}%  susp ${r.damage.susp.toFixed(0)}%  resets ${r.resets}  ${(r.time / 60).toFixed(1)} min${r.punctured ? ' punctured' : ''}`)
    }
  }
}

// One race with cards; score ÷ touch for phone steering.
function race(run, def, skill, touch) {
  const r = drive(run.road, country(run.track), def, run, skill)
  return { ...run.end({ ...r, score: r.score / touch }), body: r.damage.body }
}

if (mode === 'runs') {
  const [carId = 'golf', skill = 'good', level = '0', tierArg = '0', touchArg = '1'] = args
  const def = cars.find((c) => c.id === carId), lv = Number(level), tier = Number(tierArg), touch = Number(touchArg)
  const save = { ...newCar(), up: { angle: lv, engine: lv, diff: lv, suspension: lv, body: lv, unique: Math.min(3, lv) } }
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
  const [carId = 'golf', skill = 'good', touchArg = '1.06'] = args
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
    minutes += Number.isFinite(end.time) ? end.time / 60 : (run.road.ref * 1.3) / 60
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
