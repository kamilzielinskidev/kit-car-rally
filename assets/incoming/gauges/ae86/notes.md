# AE86 analogue cluster

The face is based on the Japanese-market 1983–1985 Toyota Sprinter Trueno GT-APEX analogue cluster, shared with the same-period Japanese Corolla Levin GT-APEX. The documented two-door configuration provides the analogue reference for the game.

## References

The three photos in `refs/` are for reference only. The sprite was drawn from pixel coordinates.

| Local photo | What it shows | Source |
| --- | --- | --- |
| `banpei-zenki-gt-apex.jpg` | Early GT-APEX assembly, housing silhouette, lamps and both scales | [Cluster comparison](https://www.banpei.net/2013/06/05/ae86-trivia-ae86-and-ae85-gauge-clusters-2) · [Original photo](https://www.banpei.net/wp-content/uploads/2013/06/ae86-trivia-ae86-analogue-gauge-clusters-pic1-jdm-ae86-gt-apex-zenki.jpg) |
| `js-garage-trueno.jpg` | Trueno GT-APEX in-car close-up, with a clear view of the tachometer colour transitions and odometer | [Vehicle gallery](https://www.j-garage.com/toyota/ae86.html) · [Original photo](https://www.j-garage.com/toyota/pic3-5.jpg) |
| `magazine-1983-gt-apex.jpg` | Cropped instrument photo from the test of a 1983 Japanese two-door Levin GT-APEX. Shows the shared panel and lit warning positions. | [Masterpiece Series AE86 magazine, PDF page 29](https://img1.wsimg.com/blobby/go/c0bc7f33-b709-4f00-adb8-f84c27da1409/downloads/8aae8566-88d2-4f31-9e1e-bfda7c5453be/Masterpiece%20Series%20AE86%20Magazine.pdf?ver=1737241891935#page=29) |

The Black Limited's overall orange printing is specific to that edition. The 1987 interior shows the facelift cluster. [Original cluster article](https://www.banpei.net/2012/12/29/ae86-trivia-ae86-and-ae85-gauge-clusters) · [Black Limited article](https://www.banpei.net/2013/12/14/ae86-trivia-sprinter-trueno-ae86-black-limited-facts) · [1987 Levin interior photo](https://commons.wikimedia.org/wiki/File:The_interior_of_Toyota_COROLLA_LEVIN_GT_APEX_(E-AE86-ECMVF)_mid-year_1987_restored_by_TOYOTA_AUTOMOTIVE_ENGINEERING_COLLEGE_OF_KOBE.jpg)

## Photo findings and pixel-art choices

- The black face has a left speedometer and right tachometer. Fuel is low on the far left. Oil pressure and coolant temperature sit side by side at lower right, with oil nearest the tachometer. All three auxiliaries have horizontal scales with short orange pointers. Their fixed positions represent about three-quarters fuel, normal oil pressure and midpoint coolant temperature.
- The speedometer reads 0–180 km/h with white numerals every 20. The photos show amber ticks beginning at 100 itself, with the numerals remaining white through 180. The short original 0–20 interval was opened out to make the requested sweep linear. The sprite keeps 100 at the vertical and the last tick near the right edge.
- The tachometer has white numerals 0–8 and closely spaced bars. Counting the 100-rpm bars from the photographed 8,000 mark puts the first red bar at about 7,700 rpm. There is a short amber band before it, including the longer 7,500 bar. The sprite uses 7,700 for the redline, with selected shorter bars and two amber marks to keep the bands legible.
- The early needles look amber-yellow to orange across the photos. The dynamic needles and fixed auxiliary pointers use a single warm orange, and the game draws their dark central caps. The original pale digits use the specified 3 × 5 font. The speed labels have small placement adjustments to clear neighbouring ticks and the odometer.
- The upper, mechanical odometer slot was enlarged into an empty 21 × 7 px game window. The lower trip counter stays an empty slit, with the reset button suggested by a dark square and one highlighted pixel. Pale warm-green readout ink echoes the lit instruments in the magazine photo.
- The shallow, outward-flared housing is reduced to stepped charcoal bevels and a flat dark recess. The thin dark boundaries around the two dials sharpen their silhouettes at HUD scale. Lens glare, mounting tabs, screws and surface wear were omitted. The outboard warning banks, two centre indicators, and the high-beam lamp below the tachometer use muted pixels. Unit text and small gauge legends are reduced to abstract strokes.

## Verification

- `gauge_ae86.png` is **160 × 64 px**. Each main dial is 57 px across at its widest. The face has **22 opaque colours plus one transparent entry**, for 23 RGBA values. The only alpha values are **0 and 255**. The face has the three fixed auxiliary pointers and empty centres for the two dynamic needles. A visual check of the face and previews found only digits and abstract marks, with no letters, logos, emblems or brand marks.
- `gauge_ae86_x4.png` is **640 × 256 px**, and `check_ae86.png` is **1,304 × 536 px**. Both were verified pixel by pixel as exact 4 × 4 copies of their source pixels. The check has four faces arranged in reading order with transparent gutters.
- `3 127` uses a 19 × 5 px footprint in the 21 × 7 px window, with one pixel of padding on each side. The check prints it in each panel using the supplied digits. Its ink is drawn over the needle where the needle crosses the upper slot.
- The table measures lateral miss from the actual rasterized needle centreline to the inner pixel of the intended tick. All eight tips finish one pixel from their matching tick. In panel C, 80 km/h is the lower of the two central speed labels, and 100 km/h is already shown in panel B.

| Panel | Speed | Speed miss | Engine speed | Tach miss |
| --- | ---: | ---: | ---: | ---: |
| A, top left | 0 km/h | 0.50 px | 0 rpm | 0.35 px |
| B, top right | 100 km/h | 0.00 px | 3,000 rpm | 0.57 px |
| C, bottom left | 80 km/h | 0.40 px | 4,000 rpm | 0.18 px |
| D, bottom right | 180 km/h | 0.11 px | 7,700 rpm | 0.14 px |

Run `node draw_ae86.mjs` from this directory to rebuild the PNGs and JSON and repeat the assertions. The needle check uses the specified pixel renderer in the drawing script. A live in-game HUD check was outside this asset task.
