# Glass Bluff · OpenGame Jam Rules & Multiplayer Plan (Finalized)

*Updated 17 December 2026 against live `https://opengame.io/rules`, `https://docs.opengame.io/guides/multiplayer`, and the current Bellweather Manor build (`packages/manor/round.ts`, `apps/rooms/manor.ts`). No other repo files were modified.*

---

## 1. OpenGame Jam Rules (Verified Essentials)

- **No login / no invite-code gate (Section 06):** Players must be able to start playing without an account, sign-in, email, key, or manual invite code. Remove the upfront name + house-code modal from the jam build.
- **Invite links *are* allowed (optional):** OpenGame's SDK provides `og.invite.link(code)` (`https://opengame.io/g/<id>?join=CODE`) and `og.invite.code`, which drops a friend straight into a private room with no menu in between. Never share `<label>.opengame.gg?manor=CODE` (OpenGame redirects it and drops the code).
- **Offline first frame & review sandbox:** Automated review runs with no internet. The game must draw its first frame (within 30s) and remain playable when external servers are unreachable.
- **Servers & IP disclosure (Sections 06 & 08):** OpenGame hosts static files only. Custom servers must use `wss://` behind TLS with a domain name and allowlist the exact `data.gameOrigin` (`https://<label>.opengame.gg`, never wildcard). Disclose clearly to players that the server sees their IP address.
- **Matchmaking & SDK are not mandatory for jam eligibility:** Solo / offline bot play is completely valid if online isn't rock-solid before the **18 Dec 2026, 11:59 pm PT** deadline. Do not ship broken or unready online buttons.
- **`opengame.json` `players` cap:** Schema accepts `"mode": "online"` or `"private"`, `min: 1`, `max` up to **16** (12 guests per house fits cleanly).

---

## 2. Current State Check (Soirée & Fading)

Already coded in `packages/manor/round.ts` and `apps/rooms/manor.ts`:
- 3-minute soirée clock, highest score wins (tiebreaks: wall catches → fewer fades), 10-second results overlay, automatic next round.
- **The Fading:** 30s reflection dial, direct catch (+1 pt / 30s reset), wall catch (+3 pts / 40s restore), drawers (+6s), upstairs tub sanctuary (8s / 1m cooldown), Fading (-2 pts + safe-room respawn + 4s immunity).
- Server-side bot backfill to 12 labelled bots (`House <id>`), humans replacing lowest-scoring bots, uncheckable for friend-only houses (`waiting` phase until 2+ humans).
- Menu (`P`) does not pause online play; host can leave safely; 15s reconnect grace.

**Open balance question to playtest by hand (2 humans, full 3-minute round):**
- Wall catches triple-dip (+3 pts, 40s fade restore, first tiebreak). Verify in real play whether that rewards clever angles or lets a player camp one reliable mirror / farm bots before tuning numbers.

---

## 3. Two-Stage Execution & Verification Plan

### Stage 1 — Jam-Safe Baseline (Must Pass First)
1. **1-click `Enter the Manor`:** Launches the complete 3-minute Soirée + Fading bot match immediately with zero name/code prompt.
2. **Basic `@opengamehq/sdk` hooks (non-blocking):**
   - Call `og.init()` early without blocking loading or Play.
   - Call `og.ready()` once on the first playable frame.
   - Wire `og.onPause` (pause solo sim/timers/audio; never gate loading on `onPause(false)`) and `og.audio.onHostMute` (keep audio silent while host-muted under the poster).
   - Leave `og.player.handle` and `og.invite` for Stage 2.
3. **Verify on the real OpenGame preview (signed out, room server unreachable):**
   - Boots cleanly and draws first frame without waiting on network or SDK handshake.
   - Completes a full 3-minute soirée (including Fading), shows results, and cleanly restarts into round 2.
   - Playtest 1–2 full rounds by hand to check wall-mirror balance.

### Stage 2 — Online Branch (Ship Only If All Checks Below Pass; Otherwise Hide Unready Online Buttons)
1. **Deploy `apps/rooms` behind `wss://` (TLS + domain):**
   - Set `ROOM_ORIGINS` to the exact `data.gameOrigin` returned by `opengame deploy`.
   - Configure client server URL via env (`VITE_MANOR_WS_URL`), not `location.host`.
2. **Wire identity, public auto-match & optional private invites:**
   - Fill display name automatically from `og.player.handle` (guest fallback when `null`); remove the upfront name/code form from the jam build.
   - **Quick Play (`Enter the Manor`):** Auto-match into an open public house (`< 12` humans, server backfills bots to 12). If the server cannot connect promptly, **tell the player plainly** they are entering a local bot match — never silently pretend bots are online.
   - **Private Invite (`Invite friends`):** 1-click creates a private room (separate from the public pool) and exposes `og.invite.link(code)` (with raw code shown only as fallback outside OpenGame). On load, if `og.invite.code` is set, drop the player straight into that private house with no modal.
   - Update `opengame.json` (`description`, and `players: { "mode": "online", "min": 1, "max": 12 }`).
3. **Explicit Two-Browser Verification (on the live OpenGame preview):**
   - **Public Quick Play test:** Two independent browser sessions click **Quick Play**, land in the **same public house**, and verify both see the **same catch and score**.
   - **Private Invite test (separate):** Host creates a private house and shares `og.invite.link(code)`. A second independent browser opens the link, lands directly in that **private house** without typing a code, and is verified **not** to have been routed into public matchmaking.
   - **Fallback test:** With the room server unreachable, Quick Play notifies the player plainly and starts a working local bot match.
