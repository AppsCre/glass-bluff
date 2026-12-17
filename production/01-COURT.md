# 01 • How to build the Silver Salon

[Production guide](../BUILD.md) · [Interactive projection and timing](Studio.html) · [Settings](baseline.json) · [Evidence](08-RESEARCH.md)

## Survey before decoration

The floor is a 20 × 12 m rectangle. The northwest inside corner is (0,0). East adds x, south adds y. Map (x,y,height) to Three's (x,height,y). Use +Y up and face local +Z at asset rest. A tile is one meter, the stance disk is 0.60 m across, and the modeled adult is about 1.65 m tall. These are chosen game dimensions. A 4 m/s runner crosses an unobstructed five tiles in 1.25 seconds. Print one tile, one body disk and a five-tile run in the asset calibration scene.

| Physical area | Floor coordinates | Play and construction |
|---|---|---|
| North gallery | y 0–4 | Four meters deep before the dais. A straight centerline at y=2 is open across the room. Shallow brass transoms outside the boundary. No interactive door. |
| Crown | y=0, x strictly between 7 and 13 | Six meters of clear-span glass, a three-leaf crest centered at x=10. No mullion through the playable face. |
| Dais | [8,4] through [12,8] | Four-meter square portrait cabinet. Opaque edges include corners. Pattern the footprint on the ground. An engraved top catches a soft pool of light. |
| West / east screens | [3.5,5]–[5,7] and [15,5]–[16.5,7] | Rounded decorative chamfers inside exact rectangular outlines. The inside passages are 3 m wide, 2.4 m for a body center. Outside passages are 3.5 m wide, 2.9 m for a center. |
| Fan / Key | x=0 / 20, y strictly between 4 and 8 | Equal four-meter returns. Fan ribs and a keyhole crest live on their surrounds. Same luminance, span, height and minimum face size. |
| South walk | y 8–12 | Uninterrupted lower lane. A 3 × 3 m velvet inset at x 8.5–11.5, y 9–12 is flush and walkable. The painted doorway at y=12 is scenery. The centerline y=10 stays clear. |
| Starts | (6.5,7.5), (13.5,7.5) | Face inward with mirrors down. No initial sight route. Starts exchange, seat identities remain stable. |
| Outside | x below 0 or above 20, y below 0 or above 12 | First 0.52 m reserved at usable panes. Then pilasters, rail, shallow portrait niches, cloth curtains, sconce pools. Let negative space extend into dim side galleries for ultrawide. No extra information at any aspect. |

JSON panes use [normal axis, constant, span minimum, span maximum]. Axis 0 fixes x, axis 1 fixes y. Generate exact footprints, collision, navigation, debug lines, wall spans and placements from this data. Art may be inset. Never let an artist's mesh silently change the board. Low cutaway tops denote opaque partitions at game height. Distinguish their solid foot with a continuous brass foundation. Check with first-time viewers that a low cutaway reads as cover.

**Map checks.** Walk both directions around every end at radius clearance, including diagonals. Confirm reciprocal sight, legal spawns and connected free space. Reproduce all six [study positions](../design/Salon.html), then mirror horizontally. Test Fan from (1.5,6.25) toward (5.5,7.5), and Key in reverse symmetry. Audit all four corners and the swivel position under Crown. Freeze a top and play-camera overlay before and after dressing. Move two rigs past one another in the narrowest legal passage. Decor touching a walkable tile fails.

## Camera and pointer

Use an orthographic lens 62° above horizontal, due south, north up. No yaw, breathing, camera lag or zoom during a round. From a target (10,0,6) move 30 units toward (0,sin e,cos e). Near 0.1, far 80. Allocate the top 8% and bottom 4% to interface or framing. With viewport W × H CSS pixels, use the following at the baseline.

```text
usable = 0.88 H
s = min(W / 22, usable / (12 sin e + 1.5))
px = W/2 + (x-10) s
py = 0.08 H + usable/2 + ((y-6) sin e - height cos e + 0.25) s
```

Apply the camera to the usable viewport, compensating for WebGL's bottom origin. The asymmetric padding leaves a meter over north and half a meter under south. For the exact frustum see [check.mjs](check.mjs). Unproject the mouse from the displayed canvas bounds and intersect height zero. Do not apply device-pixel ratio twice. On the silver ledge map the pointer to the matching position along the inner edge before computing bearing. Ignore ornamental outside clicks. Use the ground clasp as the aim origin. Detect pointing at the visible figure by an explicit projected body region and map to its foot center on that input sample only. Test this assistance against raw floor aim. Never drag the bearing along with a moving target without new input.

