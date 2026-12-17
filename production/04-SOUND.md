# 04 • The sound of a portrait

[Guide](../BUILD.md) · [Production cue sheet](sound.csv) · [Technical sources](08-RESEARCH.md)

**Creative test.** Eyes closed, someone should be able to distinguish “they stopped,” “I am in danger,” “I escaped” and “they got me.” Eyes open and muted, they should make the same decision. Give each motion a material. Weight belongs to the wood, intention to the brass, danger to paper being drawn inward and the reward to a print lifting cleanly off glass. Use nonmusical room air and mechanical Foley. No soundtrack dependency, countdown tune, spoken instruction or vocal exertion.

This is an audio design and production specification. No sound has been made, measured or heard. The recorded take counts and mix values are targets to audition.

## Make one excellent point first

Build two contrasting nonmusical takes of the same recorded scenario. Version A favors a dry compact clasp backed by soft glove pressure. Version B favors the tack and release of photographic paper. Hold the game picture, event times and perceived level constant. Compare blind with a separate listener, choose what feels like keeping a likeness, then record the rest of that family.

| Relative time | What the player should experience | Construction |
|---|---|---|
| Opening tick 1 | A clear decision | Sleeve brushes wood, small unlatched metal detail. The opponent's hinge is quieter and follows the visible hand. |
| End of opening | A second tactile stop only if fully raised | Damped, low-mass hinge. Cancel before this tick suppresses it. A fake plant must sound like the part of a real raise actually performed. |
| Valid tick 1 | The surface takes hold | Close friction of vellum moving under a thumb. Scale one continuous dry texture with progress. Narrow the noise bandwidth as the corners converge. Never replay an onset every update. |
| Valid tick 6 | The subject notices danger | A short close pull of stiff paper with an airy edge, centered on the endangered listener. Present it at once, clear the footstep clutter and show inward brackets. No stereo hint toward the pane. |
| Break | Tension goes slack | Ramp the live friction down over 12–25 ms. One small release if there was audible tension. On a one-tick graze leave silence. Restore atmosphere smoothly. |
| Confirmed tick 30, +0 ms | Contact you can feel | One short leather-backed wooden body and a crisp clasp offset by about 8 ms within the same rendered composite. Preserve the first transient. Do not stack a second victory sting. |
| +55 to 415 ms | A face lifts free | A print peels from a plate. Give its airy tail a little room. Both players get the same timing, with a slightly closer dry impression for the winner. |
| +150 to 850 ms | Understand the route | Quiet paper drag while pearls resolve. For a bank add one fingertip contact when the line reaches the actual pane. Compute arrival from accumulated path length from the loser. A direct route has no artificial ricochet. |
| +1450 to 1850 ms | Another portrait kept | Thick stock slides into a holder. One soft seat on contact. Fade the tail before the next step. A third portrait adds only the heavier folio settle. |

A double replaces both catch stacks with one unmistakable soft double-sided closure. Timeout relaxes the latch with no print. A reconnect, focus sound or hover never reuses warn, acquisition or point timbres. The two-second picture and these cues share a single phase clock.

## Sources and capture

Use original object recordings or independently licensed, nonmusical Foley cleared for a downloadable browser bundle. No game rips, embedded radio, room conversations, unlicensed samples or voice clones. The [cue sheet](sound.csv) specifies materials and take counts. Record intact objects on a padded surface. Avoid striking fragile glass. Try a compact case, brass cabinet latch, thick cotton gloves, paper folio, ceramic tile on felt and a heavy swatch of velvet. A small metal clasp should read without a weapon-like crack or a long pitched ring.

- Work at 48 kHz, 24-bit WAV masters when available. Capture a clean close mic and a short room perspective separately. Record room tone, label object, distance, material, take and rights. Keep headroom and isolate desk rumble. Vary grip and force deliberately. Choose different transients, not a pitch-shifted duplicate bank.
- Trim leading dead air on timing-critical cues. Preserve intentional gaps within a composite. Remove DC, audition gentle high-pass where required, tame abrasive 2–6 kHz spikes on repetitive mechanisms and shorten metallic resonance. Keep a midrange transient for small speakers. Inspect waveform, polarity when collapsed to mono and tails after decoding.
- Keep short positional sounds mono, authored room beds stereo. Start with tightly trimmed 16-bit PCM WAV for warning, hinge and point when codec delay would matter. Audition one browser-tested compressed format for beds and less critical families. Check real decodes on Safari, Firefox and Chrome. Bundle only files with callers. A decode failure must have a recoverable visual status and a working silent route.
- Name originals by event, part, take and capture date. Export indexed variants plus encoded size, checksum, peak, duration, loudness method, loop boundaries and maximum concurrency. Shuffle per family without adjacent repeats across refills. Use distance traveled for left/right steps and the carpet's exact floor rectangle. Zero displacement produces zero steps.

