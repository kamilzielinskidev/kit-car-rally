# Felicity Kit upgrades

## Gearbox liveries

| File | Size | Colours | Artwork |
| --- | --- | ---: | --- |
| `car_felicity_livery_l1.png` | 128 × 128 | 25 | Two atlas placements yield a small lightning decal on each side and a sun on the bonnet. |
| `car_felicity_livery_l3.png` | 128 × 128 | 29 | Six atlas placements yield eight decals across the sides, bonnet and tailgate. |
| `car_felicity_livery_l5.png` | 128 × 128 | 31 | Plum, coral and mint diagonal blocks over the original green, with abstract decals on the sides, bonnet, roof and tailgate. |

The upgrades use the base car's UV layout and the emblems from `car_felicity_stickers.png`. Both sides sample the same panel. Each livery is opaque and has a 512 × 512 nearest-neighbour copy with the `_x4.png` suffix.

## Village workshop rack

| Mesh in `skoda_parts.json` | Triangles | Height above mount | Load |
| --- | ---: | ---: | --- |
| `unique1` | 20 | 0.252 m | Steel rack and a canvas bag with two straps |
| `unique2` | 46 | 0.365 m | Canvas bag, spare tyre and two jerrycans with separate handles |
| `unique3` | 70 | 0.600 m | The second load plus a slatted crate, a folded camp chair and a strapped mattress roll |

The meshes use the same axes as the car. Translate their local origin to the `roof` mount at `[0, 1.372, -0.705]` m. The rack is 1.014 m wide and 1.008 m long. Its lower rim seats into the roof behind the scoop.

### Rack atlas

`car_felicity_parts.png` is 64 × 64 with 16 opaque colours. The table uses inclusive image coordinates from the top left. Mesh UVs use a bottom-left origin.

| Material | X | Y |
| --- | --- | --- |
| Rack deck | 0–15 | 0–15 |
| Rack rim | 16–31 | 0–7 |
| Spare tread | 16–31 | 8–15 |
| Spare face | 32–47 | 0–15 |
| Bag top and straps | 48–63 | 0–15 |
| Bag sides and ends | 0–23 | 16–27 |
| Jerrycan side pair and ends | 24–55 | 16–31 |
| Jerrycan tops | 0–15 | 28–39 |
| Crate planks | 16–31 | 32–47 |
| Chair canvas and struts | 48–63 | 32–51 |
| Mattress spiral ends | 0–15 | 40–55 |
| Mattress fabric and straps | 16–39 | 48–63 |

## Preview and checks

The first three columns of `preview.png` show the upgrades in ascending order, with front and rear three-quarter views over the 4× livery contact sheet. The right column shows the three racks on their own and the 4× rack atlas. The standalone renderer applies flat lighting, snapped vertices, affine UV interpolation, nearest-neighbour sampling and dithered 15-bit colour.

Checked JSON parsing, finite coordinates rounded to three decimals, nondegenerate triangles, outward winding, UV ranges, rack height and roof fit. Checked PNG dimensions, opacity, colour counts and exact pixel replication in the 4× copies. Inspected the textures and rendered views for legibility and prohibited markings.

Run `node build-skoda-upgrades.mjs` with ImageMagick to regenerate the previews, meshes and atlases. Visual verification used the standalone renderer. The base car mesh, livery, sticker sheet and original `notes.md` were preserved.
