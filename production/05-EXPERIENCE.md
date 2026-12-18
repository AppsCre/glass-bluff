# 05 • From a cold page to a rivalry

[Guide](../BUILD.md) · [Audio cues](04-SOUND.md) · [Service](06-ONLINE.md)

## Screen contract

The room is the stage, including the first frame. Use one HTML app shell, a WebGL layer and projected 2D cues. No second camera for the menu. Give every state one main action, one way back and visible keyboard focus. Keep the game title, consequential action and goal readable before shaders are ready. The start state works without network, a name or an account.

| State | What the player sees and does | Exit, audio and failure behavior |
|---|---|---|
| Boot | Local salon still with genuine silhouette and title. “Preparing the room” while loading real dependencies. Settings accessible. | Load local GLB, controls and cues. Replace the still at the same camera only after a visible court frame. Explain WebGL 2 failure or load error, offer retry. No infinite spinner. |
| Open | Engraved wordmark on the dais. “Catch three reflections. Stand still to frame.” Buttons **Duel a friend**, **Play the house · CPU**, **Learn the mirrors**. | Gesture unlocks audio. No hover-only actions. An invite skips menu selection. No unsolicited server connection for ordinary local play. |
| Create | “Online play connects to our match server, which receives your IP address.” **Create room**, **Back**. | Wait with cancel. On success show Copy invite and a room label. Never require typing a secret to begin play. |
| Join | A valid incoming link shows who occupies the public seats, then **Ready**. Use guest seat names if necessary. | Show the network disclosure on entry, use published invitation flow. Return clear reasons for expired, unavailable, full or mismatched rooms. |
| Wait | One vacant frame. “Waiting for a friend.” **Practice**, **Copy invite**, **Leave**. | If clipboard fails, select the link for manual copy. If no link exists outside platform, explain why. No bot joins an open seat. A guest arriving while practicing triggers a quiet banner, never instant defeat. |
| Learn | A mannequin and one contextual instruction beside the relevant action. | Walk, stop, direct portrait, Crown, escape. Offer Skip and Retry. On completion offer House or Friend. Restore waiting room if entered from there. |
| Ready | Both seated, portraits tied to correct identities, controls and one-line objective visible. | Both acknowledge readiness after scene present. Display two seconds of setup at set start and after rejoin. Clear latent keys. No separate camera or fullscreen gate. |
| Live | Local seat marked by shape and “You” on its score strip. Three slots per player, center clock, small blank-round marks. | Opposing mirror tells public. Local facing marks, incoming and lock cues follow the actor. Settings captures input. Online clocks continue. |
| Explain | Freeze real poses, copy the face and label who caught whom through which surface. | Confirmed point only. Double has two distinct line styles. Timeout shows “Time · no portrait”. Same two-second phase for all clients. Next live input opens on the shared tick. |
| End | Winning strip, “Fox takes the set” or a clear draw. **Again**, **Inspect portraits**, **Leave**. | CPU restarts locally. Online needs two votes, with visible waiting and cancel by leaving. Persist set tally during the room only. No claim about a player's motives. |
| Inspect | Select one of this set's portraits to see one still path, actual facing, pane emblem and outcome. | Tab through portraits, Escape to results. If both voted Again, announce start and close inspection. Store proof data in memory only. |
| Interrupted | “Reconnecting. Portraits are safe.” Timer and reconnect state for the one allowed attempt. | Restore scores and clear unfinished lock on successful rejoin. Otherwise end disconnected, preserve settled summary and offer new invite or house. |
| Settings | Remap, hold/toggle, keyboard turn speed, cues, contrast, reduced motion, master and family levels, mute, reset defaults, credits. | Save only versioned preferences with storage-denied fallback. Apply immediately. Restore focus on close and require new actions. |

## Composition and input

Use the frame corners for the portraits, a clock cartouche above the center and no covering panel during play. HUD always keeps the same identity order as the first spin of the room or ties each strip visibly to a seat. When starts switch, the clasp colors and the “You” label must follow the person. Show both players' current spawn labels briefly at reset. Put the actual ground mark in front of a coat even if a sleeve crosses it. Turn the standstill hint off after the first successful unassisted raise.

Use a drawn wordmark and an easily read system sans for controls and scores. Start at 16 CSS px body, 14 minimum secondary, 20–24 clock, 40 px interaction heights and distinct focus rings. Use minimum text contrast 4.5 to 1 for normal labels and 3 to 1 for essential non-text boundaries. Test contrast against the brightest moving substrate, including disabled glass. Larger interface mode can reflow controls below the court. Do not crop paths. The [W3C guidance](08-RESEARCH.md) informs targets, without a conformance claim.

All controls are real keyboard-operable elements. Use focus restoration, Enter/Space activation, Escape hierarchy and polite status announcements only at meaningful state changes. Bind game controls only when the play surface owns focus, prevent page scrolling only for active bindings and ignore modifier shortcuts. Include an obvious route back from pointer cancellation and tab loss. Clear transient controls before toggling modes. No pointer lock.

**Cue grammar.** Open rim and parallel feet mean readied. Four closing corners on glass mean your hold. Two inward brackets at the feet plus border twins mean danger. In a mutual hold both remain independent. Late clock uses a thicker outline and exact seconds, never a panic strobe. Straight pearls mean a direct catch, an elbow and pane badge mean bank. Both rematch votes are visible. No critical distinction rests on color, hearing, vibration or tracking tiny text.

**Settings interactions.** Reduced motion keeps timing, removes wipe travel and motes, and uses a still proof with sequential emphasis. High contrast strengthens feet and glass boundaries without changing hit logic. Practice assist may show an aiming diagram in a paused exercise only. Keyboard aim turns the same desired direction subject to the same maximum planted speed. Give the tutorial actual bound labels, including left-hand alternatives. Validate a whole set with mouse movement, keyboard-only controls, muted speakers and browser zoom.

## Instrument the user's path

For each state, capture ordinary and failure variants through actual input in development. Verify a first-time guest knows which character is theirs, how many portraits win, why their moving raise did not score and which mirror caused their loss. Count help requests. A user who can name the pane but cannot figure out how to raise needs a control fix. A user who can operate the hand but cannot parse a silver image needs a render fix. Test both before new prose.

Keep preferences, activity and scoring separate. Retain only local preferences between visits. A decision diagram is reconstructed from match facts, with no session recording. No public chat, microphone prompt, login, monetary system, online leaderboard or public matcher in this release.
