# Kit Car Rally · Italy textures

The five textures were drawn directly on their native pixel grids. The foliage and plaster use local colour variation under even lighting. The window and door share the same worn ochre plaster and a combined 16-colour palette.

| Texture | Content | Native size | ×4 size | Opaque colours | RGBA values |
| --- | --- | --- | --- | ---: | ---: |
| `italy_tree_cypress.png` | Dark green cypress with a four-pixel brown trunk | 32 × 64 | 128 × 256 | 10 | 11 |
| `italy_tree_olive.png` | Gnarled grey-brown trunk and a silver-green crown with open gaps | 64 × 64 | 256 × 256 | 13 | 14 |
| `italy_bush.png` | Low, muted-green maquis with clustered foliage | 32 × 32 | 128 × 128 | 9 | 10 |
| `italy_house_front.png` | Ochre plaster, green louvred shutters, and a stone sill | 64 × 64 | 256 × 256 | 15 | 15 |
| `italy_house_door.png` | Matching plaster around an arched, dark wooden door | 64 × 64 | 256 × 256 | 13 | 13 |

## Verification

- Decoded the PNGs and checked their exact dimensions and colour counts. Every `_x4.png` repeats each source pixel as a 4 × 4 block, preserving its colour and alpha.
- The cypress, olive, and bush backgrounds contain 1,320, 2,452, and 557 fully transparent pixels respectively. The cards use alpha 0 and 255 exclusively, and each trunk or shrub base touches the bottom edge. The walls are fully opaque.
- Inspected each wall in a 3 × 1 horizontal repeat at ×4. Both joins in each repeat were visually seamless, and the outer columns of each source tile match pixel for pixel.
- Checked all five textures at native size and ×4. The artwork and contact sheet contain no text, letters, digits, logos, or signatures.
- `contact.png` is 1,168 × 304 with 49 colours, including the solid mid-grey background.

In-game lighting and fog remain untested.
