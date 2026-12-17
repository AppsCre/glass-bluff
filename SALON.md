# Glass Bluff · The Silver Salon

**[Play locally](http://localhost:8787/) · [Open the offline edition](Glass%20Bluff.html) · [See a catch through Crown](evidence/crown.png)**

Open `Glass Bluff.html` in desktop Chrome with WebGL 2 to play without a server. Choose **More ways to play → The Silver Salon** and then **Learn the mirrors** for a direct catch, a catch over the cabinet through Crown, and an escape. **Play the house** starts on Easy. Change to Normal in Settings. **Duel a friend** supports one keyboard in either edition and an invite link in the server edition.

## Play

Move with **WASD** or the arrow keys. Aim at the rival or their live image in a wall mirror. Stop, then hold **left click** or **Space**. You can also turn with **Q** and **E**. A closing gold ring shows your progress. If danger brackets appear around you, break the angle by moving behind cover. A tap to move cancels your own catch even when you push into a cabinet.

| Shared keyboard | Move | Turn | Raise |
| --- | --- | --- | --- |
| Lark, teal | WASD | Q and E | Space |
| Fox, vermilion | Arrow keys | Comma and period | Slash |

You have 24 seconds each round. After a short opening animation, keep one valid angle for half a second. First to three portraits wins. Simultaneous catches and timeouts leave a blank. Three blanks draw the set. Review the scoring angles from the results screen.

**Esc** opens settings. Local games pause. Invite games continue. Toggle-to-raise, reduced motion, higher contrast, volume and mute are available.

## Host an invite duel

The server serves the compiled game and handles both seats. This build uses a trusted local network. With Node 22.23.1 and npm, run the following from this folder on the host computer.

```sh
npm ci
npm run offline
npm start
```

Open [localhost on port 8787](http://localhost:8787/), choose **Duel a friend → Create a room**, and send the invitation to the second browser on your network. Press **Ready** in both browsers. If the host has several network interfaces, choose the address printed for the shared network. The server binds to all interfaces by default. Use `HOST=127.0.0.1 npm start` to restrict access to the host computer. The server sees client IPs. Rooms live in memory. A reload in the same tab can recover a seat within 15 seconds. Stopping the server closes its rooms.

## How the build fits together

- [Room dimensions and timings](production/baseline.json) and [interfaces](production/contracts.ts) are shared across the game.
- [Rules](packages/rules/index.ts) resolve both players at 60 ticks per second. Each valid wall route passes through a finite panel and clears every solid on both legs. [The house](packages/house/index.ts) uses the same movement and mirror inputs.
- [Court](apps/client/src/salon.ts), [materials](apps/client/src/materials.ts), [characters](apps/client/src/cast/index.ts) and [rendering](apps/client/src/renderer.ts) build the scene in Three.js. [Glass](apps/client/src/reflections.ts) renders the rival from the final leg of an eligible route, isolating the actor for clarity. Illustrated portraits mark collected points.
- [Client](apps/client/src/main.ts) handles input, lessons, match flow, options and review. [Web Audio](apps/client/src/audio.ts) synthesizes the room bed, stone and carpet steps, mirror sounds, warnings, capture and mounting. There is no recorded score in this version.
- [Rooms](apps/rooms/index.ts) run the authoritative match. [Network client](apps/client/src/online/index.ts) handles inputs, display and reconnection. The offline file embeds the local game, fonts, art and licenses.
- [Title illustration and prompt](sources/Title%20illustration.md) · [Third-party licenses](apps/client/public/THIRD-PARTY-LICENSES.txt) · [Original production brief](BUILD.md) · [Playtest plan](PLAYTEST.md)

## Rebuild and verify

`npm run build` type-checks and builds the server's static files. `npm run offline` also rebuilds the single-file edition. For live client editing, use `npm run dev` with the room server running on port 8787.

| Check | Scope |
| --- | --- |
| `npm test` | Geometry, movement, timing, outcomes and CPU behavior |
| `npm run verify` | Map analysis and camera projection against Three.js |
| `npm run test:rooms` | Two live socket clients and server decisions |
| `node tools/smoke.cjs` | Scripted desktop Chrome tests with the server running, the offline file built and Playwright available to Node |
| `opengame check . --json` | Optional local package inspection with the OpenGame CLI |

Browser scenarios can run individually by adding `practice`, `local`, `online`, `sizes` or `offline`. Screenshots go to [evidence](evidence/). For the two-client check, both browsers use the same computer. Real network latency, target laptop frame times, listening tests and play balance still need human evaluation. This is a local build with no public room service.
