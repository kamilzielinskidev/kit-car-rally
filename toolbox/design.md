# Kit Car Rally — Game Design Doc

Step 2 output (2026-11-25). Built from `decisions.md` D0–D69; decision IDs in brackets show where each rule comes from. Everything marked **Proposal** was new detail; the user approved the whole doc on 2026-11-25 (D70), so it is binding. Numbers marked *tune* are starting values for playtesting in step 9.

## 1. Pitch

A late-1990s privateer rally season on a phone. Pick one of four worn-out compact hatchbacks, each with its own crew and story, and fight through 15 village rallies across Poland, Italy, Mexico, France and Sweden. Every run is 8–10 short stages on a branching route map: pick your road, take one perk at the service park, and pray the money covers the repairs. Bank the cash, bolt on ridiculous upgrades, come back stronger. PS1 graphics, big-beat soundtrack, no voice — just pace-note icons and nerve.

## 2. Core loop

```
Garage (spend car's wallet on upgrades) → Track select (normal / heroic tiers)
  → Run:
      Stage intro (village, weather, time of day)
      → Stage (1–2 min, pace notes, live split vs leader + rival)
      → Stage results (time, position, standings, money, perk-offer quality)
      → Route map: pick next stage (1 of 2–3 nodes)
      → Service park: free 20% repair per zone, paid auto-repair, pick 1 of 3 perks, rival jab
      → next stage …
  → Run end: newspaper clipping, money banked (or failed-run rules)
→ Garage
```

[D16, D20, D31, D35, D36, D56, D58, D67]

## 3. Cars and crews

All four are playable from the start, fully independent: own wallet, upgrades, 15-track campaign and heroic progress [D15, D22, D24]. Lookalikes only: no real names, logos or badges [D14].

| | Golf lookalike | Civic lookalike | Corolla lookalike | Škoda lookalike |
|---|---|---|---|---|
| **In-game name (Proposal)** | Volksmobil Wolf GTi | Hondo Civil VTi | Toyama Kurolla 86 | Skodek Felicity Kit |
| **Based on** | VW Golf Mk2 GTI | Honda Civic EG | Toyota AE86 | Škoda Felicia Kit Car |
| **Drive** | Front | Front | Rear | Front |
| **Difficulty on car select** [D44] | ★☆☆ | ★★☆ | ★★★ | ★★☆ |
| **Stats (power / grip / weight / toughness, 1–5)** *tune* | 3 / 3 / 4 / 5 | 4 / 3 / 2 / 2 | 3 / 2 / 3 / 3 | 2 / 4 / 3 / 3 |
| **Signature trait** [D32] | **Tank**: body damage −30% | **High-rev kick**: +8% power above 80% of the rev range | **Drift**: sliding costs almost no speed | **Shoestring**: repairs −50%, money +25% |
| **Better perk offers when…** [D59] | the stage ends with no new damage | top speed beats the stage's target speed | total drift angle beats the stage's target | the run's repair spend so far is the lowest of your runs on this track |
| **Unique upgrade line** [D37] | Roof light pod (night visibility, then +hazard warning distance) | Cam tuning (raises the High-rev band) | Limited-slip diff (stronger, more controllable slides) | Village workshop (cheaper repairs, more free repair %) |

### Crews and story arcs (Proposal)

Text only, 1–2 lines per beat, shown on the stage-intro screen of the listed track [D13, D32]. Five beats per car; Claude writes, user approves.

