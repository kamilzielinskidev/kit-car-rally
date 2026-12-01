# Game feel, consistency and fun review (Fable agent, 2026-11-30, D184)

An independent agent played Kit Car Rally as a first-time phone player, then looked at the long term,
then read the decisions. This closes phase 8 of `toolbox/plan-drift.md`. Report only: no game file was
changed.

How it was played. One Chrome context with phone emulation (844×390, touch, fresh profile) for the
whole first session: boot, title, car pick, controls intro, race 1, four card picks, newspaper,
garage, race 2, a purchase, the first sector of track 2, pause, settings, retire, the menus in Polish.
Then one desktop context (1280×720, keyboard) for the same flow. I did the controls intro and the
first drift by hand, step by step. The rest of race 1 was driven by a "robot thumb": a script that
steers along the road and sends synthetic touch or key events into the game's own input code, either
flicking the handbrake into every bend or never using it. Race 2 was driven by the game's own
autopilot. Long term: four headless careers, every road once per car, and simulations of card offers
and road events with the game's own rules. Evidence is in `toolbox/review-feel/`; numbers without a
screenshot are in `toolbox/review-feel/measurements.md` (cited as M1–M7).

Each finding says what it rests on: **seen** (a screenshot or frame sheet), **measured** (a number
from a run) or **inferred** (read from code or data). I cannot touch a phone or hear the game, so
every claim about touch feel or about how the sound mix lands is inferred.

In short: the drift, the look and the card moment work. The chain rules and the first hour do not.
The game cheers for drifting and pays for never touching anything, and it explains neither.

## 1. Blockers

None. Nothing stopped play or lost progress in about 45 boots, three whole races and some 25 part
races; the profile survived every reload.

Three things came close and are in the findings:

- **Nose against a wall on the road** (finding 8). Steps: Kurolla 86, Colle di Nava, hit the outside
  wall of a slow bend head-on at under 10 km/h so the car stops square to it, keep holding the gas.
  The car sits at 0 km/h for as long as the gas is held; nothing puts it back on the road and no hint
  shows. Holding the brake reverses it out. A player who does not find that has to retire.
- **The Kurolla 86 career never passes track 11** for the reference autopilot (finding 23).
- **The newspaper's only button is under the fold on a phone** (finding 14). The screen scrolls, so
  it is reachable.

One boot, the very first of the session, logged three aborted downloads and `TypeError: Failed to
fetch` from `src/load.ts:30`. I restarted my own browser script right after and could not see how the
loader coped. It did not happen again; a dev-server reload is the likely cause.

## 2. Rubric

| Loop | Score | Evidence | Weakest moment | Reference game: what it does there |
|------|-------|----------|----------------|------------------------------------|
| 1. One drift | 4 | First drift 4.5 s after GO, on my first try by touch (`drift1-sheet.jpg`). With no handbrake at all the car still drifts by 6.4 s (M1). It keeps its speed when the steering is eased: 52 → 51 km/h (M7). The cars feel different inside five seconds (`kdrift-sheet.jpg`, M5). Smoke and the camera show the angle | The exit. A drift ends in a small grey "+46" that shows for 0.9 s. Holding full lock, which is what a beginner does, took the Wolf from 61 to 25 km/h in one second, and nothing says to ease off since the tip went (D180) | Mario Kart 8: sparks change colour the longer a drift is held, and letting go fires a boost sized by the colour, so the exit is the payoff. CarX Drift Racing: the points of the drift in progress count up beside the car all the way through it |
| 2. A chain and its bank | 2 | The heat is the best feedback in the game: smoke, the number and a glow change at ×3, ×4 and ×5 (`r1b-sheet-mid.jpg`, `lost2627-sheet.jpg`). But 78 drifts kept 4,986 points where a clean 116 kept 32,495 on the same road (M1). A 0.6% tap took 2,627 points. Chains ended with no hit and no reason given (`lostA-sheet.jpg`). The bar turns red before good news (`bank1b-sheet.jpg`). The multiplier tops out after four drifts, so a good driver sits at ×5 all race | Losing a big chain to a light touch with no way to have banked it first. The only cash-out is three seconds without drifting, which a run of bends does not allow | Tony Hawk's Pro Skater 2: the player ends the combo by landing whenever they like, so the size of the risk is theirs to set. CarX Drift Racing: touching a wall voids the drift in progress only; what the earlier drifts earned stays |
| 3. The race | 3 | The card moment is a good breath: one second of slow motion on a straight, three tilted cards, nothing interrupted (`cards1-in-sheet.jpg`). The road never feels empty. But the first board comes 47 s in and says P10, −4,049, and the gap grows at every split. 58% of picks are three commons and 36% of the cards offered are about damage or money (M3). Nine races in ten turn to rain unannounced (M4). The finish is a car rolling to a stop (`finish-sheet.jpg`) | The offer itself. In eight picks I had one real choice (Glass car). At split 4 of the desktop race all three cards were small defensive commons | Slay the Spire: all three reward cards act in the very next fight, and every common shown raises the chance of a rare in later rewards, so a dry spell cannot last |
| 4. The run | 3 | The newspaper is the most charming screen: my car in the photo, a headline about me, the rival's line (`k16-paper.png`). A win reads well: six money lines, $3,365, "Next rally unlocked!" (`p29-paper2.png`). A loss pays $299 against $3,240 for the cheapest upgrade, leaves the same road as the only choice and takes five taps to retry. The first garage visit is six disabled buttons (`p04-garage.png`). One win buys one pip whose effect I could not see (`p30-buy-1.2s.png`) | The minute after a lost race: nothing to buy, nothing new to try | Slay the Spire: a lost run still fills an unlock bar, and the end screen shows the new cards and relics it added for next time. Balatro: a new run is two taps from the game-over screen |
| 5. The campaign | 3 | Five countries that look like different places (`world-sheet.png`), 15 roads, 3.3–4.9 h per car for the autopilot (M5). Stalls: the Wolf needs 13 tries at track 10, the Civil four tries at track 1, the Kurolla 86 never passes track 11. The stars do not match: the ★★ Felicity has the easiest campaign. Each car starts again at $0 on the same 15 roads (D24). I played by hand only to track 2; the rest is measured or read | Opening the heroic tiers after the first win: three purple buttons that say "+5%", "+10%" and a co-driver rule that no longer exists (`p32-heroic.png`) | Slay the Spire's Ascension and Balatro's stakes: every level adds one named rule that changes how you play, never only bigger numbers |

## 3. Blind notes

Written in phase 1, before any decision or plan was opened. Unedited apart from heading levels. Times
in square brackets are session seconds; times like 0:47 are the race clock.



### Phone session (844×390, touch, fresh profile, one browser context)

