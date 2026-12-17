# 02 • Deterministic play and input

[Guide](../BUILD.md) · [Draft API](contracts.ts) · [Values](baseline.json) · [Online ordering](06-ONLINE.md)

## Module boundary

The same TypeScript rules run under Node and in a browser. No Three, DOM, sound, sockets, animation callbacks, global randomness or wall clock inside a step. Use doubles with explicit tolerances, normalize angular wrap and consistently order array iteration. Keep the server authoritative. Compare deterministic fixture outputs on shipped runtimes, allowing only documented numerical tolerance on presentation. Do not promise cross-engine bit identity for transcendental math.

Inputs are intent. State is the board. Events are edges. A view belongs to a seat. An epoch identifies set, round and reconnect attempt. Use monotone match ticks, never wall milliseconds, in gameplay. A tick represents one full 1/60 s interval. Advance a fixed accumulator, retain fractional render time and cap local catch-up at five steps. If the local render tab falls badly behind online, request state instead of replaying seconds of stale movement. Pause the solo clock on visibility loss.

## Input adapter

- Sample physical keys, pointer coordinates and action transitions into one record per tick. WASD or arrows, mouse pointing, primary button or Space raises. Optional Q/E or remapped key pair rotates desired bearing. Last deliberate device wins. Ignore repeated keydown toggles. Release pointer capture, keys, toggle and queued actions on blur, lost capture, overlay, transition or disconnect. A fresh press arms the next round.
- Directions east and south are positive. Normalize diagonals. Opposed and wall-blocked movement attempts still cancel a plant. Latch even an intervening press and release within one step. A release followed immediately by re-press must produce at least one down tick. Keep the last bearing when the pointer sits at the center. Encode aim as round(wrapped radians × 65536 / 2π) modulo 65536. Recover 0 through 65535 only.
- Holding raise while moving queues opening on the first quiet tick. In toggle mode movement clears the toggle entirely. Input while a modal owns focus never enters the simulation. A toggle can be used with the alternative keyboard turn keys. Test both mappings with opposite key order, a resized canvas and a mouse dragged outside.
- Human and house code pass the same validation. Keep desired aim private while down. Freeze the public last-facing marker or use visible walking direction for locomotion. A low hand must never telegraph a hidden cursor.

## One tick, in order

1. Confirm a live epoch. Take both players' accepted inputs for this tick. Resolve stale or missing intent as specified by transport. Collect both intended displacements before mutating positions.
2. Moving, releasing or invalid focus cancels the player's lock and raise. Travel 4/60 m per full step. Move disks against the inset room and nearest points on solid rectangles. Use swept disk versus edges and rounded corner arcs, advance to first contact, then slide the remaining motion along the tangent. Cap iterations, keep the last legal point on failure. Avoid the diagonal error from square-expanded corners. Reject nonfinite data.
3. For body contact, solve relative disk motion to first time of contact. Remove only closing normal motion. Never displace a planted body. When both move, share correction symmetrically and recheck obstacles. Handle degenerate coincident positions with previous separating vector and a deterministic axis as a last resort. Test order independence and no spawn overlap. Cosmetic animation never moves a root.
4. On the first quiet raise tick set bearing from current aim and public opening to one. Turn on later raised ticks by at most 1.5° along the shortest arc, with an explicit sign convention at exactly 180°. Opening ticks 1–10 cannot accumulate. The next eligible tick is hold tick one. An uninterrupted new plant scores on its 40th tick. A release wins over completion.
5. Build direct and one-pane paths for each planted player from the same resolved positions. Check the angular distance to the **first** leg, with a closed 12° half field. Do not measure facing toward the actual body through cover. No distance bonus. Neither clothing nor a hand mesh is an occluder.
6. Continue the same subject and path while legal. Recompute the moving contact every step. If invalid discard the old lock and leave that tick empty. Acquire anew on a subsequent tick. Fresh selection sorts by angular error, then D, N, W, E, then seat. Compare tiny errors with a documented tolerance. Show the chosen symbol. There is never more than one simultaneous lock per person.
7. Count valid steps. Emit acquire once at one, incoming warning once at six, and a stop on break. Maintain an incoming visual state for its whole valid interval. Both holds reach verdict before either player is reset. Check one finish, both finishes, then timeout at the end of the last live step. Only one score mutation per epoch. Create an immutable proof before changing pose.
8. Publish a seat-specific state and allowed cues. Enter the reveal with no live movement. A point advances one portrait. A simultaneous finish or timeout advances the shared blank count once. First to three, or three accumulated blanks produce a draw. After each reveal, exchange sides with fresh inputs. Keep scores and existing blank count on a reconnect, and use a new attempt ID. Rematch is a new set.

