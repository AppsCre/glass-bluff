# Glass Bluff • Research and floor study

16 December 2026 · [Design](PLAN.md) · [Interactive room](design/Salon.html) · [Field test](PLAYTEST.md)

**Finding.** Both players can use the same piece of glass at the same instant. The interesting asymmetry is who had it ready. Keep the opponent visible, conceal the cursor while walking and make a raised mirror plainly legible. The most important uncertainty is whether a warned player can always leave safely. That would make a clever read feel pointless.

This is desk research, visual sampling of five public trailers and a geometric experiment. No human matches, installed game comparisons, hosted room, measured reaction times or multiplayer tests. The timings in the plan are proposals. The [original six sections](sources/Glass%20Bluff%20-%20Original%20Notes.md) remain unchanged.

## What the footage changed

I sampled silent frames from the Steam video tracks. Times below locate passages in the specified cuts, roughly to the nearest few seconds. Editing can hide downtime. I draw no conclusions about exact control latency or reset duration from a cut.

| Reference and passage | What I could see or verify | Decision for Glass Bluff |
|---|---|---|
| [Speglar, “Speglar trailer”](https://store.steampowered.com/app/2772890/), roughly 6–34 s | Small pieces move on a dark tiled field. Diagonal slivers separate from square blocks, but dots, bright trails and saturated edges compete for the eye in busy frames. The store describes ricochets. | Reserve moving detail for hands and faces. Put the path on screen only once play has stopped. At thumbnail size a viewer should point to the glass before seeing any path. |
| [SpyParty, “This is SpyParty Launch!”](https://store.steampowered.com/app/329070/SpyParty/), roughly 10–46 s | A social group first reads as a scene. A shift in viewpoint and the circular crop make one little movement among the guests worth inspecting. [Chris Hecker’s account of tells](https://www.spyparty.com/2016/03/09/some-subtle-tells-and-anti-tells-and-some-fonts-leakage-release-v0-1-4434-0/) separates certainty, deduction and behavior. | Feet set and silver face visible guarantee a real commitment. A double back might be a feint. Keep both on one field. A fake glint while walking would destroy the reliable clue. |
| [Screencheat, “Screencheat Console Trailer”](https://store.steampowered.com/app/301970/Screencheat/), roughly 68–85 s | After the live-action opening, different colored rooms remain distinguishable even in tiny panes. The developer also describes landmark objects and color-coded areas. | Give each side a noun and a silhouette. A player should be able to say “Fan behind the screen” in grayscale. No separate mirror camera. |
| [Nidhogg, “Trailer”](https://store.steampowered.com/app/94400/Nidhogg/), roughly 6–23 s | Small contrasting figures and a large directional prompt make a change of initiative visible against dramatically different backgrounds. [Messhof](https://messhof.com/nidhogg) describes frequent respawns. | Keep the victorious silhouette, the captured portrait and the score change in one glance. Restore the same camera for the next decision. |
| [TowerFall Ascension trailer](https://store.steampowered.com/app/251470/TowerFall_Ascension/), roughly 32–55 s | Full stages, round lettering and small figures alternate with tightly framed spectacle. The [official design description](https://www.towerfallgame.com/) explicitly connects the final replay with learning from the victor. | Show the decisive geometry in place. Let the loser inspect it later without holding up the other person. The proposed two seconds must earn their keep in rematches. |

[ThinkFun’s Laser Chess](https://www.ravensburger.us/en-US/pdp/76350) is the non-video control. Known reflective pieces make an outcome predictable after a turn. Here that predictability should apply to a frozen board. In motion, either person can invalidate the prediction. A useful paper test is to freeze a proposed shot of the room and ask two people to draw the same legal path.

## Comparisons beyond the brief

- **Keeping a subject in a frame already exists.** The official [Fatal Frame manual](https://www.koeitecmoamerica.com/manual/fatalframe-mask/en/3300.html) describes accumulating charge inside a focus area, and [its controls](https://www.koeitecmoamerica.com/manual/fatalframe-mask/en/3400.html) include tracking help. A meter and camera motif alone carry little novelty. Avoid automatic following. Give the subject the very same ability to frame the watcher.
- **A successful escape can become the entire game.** In the creator’s [Paparazzi description](https://blog.playstation.com/2014/12/29/paparazzi-coming-to-ps4-in-february/), the celebrity can gain ground by avoiding pictures and collecting fans. [No Pictures Please](https://bagel-791.itch.io/no-pictures-please) limits attempts. Both are useful asymmetric comparisons. Here a dodge should leave you alive but still needing to stop. Test whether waiting for a timeout ever helps win.
- **A small input vocabulary can still ask a difficult question.** [Divekick](https://store.steampowered.com/app/244730/Divekick/) explicitly emphasizes spacing and timing with two buttons. [David Sirlin’s discussion of viable options](https://www.sirlin.net/articles/balancing-multiplayer-games-part-2-viable-options) describes how one answer can bring an earlier choice back into play. The proposed loop closes when someone anticipating Crown loses to the ordinary door crossing. If the original choice never becomes good again, the room has a dominant reply.
- **Reflective competition is a crowded description.** [Kill By Reflection](https://anzamul-haque-akash.itch.io/kill-by-reflection) also pairs two players and manipulable mirrors. Keep mirrors fixed, no projectiles, no damage, no extra payout for a difficult route. Pitch the moment of mutual exposure first.
- **Working title only.** Exact-phrase and variant web searches for Glass Bluff and GlassBluff, including results restricted to Steam, itch.io and OpenGame, produced no obvious exact competing game in the results reviewed. Index gaps, other storefronts, related goods and similar marks remain. No trademark clearance or claim of mechanical uniqueness.

## An original check on the first room

[Open the six positions](design/Salon.html). The [reproducible check](design/measure.mjs) reads the geometry from the diagram. With Node installed, run `node design/measure.mjs`. No libraries, network or tracking.

For a plane mirror, reflect the target across the supporting wall and join the eye to the virtual target. The intersection gives the one possible contact point. This follows the [plane mirror sightline construction](https://www.physicsclassroom.com/getattachment/Physics-Video-Tutorial/Reflection-and-Mirrors/Plane-Mirror-Image-Formation/Lecture-Notes/LessonNotes.pdf?lang=en-US). I used point centers, finite open mirror segments and opaque rectangular cover. Either physical leg touching cover fails. Swapping eye and subject gives the same contact, confirmed in both directions for every sampled pair. This is an abstraction of the hand mirror as a viewing instrument.

The sample contains 216 legal unit-cell centers at half coordinates, excluding bodies within 0.30 units of obstacles. I examined every unordered pair and then swept a stationary 24° field across all attainable bearings at each point. A target with two paths counts only once within a field.

| Available paths before choosing a facing | Position pairs | Share |
|---|---:|---:|
| Neither | 7,706 | 33.2% |
| Direct only | 7,646 | 32.9% |
| Wall mirror only | 3,098 | 13.3% |
| Either | 4,770 | 20.5% |
| Total | 23,220 | 100% |

Rounding explains the 0.1 point difference. With no direct view, Crown is the sole usable pane for 876 pairs, Fan for 961 and Key for 961. The remaining 300 mirror-only pairs have a choice. Removing both side panes would erase real alternatives. Darkening glass late might **reduce** encounters.

**Two different camping risks.** At (9.5, 0.5) and (10.5, 0.5) a player able to turn could reach 176 of the other 215 points. A single stationary facing covered at most 74 of 215, attained in all four corners. Challenge a swiveling Crown guard and a planted corner guard separately. If the former wins too often, change access to the north gallery. If the latter wins, try a shallow corner cutout or turn the screen. Retest spawn symmetry after every edit.

**A catch, an escape and a reversal.** The measured lower crossing stays within ±12° from x = 11 to 9 at y = 10. The stationary bluff pair has only Crown available at (10, 0). A move toward the dais breaks it on step eight at 4 units per second and 60 steps per second. A player already watching Crown can also hold continuously for the final six ticks of the other’s approach plus 24 stationary ticks. These checks establish feasibility for specific paths. They do not predict how often people occupy those positions, notice the clue or react in time.

## Engineering and observation

[Gabriel Gambetta on prediction](https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html), [interpolation](https://www.gabrielgambetta.com/entity-interpolation.html) and [lag compensation](https://www.gabrielgambetta.com/lag-compensation.html) explains how a responsive client can show opponents in the past and why rewinding for the attacker can punish someone already behind cover. A sustained hold makes this particularly sensitive. Test both views against a single ordered record of movement and eligibility. A fair server can still feel dishonest.

[Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/) informs redundant signals and control options. [GOV.UK’s moderated research guidance](https://userresearch.blog.gov.uk/2019/08/05/advice-for-better-moderated-usability-testing/) informs the unprompted first session. Teach the controls, ask the player to describe the loss, then distinguish a discovery from one made after coaching.

## OpenGame findings that affect the design

Checked the [jam page](https://opengame.io/jam), [official rules §§2–6 and 8–9](https://opengame.io/rules), [multiplayer guide](https://docs.opengame.io/guides/multiplayer) and live CLI listing for `global-ai-game-jam-2026` on 16 December. The listing returned open. Use the live rules over older local summaries.

- **Time.** The posted close is Friday 18 December 2026 at 11:59 pm Pacific, Saturday 19 December at 2:59 am Eastern. Server receipt of the deploy start matters. A timely deploy has a limited 24-hour path to go live, with narrow retry provisions in §2. Plan to publish and verify well before close. A private preview alone cannot qualify. The recorded judging version and later public updates can differ.
- **Entry.** Individual, one account, maximum two titles. Age 13+ with guardian agreement under 18, geographic and other exclusions apply. Echobound is reported as entered by the creator. Account availability was not inspected. Preserve separate provenance. Reusable general tooling is different from bringing in an existing game’s systems or rooms.
- **Access.** Section 6 explicitly disallows asking for an invite code as an access requirement. The multiplayer guide documents room links. My conservative reconciliation is immediate full play without identification or code entry plus an optional friend link whose room token arrives automatically. No manual code prompt in the jam design. Confirm with OpenGame before adding one. A full solo duel is a design safeguard, beyond the first-frame requirement.
- **Runtime.** Static browser bundle, mouse and keyboard, no paywall, tracking, session recording or ads. Bring a server for online matches. Use TLS and an exact permitted game origin. Disclose that the match service receives IP addresses before connecting. Check rights for every distributed file. See [platform rules](https://opengame.io/rules) before release.
- **Review.** Rendering within 30 seconds is mandatory. Warning targets include under 50 MB to playable, under 10 seconds, under 1.2 GB peak memory and at least 45 median fps at 1080p. Aim much higher for this small room. The five equally weighted criteria cover originality, depth, fun, performance and visual fidelity. Plays and likes do not determine judging.

**Decision.** Enter Fighting if the finished work is a symmetrical duel. The [track list](https://opengame.io/jam) includes arena fighters. Party, social & sandbox would fit a genuinely group-centered release. No track was selected, account altered, game deployed or entry submitted.
