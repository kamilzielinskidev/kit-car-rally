# Codex brief: tree and plant cards for Poland, Mexico, France and Sweden (graphics batch 3)

Sent to `codex exec` (D84). Output to `assets/incoming/foliage/`; Claude reviews and imports through `toolbox/asset-manifest.json` and `npm run textures`. Same rules as the approved Italy cards (`assets/incoming/italy/`).

Run (from the project root):

```
codex exec -c model_reasoning_effort='"xhigh"' --sandbox workspace-write -C assets/incoming/foliage -o assets/incoming/foliage/codex-last.md - < toolbox/codex-brief-foliage.md
```

## Brief

You are making tree and plant cards for Kit Car Rally, a browser rally game with a late-1990s PlayStation 1 look (Sega Rally, V-Rally, early Colin McRae). Work only inside the current directory and write every file here. For the style already approved, look at `../italy/italy_tree_cypress.png`, `../italy/italy_tree_olive.png` and `../italy/italy_bush.png` (and their `_x4` versions): match that pixel-art style, outline treatment and level of detail.

How the game shows them: each tree is two crossed flat cards, seen from a chase camera at 240 px screen height, often 20–100 m away; nearest-neighbour filtering, per-vertex lighting and fog on top. Use flat, even lighting with no baked shadows, and strong silhouettes. Pixels with alpha below 128 are discarded, so use only fully opaque or fully transparent pixels. The trunk base touches the bottom edge of the image, centred.

No text, letters, digits, logos or signatures anywhere.

### Deliverables (exact sizes, true pixel art on that grid, at most 16 colours each)

| File | Size | Country | Content |
|---|---|---|---|
| `poland_tree_birch.png` | 32 × 64 | Poland (Masurian forest) | Silver birch: slim white trunk with black marks, light airy green crown |
| `poland_tree_pine.png` | 32 × 64 | Poland | Scots pine: tall bare orange-brown upper trunk, flat dark-green crown at the top |
| `mexico_cactus_organ.png` | 32 × 64 | Mexico (dusty orange mountains) | Organ-pipe / candelabra cactus: several upright ribbed columns, dusty green |
| `mexico_agave.png` | 32 × 32 | Mexico | Agave or yucca clump: spiky grey-green leaves, low |
| `france_tree_pine.png` | 32 × 64 | France (Alps) | Dark alpine spruce: narrow, very dark blue-green, layered branches |
| `france_tree_larch.png` | 32 × 64 | France | Larch: softer, lighter yellow-green conical crown, visible trunk |
| `sweden_tree_pine.png` | 32 × 64 | Sweden (Värmland snow) | Spruce heavy with snow: dark green with white snow on the upper side of each branch layer |
| `sweden_tree_birch.png` | 32 × 64 | Sweden | Bare winter birch: white trunk, fine dark bare branches, no leaves, a little snow |

Also save each one scaled ×4 with nearest-neighbour as `<name>_x4.png`, a `contact.png` with all eight ×4 on a mid-grey background, and `notes.md` with what you made and anything you could not do.

You may use image generation for drafts, but the delivered files must be true pixel art at the exact sizes above: no blended in-between colours, no fake checkerboard transparency. ImageMagick (`magick`) and Node.js are installed; Python has no imaging libraries.

Check before you finish and report in `notes.md`: exact sizes; colour counts; alpha only 0 or 255 with a really transparent background; trunk base on the bottom row; no text anywhere.
