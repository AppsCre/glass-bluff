# Glass Bluff • First playable and decision sheet

[Vision](PLAN.md) · [Evidence](RESEARCH.md) · [Floor study](design/Salon.html)

**Status on 16 December 2026.** A design and a floor study exist. No build, server, human sessions or hosted verification yet. Blank fields below are intentional.

## The decision for this jam

Try to finish **one Silver Salon duel**. Commit to the real two-person test before art production. The offline house rival protects the first visit. Online play is the point of the friend invitation and needs its own proof. Drop later rooms, account features, live spectators, extra modes and public queues immediately.

| Window in Eastern time | Work in order | Evidence needed to continue |
|---|---|---|
| Dec 16 and first work block Dec 17 | Implement one rules module, plain shapes, shared-room simulation with two human inputs, actual mirror portrait, warning, point trace and reset. Start a two-machine room connection test early. | Two people can finish a set. A person can say what broke a hold and choose another route. |
| Dec 17 | Run the first uncoached pair. Fix room or timing problems. Connect the authoritative match service. Finish CPU, practice, both-ready and rematch flows. | One same-room rivalry shows at least two tactics. Disconnected startup offers a full local game. An actual guest can join and finish. |
| Dec 18 morning | Freeze mechanics. Apply portrait art, readable landmarks, compact motion and redundant cues. Test resize, muted play, late inputs and service loss. Prepare a release candidate. | A stranger can start, score, lose, explain and restart without help. Both seats agree about the decisive moment. |
| Dec 18 afternoon | With creator authorization, get a private preview early enough for corrections. Exercise the packaged build from the real origin with separate people and connections. Recheck release details and rights. | The exact release works. Confirm the track, tools actually used and publication decision with the creator. |
| Dec 18 evening | Aim for a live check by 9 pm Eastern. Budget remaining time for review or repair. | Check the public listing and entry status. A working preview is insufficient. |

