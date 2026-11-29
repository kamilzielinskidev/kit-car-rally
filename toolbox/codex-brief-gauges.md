# Codex brief: instrument clusters, one per car

User request (2026-11-28): find on the web what gauges each car really had and make them in Codex, PS1-styled, every car with its own cluster. Replaces the drawn speedometer of D138. Sent to `codex exec` once per car (D42): the Shared section plus that car's section. Output goes to `assets/incoming/gauges/<id>/`; Claude reviews, then the game draws the face and animates the speed and rev needles from the JSON.

Run (from the project root, one per car, in parallel; add `assets/incoming/gauges/*/refs/` to `.gitignore` first, the photos never ship):

```
mkdir -p assets/incoming/gauges/<id>
awk -v car=<id> '/^## Shared/{p=1} /^## Car: /{p=($3==car)} p' toolbox/codex-brief-gauges.md > /tmp/gauge-<id>.md
codex exec -c model_reasoning_effort='"xhigh"' -c web_search='"live"' -c sandbox_workspace_write.network_access=true --sandbox workspace-write -C assets/incoming/gauges/<id> -o assets/incoming/gauges/<id>/codex-last.md - < /tmp/gauge-<id>.md
```

## Shared

You are making the instrument cluster of one car for Kit Car Rally, a browser rally game with a late-1990s PlayStation 1 look (Sega Rally, V-Rally, early Colin McRae; the per-car analogue cluster HUD of Gran Turismo 2 is the closest model). Work only inside the current directory and write every deliverable here.

The cluster sits in the bottom corner of the screen during the race. The game draws your face image pixel for pixel, scaled up with nearest-neighbour (about ×1.7 on phones, ×2.5 on desktop), and draws the speed and rev needles on top itself, from your JSON. So the face must have **no speedometer or rev counter needles** in it.

### Goal

At a glance the player should recognise the real car's cluster: the same dials in the same places, the same face and ink colours, the same scale ranges and special marks (red zones, coloured scale parts, LCD windows), simplified to chunky PS1 pixel art.

1. **Collect references.** Use web search to find clear photos of this car's real cluster (the exact model and market named in the car section). Download 3–6 of the most useful into `refs/` (reference only, never shipped) and list every source URL in `notes.md`. Check the facts in the car section against the photos; where they disagree, follow the photos and say so in `notes.md`.
2. **Draw the face** to the specs below.
3. **Write the JSON** and prove it with the needle check.

### Legal rule (must follow)

Lookalike only: no brand names, logos or emblems of the car maker or the instrument maker (no VW, Honda, Toyota, Škoda or VDO marks), no model names (no GTI, VTEC, 16V, GT-APEX). Scale digits are allowed and wanted; no letters anywhere. Unit labels and warning lamps become tiny abstract marks or unlit coloured dots, never text.

### Style

- True pixel art drawn on the exact grid, no anti-aliasing, no blended in-between colours from downscaling. Draw it with your own script (ImageMagick `magick` and Node.js are installed; Python has no imaging libraries). Image generation may help with ideas only.
- Bold, flat colours with at most two shades per surface; 1-px dark outlines around dials and the housing; light ordered dithering is fine on the housing, not on the dial faces.
- Digits: use exactly this 3 × 5 pixel font, rows top to bottom, `1` = ink (the game prints its readout in the same font):
  `0` 111101101101111, `1` 010110010010111, `2` 111001111100111, `3` 111001111001111, `4` 101101111001001, `5` 111100111001111, `6` 111100111101111, `7` 111001001001001, `8` 111101111101111, `9` 111101111001111. One empty pixel column between digits.
- Ticks: major ticks 3–4 px long, minor ticks 1–2 px. Fewer minor ticks than the real dial is fine; the label spacing must match the real dial where it fits, else every second label.
- Small gauges (fuel, coolant temperature, oil pressure, a clock) are part of the face, with their needles drawn in at a fixed, plausible position (fuel about 3/4, temperature in the middle).
- The housing: the black or grey plastic binnacle around the dials, shaped like the real one (rectangular hood, rounded pods). Outside the housing the image is fully transparent.

### Deliverables

