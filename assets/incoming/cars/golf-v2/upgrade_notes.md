# Wolf upgrade assets

## Gearbox liveries

The three opaque RGB liveries use the original 128 × 128 atlas layout in [notes.md](notes.md). Each has a 512 × 512 nearest-neighbour copy. The shared side UV mirrors decals onto both sides of the car.

| Level | Colours | Changes |
| --- | ---: | --- |
| L1 | 19 | Two small side emblems on the base livery |
| L3 | 21 | Seven placements across the side atlas, bonnet and rear glass |
| L5 | 22 | Diagonal teal, navy, cream and gold over the base red, with thirteen placements across the side atlas, bonnet, roof and rear glass |

## Roof light pods

`golf_parts.json` uses the local axes of `golf.json`. Translate each mesh by `mounts.roof` at `(0, 1.400, −0.397)` metres. The mounting foot seats 9 mm below that point, and the pale yellow lenses face `+z` in chamfered twin-lamp housings.

| Mesh | Lamps | Triangles | Overall width |
| --- | ---: | ---: | ---: |
| `unique1` | 2 | 26 | 0.526 m |
| `unique2` | 4 | 40 | 1.110 m |
| `unique3` | 6 | 54 | 1.842 m |

`car_wolf_parts.png` is an opaque 64 × 64 RGB atlas with 13 colours. Pixel bounds are inclusive and start at the upper left. Mesh UVs use `v = 0` at the bottom.

| Region | Pixel bounds |
| --- | --- |
| Twin-lamp face with pale yellow lenses and chrome bezels | `(2, 2)`–`(61, 29)` |
| Black housing sides and top | `(2, 34)`–`(29, 46)` |
| Vented rear housing | `(34, 34)`–`(61, 46)` |
| Chrome rail | `(2, 50)`–`(29, 61)` |
| Black mounting bar | `(34, 50)`–`(61, 61)` |

## Preview and checks

`preview.png` shows the three levels from the front and rear in left-to-right order. The right column shows the three pods in top-to-bottom order. Below the renders are the three livery atlases and the parts atlas at exact 4× scale on mid-grey. The Node.js rasterizer uses flat face lighting, snapped vertices, affine UV interpolation, nearest-neighbour sampling and dithered 15-bit colour.

ImageMagick and Node.js checks verified PNG dimensions, RGB opacity, palette limits, pixel-exact enlargements and changes within the original atlas regions. Mesh checks verified JSON parsing, triangle budgets, nondegenerate faces and UVs, outward winding, UV bounds, forward lens coverage and contact with the original roof. The textures and preview were visually checked for writing, real flags, badges and logos. Game runtime rendering was untested.
