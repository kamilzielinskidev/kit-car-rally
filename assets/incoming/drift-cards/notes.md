# Kit Car Rally drift card illustrations (D158, D139)

I drew the 23 icons directly on the 64 × 64 grid with Node.js using hard-edged fills and strokes. I reused the first set’s palette, dark violet outline, and top-left lighting. The devil’s deals use jagged rust-red halos. Banker uses stacked gold, bright coin rims, and four glints to mark its epic rarity.

Each original is an indexed PNG with 8–18 palette entries, including one fully transparent entry. Highlights, sparks, and glass shards are drawn on the same grid as the main objects. The 4× review copies duplicate each pixel into a 4 × 4 block. The 6-column contact sheet shows the icons at 2× on `#777777`, in brief order from left to right and top to bottom.

## Palette

| Use | Opaque colors |
| --- | --- |
| Outlines, rubber, and violet shadows | `#181423` `#292338` `#393345` `#494457` `#625b6b` `#342747` `#52436e` `#7b628c` |
| Steel, stone, and highlights | `#46536b` `#647a92` `#96afbc` `#d5e4da` |
| Blue paint, glass, and green accents | `#26496a` `#3885aa` `#67c4cb` `#a4e3df` `#263944` `#386557` |
| Red paint and glow | `#553143` `#672b33` `#a5343c` `#d94b44` `#f57658` `#ffad79` |
| Copper, gold, and cream | `#8f4d39` `#cb763f` `#eba34b` `#ffcb68` `#ffe18b` `#fff3cd` |

## Review

I decoded all 47 PNGs with ImageMagick and verified the filenames, dimensions, palette counts, 0/255 alpha, and clear borders. I compared the 4× copies and the 2× sheet pixel for pixel with the originals. I compared the new set with the first batch and visually checked the sprites for stray marks, text, and branding on grey and on the navy and dark-red card backgrounds.

The batch is ready for Claude’s review and import. In-game rendering remains to be checked after import.

## Redo

I redrew `speed-demon` as a red rocket with speed streaks and smoke, `cam-kick` as a four-lobe steel camshaft with a yellow bolt, and `no-safety-net` as a car on a tightrope above a torn net. I drew all three on the original 64 × 64 grid using the existing palette. The 4× copies and the 2× contact sheet were rebuilt and checked pixel for pixel.
