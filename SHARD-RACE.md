# Shard Race — Prototype Audit, Arena Slice & A/B Playtest Plan

Branch: `mode/shard-race` inside isolated checkout `work/shard-race/` (root Bellweather Manor baseline untouched; unchanged Points Soirée remains playable separately).

---

## 1. Codebase Audit (Reusable vs. New vs. Contradictions)

### Already Reusable
- **Authoritative 30 Hz sim (`packages/manor/sim.ts`)**: `sweep`, `fits`, `canWalk`, `route`, `visible`, `contact`, `step` (18-tick / 0.6s stationary framing lock, 4s post-catch immunity, single-target-per-catch, reciprocal catches, tie-leaves-free).
- **Manor geometry & real wall mirrors (`packages/manor/plan.ts`, `apps/client/src/house/view.ts`)**: 18-room 2-floor layout with matching `Reflector` wall-mirror optics and physics planes.
- **Room server & client netcode (`apps/rooms/manor.ts`, `apps/client/src/online/manor.ts`)**: `/manor` WebSocket rooms, 6-char codes, 15s reconnect grace with per-seat secret token rotation, `ack` client movement prediction, optional bot fill, intermission + auto rematch.
- **Renderer, camera & audio (`view.ts`, `hand.ts`, `lens.ts`, `audio.ts`, `manor-audio.ts`)**: 3rd-person clearance camera, magnified hand lens HUD, ACES postprocessing, beam/halo catch traces, stereo-panned procedural WebAudio.

### Contradictions in Existing Baseline (Flagged & Resolved)
1. **Hardcoded 11° capture cone (`sim.ts:255`)**: `candidate()` used one global `aperture = Math.tan(11°)` for every guest. Replaced with `apertureFor(p, shardMode, growth)` using one agreed stage table `[8.5°, 9.8°, 11.1°, 12.4°]` shared by direct + wall-mirror capture checks, reticle aiming, and visual slot masking (while classic Soirée retains exact 11°).
2. **`Input.use` was one-shot edge-only (`play.ts:235`, `apps/rooms/manor.ts:97`)**: Both client and server cleared `use` after 1 tick, making a deliberate 0.8s stationary hold impossible without breaking drawer/seat toggles. Added `useHeld` (button bit 2 in `buttons: 0..7`) alongside rising-edge `use` (bit 0) plus a per-player pickup hold-lock so holding `E` to grab a shard never silently begins fitting until `E` is released and held deliberately.
3. **No mode/shard wire fields (`packages/manor/wire.ts`, `round.ts`)**: Extended `Person` with `fitted`, `carrying`, `fit`; extended `Round` with `mode` and optional `shard: ShardRoundState`; extended binary `snapshot`/`decode` (`VERSION = 3`, `STRIDE = 42`) with a compact shard tail sent only in Shard Race mode (classic Soirée remains `HEADER + people * STRIDE`).
4. **Single-piece hand mirror mesh (`apps/client/src/cast/index.ts`)**: Replaced the solid oval in Shard Race with a dark recessed cavity, brass divider ribs, 1 permanent center glass diamond, and 3 modular outer glass segments on the same plane (`y = 0.030`), plus a distinct loose crystal prop in the right hand (`arms[1].hand`) and a two-hand chest-level fitting pose.
5. **No catch-vs-fit atomic hook & Fading hardcoded in `round.ts`**: Split `step()` into `stepMove` + `stepCatch` so Shard Race resolves `move -> pickup/fit-tick -> catches -> catch damage (interrupts same-tick fit!) -> fit confirm -> win/draw` atomically, with Fading switched off and bathtub sanctuary / watch drawers disabled in Shard Race.
6. **Asymmetric Soirée spawns (`plan.ts:122`)**: Added 12 verified symmetric `SHARD_SPAWNS` facing the Entrance Hall Center pedestal (`9.96m` equidistant for 1v1; `10.5m` symmetric for 3–4p).
7. **Patrol-only bot AI (`sim.ts:437`)**: Built `shardBot()` in `packages/manor/shards.ts` using identical `Input` controls and `route()` graph to race for shards, flee to cover nooks to fit, cancel & evade when threatened, contest carriers/fitters (including via wall mirrors), and chase dropped glass.

---

## 2. Top-Down Arena Slice Sketch (Ground Floor, `y = 0`)

