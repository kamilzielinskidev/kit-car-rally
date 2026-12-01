# Rally PS1 Roguelike — Playbook

Status (2026-11-26): steps 0–4 done (D0–D75). Steps 5–10 run autonomously with self-passed gates (D89): step 5 route maps D100, step 6 roguelike layer D101–D103, step 7 presentation D104, step 8 mobile hardening D105, step 9 balance D106 (Fable balance review resolved, D108), step 10 local production build D107 (Fable final review resolved, D111). Golf remade from photo references (D110, D113); Škoda slowed a bit (D112); real-phone check and decision review skipped for now (D114). Long-race redesign (D120–D132, `plan-long-races.md`): one 15–20 min road per track, cards at every split, team perks; built, balanced and Fable-reviewed (D133). Pending the user: real-phone check (now also heat over a 20-minute race), playtest sign-off, and every "Claude default, review" decision; publishing and PWA deferred (D90, D95).

## Goal

Build **Kit Car Rally** (D40), a polished free rally game that runs in the browser — mobile first, desktop too — with roguelike run structure and a PS1-era look (low-res, low-poly, wobbly textures, fog). Stack: TypeScript + Three.js + Vite, content in data files (D4). Textures are made with Codex (D3).

## Rules

1. **One step at a time.** Finish a step, pass its gate, get the user's approval, then start the next one.
2. **Decisions belong to the user.** When a step needs a decision, ask one question at a time, always with a recommended answer. Log the answer in `toolbox/decisions.md` before acting on it.
3. **Facts get looked up, not asked.** If the environment, docs or a quick spike can answer it, find out instead of asking.
4. **Decisions override skills.** If an installed skill says otherwise than `decisions.md` (for example a skill asking for tests, against D6), the decision wins.
5. **Global rules apply** (`~/.claude/CLAUDE.md`): do only what was asked, no unasked tests, no extras; report out-of-scope findings as one question. No automated tests (D6): verify by running the build and playtesting.
6. **Mobile is the reference platform.** Every feature is judged on a mid-range phone first, desktop second.
7. **Smallest thing that works.** Prefer the platform and already-chosen libraries over new dependencies; new dependency = user decision.
8. **Self-check before showing.** Run checklist B (below) on any deliverable before presenting it.
9. **Toolbox is the single home.** Every file, approved script, template and doc made for this playbook is saved in `toolbox/` and listed in the Toolbox index below. A file not in the index does not exist for this playbook.
10. **Toolbox pointers:**
   - Decisions, decision template and the open-question queue → `toolbox/decisions.md`. Read it before starting any step; update it after every answered question.
   - Candidate and installed skills → `toolbox/skills.md`; installed skills live in `.claude/skills/`, pinned in `skills-lock.json`. Check it at the start of each step for the skill that covers that step; install a skill only after the user approves it.
   - Game design doc (cars, crews, tracks, run rules, perks, damage, heroic, money, screens, art bible incl. texture brief template, audio and music prompts, generator) → `toolbox/design.md`. Build steps 3–9 from it; anything it marks *tune* is settled in step 9; changes to it are logged in `decisions.md`.
   - Feature ideas and design risks from the independent review → `toolbox/ideas-review.md`. Check it when scoping a step; when the user adopts an item, log it as a D-row and mark it Adopted there.

## Steps

Each step ends with a gate. Gate = the listed output exists, checklist B passes, user approves.

