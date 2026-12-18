# Glass Bluff · Bellweather Manor

[Play offline](Glass%20Bluff.html) · [Online setup](#private-houses) · [Race guide](SHARD-RACE.md) · [Gameplay captures](evidence/glass/live/)

**Shard Race** is the first title option on `integration/shard-manor`. Open **Glass Bluff.html** in a desktop WebGL 2 browser, choose Plum, Cobalt or Amber, then pick four guests or a duel. The standalone edition includes bots and the recorded score. Private houses require the server.

![Starter mirror glass at the Drawing Room entrance](evidence/glass/live/01-opening-empty-frame.jpg)

## Win a Shard Race

1. **Find your reflection.** Look for the broad silver center on a low brass cradle. Press **E** to pick it up, then stand still and hold **E** for 0.8 seconds to fit it. Your face appears in the glass. The center stays in place for the round.
2. **Fit three outer pieces.** Use the same controls for each piece. Upstairs rooms light up after the first outer fit or 25 seconds. A direct catch can dislodge a carried piece. A wall catch can also break a fitted outer piece loose. Pick up dropped glass before another guest does.
3. **Light the mirror.** With all three pieces fitted, reach the upstairs Ballroom and hold **E** in the golden light for 1.5 seconds. Moving or getting caught interrupts the attempt. At 3 minutes 30 seconds, the most fitted outer pieces win. A tie for first is a draw.

| Action | Control |
| --- | --- |
| Move or run | WASD, hold Shift to run |
| Look and zoom | Mouse, right drag or arrow keys, mouse wheel |
| Change camera | V for eye level or follow view |
| Pick up, fit or light | Tap E to pick up, hold E while stationary to fit or light |
| Frame a rival | Stand still and hold Space or left click for 0.6 seconds. Move to cancel |
| Jump, map, standings, menu | J, M, hold Tab, P or Escape |

**Points Soirée** keeps the original three-minute scoring game and eleven offline bots. Direct catches earn one point and wall catches earn three. Fading, protection and the HUD portrait are specific to this mode. **More ways to play** includes the guest selector, free exploration, a full bot house and the Silver Salon.

## Private houses

Use Node.js 22.23.1 or compatible and npm from this folder. A fresh checkout needs `npm ci`. The original workspace already shares installed dependencies.

```sh
npm ci
npm run offline
npm start
```

Open [the local game](http://localhost:8787/). Choose **Play together** or **Shard Race → Host or Join Online**. Enter a name and leave the house code blank to host. Select the mode and optional bot fill, then share the invite or six-character code. The host starts the round, pauses or resumes the house, ends early and starts a rematch. Without bots, two connected humans are needed. Late joiners wait for the next round. A disconnected guest has 15 seconds to reclaim their seat.

Bot fill brings a small race to four total players or Points to twelve. The server accepts up to 32 human seats. Use a trusted LAN or set `HOST=127.0.0.1` for local-only tests. Use matching client and server builds. Protocol v5 carries private-house phases, shard state, standings and guest identity together.

## Art and audio

The Nocturne manor uses oak parquet, walnut trim, new furnishings and cinematic mirror and lighting effects. [Plum](atelier/Plum.blend), [Cobalt](atelier/Cobalt.blend) and [Amber](atelier/Amber.blend) share the same rig, lower body, hands and mirror socket. [The manifest](atelier/manifest.json) lists the bindings. For another guest, mount the head on Pear, collar on Chest and coat on Chest, Arm and Elbow. Export a surface kit, register its recipe and append its key without changing existing wire indices.

The [editable Blender mirror](atelier/MirrorGlass.blend) and [five GLB exports](apps/client/src/house/glass/) use the [hand mirror polygons](apps/client/src/house/mirror-shape.ts). The center and three rim sections share a socket origin in metres. Each has a silver face, bevel, broken edge and dark back. The brass cradle sits at floor level. The client adds the glint and pool separately, so they disappear on pickup. Any loose outer piece fits the next open slot. When a wall catch ejects fitted glass, the client follows that exact section from the frame to the server’s drop position.

Run `sh atelier/glass.sh` with Node 22 and Blender 5.2 on PATH to regenerate the editable scene and exports from the polygons. This overwrites the generated files. The [blockout](atelier/MirrorGlass-study.blend) shows the initial forms [on brass](evidence/glass/form-A.jpg) and [on parquet](evidence/glass/form-B.jpg).

The waiting room plays `dir2-calm`. Racing uses `manor-bed`, with `manor-pressure` during sustained locks and Ballroom lighting. Points keeps its own score. Nearby footstep and third-party glass sounds check line of sight. **P** opens music, effects, ambience and mute controls. The seven recorded tracks are included in the standalone build. Only regenerating the music via `npm run music` needs the original AiStudios MP3s and FFmpeg.

## Verification

- `npm run offline` checks TypeScript and rebuilds the served client and standalone HTML.
- `npm test` runs 42 gameplay tests. `npm run test:rooms` runs four socket suites including 32 links, host handoff, reconnection, shard theft, victory and rematch.
- With Playwright available to Node and Chrome installed, run `GLASS_OUT=evidence/glass/live node tools/shard-3act.cjs` for the four-session race, music transitions and Points regression. Run `node tools/integrated-offline.cjs` for the offline guest, music, camera, map, mute and portrait checks.
- `node tools/glass.mjs` uses Playwright and Chrome to stage the game camera with bloom disabled. It checks the four seats, three ejections, landing coordinates and pickup cleanup. Compare [cradle](evidence/glass/finish-A.jpg), [parquet](evidence/glass/finish-B.jpg), [7.6 m starter](evidence/glass/finish-far.jpg), [crossing guests](evidence/glass/finish-cross.jpg), [carpet](evidence/glass/finish-rug.jpg), [carry](evidence/glass/finish-held.jpg) and [fit](evidence/glass/finish-fit.jpg).
- Captures show [the first reflection](evidence/glass/live/02-mirror-alive.jpg), [upstairs opening](evidence/glass/live/03-upstairs-lights-on.jpg), [Ballroom lighting](evidence/glass/live/04-ballroom-lighting.jpg) and [victory](evidence/glass/live/05-ballroom-win-mirror.jpg). Local socket tests measure protocol behavior. They do not establish public capacity or performance on 32 physical devices.

## Modify the house

The game builds the manor in Three.js. The chandelier uses meshes made in Blender, and the framed oils share a texture atlas. The window shader gives the grounds depth as you move. They are scenery outside the playable map. Coordinates are metres, with Y up and north along negative Z. The house is 48 by 42 metres per floor. The upper storey starts at 4.8 metres.

| Edit | Source |
| --- | --- |
| Walls, doors, stairs, mirrors, 135 furniture and fixture placements, room names, spawns | [plan.ts](packages/manor/plan.ts) |
| Round rules, scoring and network packets | [round.ts](packages/manor/round.ts) · [wire.ts](packages/manor/wire.ts) |
| Movement, collision, catches, bots and stairs | [sim.ts](packages/manor/sim.ts) |
| Domes, coffered ceilings, glass vaults and beams | [vaults.ts](apps/client/src/house/vaults.ts) |
| Room-specific furnishings, trim and moving details | [salons.ts](apps/client/src/house/salons.ts) · [domestic.ts](apps/client/src/house/domestic.ts) · [kit.ts](apps/client/src/house/kit.ts) |
| Camera clearance against the built meshes | [clearance.ts](apps/client/src/house/clearance.ts) |
| Explore alone room stops | [tour.ts](packages/manor/tour.ts) |
| Structural mesh construction and static batching | [architecture.ts](apps/client/src/house/architecture.ts) |
| Marble, parquet, carpets and wallpaper | [finish.ts](apps/client/src/house/finish.ts) |
| Fixture lighting, floor reflections and camera effects | [light.ts](apps/client/src/house/light.ts) · [lens.ts](apps/client/src/house/lens.ts) |
| Night windows, flower arrangements and carved details | [night.ts](apps/client/src/house/night.ts) · [botany.ts](apps/client/src/house/botany.ts) · [ornament.ts](apps/client/src/house/ornament.ts) |
| Chandelier source and generator | [Bellweather.blend](atelier/Bellweather.blend) · [lustre.py](atelier/lustre.py) |
| Framed oils | [Art notes and image source](atelier/paintings.md) |
| Eleven reusable furniture models | [props.ts](apps/client/src/house/props.ts) |
| Porcelain body, wardrobe and gait | [pear.ts](apps/client/src/cast/pear.ts) · [wardrobe.ts](apps/client/src/cast/wardrobe.ts) · [recipes](packages/manor/recipe.ts) |
| Glass on the porcelain grip and matching HUD | [shard-glass.ts](apps/client/src/cast/shard-glass.ts) · [mirror-shape.ts](apps/client/src/house/mirror-shape.ts) |
| Shards, bots, breakage and Ballroom victory | [shards.ts](packages/manor/shards.ts) · [shards-view.ts](apps/client/src/house/shards-view.ts) |
| Mirror effects, particles and lighting | [fx.ts](apps/client/src/house/fx.ts) · [joinery.ts](apps/client/src/house/joinery.ts) |
| Music and spatial cues | [manor-audio.ts](apps/client/src/manor-audio.ts) · [music.ts](apps/client/src/music.ts) |
| Third-person camera, lighting and wall reflections | [view.ts](apps/client/src/house/view.ts) · [portals.ts](apps/client/src/house/portals.ts) |
| Live hand mirror and retained portrait | [hand.ts](apps/client/src/house/hand.ts) |
| Input, user interface, map, scores and sounds | [play.ts](apps/client/src/house/play.ts) · [audio.ts](apps/client/src/audio.ts) |
| WebSocket authority and client prediction | [server](apps/rooms/manor.ts) · [client](apps/client/src/online/manor.ts) |

To change a furniture model, keep the matching `prop(kind, room)` entry, use the bounds in `dimensions` in plan.ts and put the origin at floor level, centred in X and Z. Front faces point toward +Z. The static material pass takes opaque geometry with normals, UVs, a single material color and an optional emissive accent. A replacement textured or animated asset needs a separate draw path. For a new avatar retain the `createActor` return shape with its root group, mirror socket and update function. The two current rigs share the same movement radius. The illustrated title is separate from the in-game renderer. [Cover prompt](sources/Title%20illustration.md) · [Third-party notices](apps/client/public/THIRD-PARTY-LICENSES.txt).

### Chandelier workflow

The browser reads the prebuilt [lustre.json](apps/client/src/house/lustre.json). The generator packs a central stem and one branch with material indices. Three.js repeats the branch twelve times and batches the parts by finish. To change the generated geometry, edit the Python source and run `blender -b -t 2 --factory-startup --python atelier/lustre.py` from this directory. This regenerates both the Blender file and JSON. Save any hand edits in a separate Blender file before regenerating. Manual changes inside the Blender file have no automatic path back to the game.

### Collision and visibility

The simulation uses swept upright bodies. A guest has 0.39 m clearance from static surfaces and stays at least 0.94 m centre to centre from other guests at the same height. Stair height matters. Two guests directly above each other on different floors can move independently. The server processes contact in stable seat order. Active clients replay unacknowledged movement against their most recent authoritative snapshot.

The camera shortens its arm using the static boxes, neighbouring characters and a sphere swept along the camera path against indexed static triangles. Proxies still handle animated furnishings. The two mirror passes, soft floor reflection and graphics detail settings have no effect on player collisions. Loose cloth and handheld items can brush or overlap. Some decorative objects remain passable, including leaves and small tabletop accessories.

For a new solid, register a footprint and height in plan.ts and adjust its detailed model in the matching room builder. Use multiple parts for objects with openings. Extend the tour, walking checks and sight-line tests if you move a substantial furnishing.
