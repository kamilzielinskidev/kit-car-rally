# Kit Car Rally foliage

The eight cards were drawn on their native pixel grids. Their muted palettes, broken dark edges and clustered detail follow the approved Italy foliage. Colour variation describes bark, needles, leaves, ribs and snow under even lighting, with no cast shadows.

| Sprite | What it shows | Native size | ×4 size | Opaque colours | RGBA values | Transparent pixels at native size | Bottom-row base columns |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `poland_tree_birch.png` | Silver birch with black bark marks and an airy green crown | 32 × 64 | 128 × 256 | 12 | 13 | 1,291 | 14–17 |
| `poland_tree_pine.png` | Scots pine with an exposed orange-brown trunk and a flat dark crown | 32 × 64 | 128 × 256 | 11 | 12 | 1,530 | 14–17 |
| `mexico_cactus_organ.png` | Dusty green organ-pipe cactus with five upright ribbed columns | 32 × 64 | 128 × 256 | 10 | 11 | 1,062 | 13–18 |
| `mexico_agave.png` | Low agave rosette with pointed grey-green leaves | 32 × 32 | 128 × 128 | 10 | 11 | 701 | 13–18 |
| `france_tree_pine.png` | Narrow blue-green alpine spruce with layered branches | 32 × 64 | 128 × 256 | 10 | 11 | 1,386 | 14–17 |
| `france_tree_larch.png` | Yellow-green larch with loose branch tips and a visible trunk | 32 × 64 | 128 × 256 | 12 | 13 | 1,383 | 14–17 |
| `sweden_tree_pine.png` | Dark spruce with snow resting on each branch tier | 32 × 64 | 128 × 256 | 13 | 14 | 1,137 | 14–17 |
| `sweden_tree_birch.png` | Leafless silver birch with dark twigs and small snow patches | 32 × 64 | 128 × 256 | 10 | 11 | 1,633 | 13–18 |

## Verification

- ImageMagick identified and decoded all 16 sprite PNGs. Each file has the exact dimensions shown above, with 11–14 RGBA values including transparency. The sprite backgrounds are fully transparent, and every pixel has alpha 0 or 255.
- A pixel comparison confirmed that each `_x4.png` repeats each source pixel as a 4 × 4 block, preserving colour and alpha. Every trunk or plant base rests on the bottom row and is centred between columns 15 and 16, using zero-based coordinates.
- The native and ×4 artwork was visually checked for text, letters, digits, logos and signatures. None are present.
- `contact.png` is 612 × 572 and shows all eight ×4 sprites on solid mid-grey (`#777777`). The composite was checked pixel for pixel.

In-game chase-camera rendering, lighting and fog remain untested.
