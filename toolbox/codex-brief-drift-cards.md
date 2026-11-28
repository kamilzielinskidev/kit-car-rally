# Codex brief: drift card illustrations (D158, D139)

The drift card pool (D158) has 23 new cards without a picture. Same style and rules as the first set
(`toolbox/codex-brief-cards.md`), so they sit in one family with the 22 cards that stay. Codex makes
the art (D94); Claude reduces, reviews and copies the approved files to `public/textures/cards/`.
Run only after the user approves this batch (D42).

Run (from the project root):

```
mkdir -p assets/incoming/drift-cards
codex exec -c model_reasoning_effort='"xhigh"' --sandbox workspace-write -C assets/incoming/drift-cards -o assets/incoming/drift-cards/codex-last.md - < toolbox/codex-brief-drift-cards.md
```

## Brief

You are making card illustrations for Kit Car Rally, a browser drift game with a late-1990s
PlayStation 1 look (Ridge Racer, Sega Rally, early Colin McRae). Work only inside the current directory
and write every deliverable here. During a race the player picks one of 3–4 cards; each card is about
110–180 px wide on screen with its name under the picture. The picture must say what the card does at
a glance, even at small size.

### Style (all 23 the same family, matching the existing set)

- Late-90s PS1 menu icon art: one bold object (or a tiny scene) in three-quarter view, big and centred,
  filling about 80% of the frame; chunky dark outline; 2–3 tone flat shading with light from the top
  left; saturated warm colours; a little ordered dithering is welcome.
- Transparent background, 1-bit alpha (every pixel fully opaque or fully transparent; no soft edges, no
  fake checkerboard). The card behind it is dark navy (#232b40); devil's deals sit on dark red
  (#2b0d0d).
- No text, letters, digits, logos, brand marks, flags or badges anywhere.

### Deliverables

1. One PNG per card, named `<id>.png`, exactly **64 × 64** px, at most 24 colours, 1-bit alpha. True pixel
   art on that grid: if you start from a generated image, reduce it to 64 × 64 with nearest-neighbour
   and a limited palette and clean it up so there are no blended in-between colours or stray pixels.
2. `<id>_x4.png` copies (×4 nearest-neighbour) for review.
3. `preview.png`: a contact sheet of all 23 at ×2 on mid-grey (#777), in the order below, no text.
4. `notes.md`: how you made them, palette, anything you could not do.

Tools: ImageMagick (`magick`) and Node.js are installed; Python has no imaging libraries. Image
generation is fine for the drawings themselves.

Check before you finish: 23 files, every one 64 × 64, ≤ 24 colours, alpha only 0 or 255, nothing
touching the frame edge, no text anywhere, and the set looks like one family on the contact sheet.

### The cards (id: what to show)

Scoring:
- `big-angle`: a small car seen from above, sideways at a steep angle, a bold curved arrow showing the angle
- `speed-demon`: a speedometer with the needle pinned high and speed lines
- `long-fuse`: a long lit fuse, sparking, coiled like a road
- `quick-chain`: three short chain links snapping together with a flash
- `showman`: a spotlight beam on a sliding car silhouette, sparkles
- `wall-kisser`: a car's flank brushing a stone wall, a few sparks
- `hairpin-hero`: a tight hairpin road from above, a bold U-turn arrow
- `switchback`: a zigzag road with two arrows swinging left then right
- `crowd-pleaser`: a cheering crowd of tiny heads with raised arms
- `banker`: a stack of gold coins with a small padlock (epic: make it feel special)

Drift handling:
- `angle-kit`: front wheels turned to an extreme angle under a wheel arch
- `welded-diff`: a rear differential housing with a fat glowing weld seam
- `hydraulic-handbrake`: a tall vertical hydraulic handbrake lever with a red knob
- `stiff-sway-bars`: a thick bent anti-roll bar with bolted ends
- `slick-rear`: a smooth shiny rear tyre with motion streaks
- `quick-rack`: a steering rack with a small steering wheel and quick-turn arrows

Devil's deals (a sinister touch: red glow, a tiny devil-horn motif is welcome):
- `glass-car`: a small car made of cracked transparent glass
- `no-safety-net`: a tightrope over a drop, a broken net beneath
- `hot-tyres`: a tyre glowing red-hot with flames
- `sponsors-demand`: a fat money bag pulling a ball and chain

Car cards:
- `wall-rider`: a chunky front bumper bouncing off a wall, unharmed, a little star
- `steady-hands`: two racing gloves gripping a steering wheel firmly
- `cam-kick`: a camshaft with a lightning bolt
