# Civic asset notes

`civic.json` has **470 body triangles** and **24 triangles per wheel**. The assembled car is **4.07 × 1.69 × 1.35 m** (length, width, height), with a **2.45 m** wheelbase. The body underside and the inboard wheel faces are open. The wheel has an eight-sided tread and a textured outer rim.

## Livery UV layout

These are inclusive pixel coordinates in the 128 × 128 atlas, measured from the upper-left corner. The JSON UVs use the lower-left origin and map pixel centers with a half-texel offset.

| Pixel x | Pixel y | Surface |
| --- | --- | --- |
| 0–127 | 0–44 | Both body sides, including the white stripe, plain door roundel, panel seams, sill trim and lamp wraps |
| 0–63 | 46–70 | Nose, headlamps, grille, bumper and blank front plate recess |
| 64–127 | 46–70 | Rear fascia, taillamps, bumper and blank rear plate |
| 0–49 | 72–95 | Bonnet and front fender tops |
| 51–95 | 72–95 | Roof |
| 97–127 | 72–95 | Tailgate panel below the rear glass |
| 0–46 | 97–116 | Side windows, pillars and painted window surrounds |
| 48–74 | 97–113 | Windshield and its seal |
| 76–100 | 97–113 | Sloping rear glass and its seal |
| 102–127 | 97–122 | Tyre sidewall and five-spoke rim |
| 0–46 | 117–127 | Tyre tread |
| 48–90 | 116–122 | Solid paint and trim swatches for the spoiler, mirrors, arches and exhaust |

The livery uses 22 opaque colors. The separate sticker sheet holds nine abstract emblems on a 3 × 3 grid and uses eight opaque colors plus transparency.

## Preview and verification

`preview.png` shows the front three-quarter, side, rear three-quarter and chase views in reading order. Each view renders at 240 pixels tall with snapped vertices, affine nearest-neighbour sampling, flat triangle lighting and 15-bit dithering on the car. The chase camera is at `(0, 2.4, -6)` metres.

Run `node build-civic.mjs` with ImageMagick on `PATH` to regenerate the model and PNGs. The script checks the triangle budgets, UV range, body dimensions, mount positions, palette limits and JSON round trip. The exported assets were checked in the standalone preview. In-game loading was outside this asset pass.