- **Wolf GTi — Jürgen & Heike Falk.** A 54-year-old Hamburg taxi driver and his meticulous daughter. One last season to prove he is not too old. Beats: track 1 "the taxi still smells of cigars"; 4 Heike rewrites his notes in neat handwriting; 8 a works team offers Heike a job; 12 Jürgen nearly quits after a crash; 15 father and daughter finish together, whatever the result.
- **Civil VTi — Kenji Arai & Tom Price.** A broke karting prodigy from Osaka and a British backpacker who answered a flyer. Beats: 1 Tom reads "left" as "right"; 4 they sleep in the car; 8 Tom finally gets the notes right; 12 a scout watches; 15 the contract (or not).
- **Kurolla 86 — Yui Hoshino & Goro Hoshino.** A night-shift courier who drifts everywhere and her grandfather, a retired rally mechanic. Beats: 1 Goro hates the drifting; 4 his old rival recognises the car; 8 Goro admits the drifting is fast; 12 the family garage gets its sign back; 15 Goro's last rally.
- **Felicity Kit — Pavel Dvořák & Marta Kowalska.** A Czech farm mechanic and a Polish schoolteacher who funds the season with quiz-show winnings. Beats: 1 entry fee paid in coins; 4 the village holds a bake sale; 8 a sponsor offers money for a ridiculous livery; 12 the car is held together by tape; 15 the whole village shows up at the finish.

Co-driver tips on first appearance of each system are separate, generic lines [D44].

## 4. Countries and tracks

Five countries, named after the real country; tracks are real villages, all verified to exist on 2026-11-25 (most are also real rally stage names). Shown without diacritics where the UI font lacks them [D45, D47, D49].

| Country | Surface and feel | Generator character | Road hazard [D62] |
|---|---|---|---|
| Poland | Masurian forest gravel; birches, lakes, crests, jumps | Fast flowing corners, many crests and small jumps, narrow (5–6 m) | Wild boar |
| Italy | Ligurian tarmac; stone walls, hill villages, sea views | Twisty, walls close to the road, medium width (6–7 m), elevation changes | Vespa |
| Mexico | Dusty orange mountain gravel; cacti, adobe | Long fast sections, wide (6–8 m), loose edges, dust | Goats / stray dog |
| France | Alpine tarmac with snow and ice patches; hairpins, drops | Hairpin sequences, mixed grip patches, drops with low barriers | Cows |
| Sweden | Värmland snow over gravel; snowbank walls, red wooden houses | Very fast, wide, snowbanks you can lean on, low grip | Moose |

Order is interleaved with rising difficulty: tracks 1–5 visit each country once, 6–10 again, 11–15 a third time [D47]. **Proposal:** Italy first (tarmac is the grippiest surface to learn on), Sweden last in each block.

| # | Track (village) | Country | Rows on route map | Stages per run | Normal: recommended avg upgrade level |
|---|---|---|---|---|---|
| 1 | Apricale | Italy | 8 | 8 | 0 |
| 2 | Paprotki | Poland | 8 | 8 | 0 |
| 3 | Otates | Mexico | 8 | 8 | 1 |
| 4 | La Bréole | France | 8 | 8 | 1 |
| 5 | Rämmen | Sweden | 8 | 8 | 1 |
| 6 | Baiardo | Italy | 9 | 9 | 1 |
| 7 | Babki | Poland | 9 | 9 | 2 |
| 8 | El Chocolate | Mexico | 9 | 9 | 2 |
| 9 | Saint-Disdier | France | 9 | 9 | 2 |
| 10 | Vargåsen | Sweden | 9 | 9 | 2 |
| 11 | Triora | Italy | 10 | 10 | 3 |
| 12 | Stańczyki (railway viaducts) | Poland | 10 | 10 | 3 |
| 13 | Guanajuatito | Mexico | 10 | 10 | 3 |
| 14 | Saint-Léger-les-Mélèzes | France | 10 | 10 | 3 |
| 15 | Sysslebäck | Sweden | 10 | 10 | 3 |

Beat a track = podium (top 3) on normal → next track opens for that car, and all 3 heroic tiers of that track open [D31, D46, D47].

## 5. A run in detail

### Stages and the route map

- Stage length 1–2 min at the field leader's pace [D25]. ~12 stages per country (~60), each also driveable reversed (~120) [D20, D60].
- A track's route map is predefined: rows ordered by difficulty, 2–3 nodes per row, the player picks one node after each stage [D18, D20]. The map layout is fixed per track; weather, time of day and events come from the run seed [D16].
- Each node shows: surface, length, direction (normal / reversed), weather forecast (e.g. "70% rain") [D64], your personal best on it with this car [D66], and its reward.

