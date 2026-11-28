# Codex brief: drift card illustrations, redo of 3 (D158, D139)

Review of the first run of `toolbox/codex-brief-drift-cards.md` kept 20 of 23 pictures. Three are
redrawn: `speed-demon` looked like the existing `redline` card (both speedometers), `cam-kick` read as a
coil spring, `no-safety-net` did not read at all. Approved by the user (D42).

Run (from the project root):

```
codex exec -c model_reasoning_effort='"xhigh"' --sandbox workspace-write -C assets/incoming/drift-cards -o assets/incoming/drift-cards/codex-last.md - < toolbox/codex-brief-drift-cards-redo.md
```

## Brief

You made the drift card illustrations in this directory for Kit Car Rally (late-1990s PS1-look drift
game). Three of them need redrawing. Same rules as before: 64 × 64 px, at most 24 colours, 1-bit alpha
(every pixel fully opaque or fully transparent), nothing touching the frame edge, no text, letters,
digits, logos, flags or badges. Match the other 20 pictures here and the palette in `notes.md`: one bold
object, big and centred, about 80% of the frame, chunky dark outline, 2–3 tone flat shading lit from the
top left. Each card is 110–180 px wide on screen, so the picture must say what the card does at a glance.

Replace only these files: `speed-demon.png`, `cam-kick.png`, `no-safety-net.png` and their `_x4.png`
copies (×4 nearest-neighbour). Do not change the other 20 pictures. Then rebuild `preview.png` with all
23 as before (×2 on #777, same order, no text) and add a short "Redo" section to `notes.md`.

The three (id: card effect, what to show):

- `speed-demon` (more points for drifting fast; card sits on navy #232b40): a small red rocket flying
  to the right with long bold speed streaks and a puff of smoke behind it. Not a speedometer, gauge or
  dial (another card already is one). No devil horns (those mark the devil's deals).
- `cam-kick` (bigger points boost at high speed; navy #232b40): an engine camshaft: one straight steel
  rod lying diagonally across the frame with four egg-shaped lobes along it and a small toothed gear on
  one end, and a yellow lightning bolt beside it. No coils, no springs: it must not look like suspension.
- `no-safety-net` (more points, weaker drift assist; devil's deal on dark red #2b0d0d): a thin rope
  stretched across the frame between two short posts, a small car seen from the side balancing on the
  middle of the rope, and below it a sagging net torn open with a big hole. Red glow and a jagged
  rust-red halo like the other devil's deals; tiny devil horns on the car are welcome.

Check before you finish: the three files are 64 × 64, ≤ 24 colours, alpha only 0 or 255, nothing
touching the frame edge, no text, the other 20 unchanged, and the three sit in one family with the rest
on the contact sheet.