## Noise that sounds expensive

Build depth from two low, unrelated broadband beds, a quiet wood room and a soft draft through the high curtain. Remove obvious repeating events. Stagger start offsets, loop crossfades and periods. A very occasional timber flex belongs outside the active lane, suppressed during threat and reveal. Compare a whole minute against a silent room. If the layer masks a tiny cancel, reduce or redesign it.

Create a short, diffuse room return from a clean self-recorded impulse or a deterministic, nonperiodic decaying noise envelope. Start with a 12–20 ms predelay and roughly 0.35–0.55 s damped tail. Keep the dry onset intelligible. Send a little more from far hinges, less from steps and none from incoming danger. For a cheaper tier retain the dry event completely and replace the return with a short damped early-reflection network. No looping bright ticks, heartbeat, procedural melody or random chime that could be misread as information.

## Web Audio implementation

One lazily created or resumed AudioContext on a real accepted gesture. Prime critical buffers before a match can start. If autoplay or decoding is blocked, show a quiet enable-sound action. Never delay the offline picture. A fresh AudioBufferSourceNode uses a shared decoded buffer per one-shot. Schedule against context time, map game ticks to the presentation clock and start late warnings immediately if still valid. Use output timestamps where supported to diagnose delay. Never delay a gameplay input to match the mix.

```text
sources → per-voice envelope → local or position pan → family gain → dry sum
                                                    ↘ room send → return
dry sum + return → headroom control → safety stage → master gain → device
                                                           ↘ private QA meter
```

- **Buses** are Body, Mechanism, Glass, Warning, Print, Room and UI. Map modest stereo pan from the projected source x coordinate, clamp about ±0.60 and audition mono. Dry local glass, warning and menus stay near center. Attach rival sound to the real hand. Never place it at a hidden target. A short reflected contact becomes spatial only during the public explanation.
- **Starting balance.** Use the warning as the reference over comparable 100 ms active windows. Aim for rival raise around 5 dB below, normal steps 10–14 below, continuous room at least 20 below. A confirmed impression can be about 2 dB above. These are mix hypotheses. Compare at the encoded output with level-matched families, headphones, laptop speakers and low volume. Avoid integrated loudness comparisons between a tiny click and a long bed. Report active-window RMS, sample and true peak on short sounds and integrated loudness on longer material.
- **Ducking.** An incoming warning dips room and body by about 4 dB with a short ramp and 150–220 ms recovery. A point can dip room by 5 dB. Never duck the cue causing the reduction. Never compound gains from repeated warnings. Keep all players' warning cadence truthful. Rapid breaks cancel stale starts. Use a visual cue on every valid interval, even if the audio envelope merges repeats.
- **Budget.** 24 simultaneous sources maximum, four protected for verdict and warning. Steal the quietest decorative voice first with a short fade. Reserve voice capacity before admitting ambient grains. Stop looping hold handles on every interrupt, epoch change and disposal. Re-enter after mute or visibility loss from state with no historic burst. A soft compressor alone cannot guarantee a true-peak ceiling. Leave headroom, measure the worst overlap and aim at or below −1 dBTP. Fix excessive peaks at source.
- **Scale.** Keep decoded PCM below the shared cap. At 48 kHz a 19 s stereo float buffer occupies 6.96 MiB. Stream or shorten decorative beds first if needed. No live asset fetch on the first catch. Prevent duplicate one-shots across prediction and confirmation using event IDs. Only the authority can start a confirmed point.

## Prove the mix

Use a private debug build with a post-master sample tap and event log. Run real first gesture, two concurrent locks, 20 rapid cancels, first point, simultaneous point, final score, 30 rematches, mute, focus loss, reconnection and sound reset. Assert every expected onset once, no queued click after cancellation, no stuck source or rising node count, finite PCM, bounded peaks, no clicks at loop wraps. Record an intentionally missing caller to verify that the audit fails. Exclude taps, saved audio, identifiers and debug recorders from the public package.

An independent person listens to the built experience through speakers and headphones, then plays muted. Record which actions they identify, whether danger is confused with success, what becomes annoying after five sets and which cue they miss under stress. Separate measured, heard and untested. A meter cannot approve taste.
