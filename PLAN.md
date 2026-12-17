# Glass Bluff
### A portrait duel for two people who think they know each other

**Move to escape. Stand still to take a portrait. First to three wins.**

[Explore the six illustrated positions](design/Salon.html) · [Research and evidence](RESEARCH.md) · [Playtest and delivery plan](PLAYTEST.md) · [Original notes](sources/Glass%20Bluff%20-%20Original%20Notes.md)

Design proposal · 16 December 2026 · Separate from Echobound. The concept and priorities come from the six source sections. The setting, exact controls, numbers, layout, computer rival and later content below are recommendations. Only the floor geometry and study interface have been checked. No game or server has been built or playtested.

## 1. The moment to make

The last guests have left the Silver Salon. Two rival portraitists remain. Each carries a pocket mirror that can keep a likeness forever. Three empty frames hang above each side of the room.

You cross the red carpet under the dais. Lark is waiting and your portrait snaps into their first frame. Next time you show one foot on the carpet and step back. Lark raises the glass anyway. You turn yours toward the crown above the far mirror. For half a second, you can see Lark looking in entirely the wrong direction.

A dry click. Your first portrait.

You try it again. This time, as you lift your hand, you notice a sliver of silver already tilted toward the crown. Your own outline starts closing. Do you give up the picture and step into cover, or are you convinced you started first?

**The fourth exchange is the test.** When Lark expects the trick, walking straight across the carpet should work again. The room has taught two people a private joke with a consequence.

## 2. What belongs to the game

| Protect | What that requires |
|---|---|
| A rival who can change their mind | Symmetric controls, real human seats, no required host performance. Any player can abandon a hold instantly. |
| Exposure when you commit | Moving earns nothing. Raising makes your intent public. Holding the wrong direction costs time and position. |
| An honest reflection | One physical route, one subject, one continuous hold. Identical geometry for preview, adjudication and explanation. |
| A readable loss | Show the winner’s actual route and the loser’s final facing. The next round starts while the idea for a reply is fresh. |
| Depth through familiarity | Repeat the room and opponent. Progress is predicting their next choice. Everything competitive is available on the first play. |

**Hard boundaries.** No shooting, damage, traveling light, ammunition, attack button, character powers, loot, puzzles with a single solution, hand-to-hand reflection chains or deceptive scenery. No fake players presented as people. No special feint button. A real raise followed by an immediate release already tells a convincing lie.

## 3. From the first click to the fifth rematch

**First frame.** The room itself fills the browser. Two empty portrait triptychs sit along its top edge. The logo is engraved in the central dais. Show one sentence, “Hold their reflection still. Collect three portraits.” Two large actions sit over the carpet, **Duel a friend** and **Play the house · CPU**. A smaller **Learn the mirrors** link and settings remain reachable by keyboard. All local assets and solo play work before any socket connects.