| Node type | What it is | Where |
|---|---|---|
| Stage | Normal stage, normal money | Any row |
| Shakedown | Short stage, no money, guaranteed perk pick at the next service | Rows 1–3 [D60] |
| Sponsor Bet | Finish within 105% of the leader: +$X, else −$Y *tune* | Middle rows [D60] |
| Repair voucher | Stage + next service bill −50% [D55] | Any row, max 2 per map |
| Power Stage | Last row only, fixed, double money [D60] | Last row |

### Weather and time of day

- Normal mode: day, dawn or dusk, from the run seed. Night only in heroic [D65].
- Weather per stage: dry, damp, rain, fog, snowfall (Sweden/France only). Forecast shown on the node, resolved by the run seed on arrival [D64].

### The field, splits and standings

- **Field (Proposal):** 9 fictional drivers per track (names and nationalities in data). Each has a skill factor: the leader drives at the track's reference pace, the slowest at ~112%. Per-stage noise ±1.5% from the run seed [D31].
- **Reference pace:** computed by the generator from the stage spline at the track's recommended upgrade level, so the field gets "harder" exactly as fast as cars are expected to improve [D37].
- **Rival:** one named driver seeded just above the podium cut-off (usually the field's 2nd–3rd fastest). Portrait, car silhouette, one text jab per service park. Beat them over the whole run: bonus money [D58].
- **HUD splits:** at 3 checkpoints per stage, show ± seconds vs the leader and vs the rival [D58].
- **Standings** after every stage: overall position and gap.

### Failing a run

- Wreck (body zone reaches 0) → run fails at once [D43].
- A stage over 150% of the leader's time → **last chance**. A second one → run fails [D57].
- Exit to main menu or retire → run fails [D50, D51]. No stage restart [D50]. No mid-run save: a killed app loses the run [D51].
- Failed run: keep money from completed stages, lose the failed stage's reward, pay a repair bill [D23].

### Service park

In this order, automatically, then one choice [D34, D35, D36, D56]:
1. Free repair: 20% of each damage zone.
2. Paid repair from run money, most critical first: body → engine → suspension → tyres. Stops when money runs out; the rest carries over. Run money never goes below 0.
3. Rival jab (text), co-driver tip if a system appears for the first time.
4. **Pick 1 of 3 perks.** Better offers (rarer perks, or 4 options instead of 3) when the stage beat its target time, top speed, or the car's own trigger [D19, D59].

## 6. Perks

Temporary (next stage, or next 3 stages) or whole-run [D17]. Offers are drawn from the shared pool plus the car's own 3 perks; devil's deals are rare offers [D61]. All values *tune*.

### Shared pool (Proposal)

| Perk | Duration | Effect |
|---|---|---|
| Fresh rubber | Next stage | +8% grip |
| Remap chip | Next 3 stages | +6% power |
| Recce footage | Next stage | Pace notes show one extra corner ahead |
| Launch control | Whole run | −0.5 s at every stage start |
| Sump guard | Whole run | Engine damage −25% |
| Reinforced arms | Whole run | Suspension damage −25% |
| Lucky mascot | Whole run | +10% money |
| Sticky compound | Whole run | Tarmac grip +8%, gravel and snow grip −4% |
| Studded tyres | Whole run | Snow and ice grip +12%, tarmac grip −5% |
| Rally lights | Whole run | Night visibility +50% (heroic) |
| Duct tape | Whole run, once | When body drops below 20% mid-stage, restore 30% |
| Second wind | Whole run, once | Forgives one extra last-chance stage |
| Clean streak | Whole run | +1% top speed per stage finished without new damage, max +5% |
| Sponsor decal | Whole run | +$150 per stage finished in the top 5 |
| Grudge | Next stage | +3% speed while the rival is ahead on the split |

### Devil's deals [D61]

| Perk | Upside | Downside |
|---|---|---|
| Bald tyres | +12% top speed | Puncture chance ×3 |
| No sump guard | +25% money | Engine damage ×2 |
| Lightened shell | +6% acceleration | Wreck meter −30% |
| Borrowed money | +$2,000 now | −$3,000 at run end (win or fail) |
| Sleepy co-driver | +30% money | Pace notes appear half a corner later |

### Car-only perks (Proposal)

| Car | Perks |
|---|---|
| Wolf GTi | **Bull bar** (no damage from hits under 40 km/h) · **Torque fill** (next 3 stages: +8% acceleration out of corners) · **Autobahn gears** (+4% top speed, −3% acceleration) |
| Civil VTi | **Redline** (High-rev kick +5% stronger) · **Featherweight** (−8% weight, body damage +15%) · **Screamer** (next stage: +10% top speed) |
| Kurolla 86 | **Handbrake hero** (handbrake slides lose no speed for 1 s) · **Downhill legend** (+6% speed downhill) · **Smoke show** (+$40 per long drift, max $400 per stage) |
| Felicity Kit | **Spare-parts bin** (+5% free repair per zone) · **Underdog** (+15% money on stages finished outside the top 3) · **Village mechanic** (next service: first $500 of repairs free) |

## 7. Damage

Four zones, each with a green / yellow / red state on the HUD car icon (plus a fill pattern, not only colour) [D43]:

| Zone | Effect as it drops | Repair priority |
|---|---|---|
| Body | Wreck meter: 0 = run fails; visible dents; comic parts fly off at 60%, 35%, 15% [D63] | 1 |
| Engine | Power −1% per 5% damage, max −20%; exhaust stops flaming at red [D63] | 2 |
| Suspension | Steering pulls to one side, slower turn-in | 3 |
| Tyres | Less grip; puncture chance rises; a puncture lowers top speed and adds suspension damage until the stage ends | 4 |

Damage scales with impact speed squared: scrapes under ~20 km/h cost almost nothing (touch steering is imprecise), a tree at 90 km/h can take half the body [D43] *tune*.

## 8. Run events and hazards

Rolled per stage from the run seed, ~25% chance that a stage has one *tune* [D16, D62]:

| Event | Effect |
|---|---|
| Country road hazard | Boar / Vespa / goats or dog / cows / moose on the road; late "Caution!" pace-note icon [D62] |
| Fog bank | Visibility drops for one section |
| Sudden shower | Grip drops for the rest of the stage |
| Lost page | No pace notes for ~20 s ("Sorry! Lost the page!") |
| Fallen tree | Road narrows to one lane at one spot, flagged by a "Caution!" note |

## 9. Heroic tiers

Open together once normal is beaten on that track; each shows a recommended upgrade level. Tiers stack [D21, D46, D65].

| Tier | Adds | Field pace | Money | Recommended avg level |
|---|---|---|---|---|
| Normal | — | 100% | ×1 | see track table |
| Heroic I | Night stages | −3% | ×1.5 | 4 |
| Heroic II | + **Private team**: no service-park repair at all (not even the free 20%); repairs only on Repair-voucher nodes, which become full paid "repair stops" | −6% | ×2 | 4–5 |
| Heroic III | + **Hungover co-driver**: pace notes one corner late | −9% | ×3 | 5 |

## 10. Money and upgrades

All numbers *tune*. Target: one car's full normal campaign (≈15 wins + ≈8 failed runs) earns ≈70% of the cost of maxing that car; heroic runs earn the rest [D37].

**Stage reward** = position reward × track multiplier, where track multiplier = 1 + 0.15 × (track − 1) and heroic multiplies again.

| Position | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| $ | 450 | 400 | 360 | 320 | 290 | 260 | 230 | 200 | 180 | 160 |

- Run podium bonus × track multiplier: 1st $1,200, 2nd $800, 3rd $500. Beating the rival: +$500 × track multiplier [D31, D58].
- Repairs: $8 per damage % per zone × track multiplier; Škoda −50%; voucher −50% [D32, D55].
- Failed-run bill: 10% of the run's money [D23].

**Upgrades** [D37, D48]: 5 lines × 5 levels + car-unique line × 3 levels. Price rises ×1.6 per level; effect per level shrinks.

| Line | L1 | L2 | L3 | L4 | L5 | Effect per level (L1→L5) | Visual at L1 / L3 / L5 [D48] |
|---|---|---|---|---|---|---|---|
| Engine | $1,800 | $2,880 | $4,610 | $7,370 | $11,800 | +5 / 4 / 3 / 2.5 / 2 % power | Bigger tailpipe / twin pipes / cannon with flames, louder |
| Gearbox | same | | | | | +4 / 3 / 2.5 / 2 / 1.5 % acceleration | Small sticker / more stickers / parody sponsor livery |
| Suspension | same | | | | | +4 / 3 / 2.5 / 2 / 1.5 % handling, −damage | Higher ride / mud flaps / flaps dragging |
| Tyres | same | | | | | +4 / 3 / 2.5 / 2 / 1.5 % grip | Wider rims / arch flares / fat tyres poking out |
| Body | same | | | | | +6 / 5 / 4 / 3 / 2 % toughness | Bash bar / roll cage / plywood armour + strapped spares |
| Car-unique | $3,000 | $4,800 | $7,680 | — | — | see §3 | Golf roof light pod · Civic giant wing · AE86 pop-ups + drift wing · Škoda overloaded roof rack (L1 / L2 / L3) |

Maxing one car ≈ $158k. The garage turns the car slowly after every purchase [D48].

## 11. Driving and controls

- Sim-cade handling between Sega Rally and PS1 Colin McRae: weight transfer, braking before corners, tarmac > gravel > snow grip, handbrake for hairpins; always-on gentle auto counter-steer; automatic gearbox; one chase camera [D33].
- Touch, landscape: analog drag-steering anywhere on the left half (a faint thumb marker shows the drag origin); right side: large throttle, brake, handbrake. No tilt, no options [D11].
- Desktop: keyboard (arrows/WASD, Space handbrake) and gamepad (Gamepad API) [D11].
- Physics runs at a fixed time step, independent of frame rate (30 FPS phones, 60 FPS desktop) [D8].

### Pace notes [D12]

- Icons + short text, top centre: the current call and the next one. Corner grades 1 (hairpin) to 6 (flat out), with modifiers: long, tightens, opens, into, don't cut, crest, jump, bridge, tunnel, Caution! [D79: into; D80: tunnel].
- Generated from the stage spline: curvature → grade, length → long/short, elevation → crest/jump. Called ~3 s ahead at current speed.
- Hungover co-driver (heroic III) delays calls by one corner; Lost page removes them for ~20 s.

## 12. Screens and HUD

Screen stack: only the top screen takes input; back pops [game-ui-ux skill].

Title → Car select → Garage → Track select → (run: Stage intro → Stage → Stage results → Route map → Service park → …) → Run end newspaper → Garage. Overlays: Pause (resume, settings, retire run, exit to main menu) [D50], Settings (language, music volume, SFX volume, vibration on Android, reset progress) [D50].

**Stage HUD (landscape), inside the safe area:**

| Position | Content |
|---|---|
| Top left | Stage time; split vs leader (▲/▼ seconds); split vs rival |
| Top centre | Pace notes: current call large, next call small (e.g. `R4 long` › `L2`) |
| Top right | Position (P4), damage car icon (4 zones) |
| Bottom centre | Speed and gear, small |
| Left half | Invisible drag-steer zone with a faint thumb marker |
| Bottom right | Large throttle; brake and handbrake above it |

- HUD reacts to game events (split reached, damage changed), not polling.
- Colour never carries meaning alone: damage zones also use fill pattern; split delta also uses ▲/▼.
- Text: chunky 90s font, OFL or similar free licence, sized for a 6-inch phone at arm's length; layouts allow ~30% longer Polish strings [D30, D49].
- Gamepad on desktop: every menu has a focused control on open.
- Portrait on phones shows a "rotate your phone" screen (iOS cannot lock orientation).

**Run end newspaper** [D67]: a PS1-style front page with a headline built from run events ("Plywood Felicity stuns Stanczyki as moose claims three cars"), position, money, rival result. EN and PL templates.

**Car select:** 4 cars, difficulty stars, crew portraits, one-line pitch each.

## 13. Art bible

### Rendering (PS1 look) [D49]

| Element | Rule |
|---|---|
| Internal resolution | Render to a low-res target, height 240 px (auto-scaled down to 180 px if frame time is high), width from screen aspect; upscale with nearest-neighbour |
| Vertex snapping | Snap clip-space vertex positions to the internal pixel grid (classic PS1 wobble) |
| Affine textures | No perspective correction. WebGL2 GLSL ES 3.00 has no `noperspective`, so multiply UVs by `w` in the vertex shader and divide in the fragment shader |
| Lighting | Per-vertex (Gouraud), one directional light + ambient per country and time of day. Custom shader: three.js `MeshLambertMaterial` is per-fragment in current versions |
| Colour | Quantise to 15-bit (5 bits per channel) with a light 4×4 ordered (Bayer) dither. No scanlines |
| Fog | Linear distance fog in the country's sky colour; draw distance ~250 m |
| Textures | Nearest filtering, no mipmaps, atlases ≤ 256×256 |
| Shadows | One blob shadow under the car; none elsewhere |
| Sky | Gradient + low-res sky texture per country and time of day |

### Mood and palettes [D49]

Bright, saturated late-90s arcade-rally look: blue skies, strong colours per country.

| Country | Palette notes |
|---|---|
| Poland | Deep forest greens, white birch bark, brown gravel, lake blue, grey-blue sky |
| Italy | Terracotta roofs, ochre stone, olive green, Ligurian sea blue |
| Mexico | Burnt orange dust, cactus green, adobe pink, hard cobalt sky |
| France | Granite grey, dark pine, snow white, deep alpine blue |
| Sweden | Snow white, pale ice blue, falu-red wooden houses, low orange sun |

### Polygon budgets [D26, D48]

| Asset | Budget |
|---|---|
| Car body | ≤ 600 triangles |
| Car upgrade parts (all fitted) | ≤ 300 triangles; car + parts ≤ 900 |
| Roadside prop (tree card, rock, sign, hay bale) | 20–200 |
| Building | ≤ 300 |
| Animal hazard | ≤ 120 |
| Visible scene | ≤ 15,000 triangles, ≤ 100 draw calls |

Models are written by Claude as mesh data and reviewed in a dev model-viewer page [D26].

### Texture spec for Codex [D3, D42]

- Codex generates at its native size; Claude reduces: nearest-neighbour downscale to 64×64 (props, details) or 128×128 (road, ground, car livery), quantise to 32 colours (road/ground) or 16 colours (props), then packs atlases.
- Surface textures must tile seamlessly. Flat, even lighting, no baked shadows. No text, letters, logos or brand marks (legal, D14).
- File names: `<country>_<group>_<name>.png`, e.g. `poland_road_gravel.png`, `car_wolf_livery.png`.
- Per country ~10 textures: road surface, road edge blend, ground, rock, tree bark, foliage card, building wall, roof, sign or fence, sky. Plus per car: base livery and a parody sticker sheet. ≈ 60 textures total.
- Batches of ~10, each approved by the user before Claude runs `codex exec`; results shown as a contact sheet [D42].

**Texture brief template** (one per texture, sent to Codex):

```
File: <country>_<group>_<name>.png
Use: <where it appears, e.g. "gravel road surface, Poland">
Tiling: <seamless both axes | none>
Final size after reduction: <64 | 128> px, <16 | 32> colours
Style: late-1990s PS1 game texture, photo-sourced look, flat even lighting, no shadows, no text, no logos
Palette hints: <from the country palette above>
Content: <what is in it, e.g. "fine brown gravel with small stones and tyre ruts">
Avoid: <e.g. "puddles, leaves, perspective, borders">
```

## 14. Audio direction [D26, D42, D49]

- **Mix buses:** master → music, SFX, engine. Volume sliders in dB. No voice-over, so nothing ducks.
- **Engine:** CC0 engine-loop recordings (idle, low, mid, high RPM) cross-faded and pitched by RPM. Per car: Golf grunty, Civic high-rev scream, AE86 raspy, Škoda buzzy. Exhaust upgrade levels raise volume and add pops and bangs on lift-off [D48].
- **SFX (CC0):** tyre loops per surface (tarmac, gravel, snow), skid, light and heavy impacts, scrape, puncture, splash, part flying off, each road-hazard animal or Vespa, countdown beeps, UI click, perk pick sting, newspaper print.
- **Music (AI-generated, user runs the tool):** keep a copy of the tool's terms with the files.

| Track | Prompt |
|---|---|
| Menu | Late-90s trip-hop, 90 BPM, dusty breakbeat, warm Rhodes, vinyl crackle, loopable 2:30, instrumental |
| Garage | Chilled big-beat, 100 BPM, funky bassline, light scratching, loopable 2:00, instrumental |
| Driving × 5 (one per country) | 1998 big beat / breakbeat, 128–140 BPM, distorted breaks, acid bass, short brass or synth stabs with a hint of the country's folk instrument (Poland accordion, Italy mandolin, Mexico trumpet, France musette, Sweden fiddle), loopable 3:00, instrumental |
| Drum'n'bass heroic | 1998 drum'n'bass, 170 BPM, Amen break, Reese bass, dark pads, loopable 3:00, instrumental |
| Stingers | Win fanfare 5 s, fail sting 4 s, last-chance alarm 2 s — big-beat style |

## 15. Stage generator and acceptance check

**Generator** [D10, D18]: a spline road built from corner and straight segments using per-country rules (corner radius distribution, width, elevation, crests, jumps, hairpin sequences, roadside props). Claude hand-picks seeds and adds hand tweaks (a jump, a bridge, the Stańczyki viaducts) stored as data. The game loads the data; it does not generate at runtime.

**Acceptance check** (runs in the generator for every stage and its reversed version) [D10, D25, D60]:
- Road never crosses itself; minimum clearance between road segments.
- Corner radius never below the country's minimum.
- Reference time between 60 and 120 s.
- Width never below drivable minimum for the surface.
- Every corner gets a pace-note grade.
- No jump lands on a corner of grade ≤ 2.

**Fun checks** (both directions, thresholds *tune*) [D79]: longest gap without a call, never 3 calls inside 2 s, grade mix and share, no long runs of identical calls or plain left-right swaps, at least 2 big brakes, rest after hard blocks, per-country counts (jumps, hairpins, crests hiding a corner). Of up to 8 layouts passing everything, the most varied one is kept. Each country adds one set piece type: Italy walled village chicane, Poland signature jump, Mexico watersplash, France switchbacks, Sweden lake edge.

## 16. Out of scope for v1

Mid-stage puncture decision, feat-unlocked perks, shared early-track unlocks [D68]; online features, ghosts, daily runs [D39]; voice-over [D12]; tilt and auto-throttle [D11]; tyre choice and car setup [D34]; mid-run saves, export/import save, install hint [D38, D51]; analytics [D29].

## 17. Proposals approved

Approved by the user on 2026-11-25 (D70); "Proposal" labels above are now binding:
1. Parody car names and crews (§3).
2. Car stats, perk-offer triggers and unique upgrade lines (§3).
3. Track order with Italy first (§4).
4. Field of 9 drivers, rival seeding (§5).
5. Perk lists and numbers (§6).
6. Damage numbers (§7) and events (§8).
7. Heroic II as "no service repairs at all" (§9).
8. Money and upgrade numbers (§10).
9. Music prompts (§14).

Sources for the village check (2026-11-25): rally-maps.com (Paprotki), Wikipedia (Rally Mexico 2019/2023: El Chocolate, Otates, Guanajuatito), ewrc-results.com (Rally Sweden: Vargåsen, Rämmen), WRC.com Monte-Carlo 2025 stage guide (La Bréole, Saint-Léger-les-Mélèzes), rally-maps.com (Sanremo: Apricale, Bajardo, Molini di Triora), Wikipedia (Stańczyki, Babki in Gołdap County, Saint-Disdier, Sysslebäck).
