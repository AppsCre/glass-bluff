# Glass Bluff • Production plan
17 December 2026 · Proposed build 01 · Desktop browser · One court, two people, three portraits

**Build a little three-dimensional theater around a precise two-dimensional duel.** The defining shot is a stationary figure holding the wrong angle while their living likeness appears in someone else's glass. Spend the finest modeling, light, animation, sound and engineering on those two seconds. In a tiny video with sound off, a viewer should still recognize who was fooled.

[Camera and latency lab](production/Studio.html) · [Six tactical situations](design/Salon.html) · [Creative vision](PLAN.md) · [Player study](PLAYTEST.md) · [First research](RESEARCH.md) · [Original material](sources/Glass%20Bluff%20-%20Original%20Notes.md)

**Status.** This is the implementation brief, written before production. The geometry, a Three.js projection calculation, planning interface and proposed TypeScript interfaces have checks. No playable build, finished art, audible mix, hosted service, measured frame rate or human outcome is claimed. All new values, roles and methods are proposed. The brief refines the earlier Canvas presentation choice. Preserve the original documents.

## Start here

| Read | Use it for |
|---|---|
| [01 · Court and renderer](production/01-COURT.md) | World map, dimensions, camera, mirror coordinates, pass order, lighting, shaders, fidelity tiers |
| [02 · Rules and controls](production/02-RULES.md) | Simulation, movement, geometry, event ordering, training opponent, deterministic cases |
| [03 · Art and motion](production/03-ART.md) | Art direction, original models, material recipes, rigging, particles, visual noise, asset pipeline |
| [04 · Sound](production/04-SOUND.md) | Foley recording recipes, cue sheet, interactive texture, mixing, timing, accessibility, listening tests |
| [05 · Player experience](production/05-EXPERIENCE.md) | All screens, instruction, interface, HUD, rematches, accessibility, user-visible failures |
| [06 · Online and service](production/06-ONLINE.md) | Protocol, client prediction, authority, timing, invitation flow, operations, failure recovery |
| [07 · Integration and release](production/07-DELIVERY.md) | First build sequence, capacity and performance tests, proof, packaging, jam and maintenance |
| [08 · Research record](production/08-RESEARCH.md) | Official sources, engine decision, assumptions, original measurements and experiments |
| [Shared settings](production/baseline.json) · [Types](production/contracts.ts) · [Check](production/check.mjs) | Machine-readable draft for the modules to agree on before code splits |
| [Asset list](production/assets.csv) · [Cue list](production/sound.csv) | Work to commission, source, integrate and verify. Every row begins planned. |

## Direction to preserve

A hush of cloth and one small latch tell you your friend has planted. Through the gilt Fan frame, their profile separates from the smoked backing. Your own reflection is starting to close too. You stay. The air draws in, the glass takes an impression, and for a fraction of a second both figures are perfectly still. A silver path explains the catch in reverse. The portrait slips into the third brass mount. The rival is already asking for another set.

**Acceptance image.** At play scale the two clasp silhouettes, raised arm, three framed panes and two traversable corridors read before the decorative details. At still-image scale the same scene rewards inspection with beveled edges, polished thumb wear, stitching, different grain on end cuts, printed paper fibers and a recognizable captured face. During motion nothing sparkles by accident. On laptop speakers the warning is unmistakable under the busiest footsteps. Losing lets you name the angle.

**Five project decisions**

1. Three.js WebGL 2, TypeScript and Vite. One orthographic camera over a genuine 3D room. Blender and glTF for hero assets. A browser-native HTML interface and Web Audio. Keep Canvas for a rule debugger and the design studies. No duplicate production renderer.
2. Make the physically correct **contact** the source of truth. A spectator camera and a player's viewing point disagree. Use a silver ledge over each upright wall pane, a live mirrored likeness at the computed contact and a larger hand insert. Keep the room reflected in its material, never show a second, contradictory player.
3. A pure 60 Hz rules package runs in tests, practice, local human trials and a Node room process. No dynamics engine, pixel sampling, runtime AI call or physics middleware in the verdict.
4. A complete first-to-three online friend duel is the main product. A labeled local house opponent plays the same rules. One shared-screen debug harness permits human comparison before hosting. Keep the release roster to Lark and Fox.
5. Budget for a small number of authored, exceptionally legible assets. Plan for recorded mechanical Foley and tactile, nonmusical ambience. No paid service, asset acquisition, account access, game build, server provisioning or publication follows from this planning brief.

## Production ownership

Assign **work packages**, not a permanent army. One lead integrates. A practical rotation uses the lead and up to three specialists at once. No other agent needs to edit the lead's entry points. Paths below describe the future source tree. All agents receive this guide, [baseline](production/baseline.json), [contracts](production/contracts.ts), their chapter and the acceptance examples.

