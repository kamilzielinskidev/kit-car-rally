# Plan: score feel (making points fun to earn)

Status 2026-11-28: agreed as a whole (option C, D170); built in phases 1–4 (defaults in D171). D172 dropped item 7 (the leader target) and moved the score to the top centre. User: "make gaining points more entertaining,
think about animations etc, take inspirations from other games". Scoring numbers (D146, D157, D163,
D167) stay as they are, so the field's reference scores and the phase 7 balance stay valid. Every
number here is a starting value (*tune*).

## 1. Why points feel flat today

HUD: the chain is a small number, "×5" and a thin bar at the bottom centre (`#h-potbox`); the race
score top right counts up silently; the only feedback is a red flash when a hit loses the chain. No
sound for points, multiplier or banking.

Measured with the drift autopilot (Golf, skill good, level 0, no cards, tracks 1–5, dry):

| | |
|---|---|
| Drifts of 1 s or more | 488 in 28 min, one every 3.5 s |
| Raw points per drift | p25 44, p50 64, p75 94, p90 131, p98 176 |
| Banks per race (5–6 min) | 7–10 |
| Score banked at splits (not by the bar running out) | 59–88% |
| Multiplier at bank | ×5 at 31 of 34 banks: it caps after about 4 drifts |
| Bank size against the road's average sector reference | p50 about 50–80%, p90 about 120% |

So a chain usually runs a whole sector, the multiplier stops changing early, and nearly every point
banks at a split. The beats are: each drift (every few seconds), the multiplier steps in a chain's
first drifts, the split, and losing the chain. Today only the last has feedback. The plan gives each
beat its own moment and makes the split the big payoff.

## 2. Inspirations

| Game | What it does | What we take |
|---|---|---|
| Tony Hawk's Pro Skater 2 | the trick string grows under the score; landing banks it with a sound; a bail drops it in red | the chain as a growing line of drifts; bank and bail moments |
| Forza Horizon skill chains | each skill pops a name that grows with its score; a crash breaks the chain on screen | a word per drift; "Chain lost" stamp |
| Peggle | every peg in one shot plays a higher note | each drift in a chain chimes one note higher |
| Balatro | the score counts up in ticks; flames when a hand beats the target | count-up ticks; the score burns when the chain would beat the leader |
| Mario Kart drift sparks | spark colour shows how long the drift has lasted | smoke colour shows the multiplier, on the car where the eyes are |
| Crazy Taxi | combo name and cash pop beside the car | points pop just above the car |

## 3. Proposal, by beat

1. **Each drift.** When a drift of 1 s or more ends, its raw points rise from just above the chain
   box and fade in 0.8 s. Under p50 the pop is only the number ("+44"); from p50 it gets a word:
   Nice ≥ 60, Great ≥ 95, Awesome ≥ 130, Insane ≥ 175 raw points (one global scale, so a word means
   the same on every road). Small tags join the word when the drift qualified: Big angle, Fast,
   Long, Hairpin, Crowd, Wall, Switch (flick). When a card or trait pays for a tag, it shows the bonus
   in yellow ("Hairpin +50%"), so cards show up as they pay. At most 2 pops on screen; a new one
   pushes the old one up. Sound: a short chime, one step higher on a pentatonic scale per drift in
   the chain, back to the root after a bank or loss.
2. **Multiplier step** (×2 to ×5, higher with cards): ×N stamps in from 1.6× size with an overshoot
   (0.25 s), two rising notes. At the cap the chain box gets a flame border. Tyre smoke is tinted by
   the multiplier: ×1–2 as today, ×3 pale yellow, ×4 orange, cap pink-red with sparks from the rear
   wheels.
3. **The chain bar becomes a fuse** (matches the Long fuse card picture): a spark burns at its end.
   In its last second the fuse turns red, jitters, and a fast tick plays: keep drifting or it banks.
4. **Bank** (fuse out, split, finish): the box shows "4,363 ×5", collapses to "21,815" and flies in
   an arc to the race score top right (0.5 s). The race score rolls up in rising ticks and pops when
   the points arrive. Size by bank compared with the road's average sector reference (`scores` in the
   road file): under 40% a fly and a tick; 40–100% "Banked!" and a coin chord; 100% or more
   "Mega chain!", the existing `cheer` sample, a gold sparkle burst and a 0.4 s camera FOV punch
   (+6°).
5. **Chain lost:** the number turns red, shakes for 0.15 s and breaks into pieces that fall;
   "Chain lost −21,815" in red; three falling notes (today's `fail` sound, quieter). The camera
   shake from the hit stays. No hit-stop: it would feel like lag while driving.
6. **The split, the big moment** (where most points bank): after the bank fly, your row in the
   score table slides to its new place; "P5 → P3" pops beside the position; for 2 s a green "Ahead
   of the leader +1,240" or a red "Leader +3,100"; passing the rival shows "⚔ Passed Novak!".
7. **Leader target** (Balatro's target): under the race score, "to lead: 3,100" shows how many points
   you still need at the next split (banked + chain × multiplier against the leader's score there).
   When the chain alone would put you ahead, the race score burns (a flame sprite on the number).
   Keeping the chain to the split, or risking it, then has a visible stake.
8. **Crowds:** when a drift passes a crowd zone, those spectators jump higher and faster for 1.5 s
   and `cheer` plays quietly.
9. **Results tally:** the race results screen counts the score up in ticks, then shows best chain,
   biggest multiplier, longest drift (s), Insane drifts and chains lost.

Comfort: with `prefers-reduced-motion: reduce` (the OS setting; no new option, D50) there is no fly,
shake, break or FOV punch, and numbers just change. Nothing flashes more than 3 times a second.

Phone layout (844 × 390): pops stay in the lower middle, above the chain box and below the pace notes;
the "to lead" line fits under the race score top right.

## 4. Code (for the builder)

- `src/score.ts`: track each drift's raw points and tags; optional callbacks `onDrift(points, tags)`,
  `onMult(m)`, `onBank(total, cause)`, `onLost(total)`; stats for the results (best chain, top
  multiplier, longest drift, Insane count, chains lost). Stays headless; no change to the numbers.
- `index.html`, `src/hud.ts`, `src/style.css`: pops (a pool of 4 elements), stamp, fuse, fly, break,
  table slide, position pop, "to lead" line, flames. CSS keyframes, driven by the events, not per
  frame.
- `src/audio.ts`: synth sounds `drift` (scale step n), `mult`, `tick`, `bank`, `bank-big` (chord and
  `cheer`), `chain-lost`, built like today's tones.
- `src/fx.ts`: smoke tint by multiplier, rear sparks at the cap (existing particle pool).
- `src/session.ts`: the FOV punch. `src/track.ts`: crowd jump on demand.
- `src/game.ts`: wiring and the results tally. `public/data/text/en.json`, `pl.json`: the words.

## 5. Phases

1. Events, drift pops, multiplier stamp, fuse, bank fly, chain lost, sounds.
2. The split moment and the leader target.
3. World: smoke tint, sparks, crowds, FOV punch.
4. Results tally.

Each phase ends with `npm run build`, a phone-emulation check with `toolbox/shot.mjs`, and a commit.

## 6. Out of scope

- Score numbers: rate, multiplier cap, fuse time. The multiplier capping after about 4 drifts is a
  balance question of its own; raising the cap would need new reference scores (`npm run roads`) and a
  new phase 7 balance.
- Announcer voice: needs recorded lines; could come later the way music does (D42).
- New settings (D50).
