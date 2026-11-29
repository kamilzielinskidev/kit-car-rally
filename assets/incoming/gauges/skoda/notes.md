# Skodek Felicity Kit instrument cluster

## Reference photos

The target is the 1998–2001 facelift Škoda Felicia 1.3 MPI with the VDO rev counter and continental European km/h scale. The 1999 and 2000 donor listings show part `6U0919033G`. The Czech-market parts catalog lists that number for the 1.3 MPI rev-counter cluster. [Czech-market parts catalog](https://oemwolf.com/skoda/czech_republic/felicia/2000/electrics/instruments_sockets_switches_and_senders.html) · [VDO and European LHD part identification](https://eurofrance24.com/speedometer-instrument-cluster-skoda-felicia-6u0919033g-57593.html)

The five files in `refs/` are reference material for local use only.

| Local file | What it shows | Source |
|---|---|---|
| `refs/mpi-vdo-front.jpg` | Straight-on view of the 1.3 MPI 68 hp unit. Primary source for the scales, stops, clock and four-gauge layout. | [EkoDiely listing](https://www.ekodiely.sk/e-shop/2110223-sk-skoda-felicia-13-mpi-68-hp-manual-50-kw-1289-cm3-5--pristrojovka-budiky-6u0919033g-pristrojove-dosky-displeje/) · [Photo](https://www.ekodiely.sk/photos/1/1372567/ljoz44x448.jpg) |
| `refs/1999-mpi-vdo.webp` | VDO unit from a 1999 1.3-litre, 50 kW donor. Confirms dial order, part number and LCD placement. | [Ecooparts listing](https://ecooparts.com/en/used-auto-part/dashboard/skoda/felicia-berlina-791/29232182_dashboard-6u0919033g-skoda-felicia-berlina-791.html) · [Photo](https://ecooparts.com/src/img/despiece/v4nd73/29232182/187959.webp) |
| `refs/2000-mpi-vdo.jpg` | Unit from a 2000 Felicia II 1.3. Confirms the four dials and the hood silhouette. | [CustoJusto listing](https://www.custojusto.pt/aveiro/veiculos/pecas-acessorios/pecas-acessorios-carro/quadrante-skoda-felicia-ii--45527160) · [Photo](https://prod-images.custojusto.pt/gallery/7529008277-quadrante-skoda-felicia-ii-6u1-98-01.jpg) |
| `refs/1999-interior.jpg` | Installed 1999 cluster in daylight. Shows the dark dashboard surround and a working clock. | [David Nyrén, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Skoda_Felicia_innuti_-99%C3%A5rs_modell.JPG) · [Photo](https://upload.wikimedia.org/wikipedia/commons/9/98/Skoda_Felicia_innuti_-99%C3%A5rs_modell.JPG) |
| `refs/vdo-gasoline.jpg` | Another petrol VDO unit with the same face layout. Shows the colored bands and fuel graduations clearly. The listing gives a different assembly number and leaves the donor year unspecified. | [Bazoš listing](https://auto.bazos.sk/inzerat/197709769/budiky-pristrojova-doska-s-otackomerom-skoda-felicia.php) · [Photo](https://www.bazos.sk/img/1/769/197709769.jpg) |

The supplied forum thread covers a diesel conversion. The petrol donor photos establish the scales used here. An earlier 1997 car photo was also checked and excluded from `refs/`. [BRISKODA thread](https://www.briskoda.net/forums/topic/377244-diesel-tachometer/page/2/) · [1997 comparison listing](https://auto.ru/cars/used/sale/skoda/felicia/1127966534-1ec1d452/) · [Comparison photo](https://avatars.mds.yandex.net/get-autoru-vos/5475874/2380629a9f6c95b1c0904a257fd52574/584x438)

## What the photos show

- From left to right, the cluster has a small coolant gauge, a large speedometer, a large rev counter and a small fuel gauge. The fuel gauge, absent from the brief, has a red reserve mark. The hood has rounded shoulders and a flat lower sill. A tall indicator panel sits between the main dials, with a horizontal strip below. [1.3 MPI front photo](https://www.ekodiely.sk/photos/1/1372567/ljoz44x448.jpg)
- The speedometer prints 20–200 km/h in steps of 20 with intervening 10 km/h ticks. The parked pointer sits just below the 20 mark. A mechanical total odometer sits above the hub, and a mechanical trip counter sits below it. The coolant dial prints 70 and 110 and has a red hot end. [1.3 MPI front photo](https://www.ekodiely.sk/photos/1/1372567/ljoz44x448.jpg)
- The petrol rev counter prints 0–70 in steps of 10 on a ×100 scale, corresponding to **0–7,000 rpm**. From their positions against those ticks, the green band spans about **2,000–3,500 rpm** and the red band starts at about **5,500 rpm**. The digital clock sits below the hub, with a muted grey-green or warm grey background depending on the light. [Petrol VDO front photo](https://www.bazos.sk/img/1/769/197709769.jpg) · [1999 donor photo](https://ecooparts.com/src/img/despiece/v4nd73/29232182/187959.webp)
- The photos show silver-grey faces with white ink, red-orange pointers with dark caps and a charcoal housing. The faces look lighter in daylight and darker under the visor. [1999 interior photo](https://upload.wikimedia.org/wikipedia/commons/9/98/Skoda_Felicia_innuti_-99%C3%A5rs_modell.JPG) · [1.3 MPI front photo](https://www.ekodiely.sk/photos/1/1372567/ljoz44x448.jpg)

## Pixel-art choices

- Compressed the shallow hood, the gaps between gauges and the two outer pods to fit all four instruments. The speedometer is 57 px across and the rev counter 53 px across, measured through their outlines. The cover reflections, mounting clips and fine moulding are omitted. The lamp housings are reduced to dark recesses and three dim indicator dots.
- Used a flat `#b8bdc3` silver face, a darker edge and off-white ticks. Near-black `#252c34` scale digits stay readable at ×1.7. All digits use the supplied 3 × 5 bitmap font. A few labels are shifted by a pixel or two to clear their neighbors. The tachometer hatching becomes solid green and red bands. The 5,500 rpm line is emphasized to make the redline easy to verify.
- Kept the visible stop just below 20 by estimating the speedometer's unlabelled rest at **18 km/h**, three degrees before the first label. The JSON uses 18 as the lower display bound and 200 as the upper bound. Speeds below 18 should use the stop. The dial stays linear at 1.5° per km/h through every printed speed label.
- The two mechanical counters use fixed sample numbers and simplified bezels. The clock bezel is enlarged slightly to fit a blank 21 × 7 px LCD interior. Unit lettering, maker and model marks, fine lamp icons and small hardware detail are omitted or reduced to simple marks. The fuel fractions become endpoint digits `0` and `1` with five ticks and a red reserve accent. The orange fixed needles indicate midrange coolant and roughly three-quarters fuel.

## Verification

- `gauge_skoda.png` is **160 × 64 px** with **20 RGBA colours** including transparency (19 opaque). Alpha values are exactly 0 and 255. Exterior pixels are transparent. The ×4 face is **640 × 256 px**. The **1296 × 528 px** check is a two-by-two layout with four source pixels between panels. Both previews were verified as exact ×4 pixel copies.
- The check uses the JSON pivot, angle, length, tail, width and colours, with Bresenham lines and one sideways pixel of offset for the second stroke. The greatest cross-track error from either tip pixel's axis to the inner end of its tick is **0.78 source px**. The forward gap rounds to 1–2 source px for each tip in the check.

| Panel | Speed | Rev counter |
|---|---:|---:|
| Top left | Rest at the unlabelled stop | 0 rpm |
| Top right | 100 km/h | 3,000 rpm |
| Bottom left | 120 km/h | 4,000 rpm |
| Bottom right | 200 km/h | 5,500 rpm |

- The top-right check shows `3 127`. Its 19 × 5 px footprint has a one-pixel margin on every side of the LCD. The base face's LCD is empty. Only the coolant and fuel needles are baked into the face. Visual inspection at ×1.7 and ×4 confirmed readable numerals and the absence of letters, logos and brand marks in the artwork.
- `node draw-skoda.mjs` regenerates the PNGs and JSON using Node.js and ImageMagick. In-game rendering remains unverified. The needle and readout checks run in the standalone renderer.