| Owner | Exclusive future paths | First independent research question | First delivery and proof |
|---|---|---|---|
| Lead / integration | root config, `packages/contracts`, `apps/client/src/main.ts`, composition, build lock, release | Which pinned dependencies and host SDK actually work inside the target frame? | Anonymous boot, synthetic view/proof fixtures, type and test jobs, one command per task |
| Rules | `packages/rules`, `maps` | At what distances do width, turn rate and corner clearance overpower a read? | Board loader, pure step, both sight legs, tests for ticks 29–30 and mirrored sides |
| Renderer | `apps/client/src/render`, shader sources | Can the side contact and face survive minimum size and a fast cancel in motion? | Same five scenes with proposed ledge and a physical mirror comparison, pass counts and timings |
| Environment | `art/court`, `content/court` | Which real joinery, period proportions and materials carry across the room? | One Fan corner at play distance and close-up, collision overlay, then the matching room |
| Character and animation | `art/cast`, `content/cast`, `apps/client/src/cast` | Which two hand poses communicate aim in all eight directions? | Shared sockets and rig, one complete cancellation cycle, matched character silhouettes |
| Sound | `sound/masters`, `content/audio`, `apps/client/src/audio` | Which real materials suggest a portrait being taken without a weapon sound? | A/B takes for warn, cancel and catch, in-engine event harness, levels and listening record |
| Interaction | `apps/client/src/ui`, `apps/client/src/input`, `content/ui` | What can someone explain after the first silent loss? | Real keyboard and mouse path from opening to rematch, all empty and failure states |
| Practice | `packages/house`, `apps/client/src/lesson` | Does a rival that sometimes commits too soon teach a return without cheating? | CPU inputs through normal seam, practice reset, behavior traces with seeded choices |
| Service | `apps/rooms`, `packages/transport`, `apps/client/src/online`, infra templates | What is the actual remaining escape window for the slower seat? | Two connected clients, ordered events, rejoin, recorded latency matrix without private data |
| Independent QA | `tests/acceptance`, `tools/audit`, `evidence` | Which new assumptions break when the board is viewed, heard or joined differently? | Separate test oracles, blind observation, frame and sound comparisons, signed-off or failed candidate ID |

**Sequence.** Lead first freezes units, sample epochs, map, stubs and fixture runner. Parallel A covers rules, renderer and connection risk. Parallel B covers environment, cast and sound once camera and event IDs hold. Parallel C covers interaction, practice and network integration using the first finished assets. The lead connects each delivered piece continuously. Independent QA starts with the fixtures, then trades places with completed specialists. Never make the renderer wait on a costume or the lobby wait on final sound. The final candidate has no proxy art or silent placeholders.

**Freedom within a package.** Investigate credible primary references, demonstrate one materially different approach, then pick the better one on the same fixture. Write down sources, license implications, measurement, counterexample and decision. A specialist owns local technique, tooling and polish. Route any change to units, public interfaces, dependencies, rule values, player disclosures, spend or capabilities through the lead with a migration and test. Keep proprietary references out of the export. No specialist can approve their own final comparison.

**Copyable assignment**

> Read BUILD.md, the assigned chapter, and the shared settings and types. Stay within your assigned paths. Reproduce the relevant fixture before changing it. Research the open question using primary sources. Show two alternatives at the real camera, device or listening position. Deliver the chosen result through the public interface, tests, measured costs, source and rights notes, unresolved risks and the smallest reproduction of any failure. State what has never been tried. Do not publish.

## Integration memory

Future working records live outside the export. Keep `work/decisions.md` for creator direction and accepted changes, `work/requests.md` for original quotes, repeats and evidence, `work/<owner>.md` for current handoff, `work/gaps.md` ranked by player harm and `evidence/<build-id>/` for immutable receipts. Record the latest **verified** local launch path at the top of the handoff. The workspace currently has no Git repository. If version control is introduced, preserve these source files and isolate generated builds.

Seed the request register with the [six original sections](sources/Glass%20Bluff%20-%20Original%20Notes.md) and the 17 December requirements “END-TO-END”, “absolutely delicious audio”, “noise effects”, “individual agents” and “without being lazy on fidelity and grade”. Every status needs a corresponding playable path, capture or explicit planning label. A repeated defect reopens its whole class. Run one heavy GPU capture or timed benchmark at a time. Stop polishing an approach that fails twice for the same reason and change the technique.

**Handoff row** — owner · build or fixture ID · files · dependency versions · assumptions · sources and rights · what changed · how to see or hear it · new tests and known failures · bytes and timing delta · independent reviewer · next action.

## Release boundary

Aim for the [OpenGame duel deadline](https://opengame.io/rules) with one polished, verified room. The [delivery plan](production/07-DELIVERY.md) separates that attempt from the full production program. Long term, pairs, four-way, trios, delayed viewing and two additional courts retain their tests in [the vision](PLAN.md#9-the-whole-game-after-the-duel-earns-it). Expand only after strangers voluntarily rematch and counter a bluff. The one thing to learn first is whether a person who sees the wrong angle being held wants to take the risk.
