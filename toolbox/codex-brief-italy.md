# Codex brief: Italy foliage cards and house fronts (graphics batch 1)

Sent to `codex exec` (D84) for what the CC0 libraries lack. Output to `assets/incoming/italy/`; Claude reviews, reduces to the Italy palette and imports.

Run (from the project root):

```
codex exec -c model_reasoning_effort='"xhigh"' --sandbox workspace-write -C assets/incoming/italy -o assets/incoming/italy/codex-last.md - < toolbox/codex-brief-italy.md
```

## Brief

You are making textures for Kit Car Rally, a browser rally game with a late-1990s PlayStation 1 look (Sega Rally, V-Rally, early Colin McRae). This batch is for the Italy stages: Ligurian hill villages above the sea, tarmac roads between dry-stone walls, cypresses, olive groves, ochre and pink houses with green shutters and terracotta roofs. Work only inside the current directory and write every file here.

How the game shows them: rendered at 240 px tall, nearest-neighbour filtering (no smoothing), per-vertex lighting and fog on top, so textures must have flat, even lighting with no baked shadows or highlights, and read clearly at very low resolution. Tree and bush cards are flat cut-outs on two crossed planes; any pixel with alpha below 128 is discarded, so use only fully opaque or fully transparent pixels.

No text, letters, digits, logos or signatures anywhere.

### Deliverables (exact pixel sizes, true pixel art on that grid)

| File | Size | Content | Alpha | Colours |
|---|---|---|---|---|
| `italy_tree_cypress.png` | 32 × 64 | One Italian cypress: tall narrow flame shape, dark green with a few lighter clumps, short brown trunk visible in the bottom 3–4 px, touching the bottom edge | transparent background, alpha 0 or 255 only | ≤ 16 |
| `italy_tree_olive.png` | 64 × 64 | One olive tree: short gnarled grey-brown trunk, wide loose silver-green crown with gaps, trunk base touching the bottom edge | as above | ≤ 16 |
| `italy_bush.png` | 32 × 32 | Low Mediterranean shrub (maquis), dull green with a few darker and lighter clumps, base touching the bottom edge | as above | ≤ 16 |
| `italy_house_front.png` | 64 × 64 | A piece of Ligurian house wall: warm ochre plaster with one window with green louvred shutters, a stone sill, faint plaster wear. Left and right edges must tile seamlessly (the wall repeats sideways) | opaque | ≤ 16 |
| `italy_house_door.png` | 64 × 64 | The same wall and plaster with a dark wooden door instead of the window, same palette as the front, also tiling left-right | opaque | ≤ 16 |

Also save each one scaled ×4 with nearest-neighbour as `<name>_x4.png` for review, a `contact.png` showing all five ×4 on a mid-grey background, and `notes.md` with what you made and anything you could not do.

You may use image generation for drafts, but the delivered files must be true pixel art at the exact sizes above: no blended in-between colours from downscaling, no fake checkerboard transparency. ImageMagick (`magick`) and Node.js are installed; Python has no imaging libraries.

Check before you finish, and report the results in `notes.md`: exact sizes; colour counts; for the cards, that alpha is only 0 or 255 and the background is really transparent; for the walls, that a 3 × 1 horizontal repeat shows no seam; no text anywhere.
