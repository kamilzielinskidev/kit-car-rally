# Codex brief: Golf model v3 from photo references

User request (2026-11-26): remake the Golf model and textures so the car looks like the real hot hatch, using web photos as reference, in PS1 low-poly style. Output to `assets/incoming/cars/golf-v3/`; Claude reviews, imports with `npm run cars` / `npm run models`, keeps v2 for rollback.

Run (from the project root):

```
mkdir -p assets/incoming/cars/golf-v3
codex exec -c model_reasoning_effort='"xhigh"' -c web_search='"live"' -c sandbox_workspace_write.network_access=true --sandbox workspace-write -C assets/incoming/cars/golf-v3 -o assets/incoming/cars/golf-v3/codex-last.md - < toolbox/codex-brief-golf-v3.md
```

## Brief

You are remaking the player car "Volksmobil Wolf GTi" for Kit Car Rally, a browser rally game with a late-1990s PlayStation 1 look (Sega Rally, V-Rally, early Colin McRae). Work only inside the current directory and write every deliverable here. You may read (never change) the previous version in `../golf/` (`golf.json`, `car_wolf_livery.png`, `car_wolf_stickers.png`, `golf_parts.json`, `car_wolf_parts.png`, `notes.md`, `preview.png`).

### The goal

The car must read instantly as a **1984–1991 Volkswagen Golf Mk2 GTI 3-door** at its most desirable: the late big-bumper 16V GTI, with a hint of the Group A rally cars. The previous model is a correct boxy hatch but generic. Make this one look like the real thing, the way the best PS1 racing games captured real cars with few polygons: proportions first, then the signature details carried by the texture.

1. **Collect references.** Use web search to find good photos of the Golf Mk2 GTI (16V, big bumpers) and Mk2 rally cars: front, rear, side, front three-quarter, rear three-quarter, and if you find them, blueprints or side elevations with dimensions. Download 6–12 of the most useful into `refs/` for your own comparison (they are reference only and will not ship), and list every source URL in `notes.md`.
2. **Proportions from the references:** length 3.98 m, width 1.68 m, height 1.40 m, wheelbase 2.45 m, short overhangs, upright windscreen, thick C-pillar, near-vertical tailgate, flat roof ending over the rear axle, tall glasshouse, slim pillars.
3. **Signature details** (geometry where it shapes the silhouette, texture for the rest): four round headlights (two big outer, two small inner) set in a slim black grille with a red pinstripe along the grille edges; black plastic bumpers with the integrated front lip spoiler and rear valance; black wheel arch extensions and side skirts; rubbing strips along the doors; the small black tailgate spoiler; red tail lights with the wide rear panel; door mirrors; teardrop- or "telephone dial"-style alloy wheels with dark tyres.

### Legal rule (must follow)

Lookalike only: no Volkswagen logo or roundel, no "GTI", "16V" or any other letters or digits, no real badges anywhere; number plate areas are blank; the rally door roundel is a plain white circle. The references are for shape and colour only and must not be traced or pasted into the textures.

### Render style

The game renders at 240 px tall with vertex snapping, affine textures, per-vertex lighting, nearest-neighbour filtering and 15-bit colour with dithering; the car is seen mostly from a chase camera 6 m behind and 2.4 m up, and on a garage turntable. Low-poly with clean silhouettes and bold, flat colours read best; put detail into the texture, not into tiny polygons.

### Deliverables

1. `golf.json`, the model, same format as `../golf/golf.json`:
   ```
   { "id": "golf", "body": { "positions": [...], "uvs": [...] }, "wheel": { "positions": [...], "uvs": [...] },
     "wheels": [[x,y,z] × 4], "mounts": { "exhaust", "roof", "rearWing", "frontBumper", "rearBumper", "bonnet" } }
   ```
   - Non-indexed triangle list, metres, 3 decimals. Axes: x to the car's right, y up, z forward (nose to +z). Ground at y = 0; midpoint between the axles at x = 0, z = 0. Counter-clockwise winding seen from outside; no inside faces; the underside can stay open.
   - `body` at most 600 triangles (everything but the wheels). `wheel`: one wheel centred at the origin, axle along x, radius 0.32 m, width 0.2 m, at most 32 triangles, outer face towards +x.
   - `wheels` in the order front-left, front-right, rear-left, rear-right, at z = ±1.225, centre height 0.32 m.
   - `mounts` on the body surface: exhaust tip, roof centre, top of the tailgate, front and rear bumper centres, bonnet centre.
   - UVs in 0..1, v = 0 at the bottom of the image.
2. `car_wolf_livery.png`: 128 × 128, at most 32 colours, no alpha, pixel art drawn to your UV layout (scripted drawing is fine; image generation only for ideas). Body bright red (about #D12419), black trim, white door roundel. Flat even lighting: panel lines yes, baked shadows no. Also `car_wolf_livery_x4.png` (×4 nearest-neighbour).
3. The three gearbox-upgrade liveries on the **new** UV layout: `car_wolf_livery_l1.png` (base plus two or three small emblem stickers from `../golf/car_wolf_stickers.png` on the sides), `car_wolf_livery_l3.png` (six to eight stickers on sides, bonnet and rear), `car_wolf_livery_l5.png` (a loud late-90s parody sponsor scheme: bold diagonal colour blocks and stripes, stickers everywhere; still no letters or digits). Same size and colour limits, plus `_x4.png` copies. Copy `../golf/car_wolf_stickers.png` here unchanged.
4. `golf_parts.json` with the roof light pod `unique1` (2 lamps), `unique2` (4 lamps), `unique3` (6 lamps on a wide bar, comically big), each anchored at the new `roof` mount (origin = that mount, same axes), at most 60 triangles each, lamps facing +z, UVs into `car_wolf_parts.png` (copy `../golf/car_wolf_parts.png` here and reuse it, or redraw it at 64 × 64, at most 16 colours). Make sure the pod sits on the new roof.
5. `preview.png`: the textured model from front three-quarter, side, rear three-quarter and the chase camera (6 m behind, 2.4 m up), flat-shaded, rendered with your own script (ImageMagick `magick` and Node.js are installed; Python has no imaging libraries). Also `compare.png`: your front three-quarter, side and rear three-quarter renders next to the closest matching reference photo for each.
6. `notes.md`: triangle counts, the UV layout (pixel bounds per region), the reference URLs, what you changed from v2 and why, anything you could not do.

Check before you finish: triangle budgets kept, every UV inside 0..1, JSON parses, all liveries exactly 128 × 128 with at most 32 colours, no text, letters, digits or logos in any image, wheel centres and wheelbase exact, and the side view's proportions match the references.
