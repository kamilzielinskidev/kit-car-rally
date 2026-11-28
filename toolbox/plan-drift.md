# Plan: drift game (D145–D160)

Status 2026-11-28: spec for the user's agreement; nothing in it is built yet except the physics drift
on the drift test road (D152–D154). Every number is a starting value (*tune* in phase 7). Each phase
ends with `npm run build` and a commit on main; a Fable xhigh review closes the plan, as for the long
races (D131).

Decided: the game turns from rally to drift (D145); a chain bar pushes the player (D146); physics drift
with assists (D151–D154); one new drift road per track, 5–8 min (D155); no sector quota for now
(D156); ranked on drift score, money from banked points (D157); cards reworked around drifting
(D158); own drift handling and a scoring trait per car (D159); new garage lines (D160).

Out of scope: sector quota and last chance from score (D156), gas-tap entry, tandem or ghost
drivers, new art (the new garage lines reuse today's parts, see phase 5).

## 1. Handling on every road

- The physics drift (`src/car.ts`, D152–D153) runs in every race, not only on `drift-test`: the
  `driftMode` flag goes, and so does the rally slide give-back branch (AE86 trait, Handbrake hero).
- Per-car numbers move from `DRIFT` to a `drift` block per car in `public/data/cars.json` (D159);
  shared values (entry, spin guard, thresholds) stay in `DRIFT`.

| | Wolf GTi (Golf) | Civil VTi (Civic) | Kurolla 86 (AE86) | Felicity Kit (Škoda) |
|---|---|---|---|---|
| Character | stable, low angle | fast, medium angle | big angle, loose | balanced |
| Target angle | 20° | 22° | 30° | 25° |
| Steering into / out of the corner | ±12° | ±15° | ±18° | ±15° |
| Extra on the gas | 6° | 8° | 12° | 8° |
| Assist strength (× `kp` and `cap`) | 1.3 | 1.0 | 0.7 | 1.0 |
| Speed given back | 50% | 55% | 50% | 50% |
| Traction while drifting | 50% | 60% | 65% | 50% |

Check, with the D153 test scripts (an open tarmac pad and the drift test road; they become part of
the autopilot in phase 7): each car holds its target angle within 3° with centred steering on the gas,
no car spins, and a 2 s drift at the target angle loses 5–15% speed.

## 2. Drift roads (D155)

- `countries.json` gets drift rules per country and new `roads` entries (same ids and names), which
  `npm run roads` builds with today's generator; the 15 rally road files are replaced.
- Sectors: tracks 1–5 have 5 sectors of 40–50 s reference time, 6–10 have 5 of 45–55 s, 11–15 have
  6 of 45–55 s. Drifting took 1.45 × the grip reference on the drift test road (scripted driver), so
  races run about 5–8 min and splits come every 60–80 s.
- Fun checks: longest gap without a call 10 s; one grade at most 50–60% of corners; hairpin counts for Italy and France (built: D162).

| Country | Width m | Radius m | Corner angle | Straights m (share) | Crests and jumps | Other |
|---|---|---|---|---|---|---|
| Italy (tarmac) | 8–9 | 16–100 | 40–170° | 10–50 (0.15) | none | walls 20%, hairpins 8%, village set piece |
| Poland (gravel) | 8–9.5 | 20–150 | 35–150° | 15–60 (0.2) | small crests every 250–500 m, 0.5–1.2 m | signature jump set piece stays |
| Mexico (dirt) | 9–10 | 25–180 | 30–140° | 20–80 (0.25) | crests every 400–800 m, 0.4–1 m | watersplash stays |
| France (tarmac, snow and ice) | 8–9 | 14–110 | 40–170° | 10–50 (0.15) | none | rails 20%, hairpins 15%, patches 25%, switchbacks |
| Sweden (snow) | 9–11 | 30–220 | 25–120° | 20–90 (0.25) | crests every 400–800 m, 0.4–1 m | snowbanks 85%, lake edge |

Check: all 15 roads pass the generator checks; reference times give 5–8 min at 1.45 ×.

## 3. Score, field, standings and money (D146, D157)

- **Score** (as on the test road): points per second = slip angle in degrees × speed in m/s × 0.1
  while drifting; a drift of 1 s or more adds 1 to the multiplier, up to ×5; the chain bar runs 3 s
  after a drift and waits on straights; when it empties, points × multiplier are banked; a hit or a
  trip back onto the road loses the chain; **each split banks the chain**.
- **Car scoring traits** replace the rally traits (D159): Wolf GTi wall taps under 30 km/h don't break
  the chain (body damage −30% stays); Civil VTi +50% points above 100 km/h; Kurolla 86 +50% points
  above 35°; Felicity Kit banked points +25%, repairs −50% (built: Civic at 90 km/h and keeping its
  high-rev kick, D163). The cars' better-card triggers (D32) go
  with them: a split where you lead on score brings rarer cards, for every car.
- **Reference score**: `npm run roads` drives every road with the drift autopilot (skill "good", the
  track's recommended upgrade level) and stores its banked score per sector as `scores` in the road
  file.
- **Field**: driver k scores reference × `SCORE[k]` per sector, `SCORE = [1, 0.97, 0.94, 0.91, 0.88,
  0.85, 0.82, 0.79, 0.75]` (`gen-tracks.mjs`, replaces `SKILL`), ±3% noise per sector from the run
  seed; weather lowers it by today's weather field factors (damp −2%, fog −3%, snow −4%, rain −5%);
  heroic tiers +5%, +10%, +15%. The rival stays the third best.
- **Standings** by total score at each split and at the finish; the race clock stays on screen but
  ranks nothing; a podium unlocks the next track and the heroic tiers as before.
- **Money**: banked points × `rate` × track multiplier × tier money × money cards; plus finish
  position money, podium and rival bonus, personal best (`rules.json`, as today). `rate` is set in
  phase 7 so a decent player earns about today's money per minute of driving. The money pot per km
  (D137) goes.

## 4. Cards (D158)

Same rules as today (D121, D122) except the count: one pick per split, so 4–5 per race instead of
10–12 because races are shorter, plus Head start; 3 offers; a held card levels up I → II → III;
rarity 1–3. Values below are level I; II and III add the same again unless noted. Pool: 33 shared
cards and 3 per car.

**Scoring (shared)**

| Card | Rarity | Effect |
|---|---|---|
| Big angle | 1 | +40% points above 35° |
| Speed demon | 1 | +40% points above 90 km/h |
| Long fuse | 1 | chain bar +1 s |
| Quick chain | 2 | drifts of 0.7 s count for the multiplier (II 0.5 s, III 0.35 s) |
| Showman | 2 | multiplier cap +1 |
| Wall kisser | 2 | ×1.5 points within 1 m of a wall, rail or snowbank |
| Hairpin hero | 2 | ×1.5 points in grade 1–2 corners |
| Switchback | 2 | a drift flicked straight into the other side adds +1 more to the multiplier |
| Crowd pleaser | 1 | +50% points within 20 m of a crowd |
| Banker | 3 | banked points +15% |

**Drift handling (shared)**

| Card | Rarity | Effect |
|---|---|---|
| Angle kit | 1 | target angle +4° |
| Welded diff | 1 | traction while drifting +10% |
| Hydraulic handbrake | 1 | entry rear grip 25% (not 35%), comes back over 0.8 s |
| Stiff sway bars | 1 | assist strength +20% |
| Slick rear | 2 | speed given back +10% |
| Remap chip | 1 | power +4% |
| Quick rack | 1 | steering rate +20% |

**Risk (devil's deals)**

| Card | Rarity | Upside | Downside |
|---|---|---|---|
| Glass car | 2 | points ×1.5 | damage ×2 |
| No safety net | 2 | points +40% | assist −50% |
| Hot tyres | 2 | points +30% | puncture chance ×3 |
| Sponsor's demand | 2 | money +30% | chain bar −1 s |
| Nitrous bottle | 2 | power +10% | engine damage +40% |

**Survival** (unchanged from today): sump guard, reinforced arms, roll cage, Kevlar tyres, lucky
mascot, sponsor decal, second wind; repairs: duct tape, spare wheel, mechanic's kit, field workshop.

**Car-only**

| Car | Cards |
|---|---|
| Wolf GTi | Bull bar (as today) · Wall rider (wall taps under 45 km/h don't break the chain) · Steady hands (assist strength +30%) |
| Civil VTi | Redline (as today) · Screamer (top speed +6%) · Cam kick (+1 multiplier for a drift above 110 km/h; built: D164) |
| Kurolla 86 | Handbrake hero (entry rear grip 20%) · Smoke show (+40% points in drifts longer than 3 s) · Downhill legend (as today) |
| Felicity Kit | Spare-parts bin (as today) · Underdog (as today) · Village mechanic (as today) |

Gone: fresh rubber, short and tall gears, torque curve, stripped interior, sticky compound, studded
tyres, rally lights, recce footage, aero kit, grudge, clean
streak, race engine, works dampers, bald tyres, no sump guard, lightened shell, sleepy co-driver,
torque fill, autobahn gears, featherweight. Their card pictures stay in `public/textures/cards/`
unused; the 23 new cards need pictures by Codex from `toolbox/codex-brief-cards.md` (D139).

## 5. Garage and team perks (D160)

Five lines × five levels, same price ladder as today ($3,240 … $21,240, `rules.json`):

| Line | Effect per level (L1 → L5) | Visible parts (reused) |
|---|---|---|
| Angle kit | target angle +3 / 2.5 / 2 / 1.5 / 1° | today's tyre parts: wider rims, arch flares, fat tyres |
| Engine | power +5 / 4 / 3 / 2.5 / 2% | as today |
| Diff | traction while drifting +6 / 5 / 4 / 3 / 2%, speed given back +3 / 2.5 / 2 / 1.5 / 1% | today's gearbox stickers and liveries |
| Suspension | assist strength +6 / 5 / 4 / 3 / 2% | as today |
| Body | toughness +6 / 5 / 4 / 3 / 2% | as today |

- Unique lines (3 levels, $5,400 …): Golf roof light pod, Civic cam tuning and Škoda village
  workshop as today; the AE86 limited-slip diff becomes **Drift wing**: chain bar +0.3 s per level
  (its pop-up lights and drift wing parts stay).
- Saves: `up.gearbox` becomes `up.diff`, `up.tyres` becomes `up.angle`, levels kept (`profile.ts`
  migration on load).
- Team perks (`shop.json`): Puncture-proof becomes **Chain starter** (every chain starts at ×2; L2
  ×3), Seasoned co-driver becomes **Long fuse** (chain bar +0.5 s), Sponsor deal also raises money
  from points; the rest as today.

## 6. HUD, screens and text

- HUD: the times table shows total score (leader in points, the rest as the gap in points); split
  points go green when ahead of the leader's score; top right shows the race score in points; the pot
  box shows the chain (points, multiplier, chain bar) for every race; clock, pace notes, damage,
  minimap, speedometer as today.
- Screens: race intro, card picks, race results and the newspaper use score and money from points;
  garage shows the new line names and effects; car select shows the new traits.
- EN and PL texts for everything new.

## 7. Balance

- The drift autopilot (the D153 test scripts) moves into `src/autopilot.ts` with skill levels
  (corner speed margin, entry timing, steering noise), used by `npm run autopilot` and `npm run roads`.
- Tune with autopilot careers: money `rate`, field `SCORE`, damage, card values, per-car numbers.
- Check: a decent autopilot at a track's recommended level reaches the podium in a clean race; a
  decent career beats the campaign in about as many hours as today (D137: 18–23 races at 15–20 min).

## 8. Checks and review

Build; phone-emulation run through a whole race with every car; Fable xhigh review; fixes.