```
                       N (-Z)
       +----------------+----------------+----------------+
       | Music Room     | Grand Stair    | Dining Room    |
       | (-16, 0)       |   (0, 0)       | (+16, 0)       |
       |   [M3]         |  [M6]          |   [M4]         |
       |   ◆ P3 (-15,1) |  ◆ P5    ◆ P6  |  ◆ P4 (16,3)   |
       |   (piano)      |  (-5,1.5)(5,1.5) (tables)       |
       |                |  S3      S4    |                |
       |                | [M16]   [M19]  |                |
       +-----(door)-----+====(7.9m)======+-----(door)-----+ z = 7
       | Drawing Room   | Entrance Hall  |  The Study     |
       | (-16, 14)      |   (0, 14)      |  (+16, 14)     |
       |   [M5]         | [M18]    [M21] |  [M7]          |
       |  ◆ P1 (-15.6,  |  ★ P0 (0,12.2) | ◆ P2 (15.2,    |
       |        14.0)   |     CENTER     |       14.0)    |
       |       S1(-9.8) |                | S2(+9.8)       |
       |   sofa   sofa  |  sofa    sofa  |  globe   desk  |
       +----------------+----------------+----------------+ z = 21
                       S (+Z)
```

- **Opening**: Center pedestal `P0 (0, 12.2)` lights up immediately. Seats `S1 (-9.8, 14)` and `S2 (+9.8, 14)` are exactly `9.96m` away; `S3/S4 (±4.8, 2.8)` are `10.5m` away. After 4s (or immediately on center pickup), flanks `P1` (Drawing Room) and `P2` (The Study) light up (plus `P3–P6` for 3–8p and upper floor `P8–P9` for 9+p).
- **Verified Wall-Mirror Traps**: Grand Stair alcoves `P5 (-5.2, 1.5)` and `P6 (5.2, 1.5)` look tucked safely behind the Grand Arch partition (`visible() === false` from Entrance Hall `(±4, 10)`), yet are exposed to clean wall-mirror reflections via **Mirror 16** and **Mirror 19** (`contact() !== null`).

---

## 3. Concrete First Slice & A/B Plan

Compare both damage rules on the **same manor slice and starting setup** via the non-player-facing dev switch:
- **Variant A (Baseline)**: `?shardDamage=loose` — Direct and wall catches knock carried loose glass onto reachable floor; fitted glass cannot be broken.
- **Variant B (Preferred default)**: `?shardDamage=wall` — Same loose-glass drop first; if victim carries nothing, a **wall-mirror catch** knocks 1 fitted outer piece loose as a real neutral pickup (direct catch never breaks fitted glass; permanent center never breaks).
- **Optional Aperture A/B**: `?shardGrowth=0` vs `?shardGrowth=1` (test whether widening `[8.5° -> 12.4°]` snowballs the first leader).
- **Dev pause-menu switch**: append `?dev=1` to toggle Variant A/B and aperture growth live between rounds.

### Repeatable Run & Test Commands (inside `work/shard-race`)
```bash
npm test                  # 41 unit & bot-sim tests (Soirée + Shard Race + A/B rules + wire)
npm run test:rooms        # 3 live WebSocket server tests (32p Soirée + 3p Shard Race full loop)
npm run build             # Typecheck + production bundle
npm start                 # Serve at http://127.0.0.1:8787
```

### Scripted Bot Benchmark (12 rounds each — strictly separate from human playtests)
| Setup | Finishes | Avg Round | Avg First Fit | Drops/Rnd | Fitted Breaks/Rnd | Steals/Rnd | First-Leader Win % |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1v1 Baseline (`loose-only`) | 12/12 | 20.9s | 6.2s | 1.75 | 0.00 | 0.17 | 67% |
| 1v1 Preferred (`wall-breaks-fitted`) | 12/12 | 21.6s | 6.2s | 1.83 | 0.08 | 0.17 | 58% |
| 4p Baseline (`loose-only`) | 12/12 | 26.5s | 5.7s | 3.00 | 0.00 | 1.75 | 67% |
| 4p Preferred (`wall-breaks-fitted`) | 12/12 | 25.6s | 5.7s | 4.42 | 1.33 | 1.83 | 67% |
| 4p Preferred (`shardGrowth=0`) | 12/12 | 25.1s | 5.7s | 4.50 | 1.08 | 1.92 | 50% |

### Human Playtest Checklist (Still Required Before Shipping)
- Play 1v1 first (3 rounds Baseline, 3 rounds Preferred), then 3–4 humans (3 rounds each), without explaining controls beforehand.
- Record separately from bot telemetry:
  1. What players understood on sight vs. needed explained (pickup vs. hold-to-fit, empty vs. fitted slots, wall-break rule).
  2. Whether 0.80s stationary fit created genuine feint/bait/contest decisions or felt like dead stops.
  3. Whether the wider mirror (`8.5° -> 12.4°`) made the first leader feel unbeatable (if so, flip `?shardGrowth=0` immediately).
  4. Whether anything felt cheap (drop bounce distance, 4s post-catch immunity, third-party steals) and whether players asked for a rematch.
