# Codex brief: spectator sprites (graphics batch 2)

Sent to `codex exec` (D84, D86). Output to `assets/incoming/people/`; Claude reviews and imports through `toolbox/asset-manifest.json` and `npm run textures`.

Run (from the project root):

```
codex exec -c model_reasoning_effort='"xhigh"' --sandbox workspace-write -C assets/incoming/people -o assets/incoming/people/codex-last.md - < toolbox/codex-brief-people.md
```

## Brief

You are making spectator sprites for Kit Car Rally, a browser rally game with a late-1990s PlayStation 1 look (Sega Rally, V-Rally, early Colin McRae). Spectators stand in groups behind tape at the roadside, watching the cars go by. Work only inside the current directory and write every file here.

How the game shows them: every spectator is a flat card that always faces the camera, about 1.75 m tall, usually seen from 10–60 m away at 240 px screen height, so a figure covers roughly 8–40 screen pixels. Nearest-neighbour filtering, per-vertex lighting and fog on top: use flat, even lighting with no baked shadows, and strong, readable silhouettes and colour blocks rather than fine detail. Pixels with alpha below 128 are discarded, so use only fully opaque or fully transparent pixels.

No text, letters, digits, logos, brand marks, flags of real countries or signatures anywhere.

### Deliverables

Two sprite sheets, each **128 × 64 px**: 8 figures side by side, each figure in its own **16 × 32 px** cell, in two rows.

- **Top row (y 0–31): standing and watching.** Bottom row (y 32–63): the same eight people, same position in their cell, waving or cheering (one or both arms up). The two rows are the two frames of a simple animation, so everything except the arms must stay pixel-identical between rows.
- Each figure stands with its feet on the bottom pixel row of its cell, centred horizontally, about 28–30 px tall, facing the viewer.
- Eight clearly different people per sheet: mix of men, women and a child; different builds, hair, hats or caps; strong jacket colours (red, blue, yellow, green, orange, white, black, purple) so a crowd reads as colourful at a distance. A couple may hold something: a camera, a plain flag with no symbols, a thermos.

| File | Who |
|---|---|
| `people_fans.png` | Mild weather (Italy, Poland, Mexico): light jackets, T-shirts, caps, sun hats, jeans |
| `people_winter.png` | Snow and Alps (France, Sweden): padded winter coats, woolly hats, scarves, boots |

Also save each sheet scaled ×4 with nearest-neighbour as `<name>_x4.png`, a `contact.png` with both ×4 sheets on a mid-grey background and the cell grid faintly marked, and `notes.md` with what you made and anything you could not do.

You may use image generation for drafts, but the delivered files must be true pixel art on that exact grid: no blended in-between colours from downscaling, no fake checkerboard transparency, at most 32 colours per sheet. ImageMagick (`magick`) and Node.js are installed; Python has no imaging libraries.

Check before you finish and report in `notes.md`: exact sizes; colour counts; alpha only 0 or 255 with a really transparent background; every figure inside its 16 × 32 cell with feet on the cell's bottom row; top and bottom rows identical apart from the arms; no text or symbols.
