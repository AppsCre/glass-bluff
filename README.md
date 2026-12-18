# Glass Bluff · The Porcelain Guests

Open [Review.html](Review.html) for the turnarounds, game cameras, HUD and footage. Open [Glass Bluff.html](Glass%20Bluff.html) in a WebGL 2 browser. Choose **More ways to play → Porcelain guest**, go back and enter the manor. Move with WASD, turn with the mouse, hold Space while stationary to raise the mirror and step to cancel.

Local branch `art/porcelain-collection` starts from the approved Portraitist source. No merge, deployment, room logic, host controls, matchmaking or scoring edits. The older single-guest study is archived separately.

## Assets and next guest

[Plum](atelier/Plum.blend), [Cobalt](atelier/Cobalt.blend) and [Amber](atelier/Amber.blend) are editable packed scenes. [Pear.blend](atelier/Pear.blend) remains the untouched master. The mirror-side cuff has a cutaway on all three fitted outfits to clear the handle. The grip, glass plane, hands, skeleton, lower body and action are unchanged. [Pear.glb](apps/client/src/cast/Pear.glb) carries the rig and mirror. [Cobalt](apps/client/src/cast/Cobalt.glb) and [Amber](apps/client/src/cast/Amber.glb) supply only joint-local wardrobe surfaces. Each has one named finish. Existing Iris and Claret saves still resolve. Unknown keys and missing kits fall back to Plum.

1. From the master, add a head and paint to Pear, collar to Chest and coat panels to Chest, ArmL/R and ElbowL/R in [collection.py](atelier/collection.py). Use the existing rigid bone mounts and Chest_Velvet torso. Compare the unpainted front, three-quarter and rear profiles first.
2. Add maps in [paintwork.py](atelier/paintwork.py) and register the guest in the generator and its dispatch. Use the current export path to preserve joint and slot metadata. It saves a full Blender scene and exports just the new surfaces. Save manual edits separately before regenerating.
3. Register the stable key, label and recipe in [recipe.ts](packages/manor/recipe.ts), the kit in [wardrobe.ts](apps/client/src/cast/wardrobe.ts) and the entry in [manifest.json](atelier/manifest.json). Share geometry for any additional finishes. Repeat the clearance, portrait, pair and crowd checks.

## Checks

- **Blender 5.2.1** reimported each GLB. The [saved-scene audit](evidence/collection/blender.json) compared 18 bones and 20 shared meshes to Pear. Across frames 0–156 the maximum pose matrix difference was below 0.000001. No mirror versus outfit or sleeve versus leg triangle intersections were found.
- **Three.js** played the [baked pickup](evidence/collection/pickup.mp4). The [grip check](evidence/collection/contact.json) measured less than 0.000001 m drift before lift and stable local attachment afterward. The [pivot](evidence/collection/pivot.json) sampled 240 frames per guest with stationary support foot and settled glass direction errors below 0.00001. [Runtime geometry](evidence/collection/fitting.json) passed the same clearance pairs in 180 movement, plant, turn and cancel samples per guest. Fingers were visually checked. The live game begins in carry.
- **Chrome gameplay** tested Plum against Cobalt, Cobalt against Plum, Amber against Cobalt and Cobalt against Cobalt. Both clients agreed on appearances and score. Each attempt gave +1 direct and +3 via mirror 21. [HUD samples](evidence/collection/portraits.png) show start, five seconds, catch and protected return. Captures use the existing catch-time recipe and an unfaded miniature. Name and seat appear on the existing HUD, outside reflections.
- **Crowds** ran in Chrome 159 at 1280 × 760 for 240 animation frames per condition. [Offline with 11 bots](evidence/collection/bots12.json) averaged 60.1 / 60.0 FPS carrying / raised with 17.6 / 17.6 ms p95 frame intervals. [32 local seats](evidence/collection/lan32.json) averaged 60.0 / 60.1 FPS with 17.7 / 17.6 ms p95. One browser rendered the game with 31 scripted WebSocket peers. The final entrance count was 13. Head outlines remained distinct where visible, but guests behind others could be obscured.
- **Limits** include short local samples, no public capacity test, no 32 physical devices, no exhaustive contact testing across every movement, and no live mid-round wardrobe swap. The collision checks cover garment clearance, not every fingertip. No fresh full-round endurance or cross-browser run on this branch.

## Reproduction

Use Node 22.23, npm ci, Blender 5.2 on PATH, Python 3 with Pillow and NumPy. For capture use Chrome, Playwright and FFmpeg. From this directory run the following commands.

```sh
python3 atelier/paintwork.py
for guest in Plum Cobalt Amber; do sh atelier/build-guest "$guest" finish; done
blender -b --factory-startup --python-exit-code 1 --python atelier/audit.py
npm run offline
npm test
npm run test:rooms
node tools/take.mjs
node tools/pivot.mjs
node tools/fitting.mjs
node --experimental-strip-types tools/collection.mjs pair plum cobalt
node --experimental-strip-types tools/collection.mjs fade cobalt plum
node --experimental-strip-types tools/collection.mjs crowd
```

The offline build passed TypeScript and Vite. All 32 gameplay tests and both room suites passed. The mirror capture command takes `mirror cobalt plum amber` in place of `pair plum cobalt`. Pass the three logged frame directories in that order to `python3 tools/clip.py`, then run `sh tools/reel.sh`.
