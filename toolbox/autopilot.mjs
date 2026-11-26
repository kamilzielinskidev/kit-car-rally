// Balance runner (D97, step 9): the autopilot drives stages and whole runs headless with the real car
// physics and run rules, and prints what balance depends on: stage time against the field leader,
// damage per stage, money per run, podiums. A measuring tool, not a test suite (D6).
// Run: npm run autopilot -- stages [car] [skill]      every stage variant, one car (default all)
//      npm run autopilot -- runs <car> <skill> <level>  every track once at that upgrade level
//      npm run autopilot -- career <car> <skill> <touch> a whole normal campaign: retry until a podium,
//      spend the wallet on the cheapest upgrade after every run; touch = time penalty for phone steering
import fs from 'node:fs'
import { createServer } from 'vite'
import * as THREE from 'three'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const load = (m) => server.ssrLoadModule(m)
const { Track } = await load('/src/track.ts')
const { Car, carLook } = await load('/src/car.ts')
const { Autopilot, SKILLS } = await load('/src/autopilot.ts')
const { reversed, STEP } = await load('/src/stage/road.ts')
const { pace } = await load('/src/stage/generate.ts')
const { Run } = await load('/src/run.ts')
const { newCar } = await load('/src/profile.ts')

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const cars = read('public/data/cars.json'), countries = read('public/data/countries.json'), tracks = read('public/data/tracks.json')
const perks = read('public/data/perks.json'), rules = read('public/data/rules.json')
const stages = new Map(countries.flatMap((c) => read(`public/data/stages/${c.id}.json`)).map((s) => [s.id, s]))
const data = { cars, countries, tracks, perks, rules, stages }
const looks = Object.fromEntries(cars.map((c) => [c.id, carLook(read(`public/data/cars/${c.id}.json`), new THREE.Texture())]))
const DT = 1 / 240

// Drive one stage; returns time (Infinity if wrecked or over 300 s), damage, top speed, resets.
export function drive(stage, country, def, fx, skill, damage = { body: 0, engine: 0, susp: 0, tyres: 0 }, weather = 'dry') {
  const track = new Track(stage, country, {})
  const car = new Car(track, def, looks)
  car.setSpec(def, fx)
  car.dmgRules = rules.damage
  car.idx = track.startIdx
  car.reset()
  car.damage = { ...damage }
  car.weatherGrip = { tarmac: rules.weather.grip[weather], loose: rules.weather.loose[weather] }
  const grip = (0.8 + 0.1 * def.grip) * (1 + (fx.grip ?? 0)) * car.weatherGrip.tarmac
  const ap = new Autopilot(track, car, SKILLS[skill] ?? skill, grip)
  let t = 0, top = 0, resets = 0, drift = 0
  const end = track.finishIdx * STEP
  while (t < 300 && !car.wrecked) {
    const lat = Math.abs(car.lateral)
    car.step(DT, ap.input(DT))
    if (lat > 15 && Math.abs(car.lateral) < 2) resets++
    t += DT
    top = Math.max(top, car.speed)
    const slip = (Math.abs(car.slip) * 180) / Math.PI
    if (slip > 10 && car.speed > 8) drift += slip * DT
    if (car.s >= end) break
  }
  track.dispose()
  return { time: car.wrecked || t >= 300 ? Infinity : t, damage: { ...car.damage }, top, resets, drift, wrecked: car.wrecked }
}

const fxOf = (def, up = {}) => {
  const r = new Run(data, tracks[0], def, { ...newCar(), up: { ...newCar().up, ...up } }, 0, 1)
  return r.fx()
}
const pct = (a) => `${(100 * a).toFixed(1)}%`
const [mode = 'stages', ...args] = process.argv.slice(2)

if (mode === 'stages') {
  const [carId, skill = 'good', level = '0'] = args
  const lv = Number(level), up = { engine: lv, gearbox: lv, suspension: lv, tyres: lv, body: lv }
  for (const def of cars.filter((c) => !carId || c.id === carId)) {
    const fx = fxOf(def, up)
    const rows = []
    for (const country of countries)
      for (const def0 of country.stages) {
        const st = stages.get(def0.id)
        for (const rev of [false, true]) {
          const stage = rev ? reversed(st) : st
          const r = drive(stage, country, def, fx, skill)
          rows.push({ id: `${st.id}${rev ? 'r' : 'f'}`, country: country.id, ratio: r.time / stage.ref, dmg: r.damage.body, resets: r.resets, wrecked: r.wrecked })
        }
      }
    console.log(`\n${def.name}, skill ${skill}, upgrade level ${lv}: time / reference`)
    for (const c of countries) {
      const rs = rows.filter((r) => r.country === c.id), ok = rs.filter((r) => Number.isFinite(r.ratio))
      const mean = ok.reduce((a, r) => a + r.ratio, 0) / ok.length
      console.log(`${c.id.padEnd(8)} mean ${pct(mean)}  min ${pct(Math.min(...ok.map((r) => r.ratio)))}  max ${pct(Math.max(...ok.map((r) => r.ratio)))}  body dmg/stage ${(rs.reduce((a, r) => a + r.dmg, 0) / rs.length).toFixed(1)}%  resets ${rs.reduce((a, r) => a + r.resets, 0)}  failed ${rs.length - ok.length}`)
    }
    const bad = rows.filter((r) => !Number.isFinite(r.ratio) || r.resets > 2)
    if (bad.length) console.log('trouble:', bad.map((r) => `${r.id}${r.wrecked ? ' wreck' : ''} resets ${r.resets}`).join(', '))
  }
}

