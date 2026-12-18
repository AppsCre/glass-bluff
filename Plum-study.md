# Glass Bluff · Porcelain Portraitist

Open [Review.html](Review.html) for the plates, films and gameplay. Open [Glass Bluff.html](Glass%20Bluff.html) directly in a WebGL 2 browser and choose **Enter the manor**. WASD moves, Shift sprints, the mouse turns, and Space or a held click plants the mirror. Move to cancel. P opens pause, mute, reduced motion and resolution. **More ways to play** saves a finish for the next entry. Online rooms also offer this choice at join.

This folder is an isolated source copy on its own local `porcelain` branch. The parent folder had no Git history. No live service, parent build, match constants or collision geometry were changed. The original procedural actors remain as load fallbacks.

## Source and replacement

- [Pear.blend](atelier/Pear.blend) contains the editable scene, packed maps, one armature and the marked action. Enable the Tests collection to show the table. The stored render has a transparent background. The plates place it over neutral or teal.
- [Pear.glb](apps/client/src/cast/Pear.glb) bundles the mirror under Grip. GlassOrigin supplies its plane orientation. See [manifest](atelier/manifest.json) for metres, axes, joints, recipes and the distinction between the baked studio take and procedural gameplay. The 156-frame film samples frames 0–155 of the 0–156 action.
- Rigid bone parenting preserves ceramic volume without skin weights. In [hero.py](atelier/hero.py), edit Heads and Faces on Pear together for a replacement head, or Coats on Chest, Arm and Elbow for a coat. Preserve the joint names, mesh attachment coordinates and ground plane. The drawing grid uses 400 units per metre. Separate slot meshes stay editable in Blender. Save hand-edited copies under a new name before regenerating.
- [maps.py](atelier/maps.py) generates original surface artwork and relief. Meissen is a seam-at-back cylindrical unwrap. Base colors are sRGB, tangent normals and ORM are data. Red is neutral occlusion, green roughness and blue metalness. [pack.py](atelier/pack.py) writes standard JPEG and indexed PNG images into the GLB. No texture decoder or remote service is needed.
- Recipes live in [recipe.ts](packages/manor/recipe.ts). The only variable slot for this hero is finish. Plum, iris and claret share geometry, rig and timing. Unknown keys fall back to plum. The server validates keys at join, retains them on the reserved seat, and snapshots the caught guest at the authoritative catch tick. The dial caches one portrait per finish. The private miniature on the entrance doors and HUD retains the latest catch during the session. A page reload clears the miniature.
- [pear.ts](apps/client/src/cast/pear.ts) drives the joint transforms. The planar mirror budget stays at two with one shared local target preview. Remote hand surfaces use the silver placeholder. Playable aim is horizontal and uses the existing simulation eye, route and tolerance. The prop does not redefine the scoring origin.

## Reproduction

Use Node 22.23, the locked npm packages, Blender 5.2, Python 3 with Pillow and NumPy. The adjacent parent dependencies work in this workspace. In a separate checkout run npm ci first. From this directory run the following commands. The comparison script expects the supplied inspo.png in the original sibling reference folder.

```sh
python3 atelier/maps.py
sh atelier/run clay
sh atelier/run export
sh atelier/run art
sh atelier/run poses
python3 atelier/plates.py
npm run offline
npm test
npm run test:rooms
```

The export packs the blend, converts the selected rig and children, optimizes the embedded textures, then imports the final GLB into an empty Blender scene. The standalone embeds the GLB too. The large Vite chunk warning is expected. For local rooms start the matching client and server with `HOST=127.0.0.1 npm start`. The standalone always uses local bots.

With Playwright available to Node, installed Chrome and FFmpeg, use these local proof scripts.

```sh
node tools/studio.cjs
node --experimental-strip-types tools/check.mjs
node tools/pivot.mjs
node tools/offline.cjs
node --experimental-strip-types tools/party.mjs
node tools/perf.cjs
```

Set FILM=1 for the party check to record real browser frames. Pass the printed capture directory and seconds to the first catch to tools/film.py. The performance script uses the untouched parent HTML for comparison. The original Salon test runs with `node tools/smoke.cjs practice` while the room server is running.

## Art decisions and limits

The pear contour, finish and expression are hand-authored interpretations of inspo.png. The supplied front and side studies informed proportions. The vented back, embroidery layout, rosette reverse and unseen construction are proposals. The painted expression is fixed. The separate thumb closes on a sculpted finger group. The other fingers do not articulate individually. The velvet nap and small lace edges are simplified for play. The close-up clear glaze is strongest in Blender.

Pickup is a studio demonstration only. Neither mode has a gameplay pickup, vertical capture aim or free mirror twist. Stationary turns alternate planted shoes and transfer weight to the next heading. Leg motion follows measured displacement and approximates ground contact. Fast strafes and pivots can slip. Contact tests check grip and prop geometry, not every garment or wall intersection. The capsule and logical eye are unchanged. The Silver Salon keeps its own overhead duel rules.

A direct catch restores **at least** 30 seconds, preserving a larger balance. A bank restores 40. The existing 8-second warning, 4-second protection, drawer, bath, pause, scoring and automatic restart logic remain in place. The HUD uses the game clock. No deployed OpenGame host, live host-mute signal, mobile device or external network was tested.

See [verification notes](evidence/Checks.md) for observations and measurements.