**With a friend.** Choosing the friend route creates a private two-seat room. Show **Copy invite** and a six-character room label with a visible network disclosure. The link seats the guest directly. No name, account, code form or public queue. The creator can practice in the room while waiting. On arrival, clearly announce the guest and show **Ready** to both. End practice only when both agree. A full, expired or unavailable room offers a fresh invite or the complete CPU match. See the [OpenGame access finding](RESEARCH.md#opengame-findings-that-affect-the-design).

**Learn by touching the controls.** The optional exercise uses the same room and camera. A brass mannequin moves across the carpet. Trying to raise while walking brings up “Let go of movement to lift the glass.” Stop and hold to take a direct portrait. The mannequin then slips beyond the dais. A silver notch appears on Crown. Raise toward that notch to catch the same subject again. Finally take the mannequin’s position and step out of its incoming frame. A missed attempt simply loops. Skip, repeat and proceed to a duel at any point. No instructions about baiting.

**The set.** Two seconds to take in the opening, then a 24-second round. One catch ends it. First to three portraits wins. One round can end level. After three scoreless rounds in the same set, including simultaneous catches, close it as a draw regardless of lead. No partial credit, tiebreak by latency or win for running the clock. This bounds a set at seven rounds, at most 168 seconds of live play plus transitions. Test the draw rule for deliberate stalling before retaining it.

**After the click.** A caught likeness remains in the winner’s mirror while its owner is still visible in the room. A dotted line retraces the outcome, then the portrait settles into its slot. Reset to the same clear starts with sides exchanged and the camera fixed. After the third, leave the final positions under the winning strip. Offer **Again**, **Inspect portraits**, **Leave**. Each thumbnail recalls a frozen diagram from that set. Only mutual assent restarts an online set. It keeps the room, opponent, controls and session tally. Inspecting never delays a player who leaves.

**Why return.** A best-of-five evening with one friend should produce recognizable habits. The result strip might read “Door · Crown · Fan.” These are accurate labels for the three catches, with “Direct” for uncategorized open space. Never award a bonus for variety or claim the game knows a player’s intent. The portraits are the history of this rivalry. Keep only the current set’s diagrams and session score in memory. No daily chores, account grind or uploads.

## 4. The rulebook for a first playable duel

All values are deliberate starting hypotheses for testing together.

| Action | Rule the player can rely on |
|---|---|
| Travel | WASD or remapped keys. Speed 4 floor units/s, normalized diagonals, no inertia. Mouse sets desired viewing direction independently. Body radius 0.30. Slide around solid scenery. |
| Raise | Release movement and hold primary mouse or Space. The mirror opens over 10 simulation ticks, about 167 ms. Its facing is public from the first tick. No progress until fully open. Holding while moving queues a raise when movement ends. |
| Look | Move the mouse toward the person for direct framing, or toward their little likeness on the wall glass. The cursor indicates a viewing direction, with no reflected-angle calculation required of the player. A raised mirror sweeps up to 90°/s. A low one can be repositioned freely. |
| Frame | A marked center inside a ±12° field with a clear route starts a hold. Keep it there for 30 consecutive ticks at 60 Hz. The player can turn continuously inside that tolerance. No click on the figure, distance bonus or trigger at the end. |
| Escape | Release immediately to drop the glass. Any movement key overrides a raise on that tick, even against a wall. Your own progress goes to zero. The other person’s hold continues until you actually leave their route or field. |
| Cancel | Loss of view for even one step, leaving the field, switching route, moving or lowering clears progress. No storage or transfer. The rim visibly opens on a break. |

A toggle option substitutes a press for holding. Moving cancels that toggle completely. Offer sensitivity, alternate keyboard rotation, fully remappable actions and a left-handed preset. Ignore menu clicks as game input. On focus loss, release all held actions. Reopening requires a fresh press. In a match, a player cannot pause everyone by opening settings.

**Why commit early?** Starting a new hold from rest takes roughly 0.67 seconds. If you first see a warning six ticks into a rival’s hold, only 0.40 seconds remain. Raising in response cannot win that race. Escaping may save you. Anticipating the return before the warning can win instead. If experienced players bypass the turn limit by tapping release and instantly re-raising, measure the actual gain before changing anything. The opening time is the price of a fresh direction. Never lock movement to fix it.

**Very close encounters.** Two bodies cannot overlap or push a planted player. Resolve simultaneous movement symmetrically, slide the moving body around a stationary one and split equal opposing advances. No contact score. If the cursor is exactly on the player, keep the last valid bearing. Protect both silhouettes from overlap with a small top-down footprint and an outlined center.

### What the glass means

The camera gives both players the entire board. Cover blocks the glass, while people remain visible to the viewer. Opponents can read posture and facing but cannot see a lowered cursor, private progress meter or planned turn. This is a deliberate bet on open information. If watching both feet makes every bluff obvious, first test the cost of changing a raised facing. Preserve a single shared view while learning why.

Think of the hand mirror as a small framed view into the direction you chose. The handle and tilt animate to support that fiction. A direct portrait still appears **inside your hand glass**. A banked portrait arrives by way of one mounted surface. Show a thumbnail of the mirrored silhouette clipped to the hand glass, with enough magnification to recognize it. The physical wall contact is computed. The hand pose is stylized. No extra optics puzzle is hidden in the wrist.

1. Use each character’s visible center mark as both eye and target on the floor plane. Clothes and hair never affect eligibility. Direct needs one clear segment.
2. For each mounted pane, reflect the target across its wall. Intersect the line to that virtual image with the open silver span. Both real legs must be clear. A brass end cap, grazing a solid corner or striking the wall outside the silver invalidates it. A second pane cannot continue it. See the [worked geometry](RESEARCH.md#an-original-check-on-the-first-room).
3. A muted silver cameo on a wall is a physically possible view from your current position. No cameo through obstructions. Only an open, aligned hand mirror closes the frame around it. Show the selected pane’s emblem and the same little face in the hand glass. A blocked image vanishes immediately. Keep decorative reflections abstract.
4. Among candidates in the field acquire the closest angular center. For an exact tie prefer direct, then Crown, Fan, Key, then stable seat number. Keep that subject and path while valid. On loss, clear the frame for a tick before acquiring another. A deliberate release and re-raise can select a new path. Never add two partial holds.
5. Each simulation step applies both inputs and movement, resolves visibility for both from the same board, then collects completions. A finish on the last playable tick counts before timeout. A break on that tick prevents completion. Two completions on one tick give **Double portrait · No point**. One tick earlier wins. Keep that policy visible and test close finishes online.

In duel, the same reflective path is available in reverse. An incoming warning means someone already started. Winning a return along that same uninterrupted path requires having started earlier, or making them break theirs. The room study’s **Read** position shows the former.

## 5. The Silver Salon

[Open the illustrated room study](design/Salon.html). Select **Cross → Bluff → Break → Read**. The dots are a post-point explanation. During play, the room stays clear.

A fixed near-overhead view, just low enough to reveal the gilt lips of the frames. North stays up. One room fills the playable area at every aspect ratio. Widen the surrounding gallery on ultrawide screens. Keep the same visible routes, field angles and world scale relative to the court. Never swing the view around for the second player. Keep the lower edge of every obstruction aligned with its actual footprint.

| Element | Geometry, in units from upper left | What players call it |
|---|---|---|
| Floor | 20 wide × 12 deep, y increases south | A fine tile grid makes a one-step escape estimable. |
| Dais | x 8–12, y 4–8 | The central dark plinth divides the upper gallery from the lower carpet. |
| Screens | x 3.5–5 and 15–16.5, both y 5–7 | Hide a retreat into either side pocket. Leave a way around both ends. |
| Crown | North wall, x 7–13 | Broad opportunity across the dais. Turning to face it exposes the lower approach. |
| Fan and Key | West and east walls respectively, y 4–8 | Small side returns that catch a person leaning on the screen for safety. Their emblems differ and their geometry matches. |
| Velvet Door | Center of south wall, decorative and closed | A matte red arch gives the lower crossing a name. No fourth mirror. |
| Starts | (6.5, 7.5) and (13.5, 7.5) | Both direct and reflected routes begin blocked. Swap seats each round. |

**A room lesson in four decisions.** Lark stands at (5.5, 7.5). A steady look toward (10, 10) covers Fox moving west along the carpet for half a second. On the next pass Fox turns back to (14.5, 7.5) and frames Lark through Crown at (10, 0). From there Lark can cancel and step right toward (6.5, 7.5), cutting the bank after eight movement ticks. Or Lark can have Crown ready before Fox arrives, earning the first six ticks of progress. That choice leaves the carpet open again. Fan offers another response from (1.5, 6.25).

The first room deliberately uses **one major mirror and a symmetrical pair**. Giving all three different permanent strengths would risk unequal starts. Their jobs depend on where the rival is standing. Our [floor audit](RESEARCH.md) found enough unique side paths to justify both. It also flags the corners for testing.

## 6. What a player sees and hears

**Art direction.** An after-hours Art Nouveau portrait studio. Petrol tile, worn walnut, dark fluted screens, three silver surfaces under warm brasswork. Everything bright has a job. Glass has a double ivory lip and a diagonal silver cut. A broad solid foot and close hatching mean obstruction. Fabric, floor and metal stay matte. No moving glare across the floor. The one extravagant effect is a live person flattening into a tiny, beautifully printed profile.

Lark wears a short sea-glass cape with a round clasp. Fox wears a vermilion split-tail coat with a diamond pin. Keep the two bodies identical in size, speed and mirror reach. The heads and clasps remain distinct at small sizes. Facing reads from the hands and bright rim held ahead of the body. When they plant, feet widen and cloth settles. Lifting takes time. A canceled lift folds into the first running step immediately.

| Event | Picture | Sound and equivalent |
|---|---|---|
| Free movement | Low matte back of the mirror, moving hem, private small aim notch | Soft shoe taps, never needed to locate the visible rival |
| Raise | Feet set, rim lifts edge-on then opens. Two tiny marks indicate the field limits to its owner. | Mechanical hinge with matching movement |
| Valid hold | Subject’s reflected face settles into the glass. Four corner marks close continuously. Chosen wall emblem appears beside them. | Short friction sound, equivalent to the closing marks |
| Incoming hold | After six valid ticks, distinct inward brackets around the target’s feet and a matching border glyph. No arrows giving away the pane. Remove on the break. | Dry paper intake. Suppress repeated sound spam without hiding a renewed visual warning. |
| Broken hold | Corners separate, reflection drops, no score animation | Brief cloth release, matched by the open rim |
| Point | Local silver impression, a reverse dotted route and a new portrait. No screen-wide flash. | One shutter click, matched by frame closure and score |
| Double or time | Two open frames and “Same instant” or “Time” | Soft latch, with text always present |

**The two-second explanation.** At 0–0.15 s freeze poses on the confirmed tick. At 0.15–0.85 s copy the caught silhouette into the winner’s glass and draw backwards from the loser through the true contact to the winner. At 0.85–1.45 s keep the route and label visible, for example “Fox · Crown.” At 1.45–2.00 s settle the portrait, reset both and reopen control on a shared beat. Direct catches have one segment. A double shows both routes with distinct dash patterns. Timeouts use a short neutral reset. A reduced-motion option shows static endpoints and a still portrait for the same duration.

**Readability contract.** No full-screen shake, strobing, sound-only warnings or hue-only differences. High-contrast glass, larger cues, readable system type for instructions, independent effects volume and mute. Keep score, clock and three short portrait slots per side outside the play floor. Never put a toast over a hand. Keyboard focus remains visible. Verify silent play and smallest supported desktop size before adding ornament.

## 7. The house opponent

The house is a fully labeled practice rival and a way to experience a complete match alone. The main attraction is a human who remembers. Keep the friend invitation one action away even after a CPU win.

- Use the same input path, turn rate, exposure, warning and route rules as a human. Sample visible facts at intervals and delay decisions by a tunable 250–400 ms. No cursor reading, future inputs, perfect escapes or knowledge of a hidden meter.
- Give the rival a handful of reachable marks, a route around each side, and a choice to cross, hold or turn back. Start with a carpet crossing. On a later pass sometimes stop short and watch Crown. If the player keeps watching Crown, finish crossing. Remember the last two public choices just for this match. Add occasional honest misreads.
- Let it give up an exposed position even at 29 ticks. Also let it overcommit where backing out would have saved it. Difficulty comes from how well it recalls habits and varies choices. Never change the capture rule.
- If the server is down, say “Friend rooms are offline. Play the house now.” A bot never silently replaces a friend. A solo win stays a solo win.

## 8. A credible online duel

**Proposed architecture.** TypeScript, a lightweight 2D canvas court and accessible HTML menus. One shared fixed-step rules module runs locally for practice and inside a small authoritative room service for friends. Use a secure WebSocket and a single owner for each room. Static assets travel with the browser build. [OpenGame’s multiplayer guide](https://docs.opengame.io/guides/multiplayer) describes the hosting split and invitation links.

- Both seats submit numbered input states. The service validates movement, aim changes, room membership, tick bounds and sequence. It owns rounds, captures and score. Clients never declare a point. Keep traffic bounded, coalesce stale motion and expire missing held inputs. Limit rooms, join attempts and message sizes. Allow only the specific preview and release origins in use.
- Trial a common 60 Hz timeline. Synchronize tick estimates before ready. Assign both clients the same short input buffer, initially three ticks, with a common deadline per tick. Apply each seat’s latest valid state for the tick together. A late action takes effect on the next open tick, never reopens a decided step. Record late-input counts in development. Arrival order within a tick has no priority. A short buffer cannot erase unequal connections.
- Predict your feet and hand immediately, reconcile against acknowledgments, interpolate remote poses briefly and send hold starts, breaks and final outcomes promptly. Start with 30 state updates/s plus decisive events. Use the same route function for each displayed pose. A speculative outline cannot award a point. Keep final closure, click and portrait for confirmation. Never rewind just one view to grant a catch.
- Cache only the brief state needed to resolve and illustrate a point. The point message carries round ID, tick, both poses, subject, pane, contact and score. Apply it once. Both pages draw the same frozen explanation. If corrections routinely show a catch after visible cover, treat online as unready. [Network tradeoffs](RESEARCH.md#engineering-and-observation) and [test protocol](PLAYTEST.md) cover this risk.
- Generate the platform page link with `og.invite.link` and consume `og.invite.code` after SDK initialization. A six-character label is a locator, never a credential. Lock a full room and reserve a disconnected seat with a temporary private rejoin token. Both clients must have the court visible and be ready before countdown. No match depends on the creator’s tab.
- On confirmed connection loss, void only the unfinished exchange, keep awarded points and offer one 15-second reconnect window. Resume from fresh starts with the same score. If it expires or repeats, end as disconnected, offer another invite or solo play. Closing a menu is no excuse to void a round. Never wait indefinitely for a missing player.

These mechanisms need actual latency tests. Local agreement would establish rule consistency only.

## 9. The whole game after the duel earns it

**A small competitive salon.** People gather through a link, play sets, study one another’s last few portraits and rotate seats. The host chooses format and court between sets. The players control every move. Visitors can play without a streamer or audience. No central economy. If the audience grows, add unranked pairing only when a real queue can reliably find a person. Never fill a human queue with undisclosed bots.

| Order | Starting format | What it must earn |
|---|---|---|
| 1 · Duel | One court, two humans, first to three, instant rematch. CPU option separate. | Distinct wins by patience, bait and anticipation. |
| 2 · Pairs | Two chosen teams of two. First team to take three short elimination rounds. A framed player sits until the next round. No shared holds or support duties. Same-tick events resolve as a batch. Both teams gone means a draw. | A partner can draw a glance while the other sets a portrait, yet a lone survivor can still win. If watching outlasts playing, try team points to five with quick resets. |
| 3 · Four-way | Separate four-person court. First to five or high score after 90 seconds. One credit per subject per tick. If two finish together on one subject, neither earns that point. Reset framed players after 1.25 seconds at an unobserved start. If none is safe, briefly stage out of play before a neutral reset. Shared lead at time is a draw. | Count wins from waiting for two others to commit. Change exposure around shared lanes before changing score or adding seats. |
| 4 · Trios, conditional | Only after pairs are readable. Larger court with three independent sightlines. Use the team scoring variant if elimination creates long waits. | A muted newcomer can identify who framed whom and name the pane. Otherwise keep four as the ceiling. |

Team members cannot be framed by allies. Other bodies do not count as reflective surfaces or sight blockers. No compulsory combinations. For teams, show each person’s own lock plus a small teammate stance icon. Spectators initially see completed exchanges only. In a friendly live broadcast show the public floor, with no private aim or progress. Delay competitive feeds by at least one exchange, hide invites on stream and test for information leaks. A host may assign seats and offer a rematch, never take a turn for a player.

**Two later rooms, each asking a different question.** In *The Cloister*, offset pairs of columns interrupt long vertical views. One player can hold a safe first glimpse but must step out again to finish. Test the habit of giving up an early frame. In *The Winter Garden*, wide frosted islands break the central view and leave two oblique side reveals. A pair can separate to watch both or risk meeting one rival together. Keep every usable pane honest and single-bounce. Prototype, audit and discard any room that merely changes the wallpaper.

**The finished invitation.** “I know where you’ll stop.” A short uninterrupted demonstration shows a familiar crossing, the false start, one player taking the wrong stance, the other catching them through Crown, the portrait clicking into place and both choosing Again. Leave the next attempt running long enough to see the first player turn toward Crown. That last turn sells the game.
