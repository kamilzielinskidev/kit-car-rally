# ae86

The body uses 450 triangles out of 500. The reusable wheel uses 22 triangles out of 24. The body measures 4.20 × 1.63 × 1.34 m (length × width × height). The four wheels have a 2.45 m wheelbase, a 0.32 m radius and a 0.20 m width. The body underside and the inboard wheel faces are open.

## Livery UV layout

The coordinates are inclusive pixel bounds on the 128 × 128 PNG, measured from the top-left. Model UVs use the bottom-left origin and sample texel centres. The left and right sides share the same art.

| Part | X pixels | Y pixels | Artwork |
| --- | --- | --- | --- |
| Side panels and side glass | 1–126 | 1–40 | Yellow sides, dark side windows, door seams, white roundels, black lower band, sill trim and corner markers |
| Bonnet | 1–49 | 42–81 | Closed pop-up lamp outlines, cowl seam and a solid yellow sample for the fender ledges |
| Roof | 51–89 | 42–70 | Yellow roof and seam |
| Windscreen | 91–126 | 42–60 | Dark tint, rubber seal and wipers |
| Tailgate | 90–126 | 62–99 | Dark hatch glass, rear wiper and panel seam |
| Front fascia | 1–49 | 83–102 | Grille, marker lenses, bumper and blank plate recess |
| Rear fascia | 1–49 | 104–126 | Tail lamps, bumper and blank plate recess |
| Wheel face | 51–76 | 72–97 | Alloy rim, hub and tyre sidewall |
| Tyre tread | 51–79 | 99–109 | Rubber tread and shoulder bands |
| Exhaust and mirrors | 82–89 | 101–109 | Solid alloy, black and dark grey samples |

## Checks

- The JSON parses. All positions use millimetre precision, all UVs fall within 0–1, and the shared edges have consistent winding. All six mounts land on the body within vertex rounding.
- The 128 × 128 livery has 16 opaque colours and no alpha channel. The 512 × 512 review copy is an exact nearest-neighbour enlargement.
- The 128 × 128 sticker sheet has nine abstract emblems in a 3 × 3 arrangement. Its palette contains nine opaque colours and transparency.
- Top-left to bottom-right, the preview shows front three-quarter, side, rear three-quarter and chase. Each panel was rendered at 400 × 240 and enlarged 2×. The chase camera is 6 m behind the axle midpoint and 2.4 m above the ground.
- The PNGs were inspected for lettering, numbers and logos. The plates and roundels are blank.

Run `node build.mjs` from this directory to regenerate the JSON, texture sheets and preview using Node.js and ImageMagick. Verification used the standalone renderer. The asset has yet to be tested in the game.
