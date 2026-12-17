# Glass Bluff • Bellweather Manor Audio & Adaptive Music Plan (`dir1` + `dir2`)

> **Revision 2 (Bellweather Manor Architecture):** Updated from the original 24-second Silver Salon duel plan to fit **Bellweather Manor** (continuous 18-room, two-story, up-to-32-player world) while preserving full compatibility with **The Silver Salon** classic duel mode. All five Lyria 4 stems are processed, verified, and wired via a decoupled Layer 1 music engine so future manor remodels never break audio.

---

## 1. Five-Layer Audio Architecture

The full mansion audio system is organized into five independent layers with separate buses and user volume controls:

1. **Layer 1 — Adaptive Music *(implemented now)***: The five synced `dir1` and `dir2` loops, personal zero-radar state machine, linear complementary stem crossfades, and non-compounding ducking (`apps/client/src/music.ts`, `apps/client/src/manor-audio.ts`).
2. **Layer 2 — Environmental Ambience *(scaffolded bus + roadmap below)***: Persistent acoustic identity and reverb character per room across all 18 rooms of Bellweather Manor (`packages/manor/plan.ts`).
3. **Layer 3 — Physical Interactions *(roadmap)***: Surface-accurate footsteps (stone, wood, carpet, stairs, tile) and physical prop/furniture sounds (doors, beds, velvet, glass).
4. **Layer 4 — Spatial Multiplayer Audio *(roadmap)***: 3D distance/direction for other guests’ footsteps and mirror actions, plus wall/floor/doorway occlusion.
5. **Layer 5 — Competitive Feedback *(protected, active)***: Zero-latency `warn`, `acquire`, `hold`, `catch`, and `break` cues that automatically duck the music bus without ever compounding.

---

## 2. Verified Source Audit & Built Loop Assets

Rebuilt reproducibly from [`AiStudios/`](AiStudios/) via [`tools/build-music.mjs`](tools/build-music.mjs) into `apps/client/public/audio/music/*.m4a` and typed manifest [`apps/client/src/music-manifest.ts`](apps/client/src/music-manifest.ts):

### Critical Sync & Mixing Corrections (Independently Verified)
1. **Universal `+47.00 ms` alignment offset (zero drift):** Bandpass waveform correlation (`200–1500 Hz`) confirmed that **all three** Lyria 4 multi-turn edits (`dir1-stalk`, `dir1-pressure`, AND `dir2-calm`) lag their Turn 1 anchors by **`+47.00 ms`** with **`0.00 ms` drift** across the entire track. Trimming `0.047 s` aligns every stem to **`0.00 ms`** post-build.
2. **Mutually exclusive mix-downs — NEVER stack additively:** `dir1-pressure` already contains `dir1-thriller` (`corr 0.99`), and `dir1-thriller` contains `dir1-stalk`. Mixing `0.75 + 1.0` additively boosts RMS by ~`+4.6 dB`. All transitions **within a bank** use **linear complementary crossfades** (`gainA = 1 - t`, `gainB = t`) so coherent waveforms stay flat at `0 dB` with no equal-power `+3 dB` mid-fade hump.
3. **Decoded PCM budget discipline (`<= 32 MiB` cap):** Keeping all 5 loops decoded simultaneously takes `~37.4 MiB` at 48 kHz stereo float32. Instead, `MusicEngine` caches the compressed `.m4a` `ArrayBuffer`s (~`983 KiB` total) in memory and keeps **only the active bank** decoded (`dir2 = 15.62 MiB` or `dir1 = 21.75 MiB`), pre-decoding the incoming bank in ~30 ms during the transition filter sweep and evicting the outgoing bank afterward — leaving `>10 MiB` free for room ambiences and Foley.

### Built Assets Table (`node tools/build-music.mjs`)

