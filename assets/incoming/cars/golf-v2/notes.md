# Wolf car asset

`golf.json` contains **494 body triangles** and **24 triangles for the reusable wheel**. With four wheels fitted, the car has 590 triangles. It measures 3.980 m long, 1.680 m wide, and 1.400 m from ground to roof. The wheelbase is 2.450 m, and the rear bumper is 0.650 m behind the rear axle. The flat roof ends over that axle. A short bevel leads into the upper tailgate, which slopes 24° from vertical at the centre. The underbody and the inboard wheel faces are open.

## Livery UV layout

Pixel bounds are inclusive, with `(0, 0)` at the upper-left of the PNG. Model UVs use `v = 0` at the bottom. Both sides share one region with the tail on the left and the nose on the right. The roundel is stretched in the atlas to appear circular on the door.

| Region | Pixel bounds `(x, y)` | Details |
| --- | --- | --- |
| Sides | `(2, 2)`–`(98, 46)` | Door and rear quarter glass, pillars, white roundel, door seams, handles, rub strips, markers and bumper wraps |
| Front | `(2, 49)`–`(62, 71)` | Four round lamps, slatted grille, red pinstripe, bumper, indicators and blank plate recess |
| Rear | `(65, 49)`–`(125, 71)` | Tail lamps, lower tailgate, handle, blank plate recess and bumper |
| Windscreen | `(2, 74)`–`(62, 92)` | Tinted glass, rubber seal, wipers and surround |
| Upper tailgate | `(65, 74)`–`(125, 92)` | Tinted hatch glass, rubber seal, rear wiper and surround |
| Bonnet | `(2, 95)`–`(62, 111)` | Bonnet, shoulders, shut line and cowl vents |
| Roof | `(65, 95)`–`(125, 113)` | Crown, rear bevel and gutters |
| Wheel face | `(100, 2)`–`(125, 27)` | Tyre sidewall, rim and hub |
| Tread | `(100, 30)`–`(125, 44)` | Repeated across each tyre facet |
| Trim swatches | `(2, 117)`–`(24, 121)` | Arch lips, wheel-well liners, mirrors and mirror glass, sampled at x = 4, 10, 16 and 22 |
| Exhaust | `(28, 116)`–`(36, 124)` | Steel tip and dark opening |

The opaque 128 × 128 livery uses 14 colours, including `#D12419` for the body. The review image is a pixel-exact nearest-neighbour enlargement. The transparent 128 × 128 sticker sheet has ten abstract emblems and nine colours including transparency.

## Preview and checks

The top row shows front three-quarter and side views. The bottom row shows rear three-quarter and chase views. The Node.js rasterizer draws each panel at 320 × 240 with flat face lighting, vertex snapping, affine UVs, nearest-neighbour sampling and dithered 15-bit colour. The chase camera is at `(0, 2.4, -6)` m with a 62° vertical field of view. The review sheet is enlarged 2×.

The JSON, triangle counts, mesh dimensions, shared-edge winding, UV ranges, wheel centres, mount locations, image dimensions and palette counts passed checks. The textures and preview were visually checked for lettering, digits, badges and logos. In-game rendering was not tested.
