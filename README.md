# Glass Bluff · Bellweather Manor

[Play on this computer](http://localhost:8787/) · [Standalone game](Glass%20Bluff.html) · [Browse all 18 rooms](evidence/rooms/index.html) · [Watch the 16-second tour](evidence/house-tour.mp4) · [Compare five rooms](evidence/compare.html) · [A banked catch](evidence/manor-bank.jpg)

The main game is a three-minute third-person portrait hunt in a two-storey mansion. Walk straight ahead through the entrance hall to find the grand staircase. Upstairs, cross the gallery into the linen room and take the service stairs back to the kitchen. The two stairways let you slip away and approach rivals from a different direction.

## Play

Open `Glass Bluff.html` in a desktop browser with WebGL 2 for the offline edition. The server edition adds human multiplayer.

| Choice | What happens |
| --- | --- |
| Enter the manor | Play immediately with 11 roaming computer-controlled guests |
| Play together | Host or join a house of up to 32 human players on the same network |
| More ways to play → Explore alone | Inspect both floors without opponents. Press P to visit a room, or use the left and right bracket keys to cycle through the house |
| More ways to play → Play with 31 bots | Fill the house with computer-controlled guests |
| More ways to play → The Silver Salon | Open the [original overhead duel and lessons](SALON.md) |

| Control | Action |
| --- | --- |
| WASD, Shift | Move relative to the camera, hold Shift to sprint |
| Mouse, right drag or left/right arrows | Turn. Drag with the right button if the browser releases the cursor |
| Scroll wheel | Adjust camera distance |
| Left click or Space | Stop and hold to collect a portrait. Move to cancel |
| J | Jump. Move toward a bed as you jump to land and bounce on the mattress |
| E | Use a nearby sofa, drawer or bath. Walk or press E to stand |
| M, Tab | Toggle the current floor map, hold Tab for scores |
| P | Open controls, invite people, adjust settings or leave. Multiplayer continues while the menu is open |

Face a rival or their image in a turquoise-edged mirror. Keep the same rival and route for 18 simulation ticks, or 0.6 seconds. The ring closes, your hand mirror holds the portrait, and you earn 1 point directly or 3 through a wall mirror. A framed guest stays mobile and has four seconds of protection. Simultaneous portraits of different guests count together. If two players finish on the same guest on the same tick, neither takes that portrait. Aim is horizontal with an 11° tolerance to either side. Looking up and down adjusts the view.

## The soirée and the Fading

Highest score after three minutes wins. Ties favour more wall catches, then fewer fades. Equal leaders share victory. A ten-second results screen precedes the next round. Explore alone has no round timer.

Your reflection starts at 30 seconds. A direct portrait restores at least 30 seconds. A wall catch restores 40. At eight seconds the dial cracks and the edge of the screen turns red. When the timer expires you lose two points, down to a minimum of zero, and reappear with four seconds of protection. Getting caught does not refill your own timer.

- Approach the front of a sofa. Seated guests can frame or be framed.
- Each desk and cabinet has one working drawer. Open it first to collect a six-second pocket watch, up to the forty-second cap. Everyone shares each drawer and its contents until the next round.
- Press E near the upstairs tub for eight seconds of sanctuary. Your reflection recovers up to four seconds toward the ordinary 30-second level. You cannot catch or be caught while protected. Leaving the room ends sanctuary early. The cooldown lasts a minute from activation.
- Jumping changes your elevation and interrupts a catch. Land before you raise your mirror. The Rose Suite canopy limits bounce height. Approach the Guest Chamber bed from the side to avoid the luggage.

## Start a network game

With Node.js 22.23.1 and npm installed, run these commands from the project folder. Skip the install and rebuild when using this workspace with its existing dependencies and compiled client.

```sh
npm ci
npm run offline
npm start
```

Choose **Play together** at [localhost on port 8787](http://localhost:8787/). Leave the code blank to host. New houses fill to 12 guests with labelled bots by default. Human guests replace bots as they arrive, with room for up to 32 people. Uncheck the bot option to play exclusively with friends. A single player in that mode can walk around while the match clock waits for a second guest. In the house press **P → Copy invitation**. A friend opens the link on the same network, enters a display name and selects **Join house**. The host can leave while other people keep playing. Rooms live in memory and close when the server stops. A lost connection reserves its seat for 15 seconds.

The local server binds to all interfaces by default. Use a trusted network. The server sees IP addresses. If the host computer has several network interfaces, use the printed address for the shared network. To limit the server to one computer run `HOST=127.0.0.1 npm start`. For client development, run `npm run dev` alongside the game server. Rebuild static files after editing. Restart the server after changing shared rules or layout.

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
| Avatar models and gait | [cast/index.ts](apps/client/src/cast/index.ts) |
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

## Verification

- `npm run offline` type-checks and rebuilds both editions. `npm test` exercises geometry, sight lines, movement, timing and bots for both games.
- `npm run test:rooms` runs the two-client duel test and 32 simultaneous WebSocket clients, including capacity, reconnection, seat reuse and score agreement.
- With Playwright available to Node, Chrome installed and the server running, `node tools/manor.cjs` checks the main and service stairs, a 32-character crowd, map, two-browser direct and wall catches, and the standalone edition. Individual scenarios are `visit`, `service`, `busy`, `party` and `offline`. Screenshots go to [evidence](evidence/).
- `node tools/geometry.cjs` checks the generated meshes for placement coverage, nonfinite vertices, protrusions at body height and overlapping rectangular faces. The scan checks substantial same-plane overlaps with different tints. It cannot rule out every possible artifact on curved surfaces.
- `node tools/camera.cjs` checks the camera near plane against the actual mesh triangles at 16 headings and four pitches at each tour stop, doorway and stair sample. [Clearance report](evidence/camera.json) · [Geometry report](evidence/geometry.json)
- `node tools/rooms.cjs` captures all 18 stops from the game. `node tools/gallery.cjs` verifies the gallery, and `node tools/walkthrough.cjs` records six silent in-game shots using FFmpeg. These tools require Playwright and Chrome. The film uses 24 captured frames per second and is not a device performance benchmark.
- `node tools/soiree.cjs` follows a full match, Fading, results and rematch in two local browsers. `node tools/interact.cjs` exercises all four interaction types. `node tools/shared-house.cjs` checks seats and drawers from a second client.
- After the browser checks, `node tools/atelier.cjs` tests the local [before and after viewer](evidence/compare.html) and captures two 1920 × 1080 views in Explore alone with the HUD hidden. Walking speed and frame timing can produce small differences in camera position between builds.
- [Local packaging report](evidence/opengame.json) covers the browser client. A static host alone cannot host multiplayer. The test server is local and has no public deployment.

The renderer prioritizes two full planar mirrors per view, including the targeted mirror. Other panes use a silver surface until selected. Mirrors do not recursively render each other. Movement is blocked by the house and furnishings. Guests must make room for one another in tight spaces. The 32-client capacity test measures networking on one machine. It does not establish frame rates across devices, public-network latency, or play balance.
