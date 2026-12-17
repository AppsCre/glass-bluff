# 03 • Visual production, animation and effects

[Guide](../BUILD.md) · [Asset work orders](assets.csv) · [Camera](01-COURT.md) · [Sources](08-RESEARCH.md)

## The room after closing

It is late enough that the last sitter has left. A single broad skylight cools the glazed petrol tiles. The brass cabinet below it still holds a stack of unused portrait mounts. Two warm lamps light the niches outside the court. A narrow strip below the velvet entrance has been rubbed bright by shoes. The portraitists are the only moving bodies. Small flaws should tell you where a hand has been or what a material is made of.

**Design vocabulary.** Three nested curves, one tapered leaf and a lozenge recur in the cabinet, mirror grips, score slots and letters. Reserve circular seals for Lark, diamond cuts for Fox. Crown has three leaves, Fan has five radial ribs, Key has a round bow and short square teeth. Put ornament at terminals. Leave the useful span unbroken. North light is quiet, feet are precise, cloth is rich, glass is the brightest sustained shape.

| Purpose | Screen swatch to audition | Material and scale |
|---|---|---|
| Neutral shadow / floor | #101D24 / #254348 | Low-contrast 1 m ceramic with worn seams. Broad variation across 3–5 tiles. Roughness 0.58–0.76, metalness 0. |
| Screen / trim | #472F28 / #BA905A | Walnut, directional end grain and separate satin brass inlay. Wood 0.42–0.62 roughness, brass 0.25–0.45 and metalness 1. |
| Velvet / paper | #803E3D / #E9D7AF | Nap changes direction on panels. Matte paper edge and tooth. Reserve bright paper for earned portraits. |
| Lark / Fox | #81DCD7 / #F79272 | Large cape and split tail. Stable luminance outlines and different contours, including the clasp centers. |
| Glass / hot edge | #95C4CE / #FFF3D1 | Broad highlight over smoked backing. Tight cream witness line. Brightest transient reserved for the point. |

Swatches are display targets after grading. Match with measured color samples on a test frame. Author base color and emissive as sRGB, normal, masks, roughness and occlusion as data. Respect glTF packed channels. Use linear working light, one exposure, a single chosen output transform. Start with Neutral tone mapping and fixed exposure and compare against an ACES filmic alternative using the same six poses. Reject clipped brass, crushed dark cloth and lost red/green shape separation. Do not dynamically change exposure when a face enters glass.

## First art lock

Make **one complete Fan corner** before multiplying assets. Include one full-scale screen, a beveled pane with all three states, silk hem, dynamic contact shadow, tactile hand grip, one chandelier reflection outside the play layer and a frame of the captured print. Capture at 1024×640 and 1920×1080, then a crop at 1:1. Match the same shot in ambient-only, key-only, direct light, material ID, roughness, normals, final, grayscale and low tier. The crop reveals craft, the smallest full frame decides whether to keep the detail. Freeze the accepted recipe and one failure sample.

