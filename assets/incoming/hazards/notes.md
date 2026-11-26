# Kit Car Rally hazards

`hazards.json` contains 13 non-indexed meshes. Animals face +z and share their bodies and UVs between poses. Opposite front and hind legs swing together and swap on the next pose. The teal scooter has a rider in a light shirt and open-face helmet. The trunk has a 0.30 m main radius and three cut branch stubs. The hay bale has a 0.70 m radius, ten facets and a rolled straw pattern on its ends. Both props have their main axis along x.

| Mesh | Length × height (m) | Triangles per mesh | Budget |
| --- | ---: | ---: | ---: |
| `boarA`, `boarB` | 1.4 × 0.9 | 110 | 120 |
| `mooseA`, `mooseB` | 2.8 × 2.1 | 119 | 120 |
| `goatA`, `goatB` | 1.2 × 0.9 | 113 | 120 |
| `dogA`, `dogB` | 0.9 × 0.6 | 114 | 120 |
| `cowA`, `cowB` | 2.3 × 1.5 | 120 | 120 |
| `vespa` | 1.8 × 1.6 | 120 | 120 |
| `log` | 5.0 × 0.8 | 74 | 80 |
| `hay` | 1.2 × 1.4 | 36 | 40 |

## Atlas layout

`hazards.png` is a 128 × 128 opaque RGB atlas with 32 colours. `hazards_x4.png` is its exact nearest-neighbour enlargement to 512 × 512. The bounds below are inclusive and measured in pixels from the top left. Mesh UVs use the bottom-left origin and sample texel centres.

| X | Y | Artwork |
| ---: | ---: | --- |
| 0–119 | 0–23 | Coats in five 24 × 24 tiles. From left to right, boar, moose, goat, dog, cow. |
| 0–119 | 24–43 | Heads in the same animal order, in five 24 × 20 tiles. |
| 0–59 | 44–55 | Legs and hooves in the same animal order, in five 12 × 12 tiles. |
| 64–127 | 44–51 | Thirty-two 4 × 4 solid swatches for horns, hooves, bell and other small faces. |
| 0–31 | 56–79 | Scooter coachwork and rear lamp. |
| 32–51 | 56–79 | Scooter front shield and headlamp. |
| 52–75 | 56–79 | Wheel sidewall, rim and hub. |
| 76–95 | 56–75 | Rider face and helmet opening. |
| 96–119 | 56–75 | Helmet profile. |
| 76–95 | 78–87 | Sleeves, forearms and grips. |
| 0–41 | 88–123 | Trunk and branch bark. |
| 42–65 | 88–119 | Trunk and branch end grain. |
| 66–101 | 88–123 | Straw wrap and twine. |
| 102–127 | 88–123 | Rolled end of the hay bale. |

## Preview and checks

The 1280 × 672 flat-shaded preview uses nearest-neighbour texture sampling. Rows one and two show poses A and B, with boar, moose, goat, dog and cow from left to right. The bottom row shows the scooter, log and hay bale. Each cell frames its mesh individually and uses the same scale across an animal’s two poses.

- Parsed the exported JSON and checked all mesh names, dimensions, triangle counts, coordinate precision, y = 0 ground contact, centred horizontal bounds, UV range, and absence of duplicate or degenerate triangles. Checked opposing traversal on shared edges and verified that only leg positions change between walk poses.
- Checked PNG dimensions, opacity, palette counts and the pixel-for-pixel ×4 enlargement. Inspected the atlas and preview for text, digits, logos, flags and badges.
- Checked a standalone perspective approximation at 10 m and 80 m with the game’s 62° vertical field of view, a 240 px viewport height and a camera 2.4 m above ground. At 80 m, the snapped silhouettes covered 2–17 pixels per mesh in the sampled views. In-game lighting, fog, vertex snapping and road placement remain unverified.

Run `node build-hazards.mjs` with Node.js and ImageMagick to regenerate the mesh JSON and PNGs.
