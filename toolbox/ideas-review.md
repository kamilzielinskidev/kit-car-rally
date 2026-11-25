# Ideas review (Fable agent, 2026-11-25)

An independent sparring agent read `decisions.md` (D0–D54) and `PLAYBOOK.md`, and proposed features and changes to make the game more entertaining. User reviewed it on 2026-11-25 (Q35): adopted items are logged in `decisions.md` as D55–D67; ideas 7, 10 and fix R4 were not adopted (D68).

## Ideas, ranked by fun per effort

| # | Idea | Why it's more fun | Touches | Cost | Reference | Status |
|---|------|-------------------|---------|------|-----------|--------|
| 1 | Live split delta + named target rival: HUD shows ±s at checkpoints vs the leader and vs one named rival seeded just ahead; rival has a face, car silhouette and a text jab at the service park; beating them over the run pays a bonus | Standings become pressure during the stage; the run gets a villain without AI cars | D31, D13, D12 | S | Dirt Rally 2.0 splits; GRID nemesis | Adopted (D58) |
| 2 | Car-specific perk-offer triggers: AE86 by drift angle, Civic by top speed, Golf by a no-damage stage, Škoda by lowest repair spend | Car identity shows at the service park; each car driven differently | D19, D32 | S | Hades aspects; Risk of Rain challenges | Adopted (D59) |
| 3 | Reverse stages (doubles ~60 → ~120, pace notes free from the spline) + node types: Shakedown (short, no money, guaranteed perk), Power Stage (last row, double money), Sponsor Bet (within 105% of leader: +$X, else −$Y) | Every route pick becomes a different kind of bet | D18, D20, D16 | S | Colin McRae 2.0; Slay the Spire nodes | Adopted (D60) |
| 4 | Devil's-deal perks: "Bald tyres" +12% top speed, puncture ×3; "No sump guard" +25% money, engine damage ×2; "Lightened shell" faster, wreck meter −30% | The single perk pick gets real tension; greedy builds make memorable wrecks | D17, D19, D43 | S | Slay the Spire curses; Hades Chaos | Adopted (D61) |
| 5 | Region-specific road hazards with a late "Caution!" icon: Poland wild boar, Sweden moose, Mexico goats/dog, Italy Vespa, France cows | Stages become memorable; countries feel like places | D16, D45, D47, D12 | S–M | Sega Rally spectators | Adopted (D62) |
| 6 | Comic parts fly off at body-damage thresholds; exhaust stops flaming when engine is red | Upgrades double as a visible damage gauge and a story | D43, D48 | S–M | FlatOut, Burnout | Adopted (D63) |
| 7 | Puncture as a mid-stage decision: limp (slow, suspension damage) or stop and change (hold brake ~8 s); spare count via perk/upgrade | The only in-stage decision in a time trial | D16, D43, D34 | M | Richard Burns Rally | Not adopted (D68) |
| 8 | Weather forecasts on route nodes ("70% rain"), resolved by the run seed on arrival | Picks become gambles | D20, D16 | S | F1 games | Adopted (D64) |
| 9 | Heroic tiers as rule-changers, not multipliers: e.g. T2 "Private team" no auto-repair, only route-node repairs; T3 "Hungover co-driver" pace notes one corner late | Mutators feel like a new game on known stages, not grind | D21, D46, D47 | S | Hades Pact of Punishment | Adopted (D65) |
| 10 | Feat-unlocked perks per car (e.g. "finish a stage on red tyres" → Run-flats; "podium with zero upgrades" → Underdog bonus), listed in the garage | Meta-progression beyond stat levels | D32, D37 | M | Risk of Rain 2 | Not adopted (D68) |
| 11 | Personal best per stage per car shown on route nodes; beating it pays a small bonus | Free motivation to pick known stages | D20, D39 | S | — | Adopted (D66) |
| 12 | End-of-run newspaper clipping: PS1-style headline from run events, e.g. "Plywood Felicia stuns Stańczyki as moose claims three cars" | Failed runs become funny, finished runs shareable (screenshot) | D23, D31, D49 | S | Reigns; Football Manager | Adopted (D67) |

## Risks found in the current design

| # | Problem | Suggested fix | Status |
|---|---------|---------------|--------|
| R1 | "Extra service time" route reward (D20) means nothing since there is no service time (D35) | Replace with "repair voucher: next service bill −50%" | Adopted (D55) |
| R2 | Death spiral (D36): body-first repair with little money leaves the engine broken → slower → more cut-off fails | Guaranteed free 20% repair per zone at every service | Adopted (D56) |
| R3 | One bad stage ends a ~20-minute run (D31 150% rule); likely on touch | First stage over 150% = "last chance"; a second one fails the run | Adopted (D57) |
| R4 | 4 cars × 15 tracks from scratch (D24) = 60 campaigns, heavy repetition | Without reversing D24: once any car beats track N, other cars get a reduced entry / known field; or tracks 1–5 open for all cars after one car reaches track 6 | Not adopted (D68) |
| R5 | Shared regional stage pool (D20) will feel reused | Ideas 3, 5 and 8 together make the same road feel like a different stage | Adopted via D60, D62, D64 |

## Agent's top 3

1. Live delta + named rival (idea 1).
2. Car-specific perk triggers + devil's-deal perks (ideas 2, 4).
3. Reverse stages + special node types (idea 3).
