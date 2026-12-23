# Glass Bluff · Bellweather Manor

[Play offline](Glass%20Bluff.html) · [Online setup](#private-houses) · [Upload sheet](UPLOAD.md) · [Title loop](evidence/title-loop.mp4) · [Gameplay captures](evidence/glass/live/)

Porcelain guests race to rebuild their hand mirrors in a candlelit manor. Grab glass, fit it, then light your whole mirror in the upstairs Ballroom, while rivals frame you directly or through wall mirrors to knock pieces loose. Leave a porcelain double and watch whoever frames it shatter it.

Open **Glass Bluff.html** in a desktop browser with WebGL 2. Choose **Shard Race**, pick Plum, Cobalt or Amber, then **Race 3 bots** or **Duel 1 bot**. The standalone file includes bots, music and art. Playing with friends needs the room server.

**How to Play** on the title screen explains Shard Race. The first three races offer short hints as you play. The game remembers progress in this browser. Choose **Replay Shard Race hints** in Settings or the pause menu to see them again.

![Starter mirror glass at the Drawing Room entrance](evidence/glass/live/01-opening-empty-frame.jpg)

## Win a Shard Race

1. **Find your reflection.** Press **E** at the glowing starter glass, then stand still and hold **E** to fit it. Your face appears in the glass.
2. **Fit three more pieces.** Use the same controls for each. Upstairs opens after the first piece or 25 seconds. A rival who frames you knocks loose the glass you carry; a wall-mirror catch can break off a fitted piece when your hands are empty. Pick up dropped glass before someone else does.
3. **Light the mirror.** With three pieces fitted, stand in the golden light in the upstairs Ballroom and hold **E** for 2.5 seconds. Anyone can stop you, and the mirror remembers half of what you had. At 3:30 the most pieces fitted wins.

**Every portrait pays.** The guest you frame is dazzled (slower, unable to raise) and you get four seconds of speed.

**The Bluff.** Press **Q** to leave a porcelain double where you stand and vanish for a moment. A rival who frames the double shatters it, is dazzled for longer and drops their glass. It returns every 16 seconds.

**The house stirs** at 0:30 and every 38 seconds after, with a three-second warning. **Candles Out** darkens the manor. **Gilded Glass** puts a piece worth two on the floor. In the **Silver Hour** any portrait breaks a fitted piece. Results hand out Master Bluffer, Sharpest Eye and Light Fingers.

| Action | Control |
| --- | --- |
| Move or run | WASD, hold Shift to run |
| Look and zoom | Mouse, right drag or arrow keys, mouse wheel |
| Change camera | V for eye level or follow view |
| Pick up, fit or light | Tap E to pick up, hold E while stationary to fit or light |
| Frame a rival | Stand still and hold Space or left click for 0.6 seconds. Move to cancel |
| Bluff | Q |
| Gamepad | Sticks move and look, A jump, X use, triggers frame, B or RB bluff, Y map, Start menu (menus still need a pointer) |
| Touch | Left stick moves (push to the rim to run), drag elsewhere to look, Frame, Use, Jump and Bluff buttons |
| Jump, map, standings, menu | J, M, hold Tab, P or Escape |

**Points Soirée** keeps the original three-minute scoring game: +1 for a direct catch, +3 through a wall mirror. **More ways to play** has Explore alone, a full house of 31 bots and the Silver Salon duel. Bots walk to glass and pause after each piece, so a solo race lasts about a minute and a half.

## Details in the house

- **Names.** Other guests show a small name label within about 8 m. Walls hide it and mirrors never show it. Your own guest has none.
- **Guest book.** The lobby roster is a page from the manor's guest book. The newest arrival is softly highlighted.
- **Last winner.** An oil of three guests toasting a restored mirror hangs left of the grand stair, over a brass plate: LAST WINNER · name. Online, each house keeps its own name until it closes. Solo, it lasts the session.
- **Spoiled the lighting.** If a wall-mirror catch knocked a fitted piece off someone lighting in the Ballroom, the results add one line naming the most recent spoiler.
- **Small things.** Guests clink like china when they bump. A hard landing rattles. Stand facing a wall mirror for three seconds in Explore alone or a lobby and your guest bows to its reflection. The kitchen tea set has a suspicious cup.
- **Title.** The title plays a short loop filmed from real play, over the illustrated cover. Choosing a guest shows that figurine floating beside the menu. Buttons give a faint tick on hover.

## Private houses

Use Node.js 22.23.1 or compatible and npm from this folder. A fresh checkout needs `npm ci`.

```sh
npm ci
npm run offline
npm start
```

Open [the local game](http://localhost:8787/). Choose **Play together** or **Shard Race → Play with friends**. Enter a name and leave the house code blank to host. Pick the game and optional bots, then share the invite or six-character code. The host starts, pauses, resumes or ends rounds. Without bots, two players are needed. Late joiners wait for the next round. A disconnected guest has 15 seconds to reclaim their seat.

Bots fill a race to four players or Points to twelve. The server accepts up to 32 people. Use a trusted network, or `HOST=127.0.0.1` for tests on one computer. Use matching client and server builds.

**Moderation is minimal.** The host can start, pause, resume and end rounds only. There is no way yet to remove, rename or block a guest, or to lock a house. Names are checked for length and characters, not words. Anyone with the code can join, so share links privately when streaming.

**On OpenGame.** Online play runs through the free Render service `glass-bluff-rooms` ([render.yaml](render.yaml)), built in with `VITE_MANOR_WS_URL` by the command in `opengame.json`. It sleeps after 15 idle minutes, and the first player waits up to a minute while it wakes. OpenGame hosts static files and runs no game server. On an `opengame.gg` address with no room server configured, the game hides its online menus and plays offline. To enable online play there, run this server on a public host behind TLS, set `ROOM_ORIGINS` to the game's exact origin, and build with `VITE_MANOR_WS_URL=wss://<host>/manor` (and `VITE_ROOM_URL=wss://<host>/rooms` for the Silver Salon). See [UPLOAD.md](UPLOAD.md).

## Art and audio

The Nocturne manor uses oak parquet, walnut trim, new furnishings and cinematic mirror and lighting effects. [Plum](atelier/Plum.blend), [Cobalt](atelier/Cobalt.blend) and [Amber](atelier/Amber.blend) share the same rig, lower body, hands and mirror socket. [The manifest](atelier/manifest.json) lists the bindings. For another guest, mount the head on Pear, collar on Chest and coat on Chest, Arm and Elbow. Export a surface kit, register its recipe and append its key without changing existing wire indices.

The [editable Blender mirror](atelier/MirrorGlass.blend) and [five GLB exports](apps/client/src/house/glass/) use the [hand mirror polygons](apps/client/src/house/mirror-shape.ts). The center and three rim sections share a socket origin in metres. Each has a silver face, bevel, broken edge and dark back. The brass cradle sits at floor level. The client adds the glint and pool separately, so they disappear on pickup. Any loose outer piece fits the next open slot. When a wall catch ejects fitted glass, the client follows that exact section from the frame to the server’s drop position.

Run `sh atelier/glass.sh` with Node 22 and Blender 5.2 on PATH to regenerate the editable scene and exports from the polygons. This overwrites the generated files. The [blockout](atelier/MirrorGlass-study.blend) shows the initial forms [on brass](evidence/glass/form-A.jpg) and [on parquet](evidence/glass/form-B.jpg).

The title loop is filmed from the game itself with `node tools/title-loop.mjs frames` (Playwright and Chrome; a virtual clock makes every frame exact). The winner painting is [legacy.webp](apps/client/src/house/legacy.webp), generated from the figurine references. The cover is [salon.webp](apps/client/public/salon.webp).

The waiting room plays `dir2-calm`. Racing uses `manor-bed`, with `manor-pressure` during sustained locks and Ballroom lighting. Points keeps its own score. Nearby footstep and third-party glass sounds check line of sight. **P** opens the menu; **Settings** there has the music, effects, ambience and mute controls. The seven recorded tracks are included in the standalone build. Only regenerating the music via `npm run music` needs the original AiStudios MP3s and FFmpeg.

## Trailer pricing

Run `npm run fal:check` from this folder to check the connected fal account’s estimates for five seconds of silent Kling 3.0 Standard video from an image or text. The [Node tool](tools/fal.mjs) reads `FAL_KEY` from the environment or the Git-ignored `.env` beside `package.json`. Keep it out of the browser and the standalone build.

The command uses public examples and calls only the [pricing estimate API](https://fal.ai/docs/documentation/model-apis/pricing). It sends no project media, submits no generation jobs and spends no credits. Estimates can change.

## Verification

- `npm run offline` checks TypeScript and rebuilds the served client and standalone HTML.
- `node --experimental-strip-types --test apps/client/src/house/guidance.test.ts` checks the Shard Race tips and replay behavior.
- `npm test` runs 57 gameplay tests. `npm run test:rooms` runs four socket suites including 32 links, host handoff, reconnection, shard theft, victory and rematch.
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
| Winner painting and plate, kitchen teacup | [curios.ts](apps/client/src/house/curios.ts) |
| Floating guest beside the picker | [showcase.ts](apps/client/src/house/showcase.ts) |
| Name labels over guests | `nameTag` in [view.ts](apps/client/src/house/view.ts) |
| Title loop capture | [title-loop.mjs](tools/title-loop.mjs) |

To change a furniture model, keep the matching `prop(kind, room)` entry, use the bounds in `dimensions` in plan.ts and put the origin at floor level, centred in X and Z. Front faces point toward +Z. The static material pass takes opaque geometry with normals, UVs, a single material color and an optional emissive accent. A replacement textured or animated asset needs a separate draw path. For a new avatar retain the `createActor` return shape with its root group, mirror socket and update function. The two current rigs share the same movement radius. The illustrated title is separate from the in-game renderer. [Cover prompt](sources/Title%20illustration.md) · [Third-party notices](apps/client/public/THIRD-PARTY-LICENSES.txt).

### Chandelier workflow

The browser reads the prebuilt [lustre.json](apps/client/src/house/lustre.json). The generator packs a central stem and one branch with material indices. Three.js repeats the branch twelve times and batches the parts by finish. To change the generated geometry, edit the Python source and run `blender -b -t 2 --factory-startup --python atelier/lustre.py` from this directory. This regenerates both the Blender file and JSON. Save any hand edits in a separate Blender file before regenerating. Manual changes inside the Blender file have no automatic path back to the game.

### Collision and visibility

The simulation uses swept upright bodies. A guest has 0.39 m clearance from static surfaces and stays at least 0.94 m centre to centre from other guests at the same height. Stair height matters. Two guests directly above each other on different floors can move independently. The server processes contact in stable seat order. Active clients replay unacknowledged movement against their most recent authoritative snapshot.

The camera shortens its arm using the static boxes, neighbouring characters and a sphere swept along the camera path against indexed static triangles. Proxies still handle animated furnishings. The two mirror passes, soft floor reflection and graphics detail settings have no effect on player collisions. Loose cloth and handheld items can brush or overlap. Some decorative objects remain passable, including leaves and small tabletop accessories.

For a new solid, register a footprint and height in plan.ts and adjust its detailed model in the matching room builder. Use multiple parts for objects with openings. Extend the tour, walking checks and sight-line tests if you move a substantial furnishing.
