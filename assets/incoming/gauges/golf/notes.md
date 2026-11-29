# Golf instrument cluster

## Photo references

The five photos in `refs/` are for reference only. The repository already excludes that directory from Git.

| Local photo | What it shows | Source |
| --- | --- | --- |
| `refs/motometer-front.jpg` | Continental 260 km/h, 8,000 rpm cluster, part 191 919 033 BR | [Listing](https://jdmedmparts.com/product/vw-golf-mk2-gti-16v-eu-260-kmh-8000-rpm-mfa-instrument-cluster-tacho-191919033br/) · [Photo](https://jdmedmparts.com/storage/2023/12/VW-Golf-MK2-MFA-Instrument-Cluster-Tacho-191919033BR-1024x768.jpg) |
| `refs/motometer-angle.jpg` | Oblique view of the same cluster, with a clear fuel gauge and rev band | [Photo](https://jdmedmparts.com/storage/2023/12/VW-Golf-MK2-MFA-Instrument-Cluster-Tacho-191919033BR-2-1024x768.jpg) |
| `refs/1990-front.jpg` | Front close-up of a Dutch seller's 1990 16V cluster, part 191 919 033 DH | [Listing](https://www.classic-parts-finder.com/de/ersatzteile/volkswagen-vw/golf-ii-jetta/innenraum/kombiinstrument-version-16v_9984) · [Photo](https://www.classic-parts-finder.com/storage/products/7fe2c12c-b35f-4d9b-a0b0-e5123aa1fac4.jpg) |
| `refs/kr-in-car.jpg` | Installed original cluster in a Spanish inspection report on a Mk2 KR 16V. Extracted from Fig. 12, PDF page 24 (printed page 23). | [Universidad de Zaragoza inspection](https://zaguan.unizar.es/record/101382/files/TAZ-TFG-2020-4965.pdf#page=24) |
| `refs/vdo-front.webp` | Austrian listing for an early 260 km/h and 8,000 rpm cluster. The pictured face has an earlier yellow/orange band. Used for layout and needle comparison. | [Listing](https://www.willhaben.at/iad/kaufen-und-verkaufen/d/tacho-golf-2-16v-mit-mfa-1919682368/) · [Photo](https://cache.willhaben.at/mmo/8/191/968/2368_1280761155.jpg) |

- The Mk2 base cluster and US-market 8V supplied in the brief show other trim layouts. The UK brochure confirms a 160 mph outer scale and separate metric markings on the broadly similar UK panel. The UK listing supplied in the brief returned HTTP 403. [Base Mk2 photo](https://commons.wikimedia.org/wiki/File:Golf_2_innen.jpg) · [US 8V photo](https://commons.wikimedia.org/wiki/File:1992_Volkswagen_Golf_GTI_8V_%28US%29_-_Red%2C_interior.jpg) · [1989 UK brochure](https://www.vwgolfmk2.co.uk/wp-content/uploads/2015/01/1989UKGTI16v.pdf) · [UK listing](https://picclick.co.uk/VW-Golf-MK2-GTI-16V-dash-clocks-cluster-352133411294.html) · [Mk2 Owners Club trim discussion](https://www.vwgolfmk2.co.uk/clubforum/index.php?topic=1934.0)

## What the photos show

- The wide black hood tapers slightly toward the bottom. Two equal black dials carry white numerals and ticks. The speedometer is on the left, with odometer and trip rollers above and below its pivot. Its numbered scale runs from 20 to 260 km/h in 20 km/h steps, with a red mark at 50.
- The rev counter is on the right, numbered 1 through 8 in thousands of rpm. The early KR inspection identifies a pale transition from 6,800 to 7,200 rpm and a stronger band from 7,200 to 8,000. The two parts listings used for the drawing show the same two-stage pattern. The Austrian listing's earlier band does not have a verified application. [KR inspection](https://zaguan.unizar.es/record/101382/files/TAZ-TFG-2020-4965.pdf#page=24) · [Owner's photo and 6,800 rpm description](https://www.golf2forum.de/thread/2274-golf-2-tacho-bis-260-drehzahlmesser-bis-8000-mit-26km-mehr-oder-weniger-lange-gelagertes-neuteil-aus-meiner-jugend--.html)
- The coolant gauge sits at the top of the narrow center stack, warning lights below it, with a grey-green multifunction LCD at the bottom. The fuel gauge is inset at the bottom of the rev counter and has a red reserve mark on the left. The close-ups show light amber or ivory needles under different lighting. The drawing uses pale amber `#efbe7f` in place of the brief's saturated orange.

## Pixel-art choices

- The housing and center stack are compressed to fit 160 × 64 while retaining two 57 px dials and the side-to-side layout. The outline, stepped edges and flat bevels stand in for molded plastic. Glass glare, mounting hardware and fine trim were omitted. The visible trip reset and main spindles use small dark marks.
- The speedometer keeps 20 km/h major ticks and labels every second one from 20 to 260. It keeps 10 km/h intermediate ticks and the red 50 km/h mark. The photographed mechanical needle parks near the first graduation. The game face extends the linear scale down to an unlabeled 0 stop, keeping the 20–260 graduations close to their photographed angles. A few wide labels move inward to clear the ticks.
- The rev counter keeps 1,000 rpm labels and 200 rpm tick spacing. Two flat reds replace the patterned transition and solid red-orange band on the photographed face. The fuel needle sits roughly three-quarters full and coolant sits midway. Both small gauges use shortened scales.
- The two roller readouts show illustrative mileage and trip values. Unit legends and status symbols use small bars and dim lamp dots. The widened multifunction LCD is blank on the face and holds the game's gear and speed. The only glyphs in the artwork are digits from the supplied 3 × 5 font.

## Verification

| File | Size | Distinct RGBA values |
| --- | --- | --- |
| `gauge_golf.png` | 160 × 64 px | 23 (22 opaque colors and transparency) |
| `gauge_golf_x4.png` | 640 × 256 px | 23 |
| `check_golf.png` | 1296 × 528 px | 24 |

- Alpha is 0 or 255. The previews enlarge each source pixel to an identical 4 × 4 block. Visual inspection confirmed the face has no speed or rev needle and the artwork has no letters, brand marks, model marks, logos or emblems.
- Check sheet order is top-left, top-right, bottom-left, bottom-right. Each copy displays `3 127`. The blank LCD interior is 22 × 8 px and the example occupies 19 × 5 px.

| Panel | km/h | rpm | Tip-to-tick lateral error, speed / rev |
| --- | ---: | ---: | ---: |
| Rest | 0 | 0 | 0.53 / 0.86 px |
| 100 and 3,000 | 100 | 3,000 | 0.73 / 0.51 px |
| Middle labels | 140 | 4,000 | 0.00 / 0.00 px |
| Final speed and redline | 260 | 6,800 | 0.00 / 0.13 px |

- The primary tips stop 1–1.42 source pixels before the inner tick pixels. The second Bresenham stroke leaves each sampled tick intact. The generator also verifies alignment at 8,000 rpm. Run `node draw_golf.mjs` with ImageMagick available to regenerate the art and rerun the checks. Verification used the exported files and the supplied rendering rules. The in-game HUD was outside this check.
