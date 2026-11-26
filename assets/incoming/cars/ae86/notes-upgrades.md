# Kurolla upgrade assets

The gearbox liveries use the stock 128 × 128 UV layout. Each has an exact nearest-neighbour 512 × 512 copy ending in `_x4.png`.

| Livery | Atlas stamps | Fitted stickers | RGB colours | Artwork |
| --- | ---: | ---: | ---: | --- |
| L1 | 2 | 3 | 20 | A small emblem in the door roundel and a check-pattern sticker on the bonnet |
| L3 | 6 | 8 | 25 | Extra front-quarter and bonnet stickers and two small decals on the tailgate ledge |
| L5 | 11 | 16 | 25 | Diagonal teal, violet, pink and cream blocks over the yellow body, with abstract stickers across the sides, bonnet, roof and tailgate |

The left and right sides share their UVs, so a side stamp appears twice on the fitted car. All stamps come from the original sticker sheet.

## Unique upgrade parts

| Mesh | Triangles / budget | Mount in the stock car (x, y, z), metres | Fit |
| --- | ---: | --- | --- |
| `popups` | 20 / 40 | `bonnet` (0, 0.872, 1.460) | Two raised yellow-lidded lamp pods with white lenses facing +z |
| `wing2` | 28 / 50 | `rearWing` (0, 0.910, −1.990) | 1.23 m wide, with short stands and a yellow trailing stripe |
| `wing3` | 48 / 50 | `rearWing` (0, 0.910, −1.990) | 1.65 m wide, with swept stands and yellow endplates reaching 0.37 m above the stock roof |

Each mesh in `ae86_parts.json` uses its mount as its local origin. Unique L1 displays `popups`, L2 adds `wing2`, and L3 uses `popups` with `wing3`.

## Parts atlas

`car_kurolla_parts.png` is a 64 × 64 RGB atlas with nine colours. Bounds are inclusive, measured from the top-left of the PNG. Mesh UVs sample texel centres and use the bottom-left origin.

| Material | X pixels | Y pixels |
| --- | --- | --- |
| Lamp lens and bezel | 2–31 | 2–19 |
| Yellow lid and trim | 34–61 | 2–19 |
| Pod walls | 2–31 | 22–38 |
| Wing upper surface | 34–61 | 22–38 |
| Wing stands | 2–31 | 41–47 |
| Wing leading and trailing edges | 34–61 | 41–47 |
| Wing endplates | 2–31 | 50–61 |
| Solid black | 39 | 55 |

## Preview and checks

- The preview shows the three isolated meshes in the top row, followed by the fitted cars with gearbox L1, L3 and L5 paint and unique L1, L2 and L3 parts. The bottom row shows the three livery sheets and the parts atlas at exactly 4× on mid-grey.
- Checked JSON round-tripping, millimetre precision, triangle counts, degenerate triangles, outward winding and UV bounds. The fitted preview uses the original car and mount coordinates.
- Checked the PNG sizes, RGB colour type, palette counts and pixel-for-pixel 4× replication. Inspected the preview and its contact sheet for lettering, numbers and brand marks.
- Verified the original `ae86.json`, `car_kurolla_livery.png` and `notes.md` against their starting SHA-256 hashes. This file records the upgrades alongside the original notes.

Run `node build-upgrades.mjs` in this directory to rebuild the upgrade assets and preview with Node.js and ImageMagick. Verification used the standalone renderer. In-game integration was outside this asset job.