- [0.8 s] Boot. Loader: logo "Kit Car Rally", thin bar, a percentage (saw 94%), then "Tap to start" pulsing. On localhost it is done in ~0.2 s, so I cannot judge the wait. public/ is 14 MB, 11 MB of it audio (measured, du). Evidence: boot-sheet.jpg.
- [0.8 s] The loader is clean and on-brand (same yellow italic face as the title). No hint of what the game is while waiting: no car, no "drift" word, no tip.
- [22 s] Title. Logo, tagline "A privateer rally season, 1998", PLAY, SETTINGS, a red hatchback on a grey turntable in an empty green field with two hills. Evidence: p02-title.png.
- The tagline says "rally season". Nothing on the title says drift, score or cards. As a first-timer I expect a rally game against the clock.
- The title scene is bare: flat green, two hills, one car. Charming low-res look, but static and empty next to the logo's energy. The car does not spin (or spins too slowly to see in two shots).
- [37 s] Car select. Four cards: two crew portraits, name, stars, one-line pitch, four stat bars, a blue trait line. Evidence: p03-cars.png.
- I pick a car without seeing a car. The 3D car is hidden behind the cards; only crew faces show. The portraits are lovely, but they have no names and no role, and I do not know why a drift car has a crew of two.
- Stars have no label on screen. I read ★★★ as "best car" first; the pitches suggest it means "hardest". Ambiguous.
- "Weight" bar: is a long bar good or bad? Not said.
- The trait lines are the first place the game says "chain", "points", "banked points". None is explained yet. "knocks under 30 km/h keep the chain" means nothing to me at this point.
- The pitches are the best writing so far ("The village believes in you"). They sell character, which the bars do not.
- "cheap to fix" (Skodek) tells me repairs cost money. (Later check: do they?)
- [54 s] Garage. I land in an upgrade shop with $0: six lines, all buttons disabled, the list scrolls (Body is cut off at the fold, the sixth line is hidden). For a first-timer this screen is a dead stop between "pick a car" and "drive". Evidence: p04-garage.png.
- Upgrade texts mix effect and cosmetic in one line ("More power: faster drifts, more points. Bigger exhaust."). Nice idea: I can see the upgrade on the car. Here "drift" and "points" appear for the first time in plain words.
- "Roof light pod: See further at night, then spot hazards sooner." Hazards? Sounds like another game.
- The primary button says CHOOSE RALLY. Is it a rally or a drift contest?
- The car on the turntable does spin here (different angle in p04, p05, p06). Good.
- [66 s] Team perks. Nine permanent perks, $3,500 to $25,000. Texts are short and clear. They talk about cards, rerolls, splits, chain bar, wreck: so there are cards, a chain with a bar, splits that patch "parts", and wrecks. This is the first screen that tells me what the game is, and it is two taps off the main path. Evidence: p05-perks.png.
- "Pit crew: Every split patches each part 2%": so the car has parts with damage.
- [68 s] Rallies. 15 named roads, 14 locked "podium the previous rally". The start button is labelled NORMAL; I had to think for a second to see it is the start button and not a difficulty toggle. Detail line: "Italy · Tarmac · about 5 min · 4 splits · Recommended upgrade level 0 (yours 0.0)". Evidence: p06-tracks.png.
- 5 minutes for one race on a phone is long for a first try. No shorter taster.
- Taps from title to driving so far: PLAY, car, CHOOSE RALLY, NORMAL, then (next) START. Five, with one dead screen (garage at $0).
- [87 s] Race intro. "Rally 1 · Normal / Colle di Nava / Italy · Tarmac · 5.2 km · 4 splits / Dry · Day", START RACE, BACK. Everything here was on the previous panel except "Dry · Day" and the exact length. It is one more tap and it tells me nothing about what to do: no goal ("finish on the podium by points"), no rival, no map, no word on drifting. Evidence: p07-intro.png.
- [100 s] First race, on the line. The road, the stone walls, the cypress trees, two waving pixel spectators: this is the first moment the game looks like something I want to play. Evidence: p08-learn-steer.png.
- HUD at first sight: clock top left, a five-row board (MORETTI, CASSANI, RIBALDI ⚔, NOVOTNÝ, YOU at 10) with "—" for every score, a pause button, a vertical bar with four dots, a minimap, "0 pts" top centre, "P-" and a small green car top right, a round dial, BRAKE and GAS. A lot of small things at once; measured sizes (CSS px at 844×390): board 89×66 (rows ~13 px), score 41 px wide, position 22×22, damage car 22×37. I could not read the board on a real phone without bringing it close (inferred from sizes).
- A clock runs top left, biggest text on the HUD. If the score decides the race, why is the clock the biggest thing?
- [100–153 s] Controls intro. Three steps, each with a moving ghost hint and a green tick: "Drag left or right to steer", "Hold GAS" (button glows yellow), "Slide down on GAS: handbrake" (arrow on the button). Clear, quick, and the car is held on the line so nothing is lost. The best-made teaching in the game so far. Evidence: p08, p09, p10, p12, count-sheet.jpg.
- The intro teaches three controls but not the game. Nothing says "handbrake + steer = drift", "drifts score", "hits lose the chain". After the tick on the handbrake step the countdown starts and I am on my own.
- BRAKE is never taught or mentioned.
- Countdown 2, 1, GO! (the "3" was gone before my 100 ms frames caught it, or never shown). Launch is slow: 16 km/h at 0.9 s, 41 km/h at 2.4 s, 62 km/h at 4.0 s (measured, Wolf GTi, no upgrades).
- [clock 0:04.5] First drift, by touch, on my first try: full right on the thumb, slide down on GAS for 0.5 s. The GAS button turns red while the handbrake is on (good), smoke comes off the rear wheels, a white number starts counting under the score with a yellow bar under it. Time from GO to first drift points: 4.5 s. No frustration at all. Evidence: drift1-sheet.jpg.
- The drift itself: the tail steps out at once, angle peaks about 39°, and the car loses a lot of speed: 61 → 25 km/h in one second. It felt like a handbrake stop more than a drift. I got 29 points and no idea whether 29 is good.
- Smoke: big flat white clouds with a checkerboard edge. It reads as "PS1", but 0.5 s after the drift it covers the bottom third of the screen, including the car's wheels, the dial and the touch buttons. Evidence: d/a05.png.
- [0:05.5–0:08.1] After the drift the yellow bar drains and turns red. I read red as "about to lose it". At 0:08.1 it ran out, the number turned into "29 ×1", flew up, and the top score became 29 pts. So an empty bar BANKS the points. Good news shown in the colour of bad news. Evidence: bank1b-sheet.jpg.
- I hit the left wall lightly while watching the bar (body 1%). No sound cue I can check, a small puff.
- [0:08.7–0:18.7] Next ten seconds (robot thumb, same touch input path, flicking the handbrake into each bend): three drifts chained, the pot shows "46 ×2", then "90 ×2". A small grey "+46" pops under the bar when a drift ends. The log says that drift had tags hairpin, crowd, wall; on screen at 4 fps I saw only "+46". Evidence: r1a-sheet1.jpg, r1a-hud-crops.jpg.
- [0:14.2] Hit a wall at 47 km/h in a drift: the pot number turns red and falls apart, red text by the car: "Chain lost −191". Clear what was lost. It stings in the right way. The pot showed 95 and I lost 191: the pot shows points before the multiplier, the loss shows them after. I had to do the sum to see why the numbers differ.
- Crowds behind the walls appear in clumps at corners and wave. They make the road feel alive. I do not know yet that drifting near them pays.
- [0:18–0:44] A real chain (robot thumb, flick style): seven drifts linked through a run of bends, pot 107 → 644, multiplier ×2 → ×3 → ×4. Smoke and the pot number change colour with the multiplier: white at ×2, yellow at ×3, orange at ×4. I noticed the smoke colour before I noticed the "×3". This is the best feedback in the game: the screen itself heats up. Evidence: r1b-sheet-mid.jpg.
- When a drift ends a line pops under the bar: a word ("Insane!", "Awesome!"), the points ("+196") and up to three grey chips ("Hairpin", "Crowd", "Wall", "Long", "Big angle"). So the game does say what earned the points. But the chips are tiny (about 8–9 px text in CSS px) and grey on a busy sky, and they show for about a second while I am steering out of a bend. In 4 fps frames I caught them in 3 frames of 100. On a phone I would not read them (inferred). Evidence: r1b-tags-crops.jpg.
- "Insane!" for +196 and "Awesome!" for +152: the words are fun, but I do not know the ladder, and "Insane!" came on my third drift ever. If the best word comes that early it will not mean much later.
- [0:43.4] The bar ran out on a straight: "645 ×4" flew up, the score counted 29 → 2,609. A good moment: the count-up is quick and the number is big. No pause, no fanfare beyond that (I cannot hear the sound).
- The road so far: bends come in runs with short straights, walls on one or both sides, crowd clumps at the tight ones. It never felt empty. Speed stays 50–80 km/h in the bends and reached 132 km/h on the straight before the split.
- [0:47.2] First split: a gate with a red-white barrier and a crowd. The board fills in for the first time: MORETTI 6,658, CASSANI −343, RIBALDI ⚔ −554, NOVOTNÝ −1,744, YOU −4,049, and "P10". A small red-edged line at the bottom: "Leader +4,049 +$31".
- That hurt: I had what felt like a great first minute (a ×4 chain, "Insane!" twice) and I am last of ten, 4,049 behind, and even the ninth driver is 2,300 ahead of me. Nothing told me before this what a good score is. The game praised me for a minute and then told me I am the worst on the road.
- "+$31" for the split. With upgrades at $3,240 that is 1% of one upgrade.
- [0:47.8] Card moment. One second of slow motion, then the screen dims and three tilted cards drop in with "Pick a card". Pixel-art pictures are charming and readable. Evidence: p20-cards1.png, cards1-in-sheet.jpg.
- The cards: "Angle kit / Common / Drift angle +4° / New", "Hydraulic handbrake / Common / Rear grip −10% on a drift entry, Grip returns 0.2 s later / New", "Lucky mascot / Common / +10% money / New".
- I can judge only one of the three. "+10% money" of $31 is $3: obviously worthless now. "Rear grip −10% on a drift entry, Grip returns 0.2 s later" is two rules in mechanic-speak; I cannot tell if it is a buff or a trade. "Drift angle +4°" I understand, and I know from the car screen that angle pays. So I take Angle kit, not because I weighed it but because it is the only one I can read.
- The card text is small on the phone: body text about 9–10 px (seen in the screenshot). "New" under each card: new to me, or new this race?
- The split came on a straight at 130 km/h, so nothing was interrupted. The slow motion into the pick felt good, like a breath. I am P10 while picking, which makes the pick feel like it matters.
- Angle kit is also the name of the first garage upgrade. Same name, two different things (a card for this race, an upgrade forever).
- [0:48–1:42] Second sector, driven with NO handbrake (robot thumb: steer along the road, gas, brake when too fast). The car still drifts by itself in fast bends: three drifts, 3.6 s and 5.0 s long, tags "Fast", "Flick", "Crowd", "Wall", "Long", a bank of 361 ×3 = 1,084. So the handbrake is not needed to score; turning in at speed is enough. Then 40 s with almost no points at all on the slower, straighter part. Evidence: bot log (measured), r1c frames.
- [1:02.2] Ran wide off the road on the outside of a bend where there is no wall, right as the chain banked. On the grass a brown dust cloud covered the whole screen for about half a second: I could see nothing, not the car, not the road. Then the car sat on the grass at 0 km/h for a second and was put back on the road (no message). Body damage 3% → 11%. Evidence: crash1-sheet.jpg, crash1b-sheet.jpg.
- The full-screen brown blackout is the ugliest moment so far. The reset is kind (about 2 s lost) but silent; for a moment I thought the game had hung.
- [about 0:45 on] It started to rain: white streaks, grey sky, hazy hills. The intro said "Dry · Day". No message, no sound I can check, and (measured through the dev handle) tarmac grip went 1.00 → 0.82. The run has four "shower" events queued; only the first does anything. A first-timer on the first race gets an unannounced grip change one minute in.
- [1:41.5] Second split. Board: MORETTI 12,213, YOU −8,520, still P10. "Leader +8,520 +$13". I am falling further behind every sector and I earn $13. At this point I believe I cannot make the podium, with three more minutes to drive.
- [1:42.1] Card moment 2: "Welded diff / +10% drive while drifting", "Kevlar tyres / −35% puncture chance", "Long fuse / Chain bar +1.0 s". Under the cards a small line: "Angle kit I" (what I hold). Evidence: p21-cards2.png.
- Punctures? I have seen no puncture, no warning about them, and I do not know what one does. A card that lowers the chance of a thing I have never met is a dead card.
- "Long fuse" I understand now (the bar is the fuse) and I want it: the bar is what ends my chains on straights. This pick felt like a small decision. "+10% drive while drifting": drive = what? Speed kept?
- Second time in a row all three cards are "Common", all "New".
- [1:42–2:36] Third sector, flick style again, now in the rain. 17 drifts, 15 handbrake flicks, 5 chains lost (−305, −2,627, −25, −221 and a crumb), 1 chain banked (186 ×2 = 372). Net for 54 s of hard work: +373 points. Evidence: bot log (measured).
- [2:06.4] The big one: a ×5 chain, pot 525, pink smoke, a red glowing box around the pot, sparks. The car slid wide off the tarmac onto the grass on a bend with no wall, kept drifting on the grass for about 1.5 s with the pot still counting up (440 → 525, all of it off the road), then clipped a cypress at about 30 km/h: "Chain lost −2,627". Body damage from that hit: 0.6%. Evidence: lost2627-sheet.jpg.
- Two things in that moment. (a) Points keep counting while the car is fully on the grass. It looked wrong: I was clearly off the road and being paid for it. (b) A 0.6% tap took 2,627 points, which is 65% of everything I had scored in two minutes. The chain is all-or-nothing and there is no way to cash out before a risky bend except waiting about 3 s without drifting. I have no bank button.
- ×5 look: pink smoke, glowing red box around the pot, sparks from the car. It looks great and it says "danger, you have a lot to lose". Evidence: lost2627-sheet.jpg.
- The rain made the car slide wider (my robot's line that worked in sector 1 went onto the grass in sector 3). Nothing on the HUD says the road is wet.
- [2:35.7] Third split. MORETTI 20,171, YOU −16,106, P10. "+$4". The gap doubles every split. The race was lost at the first split and I still have 40% of the road to drive. For a first race this is a long, slow defeat.
- [2:36.3] Card moment 3: "Banker / Epic / +15% banked points" (gold border), "Stiff sway bars / Common / +20% drift assist", "Big angle / Common / +40% points above 35°". Under them: "Angle kit I · Long fuse I". Evidence: p22-cards3.png.
- First Epic. The gold border is the only thing that sets it apart; no flash, no sound I can check, the word "Epic" is small. +15% of a small score does not excite me at P10, but I take it because it is gold.
- "+20% drift assist": I do not know what the drift assist is. Nobody told me the car has one.
- One card has a white outline before I touch anything (keyboard focus ring, on the card index I tapped last time). On a phone it looks like the game pre-selected a card for me.
- [2:36–3:50] Fourth sector, flick style, rain. 18 drifts, 8 chains lost (−447, −465, −2,682, −104, −656, −28 and two of "−0"), 1 banked (123 ×2 = 282). Body damage 15% → 25%.
- [2:41.7 and 2:53.4] Two chains lost with no hit at all. Both times the car slid off a bend with no wall onto the grass, the pot kept climbing on the grass (75 → 222 in one case), and then the car was suddenly back on the road, standing still, with "Chain lost −447" / "−465". The message says what I lost, not why. I worked it out only from the second time: leaving the road far enough = reset = chain gone. Evidence: lostA-sheet.jpg, lostB-sheet.jpg.
- In the second case a cypress filled the whole screen between the camera and the car for half a second before the reset, and after the reset I could not see my car for a full second, only its shadow on the road (4 frames in a row at 250 ms; maybe a blink that my frame rate missed, to be checked). Evidence: lostB-sheet.jpg.
- "Chain lost −0" showed twice (a chain of 0.1 points lost). A loss message for nothing.
- Pattern of the whole race so far: the robot thumb drifts well (17–18 drifts a sector, angles 25–45°) but banks almost nothing, because every chain ends in a tap or an off. Banked per sector: 2,609, 1,084, 373, 282. The better I chain, the more I lose. To score I would have to stop drifting on purpose for 3 s before every risky bend, which is the opposite of what the game is cheering me on to do.
- [3:49.3] Fourth split: MORETTI 26,974, YOU −22,626. "+$3". Money per split so far: $31, $13, $4, $3.
- [3:49.9] Card moment 4: "Sump guard / Common / −20% engine damage", "Angle kit / Common / Drift angle +7° / I → II", "Showman / Rare / Multiplier cap +1". Held line: "Angle kit I · Long fuse I · Banker I".
- "Angle kit +7° I → II": is that 7 more, or 7 in total (I had +4)? Not clear.
- "Multiplier cap +1": so there is a cap. I reached ×5 once; was that the cap? Never told.
- "−20% engine damage": engine at 8%, I have no idea what engine damage does to me. Dead card.
- Four card moments: I never once had a hard choice between two good things. Each time one card was readable and useful, and the others were either mechanic-speak (hydraulic handbrake, drift assist, drive) or about systems I have not felt (punctures, engine damage, money).
- [3:50–4:53] Last sector, flick style: 20 drifts, 7 chains lost (−341, −78, −41, −782, −1,199, −42, "−0"), the last chain banked at the line (185 ×3 = 638).
- [4:53.3] Finish. A crowd on both sides and a barrier, the last chain banks at the line, the score counts up to 4,986, the brake lights come on and the car rolls to a stop on an empty road. No arch, no banner, no "FINISH", no final position shown big. The clock simply stops. Then 1.8 s later the newspaper. For the end of a five-minute race it is flat. Evidence: finish-sheet.jpg, p24-finish-1.2s.png.
- Final: P10 of 10, 4,986 points; the winner has 31,738, the ninth 23,672. I was not close to anyone at any split.
- [newspaper] "Rally Gazette · 30 November 1998 · Late edition". Headline "Wolf GTi grinds to P10 in Colle di Nava", sub-line "Enzo Ribaldi laughs last", a grey photo of my car at the line taken from the game, then "Final position: P10 · 4,986 pts · 4:53.3 · New best score!", a tally line "Best chain 2,579 pts · top ×5 · longest drift 6.7 s · insane drifts 5 · chains lost 22", a money table and the standings. Evidence: p25-paper.png.
- The newspaper is the most charming screen in the game. The photo of my own finish and a headline about me made me smile even at P10. "Enzo Ribaldi laughs last": I never understood during the race that Ribaldi (the red name with ⚔) is my rival, or what beating him would give me.
- The date is today's date with the year 1998. Cute.
- "chains lost 22". That number is the story of my race, and it is the last item in a small grey line.
- Money: "Paid at the splits (4) $51 · Drift points $8 · Finish position $240 · Banked to Volksmobil Wolf GTi's wallet $299". Five minutes of play for $299; the cheapest upgrade is $3,240. Eleven races like this one for one pip.
- The paper is taller than the phone screen (490 px in a 390 px viewport, measured): the standings are cut after row 5 and the only button, BACK TO GARAGE, is below the fold (y = 462). I have to know to scroll a newspaper.
- "Rally Gazette", "Rally 1", "rally season", CHOOSE RALLY: the word rally is everywhere and nothing in the race was a rally: no co-driver, no stage time deciding anything. The clock on the paper (4:53.3) is decoration.
- [garage, after race 1] Wallet $299, all six buttons still disabled, the car is clean again. My 37% body damage is gone without a word and without a bill. So damage is only about this one race. The Skodek's "cheap to fix" pitch promises a repair cost that does not exist.
- The only road open is the same one: track 2 needs a podium on track 1. After a P10, 22,000 points off P3, my only option is the same five minutes again with the same car, and no upgrade for another ten races. If I had been a real first-timer I would have stopped here.
- [second race, same road] I let the game's own autopilot ("good") drive this one in the same browser session, to see what a clean run looks like on the same phone screen. Intro said "Damp · Day" this time.
- The autopilot's race: 116 drifts, 0 hits, 0 chains lost, 11 banks, almost all at ×5 (367 ×5, 289 ×5, 1,363 ×5 = 6,814 at a split, 1,001 ×5 ...). Final 32,495, P1 by 1,825. Evidence: r2-sheet.jpg, bot log (measured).
- Compare with my robot-thumb race on the same road: 78 drifts, similar angles (27–30° against 32°), 22 chains lost, 4,986 points. Same drifting, six and a half times fewer points. The whole difference is never touching anything and never leaving the tarmac. The game scores cleanliness; drifting only loads the gun.
- ×5 seems to be the ceiling (every big bank is ×5). At the ceiling the pot sits in its red glowing box for most of the race; the "heat" that excited me in race 1 becomes the normal state.
- Split board when leading: YOU moves to the top row with rivals as gaps under it. Clear.
- Card titles in this race: "Pick a card" at split 1 (P7), then "Ahead of the leader! Rarer cards" at splits 2, 3 and 4. All nine cards offered under "Rarer cards" were Common, plus one "Car card". The title promised something the offer did not show.
- Card texts seen in race 2: "Sponsor decal / +$60 per split in the top 5", "Quick rack / +20% steering speed", "Big angle / +40% points above 35°", "Remap chip / +4% power", "Speed demon / +40% points above 90 km/h", "Crowd pleaser / +50% points near the crowd", "Bull bar / Car card / No damage from hits under 4 m/s", "Kevlar tyres", "Hydraulic handbrake" (again, twice).
- "+4% power" next to "+40% points above 35°": some cards are an order of magnitude bigger than others on their face. "+50% points near the crowd" is the first card that changes where I would want to drift. That one I like.
- "No damage from hits under 4 m/s": metres per second here, km/h everywhere else (the Wolf's trait says "knocks under 30 km/h").
- "Hydraulic handbrake" was offered three times in eight picks over two races; "Kevlar tyres" twice; "Big angle" three times; "Angle kit" twice. Offers repeat fast.
- [newspaper 2] "Colle di Nava goes wild as Wolf GTi wins!" / "Enzo Ribaldi left fuming". Money: splits $611, drift points $54, finish position $900, podium bonus $1,200, beat your rival $500, best score $100 = $3,365. "Next rally unlocked! Heroic tiers open here." Winning feels good on this screen: the yellow YOU row, the headline, six lines of money. Evidence: p29-paper2.png.
- The photo is the same grey shot of the car's back on an empty road as in race 1. The photo is always "the car has just stopped", never a drift.
- P10 paid $299, P1 paid $3,365: eleven times more. One win buys exactly one upgrade pip ($3,240).
- [garage, after race 2] $3,365: I buy Angle kit level 1 for $3,240. One pip lights, the car does a little spin, the next pip costs $5,180, wallet $424. "Fatter tyres" I cannot see at this size. The purchase is over in a second; it did not feel like a reward for a five-minute win. Evidence: p30-buy-1.2s.png.
- Five lines × five pips + three unique pips, at $3,240 rising to $5,180 for pip two: this is a long ladder and one win pays for the first rung.
- [rallies, after the win] Track 1 has a gold "Podium" badge; track 2 (Puszcza Piska, Poland, Gravel) is open. Track 1 now shows four start buttons: NORMAL and three purple ones. "HEROIC I: Night races. Field scores +5%. Money ×1.5 · Recommended upgrade level 4", "HEROIC II: Field scores +10%. Money ×2 · Recommended upgrade level 4.5", "HEROIC III: + Hungover co-driver: pace notes one corner late. Field scores +15%. Money ×3 · Recommended upgrade level 5". Evidence: p32-heroic.png.
- "Hungover co-driver: pace notes one corner late". There were no pace notes in either race. This describes a feature I have not seen.
- Heroic I recommends level 4 and I am at 0.2: the heroic tiers are far away, so right after my first win the screen shows me three things I should not touch.
- "Best: P1" and "Your best 32,495 pts": two "best" lines.
- [third race, track 2, Puszcza Piska] Gravel road through a birch and pine forest. A clearly different place: brown road, white trunks, dust instead of smoke. No controls intro this time (once per profile). Evidence: p33-poland-line.png, r3a-sheet.jpg.
- On gravel the dust is brown and it blanks the whole screen even more often: twice in the first minute (0:39 and 0:50) the picture was a flat brown rectangle for a moment after a spin or a stop. At 0:48 tree trunks stood between the camera and the car. Evidence: r3a-sheet.jpg.
- First sector on gravel with the robot thumb: 15 drifts, 5 chains lost (one of them "−0"), 1,518 banked, and again P10 at the first split, 6,859 behind the leader (8,377).
- "Chain lost −0" again, and a bank of 0 points (a chain of nothing "banked").
- Card moment: "Switchback / Rare / +1 multiplier for a drift flicked into the other side", "Crowd pleaser", "Welded diff". The Rare has a blue-white border. "flicked into the other side" took me two reads; it means linking a left drift straight into a right one. A card that rewards a move: that is the kind I want more of.
- During the card pick the current pot ("17" and its bar) stays drawn above "Pick a card": the split banked the chain but a new one had already started.
- [pause] II button top left opens "Paused": RESUME, SETTINGS, RETIRE, EXIT TO MAIN MENU, and "Retiring ends the race; the split money is kept." Clear and safe (a confirm box follows). Evidence: p35-pause.png.
- RETIRE and EXIT TO MAIN MENU are both red and both end the race. There is no "restart race", which is the one I wanted after a bad first sector.
- [settings] Language (English, Polski), music volume, sound volume, vibration, reset progress. Evidence: p36-settings.png.
- [retire] Newspaper: "Wolf GTi crew walks away from Puszcza Piska / You retired from the race. / Paid at the splits (1) $21". Fine. "crew" again.
- [Polish pass on the phone, menus only] Title "Prywatny sezon rajdowy, 1998", GRAJ, USTAWIENIA; car select, garage, team perks ("Atuty zespołu"), rallies ("Rajdy"). Nothing overflows or is cut. Numbers switch to Polish grouping ("32 495 pkt") but decimals stay English ("twój 0.2", "poziom ulepszeń 4.5"). Evidence: pl-sheet.png.
- Polish Heroic III: "Skacowany pilot: opisy o zakręt za późno": same pace-notes line as in English.

### Desktop pass (1280×720, keyboard, fresh profile, one browser context)
- [boot] "Press any key" instead of "Tap to start". Enter went straight through the title's PLAY as well (the same key press that starts the game lands on the focused PLAY button?). I pressed Enter once and was on the car select; I never saw the title on desktop. Evidence: k01-boot.png, k02-title.png (which shows the car select).
- [car select] At 1280×720 the four car cards sit in a band across the middle with empty dark space above and below. Arrow keys move a white focus frame, Enter picks. Works. Still no car to be seen while choosing a car. Evidence: k03-cars-ae86.png.
- I pick the Toyama Kurolla 86 (★★★, "Sideways is the only way").
- [garage] The sixth line differs per car: "Drift wing: Chain bar +0.3 s per level. Pop-up lights, then the wing." (the Wolf had the roof light pod).
- [start line] The yellow 86 from behind, a full instrument cluster bottom right (speedo and rev counter, pixel art): much nicer than the phone's single dial. Minimap top right. Hints: "← → or A D: steer", "↑ or W: gas · ↓ or S: brake", "Space: handbrake". On desktop the brake IS named. Evidence: k07-learn.png.
- The intro race again says "Damp · Day" here; nothing explains what damp does.
- [0:04.4] First drift by keys: right + Space for 0.4 s at 64 km/h. Angle to about 45°, and the 86 keeps its speed: 57 → 56 → 55 km/h through the slide and 63 km/h a second later. In the Wolf the same move dropped 61 → 25. This car drifts; the Wolf handbrake-turns. I could feel the difference in the first five seconds. Evidence: kdrift-sheet.jpg.
- Keyboard steering is all-or-nothing but the car did not twitch; one tap of the other arrow caught the slide.
- [whole race by keys, 86] The keyboard robot (same flick style, digital steering) did 148 drifts with 83 handbrake flicks, lost 31 chains, banked 7, and finished P10 with 5,484 points against the winner's 30,774. Biggest single loss: −3,993 at 0:32, 32 seconds into the race. Same story as the phone: plenty of drifting, nothing kept.
- The 86's chains grow much faster than the Wolf's (a ×5 inside 30 s), so its losses are bigger too. More exciting, more cruel.
- [card moments on desktop] Cards are bigger and readable; the key numbers 1, 2, 3 on the corners are a nice touch and picking with a number key is instant. Evidence: k12-cards2.png.
- First "Devil's deal" at split 2: "Glass car: +50% points, +100% body damage, +100% engine damage, +100% suspension damage, +100% tyre damage". Dark red card with a gold frame: it stands out, and it is the first card that asks a real question (is my driving clean enough?). At P10 with 31 lost chains the answer is no, but I liked being asked. Its text is a five-item list where "double damage" would do.
- Split 2 offered "Sump guard" (−20% engine damage) for the second time in a row, split 3 "Roll cage −15% body damage", split 4 "Kevlar tyres −35% puncture chance", "Stiff sway bars", "Reinforced arms −20% suspension damage": at split 4 all three cards were small defensive commons. A pick with nothing to want.
- [4:33] The 86 hit a wall nose-first at 7 km/h and stopped square against it, on the tarmac, 87° to the road. Gas does nothing there (the car pushes the wall, 0 km/h). Nothing on screen says what to do; the game did not put me back on the road as it did on the grass. I had to work out that holding brake at a standstill is reverse. My keyboard robot never did, and sat there for 2 min 37 s of race clock with the race still running. On the phone the BRAKE button was never introduced at all, so a phone first-timer in this spot has a real problem. Evidence: k20-stuck.png, measured.
- The 86 also picked up a puncture somewhere in the race (seen only through the dev handle; I saw no message and no change on the HUD in the frames I looked at).
- [finish, newspaper] On desktop the whole paper fits: masthead, headline, photo, money, all ten standings, button. It looks very good at this size. Headline this time: "Crews battle damp in Colle di Nava" (a weather headline for a midfield-or-worse result). Race time 8:09 for a "about 5 min" race. Evidence: k16-paper.png.
- [boot, checked again] Pressing Enter at "Press any key" also presses PLAY: the title is skipped and the car select opens. Space, a letter key or a mouse click show the title as intended. Evidence: measured, four boots.
- [title on desktop] Logo and two buttons bottom-left, the Wolf on its turntable, flat grass, two hills. Clean, but the big empty lawn dominates the screen. Evidence: k30-title-after-a.png.

### Blind summary (written before reading any decision or plan)

- What works: the look (roads, crowds, cars, cards, the newspaper), the controls intro, the first drift coming within five seconds, smoke and pot heating up with the multiplier, the slow-motion into the card pick, the win screen.
- What does not: the game never says what it is or how it is won; a first race is a five-minute P10 with nothing to do afterwards but repeat it; all the scoring weight sits on not touching anything, which the game does not teach and which fights the thing it cheers for; most card offers are one readable card and two dead ones; the HUD's small text; the brown dust blackout; the word "rally" on every screen of a drift game.

### Corrections to the blind notes, found in phase 3

The notes stay as written. Four of them were wrong or incomplete:

- The tag names "Fast, Flick, Crowd, Wall, Long" in the second-sector note are my log's names. On
  screen the flick tag reads "Switch".
- "I could not see my car for a full second": after a reset the car blinks four times a second for
  1.5 s (D119). My frames, also four a second, caught only the "off" phases.
- "It felt like a handbrake stop": the speed went because I held full lock for 1.5 s, not because of
  the handbrake. With the steering released after 0.6 s the Wolf keeps 97% of its speed (M7).
- "The 3 was gone": the countdown never shows a 3 (`src/session.ts:124-128`); see finding 24.

Where a note names raw frames ("r1c frames"), only the contact sheets are kept: I deleted the raw
frame folders of the long runs (about 460 MB) at the end.

## 4. Findings

Ranked by fun gained per effort. Cost: S = hours, M = a day or two, L = more. "Rests on": seen,
measured or inferred, as defined at the top.

| # | Finding | Evidence | Tag | Rests on | Cost | Reference | Status |
|---|---------|----------|-----|----------|------|-----------|--------|
| 1 | **Nothing teaches the game.** The controls intro teaches three inputs and is well made. Nothing then says that drifts score, that linked drifts multiply, that a hit or leaving the road loses the chain, that an empty bar banks, or that the top three opens the next rally. A first race is a five-minute P10. Change: four one-line hints, each shown once at the moment it first happens (first drift end, first ×2, first loss, first bank), and the goal on the race intro | `p07-intro.png`, `count-sheet.jpg`, M1 | feels bad, challenges D180 and D181 (the tip was removed, the lesson reverted) and D44 | seen, measured | S | Balatro: the first blind shows "Score at least 300" before a card is played and explains one hand in three short bubbles | Adopted and built: D185, D186 |
| 2 | **A light tap takes the whole chain and there is no way to cash out.** The robot thumb drifted as much as the autopilot and kept 15% of its score; one 0.6% body tap at 30 km/h cost 2,627 points, two thirds of everything scored so far. The best play is to stop drifting before a risky bend, which is the opposite of what the screen cheers for. Change: a hit voids the drift in progress and drops the multiplier one step instead of emptying the chain; the field's reference scores do not move, because the autopilot does not hit | `lost2627-sheet.jpg`, M1 | feels bad, challenges D146 and D149 (a hit loses the chain) and D167 (knock limit 20 km/h) | seen, measured | S | Tony Hawk's Pro Skater 2: the player lands the combo when they choose. CarX Drift Racing: a wall voids only the drift in progress | Adopted and built: D185, D186 |
| 3 | **No target while driving.** The first sign of how I was doing came at the first split, 47 s in: last, 4,049 behind. Before that the game had said "Insane!" twice. Change: show what the podium needs, not the leader: "P3 at the next split: 5,900" by the split bar, and the last podium score on the race intro. D172 removed the "to lead" line at the user's request; this is the place that unlocks the next road, so it is a different line, but it is still a line D172 took away | `p20-cards1.png`, blind notes 0:47 | feels bad, challenges D172 | seen | S | Balatro: "Score at least X" stays on screen all round and the score catches fire when a hand beats it | Adopted and built: D185, D186 |
| 4 | **A third of the cards offered are not about drifting, and offers repeat.** 27% of offered cards are survival or repair and 9% are money; 58% of picks are three commons; 93% of races show the same card twice. Under "Ahead of the leader! Rarer cards" a quarter of picks are still three commons (I got that three times running). Devil's deals, the only cards that ask a question, are 3% of offers. Change: weight survival cards by damage, as repairs already are; no money cards at the first split; do not show a declined card again in the same race; one Rare or better guaranteed when ahead; one devil's deal in a fixed pick of every race | M3, `p21-cards2.png`, `k12-cards2.png` | feels bad, challenges D158 and D164 (the pool) and D122 (rarer cards when leading) | measured, seen | S (`src/run.ts:197-205`, `rules.json`) | Slay the Spire: every reward card acts in the next fight, and a run of commons raises the chance of a rare | Adopted and built: D185, D186 |
| 5 | **"Chain lost" says what was lost, not why, and it fires for nothing.** Two chains went with no hit: the car slid onto the grass and was put back on the road. I understood only the second time. "Chain lost −0" showed at least five times, and chains of under one point were "banked" four times. Change: name the cause ("Hit!", "Off the road!"); no message and no count for a chain under about 10 points | `lostA-sheet.jpg`, `lostB-sheet.jpg`, `src/score.ts:163-183` | new idea (the cause); bug (the −0 and the empty bank) | seen, inferred | S | Tony Hawk's Pro Skater: the combo line turns red while the skater visibly bails, so the cause is on screen | Adopted and built: D185, D186 |
| 6 | **Retrying is slow and the first garage is a dead end.** After a lost race: Back to garage, Choose rally, the track, Normal, Start race. Five taps to drive the only road open. The pause menu has no restart. The first garage visit shows six disabled buttons at $0. Change: "Race again" beside "Back to garage" on the newspaper; "Restart" in the pause menu (a quit race already starts over, D134); on a fresh profile go from the car pick straight to the race intro | `p04-garage.png`, `p35-pause.png`, `p26-garage2.png` | feels bad, challenges D50 (no restart) | seen | S | Absolute Drift: restart is one button from the pause menu and from the results | Adopted and built: D185, D186 |
| 7 | **Dust and smoke blank the screen.** After a stop, a spin or a trip onto grass or gravel, the picture is a flat brown rectangle for up to half a second, twice in the first minute on gravel. On tarmac the smoke covers the bottom third, the dial and the pedals. Likely cause: puffs grow to about 3 m with an opaque centre and the camera sits 6 m behind. Change: fade or drop puffs near the camera | `crash1-sheet.jpg`, `r3a-sheet.jpg` (0:37, 0:39, 0:50), `d/a05.png`, `src/fx.ts:170-172` | bug | seen, inferred | S | PS1 Colin McRae Rally: dust trails stay behind the car and thin out; they never stand between the camera and the car | Adopted and built: D185, D186 |
| 8 | **Nose against a wall on the road: the gas does nothing and nothing helps.** The reset only acts off the road. The keyboard robot sat there for 2 min 37 s of race clock. Brake at a standstill is reverse, which the phone intro never mentions (it never mentions BRAKE at all). Change: after 2 s at 0 km/h on the gas show "Hold BRAKE to reverse", or put the car back as the off-road reset does | `k20-stuck.png`, M1, `src/car.ts:494-499` | new idea; challenges D108 (the stuck reset) and D179 (three steps, no brake) | seen, measured | S | Mario Kart: a kart that is stuck or off the track is lifted back onto it within a few seconds | Adopted and built: D185, D186 |
| 9 | **What earned the points is shown too small and too briefly, and the bar's red reads as danger.** The tags answer the question, in 8 px grey text for 0.9 s while the player steers out of a bend: I caught them in 3 frames of 100. The chain shows points before the multiplier and "Chain lost" shows them after, so 525 on screen became −2,627. The bar turns red and jitters in its last second, and then banks: good news in the colour of bad news. Change: light the tags up on the chain while they are being earned; show the chain as "525 ×5"; make the bar's last second gold with the word BANK | `r1b-tags-crops.jpg`, `bank1b-sheet.jpg`, `lost2627-sheet.jpg`, M2 | feels bad, challenges D171 (tags) and D170 item 3 (the red fuse) | seen, measured | S | Tony Hawk's Pro Skater: the trick string stays under the score for the whole combo, each trick named as it is done | Adopted and built: D185, D186 |
| 10 | **Card text speaks physics.** "Rear grip −10% on a drift entry, Grip returns 0.2 s later", "+20% drift assist", "+10% drive while drifting", "No damage from hits under 4 m/s" (km/h everywhere else), and Glass car's five-item list where "double damage" would do. "Drift angle +7° / I → II" does not say whether 7 is the total. Three names are used twice: Angle kit (card and upgrade), Long fuse (card and team perk), Big angle (card, car trait and tag). Change: say what the player will feel ("The handbrake kicks the tail out harder") | `p20-cards1.png`, `k12-cards2.png`, `pl-race-sheet.png` | feels bad, challenges D164 | seen | S | Balatro: a joker is one plain line ("+4 Mult") with the number coloured | Adopted and built: D185, D186 |
| 11 | **The finish has no moment.** The last chain banks, the clock stops, the car rolls to a halt on an empty road, and 1.8 s later the newspaper opens. No "FINISH", no place shown big. Change: the card moment's slow motion through the line, a FINISH stamp, then the final place stamped large | `finish-sheet.jpg`, `p24-finish-1.2s.png` | new idea (D170 gave the bank and the split a moment, not the finish) | seen | S | PS1 Colin McRae Rally and Sega Rally: FINISH across the screen and the result large in the middle before any menu | Adopted and built: D185, D186 |
| 12 | **Nine races in ten turn to rain, unannounced, whatever the forecast says.** With hazards and fallen trees gone (D182) every race has 3–4 events that are each a shower or a fog bank. A shower cuts tarmac grip by 18% for the rest of the race with no message; it came 45 s into my first race under a "Dry · Day" forecast, and it comes in Sweden too. Change: showers only when the forecast says so, a "Rain!" line when it starts, 1–2 events a race | M4, `crash1b-sheet.jpg`, `src/run.ts:50,87-92` | bug: a side effect of D182; D128 says the forecast shows before the start | measured, seen | S | PS1 Colin McRae Rally: the stage card names the weather and the stage keeps it | Adopted and built: D185, D186 |
| 13 | **Three things on sale do nothing.** Heroic III sells "Hungover co-driver: pace notes one corner late"; there are no pace notes (D172, D173). The Wolf's Roof light pod level 2 ($8,640) adds only the hazard warning that D182 switched off, and its lights matter only at night, which is heroic only. The Felicity's pitch says "cheap to fix"; there are no repair bills. Change: a drift rule for Heroic III (a shorter chain bar, or half the drift assist), a drift effect for the pod, a new pitch | `p32-heroic.png`, `p04-garage.png`, `public/data/cars.json` (golf `unique`), `src/run.ts:157` | bug (D173 and D182 note both as left in "with no effect") | seen, inferred | S | Slay the Spire's Ascension: each level adds one rule that changes play | Adopted and built: D185, D186 |
| 14 | **The newspaper does not fit a phone, and its photo is always the parked car.** The page is 490 px tall on a 390 px screen: the standings stop at row 5 and the only button is under the fold. The photo is taken after the car has stopped, so every edition shows the same grey rear view. Change: put the button in the masthead row; take the photo at the race's best drift | `p25-paper.png`, `p29-paper2.png`, M2, `src/game.ts:579-586` | bug (layout); new idea (the photo) | seen, measured | S | Tony Hawk's Pro Skater: the results name your best combo of the run | Adopted and built: D185, D186 |
| 15 | **The HUD gives the clock the best place and the result the worst.** The clock is 22 px, top left, and ranks nothing. The split result ("Leader +4,049 +$31") is 9.9 px red text at the bottom right beside BRAKE for 2.5 s; the score table is 9.9 px. Change: move the clock to the newspaper or shrink it; stamp the split result at the top centre where the eye already is | `p20-cards1.png`, `pl-race-sheet.png`, M2 | feels bad, challenges D172 (messages at the bottom) and plan-drift §3 (the clock stays) | seen, measured | S | CarX Drift Racing: the only big numbers on screen are the drift points and the total | Adopted and built: D185, D186 |
| 16 | **Points keep counting on the grass.** The car slid fully off the tarmac and the chain rose from 440 to 525 over 1.5 s before a tree ended it; in another off it rose from 75 to 222 before the reset took it all. It looks wrong and it baits the player further off. Change: no points while the car is off the road surface | `lost2627-sheet.jpg`, `lostA-sheet.jpg`, `src/score.ts:99-147` (no surface test) | feels bad, challenges D149 and D163 | seen, inferred | S | CarX Drift Racing: the drift counter stops when the car leaves the track | Adopted and built: D185, D186 |
| 17 | **A puncture is invisible.** It costs 12% grip and 60% more drag and wears the suspension until a Spare wheel card. Nothing on the HUD shows it and no message says it happened; I learned of mine from the dev handle. Kevlar tyres, Spare wheel, Field workshop and the Hot tyres devil's deal all act on it. Change: a flat-tyre mark on the damage icon and a "Puncture!" line, or cut punctures with finding 18 | `src/car.ts:324,408,454,545`, `src/hud.ts:323-328` | feels bad, challenges D132 (puncture rules) | inferred, measured | S | Slay the Spire: every debuff on you is an icon with a name beside your health bar | Adopted and built: D185, D186 |
| 18 | **Damage has four zones and the player feels one.** See focus area 8. Change: keep the body (dents, parts flying off, the wreck) and drop engine, suspension, tyres and punctures with the five cards that exist only for them | M1, M3, `dmg-sheet.jpg`, `dmg-wreck-sheet.png` | feels bad, challenges D43 and D126 | measured, seen | M | Absolute Drift: no damage at all; a hit costs the combo and nothing else | Adopted and built: D185, D186 |
| 19 | **Music levels differ by 14 dB between tracks, the reward sounds are the quietest in the mix, and the music slider cannot work on an iPhone.** Poland's track measures −7.8 dBFS, Mexico's −20.1, the garage's −21.8, and all play at one gain. A drift chime is set at 0.08–0.14 against an engine at 0.35 and a tyre squeal up to 0.5 that sounds, on tarmac, exactly while drifting. Music plays through an `<audio>` element whose volume iOS ignores, so there it plays at full level beside sounds at −4 dB. Change: bring the ten files to one level; route music through the Web Audio bus; lift the chimes or duck the engine on a bank | M6, `src/audio.ts:129-133,222,235,303` | bug (levels, iOS); feels bad, challenges D170 (the new sounds) | measured (files), inferred (mix, iOS) | S | Peggle: each peg's note is the loudest thing at that moment and climbs through the shot | Adopted and built: D185, D186 |
| 20 | **The car select hides the cars, and the stars mislead.** The cards cover the 3D car, so the choice is made from two faces and four bars. The stars have no label; I read ★★★ as "best". By the careers the ★★ Felicity is the easiest car and the ★ Wolf is not (M5). The Civil's trait (+50% points above 90 km/h) paid on 0 of 39 drifts on track 1; the Kurolla's (+30% above 35°) pays on 52 of 55, and the Wolf passes 35° on 22 of 31, so "Big angle" is not what sets the Kurolla apart. Change: cards along the bottom with the car above; label the stars "Difficulty"; give the Civil a line it can reach | `p03-cars.png`, `k03-cars-ae86.png`, M5 | feels bad, challenges D44 (stars) and D163 (the Civil at 90 km/h) | seen, measured | S | PS1 Colin McRae Rally: the car turns on a stand while you move through the list | Adopted and built: D185, D186 |
| 21 | **The word "rally".** Title, "A privateer rally season, 1998", Choose rally, Rallies, Rally 1, Rally Gazette, "crew" in two headlines, two crew faces per car, a clock on the HUD and a time on the newspaper. A first-timer is told it is a rally against the clock and then plays a drift contest on points. Nothing before the team perks screen says drift, chain or cards in a way that explains them. Change: keep the title; make the tagline say drift; "Rallies" → "Roads" or "Events" | `p02-title.png`, `p06-tracks.png`, `p25-paper.png` | feels bad, challenges D166 (title and tagline kept) and D40 | seen | S | Absolute Drift, CarX Drift Racing: the word is in the name | Adopted and built: D185, D186 |
| 22 | **Five minutes is a long first race on a phone.** Track 1 took 4:53 to 5:37; later roads take 6–9 min. A first-timer's first verdict comes after five minutes, and so does the second. Change: make track 1 a two-sector road of about two minutes with one card pick, or put a short opener before it | M1, `races-golf.txt` (5.3–7.6 min), `races-ae86.txt` (5.8–9.3 min) | feels bad, challenges D155 (5–8 min roads) | measured | M | Balatro: the first blind is over in about a minute and already ends in a shop | Adopted and built: D185, D186 |
| 23 | **The Kurolla 86 career stops at track 11.** The reference autopilot finished P10 in 62 of 64 tries at Passo della Teglia and ran into the runner's 80-race cap with 10 of 15 tracks beaten. D167 measured 15 of 15 in 64 races, so something since then (the collision change in D174, the events in D182) broke it. It may be the autopilot and not the car; either way the balance tool no longer vouches for the ★★★ car | `career-ae86.txt` | bug (against D167) | measured (autopilot only) | M | — | Adopted and built: D185, D186 |
| 24 | **Two small boot and start bugs.** Pressing Enter at "Press any key" also presses PLAY, so the title is skipped; Space, a letter or a click show it. The countdown shows 2, 1, GO!: the first second is blank | M7, `count-sheet.jpg`, `src/main.ts:74`, `src/session.ts:124-128` | bug | measured, seen | S | — | Adopted and built: D185, D186 |
| 25 | **Heroic tiers and the other three cars replay the same roads with little new.** Heroic II is "Field scores +10%. Money ×2" and nothing else. Each car has its own wallet, perks and unlocks (D24) and starts at $0 on track 1; the three careers the autopilot can finish take 12.6 hours between them on the same 15 roads. Change: one named drift rule per tier; share something across cars (team perks, or tracks 1–5 open for every car once one car has beaten them: R4 of the ideas review) | `p32-heroic.png`, M5 | new idea; challenges D24 and D68 (R4 not adopted) | seen, measured | M | Balatro's stakes: each one adds a rule, and a stake won with one deck is its own trophy | Adopted and built: D185, D186 |

## 5. Consistency

**Art.** One look throughout: low-resolution 3D with dithered sprites, pixel-art cards and portraits,
chunky slanted buttons. The five countries read as different places at a glance, by day, at night
and in fog (`world-sheet.png`). Off notes:

- The title and garage backdrop (a flat lawn and two hills) is the plainest picture in the game and
  the first one seen (`p02-title.png`, `k30-title-after-a.png`).
- At level 0 the parts that fly off a damaged car are plain red slabs (`dmg-sheet.jpg`); a wreck has
  no picture at all, only the word "Wrecked!" (`dmg-wreck-sheet.png`).
- On a phone the keyboard focus ring sits on one card before any touch and looks like the game's own
  choice (`p22-cards3.png`).
- During a card pick the new chain's number and bar stay drawn above "Pick a card"
  (`p34-poland-cards.png`).

**UI text.** Stars with no label. The start button is called NORMAL. "Best: P1" and "Your best
32,495 pts" on one panel. "New" under a card (new to me, or new this race?). One move has three
names: the tag "Switch", the card "Switchback", the text "flicked into the other side". "Sponsor
decal", "Sponsor deal" and "Sponsor's demand" are three different things. "Ahead of the leader! Rarer
cards" over three commons. The text `cards.better` ("Strong split! Rarer cards") can never show
(`src/game.ts:491`).

**English against Polish.** All 269 texts exist in both. Nothing overflows in the menus
(`pl-sheet.png`) or on the race HUD (`pl-race-sheet.png`). Differences:

- Decimals: fixed texts use a comma ("+0,3 s", "×1,5") but numbers built in code keep the English
  point: "0.2 s" on a card, "poziom 4.5", "twój 0.2" (`src/game.ts:199,249,530`).
- "GO!" is "START!"; BRAKE is "HAM."; "Snowfall" is "Śnieżyca" (a blizzard).
- "Orurowanie" is both the Bull bar card and the bash bar in the body upgrade's text.
- "Splits" is "Międzyczasy" (split times): a time word in a points game, in both languages.
- Polish with the Fourth card perk and Glass car on offer pushes the Reroll button to y 375–406 of
  390 (M7); the panel scrolls.
- The Polish Heroic III has the same dead pace-notes line.

**Sound** (from the files and the code; not heard). Four engine voices, one per car. Ten music
tracks: one per country, menu, garage, heroic, win, lose. Levels differ by 14 dB (finding 19); the
"lose" jingle is 4 dB louder than the "win" one. Loops are short for the race length: Sweden's is
61 s in a 6–9 min race, and one 80 s heroic track covers every heroic race in every country. The
animal sounds of the removed hazards are still listed and still fetched at boot, as are the hazard
models and their texture (`public/audio/sounds.json`, `public/data/models.json`). A shower has no
sound of its own.

**Rules against what the screens say.**

| The screen says | What happens |
|---|---|
| "Dry · Day" on the race intro | Rain from about a third of the road in 91% of such races (M4) |
| "about 5 min" | 4:53 to 5:37 on track 1; 8:09 with one long stop; up to 9.3 min headless on track 14 |
| "Hungover co-driver: pace notes one corner late" | Nothing (finding 13) |
| "See further at night, then spot hazards sooner" | Night is heroic only; no hazards exist |
| "cheap to fix" | Nothing is ever paid for repairs |
| "Ahead of the leader! Rarer cards" | 24% of such picks are three commons (M3) |
| "knocks under 30 km/h keep the chain" (Wolf) | True. Every other car has the same rule at 20 km/h and no screen says so |
| A countdown | 2, 1, GO! |
| "chains lost 22" | Counts chains of 0.1 points too (finding 5) |

## 6. Focus areas

1. **Drift handling and the phone controls: good.** A first drift happens without frustration:
   4.5 s after GO on my first try, and by 6.4 s with no handbrake at all. GAS turning red while the
   handbrake is on is a clear answer to "did it take?". The one-zone pedals and the slide-down
   handbrake worked on the first try in emulation. What is missing is the next step: nothing says
   to ease the steering or to chain (finding 1), BRAKE and reverse are never introduced on a phone
   (finding 8). How the thumb feels on glass is inferred.
2. **Score readability: half.** What earned the points is on screen but too small and too brief to
   read (finding 9). Why a chain was lost is not on screen at all (finding 5), and the two numbers
   for one chain differ by the multiplier (finding 9). The heat by multiplier is the part that works.
3. **The card moment: a high point as a moment, weak as a choice.** It never interrupted a bend; the
   slow motion is a breath; the art is charming. But most picks have one readable card and two that
   are about systems not yet felt (findings 4, 10).
4. **The four cars: different enough to drive, not to pick.** The Kurolla is clearly its own car
   (44° against 36–38°, 55 drifts against 31–45 over two sectors). The Wolf and the Felicity are
   close. The pick screen shows no car and its stars do not match the careers (finding 20); the
   Kurolla's career is broken for the autopilot (finding 23).
5. **Sound mix and music: not heard; the files and the code say uneven.** Levels by track differ by
   14 dB, reward sounds are set lowest, iOS will ignore the music slider (finding 19). Variety per
   country is there; loops are short.
6. **Leftovers from the rally era: many, all small.** The tagline and the word "rally" on every
   screen (finding 21), the clock (finding 15), a co-driver rule and a hazard upgrade that do
   nothing and a repair pitch with no repairs (finding 13), "crew" headlines, two faces per car with
   no role for the second, the hazards' sounds and models still loaded, showers that now fill the
   hazards' share (finding 12).
7. **The card pool: enough cards, the wrong mix.** 45 cards. The scoring cards that change where
   you drift (Crowd pleaser, Wall kisser, Hairpin hero, Switchback) are the best idea in the pool.
   With four picks a race and 84% commons a build rarely forms: over twelve picks I never held two
   cards that fed each other. A third of all offers are survival, repair or money (finding 4). The
   text is physics (finding 10). Of the devil's deals, Glass car asks a real question; Hot tyres is
   free points while punctures are invisible (finding 17); Sponsor's demand and Nitrous bottle pay
   in money and power, which do not rank. All five together are 3% of offers.
8. **Damage: not worth keeping at this size.** What it adds: dents, parts flying off, a wreck as a
   far threat, the Wolf's "tank" identity, and Glass car's question. What it costs: 15 of 45 cards,
   one of five upgrade lines, two team perks, a HUD icon, four hidden debuffs (power, steering pull,
   grip, the puncture) and a third of all card offers. It also punishes the same mistake twice: a
   hit already costs the chain. In play it hardly bites: the clean autopilot finished at 0% body,
   the robot thumb at 37% after 14 hits, and 197 career races had no wreck. Keep the body alone
   (dents, parts, the wreck at 100%) for the comedy and the threat; drop engine, suspension, tyres
   and punctures. Five cards exist only for those (Sump guard, Reinforced arms, Kevlar tyres, Spare
   wheel, Mechanic's kit) and two devil's deals would need a new downside; the freed slots go to
   scoring, handling and devil's deals (findings 17, 18). A bolder option: no wreck either, and a clean body pays a bonus at the finish.

## 7. Not checked

- Real touch: thumb reach, the slide-down handbrake under a real thumb, the steering slot.
- Frame rate and heat on a real phone; all runs were desktop Chrome with phone emulation.
- Sound by ear: every sound claim comes from file levels and code.
- iOS Safari: the music volume, fullscreen, safe areas, the rotate screen.
- Gamepad.
- Heroic races, beyond one night screenshot.
- Tracks 3–15 by hand: autopilot and headless runs only.
- The Civil and the Felicity by hand; the Kurolla on a phone.
- A wreck or flying parts in real play: both were forced through the dev handle.
- Team perks in play (Fourth card, Reroll, Head start, Chain starter, Insurance): layout only.
- A whole race in Polish: menus and forced HUD renders only.
- Reduced-motion mode.
- The one boot with aborted downloads (section 1): not reproduced.
- PWA, offline and publishing: out of scope.

## 8. Debug hooks

None in `src/`. No file under `src/`, `public/` or the existing tools was changed, so there was
nothing to revert.

What I used instead, all at run time in my own browser sessions: the `?dev` handle (`window.game`),
the `?race=` and `?autopilot=` dev URLs, and scripts injected into the page from
`toolbox/review-feel/` (`bot.js` the robot thumb and event log, `offers.js`, `events.js`, `rr.js`).
Through the handle I froze and resumed the frame loop (`world.paused`), set body damage and called
the car's damage function to see parts fly and a wreck, and called the HUD and the card screen with
chosen cards to check layouts.

`git status --short` and `git diff --stat` match the copies saved at the start
(`toolbox/review-feel/git-status-start.txt`, `git-diff-stat-start.txt`), apart from this report,
which shows as a new file. No commits, branches or stash.
