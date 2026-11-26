# Kit Car Rally upgrade parts

`parts.json` contains nine non-indexed meshes in metres. Each uses its specified mount as the local origin. The table follows the tile order in `preview.png`, reading left to right and top to bottom. The preview was rasterized from the exported meshes and atlas with flat lighting, backface culling, and nearest-neighbour sampling.

| Part | Triangles | Budget | Geometry |
| --- | ---: | ---: | --- |
| `exhaust1` | 16 | 16 | Single six-sided steel pipe with a textured opening |
| `exhaust3` | 26 | 28 | Two five-sided steel pipes with textured openings |
| `exhaust5` | 30 | 32 | Flared cannon with a recessed, soot-black interior |
| `bashbar1` | 36 | 36 | Bent steel tube with two brackets that seat into the bumper |
| `cage3` | 48 | 48 | Two roof hoops and two rails. The feet extend 0.063 m below the anchor plane to meet the sloping roof |
| `armour5` | 90 | 90 | Two roof boards, two hanging side boards, and a spare wheel held by two orange straps |
| `flare3` | 14 | 14 | Seven-facet rubber arch. The game mirrors it for the left side |
| `flap3` | 8 | 8 | Two-sided rubber sheet leaning back at the bottom. Its 0.36 m width runs from x = −0.18 to +0.18 m |
| `flap5` | 12 | 12 | Two-sided rubber sheet with a heel at y = −0.32 m and 0.20 m of trailing rubber |

## Atlas

`parts.png` is a 64 × 64 opaque PNG with 16 colours. `parts_x4.png` is its exact 256 × 256 nearest-neighbour enlargement. The grid below uses image coordinates from the top left. Mesh UVs use v = 0 at the bottom and sample within each tile’s texel centers.

| Pixel y | x 0–15 | x 16–31 | x 32–47 | x 48–63 |
| --- | --- | --- | --- | --- |
| 0–15 | Polished pipe steel | Dark tube steel | Single-pipe lip and soot | Twin-pipe lip and soot |
| 16–31 | Plywood grain | Plywood grain (continued) | Orange webbing | Plywood edge layers |
| 32–47 | Spare rim and sidewall | Tyre tread | Arch rubber and fasteners | Short flap and mud |
| 48–63 | Cannon lip and soot | Long flap and mud | Dragged rubber and mud | Strap and ratchet buckle |

## Checks

- Parsed the exported JSON and checked all triangle counts, matching UV counts, three-decimal position precision, UV bounds, nondegenerate geometry and UV triangles, and consistent shared-edge winding.
- Checked the main extents against the brief, including the exhaust lengths, bar height and width, panel span, flare depth, and flap drag length.
- Sampled the Golf reference mesh at the mounts. The bashbar brackets and cage feet seat into the body, the side boards and arch clear the body and tyre respectively, and the long flap reaches ground height at the reference wheel centre.
- Decoded both atlas PNGs to verify dimensions, palette size, full opacity, and exact 4 × 4 pixel replication. Inspected all three images for readable silhouettes and stray text, logos, or markings.
- Fit checks used the Golf geometry. In-game fit and suspension travel across all four cars remain unverified.
