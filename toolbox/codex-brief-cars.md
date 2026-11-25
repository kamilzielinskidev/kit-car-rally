# Codex brief: car models and car textures (batch 1)

Sent to `codex exec` once per car (D3, D42, D78): the Shared section plus that car's section. Output goes to `assets/incoming/cars/<id>/`; Claude reviews, reduces and integrates.

Run (from the project root, one per car, in parallel):

```
awk -v car=<id> '/^## Shared/{p=1} /^## Car: /{p=($3==car)} p' toolbox/codex-brief-cars.md > /tmp/<id>.md
codex exec --sandbox workspace-write -C assets/incoming/cars/<id> -o assets/incoming/cars/<id>/codex-last.md - < /tmp/<id>.md
```

## Shared

You are making one car for Kit Car Rally, a browser rally game with a late-1990s PlayStation 1 look (Sega Rally, V-Rally, early Colin McRae). Work only inside the current directory; write every deliverable here.

The game renders at 240 px tall with vertex snapping, affine (wobbly) textures, per-vertex lighting, nearest-neighbour texture filtering and 15-bit colour with dithering. Low-poly, clean silhouettes and bold flat colours read best. The car is seen mostly from a chase camera 6 m behind and 2.4 m up.

Legal rule: the car is a lookalike only. No badges, brand logos, real names or readable text anywhere (letters and digits included). Number plate areas are blank; the rally door roundel is a plain white circle.

### Deliverables

1. `<id>.json`, the model:

```
{
  "id": "<id>",
  "body":  { "positions": [x, y, z, ...], "uvs": [u, v, ...] },
  "wheel": { "positions": [...], "uvs": [...] },
  "wheels": [[x, y, z], [x, y, z], [x, y, z], [x, y, z]],
  "mounts": { "exhaust": [x, y, z], "roof": [x, y, z], "rearWing": [x, y, z], "frontBumper": [x, y, z], "rearBumper": [x, y, z], "bonnet": [x, y, z] }
}
```

- Non-indexed triangle list (3 vertices per triangle, 9 position numbers), metres, rounded to 3 decimals.
- Axes: x to the car's right, y up, z forward (the nose points to +z). Ground at y = 0. The point midway between the front and rear axles is x = 0, z = 0.
- Winding: counter-clockwise seen from outside (three.js front faces). No inside faces, no faces that are never seen (the underside can stay open).
- `body`: everything except the wheels, at most 500 triangles. Windows, lights, grille and bumpers are part of the body and coloured by the livery texture.
- `wheel`: one wheel centred at the origin, axle along x, radius 0.32 m, width 0.2 m, at most 24 triangles; its outer face points to +x (the game mirrors it for the left side). UVs into the same livery texture.
- `wheels`: the four wheel centres, in the order front-left, front-right, rear-left, rear-right. Wheelbase 2.45 m (z = ±1.225), wheel centre height 0.32 m.
- `mounts`: where later upgrade parts attach (exhaust tip, roof centre, top of the tailgate, front and rear bumper centres, bonnet centre), on the body surface.
- UVs in 0..1 with v = 0 at the bottom of the image, all pointing into the livery texture.

2. `car_<name>_livery.png`: the texture for the whole car (body and wheel), authored as pixel art on an exact 128 × 128 grid, at most 32 colours, no alpha, matching the UVs exactly. Layout regions for sides, roof, bonnet, tailgate, front, rear, glass (dark tinted, no reflections drawn), lights, grille, bumpers and trim, tyre and rim. Flat even lighting: no baked shadows or highlights beyond simple panel lines. Draw it to the layout yourself (scripted drawing is fine); image generation may help with ideas, but the final file must line up with the UVs. Also save `car_<name>_livery_x4.png`, the same image scaled ×4 with nearest-neighbour, for review.

3. `car_<name>_stickers.png`: a 128 × 128 sheet of 8–12 parody rally sponsor stickers on a transparent background, at most 16 colours, for later upgrade levels. Abstract emblems only (stars, flames, stripes, chequers, lightning bolts, roundels, wings, arrows): no letters, digits or real brand shapes.

4. `preview.png`: the textured model seen from front three-quarter, side, rear three-quarter and the chase camera (6 m behind, 2.4 m up), flat-shaded, 4 panels. Render it with your own script; ImageMagick (`magick`) and Node.js are installed, Python has no imaging libraries.

5. `notes.md`: triangle counts, the UV layout (which region of the texture is which part), anything you could not do.

Check before you finish: triangle counts within budget, every UV inside 0..1, the JSON parses, the livery is exactly 128 × 128 with at most 32 colours, the stickers 128 × 128 with at most 16 colours, and no text in any image.

## Car: golf

- `<id>` = `golf`, `<name>` = `wolf`. In game: Volksmobil Wolf GTi, the all-rounder, toughest car.
- Lookalike of a 1984–1991 VW Golf Mk2 GTI 3-door: boxy hatch with a near-vertical tailgate and thick C-pillar, two round headlights on each side of a thin grille with a red pinstripe, black plastic bumpers and arch lips.
- It must read as a compact 3-door hatchback, not an estate: two side windows only (a long door window and a small rear quarter window ending in a wide, solid C-pillar), short rear overhang (rear bumper about 0.65 m behind the rear axle), the roof ends right above the rear axle line and drops straight into an almost vertical tailgate. Bonnet short and slightly sloping, windscreen fairly upright. A first attempt (kept in `../golf-v1/`) came out as a long-roof estate with three side windows; avoid that.
- Size: length 3.98 m, width 1.68 m, height 1.40 m.
- Colours: bright red body (about #D12419), black trim, white door roundel.

## Car: civic

- `<id>` = `civic`, `<name>` = `civil`. In game: Hondo Civil VTi, light and fast, fragile.
- Lookalike of a 1992–1995 Honda Civic EG 3-door hatch: low wedge, short rounded nose with slim wide headlights, long sloping rear glass, small spoiler lip on top of the tailgate.
- Size: length 4.07 m, width 1.69 m, height 1.35 m.
- Colours: blue body (about #2650CC), white lower stripe, black trim, white door roundel.

## Car: ae86

- `<id>` = `ae86`, `<name>` = `kurolla`. In game: Toyama Kurolla 86, rear-wheel drive, the hardest car.
- Lookalike of a 1983–1987 Toyota AE86 Sprinter Trueno 3-door hatch: sharp wedge nose with closed pop-up headlights, long bonnet, angular body, black lower trim band, large hatch glass.
- Size: length 4.20 m, width 1.63 m, height 1.34 m.
- Colours: yellow body (about #EAC21A), black lower band, white door roundel.

## Car: skoda

- `<id>` = `skoda`, `<name>` = `felicity`. In game: Skodek Felicity Kit, the grippy budget car.
- Lookalike of a 1995–2001 Škoda Felicia Kit Car: tall, upright 5-door-style hatch with wide flared kit-car arches, big front bumper with two round spot-lamp recesses, roof air scoop.
- Size: length 3.85 m, width 1.70 m, height 1.42 m.
- Colours: green body (about #1E9A47) with white bonnet and roof, black trim, white door roundel.
