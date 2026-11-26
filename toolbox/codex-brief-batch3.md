# Codex brief: upgrade parts, liveries, hazards, portraits (batch 3)

Sent to `codex exec` once per job (D94: approved up front; Codex makes hazards, portraits, sponsor liveries and upgrade parts, Claude draws the UI). Each job gets the Shared section plus its own section. Claude reviews, reduces and imports; weak results get up to 2 re-runs, then a Claude-made fallback.

Run (from the project root, all jobs in parallel; `<dir>` is in each job's heading line):

```
awk -v job=<job> '/^## Shared/{p=1} /^## Job: /{p=($3==job)} p' toolbox/codex-brief-batch3.md > /tmp/codex-<job>.md
mkdir -p <dir> && codex exec -c model_reasoning_effort='"xhigh"' --sandbox workspace-write -C <dir> -o <dir>/codex-last.md - < /tmp/codex-<job>.md
```

## Shared

You are making game assets for Kit Car Rally, a browser rally game with a late-1990s PlayStation 1 look (Sega Rally, V-Rally, early Colin McRae). Work only inside the current directory and write every deliverable here (you may read files elsewhere in the project when your job says so).

How the game renders: 240 px tall, vertex snapping, affine (wobbly) textures, per-vertex lighting, nearest-neighbour filtering, 15-bit colour with dithering. Low-poly, clean silhouettes and bold flat colours read best; fine detail disappears. Pixels with alpha below 128 are discarded, so textures use only fully opaque or fully transparent pixels.

Legal rule: no text, letters, digits, logos, brand marks, real flags or badges anywhere.

Mesh format (when your job asks for meshes), one JSON object per mesh:

```
{ "positions": [x, y, z, ...], "uvs": [u, v, ...] }
```

- Non-indexed triangle list (3 vertices per triangle, 9 position numbers), metres, rounded to 3 decimals.
- Axes: x to the object's right, y up, z forward. Winding counter-clockwise seen from outside (three.js front faces). No inside faces; faces that are never seen can be left out.
- UVs in 0..1 with v = 0 at the bottom of the image, all pointing into your job's texture atlas.

Tools: ImageMagick (`magick`) and Node.js are installed; Python has no imaging libraries. Image generation may help with ideas, but delivered textures must be true pixel art on their exact grid (no blended in-between colours from downscaling, no fake checkerboard transparency).

Every job also delivers `preview.png` (meshes: each one flat-shaded and textured, from a three-quarter view, labelled only by position, no text in the image; images: a ×4 contact sheet on mid-grey) rendered with your own script, and `notes.md`: what you made, triangle counts, atlas layout, the checks you ran and anything you could not do. Check before you finish: budgets kept, every UV inside 0..1, JSON parses, image sizes and colour counts as asked, no text in any image.

## Job: parts (dir `assets/incoming/parts`)

Generic upgrade parts that are bolted onto all four cars (design.md §10, D48: visible at upgrade levels 1, 3 and 5, escalating to comic at level 5). The cars are compact late-80s/90s hatchbacks about 3.9–4.2 m long, 1.63–1.70 m wide, 1.34–1.42 m tall, wheelbase 2.45 m, wheel radius 0.32 m. For reference you may look at `../cars/golf/golf.json` and `../cars/golf/preview.png` (read only).

Each part is modelled in its own local frame around an anchor point at the origin; the game places the anchor on the car and scales x by the car's width / 1.68. Deliver one file `parts.json`: `{ "<name>": { "positions": [...], "uvs": [...] }, ... }` with these parts:

| Name | Level | Anchor (origin) | What | Max tris |
|---|---|---|---|---|
| `exhaust1` | Engine L1 | exhaust tip on the rear bumper | one bigger round tailpipe, radius 0.06 m, sticking 0.15 m out backwards (−z) | 16 |
| `exhaust3` | Engine L3 | same | twin round pipes side by side (x ±0.07), radius 0.055 m, 0.2 m out | 28 |
| `exhaust5` | Engine L5 | same | a comically huge cannon pipe, radius 0.13 m, 0.45 m out, flared end, dark inside (the game adds flames) | 32 |
| `bashbar1` | Body L1 | centre of the front bumper face | tubular bull bar in front of the bumper: two uprights and a top bar spanning x ±0.62, from y −0.2 to +0.3, 0.1 m ahead (+z) | 36 |
| `cage3` | Body L3 | roof centre (top surface of the roof) | external roll-over bars on the roof: two hoops across the roof (z ±0.6, x ±0.62, up to 0.14 m above the roof) joined by two rails | 48 |
| `armour5` | Body L5 | roof centre | plywood armour: two rough plywood boards strapped flat on the roof plus one spare wheel strapped on top of them, and one plywood board hanging on each side of the car at x = ±0.86, from y −0.95 to −0.45, z −1.2 to +1.0 (fixed with straps over the roof) | 90 |
| `flare3` | Tyres L3 | the right-hand wheel centre (the game mirrors it for the left side) | bolt-on arch flare: a flat black arc over the top half of the wheel, radius 0.36–0.44 m, from x 0.06 to 0.16 (outboard) | 14 |
| `flap3` | Suspension L3 | a rear wheel centre (right side; mirrored for the left) | mud flap behind the wheel: a rubber sheet 0.36 m wide (x 0 to 0.18 outboard of the anchor plane, centred on x 0), from y −0.05 down to y −0.26, at z −0.42, slightly tilted | 8 |
| `flap5` | Suspension L5 | same | comically long mud flap that reaches the ground (y −0.32) and drags backwards along it for 0.2 m | 12 |

Texture atlas `parts.png`, **64 × 64**, at most 16 colours, opaque: polished steel, dark steel, black rubber, pale plywood with grain, ratchet-strap orange, tyre rubber and rim grey, mud brown, soot black for the cannon inside. Also save `parts_x4.png`.

## Job: golf (dir `assets/incoming/cars/golf`)

You made this car earlier (`golf.json`, `car_wolf_livery.png`, `notes.md` with the UV layout; read them, do not change them). Now make its upgrade looks:

1. **Liveries** for the gearbox upgrade line (D48: stickers at L1, more stickers at L3, a parody sponsor livery at L5): `car_wolf_livery_l1.png`, `car_wolf_livery_l3.png`, `car_wolf_livery_l5.png`, each exactly 128 × 128, at most 32 colours, no alpha, the same UV layout as `car_wolf_livery.png` so they drop onto the same model. L1: the base livery plus two or three small emblem stickers from `car_wolf_stickers.png` on the sides. L3: six to eight stickers spread over sides, bonnet and rear. L5: a loud late-90s parody sponsor scheme (bold diagonal colour blocks and stripes over the base colour, stickers everywhere); still no letters or digits. Also ×4 copies (`_x4.png`).
2. **Unique upgrade part, roof light pod** (design.md §3: night visibility): `golf_parts.json` with meshes `unique1` (a small pod with 2 round lamps), `unique2` (4 lamps), `unique3` (6 lamps on a wide bar, comically big), each anchored at the car's `roof` mount from `golf.json` (origin = that mount point, same axes as the car), at most 60 triangles each. Lamps face forward (+z). Texture atlas `car_wolf_parts.png`, 64 × 64, at most 16 colours, opaque (lamp lens pale yellow, black housing, chrome).

## Job: civic (dir `assets/incoming/cars/civic`)

You made this car earlier (`civic.json`, `car_civil_livery.png`, `notes.md` with the UV layout; read them, do not change them). Now make its upgrade looks:

1. **Liveries**: `car_civil_livery_l1.png`, `_l3.png`, `_l5.png` exactly as described for the gearbox line: L1 two or three small stickers from `car_civil_stickers.png`, L3 six to eight stickers, L5 a loud late-90s parody sponsor scheme; same UV layout, 128 × 128, at most 32 colours, no alpha, no letters or digits. Also ×4 copies.
2. **Unique upgrade part, rear wing** (design.md §3: cam tuning, shown as an ever bigger wing): `civic_parts.json` with `unique1` (a small lip spoiler), `unique2` (a proper wing on two stands), `unique3` (a giant comic wing, as wide as the car and towering 0.5 m above the roof), anchored at the car's `rearWing` mount from `civic.json` (origin = that mount, same axes), at most 50 triangles each. Atlas `car_civil_parts.png`, 64 × 64, at most 16 colours, opaque (body blue to match, black, carbon grey).

## Job: ae86 (dir `assets/incoming/cars/ae86`)

You made this car earlier (`ae86.json`, `car_kurolla_livery.png`, `notes.md`; read them, do not change them). Now make its upgrade looks:

1. **Liveries**: `car_kurolla_livery_l1.png`, `_l3.png`, `_l5.png`: L1 two or three small stickers from `car_kurolla_stickers.png`, L3 six to eight stickers, L5 a loud late-90s parody sponsor scheme; same UV layout, 128 × 128, at most 32 colours, no alpha, no letters or digits. Also ×4 copies.
2. **Unique upgrade parts, pop-ups and drift wing** (design.md §3): `ae86_parts.json` with `popups` (the two pop-up headlights raised: two boxy lamp pods standing up at the front corners of the bonnet, anchored at the car's `bonnet` mount, at most 40 triangles), `wing2` (a small drift wing on the tailgate) and `wing3` (a big, tall drift wing), both anchored at the `rearWing` mount, at most 50 triangles each. Origins = those mounts from `ae86.json`, same axes. The game shows L1 = popups, L2 = popups + wing2, L3 = popups + wing3. Atlas `car_kurolla_parts.png`, 64 × 64, at most 16 colours, opaque (body yellow to match, lamp lens white, black).

## Job: skoda (dir `assets/incoming/cars/skoda`)

You made this car earlier (`skoda.json`, `car_felicity_livery.png`, `notes.md`; read them, do not change them). Now make its upgrade looks:

1. **Liveries**: `car_felicity_livery_l1.png`, `_l3.png`, `_l5.png`: L1 two or three small stickers from `car_felicity_stickers.png`, L3 six to eight stickers, L5 a loud late-90s parody sponsor scheme; same UV layout, 128 × 128, at most 32 colours, no alpha, no letters or digits. Also ×4 copies.
2. **Unique upgrade part, overloaded roof rack** (design.md §3: village workshop): `skoda_parts.json` with `unique1` (a roof rack with one strapped bag), `unique2` (rack with bag, spare tyre and two jerrycans), `unique3` (comically overloaded: add a rolled mattress, a folding chair and a crate, piled 0.6 m high), anchored at the car's `roof` mount (origin = that mount, same axes), at most 70 triangles each. Atlas `car_felicity_parts.png`, 64 × 64, at most 16 colours, opaque.

## Job: hazards (dir `assets/incoming/hazards`)

Road hazards and roadside props (design.md §8, D62). A hazard animal or vehicle crosses the road in front of the player's car; it is seen from a chase camera 6 m behind and 2.4 m up, at 10–80 m distance. Each mesh stands on the ground at y = 0, centred on x = 0, z = 0, facing +z (the direction it walks).

Deliver `hazards.json`: `{ "<name>": { "positions": [...], "uvs": [...] }, ... }`. Animals come as two walk poses (`A` and `B`, legs swapped mid-stride, everything else identical) so the game can alternate them:

| Name | What | Size (length × height) | Max tris per mesh |
|---|---|---|---|
| `boarA`, `boarB` | wild boar, dark bristly brown, tusks (Poland) | 1.4 × 0.9 m | 120 |
| `mooseA`, `mooseB` | moose with palmate antlers (Sweden) | 2.8 × 2.1 m | 120 |
| `goatA`, `goatB` | goat, white and tan, small horns (Mexico) | 1.2 × 0.9 m | 120 |
| `dogA`, `dogB` | scruffy stray dog, sandy (Mexico) | 0.9 × 0.6 m | 120 |
| `cowA`, `cowB` | Alpine cow, brown with a bell (France) | 2.3 × 1.5 m | 120 |
| `vespa` | a 60s-style scooter with a rider in a light shirt and an open-face helmet (Italy) | 1.8 × 1.6 m | 120 |
| `log` | fallen tree across one lane: a trunk 5 m long along x (radius 0.3 m) with a few stub branches | 5 × 0.8 m | 80 |
| `hay` | round hay bale, 1.4 m diameter, lying on its side (axis along x) | 1.2 × 1.4 m | 40 |

Texture atlas `hazards.png`, **128 × 128**, at most 32 colours, opaque. Also `hazards_x4.png`.

## Job: portraits (dir `assets/incoming/portraits`)

Character portraits for the car select screen, the stage intro story lines and the service park rival jab (design.md §3, §5). Head-and-shoulders, facing the viewer slightly turned, in the style of a late-90s PlayStation game's character select: pixel art, bold shapes, flat even lighting, a plain single-colour background per person.

Each portrait is **64 × 64 px**, at most 32 colours, opaque. Files `portrait_<id>.png` plus `<id>_x4.png`, and one `contact.png` with all ×4 portraits on mid-grey.

| id | Who |
|---|---|
| `jurgen` | Jürgen Falk, 54, Hamburg taxi driver turned rally driver: grey moustache, flat cap, worn leather jacket, tired but stubborn |
| `heike` | Heike Falk, his daughter and co-driver, late 20s: neat ponytail, round glasses, team fleece, pencil behind the ear |
| `kenji` | Kenji Arai, 21, broke karting prodigy from Osaka: spiky hair, cheap race suit unzipped to the waist over a T-shirt, cocky grin |
| `tom` | Tom Price, 24, British backpacker co-driver: messy blond hair, sunburnt nose, bucket hat, slightly lost look |
| `yui` | Yui Hoshino, 23, night-shift courier who drifts everywhere: short dyed hair, bomber jacket, earbud cable, cool expression |
| `goro` | Goro Hoshino, 76, her grandfather and co-driver, retired rally mechanic: bald, white eyebrows, mechanic's overall, stern |
| `pavel` | Pavel Dvořák, 40s, Czech farm mechanic: big beard, overalls over a checked shirt, oil smudge on the cheek |
| `marta` | Marta Kowalska, 30s, Polish schoolteacher who funds the season with quiz-show winnings: bob haircut, cardigan, determined smile |
| `rival_italy` | Enzo Ribaldi, rival in Italy: slick black hair, sunglasses pushed up, smug, white race suit |
| `rival_poland` | Marek Sobczyk, rival in Poland: buzz cut, square jaw, red race suit, unsmiling |
| `rival_mexico` | Diego Saldívar, rival in Mexico: long hair, moustache, green race suit, laughing |
| `rival_france` | Thierry Vasseur, rival in France: grey temples, aristocratic, navy race suit, raised eyebrow |
| `rival_sweden` | Ingrid Sjöberg, rival in Sweden: blonde braid, woolly headband, light blue race suit, icy stare |
