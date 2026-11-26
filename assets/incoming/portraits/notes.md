# Kit Car Rally portraits

Thirteen head-and-shoulders portraits for the car select, stage intro, and service park screens. The artwork was drawn on a 64 × 64 pixel grid with flat colour fills and one-pixel accents. Each character has a solid background.

| ID | Character | Opaque colours |
| --- | --- | ---: |
| `jurgen` | Jürgen Falk | 18 |
| `heike` | Heike Falk | 18 |
| `kenji` | Kenji Arai | 18 |
| `tom` | Tom Price | 19 |
| `yui` | Yui Hoshino | 19 |
| `goro` | Goro Hoshino | 18 |
| `pavel` | Pavel Dvořák | 19 |
| `marta` | Marta Kowalska | 19 |
| `rival_italy` | Enzo Ribaldi | 18 |
| `rival_poland` | Marek Sobczyk | 19 |
| `rival_mexico` | Diego Saldívar | 19 |
| `rival_france` | Thierry Vasseur | 19 |
| `rival_sweden` | Ingrid Sjöberg | 19 |

## Layout

Each `portrait_<id>.png` is a standalone 64 × 64 texture. Triangle count is zero. `<id>_x4.png` is the 256 × 256 nearest-neighbour copy.

`contact.png` and `preview.png` are identical 1376 × 832 contact sheets. They use a solid mid-grey background (`#777777`) and 16 px gutters. The top two rows pair each driver with their co-driver. The bottom row shows the five rivals. Portraits follow the table order from left to right, top to bottom.

Run `node draw-portraits.mjs` with ImageMagick on the path to regenerate the PNGs beside the script.

## Verification

- Decoded all 28 PNGs and checked their dimensions, full opacity, and pixel values. The portraits use 18–19 colours each and 13 distinct background colours.
- Verified the 13 enlarged portraits against ImageMagick's integer scaling. Checked that both sheets match and that the tiles and gutters land at the specified positions.
- Reviewed the portraits at 64 px and ×4. The images passed the visual check for text, letters, digits, logos, brand marks, real flags, and badges.

In-game UI placement remains unchecked.
