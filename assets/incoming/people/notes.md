# Kit Car Rally spectators

Two hand-drawn pixel-art sheets, each with eight spectators. The top row is standing and watching. The bottom row shows the same people waving or cheering in the same order. All sprite colours are flat fills.

| File | Size | RGBA colour count |
| --- | --- | --- |
| `people_fans.png` | 128 × 64 px | 29 (28 opaque + transparent) |
| `people_winter.png` | 128 × 64 px | 29 (28 opaque + transparent) |
| `people_fans_x4.png` | 512 × 256 px | 29 (28 opaque + transparent) |
| `people_winter_x4.png` | 512 × 256 px | 29 (28 opaque + transparent) |
| `contact.png` | 544 × 560 px | 57 (all opaque) |

The mild-weather lineup has windbreakers, tees, jeans, a sun hat, a child in shorts, and a spectator with a compact camera. The winter lineup has padded coats, scarves, wool hats, boots, a child in an orange snowsuit, and a spectator with a thermos. Both lineups run left to right in red, blue, yellow, green, orange, white, black, and purple. The contact sheet shows the mild-weather sheet first and the winter sheet below on a mid-grey background with a faint cell grid.

## Verification

- Decoded all five PNGs to verify dimensions and colour counts. The four sprite PNGs contain only alpha 0 and 255, with fully transparent backgrounds. The contact sheet is fully opaque.
- Checked all 32 poses against the 16 × 32 grid. Each figure is 28–30 px tall with a transparent column at each side. Both feet touch the bottom of the cell at sheet y=31 or y=63.
- Compared the paired frames pixel by pixel. The head, torso, legs, feet, and held props remain identical. All changed pixels belong to the moving arms, sleeves, or hands.
- Verified that every source pixel maps to an identical 4 × 4 block in each enlarged PNG.
- Visually checked the enlarged contact sheet for text, letters, digits, logos, brand marks, symbols, national flags, and signatures. None are present. Also reviewed a nearest-neighbour preview at roughly 8 px per figure.

All requested files are included. In-game lighting and fog were outside the asset check.
