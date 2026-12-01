# Fable brief: game feel, consistency and fun review (D184)

You are an independent reviewer of **Kit Car Rally**, a browser game (TypeScript + Three.js + Vite)
in this repository: a PS1-looking arcade drift game, mobile first, with a roguelike run of races,
cards at every split, a garage and four cars. Judge it as a player would: is it fun, does it feel
good, is it consistent? Run at xhigh effort. Write in English.

The game has never had an outside review since it turned from a rally game into a drift game. Your
review also closes phase 8 of `toolbox/plan-drift.md`.

## Ground rules

1. **You report, you do not fix.** No changes to game code, data, art, sound or the existing tools.
   Blockers go at the top of the report, nothing more.
2. **Temporary debug hooks in `src/` are allowed** when they get evidence you cannot get otherwise
   (a log line, a `window` handle, a faster route to a split). List every hook in the report and
   revert each one. At the start, save the output of `git status --short` and `git diff --stat`;
   at the end both must match it exactly. No commits, no branches, no stash.
3. **Your own files go in `toolbox/review-feel/`** (ignored by git): screenshots, frame sequences,
   throwaway Playwright scripts, notes. The only tracked file you write is `toolbox/review-feel.md`.
4. **Blind first.** Do not open `toolbox/decisions.md`, `toolbox/design.md`, `toolbox/plan-*.md` or
   `toolbox/ideas-review.md` until your blind notes are written (phase 1). Read code and data files
   only as far as you need to run the game and measure things.
5. **Say what each finding rests on:** *seen* (screenshot or frame sequence), *measured* (a number
   you got from a run), or *inferred* (read from code or data). You cannot touch a phone, so a claim
   about touch feel is at best *inferred*; say so.

## Tools and facts

- Dev server: `npm run dev` (port 5173). Check first with `curl -s -o /dev/null -w "%{http_code}"
  http://localhost:5173/`; start it in the background if it is not running.
- `node toolbox/shot.mjs '<path?query>' <phone|desktop> '<steps json>'`: opens Chrome (phone = 844×390,
  touch), runs steps, saves screenshots, prints console errors. Steps: `{"wait":ms}` `{"key":"Enter"}`
  `{"hold":"ArrowUp","ms":2000}` `{"click":"css"}` `{"shot":"file.png"}` `{"eval":"js"}` `{"cpu":4}`
  (CPU slowdown, like a mid-range phone). Every run is a fresh browser, so a fresh first-time profile.
- Write your own Playwright scripts for what `shot.mjs` cannot do: a whole session in one browser
  context, frame sequences (about 10 fps) of a drift, a chain bank, a crash or the card moment, and
  timings. Import `playwright-core` from `node_modules/playwright-core/index.mjs` and launch with
  `channel: 'chrome'` and the args used in `shot.mjs`.
- Dev URLs: `?race=<track id>` starts one race straight away (track ids in `public/data/tracks.json`;
  also `&car=golf|civic|ae86|skoda`, `&heroic=1`, `&tod=day|dawn|dusk|night`,
  `&weather=dry|damp|rain|fog|snow`, `&event=fogbank|shower`). `?autopilot=good` (or `ace`,
  `casual`) drives every race and picks the first card at each split; menus still need clicks. `?dev` exposes
  `window.game`. `?stats` shows frame times. localStorage `dev` = `true` gives every car $1,000,000.
- Boot: a loader fetches every asset, then waits for "Tap to start" / "Press any key". Browser
  automation (`navigator.webdriver`) skips that wait; to see it, override `navigator.webdriver` to
  `false` in an init script.
- Controls. Desktop: arrows or WASD, Space = handbrake, Esc = pause. Phone: steer by sliding a thumb
  in the left zone, GAS and BRAKE at the bottom right, slide down on GAS = handbrake. A once-per-
  profile controls intro holds the car on the line until each control is tried (the autopilot skips
  it).
- Headless balance runner: `npm run autopilot -- races [car] [skill] [level]`, `npm run autopilot --
  runs <car> <skill> <level> [tier] [touch]`, `npm run autopilot -- career <car> <skill> <touch>`
  (a whole normal campaign with upgrade spending; prints placings, money and minutes).
- Races are long (several minutes) with 4 splits; the first split on `italy-road-1` is at about
  930 m.

## Phase 1: blind play