| # | Step | Output | Gate |
|---|------|--------|------|
| 0 | Discovery and grilling | Answered queue in `decisions.md` | User confirms shared understanding |
| 1 | Pick and install skills | `skills.md` statuses updated | User approves the list |
| 2 | Game design doc: scenario/setting, core loop, run structure, mechanics, art bible, audio, controls | `toolbox/design.md` | User approves the doc |
| 3 | Tech spike: PS1 render pipeline + one car on a test road, running on a real phone | Playable Vercel preview URL + FPS numbers | Steady 30 FPS on the iPhone 17 and Galaxy S23 (D53) |
| 4 | Driving feel: handling, surfaces, camera, touch + keyboard/gamepad input | Playable build | User says the car feels right |
| 5 | Stage authoring + pace notes: generator, ~60 regional stages, 15 track route maps | Stage and track data files | Every stage passes the acceptance check; user approves each track |
| 6 | Roguelike layer: route map, damage carry-over, service park, perks, run events, money, per-car upgrades, track unlocks, heroic modes | Full run loop | One complete run is playable start to end |
| 7 | Presentation: UI/HUD, menus, audio, game feel | Build with all screens | User approves look and sound |
| 8 | Mobile hardening (see "Things to not forget") | Build tested on iOS Safari + Android Chrome | All items in that list are handled or consciously skipped |
| 9 | Playtest and balance | Tuning notes in `decisions.md` | User signs off on difficulty |
| 10 | Ship | Public URL | Checklist A passes |

## Things to not forget

Raised during reanalysis. Each one is decided in `decisions.md` or becomes a task in a step.

- **Pace notes.** Icons + short text from the stage's curvature, no voice (D12).
- **Service park as the roguelike shop.** Perk pick only; repairs automatic from run money after a free 20% per zone (D34, D35, D36, D56).
- **Seeds.** Per-run randomness (weather, events, perk offers) from a run seed, for reproducible runs and bug reports (D16).
- **PS1 look details.** Low internal resolution (around 320×240) upscaled with nearest filtering, vertex snapping, affine texture warping, colour dithering, distance fog, no texture filtering, small texture atlases. Set in the art bible (step 2).
- **Assets.** Textures by Codex (D3); models, sound, SFX, AI music (D26). Texture spec for Codex in the art bible (step 2).
- **iOS Safari quirks.** Audio only starts after a user tap; no Fullscreen API on iPhone (installed PWA avoids browser bars); safe-area insets for notches; disable pinch-zoom and pull-to-refresh; WebGL context loss when backgrounded. Step 8.
- **Battery and heat.** 30 FPS cap on phones (D8), pause when the tab is hidden, resolution scaling. Step 8.
- **Orientation.** Landscape only (D11). iOS Safari cannot lock orientation, so portrait shows a "rotate your phone" screen. Step 8.
- **Input on desktop.** Keyboard and gamepad (D11).
- **Offline and install.** PWA on the user's own address, hosted on Vercel (D27, D28).
- **Saving.** No mid-run saves; exit mid-run = retire; profile (per-car wallet, upgrades, unlocks) saved when a run ends (D22, D24, D51).
- **Storage eviction.** Safari can wipe a website's saved data after 7 days without a visit; installed home-screen apps are exempt. Risk accepted (D38).
- **Game title.** Needed for the PWA manifest, domain and title screen (Q24).
- **Legal.** Lookalike cars with parody names, no real brands or logos (D14); check licences of every asset, font and the AI music tool's terms (D26).
- **Analytics and crash reporting.** None (D29).
- **Accessibility.** Colour-blind-safe HUD, text size, readable pace-note icons. Step 7.
- **Localisation.** English + Polish (D30).

## Done checklist

### A. Game v1 is done when

Rewritten 2026-11-25 against D0–D68. Confirmed by the user (D69).