// One run with the autopilot; perks: the first offer that is not a devil's deal.
function playRun(run, def, skill, touch = 1) {
  const country = countries.find((c) => c.id === run.track.country)
  while (!run.done) {
    const can = run.choices()
    run.pick(can[(run.row * 7 + run.seed) % can.length])
    const base = stages.get(run.node.stage), stage = run.node.rev ? reversed(base) : base
    const r = drive(stage, country, def, run.fx(), skill, run.damage, run.conditions.weather)
    const res = { time: r.time * touch - (run.fx().startBonus ?? 0), top: r.top, drift: r.drift, smoke: 0, damage: r.damage, wrecked: r.wrecked, retired: false }
    run.finish(res, pace(stage, country).vmax)
    if (run.done) break
    run.service()
    const offers = run.offers()
    run.take(offers.find((id) => perks.find((p) => p.id === id).kind !== 'devil') ?? offers[0])
  }
  return run.end()
}

if (mode === 'career') {
  const [carId = 'golf', skill = 'good', touchArg = '1.04'] = args
  const def = cars.find((c) => c.id === carId), touch = Number(touchArg)
  let save = newCar(), k = 0, runs = 0, fails = 0, earned = 0, seed = 1
  const lines = [...rules.upgrades.lines, 'unique']
  const price = (l) => (l === 'unique' ? rules.upgrades.uniquePrice : rules.upgrades.price)[save.up[l]]
  const avg = () => (rules.upgrades.lines.reduce((a, l) => a + save.up[l], 0) / 5).toFixed(1)
  while (k < tracks.length && runs < 120) {
    const tr = tracks[k]
    const run = new Run(data, tr, def, structuredClone(save), 0, seed++)
    const end = playRun(run, def, skill, touch)
    save = run.save
    runs++
    earned += Math.max(0, end.banked)
    if (end.failed) fails++
    console.log(`${String(tr.no).padStart(2)} ${tr.name.padEnd(24)} ${end.failed ? `FAILED (${end.failed})`.padEnd(14) : `P${end.position}`.padEnd(14)} banked $${String(end.banked).padStart(6)}  wallet $${save.wallet}  level ${avg()} (rec ${tr.level})`)
    if (end.podium) k++
    // Spend: cheapest affordable upgrade first, until nothing fits.
    for (;;) {
      const options = lines.filter((l) => save.up[l] < (l === 'unique' ? 3 : 5) && price(l) <= save.wallet).sort((a, b) => price(a) - price(b))
      if (!options.length) break
      save.wallet -= price(options[0])
      save.up[options[0]]++
    }
  }
  console.log(`${def.name} ${skill} ×${touch}: ${k}/15 tracks beaten in ${runs} runs (${fails} failed), $${earned} earned, final level ${avg()}, unique ${save.up.unique}`)
}

if (mode === 'runs') {
  const [carId = 'golf', skill = 'good', level = '0', tierArg = '0', touchArg = '1'] = args
  const def = cars.find((c) => c.id === carId), lv = Number(level), tier = Number(tierArg), touch = Number(touchArg)
  const save = { ...newCar(), up: { engine: lv, gearbox: lv, suspension: lv, tyres: lv, body: lv, unique: Math.min(3, lv) } }
  let total = 0, podiums = 0
  for (const tr of tracks) {
    const run = new Run(data, tr, def, structuredClone(save), tier, 1000 + tr.no)
    const end = playRun(run, def, skill, touch)
    total += end.banked
    if (end.podium) podiums++
    console.log(`${String(tr.no).padStart(2)} ${tr.name.padEnd(24)} ${end.failed ? `FAILED (${end.failed})` : `P${end.position}`}  banked $${end.banked}  repairs $${Math.round(run.repairSpend)}`)
  }
  console.log(`${def.name} ${skill} level ${lv} tier ${tier} ×${touch}: ${podiums}/15 podiums, $${total} banked`)
}
await server.close()
