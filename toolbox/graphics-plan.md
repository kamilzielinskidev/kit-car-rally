# Graphics plan (D83, D84)

Goal: the PS1 look of the art bible (design.md §13) without looking broken or ugly: one consistent world per country, no floating ground, no gaps in barriers, nothing poking through the road. Work runs ahead of step 7; step 7 finishes it (HUD, menus, audio, game feel).

Process for every batch (skill `create-game-assets`): asset manifest with source and licence per file, 3×3 tiling test for surfaces, contact sheet, then a look in the running game at native resolution before approval. Licences: CC0 only for anything shipped (a web game sends raw files to every visitor); our own or Codex-made assets count as ours.

## 1. Geometry consistency (done 2026-11-25)

- [x] Barriers continuous: edge meshes no longer drop the 2 m piece between 50 m chunks; runs of one kind less than 15 m apart are joined.
- [x] No floating ground: terrain reaches 150 m from the road and always rises away from it, so its edge is a hill crest; rail drops end in a valley floor.
- [x] Switchback legs: ground blends between road parts; cuts steeper than 1:1 are drawn as rock instead of stretched grass.
- [x] No grass through the road: ground is pressed below every nearby road sample and sunk in dips (checked on all 60 stages; only tunnel roofs are above their road).
- [x] Shoulders: a ground-textured strip from each road edge down to the terrain hides the road lip.
- [x] Trees and houses stand on the lower side of a slope; tunnel mouths have a portal face.

## 2. Look target: Italy hero stretch (approved 2026-11-25, D85)

- One shared palette per country (about 32 colours); every texture of that country is reduced to it, so photo sources and Codex output match.
- About 10 textures: road, shoulder blend, ground, rock, wall, bark, foliage card, house wall, roof, sky colours. One texel density for all ground surfaces.
- Sky: vertex-coloured dome per country with fog set to the horizon colour; distant hills as a fog-coloured silhouette ring.
- Light: direction, colour and ambient per country and time of day; darker vertex colours at shoulders, wall bases and under trees (fake ambient occlusion).
- You approve it in game before the next country starts.

## 2b. Roadside life (2026-11-25, D85)

- [x] Tree line: two staggered rows off every open side, so cars cannot get far off the road.
- [x] Spectator groups behind tape, walls or snowbanks.
- [x] Codex spectator sprites: mild-weather and winter sheets, 8 people each, two-frame wave (D88).
- [x] Tape posts.
- [x] Roadside rocks removed (D88).

## 3. Other countries

Poland, Mexico, France, Sweden: CC0 textures, sky, light and hills in (D88); Codex tree cards in progress; each approved in game.

## 4. Models

- Kenney Nature Kit (CC0): pines, cacti, rocks, bushes, fences, signs, logs; cypress from a recoloured tall pine, birch from a white-trunk tree.
- Kenney Racing Kit (CC0): guard rails, barriers, pylons.
- Codex, as mesh data like the cars: road-hazard animals (boar, moose, goats, dog, cows), the Vespa, hay bales, country houses. Nothing CC0 fits the triangle budget.

## 5. Car lights

- Headlights and tail lights on at dawn, dusk and night (heroic I) and in fog.
- PS1 way: lit headlight and tail-light pixels on the livery, additive glow sprites at the lamps, and the road ahead brightened per vertex from a car-mounted light in the PS1 shader.

## 6. Game-feel visuals (step 7)

Dust, snow spray and splashes; blurred rim swap above about 40 km/h; camera shake on hits and landings.

## Sources (licences checked 2026-11-25)

| Source | Use | Licence |
|---|---|---|
| ambientCG | asphalt, gravel, snow, bark, roof tiles, paving, wood siding, plaster, sand, leaf atlases | CC0 |
| Poly Haven | asphalt_snow, gravel_road, clay_roof_tiles, old_stone_wall, plaster, bark, dry_ground; sky colour reference | CC0 (download by hand, no scraping) |
| Screaming Brain Studios Tiny Texture Pack 1, Photorealistic Texture Pack 2 | ready 128 px walls, roofs, grass, ground | CC0 |
| Kenney Nature Kit, Racing Kit | props and barriers (16–262 triangles) | CC0 |
| Avoid | Poly Pizza animals (CC-BY 3.0), Caliber UK PSX Rural (no raw redistribution), Elegant Crow tree images (Pixabay-sourced) | — |
