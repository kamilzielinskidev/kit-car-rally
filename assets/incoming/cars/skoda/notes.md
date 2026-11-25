# Skodek Felicity Kit

| Asset | Result |
| --- | --- |
| Body | 483 triangles |
| Wheel | 24 triangles per wheel, mirrored on the left |
| Assembled dimensions | 3.850 × 1.700 × 1.420 m (length × width × height) |
| Wheelbase | 2.450 m |
| Livery | 128 × 128, 21 opaque colours |
| Livery review image | 512 × 512, nearest-neighbour enlargement |
| Stickers | 128 × 128, 10 emblems, 9 opaque colours plus transparency |

## Livery atlas

Ranges are inclusive source pixel coordinates with the origin at the top left. The JSON UVs use the bottom-left origin. Both sides share one projection.

| X | Y | Mapped parts |
| --- | --- | --- |
| 0–105 | 0–45 | Side bodywork, door seams and roundel, side glass, handles, lamp wraps and sill trim |
| 107–126 | 1–22 | Outer wheel face, including sidewall, rim and hub |
| 109–125 | 25–43 | Solid colours for trim, mirrors, wheel wells, mudflaps and roof scoop |
| 108–126 | 44–45 | Tyre tread |
| 1–40 | 46–77 | Bonnet and front fender tops |
| 41–74 | 46–90 | Roof and roof shoulders |
| 76–126 | 46–65 | Windscreen, rubber gasket and wipers |
| 76–126 | 67–92 | Upper tailgate, rear glass, wiper and high brake light |
| 19–37 | 78–92 | Exhaust tip |
| 1–61 | 94–126 | Front fascia, headlamps, grille, bumper, recessed spot lamps and blank plate |
| 63–126 | 94–126 | Rear fascia, tail lamps, bumper, reflectors and blank plate |

## Preview and checks

The panels show front three-quarter, side, rear three-quarter and chase, in reading order. The chase camera is at `[0, 2.4, -6]` m relative to the axle midpoint and uses a 39° vertical field of view. The standalone rasterizer uses 240-pixel-tall panels, flat shading, snapped vertices, affine UVs, nearest-neighbour sampling and 15-bit vehicle colour with ordered dithering.

The body underside and the inboard wheel faces are open. The six mounts sit on the exported surfaces. JSON structure, winding, triangle budgets, bounds, UV ranges, PNG dimensions, palette counts and exact nearest-neighbour enlargement were checked. The textures and preview were inspected for markings. Visual verification used the standalone renderer.
