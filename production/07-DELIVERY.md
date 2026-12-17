# 07 • From an empty directory to a judged build

[Guide](../BUILD.md) · [First player study](../PLAYTEST.md) · [Rules](https://opengame.io/rules) · [Jam](https://opengame.io/jam)

**Scope reality.** The original dates left roughly two days. On 17 December there is still no game, service or commissioned asset set. The full-fidelity target is ambitious even for a parallel team. The schedule below is a sequence of go/no-go decisions. It does not assume a submission, a budget for services, an available human tester or a finished build.

## 1. Bootstrap and rehearsal

The integrator starts from the workspace's design files. Preserve all of them outside the shipping directory. Use one npm workspace with a single lockfile. Proposed split follows.

```text
apps/client/       Vite HTML entry, src/main.ts, render, cast, ui, input, audio, online, lesson
apps/rooms/        Node server, health, validators, room clock, deployment template
packages/          contracts, rules, house, transport
maps/              versioned salon data, route fixtures and derived navigation
art/ sound/        master sources and rights records, never served directly
content/           approved runtime files and manifests, copied by allow-list
tools/ tests/      bake, asset audit, proof fixtures, UI, protocol and performance suites
work/ evidence/    human handoffs, capture receipts, decisions
dist/client/       static export with index.html at root
dist/rooms/        separate service artifact, never inside the web archive
```

Start with strict TypeScript, a supported Node LTS compatible with the locked Vite version, three@0.187.0 as the projection-tested candidate, matching Three types, ws, and one test runner. Verify supported versions and security fixes on install. No transitive imports of DOM or Three in rules. No server secret in any frontend-prefixed environment variable. Bundle font data, runtime textures, decoder workers and shader dependencies locally. Relative Vite base. Explicit SDK adapter with platform and offline test doubles. Serve subpath and disconnected tests from the actual build.

**Commands to implement** in the future package manifest, distinct from today's working design checks in [08](08-RESEARCH.md).

| Job | Contract |
|---|---|
| npm run dev | Client and local room service on documented ports, no cloud dependency. Print actual URL. |
| npm run typecheck / npm test | Strict build, geometry, protocol, reset, input, house and scoring invariants. |
| npm run fixtures | Pinned seeded states, frame IDs and proofs for every team, plus mirror-image versions. |
| npm run assets | Validate rights, sizes, GLB, rig sockets, paths, hashes, decoded audio and caller coverage. Fail on orphan or missing files. |
| npm run build | Fresh separate content-addressed client and service artifacts, board hash and dependency report. |
| npm run smoke | Serve only the static client and a controlled service. Test genuine navigation with keyboard and mouse, offline and corrupt asset variants. |
| npm run rooms / npm run soak | Two independent browser contexts, delayed test transport, reloads, malformed inputs, many sets and memory measurements. |
| npm run candidate | Run gates on a frozen build and emit a receipt. No deployment, publication or credential use. |

One public seam for every subsystem. Before splitting work provide synthetic start, raise, cancel, incoming, mutual, confirmed Crown, Fan, direct, double, result and rejoin states. Include the same fixture tick and seat IDs for all captures. One simple fixture browser lets artists, sound and interface work without the lobby. Keep it out of the export.

## 2. Sequence by evidence

| Stop | Work | Proof needed to broaden scope |
|---|---|---|
| Dec 17 first block | Freeze contract and map. Get real arrow/WASD movement, mouse aim, cancel, direct and single bounce, three points and rematch in a plain room. In parallel test actual WebGL camera and a room transport spike. | Two humans can finish locally, including one purposeful plant. Projection and scoreboard pass. Identify server and real testers immediately. |
| Dec 17 next | Make one Fan corner, one rig, point print, three highest-priority sound families. Establish remote matches and invitation path. | The same catch can be explained on both seats. First three-way decision from [playtest](../PLAYTEST.md) appears. A human has heard a real warn, break and catch. |
| Dec 17 close | Match the remaining room to that art sample. Integrate the second actor, full house, optional lesson, loading, failure handling and preference paths. | Anonymous cold start, offline full set and real friend set. A working invitation and second network are concrete dependencies. |
| Dec 18 morning Eastern | Freeze rules and content. Execute readiness, timing, silent, accessibility, resize, disconnect, repeated play and visual checks. | Independent reviewer accepts a specific candidate. Remove unfinished optional features from entry points. |
| Dec 18 afternoon | Check the export. With creator permission deploy a private preview. Use the actual hosted game origin from two real machines on separate networks. | Creator sees the exact candidate, actual working modes and any caveats. Replay the whole entry path, then obtain a separate publication decision. |
| Dec 18 evening | Aim for an internal 9 pm Eastern live check if authorized. Preserve margin for review, corrective build and retest. | Public page opens, intended release entered, anonymous first play and room flow verified. |

**If a gate slips.** Cut live spectating, later courts, group modes, dynamic décor reflections, peripheral extras and ceremonial transitions first. Reuse a genuinely finished modular frame and a common skeleton, with distinctive shapes for both coats. Reduce take counts on low-priority sounds before cutting warning clarity. Never sacrifice route truth, human access, safe startup, rematch or clear result. Previously approved quality requires explicit agreement to lower. If online is unproven, make no online claim. A tested local human duel plus house is an alternate product decision for the creator. If only a practice demo works, hold the entry.

## 3. Budgets and acceptance

Numbers here are internal targets unless identified as official. [baseline.json](baseline.json) is the numeric planning authority. At implementation derive runtime constants from a versioned board record and keep planning examples synchronized.

- **Performance.** Aim for 60 actual draws/s at 1080p, p95 frame interval at or below 20 ms after warm-up. Investigate any repeatable hitch at first raise, contact or rematch. Target CPU work under 6 ms and GPU under 10 ms independently. Start with 120 draw calls and 180k submitted triangles across all passes, no more than one dynamic shadow light, and 2.4 million pixels for the 3D buffer. Use full-size UI. Record actual device scale and drawing dimensions.
- **Transfer.** The [26-row sheet](assets.csv) budgets 5,566 KiB of art and 105,600 base triangles. Repeated passes cost extra. Target 6 MiB through first play, 12 MiB for the whole exported client, 2 MiB encoded audio inside that total, 32 MiB decoded PCM, 112 MiB hot textures. A first-play working allocation is 4,100 KiB art + 1,000 KiB essential sound + 850 KiB code, decoder and shell = 5,950 KiB. Move lesson-only, alternate direction sheets, extra sound variants and gallery detail to pre-match/menu loading, or compress and consolidate. No competitive dependency may arrive late. Audit failures against measured bytes. First playable target under three seconds on warm, fast equipment. A full 6 MiB alone takes about five seconds at 10 Mbit/s. Measure a separate cold-network budget.
- **Platform.** [Section 6](https://opengame.io/rules) sets a hard visible-frame limit of 30 seconds and review warning targets under 50 MB before playable, under ten seconds to play, under 1.2 GB peak memory and 45+ median fps at 1080p. A poster with no controls is not a playable pass. Check current upload limits, root index, path safety, declared engine and supported windows on the candidate.
- **Hardware.** Proposed baseline is an integrated graphics Windows laptop such as Iris Xe with Chrome or Edge and an Apple M1-class laptop with Safari and Chrome. Add Firefox desktop. Verify availability. Distinguish Playwright WebKit from installed Safari, a software GPU from a consumer laptop, and headless checks from human play. Unknown remains unverified.
- **Measurements.** Run a quiet fixed 60-second route after warm-up and three independent cold boots per tier. Sample actual draw calls, interval distribution, CPU step duration, queue depth, texture allocation and process memory. Count every target pass. Use GPU timers only when supported and results valid. Capture screenshots separately from the timed loop. Compare 1, 10 and 30 rematches, tab switches, quality changes, mute changes and service resets. Investigate persistent upward trends. Dispose render targets, textures, materials, animation actions, sockets, listeners and audio handles at ownership boundaries.
- **Recovery.** Test canvas context loss/restoration, failed shader or texture, unsupported WebGL, blocked audio, offline first load, slow SDK, denied storage, stale invitation, failed clipboard, hidden page and service restart. Suspend local simulation, neutralize online input, preserve settled facts and rebuild from validated local data. Error states must offer a working action. Do not silently substitute a broken tier.

## 4. Test matrix and receipts

1. **Rule oracle.** [Cases](02-RULES.md), map hash, profile symmetry, corrupted fixture detection, repeatable input digests. Ensure hot reload never reaches a release.
2. **Presentation.** Opening, three glass states, mutual warning, cancellation, both side contacts, timeout, proof, victory, rematch and every fallback. Compare at all five widths. Overlay displayed witness marks and authoritative contacts at the sealed tick. Tolerance within one CSS pixel of the projected mark, separate from a deliberately offset face.
3. **Service.** Test healthy, 40/100/180 ms RTT, asymmetric delays, a 50 ms jitter burst, a 250 ms stall, and connection loss. Use a transport proxy that delays actual WebSocket traffic. Distinguish TCP retransmission stalls from application-level message loss. Swap seats. Compare both screens to truth, not just identical scores. Two tabs are a preliminary check.
4. **Audio.** Use the [sound suite](04-SOUND.md) on the running game. Capture master meters only in a private fixture. An independent person confirms first action, rush of contact, intelligible warning and quiet repeated play.
5. **Blind players.** Run [the existing session](../PLAYTEST.md) with uncoached pairs. Record what they think happened before explanation. Separate observed pass, observed fail, unverified and inapplicable with a reason. Voluntary adaptation matters more than a predetermined win ratio.
6. **Independent verdict.** Someone outside the implementation compares equal-camera frames, actual menu path and continuous real play. One wrong path, invisible input, false result, irreversible freeze, missing right, unusable invitation or unauthorized data collection blocks that candidate. Every complaint opens a class sweep. Preserve accepted before/after examples.

A receipt includes candidate ID and client/server SHA-256, map and protocol version, lockfile, exact commands, environments, real versus simulated devices, test notes, rights ledger, known gaps and links to local evidence. Never store credentials or participant identities in it. A changed artifact invalidates the earlier receipt.

## 5. Package, enter and maintain

Only the reviewed static folder goes to OpenGame. Parse the current CLI help before using it. Run the local package check on that folder, check listing support for single-player and private rooms, confirm rights, creation dates, entry allowance and actual tools with the creator. The recommended genre is Fighting. The creator makes eligibility, track and model disclosures. Echobound remains separate. Publishing and deployment are two distinct creator approvals. A preview alone is not judged.

The [official deadline](https://opengame.io/rules) is 18 December 2026 at 11:59 pm Pacific, 19 December at 2:59 am Eastern. Server receipt controls. Do not plan around exception windows. Keep the exact timely release compatible with the service. After publication verify the public route, health, invite and offline house play. Keep a compatible rollback artifact. If the room service fails, preserve the local game and explain availability. Recheck maintenance obligations, especially if awarded a prize.

**Presentation kit.** Use original captures from the verified build. A cover centers a hand holding the rival's real profile, with one clear side frame behind. Three stills show the approach, the reversal and the resulting portrait. A short uninterrupted clip shows the bait, one commitment, a reverse trace and immediate return to play, with gameplay Foley and no fabricated behavior. Keep promises aligned with actual tested modes.