Play as a first-time player on a phone (phone emulation) and write raw impressions as you go, into
section 3 of the report. Cover the first session in one browser context, in order: boot and loader,
title, car pick, controls intro, the first race (by keys where you can, the autopilot where you
cannot), each card moment, the finish and the newspaper, the garage, a second race. Capture frame
sequences of at least one drift, one chain bank, one crash and one card moment. Note every moment
that confused you, bored you, delighted you or looked inconsistent, with its time and evidence.

Then a short desktop pass: the same flow at 1280×720 with the keyboard.

## Phase 2: the long term

- `npm run autopilot -- career <car> good 1.06` for all four cars: how long to finish the campaign,
  how money and upgrades grow, where it stalls or turns trivial.
- Play or autopilot one race per car: are the four cars different enough to matter?
- Over several races, do the card offers repeat? Do picks feel like decisions?

## Phase 3: read the decisions, then tag

Now read `toolbox/decisions.md` (the latest rows win; `toolbox/design.md` is out of date wherever a
later decision changed it, most of all since the drift turn in D145), `toolbox/plan-drift.md`,
`toolbox/plan-score-feel.md` and `toolbox/ideas-review.md`. Leave your blind notes as written; add a
tag to each finding instead:

- **bug**: not what the decisions say should happen;
- **feels bad, challenges D…**: works as decided, but plays worse than it should; name the decision;
- **new idea**: not covered by any decision.

Do not drop a finding because it turns out to be intended.

## Phase 4: focus areas

Check each on purpose, with evidence, after the blind notes:

1. **Drift handling and the phone controls.** Does a first drift happen without frustration? How
   long until it does?
2. **Score readability.** Can the player tell what earned points, and why a chain was lost?
3. **The card moment at a split.** A high point or an interruption?
4. **The four cars.** Different enough to pick between?
5. **Sound mix and music.** Levels, variety, fit per country and screen.
6. **Leftovers from the rally era.** Anything still talking about times, pace notes, hazards or
   other things that no longer exist or no longer apply.
7. **The card pool.** Variety, clarity of the text, synergies, the devil's deals.
8. **Damage.** Is the damage system (zones, repairs, parts flying off, wrecks) worth keeping in a
   drift game? What does it add, what does it cost the player, what would replace it?

## The rubric

Rate five loops 1–5:

1. **One drift**: entry, holding the angle, the exit.
2. **A chain and its bank**: building a chain, the risk, the payout.
3. **The race**: splits, cards, the field, the finish.
4. **The run**: results, newspaper, garage, upgrades, the next track.
5. **The campaign**: tracks, heroic tiers, four cars, reasons to come back.

For each: the score, the evidence, its weakest moment, and one reference game that does that moment
better, with exactly what it does. Start from these references and add others where they fit
better: CarX Drift Racing (mobile) and Absolute Drift for drift feel; Peggle and Tony Hawk's Pro
Skater for score juice; Balatro and Slay the Spire for the run and card loop; PS1 Colin McRae Rally
for look and charm.

## The report: `toolbox/review-feel.md`

Follow the shape of `toolbox/ideas-review.md` (read it in phase 3):

1. **Blockers**: anything that stops play or loses progress, with steps to reproduce.
2. **Rubric**: one table, the five loops.
3. **Blind notes**: as written in phase 1, unedited.
4. **Findings**: at most 25, ranked by fun gained per effort. Columns: # | Finding | Evidence (file
   path in `toolbox/review-feel/`, a number, or `file:line`) | Tag | Rests on (seen / measured /
   inferred) | Cost S/M/L | Reference | Status (leave empty; the user fills it).
5. **Consistency**: art, UI text, English against Polish (`public/data/text/`), sound, rules against
   what the screens say.
6. **Focus areas**: one short verdict per area 1–8, pointing to the findings.
7. **Not checked**: what you could not check (for example real touch, frame rate on a real phone),
   one line each.
8. **Debug hooks**: each hook you added, and that it was reverted.

## Out of scope

PWA and offline, publishing, real-phone frame rate and heat, new art, balance numbers (reviewed in
D108). Mention one only if it blocks play.

## Done when

- Every report section is filled, all eight focus areas have a verdict, the rubric has all five
  loops, and the findings are 25 or fewer.
- Every debug hook is reverted and `git status --short` and `git diff --stat` match what you saved
  at the start.
- Your last message to the user is a summary of at most ten lines: the weakest loop, the top three
  findings, any blocker, and the report's path.