This order protects testing time. The full schedule may exceed the remaining window. The [official rules](https://opengame.io/rules) and [live jam page](https://opengame.io/jam) govern. Published deadline is **Dec 18 at 11:59 pm Pacific / Dec 19 at 2:59 am Eastern**. The target above is an internal buffer.

**If online fails.** Remove the broken route and any online claim. If already tested, offer a shared-screen human duel with independent key clusters for move, turn and raise, plus the full mouse-and-keyboard house duel. Check simultaneous keys on ordinary laptops. A local competition changes the pitch and needs creator agreement. If the result is only a solo exercise or the human bluff has failed, hold the entry. A deadline does not turn a practice dummy into a multiplayer game.

## Session A · Does anyone invent the bluff?

Invite two people unfamiliar with the room. Use a fresh room and seat labels A and B. Observer notes only, no tracking or session recording in the release. Tell them they may leave whenever they like.

> First to three portraits wins. Move with WASD. Point with the mouse. Stop and hold the left button to lift your mirror. Moving lowers it. Try a match together.

Do not mention Crown, feints or pressure. Let them play one set. Ask once after the first puzzling loss, before correcting anything, “What happened there?” Follow with “Where were they looking?” and “What would you try next?” Note their answer before discussion. Offer another set without a reward. Distinguish voluntary rematches from requested ones. If they agree, keep the same room for up to five rematches. Then try the guided exercise separately with a fresh pair. Teaching a bounce first spoils a discovery test.

| Pair / seat | First intentional plant | First valid catch | First unprompted bank | First loss explanation | What changed next | Asked to play again? |
|---|---|---|---|---|---|---|
| A | | | | | | |
| B | | | | | | |

| Set | Direct / Crown / Fan / Key | Ties / timeouts | Longest repeated position | Bait attempted and result | Someone anticipated it? |
|---|---|---|---|---|---|
| First | | | | | |
| Rematches 1–2 | | | | | |
| Rematches 3–5 | | | | | |

Record elapsed seconds for firsts, and “not observed” where appropriate. Separate the player’s words from the observer’s inference. A replay that teaches why a hold worked is a success. A player who thinks it worked for a different reason is a visibility problem even when the math is correct.

## Session B · Try to make the room boring

Switch roles after each run. Use additional pairs where possible. Compare like with like. Change just one factor in a follow-up run.

| Provocation | Watch for | First experiment if it wins repeatedly |
|---|---|---|
| Circle forever and reverse on every warning | Can motion force endless draws? Can a well-timed crossing ever be punished? | Lengthen one exposed crossing. Compare before touching the timer. |
| Hold a corner, then swivel from the north center | Is one facing covering both the useful entrance and the escape? | Rotate or shift one screen symmetrically. Rerun the geometry check and play again. |
| Feint the same door three times | Does watching Crown make the ordinary crossing valuable again? | Adjust approach visibility or angle separation. Avoid another action button. |
| Tap raise repeatedly and turn while lowered | Does this erase the price of looking the wrong way? | Compare 10 and 14 opening ticks. Preserve immediate movement. |
| Stutter at the field boundary | Do little wiggles beat every steady read? | Compare ±12° and ±15° at the same speed. Keep solid cover absolute. |
| Warned player always escapes, or never can | Compare the distance to real cover with the time after warning | Try warning at tick 9 if escape is automatic or tick 3 if impossible. Hold duration remains 30. |
| One skilled tracker wins every open encounter | Do they ever need to predict? | Compare 90°/s and 65°/s raised turns while keeping wide framing. |
| Both keep waiting out the round | Does a late event bring them closer? | Only after testing the room, try visibly dimming Fan and Key together for the last six seconds. Drop it if routes disappear and stalls increase. |

The proposed 30-tick hold and tick-six warning leave 24 ticks, or 1.6 movement units **before** perception and network delay. In the illustrated break, moving eight ticks suffices. That leaves roughly 16 ticks for noticing and acting, with the exact boundary dependent on input sampling. Do not treat that as a measured human reaction budget. If pressure is tested, signal the dimming early, never silently interrupt a hold, and compare against the unchanged clock alone.

## Rules and online acceptance

- [ ] A valid catch takes 30 eligible ticks after opening. Break at 29, slide behind a corner, graze a cap, change mirrors, lose focus and try holding against a wall. Each break clears the old progress. A failed route has no valid cameo.
- [ ] On the final tick test movement before scoring, equal completions, consecutive completions, reversed message order for the same timely inputs, timeout and third portrait. No duplicated points. Two simultaneous catches without a winner always produce the same reset.
- [ ] Reproduce all six [room-study positions](design/Salon.html) in the game. Include the east return, direct plus reflected overlap, a second candidate and a target near the mouse origin. Verify the same angle on each quality setting.
- [ ] Join by link as a guest, copy with clipboard unavailable, try a full room, stale link, expired reconnect token, reload, leave, simultaneous rematch and a mismatched client version. Keep the completed score. Refuse client-declared points.
- [ ] Test two actual machines on separate connections. Then introduce symmetric and asymmetric delay, jitter and short stalls through a test transport that affects the actual WebSocket traffic. Try 40, 100 and 180 ms round trips. Swap the slower seat. Compare when each sees warning, movement, visible cover, completion and replay against the authority tick. Separate late-input artifacts from rule errors.
- [ ] Treat a repeated visible escape followed by a confirmed catch, a one-sided score or a missing warning under routine conditions as release blockers for online play. Revisit buffering, cue timing and eligibility. A single local two-tab success cannot clear this check.
- [ ] Verify offline boot and a full CPU set. Test focus, menu, reconnect and quiet failure with the room service unavailable. Keep room labels and optional invites out of the access path.
- [ ] At 1024×640, 1366×768, 1920×1080, 2560×1440 and 3440×1440, resize while playing. Confirm identical sightlines, correct cursor conversion, readable portraits and visible keyboard focus. Play once muted, once with reduced motion and once in grayscale.
- [ ] Target 60 actual draws/s at 1080p and under three seconds to local play on an ordinary laptop. Measure downloaded bytes, time to interact, memory, frame pacing and long sessions. Dress down reflections first if necessary. Keep collision and cues identical.
- [ ] Before a real entry, verify asset licenses and credits, in-jam creation, permitted origin, player disclosure, guest flow, build-only export with root index.html and no private notes, secrets or third-party trackers. Recheck the current rules, run the package check and test the exact hosted release with two clients. No deploy or publish is implied by this document.

## Decision after the session

**Go** when independent pairs can explain a loss and freely try a different response. Look for a clean frame, a bait and a counter to that bait. Report actual examples and missing ones. A few pairs can expose a flaw without proving broad appeal.

**Revise** if they want another set but misread the result, keep circling, exploit one station or rely entirely on tracking. Fix the earliest failed decision and repeat on the same room. If a surface lies, fix it before adding more glass.

**Stop expanding** if players understand the exchange and still have no interesting next move. Reconsider what raising commits you to. Keep the honest catch and the freedom to walk away.

**Provisional listing copy, only for a verified friend build**

> Stand still to catch a rival’s reflection. Watch the doorway too long and they’ll catch yours in the side mirror. Play a friend or challenge the house. First to three portraits wins.
