# Volksmobil Wolf GTi v3

The model measures **3.980 × 1.680 × 1.400 m** from bumper to bumper, across the arch flares, and from the ground to the roof. Its **2.450 m** wheelbase puts the front axle 0.820 m behind the nose and the rear axle 0.710 m ahead of the tail. The front and rear wheel centres sit 0.320 m above the ground. The model uses the game’s specified dimensions. Volkswagen’s archive gives 2.475 m for the production wheelbase. [Volkswagen factory dimensions](https://www.volkswagen-newsroom.com/en/vehicle-data-golf-2-gti-profile-19503)

The new side profile has a sloped bonnet, slim front pillars, one long door per side, a narrower rear quarter window and a thick rear pillar. The flat roof ends above the rear axle. The upper hatch follows the slope in the side photo, while the panel below the glass is close to vertical. Compared with v2, the deeper rounded bumper wraps, sculpted arch extensions, separate mirror backs and slim hatch spoiler put more of the late Mk2 shape into the mesh itself. The new atlas carries the unequal-size round headlights, red grille pinstripe, amber indicators, rubbing strips and rear lamp clusters. The 10-sided tyres carry five-hole alloys. The underbody and inboard wheel faces are open.

| Mesh | Triangles | Notes |
| --- | ---: | --- |
| Body | 568 | Includes arch liners, mirrors, hatch spoiler and twin exhaust tips |
| Wheel | 30 | Shared by four wheels. Radius 0.320 m and width 0.200 m |
| Car with wheels | 688 | Base car without upgrade parts |
| `unique1` | 26 | Two lamps, 0.526 m wide |
| `unique2` | 40 | Four lamps, 1.110 m wide |
| `unique3` | 54 | Six lamps, 1.842 m wide |

The three carried-over pods seat on the flat roof at `(0, 1.400, −0.460)` m. Their mounting feet enter the roof by 9 mm, and all lenses face forward. The parts and sticker atlases are byte-identical to v2.

## Livery UV layout

Pixel bounds are inclusive with the origin at the upper-left of the PNG. Model UVs put `v = 0` at the bottom. Both sides use the same tail-to-nose projection. The atlas compensates for the different horizontal and vertical scales so that the door roundel appears circular on the car.

| Region | Pixel bounds | Artwork |
| --- | --- | --- |
| Side elevation | `(2, 2)–(103, 48)` | Doors, quarter glass, pillars, roundel, rub strips and bumper wraps |
| Wheel face | `(106, 2)–(125, 21)` | Tyre sidewall, drilled alloy and hub |
| Tread | `(107, 25)–(125, 30)` | Repeated on each tread facet |
| Trim swatches | `(106, 33)–(124, 49)` | Trim, flare edge, cavity, rubber, mirror glass, red and exhaust collar |
| Front fascia | `(2, 51)–(62, 75)` | Grille, four headlamps, indicators, lower intake, lip and blank plate |
| Rear fascia | `(65, 51)–(125, 75)` | Tail lamps, wide panel, blank plate recess, bumper and valance |
| Windscreen | `(2, 78)–(59, 94)` | Seal, glass and wipers |
| Upper hatch | `(65, 78)–(125, 94)` | Seal, glass and rear wiper |
| Bonnet | `(2, 97)–(60, 116)` | Shut lines and cowl vents |
| Roof | `(65, 97)–(125, 122)` | Crown and gutters |

The trim swatches are sampled at `(108, 35)`, `(115, 35)`, `(122, 35)`, `(108, 41)`, `(115, 41)`, `(122, 41)` and `(108, 47)`, in the order listed above. Solid trim maps to texel centres.

| Livery | Colours | Decoration |
| --- | ---: | --- |
| Base | 16 | `#D12419` paint, black trim, blank white door roundels |
| L1 | 17 | Two side stickers, one on each door |
| L3 | 18 | Seven stickers across the side panels, bonnet and hatch glass |
| L5 | 20 | Diagonal teal, navy and cream blocks with gold and aqua stripes, plus 17 stickers |

All four liveries are opaque RGB at 128 × 128. The review copies are 512 × 512 with exact nearest-neighbour scaling.

### Parts UV layout

The reused 64 × 64 parts atlas has 13 colours.

| Region | Pixel bounds |
| --- | --- |
| Twin-lamp face and bezels | `(2, 2)–(61, 29)` |
| Housing sides and top | `(2, 34)–(29, 46)` |
| Vented housing back | `(34, 34)–(61, 46)` |
| Chrome rail | `(2, 50)–(29, 61)` |
| Mounting bar | `(34, 50)–(61, 61)` |

## References

The nine JPEGs and the homologation PDF in `refs/` are review material. I drew the atlases independently. The raw photos retain their original badges and plates. In `compare.png` I masked the visible badges and plate markings only on the review copies.

| File | Used for | Source |
| --- | --- | --- |
| `side.jpg` | Roof and glass profile, door length, wheel arches, rub strips | [Bring a Trailer side photo](https://bringatrailer.com/wp-content/uploads/2021/12/1991_volkswagen_golf-gti-16v_1-20-43346.jpg?resize=1200,800) |
| `front-quarter.jpg` | Front quarter comparison, bonnet slope, bumper depth and mirrors | [Bring a Trailer front-quarter photo](https://bringatrailer.com/wp-content/uploads/2021/12/1991_volkswagen_golf-gti-16v_2-66-43355.jpg?resize=1200,800) |
| `rear-quarter.jpg` | Rear quarter comparison, hatch rake, exhaust and rear bumper wrap | [Bring a Trailer rear-quarter photo](https://bringatrailer.com/wp-content/uploads/2021/12/1991_volkswagen_golf-gti-16v_3-98-43362.jpg?resize=1200,800) |
| `front.jpg` | Lamp sizes, pinstripe, intake and bumper | [Bring a Trailer front photo](https://bringatrailer.com/wp-content/uploads/2021/12/1991_volkswagen_golf-gti-16v_10-78-43474.jpg?resize=1200,800) |
| `rear.jpg` | Tail lamp stack, plate recess, wiper and spoiler | [Bring a Trailer rear photo](https://bringatrailer.com/wp-content/uploads/2021/12/1991_volkswagen_golf-gti-16v_4-87-43369.jpg?resize=1200,800) |
| `bumper-detail.jpg` | Indicator pockets, spoiler lip and bumper seams | [Bring a Trailer bumper close-up](https://bringatrailer.com/wp-content/uploads/2021/12/1991_volkswagen_golf-gti-16v_44-30-45519.jpg?resize=1200,800) |
| `group-a.jpg` | Period Group A trim and graphics placement | [Volkswagen Archive photo page](https://www.volkswagen-newsroom.com/en/images/detail/volkswagen-golf-mk2-gti-group-a-1986-26864) · [JPEG](https://uploads.vw-mms.de/system/production/images/vwn/026/864/images/391a76ecb3e35bb65904217bc6ffa65dbcd02c28/DB2018AU00931_web_1600.jpg?1649154311=) |
| `rally-ardeche.jpg` | Mk2 rally stance and colour-block placement | [Wikimedia Commons photo page and credit](https://commons.wikimedia.org/wiki/File:Volkswagen_Golf_GTI_-_VHRS_-_ES5_-_Rallye_de_l%27Ard%C3%A8che_2024.jpg) · [JPEG](https://upload.wikimedia.org/wikipedia/commons/d/d0/Volkswagen_Golf_GTI_-_VHRS_-_ES5_-_Rallye_de_l%27Ard%C3%A8che_2024.jpg) |
| `general-arrangement.jpg` | Published mockup of a dimensioned four-view drawing | [Type 19 Specialists drawing page](https://type19specialists.com/shop/art/poster-mk2-ga/) · [JPEG](https://acheexsffdcuzidpiwbh.supabase.co/storage/v1/object/public/t19-products/poster-mk2-ga/mockup.jpg) |
| `fia-group-a-5483.pdf` | Group A homologation dimensions and reference plates | [FIA Historic Database PDF](https://historicdb.fia.com/sites/default/files/car_attachment/1601049001/homologation_form_number_5483_group_a.pdf) |

The six road-car photos depict the same Tornado Red 1991 16V with big bumpers and a lowered suspension. The side comparison shows the long door, rising bonnet, and glass and pillar positions. The model’s overall height and tyre radius follow the brief. [Bring a Trailer listing and gallery](https://bringatrailer.com/listing/1991-volkswagen-golf-gti-16v-11/)

## Preview and verification

`preview.png` shows front three-quarter and orthographic side views on top, with rear three-quarter and chase views below. The chase camera sits 6 m behind and 2.4 m up, with a 62° vertical field of view. The Node.js rasterizer draws 320 × 240 panels with flat face lighting, snapped vertices, affine UVs, nearest-neighbour texture sampling and ordered 15-bit dithering on the car. The preview doubles those pixels. In `compare.png`, each model view is on the left and its reference photo is on the right.

Run `node build.mjs && node preview.mjs` to rebuild from this directory with the v2 files available in `../golf/`. The checks cover dimensions, triangle limits, consistent shared-edge winding, UV ranges, wheel centres, mount contact, PNG opacity and palette limits, and pixel-exact enlargements. I visually checked the base and upgraded renders for lettering, badges and plate markings. Both project import commands passed in an isolated staging directory. The project’s in-game rendering still needs a playtest.