| Stem ID | Bank | Source Window (8 bars) | Loop Len | Encoded (`.m4a`) | Decoded PCM | Loudness | True Peak | Post-Build Sync |
|---|---|---|---:|---:|---:|---:|---:|---|
| `dir1-stalk` | `dir1` (~97 BPM) | `2.627s → 22.422s` (`+47 ms` trim) | `19.795 s` | `178.9 KiB` | `7.25 MiB` | `-19.5 LUFS` | `-4.6 dBTP` | `0.00 ms` vs anchor |
| `dir1-thriller` | `dir1` (~97 BPM) | `2.580s → 22.375s` (anchor) | `19.795 s` | `199.0 KiB` | `7.25 MiB` | `-18.0 LUFS` | `-1.5 dBTP` | Anchor (`0.00 ms`) |
| `dir1-pressure` | `dir1` (~97 BPM) | `2.627s → 22.422s` (`+47 ms` trim) | `19.795 s` | `198.2 KiB` | `7.25 MiB` | `-17.5 LUFS` | `-2.1 dBTP` | `0.00 ms` vs anchor |
| `dir2-groove` | `dir2` (90 BPM) | `2.715s → 24.045s` (anchor) | `21.330 s` | `214.3 KiB` | `7.81 MiB` | `-18.1 LUFS` | `-2.4 dBTP` | Anchor (`0.00 ms`) |
| `dir2-calm` | `dir2` (90 BPM) | `2.762s → 24.092s` (`+47 ms` trim) | `21.330 s` | `192.6 KiB` | `7.81 MiB` | `-19.5 LUFS` | `-4.0 dBTP` | `0.00 ms` vs anchor |
| **Totals** | — | 45 ms overlap-add splice | — | **`983.1 KiB`** | **`15.6 / 21.8 MiB` active** | — | **`<= -1.5 dBTP`** | Verified |

*EQ chain:* `32 Hz` high-pass on all 5 stems + `-2.5 dB` wide bell at `3.2 kHz` (`Q = 1.0`) on `dir1-*` to keep the 2–6 kHz warning/Foley band clear on laptop speakers.

---

## 3. Personal, Zero-Radar Music State Machine (Bellweather Manor)

In a 32-player continuous manor, **each player’s soundtrack is 100% independent** and **never reacts to unseen players’ proximity** (so music never acts as a hiding-spot radar).

Driven by [`apps/client/src/manor-audio.ts`](apps/client/src/manor-audio.ts) using only visible/personal signals (`active`, `paused`, `alone`, `hasTargetInView`, `raised`, `locking`, `danger`, `caught`):

| Personal Situation | Music Mood | Active Stem | Transition & Hysteresis |
|---|---|---|---|
| **Title screen** | `title` | `dir2-groove` | Fade in `600 ms` on first gesture. |
| **Lobby / Party modal / Joining** | `lobby` | `dir2-calm` | Linear beat-synced crossfade `dir2-groove → dir2-calm` (`700 ms`). |
| **Exploring alone** (`agents.length === 1`) | `explore` ↔ `silent` | `dir2-calm` or silence | Cycles gently between ~42 s of `dir2-calm` and ~28 s of intentional silence so mansion ambience breathes. |
| **Calm roaming (multiplayer/bots)** | `explore` ↔ `silent` | `dir2-calm` or silence | Starts in `explore`, exhales into quiet stretches after ~45 s without sightings. |
| **Hunting / mirror raised / post-sighting cooldown** | `stalk` | `dir1-stalk` | Raising mirror or losing sight of a rival holds `stalk` for `12 s` before exhaling back to `explore`. |
| **Rival spotted in sight or mirror** (`aim` / `view.focus`) | `encounter` | `dir1-thriller` | `450 ms` linear crossfade from `dir1-stalk` (or LPF bridge from `dir2`). Holds `3.5 s` after breaking sight before dropping to `stalk`. |
| **Actively locking (`p.lock > 0`) OR incoming warning (`danger`)** | `pressure` | `dir1-pressure` | Crisp `220 ms` linear crossfade to `dir1-pressure`. Holds `2.0 s` after danger/lock clears. |
| **Capture (`catch` / `break`)** | Duck event | Current `dir1` stem held | Instant `-9.5 dB` + `LPF 650 Hz` (`30 ms` attack, `1.8 s` hold), then releases smoothly into `stalk`. |
| **Pause / Settings / Tab Hidden** | Duck / Suspend | Active stem held | Pause: `-6 dB` + `LPF 750 Hz` (`200 ms`). Tab hidden: mute cleanly with `150 ms` fade back in. |

### Horizontal Bridge (`dir2` 90 BPM ↔ `dir1` 97 BPM)
Never let `dir2-groove` and `dir1` rhythms overlap:
1. Outgoing bank sweeps `LPF` down to `420 Hz` and fades gain to `0` (`320–500 ms` — fast on sudden encounter/pressure, lush on calm exhale).
2. Brief `120–240 ms` breath (skipped to `40 ms` on urgent `danger`!).
3. Incoming bank starts cleanly on beat 1 with `LPF` opening smoothly (`180–650 ms`), then outgoing bank’s decoded `AudioBuffer`s are released.

