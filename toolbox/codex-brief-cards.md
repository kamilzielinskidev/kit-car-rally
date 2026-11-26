# Codex brief: card illustrations (D139)

User request (2026-11-26): an illustration on every race card so each is easy to recognise. Codex
makes the art (D94), Claude reduces, reviews and imports. Output to `assets/incoming/cards/`.

Run (from the project root):

```
mkdir -p assets/incoming/cards
codex exec -c model_reasoning_effort='"xhigh"' --sandbox workspace-write -C assets/incoming/cards -o assets/incoming/cards/codex-last.md - < toolbox/codex-brief-cards.md
```

## Brief

You are making the card illustrations for Kit Car Rally, a browser rally game with a late-1990s
PlayStation 1 look (Sega Rally, V-Rally, early Colin McRae). Work only inside the current directory and
write every deliverable here. During a race the player picks one of 3–4 cards; each card is about
110–180 px wide on screen with its name under the picture. The picture must say what the card does at
a glance, even at small size.

### Style (all 43 the same family)

- Late-90s PS1 menu icon art: one bold object (or a tiny scene) in three-quarter view, big and centred,
  filling about 80% of the frame; chunky dark outline; 2–3 tone flat shading with light from the top
  left; saturated warm colours; a little ordered dithering is welcome.
- Transparent background, 1-bit alpha (every pixel fully opaque or fully transparent; no soft edges, no
  fake checkerboard). The card behind it is dark navy (#232b40); devil's deals sit on dark red
  (#2b0d0d), repairs on dark green (#1b2b1b).
- No text, letters, digits, logos, brand marks, flags or badges anywhere (a sleepy co-driver gets a
  moon, not "zzz").

### Deliverables

1. One PNG per card, named `<id>.png`, exactly **64 × 64** px, at most 24 colours, 1-bit alpha. True pixel
   art on that grid: if you start from a generated image, reduce it to 64 × 64 with nearest-neighbour
   and a limited palette and clean it up so there are no blended in-between colours or stray pixels.
2. `<id>_x4.png` copies (×4 nearest-neighbour) for review.
3. `preview.png`: a contact sheet of all 43 at ×2 on mid-grey (#777), in the order below, no text.
4. `notes.md`: how you made them, palette, anything you could not do.

Tools: ImageMagick (`magick`) and Node.js are installed; Python has no imaging libraries. Image
generation is fine for the drawings themselves.

Check before you finish: 43 files, every one 64 × 64, ≤ 24 colours, alpha only 0 or 255, nothing
touching the frame edge, no text anywhere, and the set looks like one family on the contact sheet.

### The cards (id: what to show)

Shared cards:
- `fresh-rubber`: a brand-new rally tyre, deep chunky tread, glossy black
- `remap-chip`: a green circuit-board chip with gold pins and a little spark
- `short-gears`: a small chunky gear wheel with a short gear stick
- `tall-gears`: a large gear wheel with speed lines streaming behind it
- `torque-curve`: a small green CRT screen showing a bold rising curve
- `stripped-interior`: a bare racing bucket seat shell, nothing else
- `sump-guard`: a thick bolted aluminium skid plate
- `reinforced-arms`: a suspension wishbone with welded reinforcing plates
- `roll-cage`: a tubular red roll cage
- `kevlar-tyres`: a tyre with a yellow woven-fibre sidewall
- `lucky-mascot`: a small fluffy troll doll with wild orange hair hanging from a string
- `sponsor-decal`: a curling sticker sheet with bright stars and stripes (no letters)
- `sticky-compound`: a soft tyre glowing hot orange with a sticky, melty tread
- `studded-tyres`: a tyre with shiny metal studs and a snowflake beside it
- `rally-lights`: four round rally spotlights on a black bar, beams on
- `recce-footage`: a VHS cassette with a handheld camcorder
- `aero-kit`: a big rear spoiler wing
- `grudge`: a clenched fist in a racing glove, angry red glow
- `clean-streak`: a gleaming car door with sparkles and a sponge
- `race-engine`: a shiny engine block with a red cam cover (epic: make it feel special)
- `works-dampers`: a gold coil-over shock absorber (epic)
- `second-wind`: a steering wheel with small white angel wings (epic)

Devil's deals (a sinister touch: red glow, a tiny devil-horn motif is welcome):
- `bald-tyres`: a smooth, worn bald tyre with a crack
- `no-sump-guard`: an engine sump with a hole, dripping black oil
- `lightened-shell`: a car body panel full of drilled holes
- `nitrous-bottle`: a blue nitrous bottle with a lightning bolt
- `sleepy-co-driver`: a rally helmet wearing a night cap, a crescent moon above

Repairs:
- `duct-tape`: a roll of silver duct tape with a torn strip
- `spare-wheel`: a steel spare wheel with a wheel brace
- `mechanics-kit`: an open red toolbox with spanners
- `field-workshop`: a car jack, a tyre and a toolbox together (epic)

Car cards:
- `bull-bar`: a chunky black bull bar
- `torque-fill`: a fat torque wrench with a power glow
- `autobahn-gears`: a gear knob over a long straight road vanishing to the horizon
- `redline`: a rev counter with the needle deep in the red
- `featherweight`: a white feather floating over a small car silhouette
- `screamer`: a loud exhaust tip with sound waves
- `handbrake-hero`: a fly-off handbrake lever with motion lines
- `downhill-legend`: a winding mountain road going downhill at night, an arrow down
- `smoke-show`: a spinning tyre in big white smoke clouds
- `spare-parts-bin`: a wooden crate overflowing with mixed car parts
- `underdog`: a small scruffy dog wearing racing goggles, determined
- `village-mechanic`: a flat cap and a big spanner crossed
