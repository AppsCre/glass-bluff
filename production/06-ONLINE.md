# 06 • Two browsers, one decision

[Guide](../BUILD.md) · [Packet drafts](contracts.ts) · [Timing study](Studio.html) · [OpenGame integration](https://docs.opengame.io/guides/multiplayer)

**Unverified.** No server, provisioned region, hosted invitation, impairment run or separate-machine match exists. These are proposed implementation and test decisions.

## Deployment

Static Vite client on OpenGame → secure WebSocket → a long-running Node process near the first players. Node owns an in-memory registry and one fixed-step simulation per private room. Use native browser WebSocket and a maintained server library such as [ws](https://github.com/websockets/ws). No peer host, separate relay or database needed at the opening scale. The creator's tab never decides time or points.

Compare a regional long-running container host and managed game process on real RTT, persistent sockets, idle behavior, bandwidth, TLS, recovery and cost. Verify terms, region and budget before contracting. Require HTTPS/WSS on 443, certificate renewal, proxy upgrade forwarding, timeout beyond heartbeat and health/readiness endpoints exposing no room data. No suspension during occupied rooms. Build a locked container with non-root runtime and the service package only. Configure allowed origins, protocol, build family, limits and secrets on the server. The browser gets only the public endpoint and compatibility constants.

A hard restart loses unfinished rooms in the first architecture. Explain this and drain before updates. If adding instances, assign each room to one owner through a registry with leases and expiry. Browser-level sticky sessions alone cannot guarantee that two friends reach the same instance.

## Room lifecycle

1. Load local assets and the platform adapter concurrently. First frame and full house match work without a successful network call. Do not connect an ordinary solo visitor to the room service.
2. Request an unpredictable server-generated room locator on creation. Use a human-readable display label and lock at capacity. A name, room label and platform handle prove no identity. Issue a separate high-entropy rejoin secret for each seat, short-lived and rotated on resume. Keep this in tab memory or scoped session storage only. No logs, links or analytics containing it.
3. Build links using `og.invite.link(code)` and consume `og.invite.code` after initialization. Send the guest to the platform game page and straight to the right lobby. Never share the isolated frame origin or require manual code input to play. Explain unavailable links and handle clipboard denial. Disclose the match server's receipt of IP addresses before the user opts into online play and in the invitation context.
4. Accept each actual preview and production game origin explicitly. Validate the WebSocket upgrade origin, hello schema, protocol and board before granting a seat. Host acceptance or mutual Ready controls entry to play. Rejoin checks the original seat secret. Keep credentials in the socket handshake message, away from cookies, URLs and the static bundle. An origin check alone does not establish identity.
5. Both pages report a visible scene, correct rigs and active controls before Ready. Allow practice until the guest arrives. A load timeout returns to waiting. Countdown requires two acknowledgments. No unmatched participant can earn a point.
6. On confirmed disconnect, abandon an unfinished exchange once. Preserve settled proofs and scores. Offer one 15-second reconnect window per set. On resume increment attempt, invalidate both previous inputs, send full state, count in and start at neutral positions. Second loss or expiry ends disconnected. An explicit Leave is immediate. Never annul a confirmed result.
7. On blur or platform pause clear controls and duck or suspend presentation. Online authority continues with neutral actions. On resume request state, purge old prediction and require a new press. No menu pause for the rival. Keep lack of movement distinct from a disconnected socket.

## Protocol and time

[contracts.ts](contracts.ts) defines the draft vocabulary. Use small versioned JSON messages. Check every field at runtime, with finite numbers, enum and range checks, no generic merging. Reject malformed, wrong-epoch and oversized data. Start at 1 KiB inbound maximum and 90 input packets/s per seat, with a separate bounded control allowance. Cap connection and join attempts. Bind the seat to its connection. Never accept client-computed positions, hits, scores or durations.

| Flow | Messages | Handling |
|---|---|---|
| Client → service | hello, ready, input, again, leave, resync, ping | Current intent, edges, sequence and target tick. Match controls carry an epoch. |
| Service → client | seat, presence, snap, pong, event, proof, error | Send state every second simulation tick plus transitions. Send warnings, breaks and points immediately. Acknowledge last consumed input. |
| Local only | cursor, prediction, available likenesses, private progress, sound preferences | Never expose a rival's lowered desired aim, private lock or exact progress while live. |

**Input deadline.** Estimate server tick from low-round-trip ping samples and a monotonic clock. Both clients target estimated server tick + 3. Begin with a maximum six-tick future window. Apply fresh late inputs at the next open tick. Never backdate after the current step. Ignore superseded sequence numbers. Collapse states for one tick while preserving any intervening release or movement. Send a fresh state each tick during active play. After 12 silent ticks clear motion and raise. Maintain a separate socket heartbeat, initially every two seconds with three missed responses triggering loss. Test before fixing these values.

**Decision.** Process both seats on the same board before scoring. Simultaneous means same finishing simulation tick. Permuting timely arrivals cannot alter outcomes. A three-tick lead cannot eliminate unequal late inputs. Count them. Cap catch-up after service stalls, starting at six steps. Void a compromised exchange symmetrically and expose a service issue instead of awarding an unseen catch. Validate the threshold under deliberate load.

**Prediction.** Feet, release and opening respond locally. Reconcile from the last acknowledged state and pending inputs. Interpolate the remote pose for the smallest stable delay, initially one snapshot interval. Never extrapolate or smooth through cover. Speculative progress remains unsealed. A bright reflected face must be valid at the displayed pose. Incoming warnings arrive immediately without waiting for pose interpolation. Suppress duplicate or stale cues by epoch, event ID and cause. A mismatch clears predicted closure and displays confirmed facts. Repeated visible contradictions block release even when the server computes the correct answer.

**Proof.** Both clients receive the same winning poses, tick, contact, winner, subject, scores and map hash. Derive the reveal interval from tick and shared configuration. Deduplicate before any sound or score change. Late clients jump to the appropriate phase without old transients. On resync send the last proof and current state. Keep a bounded set of settled facts for inspection, with no screen recordings.

## Timing risk

For the illustrated Crown escape the warning leaves 24 ticks. Movement consumes eight. Reserve a display tick. A conservative first estimate is

```text
decision ms = (hold − warning − 8 − 1) × 1000 / 60
              − downlink ms − max(uplink ms, lead × 1000 / 60)
```

Under symmetric links the initial online estimate is 180 ms at 40 ms RTT, 150 at 100, 70 at 180. These are accounting examples. Polling, jitter, render stalls and human perception consume time too. Measure both seats. Trial warning at three ticks, a longer universal hold or a changed doorway independently. No secret per-seat adjustment. If a slower seat cannot reasonably act, withhold competitive claims.

## Operations

Bound outbound work. Monitor buffered bytes and coalesce queued snapshots before sending. Recover with one complete state on drain or end cleanly. Never discard a proof in favor of a new pose. Expire abandoned rooms. After ten minutes idle in waiting or results, close with notice. Free timers on disposal.

Collect aggregate service health only. Monitor active room count, tick lag, late-input fraction, memory, queue depth, reconnect outcomes and protocol error counts. Keep controlled input traces in local tests only. Check infrastructure log retention and disclosure. No behavioral tracking, private payload logs, chat or session recording. Under pressure stop admitting rooms before compromising active sets.

Measure egress as bytes per seat per second × 2 × occupied rooms × time, plus framing and headroom. Ramp isolated load until deadlines start failing, then set the admission cap below that point. Exercise certificate renewal, region outage message, draining, backward-compatible server rollout and rollback. Keep the judged client's protocol supported after later updates.