### Classic Silver Salon Mode Mapping (`apps/client/src/main.ts`)
Uses the exact same `MusicEngine.setMood()` API:
- Home → `title` (`dir2-groove`)
- Lobby / Lesson / Inspect → `lobby` (`dir2-calm`)
- `countdown` (2 s) → `silent` (LPF sweep breath before tick 0)
- `live` → `stalk` (0–8 s) → `encounter` (>8 s or active hold) → `pressure` (match point `max(scores) === 2` or `<= 8 s` left or `incoming`)
- `reveal` → `catch` duck (`-9.5 dB`, `LPF 650 Hz`)
- `result` → `title` (`dir2-groove`)

---

## 4. Web Audio Bus Graph & Non-Compounding Ducking

```text
[SFX / Foley voices] ─────────────────────────────► sfxGain ──────┐
[Room Ambience beds (Layer 2)] ───────────────────► ambienceGain ─┼──► masterGain ──► limiter ──► destination
[Music: dir1/dir2] ► bankLPF ► musicDuckGain ─────► musicGain ────┘
```

- **Independent Controls (persisted in `localStorage`):** Master/Effects (`volume`), **Music** (`music`), **Ambience** (`ambience`), and **Mute**. Setting Music to `0%` cleanly stops active music source nodes (zero CPU/voices).
- **Non-Compounding Ducking Arbiter:** Active duckers are stored by key (`warn`, `hold`, `catch`, `pause`, `time`) and resolved via `min(gain)` and `min(lpfHz)` — repeated warnings never stack or crush the mix.

| Ducker Key | Gain Trim | LPF Cutoff | Attack | Release |
|---|---:|---:|---:|---:|
| `warn` | `-4.5 dB` | `2,800 Hz` | `15 ms` | `220 ms` |
| `hold` | `-2.5 dB` | open | `60 ms` | `180 ms` |
| `catch` / `double` | `-9.5 dB` | `650 Hz` | `30 ms` | `400 ms` (after `1.8 s` hold) |
| `time` | `-6.0 dB` | `900 Hz` | `50 ms` | `400 ms` |
| `pause` | `-6.0 dB` | `750 Hz` | `160 ms` | `220 ms` |

---

## 5. Roadmap for Layers 2–4 (Bellweather Manor 18-Room Acoustic Map)

Mapped directly to the 18 room names in [`packages/manor/plan.ts`](packages/manor/plan.ts) so future manor updates can plug room acoustics straight into the `ambienceGain` bus and `Sound` reverb sends:

| Acoustic Zone | Manor Rooms (`plan.ts`) | Floor Material | Reverb Character | Persistent Ambience Character |
|---|---|---|---|---|
| **Grand Stone / Atrium** | `Entrance Hall`, `Ballroom`, `Moon Gallery` | Polished marble / stone | Long bright tail (`1.1–1.4 s`) | Expansive hall air, distant stillness |
| **Timber / Stairwell** | `Grand Stair`, `Upper Landing`, `Service Stair` | Hardwood treads & oak rail | Open vertical reflections (`0.9 s`) | Subtle wood creak, vertical draft |
| **Warm Wood / Study** | `Library`, `Reading Room`, `The Study`, `Music Room`, `Dining Room` | Carpet runner / parquet wood | Short warm damped (`0.4–0.55 s`) | Absorbed room hush, faint hearth/timber settle |
| **Soft Intimate Textile** | `Blue Chamber`, `Rose Suite`, `Guest Chamber`, `Drawing Room`, `Linen Room` | Soft velvet / rug | Very dry, intimate (`0.28–0.38 s`) | Quiet fabric hush, pillowed acoustics |
| **Glass & Foliage** | `Winter Garden` | Stone flagstone | Crisp high-mid flutter (`0.75 s`) | Soft rain on glass panes, gentle leaf rustle |
| **Hard Utility / Tile** | `Kitchen`, `Bathing Room` | Ceramic tile / slate | Bright slapback (`0.5–0.7 s`) | Subtle copper/hearth hum (`Kitchen`), porcelain/water air (`Bathing Room`) |

*Next-phase hooks to build when the manor layout stabilizes:*
- **Layer 2:** Swap the single fixed `air` noise in `audio.ts` for a room-zone ambience crossfader keyed by `roomName` (already passed into `manor-audio.ts`!).
- **Layer 3:** Replace `Math.abs(p.x) < 2` in `play.ts` with a `surfaceAt(roomName, onStairs)` lookup + furniture/door/bed physical interaction triggers.
- **Layer 4:** Add `PannerNode` (HRTF / equalpower) for other guests’ footsteps & mirror raises, attenuated by distance + simple raycast occlusion through `walls` / `HEIGHT` floor slab in `packages/manor/plan.ts`.
