# Wolf car asset

The `golf.json` body has **428 triangles**. The reusable wheel has **24 triangles**, for **524 triangles** with all four wheels fitted. The shell measures 4.000 × 1.680 × 1.400 m from bumper to bumper, arch lip to arch lip, and ground to roof. The wheelbase is 2.450 m and each wheel is 0.640 m in diameter and 0.200 m wide. The lower shell and the inboard sides of the wheels are open.

## Livery UV layout

Pixel bounds are inclusive and measured from the upper-left corner of the 128 × 128 PNG. The mesh UVs use `v = 0` at the bottom. Both sides share one region, with the tail at its left edge and the nose at its right edge. The roundel is drawn as an ellipse in the atlas so it maps to a circle on the door.

| Region | Pixel bounds `(x, y)` | Parts |
| --- | --- | --- |
| Side | `(1, 1)`–`(92, 47)` | Side glazing, pillars, door seams and white roundel, rub strips, bumper ends and markers |
| Front | `(1, 50)`–`(59, 68)` | Four round lamps, red grille pinstripe, black bumper and blank plate recess |
| Rear | `(62, 50)`–`(126, 68)` | Tail lamps, plate recess, bumper and exhaust opening |
| Windscreen | `(1, 71)`–`(62, 89)` | Front glass, seal and cowl |
| Upper tailgate | `(65, 71)`–`(126, 91)` | Rear glass, seal, wiper and red surround |
| Bonnet | `(1, 94)`–`(62, 111)` | Bonnet and front shoulder panels |
| Roof | `(65, 94)`–`(126, 113)` | Roof crown, bevels and gutters |
| Wheel face | `(97, 1)`–`(126, 30)` | Tyre sidewall and eight-hole rim |
| Tread | `(97, 33)`–`(126, 46)` | Tread tile, repeated around the tyre |
| Trim swatches | `(1, 117)`–`(25, 125)` | Arch lips and mirror housings, wheel-well liners, mirror glass |

The opaque livery uses 17 colours, including `#D12419` for the body. The sticker sheet contains 10 abstract emblems and 10 colours including transparency. Both plate recesses are blank.

## Preview

The top row shows the front three-quarter and orthographic side views. The bottom row shows the rear three-quarter and chase views. The chase camera is at `(0, 2.4, −6)` m. The Node.js preview rasterizer uses flat face lighting, vertex snapping, affine UVs, point sampling and dithered 15-bit colour. Each panel was rendered at 240 px tall and enlarged 2× with nearest-neighbour sampling. The model was checked in this preview. In-game rendering remains unverified.
