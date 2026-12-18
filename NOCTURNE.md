# Nocturne • Bellweather Manor

The visual target is the supplied staircase still. Test in real play with the ordinary camera, under the chandelier and against a wall. The staircase should lead the eye past a dark walnut arch. There should be room for the eye to rest on petrol plaster. Each lamp has an ivory centre with amber spill on its own pier. Gold catches at the edge of trim. The stair runner is the strongest red in the entrance. The oak changes direction at every joint, with a soft, broken reflection when viewed across the boards. Idle glass reads silver. The HUD must stay readable over the lights.

Keep the existing map, mirror rectangles, character rigs and server rules. The baseline is main in this directory.

## Running the branch

Open Compare.html for six paired views and screenshots of the other rooms. Glass Bluff.html runs alone with bots or free exploration. For network play and recorded music, install dependencies with npm ci, build with npm run offline, then run HOST=127.0.0.1 PORT=8791 npm start. Open http://127.0.0.1:8791/ on the same computer. The normal server defaults and LAN instructions are in README.md. Press V for eye level. Use P in Explore alone to jump to any room.

## What changed

- joinery.ts bakes two seeded, mipmapped textures on first use. Slopes, wood value, joint shade and roughness share RGBA. Each 1.6 m oak panel is a geometric pattern with a three-panel repeat along each diagonal axis. finish.ts holds room-space rugs, tile, marble and soft contact shade. The Grand Stair and Entrance Hall share bare parquet.
- light.ts extends the Three.js Phong shader with a GGX highlight term, a fixed entrance cubemap for brass, the existing planar floor reflection with a variable spread, and local fixture lighting. This is an approximation. It uses one mipmapped environment probe across the house and no offline indirect-light bake. A maximum of two wall mirrors render live at once with the scoring path preferred. The others use a subdued backing.
- architecture.ts and ornament.ts build mitred walnut mouldings, cast leaves, layered arches, gilt frames and shaped sconce arms as batched geometry. lens.ts controls the grade. view.ts adds eye level and culls offscreen glass. miniature.ts renders a still of the current guest for the Fading dial.
- No change to the authoritative simulation, room plan, network protocol, cast or audio. For integration into a later checkout, review the client changes under apps/client/src/house only. Regenerate the standalone file after merging.

## Local checks

All 32 simulation tests and both network tests passed. Chrome verified the offline edition and a direct and reflected catch in two clients. The geometry sweep checked 51,750 rectangular faces with no flagged overlaps. The camera sweep passed 3,840 third-person configurations. See evidence/geometry.json and evidence/camera.json. These are sampled checks.

At 1440 × 810 on this Mac a stationary ten-second entrance sample with eleven bots averaged 60 fps. The room tour measures short stationary samples only. Hardware, movement, crowded online rooms and other browsers can change frame times. The build retains the stylized guests and furnishings.

## Porcelain and furnishings update

The playable manor now loads Pear.glb and the rigid animation code from the local Portraitist project. Each seat has a stable plum, iris or wine finish. This version uses the existing multiplayer protocol and omits the separate Portraitist customization screen. The first Nocturne performance sample above predates the porcelain integration.

Furniture meshes, upholstery, lamp construction and handles are in props.ts, upholstery.ts and salons.ts. architecture.ts batches the cloth and supports vertex shading on the pleats. The mirror effects project remains independent. The first seven comparisons in Compare.html show the new detail pass. The wider room tour preserves the original Nocturne comparison. Run node tools/furniture.cjs furniture with Playwright available to refresh the close-ups.