**Concept sheets for the next artists.** Make original sheets from the measured camera. Required views are opening still, room wait, lesson, busy duel, incoming threat, direct and banked catch, double, results, disconnected state and settings. Include one eight-direction raised/lowered turnaround per character, hand grip close-up, facing marks and three lighting conditions. Use [the floor study](../design/Salon.html) for composition. [Shards](https://teyra.dev/games/shards/) informs separation of materials, [Screencheat](https://store.steampowered.com/app/301970/Screencheat/) informs landmarks, and [TowerFall](https://www.towerfallgame.com/) informs replay readability. Do not lift characters, UI, art or audio.

## Modeling and export

1. Blender meters, applied transforms, floor origin at bounded module pivot. Each asset gets a scale cube and one named front marker on an excluded helper collection. A calibration GLB must place east, north, up, neutral hand socket and one tile correctly in the browser. Check negative scale, mirrored normals, axis conversion and tangent basis before producing the suite.
2. Author repeatable rails, feet, cabinet panels and surrounds as modules. Use modest real bevels on silhouette edges, baked high-to-low relief on rosettes and pressed patterns, and few large deliberate wear masks. Bake static indirect light and occlusion into a consistent second UV set or vertex colors. Keep movable mirrors and people out of the bake. Check contact darkening is applied once. Shadows on the corridor trim never look like new walls.
3. Use a common skeleton under two authored garments. Give Lark a short scalloped cape, round cuff and high rounded hair silhouette. Give Fox a forked hem, swept side part and angular cuff. Match occupied area, mirrored-handle reach and pose readability. Model brows, nose bridge, hair mass and side profile deliberately for prints. Prepare separate bust assets only if full rigs miss the portrait target. Include UV-safe left/right mirroring of face artwork without mirrored text.
4. Keep masters, baked textures, cutouts, font license, source material notes and high-resolution audio outside the client tree. Export GLB with named clips, local sockets and no embedded cameras or source lights. Validate using [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator). Inspect an actual reload in Three. Verify material color spaces, skin bounds, unwanted alpha blending and texture paths after every optimizer.
5. Use shared trim and cloth atlases. Begin at 1K for character sheets and a maximum 2K for the hero trim sheet. KTX2 when measured to help, with local decoder and support check. Trial UASTC for detailed normals and ETC1S for less sensitive masks. Check seams and dark gradients. Plain images remain a valid choice on the small kit. Avoid bundling two complete texture sets. Uncompressed RGBA8 2048² plus mipmaps is about 21.3 MiB. Track GPU size separately from transfer size.
6. For each release asset add an actual path, creator, original source link or creation record, license evidence, attribution, modifications, export command, byte size, checksum and load site to the future build manifest. Supplied seeds in the CSV are planning allocations. Include no unreviewed marketplace pack, copied store art, watermark, inaccessible font or unused duplicate. Optional [Poly Haven](https://polyhaven.com/license) raw CC0 assets can inform roughness and environment light. Site thumbnails and logos stay out. Verify individual rights again at acquisition.

## Rig and timing

Feet hug the floor. Root translation belongs to simulation. Animate turn and stride in place. Start with hips, spine, shoulders, arm/forearm/hand, two leg chains, toe contacts, head and restrained secondary garment bones. Bind each mirror to a named grip and face socket. Solve hand-forward direction from the public bearing and preserve the wrist silhouette, including north-facing poses. The ground notch is the exact aiming cue. Clip lengths never extend lock duration.

| Clip or layer | Initial timing | Required behavior |
|---|---|---|
| Low idle / settle | Irregular 3–6 s cloth settles | No rhythm that looks like a fake plant. No score-relevant movement. |
| Walk / start / stop | Start at 4 foot contacts/s at full speed, scale by distance | Foot pin in stance. Trigger Foley by actual travel. Suppress wall walking. |
| Raise | 10 ticks | Elbow separates on tick one, clasp snaps into the readable silhouette at full opening. Commit visible from every azimuth. |
| Turn | Driven by angle delta | Spine leads modestly, feet remain centered, feet and cape never create a false bearing. |
| Cancel | First movement tick, cosmetic tail up to 5 ticks | Mirror goes matte immediately. Coat may finish a fold while the runner moves. Interrupt all 10 opening ticks in tests. |
| Impression | First 9 confirmed ticks | Both bodies stay present. Freeze their actual final pose, isolate the subject's print, no ragdoll. |
| Result | Short seated profile in the print, subdued bow in the world | Never delay Again or change the proof. Reduced motion uses stills. |

## Light, noise and restraint

- One wide cool key from the upper left and soft warm bounce from the right. Bake the warm pools into architecture. One shadow-casting source at most. Start with a tightly cropped 1024 shadow map on dynamic figures, receiver bias tested during diagonal walk. Replace by grounded elliptical contact shadows if crawling persists. Prefilter a soft environment once. Use a small authored bright card reflected in brass for readable edge shape.
- Floor noise is spatial. Vary tile tint by a stable room seed, about ±3% in midtones. Rotate a compatible mask among four orientations, never break grain direction. Broad hand wear first, fine scratches second. Fade fine normals with mipmaps. Disable any detail that alternates bright and dark at the minimum scale.
- Glass noise is material-bound. One stable frosted mask around the outside 8% of the backing, faint tarnish where mount meets frame, no animated full-screen grain. No displacement on the subject's center or on the witness line. Light sweep follows opening progress and freezes when the stance settles.
- Air noise is slow. Start with 12–24 motes in peripheral light volumes, drifting at 0.015–0.045 m/s. No bright dots moving across the play surface. Cut for reduced motion. A catch spends one tightly masked dust release into the portrait, up to 18 paper flecks, lifetime under 350 ms. Nothing flies across the room.
- Print noise is the reward. At confirmation apply a stationary fine stipple, edge burnish, deckled paper and a single silver-to-ink wipe, then flatten to a miniature. Use the same recognizable profile in hand, slot and inspection. Render the reverse path as a line of small fixed pearls revealed in order. No live beam.
- Keep sustained screen effects off. Test a very small isolated highlight spread on silver only. Compare off against on at real size. Reject haloed text, visible banding, temporal crawl, double tone mapping or a frame that stops making sense in grayscale.

**Sign-off.** Require an uninterrupted real-input bait, cancel, catch, explanation, rematch clip. Freeze frames before, during and after the turn and view at half size. Inspect the rig from behind, both sides of each panel, both foot marks touching cover and the top of each screen. If the silhouette fails, change the pose or material first. If the floor looks cheap, improve the joinery and authored lighting before adding props.