- [x] All 4 cars (Golf, Civic, AE86 Corolla, Škoda Felicia lookalikes with parody names) are playable from the start, each with its own stats, signature trait, 3 car-only perks, driver/co-driver story, wallet, upgrades and 15-track campaign (D14, D22, D24, D32).
- [x] *(user approval of each track pending, D89)* All 15 tracks (real villages in Poland, Italy, Mexico, France, Sweden; interleaved, rising difficulty) exist as branching route maps over ~60 regional stages (~120 with reversed versions) in data files, with Shakedown, Power Stage and Sponsor Bet nodes, weather forecasts and personal bests on nodes; every stage passes the acceptance check, reversed ones included; the user has approved each track (D18, D20, D45, D47, D60, D64, D66).
- [x] A full run is playable start to finish: 8–10 stages of 1–2 min (~15–20 min), live split delta against the leader and a named rival, standings against a ~9-driver field after each stage, route pick, perk pick at the service park, automatic repair, a newspaper clipping at the end; podium beats the track (D16, D20, D25, D31, D35, D58, D67).
- [x] Damage works in 4 zones with visible dents and comic parts flying off; every service repairs 20% per zone free, then auto-repairs as far as money covers, the rest carries over; a wreck fails the run, a first stage over 150% of the leader's time puts it on last chance, a second fails it (D31, D36, D43, D56, D57, D63).
- [x] Perks (temporary, whole-run and devil's-deal) work; perk offers react to stage time, top speed and each car's own trigger; weather, time of day, run events and country road hazards come from a run seed, same seed gives the same run (D16, D17, D19, D59, D61, D62).
- [x] Money, the failed-run repair bill, upgrades (5 lines × 5 levels + 1 car-unique line × 3), visible comic parts at levels 1/3/5, and 3 stacking rule-changing heroic tiers per track (open after normal, with a recommended upgrade level and money multipliers) all work and persist (D21, D23, D37, D46, D47, D48, D65).
- [x] Pace notes (icons + text) call every corner of every stage (D12).
- [x] Handling is sim-cade with the touch assist, automatic gearbox, one chase camera (D33).
- [x] *(textures: CC0 photo sources plus Codex, D84)* The PS1 look and bright late-90s mood from the art bible are on every screen; textures come from Codex, reduced to PS1 style (D3, D42, D49).
- [ ] *(built and checked in phone emulation; real iOS Safari and Android Chrome pending the user, D96)* Touch controls work in landscape on iOS Safari and Android Chrome; keyboard and gamepad work on desktop (D11).
- [ ] *(30 FPS in phone emulation with 4–6× CPU slowdown, D105; real phones pending the user)* Steady 30 FPS on the iPhone 17 and Galaxy S23, 60 FPS on desktop (D8, D53).
- [x] Onboarding, settings and pause menu work as decided; no mid-run saves, exit mid-run = retire; profile saved on the device (D38, D44, D50, D51).
- [x] *(engine and tyres synthesized, D104)* Engine sound, SFX and music are in, each with its licence or tool terms on record (D26, D42).
- [x] English and Polish are complete (D30, D49).
- [ ] *(deferred: D90 no publishing yet, D95 no PWA yet)* Kit Car Rally is installable as an offline PWA, deployed on Vercel from the user's personal GitHub repo (D27, D28, D40, D41).
- [x] *(D105)* Every item in "Things to not forget" is handled or logged as skipped in `decisions.md`.
- [ ] *(pending the user)* The user has played full runs and signed off.

### B. Quality gate for anything shown to the user

Run this before presenting any deliverable.

- [ ] It does what was asked and nothing more.
- [ ] Every file made is in `toolbox/` and listed in the Toolbox index.
- [ ] Every user decision it relies on is logged in `decisions.md`; open ones are marked open, not assumed.
- [ ] No third-party skill, package or asset was installed or added without approval.
- [ ] Instructions are concrete: a reader can act on each step without asking what it means.
- [ ] Anything built was run, and its result is reported truthfully (including failures).
- [ ] The message to the user ends with at most one question.

## Toolbox index

| File | What it is | When to use it |
|------|-----------|----------------|
| `toolbox/PLAYBOOK.md` | This playbook | Always; start here |
| `toolbox/decisions.md` | Decision log, decision template, grill queue | Before each step; after each answer |
| `toolbox/skills.md` | Skills found for this project, with install commands and status | At the start of each step |
| `toolbox/design.md` | Game design doc incl. art bible, texture brief template, audio direction | Steps 3–9; source for all content and numbers |
| `toolbox/ideas-review.md` | Feature ideas and design risks from an independent review, with adoption status | When deciding scope; adopted items become D-rows in `decisions.md` |
| `toolbox/gen-stages.mjs` | Stage generator runner (`npm run stages`): builds `public/data/stages/<country>.json` from `public/data/countries.json` and prints the acceptance check; a country with a failing stage is not written | Step 5; after any change to country rules or `src/stage/` |
| `toolbox/codex-brief-cars.md` | Codex brief for the car models, liveries and sticker sheets, with the run command | When (re)running the car batch; template for later Codex batches |
| `toolbox/stage-maps.html` | Map sheet of all stages, 6 per row: road from above, set pieces, patches, hairpins, jumps, crests, height profile and numbers; rewritten by `npm run stages` | Reviewing and approving stages and tracks (step 5) |
| `toolbox/gen-tracks.mjs` | Route-map generator (`npm run tracks`): builds the 15 tracks (branching maps, node types, field of 9, rival) in `public/data/tracks.json` from the stage files and checks every map | After any change to the stage files or track rules |
| `toolbox/import-cars.mjs` | Car import (`npm run cars`): approved Codex cars from `assets/incoming/cars/` into `public/data/cars/` and `public/textures/`, mirroring x into game space and checking triangle budgets | After any approved change to a car model or livery |
| `toolbox/graphics-plan.md` | Graphics plan: geometry consistency, look per country, models, car lights, asset sources with licences | Graphics work ahead of and in step 7 |
| `toolbox/asset-manifest.json` | Every shipped texture with role, size, source, licence, edits and review status (skill `create-game-assets`) | Before adding, changing or approving any asset; before release |
| `toolbox/textures.mjs` | Texture pipeline (`npm run textures`): fetches CC0 originals into `assets/incoming/cc0/`, downscales tile-safely, builds one palette per country, writes `public/textures/` and review sheets in `assets/review/` | After any change to the manifest or a source |
| `toolbox/codex-brief-batch3.md` | Codex brief for batch 3 (upgrade parts, gearbox liveries, unique parts, road hazards, portraits), with the run command | When re-running any of those assets |
| `toolbox/codex-brief-golf-v3.md` | Codex brief for the Golf remake from web photo references (model, livery, gearbox liveries, roof pod), with the run command | When re-running the Golf v3 job |
| `toolbox/import-models.mjs` | Model import (`npm run models`): Codex hazards, upgrade parts, unique parts, liveries and portraits into `public/data/models.json`, `public/data/cars/` and `public/textures/`, with triangle checks | After any approved change to those assets |
| `toolbox/autopilot.mjs` | Balance runner (`npm run autopilot -- stages|runs …`): the autopilot drives every stage or every track headless with the real physics and run rules and prints times against the field, damage, money, podiums | Step 9 and after any change to physics, rules or stages |
| `toolbox/audio.mjs` | Audio import (`npm run audio`): downloads the CC0 sound effects and music (sources, pages and licences listed in it), cuts and encodes them to AAC in `public/audio/`, writes `sounds.json` and `CREDITS.md` | After changing any sound or music pick |
| `toolbox/shot.mjs` | Browser check runner: opens the dev server in Chrome (phone or desktop emulation, optional CPU slowdown), runs clicks and keys, saves screenshots, prints console errors | Self-checks before a gate (D89, D96) |
| `toolbox/codex-brief-drift-cards.md` | Codex brief for the 23 new drift card pictures, with the run command (run after the user approves the batch, D42) | When making or re-running the drift card art |
| `toolbox/plan-drift.md` | Drift redesign spec and build phases (D145–D160): handling per car, drift roads, score, field and money, cards, garage and team perks, HUD, balance | Building or changing anything of the drift game |
| `toolbox/codex-brief-italy.md` | Codex brief for the Italy foliage cards and house fronts, with the run command | Template for the other countries' Codex batches |
| `toolbox/codex-brief-gauges.md` | Codex brief for the four instrument clusters (one per car, after the real ones, with the web facts and sources found), the face + needle JSON format, with the run command | When making or re-running the cluster art |
| `toolbox/fable-brief-feel.md` | Brief for a Fable session at xhigh that reviews game feel, consistency and fun (D184): blind play first, then the decisions; writes `toolbox/review-feel.md`, its shots and scripts in `toolbox/review-feel/` (ignored by git) | Paste "Read `toolbox/fable-brief-feel.md` and follow it" into a new session with the Fable model; adopted findings become D-rows |
