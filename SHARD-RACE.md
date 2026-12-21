# Shard Race — 3-Act Build & Playtest Guide

Shard Race is the main title action. Points Soirée remains available separately. Online rounds and rematches start from the host’s private house with a three-second countdown.

**"Build a mirror, then try to get away with winning in front of everybody."**

---

## Bluffs, portraits and house stirs

| Rule | Value (`packages/manor`) |
|---|---|
| Portrait | victim dazed 2.5 s (0.62x pace, cannot raise); framer rushes 4 s |
| Bluff (`Q`) | double stands 8 s, owner unseen 1.2 s, cooldown 16 s, needs a starter center |
| Framing a double | it shatters; the framer is dazed 3.5 s and drops carried glass |
| First stir / every | 30 s / 38 s, with a 3 s warning |
| Candles Out | 11 s of dark; bots only seek rivals within 7 m |
| Gilded Glass | one piece worth two fits, gone after 18 s if ignored |
| Silver Hour | 13 s where direct catches also break fitted pieces |
| Ballroom lighting | 2.5 s, drops any protection, keeps half its progress when interrupted |

Network protocol is version 6. The rooms server and the client must be built from the same commit.

In 40 simulated 4-bot races all 40 finished in the Ballroom, averaging 96 s (61 to 139 s), with about 5 interrupted lightings per race. This is bot play, not a human playtest.

## The 3-Act Match Loop

### 1. Opening — Earn Your First Reflection (4–8 seconds)
- Everyone spawns in the **Entrance Hall** holding an **empty brass frame** (`hasCenter: false`).
- **Starter center shards** light up along radiating, less-exposed routes (Drawing Room N/S, Study N/S, Grand Stair W/E, plus Music/Dining spare routes for bigger lobbies) so even the last guest has a fair, uncontested route.
- **One center per player, ever**:
  - Only an empty frame can claim a starter center (`E   Start your mirror` → `Hold E   Fit starter center`).
  - Once carrying or seated, you can never collect another center shard, and remaining center shards **stop highlighting** on your screen, compass, and map.
  - Empty-frame guests cannot raise to frame and cannot be caught while getting equipped; starter centers can never be stolen or knocked out, and do not count toward the 3 outer pieces.
  - When your center clicks in, your first reflection comes alive (`MIRROR ALIVE` chime + burst) and your mirror becomes usable.

### 2. Middle — Fight Over Outer Glass & Upstairs Lights Come On
- Downstairs outer glass (Entrance Hall Center, Drawing Room, The Study, Music Room, Dining Room, Grand Stair flanks) is active immediately once equipped.
- **Upstairs Lights Come On**: As soon as any guest fits their **1st outer piece** (or at 25s), a house-wide chime plays and **3 specific upstairs tactical rooms** ignite:
  - **Moon Gallery** (`0, 4.8, -11.5`) — close to Grand Stair, forces a carry across the exposed Upper Landing (Wall Mirrors 17 & 20).
  - **Reading Room** (`-15.5, 4.8, 0.0`) — farther West flank with 2 routes back.
  - **Rose Suite** (`14.2, 4.8, 3.0`) — farther East flank beside the Service Stair with 2 routes back.
- Downstairs outer shards & wall-mirror traps stay live so staying downstairs to grab or intercept is always a real choice.
- **Outer damage & scramble**: Direct catch knocks carried outer glass onto reachable floor; **wall-mirror catch** knocks 1 fitted outer piece loose as a real beveled mirror piece arcing onto the floor to steal.

### 3. Ending — The Ballroom Showdown
- Upfront cue: **`Complete your mirror. Light it in the Ballroom.`**
- Completing `3/3` outer pieces triggers a house-wide cue (`<Name> has a whole mirror · Stop them in the Ballroom!`) with **no wallhack marker tracking the leader**.
- **Ballroom** (Room 16, Upper Floor, `0, 4.8, 14.0`) has **3 wide doorways** (North from Upper Landing, West from Guest Chamber, East from Bathing Room), **2 separate staircases** (Grand Stair + Service Stair), and **Wall Mirror 14** right on its north wall reflecting straight onto the chandelier skylight!
- Hold `E` stationary inside the golden Ballroom skylight for **2.50 s** (`75` ticks):
  - Starting the channel fires a house-wide golden bell cue (`<Name> is lighting the mirror in the Ballroom!`).
  - **Direct catch** interrupts the attempt while leaving the `3/3` mirror intact to retry.
  - **Wall-mirror catch** (e.g., Ballroom Mirror 14) interrupts AND knocks 1 fitted outer piece loose (`3/3 → 2/3`) right onto the Ballroom floor!
  - Completing the hold wins **immediately**, showcases the **Winning Golden Mirror**, and offers a **one-click `Rematch now`** button with the same players.
- **Hard match cap**: `3:30` (`210 s`). At timeout, most fitted outer pieces wins; equal progress is a Draw (starter center does not count).

---

## Playtest Defaults & Dev Switches

Locked defaults for the 4-player playtest:
- **Fading**: OFF
- **Mirror-width growth**: OFF (uniform crisp `11°` capture cone; `?shardGrowth=1` re-enables exact dark-backing aperture growth)
- **Wall-catch fitted breakage**: ON (`?shardDamage=loose` switches to baseline loose-only)
- **Upstairs rollout**: ON (`?shardUpstairs=0` tests Ballroom finish on ground-floor shards only)
- **Dev menu toggle**: append `?dev=1`

### Run Live Playtest Server
```bash
npm run offline
HOST=127.0.0.1 npm start
# Open http://127.0.0.1:8787/ -> Shard Race -> Play with friends (or Race 3 bots solo)
```

Bots walk to glass and pause after each fitted piece (`BOT_REST` in `packages/manor/shards.ts`). The table below predates that change and the rules above.

### Original mode branch scripted 4-bot benchmark (10 rounds each — strictly separate from human playtests)
| Variant (4 Bots) | Ballroom Finishes | Avg Round | First Center | All 4 Equipped | First Outer | Drops/Rnd | Fitted Breaks/Rnd | Steals/Rnd |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 3-Act (`wall-breaks` + upstairs) | 10/10 | 34.4 s | 1.6 s | 3.9 s | 4.6 s | 2.90 | 1.40 | 1.00 |
| Ballroom-First (`wall-breaks`, ground shards only) | 10/10 | 42.5 s | 1.6 s | 3.9 s | 4.6 s | 4.30 | 2.00 | 1.60 |
| 3-Act (`loose-only` + upstairs) | 10/10 | 32.4 s | 1.6 s | 3.9 s | 4.6 s | 1.40 | 0.00 | 0.50 |
