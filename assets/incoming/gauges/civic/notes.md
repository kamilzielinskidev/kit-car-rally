# Hondo Civil VTi cluster

## Reference photos

The four photos in `refs/` are for reference only. The German and Italian unit photos drove the markings and layout. The French in-car photo shows the installed hood.

- `germany-eg6-front.jpg` shows a complete metric cluster removed from an EG6 VTi, according to the German seller. [Kleinanzeigen listing](https://www.kleinanzeigen.de/s-anzeige/tacho-honda-civic-eg6-eg9/3551141920-223-9389) · [Photo](https://img.kleinanzeigen.de/api/v1/prod-ads/images/3a/3a9080d3-bb7f-4177-84dd-d27efa6fc893?rule=%24_59.AUTO)
- `germany-eg6-detail.jpg` shows the same unit's speedometer, odometer and trip window close up. [Photo](https://img.kleinanzeigen.de/api/v1/prod-ads/images/42/4260fbe0-0e44-467a-bc84-6adfd792f355?rule=%24_59.AUTO)
- `italy-eg6-front.jpg` shows a second metric unit, advertised as original to a 1995 Civic VTi in Italy. [Subito listing](https://www.subito.it/accessori-auto/honda-civic-eg6-cluster-contachilometri-vicenza-660242040.htm) · [Photo](https://images.sbito.it/api/v1/sbt-ads-images-pro/images/96/96983919-4a9f-45bf-96a7-81c7b77c6328?rule=motor-gallery-desktop-2x-auto)
- `france-eg6-interior.jpg` shows a French-market VTi EG6 cockpit with the cluster installed. [L’Automobile Sportive](https://www.automobile-sportive.com/guide/honda/civicvtieg6.php) · [Photo](https://www.automobile-sportive.com/guide/honda/civicvtieg6/honda-civic-vti-eg6-interieur.jpg)

The supplied coupe photo is a body and market comparison. The supplied cluster threads discuss swapped or regional dials, and the second thread has conflicting 220 and 240 km/h claims on page two. [Wikimedia coupe photo](https://commons.wikimedia.org/wiki/File:1994_Honda_Civic_coupe_interior.jpg) · [Custom cluster thread](https://honda-tech.com/forums/honda-civic-del-sol-1992-2000-1/my-92-95-civic-eg-ej-one-off-speedo-gauge-cluster-tell-me-what-you-think-2535493/) · [140 mph thread](https://honda-tech.com/forums/honda-civic-del-sol-1992-2000-1/eg-cluster-w-140mph-speedo-1344709/) · [Page two](https://honda-tech.com/forums/honda-civic-del-sol-1992-2000-1/eg-cluster-w-140mph-speedo-1344709/page2/)

## What the photos show

- The matte black tachometer sits left of the larger central speedometer. Fuel is left of coolant inside the shared right-hand pod. The housing has a shallow arched roof, sloping shoulders and a flat bottom. The dials have white print and white needles.
- The metric speedometer is labelled 0 through **220 km/h** in 20 km/h steps. Both photographed units show 220, so the asset uses that endpoint in place of the brief's 240. The main odometer is above the speedometer pivot and the trip counter is below it. Both use mechanical rollers.
- The tachometer is numbered 0 to 9 in thousands of rpm, with a red band beginning at **8,000 rpm**. The fuel gauge has a warm reserve mark at the low end and the coolant gauge has a warm mark at the hot end. Swiss type approval identifies the European engine as the B16A2. The photographed red band supplies the HUD redline, and the engine's fuel-cut speed was unverified. [Swiss EG6 type approval](https://opendata.astra.admin.ch/ivzod/2000-Typengenehmigungen_TG_TARGA/2310-pdf-Drucke_TG_1985-1995/2313-franzoesisch/1H5054_F.pdf)

## Pixel-art decisions

- Compressed the depth of the lower fascia and used a stepped outline with flat bevels for the housing. Omitted the transparent lens, reflections, mounting tabs, screws and dashboard surround. Retained the trip reset as a small dot.
- Kept all labelled increments and used one short intermediate tick between them. The main dials are 53 px across for rpm and 59 px across for speed. Both scales start at the photographed leftward rest direction and use a linear approximation of the photographed sweep. A few label positions are nudged for space. The warm red band and its division are simplified to solid pixels.
- Kept the auxiliary gauges as inward-facing arcs and set fuel to three-quarters and coolant to midpoint. Substituted coloured end ticks, short dashes and dim blocks for lettering, symbols and warning lamps. The art uses only the specified digit glyphs for text.
- Enlarged the upper odometer opening to a 21 × 7 px inner window for the game's pale green readout. The lower trip counter remains visible as empty roller slots. The face retains the main pivot caps and stop pins. The two large needles are supplied by the game.

## Verification

| File | Size | RGBA colours |
| --- | --- | --- |
| `gauge_civic.png` | 160 × 64 | 18, including transparency |
| `gauge_civic_x4.png` | 640 × 256 | 18, including transparency |
| `check_civic.png` | 1304 × 536 | 20, including transparency |

- Decoded all three PNGs and verified that alpha is exclusively 0 or 255. Every enlarged pixel is an exact 4 × 4 block. The unscaled face contains no speedometer or tachometer needle. The four PNG panels were visually checked for letters, logos and brand marks, and none are present on the face or check sheet.
- The needle check uses the JSON and two Bresenham strokes per needle. In reading order its panels show **0 / 0**, **100 / 3,000**, **120 / 5,000** (the upper middle labels), and **220 / 8,000** (last speed label and tach redline). Across the eight drawn needles, the worst sideways error from the projected primary tip to its tick is **0.78 px** at native size. The generator checks all 42 scale marks, including 9,000 rpm, with a worst error of **0.89 px**. The nominal tip-to-tick gap is 2 px.
- The `3 127` readout is 19 × 5 px, with a one-pixel margin on every side of the 21 × 7 window. Its rendered pixels match the requested font in all four panels. The window is empty on the face.
- Rebuild with `node draw_civic.mjs` using ImageMagick. Verification was against the exported art and needle check. Live in-race rendering was outside this asset check.