At 1024×640 the modeled hand face spans about 17.7 CSS pixels. Make the local portrait inset at least 22 px at the open rim, with a short attached stem and a screen-safe offset if it meets another figure. Do not enlarge the collision disk. A visible top height of 0.42 leaves about 3.2 px between a north-side center mark and the raised top edge at minimum size. That protects a point only. Where a coat or hand would be obscured use a restrained always-visible outline and draw the clasp and stance rim last. Check south-side heads too.

## Glass that tells the truth

1. **Three distinct images.** The room camera sees architecture. A character sees another through a route. A captured portrait is a keepsake. Give each its own data and layer. A raw planar reflector aimed from the room camera cannot answer the second question.
2. **Make the side face visible.** West and east vertical normals have zero dot product with the viewing direction. Add a flat, polished 0.52 m silver ledge flush outside each wall, as if the pane turned over onto the sill. Crown gets the same treatment. Inner enamel seam at the exact boundary. Keep the ledge separate from the collider and the reflection plane. Never move a contact to the center of a mirror for composition.
3. **Reflect the right subject.** For each local observer evaluate the free paths on the exact displayed poses. At valid wall contacts place a cropped left-right-reversed portrait from the other rig's current pose. Use a dedicated bust camera and a transparent 128² or 256² target, isolated to a lit proxy bust or cloned pose. One subject render can feed all its badges if using the same stylized profile. Mirror only the UV inside the oval. Never reverse text or the pane insignia. Provide matching pre-rendered directional busts for graphics fallback. Position and validity refresh every display frame, regardless of texture updates.
4. **Make it tactile.** Smoked backing, a broad room highlight, silvered border, faint backing loss in the outside corners, hard inner witness line. A faint valid likeness is distinct from the bright selected one. On selection the rim closes in quarters continuously, no beam. If near an end, keep the contact fixed, inset the portrait along the span and attach with a fine notch. Clip to the glass. The hand shows one selected subject only. Losing eligibility clears the subject immediately even if a residual sheen continues. No false bright silhouette on ordinary polished surfaces.
5. **One winning image.** Freeze the confirmed pose. An offscreen profile or authored print made from it gains stipple and paper relief, then moves into the slot. Use a 2D screen-space quadratic path for this paper object after capture. Keep the drawn route on the unchanged ground anchors. No exported player screenshots or session footage.
6. **Bound the luxury.** Baseline uses prefiltered environment light, baked décor and dynamic portrait inserts. Trial one planar pass for Crown's architecture if it improves depth at real scale. Render only a proxy set with no actors, no panes, no inserts, no UI, no shadow refresh and no recursion. Set the reflected camera's layer mask explicitly and restore targets, scissors, color state and visibility in a finally block. Verify orthographic clipping on the pinned revision. Drop this optional pass first when over budget. The illustrated ledge and contact always remain.

## Draw order and frame budget

| Order | Work | Test |
|---|---|---|
| 0 | One immutable presentation snapshot including frame ID, projection, predicted local pose, remote displayed pose and confirmed facts | World, HUD and audio use the same event identity. |
| 1 | Update skin, contact shadows, one bust target per needed subject. Optional isolated décor pass. | No repeated shadow builds or nested mirror calls. |
| 2 | Opaque shell, floor, cabinet, screens, frames and rigs. Baked occlusion, one soft key, static environment fill. | Compare unlit, normals, roughness, depth and exposure diagnostics. |
| 3 | Depth-tested ledges and portraits, masked silver, contact decals, then sorted translucent cloth fringe and dust | No depth fighting or reflected UI. |
| 4 | Linear-light grade once, output conversion once. Optional restricted highlights. | On direct render use renderer output conversion. With composer keep intermediate buffers linear and use OutputPass once. |
| 5 | Projected foot rings, active rim, incoming cue, post-point diagram and DOM interface | Independent of post effects, zero distortion under resize. |

Use explicit Three layer membership on descendants. Keep dev colliders and path previews on a disabled debug scene. Use instancing for repeated molding and tiles. Use the total frame's render counters, including target passes. Run one warm pass of every material and stance before reporting ready. If GPU time is tight, reduce off-board detail, background target size, peripheral dust, then scene resolution while preserving full-resolution overlays. Keep gameplay footprints, stroke sizes and the contact refresh unchanged. A low-tier player must see the same subject on the same simulation step.

**Expansion format.** Later maps add a versioned room record, spawn pairs, lane assertions, art kit, acoustic zones and route fixtures. Cloister tests broken sightlines. Winter Garden tests two simultaneous side threats. No new room joins rotation until both spawns, every pane, exits, cue placement and frame cost have independent evidence.