1. `gauge_<id>.png`: the face, **64 px tall and at most 160 px wide** (pick the width that fits the real layout), at most 32 colours, alpha only 0 or 255. Main dials 52–60 px across.
2. `gauge_<id>.json`:

```
{
  "id": "<id>",
  "size": [w, h],
  "dials": [
    { "value": "kmh", "pivot": [x, y], "length": 24, "tail": 4, "width": 2, "needle": "#rrggbb", "hub": "#rrggbb",
      "from": { "value": 0, "angle": -135 }, "to": { "value": 260, "angle": 135 } },
    { "value": "rpm", "pivot": [x, y], "length": 24, "tail": 4, "width": 2, "needle": "#rrggbb", "hub": "#rrggbb",
      "from": { "value": 0, "angle": -120 }, "to": { "value": 8000, "angle": 120 }, "redline": 7000 }
  ],
  "readout": { "rect": [x, y, w, h], "ink": "#rrggbb" }
}
```

   - `pivot`: the needle's centre in image pixels, x to the right, y down, from the top-left corner; may be fractional (`.5`) for an even-sized dial.
   - `angle`: degrees clockwise from straight up (12 o'clock); negative = left of up. The scale must be linear: the tick for value v sits at `from.angle + (v − from.value) / (to.value − from.value) × (to.angle − from.angle)`. `from` is where the needle rests (the stop pin), `to` is the last labelled value.
   - `length`, `tail`: needle length in pixels from the pivot to the tip and backwards; the tip ends 1–2 px short of the ticks. `width`: 1 or 2 px. `hub`: colour of the 3–5 px cap the game draws over the pivot.
   - `redline`: rpm where the red zone starts on your face.
   - `readout.rect`: an inner window of at least 21 × 7 px (left, top, width, height) where the game prints the gear and the speed in the font above (for example `3 127`), in `ink`. Draw the window empty (its background only), placed where the real cluster has a display or odometer window, as named in the car section.
3. `gauge_<id>_x4.png`: the face ×4, nearest-neighbour.
4. `check_<id>.png`: the needle check, ×4 nearest-neighbour: four copies of the face, each with both needles drawn from your JSON with the same pixel rules the game uses (a Bresenham line from tail to tip, `width` 2 = a second line offset by one pixel sideways), at (a) resting position, (b) 100 km/h and 3000 rpm, (c) the middle labelled value of each dial, (d) the last labelled value and the redline; plus a readout of `3 127` in its window.
5. `notes.md`: the reference URLs, the real cluster facts you found (layout, ranges, colours), every place you simplified or departed from the photos and why, the colour count, anything you could not do.

Check before you finish and report in `notes.md`: exact size and colour count; alpha only 0 or 255; no needles for speed or rpm in the face; in `check_<id>.png` every needle tip points at its tick to within 1 px; the readout fits its window; no letters, logos or brand marks anywhere.

## Car: golf

- `<id>` = `golf`. In game: Volksmobil Wolf GTi.
- Real car: **VW Golf Mk2 GTI 16V, 1987–1991, European market (km/h)**.
- Found so far: a wide, rectangular black binnacle with two big equal round dials. The **speedometer is on the left**; on the GTI the **rev counter is on the right** (base Golfs have a clock in that place; do not draw the clock). The 16V speedometer reads to **260 km/h** (UK cars 160 mph, same face), the 16V rev counter to 8 × 1000 rpm with a different red line from the 8V (red from about 7000 on the 8V; check the 16V). Black faces, white digits and ticks, orange-red needles (about `#ff6a1a`; check). The GTI's multi-function display (an LCD) sits in the cluster, low between the dials: use it as the readout window. Fuel and coolant gauges: find where they sit on the real face.
- Sources so far: base Mk2 cluster photo (speedometer left, clock right) https://commons.wikimedia.org/wiki/File:Golf_2_innen.jpg ; 1992 GTI 8V interior https://commons.wikimedia.org/wiki/File:1992_Volkswagen_Golf_GTI_8V_(US)_-_Red,_interior.jpg ; 16V 160 mph / 8k cluster listing https://picclick.co.uk/VW-Golf-MK2-GTI-16V-dash-clocks-cluster-352133411294.html ; trim differences (economy gauge, clock, MFA) https://www.vwgolfmk2.co.uk/clubforum/index.php?topic=1934.0

## Car: civic

- `<id>` = `civic`. In game: Hondo Civil VTi.
- Real car: **Honda Civic EG VTi 3-door, 1992–1995, European market (km/h)**.
- Found so far: black faces with white digits and ticks. From left to right: **rev counter** (0–9 × 1000 rpm, red zone from about 8000; the B16A revs to 8200), **speedometer** (European VTi to **240 km/h**), then two **small gauges, fuel and coolant temperature, to the right** of the speedometer. A US photo shows white needles; use red-orange only if European VTi photos show it. Use the odometer window in the speedometer as the readout window.
- Sources so far: 1994 Civic coupe cluster (rev counter left, speedometer, fuel gauge right) https://commons.wikimedia.org/wiki/File:1994_Honda_Civic_coupe_interior.jpg ; redline and the European 240 km/h speedometer, forum posts https://honda-tech.com/forums/honda-civic-del-sol-1992-2000-1/my-92-95-civic-eg-ej-one-off-speedo-gauge-cluster-tell-me-what-you-think-2535493/ and https://honda-tech.com/forums/honda-civic-del-sol-1992-2000-1/eg-cluster-w-140mph-speedo-1344709/

## Car: ae86

- `<id>` = `ae86`. In game: Toyama Kurolla 86.
- Real car: **Toyota Sprinter Trueno GT-APEX (AE86), early "zenki" 1983–1985, Japanese market**.
- Found so far: **speedometer on the left, rev counter on the right**, warning lamps between them; a **fuel gauge left of the speedometer**, **oil pressure and water temperature gauges right of the rev counter**. Japanese speedometers stop at **180 km/h** (law since the 1970s), with the scale printed **yellow-orange above 100 km/h**. Rev counter **0–8 × 1000 rpm** with a scale of bar segments; find where its red zone starts (the 4A-GE revs to about 7600). Black faces, white digits; the zenki has **orange needles** and orange print (the 1985–87 "kouki" changed to white needles and white stripes; do not draw the kouki). Use the odometer window in the speedometer as the readout window.
- Sources so far: AE86 and AE85 gauge clusters https://www.banpei.net/2012/12/29/ae86-trivia-ae86-and-ae85-gauge-clusters ; zenki orange print (Black Limited) https://www.banpei.net/2013/12/14/ae86-trivia-sprinter-trueno-ae86-black-limited-facts ; 1987 Levin GT-APEX interior (kouki, for the layout) https://commons.wikimedia.org/wiki/File:The_interior_of_Toyota_COROLLA_LEVIN_GT_APEX_(E-AE86-ECMVF)_mid-year_1987_restored_by_TOYOTA_AUTOMOTIVE_ENGINEERING_COLLEGE_OF_KOBE.jpg

## Car: skoda

- `<id>` = `skoda`. In game: Skodek Felicity Kit.
- Real car: **Škoda Felicia, 1998–2001 facelift, cluster with a rev counter (VDO)**.
- Found so far: **light silver-grey faces** (about `#b8bdc3`) with white digits and ticks, **red-orange needles**, set in a dark grey housing with round pods. A **big speedometer in the middle, 20–200 km/h** (the scale starts at 20; the needle rests below it) with odometer windows; a **small coolant temperature gauge on the left** with a red end; the **rev counter on the right** with a small **grey LCD clock window** under its hub: use that LCD as the readout window. Find the rev counter's range and red zone (1.3 MPI). White digits on a light face are weak at this size: keep the light face, and if the white digits do not read in the ×1.7 view, give them a 1-px dark shadow or use near-black digits, and say which in `notes.md`.
- Sources so far: 1999 Felicia interior (cluster clearly visible) https://commons.wikimedia.org/wiki/File:Skoda_Felicia_innuti_-99%C3%A5rs_modell.JPG ; clusters with and without a rev counter, forum https://www.briskoda.net/forums/topic/377244-diesel-tachometer/page/2/
