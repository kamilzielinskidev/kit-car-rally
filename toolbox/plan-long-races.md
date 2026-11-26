# Plan: long races (D120–D131)

One race = one track = one predefined 15–20 min road with card picks at the splits. Each phase ends
with a commit on main; a Fable xhigh review closes it (D131).

1. **Roads (D130).** `countries.json` gets `roads` (3 per country: id, name, seed, sectors, sector
   time). The generator builds each sector with today's rules and checks, ends it heading straight
   on, chains them and joins the heights; splits sit on the straight at each join. Pace notes and the
   reference time are worked out on the whole road. `npm run stages` writes `public/data/roads/<id>.json`
   and a preview sheet. Check: 15 roads pass, reference times 13.5–18 min.
2. **Track in pieces.** `track.ts` keeps the physics data for the whole road and builds meshes per
   road piece and terrain tile only near the camera, disposing them behind. Check: triangles in the
   scene stay near today's stage size anywhere on the road; no hitch over a frame budget on desktop.
3. **Race rules.** `run.ts` becomes one race: field per split, money at splits and finish (D124),
   cards with levels and rarity (D122), repair cards (D126), wreck ends it (D123), random weather,
   time of day and 3–4 events (D128). `cards.json` replaces `perks.json`; `shop.json` holds the
   permanent perks (D125); `gen-tracks.mjs` writes one road per track (D127).
4. **Stage session.** Splits from the road data, the card moment (slow motion → freeze → slow
   motion, D121), several events; no resume, a quit race starts over (D134). HUD: card panel, split bar
   for 10–12 points, minimap around the car.
5. **Screens.** Track list, race intro with forecast, race results and newspaper, garage shop tab;
   route map, service and between-stage results go. EN and PL texts.
6. **Balance.** Autopilot drives whole races with a card-picking rule; damage scale, money, upgrade
   and shop prices, field pace. Check: campaign length close to today's for the three skill levels.
7. **Checks and review.** Build, phone-emulation run through a whole race, Fable xhigh review, fixes.