## Geometry oracle

For a mounted wall whose fixed coordinate is w on axis i, reflect B by setting B′[i] = 2w − B[i] and leaving the other coordinate alone. The contact parameter is (w − A[i]) / (B′[i] − A[i]). Reject degenerate, back-face, nonfinite or outside-segment cases. Compute contact P on the wall. Require the other coordinate strictly inside the silver span by epsilon. Require both A–P and P–B free of closed obstacle rectangles, including tangencies. Direct tests just A–B. Use interval clipping with a parallel-slab branch. A visible endpoint at the silver seam is allowed. Other frame, wall and cap collisions reject. The initial axis-aligned rectangle does not need a mesh raycaster.

A candidate represents a legal visible likeness, with the hand's angular test applied separately. A wall mark can exist before a player raises. A bright closing frame requires a live eligible lock. Tie an acquisition to (seat, subject, route, since), never to a floating coordinate.

## Assertions to automate before final art

| Case | Expected |
|---|---|
| Both initial positions | No D/N/W/E route in either direction. |
| (5.5,7.5) to (10,10) | D only. Hold bearing toward (10,10) through the full two-meter traverse in the study. |
| (5.5,7.5) to (14.5,7.5) | N only at (10,0). Swap roles, same contact. Moving the first player east breaks at step 8. |
| (5.5,7.5) to (1.5,6.25) | W only, contact y ≈ 6.517857. Reflect x about 10 to test E. |
| (7,1) to (7,3) | North cap fails. Direct still possible. |
| (6,4) to (14,4) | Direct tangency fails. Test ± epsilon perturbations and a parallel segment. |
| Hold at 29 then press movement against a solid | Own count clears even if blocked. Opponent still scores if their path remains. |
| Both reach 30, one reaches 29, timeout boundary | Double on equal, sole winner on earlier, valid final step beats timeout. |
| Two choices tie, retained choice disappears | Stable declared order, no stolen progress. Break has one empty step. |
| Wrap aim 359°→1°, idle 120 Hz redraw, render stalls | Short turn, no duplicate events, no render-dependent outcome. |
| Packet permutations within deadline, duplicate proof, spectator projection | Same score. No private aim or partial count in another live seat's view. |

Run generated sweeps over legal horizontal reflections, exchanged seats, arbitrary finite points, endpoints, overlaps and long walks. Validate paths using an independent segment-intersection oracle. Include golden failures by shifting one cap and swapping the order of scoring and movement. The suite must reject each deliberately bad fixture. Keep the existing [study audit](../design/measure.mjs) independent of production code.

## House and lesson

Construct a visibility graph of walkable marks around corners with at least radius clearance plus tolerance. Validate each edge by disk sweep. Include the carpet crossing, both flanks, two escape steps and both starts. Replan on obstruction or lack of progress. Movement choices come from the same quantized axes as a keyboard. Avoid a waypoint dead zone smaller than a step.

House rival states are approach, show, hold, abandon, flank and reset. Poll a delayed public observation, initially 250–400 ms old, with a seeded choice stream. Store the last two public responses this set. First show a readable carpet crossing. On a repeat sometimes turn back toward Crown. If the human watches Crown, sometimes finish the crossing. On an incoming threat compare time to nearest sight break against an uncertain estimate. Permit a bad commitment. Do not read a human cursor, choose a perfect future position or change physics with difficulty. Compare seeded runs for normal scores and deliberate mistakes. Provide a labeled CPU, never a fake online seat.

The lesson reuses physical fixtures. Mannequin crosses, pauses long enough for the first catch, then moves behind the dais into Crown position. Show one contextual instruction at a time. The third station reverses roles and invites an eastward step. Reset the station after failure, suppress scores, let the player skip or replay. Never include coached attempts in spontaneous-discovery counts.
