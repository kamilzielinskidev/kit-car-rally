# Civic upgrade assets

The three 128 × 128 RGB liveries use the [stock atlas layout](../notes.md). The ×4 copies are 512 × 512, with each source pixel copied to a 4 × 4 block. Both sides of the stock car share one UV island, so each side placement appears on both flanks.

| Gearbox tier | Artwork | Colours |
| --- | --- | ---: |
| L1 | Two small stickers flanking the stock door roundel | 27 |
| L3 | Seven sticker placements across the side island, bonnet and rear fascia | 30 |
| L5 | Teal, yellow and ivory diagonals over cobalt, with a coral pinstripe and lightning stickers repeated on the door, bonnet and tail | 30 |

The three meshes in `civic_parts.json` use the axes of the stock car and the `rearWing` mount at `(0, 1.329, -1.241)` metres as their local origin. The lip and pylon feet fit over the stock spoiler. The pylons are open at their concealed contacts.

| Mesh | Shape | Triangles | Span | Highest point fitted |
| --- | --- | ---: | ---: | ---: |
| `unique1` | Raised lip | 12 | 1.100 m | 1.421 m |
| `unique2` | Swept blade on twin pylons | 28 | 1.322 m | 1.647 m |
| `unique3` | Full-width blade with tall pylons and endplates | 48 | 1.690 m | 1.850 m |

The `unique3` endplates peak 0.500 m above the 1.350 m stock roof. The blade ends sit inside the endplates.

## Wing atlas

`car_civil_parts.png` is an opaque 64 × 64 RGB atlas with seven colours. Coordinates are inclusive and start at the image's upper left. The exported UVs sample pixel centres with `v = 0` at the bottom.

| Pixel x | Pixel y | Surface |
| --- | --- | --- |
| 0–63 | 0–19 | Body-blue blade top and painted edge highlights |
| 0–63 | 22–33 | Carbon-grey blade underside |
| 0–30 | 36–43 | Blue leading edge |
| 33–63 | 36–43 | Black trailing edge and pylon edges |
| 0–25 | 46–63 | Blade tips and endplates |
| 28–63 | 46–63 | Carbon-grey pylon sides |

## Preview and checks

`preview.png` shows the three liveries and wings fitted to the car in the top row, the ×4 livery atlases on mid-grey in the middle, and the isolated wings and ×4 wing atlas in the bottom row. Each row reads from smallest to largest upgrade. The software render uses snapped vertices, flat triangle lighting, affine nearest-neighbour sampling and 15-bit dithering.

Run `node build-civic-upgrades.mjs` from the Civic directory with ImageMagick on `PATH`. Checks cover JSON round-trip, finite positions rounded to millimetres, triangle budgets, outward winding, UV bounds, wing span, roof clearance, RGB image dimensions and palette budgets, and pixel-exact ×4 scaling. The pylon feet were checked against the stock spoiler mesh. The preview and atlas artwork were inspected for legibility, fit, and the absence of text or real-world marks. The stock model, livery, stickers and UV notes were verified byte-for-byte. In-game loading is unverified.
